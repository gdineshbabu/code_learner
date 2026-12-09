# Kubernetes course: curriculum coverage

Target: Kubernetes 1.3x (current behaviour noted against historical behaviour where it changed).

| Topic | Module | Lesson | Subtopic / section | Status |
|---|---|---|---|---|
| Kubernetes (overview) | 01 architecture | cluster-architecture | what / how | ✅ |
| Control plane: API server | 01 architecture | cluster-architecture | kube-apiserver: the front door | ✅ |
| etcd | 01 architecture | cluster-architecture | etcd: the source of truth | ✅ |
| Scheduler (filter / score, requests vs allocatable) | 01 architecture | cluster-architecture | kube-scheduler; exercise `mini-scheduler` | ✅ |
| Controller manager, cloud controller manager | 01 architecture | cluster-architecture | kube-controller-manager | ✅ |
| kubelet, CRI/containerd, kube-proxy, CNI | 01 architecture | cluster-architecture | Node components | ✅ |
| Declarative model, spec vs status | 01 architecture | declarative-model | Anatomy of a manifest; Spec, status, generation | ✅ |
| Reconciliation loops | 01 architecture | declarative-model | how; internals; exercise `replicaset-reconcile` | ✅ |
| Labels, selectors, annotations, ownerReferences | 01 architecture | declarative-model | Labels, selectors and annotations | ✅ |
| Server-side apply / kubectl apply / diff | 01 architecture | declarative-model | Imperative, client-side apply and server-side apply | ✅ |
| Pods: lifecycle and phases | 02 workloads | pods | Phases, container states and conditions | ✅ |
| Probes (liveness, readiness, startup) | 02 workloads | pods | The three probes | ✅ |
| Resources: requests and limits | 02 workloads | pods | Requests, limits and units | ✅ |
| QoS classes and eviction | 02 workloads | pods | QoS classes and eviction; exercise `qos-classifier` | ✅ |
| Init containers, native sidecars | 02 workloads | pods | Init containers and native sidecars | ✅ |
| ReplicaSets | 02 workloads | deployments | ReplicaSets and the pod-template-hash | ✅ |
| Deployments: rolling updates (maxSurge / maxUnavailable) | 02 workloads | deployments | RollingUpdate vs Recreate; Choosing maxSurge and maxUnavailable; exercise `rolling-update-planner` | ✅ |
| Rollbacks and revision history | 02 workloads | deployments | Rollout history and rollback | ✅ |
| StatefulSets | 02 workloads | stateful-and-batch | StatefulSet guarantees and limits | ✅ |
| DaemonSets | 02 workloads | stateful-and-batch | DaemonSets: one Pod per node | ✅ |
| Jobs | 02 workloads | stateful-and-batch | Jobs: completions, parallelism and failure handling | ✅ |
| CronJobs | 02 workloads | stateful-and-batch | CronJobs: schedules, time zones and concurrency | ✅ |
| Services: ClusterIP / NodePort / LoadBalancer | 03 networking | services | NodePort, LoadBalancer and externalTrafficPolicy | ✅ |
| Headless and ExternalName Services | 03 networking | services | Headless and ExternalName Services | ✅ |
| EndpointSlices and selector matching | 03 networking | services | EndpointSlices and readiness; exercise `service-endpoints` | ✅ |
| kube-proxy modes (iptables, IPVS, nftables) | 03 networking | services | how; internals; example `iptables-chains` | ✅ |
| Cluster DNS (CoreDNS, ndots) | 03 networking | services | Cluster DNS and the ndots trap | ✅ |
| Ingress, controllers, pathType, TLS | 03 networking | ingress-gateway | Ingress rules and pathType; TLS termination and cert-manager; exercise `ingress-router` | ✅ |
| Gateway API (GatewayClass, Gateway, HTTPRoute) | 03 networking | ingress-gateway | Gateway API resources and roles | ✅ |
| ConfigMaps | 04 config-storage | configmaps-secrets | Creating; env, envFrom and volumes; exercise `resolve-env` | ✅ |
| Secrets (encoding, encryption at rest, external stores) | 04 config-storage | configmaps-secrets | Securing Secrets | ✅ |
| Config rollouts, immutable objects | 04 config-storage | configmaps-secrets | Rolling out configuration changes | ✅ |
| Volumes (emptyDir, projected) | 04 config-storage | storage | Ephemeral volumes | ✅ |
| PV / PVC / StorageClass, dynamic provisioning | 04 config-storage | storage | StorageClasses and volumeBindingMode; exercise `pv-binder-exercise` | ✅ |
| Access modes, reclaim policy, expansion, snapshots | 04 config-storage | storage | Access modes; Expansion, snapshots and reclaim | ✅ |
| HPA autoscaling | 05 operations | scaling-and-security | The Horizontal Pod Autoscaler; exercise `hpa-calculator` | ✅ |
| Namespaces, ResourceQuota, LimitRange, Pod Security | 05 operations | scaling-and-security | Namespaces, ResourceQuotas and LimitRanges | ✅ |
| RBAC and ServiceAccounts | 05 operations | scaling-and-security | RBAC and ServiceAccounts; exercise `rbac-netpol` | ✅ |
| Network policies | 05 operations | scaling-and-security | NetworkPolicies | ✅ |
| Helm | 05 operations | helm-kustomize-debugging | Helm charts, values and releases | ✅ |
| Kustomize | 05 operations | helm-kustomize-debugging | Kustomize bases, overlays and patches; exercise `kustomize-overlay` | ✅ |
| Debugging with kubectl | 05 operations | helm-kustomize-debugging | Reading Pod failure states; kubectl debugging toolkit; exercise `pod-triage` | ✅ |
| nodeSelector, node affinity | 06 production-operations | advanced-scheduling | nodeSelector and node affinity | ✅ |
| Pod affinity / anti-affinity | 06 production-operations | advanced-scheduling | Pod affinity and anti-affinity; example `pending-antiaffinity` | ✅ |
| Taints and tolerations (NoExecute, tolerationSeconds) | 06 production-operations | advanced-scheduling | Taints and tolerations; exercise `taint-filter` | ✅ |
| Topology spread constraints | 06 production-operations | advanced-scheduling | Topology spread constraints; example `skew-calc` | ✅ |
| PriorityClass and preemption | 06 production-operations | advanced-scheduling | PriorityClass and preemption | ✅ |
| PodDisruptionBudgets, cordon and drain | 06 production-operations | advanced-scheduling | PodDisruptionBudgets, cordon and drain; exercise `pdb-allowed` | ✅ |
| Logging architecture (node agents, log rotation) | 06 production-operations | observability | Logging architecture and kubectl logs | ✅ |
| Events as a signal (export, alerting) | 06 production-operations | observability | Events as an observability signal (triage use stays in 05 helm-kustomize-debugging) | ✅ |
| metrics-server, cAdvisor, kube-state-metrics | 06 production-operations | observability | The metrics landscape: who exposes what | ✅ |
| Prometheus, ServiceMonitor | 06 production-operations | observability | Prometheus on Kubernetes and the ServiceMonitor; exercise `parse-exposition` | ✅ |
| RED / USE, SLO burn-rate alerting | 06 production-operations | observability | RED, USE and SLO burn-rate alerting; exercise `burn-alert` | ✅ |
| Tracing (OpenTelemetry Collector) | 06 production-operations | observability | Tracing with the OpenTelemetry Collector | ✅ |
| CustomResourceDefinitions (schema, CEL, versions) | 06 production-operations | extending-kubernetes | CustomResourceDefinitions in depth; exercise `crd-design` | ✅ |
| Controllers and operators | 06 production-operations | extending-kubernetes | Controllers and the operator pattern; example `reconcile-sim` | ✅ |
| Finalizers and owner references | 06 production-operations | extending-kubernetes | Finalizers and owner references; exercise `finalizer-reconcile` | ✅ |
| Admission webhooks, ValidatingAdmissionPolicy | 06 production-operations | extending-kubernetes | Admission webhooks and ValidatingAdmissionPolicy; exercise `admission-check` | ✅ |
| GitOps (Argo CD, Flux) | 06 production-operations | extending-kubernetes | GitOps with Argo CD and Flux | ✅ |

## Course objectives → modules

| Objective | Covered in |
|---|---|
| Describe the control plane and node components | Module 01 |
| Deploy workloads with Pods, ReplicaSets and Deployments | Module 02 |
| Expose apps with Services and Ingress | Module 03 |
| Configure with ConfigMaps and Secrets | Module 04 |
| Scale, roll out and roll back safely | Modules 02 (deployments), 05 (HPA) and 06 (PodDisruptionBudgets, drains, SLO alerting) |

## Visualizations

`k8s-cluster` is used in: cluster-architecture, declarative-model, pods, deployments, services, scaling-and-security, advanced-scheduling, extending-kubernetes.

## Overlap notes

- Per-Pod event reading and `kubectl logs --previous` are taught once, in 05 helm-kustomize-debugging; 06 observability links there and covers cluster-wide collection, retention and alerting instead.
- 05 scaling-and-security mentions PodDisruptionBudgets and Karpenter only in passing; 06 advanced-scheduling is the full treatment.
- 05 mentions GitOps as the way to apply Helm/Kustomize output; 06 extending-kubernetes covers Argo CD and Flux in depth.
