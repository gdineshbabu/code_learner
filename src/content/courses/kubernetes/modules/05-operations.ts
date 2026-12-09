import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 10: Autoscaling, multi-tenancy and security                         */
/* -------------------------------------------------------------------------- */

const scalingAndSecurity: Lesson = {
  slug: "scaling-and-security",
  title: "Autoscaling, Namespaces, RBAC and Network Policies",
  level: "advanced",
  minutes: 45,
  summary: "Scale workloads automatically with the Horizontal Pod Autoscaler, divide a cluster with namespaces, quotas and limit ranges, grant least-privilege access with RBAC and ServiceAccounts, and restrict Pod traffic with NetworkPolicies.",
  objectives: [
    "Compute HPA decisions with the desired-replicas formula, tolerance, min/max and stabilisation",
    "Distinguish HPA, VPA and the cluster autoscaler",
    "Use namespaces, ResourceQuotas and LimitRanges to share a cluster safely",
    "Write least-privilege Roles, ClusterRoles and bindings for users and ServiceAccounts",
    "Write default-deny NetworkPolicies and allow only required traffic",
  ],
  keyConcepts: ["HorizontalPodAutoscaler", "metrics-server", "Stabilization window", "VPA", "Cluster Autoscaler / Karpenter", "Namespace", "ResourceQuota", "LimitRange", "RBAC", "Role / ClusterRole", "RoleBinding / ClusterRoleBinding", "ServiceAccount", "NetworkPolicy", "Pod Security Admission"],

  what: `Once workloads run, two operational questions dominate: **how many replicas** should run right now, and **who or what may do what**.

- The **HorizontalPodAutoscaler (HPA)** changes a Deployment's or StatefulSet's \`replicas\` based on metrics (CPU, memory, custom or external metrics). The **cluster autoscaler** (or Karpenter) adds and removes **nodes** so the new Pods have somewhere to run. The **VerticalPodAutoscaler (VPA)** adjusts requests instead of replica counts.
- **Namespaces** partition a cluster into named scopes for teams or environments. **ResourceQuotas** cap the total resources a namespace may consume, and **LimitRanges** set per-container defaults and bounds.
- **RBAC** (Role-Based Access Control) decides which users, groups and **ServiceAccounts** may perform which verbs on which resources.
- **NetworkPolicies** act as a Pod-level firewall: which Pods may talk to which Pods and endpoints.`,

  why: `Traffic is not constant. Running for peak load wastes money most of the day; running for average load causes outages at peak. Autoscaling ties capacity to demand automatically.

Clusters are shared. Without guard rails, one team's runaway Deployment can consume every node, a compromised Pod's service account can read every Secret in the cluster, and any Pod can connect to the payments database. By default Kubernetes is **open**: all Pods can talk to all Pods, and many tools ship with overly broad permissions. Namespaces, quotas, RBAC and network policies turn a flat cluster into a multi-tenant platform with a small blast radius, which is also what compliance frameworks (SOC 2, PCI DSS) expect.`,

  how: `**HPA loop** (every 15 seconds by default, in kube-controller-manager):

1. Fetch the metric for each Pod from the metrics APIs (\`metrics.k8s.io\` served by **metrics-server** for CPU/memory; \`custom.metrics.k8s.io\`/\`external.metrics.k8s.io\` via adapters such as Prometheus Adapter or KEDA).
2. For resource metrics, utilisation is measured **relative to requests**: 450m used of a 500m request is 90%.
3. Compute \`desiredReplicas = ceil(currentReplicas × currentMetricValue / desiredMetricValue)\`.
4. If the ratio is within the **tolerance** (default 10%), do nothing. With several metrics, take the **highest** proposal.
5. Apply **behavior** policies: scale-down uses a **stabilisation window** (default 300s: the highest recommendation in the last 5 minutes wins) to avoid flapping; rate limits like "at most 4 Pods or 100% per 15s".
6. Clamp to \`[minReplicas, maxReplicas]\` and write the scale subresource.

**RBAC**: each request is authenticated to a user/group/ServiceAccount, then the RBAC authorizer checks whether **any** binding grants the verb on the resource. Permissions are purely **additive**: there are no deny rules.

**NetworkPolicy**: a Pod selected by at least one policy for a direction (ingress/egress) becomes **isolated** for that direction; only traffic allowed by the union of policies is permitted. The **CNI plugin** enforces this (Calico, Cilium …). A CNI without NetworkPolicy support silently ignores them.`,

  subtopics: [
    {
      title: "The Horizontal Pod Autoscaler",
      body: `HPA requires **resource requests** (utilisation is a percentage of the request) and a metrics source. \`autoscaling/v2\` supports multiple metrics and the \`behavior\` field.

Key behaviours:

- **Tolerance**: no change when \`|current/target − 1| ≤ 0.1\`. (Since 1.33, an alpha feature allows configuring tolerance per HPA.)
- **Missing metrics / not-ready Pods**: when scaling up, not-yet-ready Pods are assumed to use 0% and Pods without metrics are treated conservatively, to avoid overshooting during start-up.
- **Scale-down stabilisation** (default 300s) prevents flapping; scale-up has no window by default.
- An HPA does nothing if the workload has 0 replicas; scale-to-zero needs KEDA or similar.

Pair HPA with a **cluster autoscaler** or **Karpenter** so Pending Pods trigger new nodes, and with **PodDisruptionBudgets** so scale-down of nodes does not take out too many replicas at once.`,
      code: {
        language: "yaml",
        code: `apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata: { name: api }
spec:
  scaleTargetRef: { apiVersion: apps/v1, kind: Deployment, name: api }
  minReplicas: 3
  maxReplicas: 30
  metrics:
    - type: Resource
      resource:
        name: cpu
        target: { type: Utilization, averageUtilization: 60 }
    - type: Pods
      pods:
        metric: { name: http_requests_per_second }
        target: { type: AverageValue, averageValue: "50" }
  behavior:
    scaleDown:
      stabilizationWindowSeconds: 300
      policies: [{ type: Percent, value: 50, periodSeconds: 60 }]
    scaleUp:
      policies: [{ type: Pods, value: 4, periodSeconds: 15 }]`,
      },
    },
    {
      title: "Namespaces, ResourceQuotas and LimitRanges",
      body: `Namespaces scope names, RBAC bindings, quotas and (by convention) network policies. They are **not** a hard security boundary on their own: nodes, the kernel and cluster-scoped resources are shared.

- **ResourceQuota**: caps totals per namespace (\`requests.cpu\`, \`limits.memory\`, \`pods\`, \`services.loadbalancers\`, \`persistentvolumeclaims\`, storage per class). Once a CPU/memory quota exists, every new Pod **must** specify those requests/limits or it is rejected.
- **LimitRange**: sets **default** requests/limits for containers that omit them, plus min/max bounds and max limit/request ratio.

**Pod Security Admission** (GA in 1.25, replacing PodSecurityPolicy) enforces the Pod Security Standards per namespace via labels, e.g. \`pod-security.kubernetes.io/enforce: restricted\` forbids privileged containers, hostPath, running as root and more.`,
      code: {
        language: "yaml",
        code: `apiVersion: v1
kind: Namespace
metadata:
  name: team-payments
  labels:
    pod-security.kubernetes.io/enforce: restricted
---
apiVersion: v1
kind: ResourceQuota
metadata: { name: compute, namespace: team-payments }
spec:
  hard:
    requests.cpu: "20"
    requests.memory: 40Gi
    limits.memory: 60Gi
    pods: "100"
    services.loadbalancers: "0"
---
apiVersion: v1
kind: LimitRange
metadata: { name: defaults, namespace: team-payments }
spec:
  limits:
    - type: Container
      defaultRequest: { cpu: 100m, memory: 128Mi }
      default: { memory: 256Mi }
      max: { memory: 4Gi }`,
      },
    },
    {
      title: "RBAC and ServiceAccounts",
      body: `- **Role** (namespaced) / **ClusterRole** (cluster-wide or reusable): lists of rules \`{ apiGroups, resources, verbs, resourceNames? }\`.
- **RoleBinding**: grants a Role *or ClusterRole* to subjects **within one namespace**. **ClusterRoleBinding**: grants a ClusterRole in **all** namespaces.
- Subjects: \`User\`, \`Group\` (from your identity provider via OIDC or cloud IAM) or \`ServiceAccount\` (identities for Pods).

Every Pod runs as a ServiceAccount (\`default\` if unspecified). Since 1.24 tokens are **short-lived, audience-bound projected tokens** rather than long-lived Secret-based tokens. Set \`automountServiceAccountToken: false\` for Pods that never call the API.

Dangerous verbs to audit: \`*\`, \`escalate\`, \`bind\`, \`impersonate\`, \`create pods\` (can mount any Secret or ServiceAccount), \`get/list secrets\`, and \`nodes/proxy\`. Check effective permissions with \`kubectl auth can-i\`.`,
      code: {
        language: "yaml",
        code: `apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata: { name: deploy-manager, namespace: shop }
rules:
  - apiGroups: ["apps"]
    resources: ["deployments"]
    verbs: ["get", "list", "watch", "patch"]
  - apiGroups: [""]
    resources: ["pods", "pods/log"]
    verbs: ["get", "list"]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata: { name: ci-deployer, namespace: shop }
subjects:
  - kind: ServiceAccount
    name: ci-deployer
    namespace: shop
roleRef:
  apiGroup: rbac.authorization.k8s.io
  kind: Role
  name: deploy-manager`,
      },
    },
    {
      title: "NetworkPolicies",
      body: `A NetworkPolicy selects Pods (\`podSelector\`) in its namespace and lists allowed **ingress** sources and/or **egress** destinations by \`podSelector\`, \`namespaceSelector\`, \`ipBlock\` and ports.

Semantics to remember:

- Policies are **allow-lists** and **additive**. There is no deny rule; isolation comes from being selected.
- Within one \`from\` entry, \`namespaceSelector\` **and** \`podSelector\` together mean AND; as two separate list items they mean OR, a frequent source of over-permissive rules.
- Once egress is restricted, you must explicitly allow **DNS** (UDP/TCP 53 to CoreDNS) or nothing resolves.
- Start every namespace with a **default deny** policy, then add allows.

Policies are L3/L4 only (IPs and ports). L7 rules (HTTP paths) need a CNI extension (CiliumNetworkPolicy) or a service mesh. The upstream AdminNetworkPolicy API adds cluster-wide, ordered policies, including deny rules, for platform teams.`,
      code: {
        language: "yaml",
        code: `apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: default-deny, namespace: shop }
spec:
  podSelector: {}               # every Pod in the namespace
  policyTypes: [Ingress, Egress]
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: api-allow, namespace: shop }
spec:
  podSelector: { matchLabels: { app: api } }
  policyTypes: [Ingress, Egress]
  ingress:
    - from:
        - podSelector: { matchLabels: { app: web } }
      ports: [{ port: 8080 }]
  egress:
    - to:
        - podSelector: { matchLabels: { app: postgres } }
      ports: [{ port: 5432 }]
    - to:
        - namespaceSelector: { matchLabels: { kubernetes.io/metadata.name: kube-system } }
          podSelector: { matchLabels: { k8s-app: kube-dns } }
      ports: [{ port: 53, protocol: UDP }, { port: 53, protocol: TCP }]`,
      },
    },
  ],

  syntax: {
    body: "Everyday commands for scaling and access control:",
    code: {
      language: "bash",
      code: `kubectl autoscale deployment api --cpu-percent=60 --min=3 --max=30
kubectl get hpa api -w                             # TARGETS current/target, REPLICAS
kubectl describe hpa api                           # conditions: AbleToScale, ScalingActive, ScalingLimited
kubectl top pods -n shop                           # needs metrics-server
kubectl describe resourcequota -n team-payments    # used vs hard
kubectl auth can-i delete pods -n shop --as=system:serviceaccount:shop:ci-deployer
kubectl auth can-i --list -n shop --as=jane@example.com
kubectl get networkpolicy -n shop`,
    },
  },

  examples: [
    {
      id: "hpa-formula",
      title: "The HPA formula with tolerance",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function desired(current, currentUtil, targetUtil, min, max, tolerance = 0.1) {
  const ratio = currentUtil / targetUtil;
  if (Math.abs(ratio - 1) <= tolerance) return current;   // close enough: no change
  const proposal = Math.ceil(current * ratio);
  return Math.min(max, Math.max(min, proposal));
}

console.log(desired(4, 90, 60, 2, 10));   // 4 * 1.5
console.log(desired(4, 63, 60, 2, 10));   // ratio 1.05: within tolerance
console.log(desired(10, 20, 60, 3, 30));  // ceil(3.33)
console.log(desired(5, 300, 60, 2, 10));  // 25, capped by max
console.log(desired(3, 10, 60, 3, 10));   // ceil(0.5) = 1, raised to min`,
      expectedOutput: `6
4
4
10
3`,
      explanation: "The formula scales proportionally: 50% over target means 50% more replicas. `ceil` always rounds up so capacity errs on the safe side. The 10% tolerance stops tiny metric changes from causing constant scaling, and min/max clamp the result. Note `maxReplicas` is a safety cap: a scaled-out workload that is still overloaded shows the `ScalingLimited` condition.",
    },
    {
      id: "hpa-stabilization",
      title: "Scale-down stabilisation window",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// One raw recommendation every 60s; window = 300s (5 recommendations incl. current)
const raw = [10, 4, 9, 3, 3, 3, 3, 3, 8];
const windowSize = 5;
const applied = raw.map((_, i) => Math.max(...raw.slice(Math.max(0, i - windowSize + 1), i + 1)));
console.log("raw:    ", raw.join(" "));
console.log("applied:", applied.join(" "));`,
      expectedOutput: `raw:     10 4 9 3 3 3 3 3 8
applied: 10 10 10 10 10 9 9 3 8`,
      explanation: "For scale-down, the HPA uses the **highest** recommendation in the window, so a brief dip does not remove replicas that will be needed again a minute later. Replicas drop only once low recommendations have persisted for the whole window. Scale-up (the final 8) is applied immediately, because under-provisioning hurts users while over-provisioning only costs money.",
    },
    {
      id: "rbac-eval",
      title: "How the RBAC authorizer evaluates rules",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const roles = {
  "deploy-manager": [
    { apiGroups: ["apps"], resources: ["deployments"], verbs: ["get", "list", "patch"] },
    { apiGroups: [""], resources: ["pods", "pods/log"], verbs: ["get", "list"] },
  ],
  "secret-reader": [{ apiGroups: [""], resources: ["secrets"], verbs: ["get"], resourceNames: ["app-tls"] }],
};
const bindings = [
  { subject: "sa:shop:ci", role: "deploy-manager", namespace: "shop" },
  { subject: "sa:shop:ci", role: "secret-reader", namespace: "shop" },
];

const has = (list, v) => list.includes("*") || list.includes(v);
function allowed(subject, req) {
  return bindings
    .filter((b) => b.subject === subject && b.namespace === req.namespace)
    .some((b) =>
      roles[b.role].some(
        (r) => has(r.apiGroups, req.group) && has(r.resources, req.resource) && has(r.verbs, req.verb) &&
          (!r.resourceNames || r.resourceNames.includes(req.name))
      )
    );
}

const check = (verb, group, resource, ns, name) =>
  console.log(verb, resource + (name ? "/" + name : ""), "in", ns + ":", allowed("sa:shop:ci", { verb, group, resource, namespace: ns, name }));
check("patch", "apps", "deployments", "shop");
check("delete", "apps", "deployments", "shop");
check("get", "", "secrets", "shop", "app-tls");
check("get", "", "secrets", "shop", "db-password");
check("patch", "apps", "deployments", "billing");`,
      expectedOutput: `patch deployments in shop: true
delete deployments in shop: false
get secrets/app-tls in shop: true
get secrets/db-password in shop: false
patch deployments in billing: false`,
      explanation: "A request is allowed if **any** rule in **any** role bound to the subject in that namespace matches API group, resource, verb and (if specified) resource name. Nothing matches → denied; there are no deny rules to override an allow. RoleBindings only apply in their namespace, so the same ServiceAccount has no rights in `billing`.",
    },
    {
      id: "netpol-semantics",
      title: "Real-world: the AND/OR trap in NetworkPolicy",
      level: "real-world",
      language: "yaml",
      code: `# Intended: allow only Pods labelled app=prometheus in the monitoring namespace
ingress:
  - from:
      - namespaceSelector: { matchLabels: { kubernetes.io/metadata.name: monitoring } }
        podSelector: { matchLabels: { app: prometheus } }      # same item: AND

# Accidentally permissive: two list items = OR
ingress:
  - from:
      - namespaceSelector: { matchLabels: { kubernetes.io/metadata.name: monitoring } }
      - podSelector: { matchLabels: { app: prometheus } }      # separate item!
# -> allows EVERY Pod in monitoring, plus app=prometheus Pods in THIS namespace`,
      explanation: "One leading `-` changes the meaning entirely. In the second form the two selectors are independent peers. Review NetworkPolicies with a visualiser or test them (e.g. run a debug Pod in another namespace and `curl` the target) instead of trusting YAML at a glance. The automatic `kubernetes.io/metadata.name` namespace label (since 1.22) makes selecting a namespace by name reliable.",
    },
  ],

  visualization: {
    id: "k8s-cluster",
    caption: "Increase load on a Deployment and watch the HPA add Pods; when nodes fill up, Pending Pods trigger a new node from the cluster autoscaler. Remove load and notice the delay before scale-down.",
  },

  internals: `### HPA under the hood

The HPA controller reads the scale subresource of the target (so it works with any resource exposing \`/scale\`, including custom resources), queries the aggregated metrics APIs, and records recommendations with timestamps to apply stabilisation windows. Status conditions explain its state: \`AbleToScale\`, \`ScalingActive\` (false when metrics are missing, often because requests are not set) and \`ScalingLimited\` (clamped by min/max).

### Node autoscaling

The cluster autoscaler watches for Pods that are unschedulable, simulates scheduling them on each node group's template, and grows the group that fits. It removes nodes whose Pods could be rescheduled elsewhere, respecting PodDisruptionBudgets. **Karpenter** instead provisions right-sized instances directly from Pending Pod requirements and consolidates nodes continuously.

### RBAC aggregation and defaults

ClusterRoles can **aggregate** others via label selectors: the built-in \`admin\`, \`edit\` and \`view\` roles automatically include rules from ClusterRoles labelled \`rbac.authorization.k8s.io/aggregate-to-edit: "true"\`, so CRD authors can extend them. The \`escalate\` and \`bind\` verbs exist because the API server prevents you from granting permissions you do not hold yourself.

### NetworkPolicy enforcement

The CNI agent on each node watches NetworkPolicies, Pods and Namespaces and programs iptables/nftables or eBPF maps per Pod interface. Policies apply to **new connections**; return traffic of allowed connections is permitted via connection tracking. Traffic from the node itself (kubelet probes) is generally allowed regardless of policy.`,

  mistakes: [
    {
      title: "HPA without resource requests",
      explanation: "CPU utilisation is a percentage of the request. Without requests the HPA reports `<unknown>` targets and `ScalingActive=False`. Set requests on every container in the target Pods.",
    },
    {
      title: "Granting cluster-admin to CI or operators",
      explanation: "A leaked CI token with cluster-admin is full cluster compromise. Bind narrowly scoped Roles in the namespaces CI deploys to, and prefer GitOps so CI does not need cluster credentials at all.",
      wrong: { language: "bash", code: `kubectl create clusterrolebinding ci --clusterrole=cluster-admin --serviceaccount=ci:deployer` },
      right: { language: "bash", code: `kubectl create rolebinding ci-deployer -n shop --clusterrole=edit --serviceaccount=ci:deployer` },
    },
    {
      title: "Default-deny egress without allowing DNS",
      explanation: "After applying a default-deny egress policy, every outbound name lookup fails and apps report confusing connection errors. Always add an egress rule to kube-dns on port 53 (UDP and TCP).",
    },
    {
      title: "Assuming NetworkPolicies work on every cluster",
      explanation: "The API server accepts NetworkPolicy objects even if the CNI ignores them (e.g. Flannel alone). Verify enforcement with a test connection before relying on it.",
    },
  ],

  bestPractices: [
    "Set requests on all containers, scale on the metric that best reflects load (often RPS or queue length), and keep a conservative scale-down window.",
    "Combine HPA with a node autoscaler and PodDisruptionBudgets; avoid HPA and VPA both acting on CPU for the same workload.",
    "One namespace per team/app/environment with ResourceQuota, LimitRange and Pod Security Admission labels.",
    "Grant least privilege: namespaced Roles, no wildcards, no `secrets` list for humans, `automountServiceAccountToken: false` where unused.",
    "Apply default-deny ingress and egress per namespace, then allow DNS and required flows explicitly; test policies.",
    "Audit permissions regularly with `kubectl auth can-i --list` and tools such as rbac-lookup or kubescape.",
  ],

  interview: [
    {
      question: "How does the HPA decide how many replicas to run?",
      answer: "Every 15s it computes desired = ceil(current × currentMetric / targetMetric) per metric, ignores changes within a 10% tolerance, takes the maximum across metrics, applies behavior policies (scale-down stabilisation window of 300s by default, rate limits), and clamps to min/max. Resource utilisation is measured against Pod requests.",
      level: "intermediate",
    },
    {
      question: "What is the difference between a RoleBinding referencing a ClusterRole and a ClusterRoleBinding?",
      answer: "A RoleBinding grants the ClusterRole's permissions only within the RoleBinding's namespace, which is a common way to reuse roles like `edit` per namespace. A ClusterRoleBinding grants them across all namespaces and for cluster-scoped resources.",
      level: "intermediate",
    },
    {
      question: "A namespace has a default-deny NetworkPolicy. Pod A can no longer reach Service B in the same namespace even though you added an ingress allow on B. What else might be missing?",
      answer: "If the default-deny also covers egress, Pod A needs an egress rule allowing traffic to B's Pods on B's port, and an egress rule to kube-dns on port 53 so it can resolve B's name. Policies are evaluated on both ends: the source's egress and the destination's ingress.",
      level: "advanced",
    },
    {
      question: "Why are namespaces not a strong security boundary?",
      answer: "Pods from all namespaces share nodes, kernels and the network (unless policies are applied), cluster-scoped resources are shared, and RBAC mistakes can cross namespaces. Strong isolation needs Pod Security Admission, NetworkPolicies, node isolation (taints/dedicated pools), sandboxed runtimes (gVisor, Kata), or separate clusters.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "hpa-calculator",
      title: "Multi-metric HPA calculator",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`hpaDesired(current, metrics, minReplicas, maxReplicas)\` returning the replica count the HPA would set.

- \`metrics\` is an array of \`{ current, target }\` values (e.g. CPU utilisation 90 vs target 60).
- For each metric: \`ratio = current / target\`. If \`|ratio − 1| <= 0.1\` the proposal is \`current\` replicas (no change); otherwise \`ceil(currentReplicas × ratio)\`.
- The final proposal is the **maximum** across metrics.
- Clamp to \`[minReplicas, maxReplicas]\`.
- If \`current\` replicas is 0, return 0 (the HPA is inactive when the workload is scaled to zero).`,
      requirements: ["Tolerance of 10%", "Maximum across metrics", "Clamp to min/max", "Respect scale-to-zero"],
      input: `hpaDesired(4, [{ current: 90, target: 60 }], 2, 10)`,
      expectedOutput: `6`,
      starter: `function hpaDesired(current, metrics, minReplicas, maxReplicas) {
  const m = metrics[0];
  return Math.round(current * (m.current / m.target));
}
`,
      hints: [
        "Map each metric to a proposal, then `Math.max(...proposals)`.",
        "Use `Math.abs(ratio - 1) <= 0.1` to detect the tolerance band.",
        "Clamp with `Math.min(maxReplicas, Math.max(minReplicas, value))`, but handle `current === 0` first.",
      ],
      tests: [
        { description: "single metric scale up", call: `hpaDesired(4, [{ current: 90, target: 60 }], 2, 10)`, expected: 6 },
        { description: "within tolerance", call: `hpaDesired(4, [{ current: 65, target: 60 }], 2, 10)`, expected: 4 },
        { description: "maximum across metrics", call: `hpaDesired(10, [{ current: 30, target: 60 }, { current: 120, target: 100 }], 2, 50)`, expected: 12 },
        { description: "clamped to max and min", call: `[hpaDesired(5, [{ current: 400, target: 50 }], 1, 20), hpaDesired(6, [{ current: 5, target: 50 }], 2, 20)]`, expected: [20, 2] },
        { description: "scaled to zero stays zero", call: `hpaDesired(0, [{ current: 100, target: 50 }], 1, 10)`, expected: 0, hidden: true },
        { description: "ceil, not round", call: `hpaDesired(3, [{ current: 70, target: 50 }], 1, 10)`, expected: 5, hidden: true },
      ],
      solution: `function hpaDesired(current, metrics, minReplicas, maxReplicas) {
  if (current === 0) return 0;
  const proposals = metrics.map(({ current: value, target }) => {
    const ratio = value / target;
    if (Math.abs(ratio - 1) <= 0.1) return current;
    return Math.ceil(current * ratio);
  });
  const desired = Math.max(...proposals);
  return Math.min(maxReplicas, Math.max(minReplicas, desired));
}`,
      explanation: "Taking the maximum across metrics means the most constrained resource wins, so scaling for CPU never starves request throughput and vice versa. `ceil` biases toward capacity (3 × 1.4 = 4.2 → 5). The real controller adds stabilisation windows and rate policies on top of this core calculation.",
    },
    {
      kind: "self-check",
      id: "rbac-netpol",
      title: "Lock down a namespace for a CI deployer",
      difficulty: "hard",
      language: "yaml",
      prompt: "In namespace `orders`: (1) create a ServiceAccount `deployer` that may only get/list/watch/patch Deployments and get/list Pods and Pod logs; (2) apply a default-deny ingress and egress policy; (3) allow Pods labelled `app: orders-api` to receive traffic on 8080 only from Pods labelled `app: gateway` in namespace `edge`, and to send traffic to `app: postgres` on 5432 and to DNS.",
      requirements: ["ServiceAccount, Role and RoleBinding", "Default-deny policy", "Allow policy with correct AND semantics and DNS"],
      hints: ["Pods and pods/log are in the core API group `\"\"`; Deployments in `apps`.", "Put namespaceSelector and podSelector in the SAME `from` item for AND."],
      checklist: [
        "Role rules: `apps/deployments` with verbs get, list, watch, patch; core `pods` and `pods/log` with get, list; no wildcards",
        "RoleBinding in `orders` binds the Role to ServiceAccount `deployer` (namespace `orders`)",
        "Default-deny NetworkPolicy has `podSelector: {}` and `policyTypes: [Ingress, Egress]`",
        "Ingress `from` item combines `namespaceSelector` (kubernetes.io/metadata.name: edge) AND `podSelector` (app: gateway) in one item, port 8080",
        "Egress allows `app: postgres` on 5432 and kube-dns on 53 UDP and TCP",
      ],
      solution: `apiVersion: v1
kind: ServiceAccount
metadata: { name: deployer, namespace: orders }
automountServiceAccountToken: false
---
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata: { name: deployer, namespace: orders }
rules:
  - apiGroups: ["apps"]
    resources: ["deployments"]
    verbs: ["get", "list", "watch", "patch"]
  - apiGroups: [""]
    resources: ["pods", "pods/log"]
    verbs: ["get", "list"]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata: { name: deployer, namespace: orders }
subjects: [{ kind: ServiceAccount, name: deployer, namespace: orders }]
roleRef: { apiGroup: rbac.authorization.k8s.io, kind: Role, name: deployer }
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: default-deny, namespace: orders }
spec:
  podSelector: {}
  policyTypes: [Ingress, Egress]
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: orders-api, namespace: orders }
spec:
  podSelector: { matchLabels: { app: orders-api } }
  policyTypes: [Ingress, Egress]
  ingress:
    - from:
        - namespaceSelector: { matchLabels: { kubernetes.io/metadata.name: edge } }
          podSelector: { matchLabels: { app: gateway } }
      ports: [{ port: 8080, protocol: TCP }]
  egress:
    - to:
        - podSelector: { matchLabels: { app: postgres } }
      ports: [{ port: 5432, protocol: TCP }]
    - to:
        - namespaceSelector: { matchLabels: { kubernetes.io/metadata.name: kube-system } }
          podSelector: { matchLabels: { k8s-app: kube-dns } }
      ports: [{ port: 53, protocol: UDP }, { port: 53, protocol: TCP }]`,
      explanation: "The Role grants exactly what a deploy step needs (patching the image, watching rollout, reading Pods and logs) and nothing that exposes Secrets. The ServiceAccount does not auto-mount a token in Pods because it is used from outside via a short-lived token. The network policies start closed and add three precise flows; the combined namespace+pod selector is the AND form, and DNS is allowed explicitly. Remember the postgres Pods also need an ingress rule allowing `orders-api`, since the default deny covers them too.",
    },
  ],

  quiz: [
    {
      id: "q-ops-hpa",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "An HPA targets 50% CPU. Current: 6 replicas averaging 80%. min 2, max 8. What is the desired replica count?",
      options: ["8", "10", "9", "6"],
      answer: 0,
      explanation: "ceil(6 × 80/50) = ceil(9.6) = 10, clamped to max 8.",
    },
    {
      id: "q-ops-deny",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Kubernetes RBAC supports explicit deny rules that override allows.",
      answer: false,
      explanation: "RBAC is purely additive. To remove access you remove or narrow bindings.",
    },
    {
      id: "q-ops-unselected",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "A namespace has NetworkPolicies, but none selects Pod X. What traffic can reach Pod X?",
      options: ["None", "All traffic: unselected Pods are not isolated", "Only traffic from the same namespace", "Only traffic from kube-system"],
      answer: 1,
      explanation: "Isolation applies only to Pods selected by at least one policy for that direction. That is why a default-deny with `podSelector: {}` is recommended.",
    },
    {
      id: "q-ops-quota",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "After adding a ResourceQuota with `requests.cpu`, new Pods in the namespace are rejected with `must specify requests.cpu`. Best fix?",
      options: ["Delete the quota", "Add a LimitRange with defaultRequest values (and set requests in manifests)", "Use a ClusterRoleBinding", "Increase the quota"],
      answer: 1,
      explanation: "Quotas on compute resources require every Pod to declare them. A LimitRange supplies defaults for containers that omit them.",
    },
    {
      id: "q-ops-cani",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the command to check whether you may delete pods in namespace shop: `kubectl auth ____ delete pods -n shop`",
      accepted: ["can-i"],
      explanation: "`kubectl auth can-i` asks the API server's authorizer (SelfSubjectAccessReview).",
    },
  ],

  recap: [
    "HPA: desired = ceil(current × metric/target), 10% tolerance, max across metrics, 300s scale-down window, clamp min/max.",
    "HPA needs requests and metrics; pair it with a node autoscaler and PodDisruptionBudgets.",
    "Namespaces scope names and policy; ResourceQuota caps totals; LimitRange sets defaults; Pod Security Admission enforces standards.",
    "RBAC is additive: Role/ClusterRole rules bound to users, groups or ServiceAccounts via (Cluster)RoleBindings.",
    "NetworkPolicies isolate selected Pods; start with default deny, allow DNS, mind the AND/OR selector trap.",
  ],

  flashcards: [
    { id: "fc-hpa", kind: "syntax", front: "HPA desired replicas formula", back: "`ceil(currentReplicas × currentMetric / targetMetric)`, skipped within 10% tolerance, clamped to min/max." },
    { id: "fc-rb", kind: "concept", front: "RoleBinding to a ClusterRole grants…", back: "The ClusterRole's permissions only inside the RoleBinding's namespace." },
    { id: "fc-np-iso", kind: "concept", front: "When is a Pod isolated by NetworkPolicy?", back: "When at least one policy selects it for that direction (ingress/egress)." },
    { id: "fc-dns", kind: "mistake", front: "Everything broke after default-deny egress. Why?", back: "DNS (port 53 to kube-dns) is blocked. Allow it explicitly." },
    { id: "fc-psa", kind: "definition", front: "Pod Security Admission", back: "Built-in admission (GA 1.25) enforcing privileged/baseline/restricted standards via namespace labels." },
  ],

  references: [
    { label: "Kubernetes: Horizontal Pod Autoscaling", url: "https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/" },
    { label: "Kubernetes: Resource Quotas", url: "https://kubernetes.io/docs/concepts/policy/resource-quotas/" },
    { label: "Kubernetes: Using RBAC Authorization", url: "https://kubernetes.io/docs/reference/access-authn-authz/rbac/" },
    { label: "Kubernetes: Network Policies", url: "https://kubernetes.io/docs/concepts/services-networking/network-policies/" },
    { label: "Kubernetes: Pod Security Admission", url: "https://kubernetes.io/docs/concepts/security/pod-security-admission/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 11: Helm, Kustomize and debugging                                   */
/* -------------------------------------------------------------------------- */

const helmKustomizeDebugging: Lesson = {
  slug: "helm-kustomize-debugging",
  title: "Packaging with Helm and Kustomize, and Debugging with kubectl",
  level: "advanced",
  minutes: 45,
  summary: "Package and customise manifests with Helm charts and Kustomize overlays, then troubleshoot real failures (Pending, ImagePullBackOff, CrashLoopBackOff, OOMKilled, CreateContainerConfigError, broken Services) with a systematic kubectl workflow.",
  objectives: [
    "Explain Helm charts, values, templates, releases and the values precedence order",
    "Structure Kustomize bases and overlays with patches and generators",
    "Choose between Helm and Kustomize (or combine them) for a given team",
    "Diagnose the common Pod failure states from kubectl output",
    "Use logs --previous, exec, debug (ephemeral containers), events and port-forward effectively",
  ],
  keyConcepts: ["Helm chart", "values.yaml", "Release", "helm upgrade --install", "Kustomize base / overlay", "Patches", "configMapGenerator", "kubectl describe", "kubectl logs --previous", "kubectl debug", "Ephemeral containers", "CrashLoopBackOff", "ImagePullBackOff", "OOMKilled"],

  what: `Real applications need many manifests (Deployment, Service, Ingress, ConfigMap, HPA, NetworkPolicy …) in several environments that differ slightly (replicas, image tag, hostnames, resources). Two tools dominate:

- **Helm**: a **package manager**. A **chart** is a directory of Go-templated manifests plus default **values**. \`helm install\` renders the templates with your values and creates a **release**, tracked with revision history so you can \`helm upgrade\` and \`helm rollback\`. Charts are shared via repositories and OCI registries.
- **Kustomize**: **template-free** customisation built into kubectl (\`kubectl apply -k\`). A **base** contains plain YAML; **overlays** (dev, staging, prod) patch it, set images, add labels and generate ConfigMaps/Secrets.

When things break, **kubectl** is the debugger: \`get\`, \`describe\`, \`events\`, \`logs\`, \`exec\`, \`debug\` and \`port-forward\` let you locate which component stopped making progress and why.`,

  why: `Copy-pasting manifests per environment leads to drift: prod gets a fix that staging never sees, or a typo in one copy goes unnoticed. Helm and Kustomize keep **one source** and express only the differences. Helm adds distribution (install third-party software like Prometheus or cert-manager with one command) and release management; Kustomize keeps manifests readable and diffable.

Debugging skills matter because Kubernetes failures are indirect: an app error appears as \`CrashLoopBackOff\`, a typo in an image tag as \`ImagePullBackOff\`, a missing ConfigMap as \`CreateContainerConfigError\`, an unreachable Service as a timeout in a *different* Pod. A systematic approach (status → describe/events → logs → exec/debug → network path) turns guesswork into a short checklist, which is exactly what on-call and interviews test.`,

  how: `**Helm** renders and applies:

1. Merge values: chart \`values.yaml\` ← parent chart values ← each \`-f file\` in order ← \`--set\` flags (rightmost wins).
2. Render templates (\`{{ .Values.image.tag }}\`, helpers in \`_helpers.tpl\`, Sprig functions), then sort resources by kind (Namespaces and CRDs first).
3. Apply to the cluster and store the release (rendered manifest + values) as a **Secret** in the release namespace (\`sh.helm.release.v1.<name>.v<revision>\`). Helm 3 uses a **three-way merge** between the old manifest, the live state and the new manifest on upgrade.
4. Hooks (\`pre-install\`, \`pre-upgrade\`, \`post-upgrade\`, \`test\`) run Jobs at defined points, e.g. migrations.

**Kustomize** builds and applies:

1. Load \`kustomization.yaml\`: \`resources\` (files or other kustomizations), then transformers: \`namespace\`, \`labels\`, \`images\`, \`replicas\`, \`patches\` (strategic merge or JSON 6902), generators.
2. Generators create ConfigMaps/Secrets with a **content hash suffix** and rewrite references, so changes roll Pods.
3. Output plain YAML; \`kubectl apply -k\` applies it.

**Debugging** follows the Pod lifecycle: was it scheduled (events) → did the image pull → did the container start (config, mounts) → does it stay up (exit codes, logs) → is it Ready (probes) → can traffic reach it (Service endpoints, NetworkPolicy, DNS).`,

  subtopics: [
    {
      title: "Helm charts, values and releases",
      body: `A chart's layout:

\`\`\`text
mychart/
  Chart.yaml          # name, version (chart), appVersion, dependencies
  values.yaml         # defaults
  values.schema.json  # optional JSON Schema validation of values
  templates/
    deployment.yaml
    service.yaml
    _helpers.tpl      # named templates (labels, fullname)
    NOTES.txt
\`\`\`

Core commands: \`helm upgrade --install\` (idempotent install-or-upgrade, ideal for CI), \`--atomic\` (roll back automatically if the upgrade fails; renamed \`--rollback-on-failure\` in Helm 4), \`--wait\`, \`helm diff upgrade\` (plugin) to preview, \`helm history\` and \`helm rollback\`, \`helm template\` to render locally, \`helm lint\`. Charts are increasingly distributed as **OCI artifacts** (\`helm install x oci://ghcr.io/org/charts/x --version 1.2.3\`). Helm 4 (released November 2025) keeps chart compatibility and adds server-side apply support.`,
      code: {
        language: "bash",
        code: `helm upgrade --install api ./charts/api \\
  --namespace shop --create-namespace \\
  -f values/base.yaml -f values/prod.yaml \\
  --set image.tag=2.5.0 \\
  --wait --timeout 5m

helm history api -n shop
helm rollback api 7 -n shop
helm template api ./charts/api -f values/prod.yaml | kubectl diff -f -`,
      },
    },
    {
      title: "Kustomize bases, overlays and patches",
      body: `Kustomize keeps every file valid Kubernetes YAML and expresses environment differences as patches. Typical layout:

\`\`\`text
k8s/
  base/            deployment.yaml service.yaml kustomization.yaml
  overlays/
    staging/       kustomization.yaml  (namespace, replicas, image tag)
    prod/          kustomization.yaml  patch-resources.yaml  hpa.yaml
\`\`\`

\`kubectl kustomize overlays/prod\` prints the result; \`kubectl apply -k overlays/prod\` applies it. Strategic merge patches understand Kubernetes list semantics: containers are merged **by name**, not by index. GitOps tools (Argo CD, Flux) support both Kustomize and Helm natively.`,
      code: {
        language: "yaml",
        code: `# overlays/prod/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
namespace: shop-prod
resources:
  - ../../base
  - hpa.yaml
labels:
  - pairs: { app.kubernetes.io/part-of: shop, env: prod }
images:
  - name: ghcr.io/example/api
    newTag: "2.5.0"
replicas:
  - name: api
    count: 6
patches:
  - path: patch-resources.yaml
configMapGenerator:
  - name: api-config
    literals: [LOG_LEVEL=warn]`,
      },
    },
    {
      title: "Helm or Kustomize?",
      body: `| | Helm | Kustomize |
|---|---|---|
| Model | Templates + values | Plain YAML + patches |
| Best for | Distributing reusable software, many configurable options | Your own apps across a few environments |
| Release tracking | Yes (history, rollback, hooks) | No (use Git / GitOps) |
| Readability | Templates can get complex | Output is close to input |
| Learning curve | Go templates, Sprig | Patching semantics |

They combine well: install third-party charts with Helm, and use Kustomize (\`helmCharts\` field, or post-rendering) for last-mile patches. Whatever you choose, render in CI and diff against the cluster before applying.`,
    },
    {
      title: "Reading Pod failure states",
      body: `| Symptom (kubectl get pods) | Meaning | First check |
|---|---|---|
| \`Pending\` | Not scheduled (or PVC not bound) | \`describe pod\` → FailedScheduling message |
| \`ContainerCreating\` for long | Image pull, volume attach/mount, CNI | \`describe pod\` events |
| \`ErrImagePull\` / \`ImagePullBackOff\` | Wrong image/tag, private registry auth, rate limit | Image name, \`imagePullSecrets\`, registry |
| \`CreateContainerConfigError\` | Missing ConfigMap/Secret or key | \`describe pod\` message |
| \`CrashLoopBackOff\` | Container keeps exiting; back-off between restarts | \`logs --previous\`, exit code |
| \`OOMKilled\` (last state), exit 137 | Exceeded memory limit | Memory usage vs limit |
| \`Running\` but \`0/1\` READY | Readiness probe failing | Probe config, app health endpoint |
| \`Terminating\` forever | Finalizer or unresponsive node | \`get -o yaml\` finalizers, node status |
| \`Evicted\` | Node pressure (memory/disk) | \`describe pod\` reason, node conditions |

Exit codes: \`1\` app error, \`126/127\` command not executable/not found, \`137\` SIGKILL (OOM or grace period), \`139\` segfault, \`143\` SIGTERM.`,
    },
    {
      title: "kubectl debugging toolkit",
      body: `- \`kubectl logs pod -c container --previous\`: logs of the **crashed** instance (the current one may have just started).
- \`kubectl exec -it pod -- sh\`: shell into a running container (if it has a shell).
- \`kubectl debug -it pod --image=busybox:1.37 --target=app\`: add an **ephemeral container** (GA in 1.25) sharing the target's process namespace, ideal for distroless images without a shell.
- \`kubectl debug pod --copy-to=pod-debug --container=app -- sh\`: copy a crashing Pod with a different command.
- \`kubectl debug node/worker-1 -it --image=busybox:1.37\`: a Pod on the node with the host filesystem at \`/host\`.
- \`kubectl events --for pod/api-x\` (or \`get events --sort-by=.lastTimestamp\`): what happened, in order.
- \`kubectl port-forward svc/api 8080:80\`: test a Service from your machine, bypassing Ingress.
- \`kubectl get pod -o yaml\` / \`-o jsonpath\`: full status, including \`lastState.terminated\`.`,
    },
  ],

  syntax: {
    body: "A systematic first-response sequence for a broken workload:",
    code: {
      language: "bash",
      code: `kubectl get pods -n shop -o wide                          # 1. status, restarts, node
kubectl describe pod api-7d9f-x2k -n shop                  # 2. events, last state, probes
kubectl events -n shop --for pod/api-7d9f-x2k
kubectl logs api-7d9f-x2k -n shop --previous --tail=100    # 3. why did it exit?
kubectl get pod api-7d9f-x2k -n shop \\
  -o jsonpath='{.status.containerStatuses[0].lastState.terminated}'
kubectl debug -it api-7d9f-x2k -n shop --image=busybox:1.37 --target=api   # 4. inspect
kubectl get endpointslices -n shop -l kubernetes.io/service-name=api       # 5. traffic path
kubectl rollout undo deployment/api -n shop                # mitigate first, investigate after`,
    },
  },

  examples: [
    {
      id: "helm-values",
      title: "Helm values precedence",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Deep merge: later sources override earlier ones, objects merge recursively
function merge(base, override) {
  const out = { ...base };
  for (const [k, v] of Object.entries(override)) {
    out[k] = v && typeof v === "object" && !Array.isArray(v) && typeof out[k] === "object"
      ? merge(out[k], v)
      : v;
  }
  return out;
}

const chartDefaults = { replicas: 1, image: { repo: "ghcr.io/example/api", tag: "1.0.0" }, ingress: { enabled: false } };
const baseFile = { ingress: { enabled: true, host: "api.example.com" } };   // -f values/base.yaml
const prodFile = { replicas: 6, image: { tag: "2.4.1" } };                  // -f values/prod.yaml
const setFlags = { image: { tag: "2.5.0" } };                               // --set image.tag=2.5.0

const values = [baseFile, prodFile, setFlags].reduce(merge, chartDefaults);
console.log(values.replicas, values.image.repo + ":" + values.image.tag, values.ingress);`,
      expectedOutput: `6 ghcr.io/example/api:2.5.0 { enabled: true, host: 'api.example.com' }`,
      explanation: "Helm merges maps recursively, so `-f prod.yaml` can change only `image.tag` while keeping `image.repo` from the defaults. Order matters: chart defaults, then each `-f` file left to right, then `--set`. Lists are **replaced**, not merged, a common surprise when overriding `tolerations` or `env` lists.",
    },
    {
      id: "helm-template",
      title: "A Helm template with helpers and conditionals",
      level: "intermediate",
      language: "yaml",
      filename: "templates/deployment.yaml",
      code: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ include "api.fullname" . }}
  labels:
    {{- include "api.labels" . | nindent 4 }}
spec:
  {{- if not .Values.autoscaling.enabled }}
  replicas: {{ .Values.replicas }}
  {{- end }}
  selector:
    matchLabels:
      {{- include "api.selectorLabels" . | nindent 6 }}
  template:
    metadata:
      annotations:
        checksum/config: {{ include (print $.Template.BasePath "/configmap.yaml") . | sha256sum }}
      labels:
        {{- include "api.selectorLabels" . | nindent 8 }}
    spec:
      containers:
        - name: api
          image: "{{ .Values.image.repo }}:{{ .Values.image.tag | default .Chart.AppVersion }}"
          resources:
            {{- toYaml .Values.resources | nindent 12 }}`,
      explanation: "Helpers keep labels consistent across templates; `nindent` handles YAML indentation (the most common chart bug is wrong indentation). `replicas` is omitted when an HPA owns scaling, and the checksum annotation rolls Pods when the ConfigMap changes. Always run `helm template` and `helm lint` in CI to catch rendering errors before deploy.",
    },
    {
      id: "crashloop-debug",
      title: "Debugging a CrashLoopBackOff",
      level: "advanced",
      language: "text",
      code: `$ kubectl get pods
NAME                   READY   STATUS             RESTARTS      AGE
api-6b9c7d8f5-qk2xw    0/1     CrashLoopBackOff   5 (40s ago)   4m

$ kubectl describe pod api-6b9c7d8f5-qk2xw | sed -n '/Last State/,/Ready/p'
    Last State:     Terminated
      Reason:       Error
      Exit Code:    1
      Started:      Mon, 07 Dec 2026 10:02:11 +0000
      Finished:     Mon, 07 Dec 2026 10:02:12 +0000
    Ready:          False

$ kubectl logs api-6b9c7d8f5-qk2xw --previous
Error: missing required environment variable DATABASE_URL
    at loadConfig (/app/dist/config.js:14:11)

$ kubectl get deploy api -o jsonpath='{.spec.template.spec.containers[0].envFrom}'
[{"configMapRef":{"name":"api-config"}}]
$ kubectl get configmap api-config -o jsonpath='{.data}' | grep -c DATABASE_URL
0`,
      explanation: "Exit code 1 after one second means the app itself exits on start-up: not an OOM (137) or a probe kill. `--previous` shows the crashed instance's logs, which name the cause. The ConfigMap exists (otherwise the state would be `CreateContainerConfigError`) but lacks the key. Fix the config (in Git), and the next rollout recovers. If production is affected, roll back first and investigate after.",
    },
    {
      id: "triage-model",
      title: "Real-world: an automated triage helper",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `function triage(pod) {
  const c = pod.containerStatuses?.[0];
  if (pod.phase === "Pending" && !c) return "Unschedulable: check FailedScheduling events (requests, taints, PVC)";
  const waiting = c?.state?.waiting?.reason;
  const last = c?.lastState?.terminated;
  if (waiting === "ErrImagePull" || waiting === "ImagePullBackOff") return "Image pull: check name/tag and imagePullSecrets";
  if (waiting === "CreateContainerConfigError") return "Config: a ConfigMap/Secret or key is missing";
  if (last?.reason === "OOMKilled") return "OOMKilled: raise memory limit or fix leak";
  if (waiting === "CrashLoopBackOff") return "Crash (exit " + last?.exitCode + "): read logs --previous";
  if (c && !c.ready) return "Not ready: readiness probe failing";
  return "Healthy";
}

const pods = [
  { phase: "Pending" },
  { phase: "Pending", containerStatuses: [{ state: { waiting: { reason: "ImagePullBackOff" } } }] },
  { phase: "Running", containerStatuses: [{ state: { waiting: { reason: "CrashLoopBackOff" } }, lastState: { terminated: { reason: "OOMKilled", exitCode: 137 } } }] },
  { phase: "Running", containerStatuses: [{ state: { waiting: { reason: "CrashLoopBackOff" } }, lastState: { terminated: { reason: "Error", exitCode: 1 } } }] },
  { phase: "Running", containerStatuses: [{ state: { running: {} }, ready: false }] },
];
pods.forEach((p, i) => console.log(i + 1, triage(p)));`,
      expectedOutput: `1 Unschedulable: check FailedScheduling events (requests, taints, PVC)
2 Image pull: check name/tag and imagePullSecrets
3 OOMKilled: raise memory limit or fix leak
4 Crash (exit 1): read logs --previous
5 Not ready: readiness probe failing`,
      explanation: "The order of checks mirrors the Pod lifecycle: scheduling, image, configuration, termination reason, readiness. Note that an OOM-killed container also shows `CrashLoopBackOff`; the **last state** distinguishes \"killed for memory\" from \"the app exited\". Teams often encode exactly this logic in alerts and runbooks.",
    },
  ],

  internals: `### Helm release storage and upgrades

Each release revision is stored as a Secret (type \`helm.sh/release.v1\`) containing the gzipped, base64-encoded release: chart metadata, merged values and the rendered manifest. On \`upgrade\`, Helm compares the previous rendered manifest, the live objects and the new manifest (three-way merge) so manual changes to fields the chart does not manage survive. A failed upgrade leaves the release in \`failed\` or \`pending-upgrade\` state; \`--atomic\` (Helm 3) / \`--rollback-on-failure\` (Helm 4) rolls back automatically.

### Kustomize transformations

Kustomize loads resources into an in-memory resource map, applies generators, then runs transformers in a fixed order (namespace, prefixes/suffixes, labels/annotations, images, replicas, patches) and finally fixes **name references**: if a generator renamed \`api-config\` to \`api-config-7h2k9fm\`, every \`configMapRef\`, volume and envFrom pointing at it is rewritten. That reference-tracking is why generated names do not break manifests.

### Ephemeral containers

\`kubectl debug --target\` patches the Pod's \`ephemeralcontainers\` subresource. The kubelet starts the debug container in the same Pod sandbox, and \`--target\` joins the target container's **PID namespace**, so \`ps\` shows the app's processes and \`/proc/<pid>/root\` exposes its filesystem. Ephemeral containers cannot be removed or restarted and have no ports or probes: they exist purely for inspection.

### Events

Events are ordinary API objects with a default TTL of one hour, deduplicated with a count. For history beyond that, ship them to your logging system (e.g. with an event exporter).`,

  mistakes: [
    {
      title: "Reading logs of the restarted container instead of the crashed one",
      explanation: "After a crash, `kubectl logs` shows the new instance, which may have just started and printed nothing useful. Use `--previous` to see why the last one died.",
      wrong: { language: "bash", code: `kubectl logs api-6b9c7d8f5-qk2xw` },
      right: { language: "bash", code: `kubectl logs api-6b9c7d8f5-qk2xw --previous` },
    },
    {
      title: "Editing live resources managed by Helm or GitOps",
      explanation: "`kubectl edit` changes are overwritten on the next `helm upgrade` or GitOps sync, or cause confusing three-way merge results. Change values/overlays in Git.",
    },
    {
      title: "Over-templating Helm charts for your own apps",
      explanation: "Making every field a value produces unreadable templates that are harder to maintain than the YAML they generate. For in-house apps with a few environments, Kustomize overlays (or a small chart with a few values) are usually clearer.",
    },
    {
      title: "Debugging by restarting",
      explanation: "Deleting a crashing Pod destroys evidence (its previous logs, last state). Capture `describe`, `logs --previous` and events first, then mitigate (rollback), then investigate.",
    },
  ],

  bestPractices: [
    "Use `helm upgrade --install --wait` with atomic rollback in CI, and `helm diff` / `kubectl diff` before applying.",
    "Validate charts and overlays in CI: `helm lint`, `helm template`, `kubectl kustomize`, schema validation (kubeconform).",
    "Pin chart versions and image tags; store values and overlays in Git; let GitOps apply them.",
    "Follow a fixed debugging order: get → describe/events → logs --previous → exec/debug → endpoints/DNS/policies.",
    "Keep debug images (busybox, netshoot) available and allowed by policy so `kubectl debug` works during incidents.",
    "Mitigate first (rollback, scale) and investigate after; write findings into runbooks.",
  ],

  interview: [
    {
      question: "When would you choose Helm over Kustomize?",
      answer: "Helm when packaging software for others or consuming third-party software with many options, or when you want release history, hooks and rollback built in. Kustomize for your own services across a handful of environments, where plain YAML and patches are easier to read and review. Many teams use Helm for third-party charts and Kustomize for their apps, applied via GitOps.",
      level: "intermediate",
    },
    {
      question: "A Pod is in CrashLoopBackOff. Walk me through your debugging.",
      answer: "`kubectl describe pod` for last state, exit code and events; exit 137 with OOMKilled → memory; exit 1 → app error, so `kubectl logs --previous`; exit 127 → wrong command/entrypoint. Check config (env, mounted files), dependencies the app needs at start, and recent changes (`rollout history`). If it is a liveness kill, the events say so. Mitigate with rollback if in production; reproduce with `kubectl debug --copy-to` and an overridden command if needed.",
      level: "intermediate",
    },
    {
      question: "How do you debug a distroless container that has no shell?",
      answer: "Attach an ephemeral container with `kubectl debug -it pod --image=busybox --target=app`, which shares the app container's process namespace so you can inspect processes, `/proc/<pid>/root` files and the network. Alternatively copy the Pod with a debug image, or debug at node level with `kubectl debug node/...`.",
      level: "advanced",
    },
    {
      question: "Where does Helm 3 store release state?",
      answer: "As Secrets (by default) in the release's namespace, one per revision, named `sh.helm.release.v1.<release>.v<revision>`, containing chart metadata, values and the rendered manifest. There is no server-side component (Tiller was removed in Helm 3).",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "pod-triage",
      title: "Classify Pod failures",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`diagnose(pod)\` that returns one of these codes:

- \`"Unschedulable"\`: \`phase\` is \`"Pending"\` and the \`PodScheduled\` condition has \`status: "False"\`.
- \`"ImagePull"\`: any container waiting with reason \`ErrImagePull\` or \`ImagePullBackOff\`.
- \`"MissingConfig"\`: any container waiting with reason \`CreateContainerConfigError\`.
- \`"OOMKilled"\`: any container whose \`lastState.terminated.reason\` is \`OOMKilled\`.
- \`"AppCrash"\`: any container waiting with reason \`CrashLoopBackOff\` (and not OOMKilled).
- \`"NotReady"\`: phase \`Running\` but some container has \`ready: false\`.
- \`"Healthy"\` otherwise.

Check in the order listed (first match wins). \`pod\` is \`{ phase, conditions?: [{ type, status }], containerStatuses?: [{ ready, state, lastState }] }\`.`,
      requirements: ["Check rules in order", "Handle missing optional fields", "Consider every container, not just the first"],
      input: `diagnose({ phase: "Pending", conditions: [{ type: "PodScheduled", status: "False" }] })`,
      expectedOutput: `"Unschedulable"`,
      starter: `function diagnose(pod) {
  if (pod.phase === "Pending") return "Unschedulable";
  return "Healthy";
}
`,
      hints: [
        "Start with `const statuses = pod.containerStatuses || [];` and a helper `waiting(reason)` that checks `statuses.some((c) => c.state?.waiting?.reason === reason)`.",
        "The scheduling check needs `(pod.conditions || []).some((c) => c.type === \"PodScheduled\" && c.status === \"False\")`.",
        "OOMKilled must be checked before CrashLoopBackOff because an OOM-looping container shows both.",
      ],
      tests: [
        { description: "unschedulable", call: `diagnose({ phase: "Pending", conditions: [{ type: "PodScheduled", status: "False" }] })`, expected: "Unschedulable" },
        { description: "image pull on a scheduled pending pod", call: `diagnose({ phase: "Pending", conditions: [{ type: "PodScheduled", status: "True" }], containerStatuses: [{ ready: false, state: { waiting: { reason: "ImagePullBackOff" } } }] })`, expected: "ImagePull" },
        { description: "OOM beats CrashLoopBackOff", call: `diagnose({ phase: "Running", containerStatuses: [{ ready: false, state: { waiting: { reason: "CrashLoopBackOff" } }, lastState: { terminated: { reason: "OOMKilled", exitCode: 137 } } }] })`, expected: "OOMKilled" },
        { description: "plain crash loop", call: `diagnose({ phase: "Running", containerStatuses: [{ ready: false, state: { waiting: { reason: "CrashLoopBackOff" } }, lastState: { terminated: { reason: "Error", exitCode: 1 } } }] })`, expected: "AppCrash" },
        { description: "second container not ready", call: `diagnose({ phase: "Running", containerStatuses: [{ ready: true, state: { running: {} } }, { ready: false, state: { running: {} } }] })`, expected: "NotReady" },
        { description: "missing config", call: `diagnose({ phase: "Pending", conditions: [{ type: "PodScheduled", status: "True" }], containerStatuses: [{ ready: false, state: { waiting: { reason: "CreateContainerConfigError" } } }] })`, expected: "MissingConfig", hidden: true },
        { description: "healthy", call: `diagnose({ phase: "Running", containerStatuses: [{ ready: true, state: { running: {} } }] })`, expected: "Healthy", hidden: true },
      ],
      solution: `function diagnose(pod) {
  const statuses = pod.containerStatuses || [];
  const conditions = pod.conditions || [];
  const waiting = (...reasons) => statuses.some((c) => reasons.includes(c.state?.waiting?.reason));

  if (pod.phase === "Pending" && conditions.some((c) => c.type === "PodScheduled" && c.status === "False")) {
    return "Unschedulable";
  }
  if (waiting("ErrImagePull", "ImagePullBackOff")) return "ImagePull";
  if (waiting("CreateContainerConfigError")) return "MissingConfig";
  if (statuses.some((c) => c.lastState?.terminated?.reason === "OOMKilled")) return "OOMKilled";
  if (waiting("CrashLoopBackOff")) return "AppCrash";
  if (pod.phase === "Running" && statuses.some((c) => c.ready === false)) return "NotReady";
  return "Healthy";
}`,
      explanation: "The order follows the lifecycle, and the most specific root cause beats the generic symptom: CrashLoopBackOff only says \"it keeps exiting\", while lastState says *why*. Note a Pending Pod is not necessarily unschedulable: once scheduled, it stays Pending while images pull, which is why the PodScheduled condition is checked rather than the phase alone.",
    },
    {
      kind: "self-check",
      id: "kustomize-overlay",
      title: "Write a production Kustomize overlay",
      difficulty: "medium",
      language: "yaml",
      prompt: "Given a base in `../../base` with a Deployment `api` (container `api`, image `ghcr.io/example/api`), write `overlays/prod/kustomization.yaml` and a patch that: deploys to namespace `api-prod`; sets the image tag to `3.1.0`; runs 5 replicas; sets the container's memory request and limit to 1Gi; adds label `env: prod`; and generates a ConfigMap `api-config` with `LOG_LEVEL=warn`.",
      requirements: ["kustomization.yaml with namespace, images, replicas, labels, generator", "A strategic merge patch selecting the container by name"],
      hints: ["The `images` transformer uses `name` plus `newTag`.", "In a strategic merge patch, include apiVersion, kind, metadata.name and the container `name` so lists merge by name."],
      checklist: [
        "`resources: [../../base]` and `namespace: api-prod`",
        "`images: [{ name: ghcr.io/example/api, newTag: \"3.1.0\" }]`",
        "`replicas: [{ name: api, count: 5 }]`",
        "Patch file targets `kind: Deployment`, `name: api` and container `name: api` with memory request and limit 1Gi",
        "`configMapGenerator` creates `api-config` with `LOG_LEVEL=warn` (hash suffix added automatically)",
      ],
      solution: `# overlays/prod/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
namespace: api-prod
resources:
  - ../../base
labels:
  - pairs: { env: prod }
    includeSelectors: false
images:
  - name: ghcr.io/example/api
    newTag: "3.1.0"
replicas:
  - name: api
    count: 5
patches:
  - path: memory.yaml
configMapGenerator:
  - name: api-config
    literals:
      - LOG_LEVEL=warn
---
# overlays/prod/memory.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
spec:
  template:
    spec:
      containers:
        - name: api
          resources:
            requests: { memory: 1Gi }
            limits: { memory: 1Gi }`,
      explanation: "Transformers handle the common changes declaratively; the patch only contains the fields that differ, and the container is matched by name. `includeSelectors: false` avoids adding `env: prod` to the immutable Deployment selector. The generated ConfigMap gets a hash suffix and Kustomize rewrites references, so changing LOG_LEVEL rolls the Pods.",
    },
  ],

  quiz: [
    {
      id: "q-dbg-previous",
      format: "single",
      category: "completion",
      difficulty: "easy",
      prompt: "Which flag shows the logs of the container instance that crashed before the current restart?",
      options: ["--since", "--previous", "--follow", "--all-containers"],
      answer: 1,
      explanation: "`--previous` (`-p`) returns logs from the last terminated instance of the container.",
    },
    {
      id: "q-dbg-config",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A Pod shows `CreateContainerConfigError`. What is the most likely cause?",
      options: ["The image does not exist", "A referenced ConfigMap/Secret (or key) is missing", "The node is out of memory", "The readiness probe fails"],
      answer: 1,
      explanation: "The kubelet cannot assemble the container configuration because a referenced object or key does not exist.",
    },
    {
      id: "q-dbg-helm-order",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Chart default `tag: 1.0`, `-f a.yaml` sets `tag: 2.0`, `-f b.yaml` sets `tag: 3.0`, and `--set tag=4.0`. Which tag is rendered?",
      options: ["1.0", "2.0", "3.0", "4.0"],
      answer: 3,
      explanation: "Precedence: defaults < -f files (left to right) < --set.",
    },
    {
      id: "q-dbg-distroless",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "What is the best way to inspect processes in a running distroless container without restarting it?",
      options: ["kubectl exec -- sh", "kubectl debug with an ephemeral container and --target", "kubectl cp a shell into it", "Rebuild the image with a shell"],
      answer: 1,
      explanation: "Ephemeral containers join the target's process namespace without restarting the Pod; distroless images have no shell to exec.",
    },
    {
      id: "q-dbg-kustomize",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Kustomize requires installing a separate server-side component in the cluster.",
      answer: false,
      explanation: "Kustomize is a client-side tool built into kubectl (`kubectl apply -k`); it outputs plain manifests.",
    },
  ],

  recap: [
    "Helm: charts (templates + values) → releases with history, rollback and hooks; values precedence defaults < -f < --set.",
    "Kustomize: plain-YAML bases + overlays with patches, image/replica transformers and hash-suffixed generators.",
    "Use Helm for distributable software, Kustomize for your own environments; render and diff in CI.",
    "Debug in lifecycle order: scheduling → image → config → exit reason → readiness → traffic path.",
    "`logs --previous`, `describe`, events and `kubectl debug` (ephemeral containers) are the core tools; mitigate before investigating.",
  ],

  flashcards: [
    { id: "fc-helm-up", kind: "syntax", front: "Idempotent Helm deploy for CI", back: "`helm upgrade --install <release> <chart> -f values.yaml --wait`" },
    { id: "fc-kust", kind: "definition", front: "Kustomize overlay", back: "A kustomization that references a base and applies environment-specific patches and transformers." },
    { id: "fc-crash", kind: "interview", front: "CrashLoopBackOff + lastState OOMKilled", back: "The container exceeds its memory limit; raise the limit or fix memory usage." },
    { id: "fc-debug", kind: "syntax", front: "Attach a debug container to a running Pod", back: "`kubectl debug -it <pod> --image=busybox:1.37 --target=<container>`" },
    { id: "fc-exit127", kind: "concept", front: "Exit code 127?", back: "Command not found: wrong entrypoint/command or missing binary in the image." },
  ],

  references: [
    { label: "Kubernetes: Debug Pods", url: "https://kubernetes.io/docs/tasks/debug/debug-application/debug-pods/" },
    { label: "Kubernetes: Debug Running Pods (ephemeral containers)", url: "https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/" },
    { label: "Kubernetes: Declarative Management with Kustomize", url: "https://kubernetes.io/docs/tasks/manage-kubernetes-objects/kustomization/" },
    { label: "Helm documentation", url: "https://helm.sh/docs/" },
  ],
};

const operations: Module = {
  slug: "operations",
  title: "Operations: Scaling, Security, Packaging and Debugging",
  level: "advanced",
  introduction: `Running Kubernetes in production means scaling automatically, sharing clusters safely and shipping and fixing applications quickly. This module covers the Horizontal Pod Autoscaler, namespaces with quotas, RBAC and NetworkPolicies, then packaging with Helm and Kustomize and a systematic kubectl debugging workflow for the failures you will meet on call.`,
  objectives: [
    "Autoscale workloads and reason about HPA decisions",
    "Build least-privilege, network-isolated namespaces for teams",
    "Package and promote manifests across environments with Helm and Kustomize",
    "Diagnose and mitigate common Pod and Service failures with kubectl",
  ],
  lessons: [scalingAndSecurity, helmKustomizeDebugging],
  quiz: [
    {
      id: "m5-k8s-hpa-req",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`kubectl get hpa` shows `TARGETS <unknown>/60%`. What is the most common cause?",
      options: ["maxReplicas too low", "The target Pods have no CPU requests or metrics-server is missing", "The Deployment uses Recreate", "RBAC denies the HPA"],
      answer: 1,
      explanation: "Utilisation is computed against requests and needs metrics from metrics-server.",
    },
    {
      id: "m5-k8s-rbac",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A CI pipeline must update Deployments in namespaces `shop` and `cart` only. What is the least-privilege setup?",
      options: ["ClusterRoleBinding to cluster-admin", "A ClusterRole with deployment permissions, bound by a RoleBinding in each of the two namespaces", "A ClusterRoleBinding to `edit`", "No RBAC; use a NetworkPolicy"],
      answer: 1,
      explanation: "A reusable ClusterRole bound per namespace with RoleBindings grants rights only where needed.",
    },
    {
      id: "m5-k8s-netpol",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "By default (no NetworkPolicies), every Pod can reach every other Pod in the cluster.",
      answer: true,
      explanation: "The Kubernetes network model is flat and open until policies isolate Pods.",
    },
    {
      id: "m5-k8s-oom",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which exit code accompanies an OOMKilled container? (number)",
      accepted: ["137"],
      explanation: "137 = 128 + SIGKILL (9).",
    },
    {
      id: "m5-k8s-helm-state",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "Where does Helm 3+ keep release history by default?",
      options: ["In Tiller", "In Secrets in the release namespace", "In a local file on the CI runner", "In etcd under a Helm-specific key"],
      answer: 1,
      explanation: "Each revision is a Secret of type `helm.sh/release.v1` in the release namespace; Tiller was removed in Helm 3.",
    },
  ],
  assignment: {
    title: "Production-ready platform for one service",
    brief: "Take the service from earlier modules and make it production-ready: packaged, autoscaled, access-controlled, network-isolated and debuggable, with a runbook.",
    requirements: [
      "Package the app as a Helm chart or Kustomize base with dev and prod overlays/values",
      "HPA on CPU (and optionally a custom metric) with explicit scale-down behaviour, plus a PodDisruptionBudget",
      "A namespace with Pod Security `restricted`, ResourceQuota and LimitRange",
      "A CI ServiceAccount with a namespaced Role allowing only deploy operations, verified with `kubectl auth can-i`",
      "Default-deny NetworkPolicies plus explicit allows for ingress, database and DNS",
      "A runbook covering Pending, ImagePullBackOff, CrashLoopBackOff, OOMKilled and empty Service endpoints",
    ],
    acceptanceCriteria: [
      "A load test makes the HPA scale out and back in, with the decisions explained from `kubectl describe hpa`",
      "`kubectl auth can-i delete secrets -n <ns> --as=system:serviceaccount:<ns>:ci` returns `no`",
      "A debug Pod in another namespace cannot reach the database, while the API can",
      "You break the deployment in three different ways and diagnose each using only the runbook",
    ],
    stretchGoals: ["Replace the cluster autoscaler with Karpenter or scale on queue length with KEDA", "Deploy the chart via Argo CD or Flux with automated sync"],
  },
  summary: [
    "The HPA scales replicas proportionally to metrics vs targets, with tolerance, stabilisation and min/max bounds.",
    "Namespaces + quotas + LimitRanges + Pod Security + RBAC + NetworkPolicies turn a shared cluster into a safe platform.",
    "Helm packages and versions releases; Kustomize patches plain YAML per environment.",
    "Debugging follows the Pod lifecycle, using describe, events, logs --previous and ephemeral debug containers.",
  ],
};

export default operations;
