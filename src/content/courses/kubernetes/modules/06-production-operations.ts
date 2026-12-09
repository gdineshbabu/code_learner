import type { Module } from "@/types/content";
import advancedScheduling from "../lessons/production-operations/advanced-scheduling";
import observability from "../lessons/production-operations/observability";
import extendingKubernetes from "../lessons/production-operations/extending-kubernetes";

const productionOperations: Module = {
  slug: "production-operations",
  title: "Production Operations: Scheduling, Observability and Extending Kubernetes",
  level: "expert",
  introduction: `Module 05 gave you autoscaling, multi-tenancy, packaging and a kubectl debugging routine. This module covers what separates a cluster that works from one that survives real traffic and real maintenance. You will control **where** Pods run and **who survives** under pressure (affinity, taints, topology spread, PriorityClasses, PodDisruptionBudgets), build an **observability** stack that keeps evidence after Pods are gone (log agents, metrics-server vs Prometheus, kube-state-metrics, SLO burn-rate alerts, OpenTelemetry), and **extend** the API itself with CRDs, operators, admission policies and GitOps.`,
  objectives: [
    "Spread replicas across nodes and zones and keep services available through node drains with PodDisruptionBudgets",
    "Reserve and protect capacity with taints, tolerations, node affinity and PriorityClasses",
    "Collect logs, events, metrics and traces centrally and alert on SLO burn rather than causes",
    "Design CRDs and idempotent reconcile loops, use finalizers and owner references correctly",
    "Enforce cluster policy with ValidatingAdmissionPolicy or webhooks and deliver changes through GitOps",
  ],
  lessons: [advancedScheduling, observability, extendingKubernetes],
  quiz: [
    {
      id: "m6-k8s-spread",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A Deployment with 6 replicas must survive the loss of one availability zone (3 zones) and still scale to 30 replicas later. Which placement rule fits best?",
      options: [
        "requiredDuringScheduling Pod anti-affinity on topology.kubernetes.io/zone",
        "A topologySpreadConstraint on topology.kubernetes.io/zone with maxSkew: 1",
        "A nodeSelector pinning the Pods to one zone",
        "A toleration for the zone taint",
      ],
      answer: 1,
      optionNotes: [
        "Required zone anti-affinity allows at most one matching Pod per zone, so replicas 4+ stay Pending.",
        null,
        "This removes zone redundancy entirely.",
        "Tolerations permit scheduling onto tainted nodes; they do not spread Pods.",
      ],
      explanation: "Topology spread constraints keep zones balanced at any replica count; hard anti-affinity caps replicas at the number of domains.",
    },
    {
      id: "m6-k8s-pdb-drain",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "`kubectl drain node-3` keeps retrying with \"Cannot evict pod as it would violate the pod's disruption budget\". The Deployment has 2 replicas and a PDB with `minAvailable: 2`. What is the right fix?",
      options: [
        "Delete the PDB permanently",
        "Use `kubectl delete pod` on the remaining Pods",
        "Scale to 3 replicas or change the PDB to `maxUnavailable: 1` so at least one disruption is allowed",
        "Cordon every other node first",
      ],
      answer: 2,
      explanation: "A PDB that equals the replica count allows zero voluntary disruptions, so drains block forever. Allow at least one disruption while keeping enough capacity.",
    },
    {
      id: "m6-k8s-metrics",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about cluster metrics are true?",
      options: [
        "metrics-server keeps only recent CPU/memory samples for kubectl top and autoscalers",
        "kube-state-metrics reports object state such as desired vs available replicas",
        "Prometheus is required for the HPA to scale on CPU",
        "cAdvisor in the kubelet exposes per-container resource usage",
      ],
      answers: [0, 1, 3],
      explanation: "CPU-based HPA reads the Metrics API from metrics-server. Prometheus is needed for history, alerting and custom metrics (via an adapter).",
    },
    {
      id: "m6-k8s-burn",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "With a 99.9% SLO, an error ratio of 1.44% sustained for one hour corresponds to a burn rate of 14.4 and consumes about 2% of a 30-day error budget.",
      answer: true,
      explanation: "Burn rate = 0.0144 / 0.001 = 14.4. One hour at 14.4x spends 14.4/720 = 2% of a 720-hour budget, the classic fast-burn page threshold.",
    },
    {
      id: "m6-k8s-finalizer",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "A custom resource has been in `Terminating` for a day. Its operator was uninstalled last week. What is happening?",
      options: [
        "etcd is out of space",
        "The object still lists a finalizer that only the uninstalled controller would remove",
        "The CRD has no status subresource",
        "The namespace has a ResourceQuota",
      ],
      answer: 1,
      explanation: "Deletion only sets deletionTimestamp; the object stays until every finalizer is removed. Reinstall the controller so it cleans up, or, after cleaning up external resources yourself, remove the finalizer by patch.",
    },
    {
      id: "m6-k8s-vap",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which built-in kind (GA since Kubernetes 1.30) lets you write admission rules in CEL that run inside the API server, without deploying a webhook?",
      accepted: ["ValidatingAdmissionPolicy", "validatingadmissionpolicy"],
      explanation: "A ValidatingAdmissionPolicy holds CEL expressions; a ValidatingAdmissionPolicyBinding selects the resources and namespaces it applies to and the actions (Deny, Warn, Audit).",
    },
  ],
  assignment: {
    title: "Production-harden a service on a multi-zone cluster",
    brief: `Use a local multi-node cluster (kind or k3d with three worker nodes labelled with \`topology.kubernetes.io/zone\` values zone-a, zone-b, zone-c) and the service you packaged in Module 05. Make it survive node maintenance and zone loss, make its behaviour observable, and enforce a guard rail with an admission policy. Deliver everything from a Git repository through Argo CD or Flux.`,
    requirements: [
      "Deployment with at least 3 replicas, a zone topologySpreadConstraint (maxSkew 1) and a preferred hostname anti-affinity",
      "A PodDisruptionBudget that allows exactly one voluntary disruption, plus a PriorityClass for the service higher than a batch CronJob in the same cluster",
      "A dedicated node pool simulated with a taint and matching toleration plus node affinity for one batch workload",
      "kube-prometheus-stack installed, a ServiceMonitor for the service and a multi-window burn-rate PrometheusRule for a 99.9% availability SLO",
      "A ValidatingAdmissionPolicy that denies Deployments without memory limits or with an image tag of latest in the application namespaces",
      "All manifests in Git, applied by Argo CD or Flux with automated sync and self-heal",
    ],
    acceptanceCriteria: [
      "`kubectl drain` on any worker completes without the service ever having fewer than replicas − 1 Ready Pods",
      "Cordoning and draining all nodes of one zone leaves the service serving traffic",
      "Applying a Deployment with `image: nginx:latest` to an application namespace is rejected with the policy's message",
      "Injecting errors pushes the burn-rate alert to firing in Prometheus within the fast-burn window",
      "A manual `kubectl scale` on the Deployment is reverted by the GitOps controller",
    ],
    stretchGoals: [
      "Ship logs with Fluent Bit or Grafana Alloy to Loki and link log lines to traces via trace_id",
      "Write a tiny operator (Kubebuilder or a JavaScript controller) for a `Cache` CRD with a finalizer and status conditions",
      "Export Kubernetes Events with the OpenTelemetry Collector k8sobjects receiver and alert on FailedScheduling",
    ],
  },
  summary: [
    "Affinity attracts, taints repel, tolerations permit; topology spread constraints balance replicas across zones at any scale.",
    "PriorityClasses decide who is preempted under pressure; PodDisruptionBudgets limit voluntary disruptions such as drains.",
    "Logs and events vanish with Pods and after one hour respectively: collect them centrally with node agents and exporters.",
    "metrics-server feeds autoscaling, Prometheus plus kube-state-metrics feed monitoring; alert on SLO burn rate, not causes.",
    "CRDs plus controllers turn Kubernetes into a platform API; finalizers, owner references and idempotent reconciles keep it correct.",
    "Admission policies enforce guard rails at the API server, and GitOps makes Git the source of truth with drift correction.",
  ],
};

export default productionOperations;
