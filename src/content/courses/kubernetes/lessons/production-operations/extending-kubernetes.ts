import type { Lesson } from "@/types/content";

const extendingKubernetes: Lesson = {
  slug: "extending-kubernetes",
  title: "Extending Kubernetes: CRDs, Operators, Admission Control and GitOps",
  level: "expert",
  minutes: 55,
  summary: "Teach the API server new resource types with CustomResourceDefinitions, automate them with controllers and operators (reconcile loops, finalizers, owner references), enforce policy at admission time with webhooks and CEL-based ValidatingAdmissionPolicies, and run the whole cluster declaratively from Git with Argo CD or Flux.",
  objectives: [
    "Define a CustomResourceDefinition with a structural schema, CEL validation, versions and a status subresource",
    "Explain the operator pattern: informers, work queues and idempotent reconcile functions",
    "Use finalizers and owner references correctly to clean up external and in-cluster resources",
    "Trace a request through the admission chain and write a ValidatingAdmissionPolicy",
    "Describe pull-based GitOps with Argo CD or Flux, including drift detection and self-healing",
  ],
  keyConcepts: ["CustomResourceDefinition", "Structural schema", "x-kubernetes-validations (CEL)", "Storage version", "Status subresource", "Controller / operator", "Informer and work queue", "Finalizer", "Owner reference", "Mutating / validating admission webhook", "ValidatingAdmissionPolicy", "GitOps", "Argo CD / Flux", "Drift"],

  what: `Kubernetes is not just a container scheduler; it is an **extensible API platform**. The same machinery that runs Deployments can manage anything you can describe declaratively:

- A **CustomResourceDefinition (CRD)** adds a new resource type (\`kind: Database\`, \`kind: Certificate\`) to the API server. It gets REST endpoints, kubectl support, RBAC, watch and storage in etcd for free.
- A **controller** watches objects and reconciles the world towards their spec. A controller that encodes operational knowledge for a specific application (backups, failover, upgrades) is called an **operator**.
- **Admission control** intercepts every create/update/delete after authentication and authorization, to **mutate** (inject defaults, sidecars) or **validate** (reject policy violations) objects before they are stored.
- **GitOps** applies the declarative model to delivery: Git holds the desired state of the cluster, and an in-cluster agent (Argo CD, Flux) continuously reconciles the cluster to match it.`,

  why: `Many production capabilities are not built into Kubernetes but feel native because of these extension points: cert-manager's \`Certificate\`, the Prometheus Operator's \`ServiceMonitor\`, CloudNativePG's \`Cluster\`, Karpenter's \`NodePool\`, Gateway API itself. Platform teams use the same tools to offer self-service abstractions ("create a \`Database\` object and you get a backed-up PostgreSQL") and to enforce guard rails ("no \`:latest\` images, every Pod must set memory limits, no privileged containers").

GitOps solves the delivery side: instead of CI jobs holding cluster-admin credentials and running \`kubectl apply\`, the cluster pulls from Git. Every change is a reviewed commit, rollbacks are \`git revert\`, and manual changes (drift) are detected and reverted automatically.`,

  how: `**CRDs.** Creating a CRD (\`apiextensions.k8s.io/v1\`) makes the API server serve \`/apis/<group>/<version>/namespaces/<ns>/<plural>\`. Objects are validated against an OpenAPI v3 **structural schema** (unknown fields are pruned) and optional **CEL rules**, then stored in etcd like built-in objects. Nothing happens beyond storage until a controller acts on them.

**Controllers.** A controller uses **informers** (a list followed by a long-running watch, with a local cache) to learn about changes, puts object keys on a rate-limited **work queue**, and a worker calls **Reconcile(key)**: read the current object from the cache, compare desired state with actual state, make changes, update \`status\`. Reconcile is **level-triggered** and **idempotent**: it must produce the right result no matter how many times or in which order it runs (see the [declarative model](/learn/kubernetes/architecture/declarative-model)).

**Admission chain** for a write request:

1. Authentication → authorization (RBAC).
2. **Mutating admission**: built-in plugins (e.g. ServiceAccount, DefaultTolerationSeconds, LimitRanger) and **MutatingAdmissionWebhooks**.
3. Schema validation of the (possibly mutated) object.
4. **Validating admission**: built-in plugins (PodSecurity, ResourceQuota), **ValidatingAdmissionPolicies** (CEL, in-process, GA since 1.30) and **ValidatingAdmissionWebhooks**.
5. Persist to etcd.

**GitOps.** An agent in the cluster polls (or is notified about) a Git repository, renders manifests (plain YAML, Kustomize, Helm), compares them with live objects (usually with server-side apply dry-run or a diff), and applies the differences. It reports **Synced/OutOfSync** and **Healthy/Degraded** status and can **self-heal** drift.`,

  subtopics: [
    {
      title: "CustomResourceDefinitions in depth",
      body: `Key parts of a CRD:

- \`spec.group\`, \`names\` (kind, plural, singular, shortNames, categories) and \`scope\` (Namespaced or Cluster).
- \`versions[]\`: each with \`served\` (exposed by the API) and exactly **one** \`storage: true\` version (how it is stored in etcd). Moving between versions with different schemas needs a **conversion webhook**; otherwise use \`conversion.strategy: None\` and keep versions compatible.
- \`schema.openAPIV3Schema\`: must be **structural** (types everywhere); unknown fields are **pruned** unless marked \`x-kubernetes-preserve-unknown-fields\`. Use \`required\`, \`enum\`, \`minimum\`, \`pattern\`, \`default\`.
- **CEL validation rules** (\`x-kubernetes-validations\`, GA since 1.29): cross-field checks such as \`self.minReplicas <= self.maxReplicas\`, and **transition rules** using \`oldSelf\` (\`self == oldSelf\` makes a field immutable).
- \`subresources.status\`: \`/status\` becomes a separate endpoint; users updating spec cannot overwrite status and vice versa, and \`metadata.generation\` increments only on spec changes. \`subresources.scale\` lets \`kubectl scale\` and the HPA work on the custom resource.
- \`additionalPrinterColumns\`: what \`kubectl get\` shows.`,
    },
    {
      title: "Controllers and the operator pattern",
      body: `Most operators are written in Go with **controller-runtime** (scaffolded by **Kubebuilder** or the Operator SDK); other options include kopf (Python), the Java Operator SDK and kube-rs (Rust). The building blocks:

- **Watches** on the primary resource and on owned resources (a Database operator watches \`Database\` objects and the StatefulSets it creates), so a change to either triggers reconciliation of the owner.
- **Reconcile** returns either success, an error (requeue with exponential backoff), or "requeue after N seconds" for polling external systems.
- **Status and conditions**: report progress with \`status.conditions\` (\`type: Ready\`, \`status: "True"\`, \`reason\`, \`message\`, \`observedGeneration\`), the same convention built-in objects use.
- **Leader election**: run two replicas for availability, with only one active (via a Lease object).

Operator maturity is often described as levels: basic install → seamless upgrades → full lifecycle (backup, restore) → deep insights (metrics, alerts) → autopilot (auto-scaling, auto-tuning). Before writing one, check whether a mature operator already exists; operators are long-lived software that must be maintained and upgraded with the cluster.`,
    },
    {
      title: "Finalizers and owner references",
      body: `**Owner references** link in-cluster children to their parent (\`metadata.ownerReferences\`, with \`controller: true\` on the managing owner). When the owner is deleted, the **garbage collector** deletes the dependents: \`background\` (default: owner gone immediately, children later), \`foreground\` (children first, owner keeps a \`foregroundDeletion\` finalizer until done) or \`orphan\` (children kept). Owner references cannot cross namespaces, and a namespaced child cannot be owned by a different namespace's object.

**Finalizers** handle cleanup the garbage collector cannot do, such as deleting a cloud database or DNS record:

1. The controller adds its finalizer (e.g. \`db.example.com/cleanup\`) to \`metadata.finalizers\` **before** creating the external resource.
2. A delete request does not remove the object; the API server sets \`metadata.deletionTimestamp\`.
3. The controller sees the timestamp, deletes the external resource, then **removes its finalizer**.
4. When the finalizer list is empty, the API server deletes the object.

If the controller is uninstalled first, objects hang in \`Terminating\` forever. Removing the finalizer by hand (\`kubectl patch ... --type=merge -p '{"metadata":{"finalizers":null}}'\`) unblocks deletion but **leaks** whatever the finalizer was protecting.`,
    },
    {
      title: "Admission webhooks and ValidatingAdmissionPolicy",
      body: `**Admission webhooks** are HTTPS services that receive an \`AdmissionReview\` and return allowed/denied (validating) or a JSON patch (mutating). Configuration objects (\`ValidatingWebhookConfiguration\`, \`MutatingWebhookConfiguration\`) define which operations and resources are sent, with \`namespaceSelector\`, \`objectSelector\`, \`matchConditions\` (CEL pre-filters), \`timeoutSeconds\` and \`failurePolicy\`:

- \`Fail\`: if the webhook is down, matching requests are **rejected**. Safe for security, but a dead webhook can block every Pod creation, including system Pods. Exclude \`kube-system\` and keep timeouts short.
- \`Ignore\`: requests pass if the webhook is unavailable.

**ValidatingAdmissionPolicy** (GA in 1.30) expresses validation in **CEL** evaluated inside the API server: no extra service, no network hop, no availability risk. A policy defines \`matchConstraints\` and \`validations\`; a **ValidatingAdmissionPolicyBinding** applies it to namespaces with \`validationActions\` (\`Deny\`, \`Warn\`, \`Audit\`) and optional parameters. The CEL equivalent for mutation, **MutatingAdmissionPolicy**, is newer and was still progressing through alpha/beta in 1.32–1.34.

Policy engines such as **Kyverno** and **OPA Gatekeeper** build on webhooks and offer libraries of ready-made policies, reporting and (Kyverno) mutation and generation.`,
      code: {
        language: "yaml",
        code: `apiVersion: admissionregistration.k8s.io/v1
kind: ValidatingAdmissionPolicy
metadata: { name: no-latest-and-limits }
spec:
  failurePolicy: Fail
  matchConstraints:
    resourceRules:
      - apiGroups: ["apps"]
        apiVersions: ["v1"]
        operations: ["CREATE", "UPDATE"]
        resources: ["deployments"]
  validations:
    - expression: >-
        object.spec.template.spec.containers.all(c,
          c.image.contains(':') && !c.image.endsWith(':latest'))
      message: "images must use an explicit tag other than :latest"
    - expression: >-
        object.spec.template.spec.containers.all(c,
          has(c.resources.limits) && 'memory' in c.resources.limits)
      message: "every container needs a memory limit"
---
apiVersion: admissionregistration.k8s.io/v1
kind: ValidatingAdmissionPolicyBinding
metadata: { name: no-latest-and-limits-prod }
spec:
  policyName: no-latest-and-limits
  validationActions: [Deny]
  matchResources:
    namespaceSelector:
      matchLabels: { env: production }`,
      },
    },
    {
      title: "GitOps with Argo CD and Flux",
      body: `The **OpenGitOps** principles: the desired state is **declarative**, **versioned and immutable** (Git), **pulled automatically** by agents, and **continuously reconciled**.

- **Argo CD**: an \`Application\` points at a repo path (plain YAML, Kustomize or Helm) and a destination cluster/namespace. \`syncPolicy.automated\` with \`prune: true\` (delete objects removed from Git) and \`selfHeal: true\` (revert manual changes). \`ApplicationSet\` generates Applications for many clusters or environments. Rich UI with diff and resource tree.
- **Flux**: composable controllers: \`GitRepository\`/\`OCIRepository\` sources, \`Kustomization\` (apply a path with \`prune\`, health checks and \`dependsOn\`), \`HelmRelease\`, plus image automation that commits new image tags back to Git.

Typical repository layout: application repos build and push images; an **environment repo** holds manifests per environment (Kustomize overlays or Helm values). Promotion is a pull request that bumps an image digest in the next environment. Secrets stay out of Git in plain form: use Sealed Secrets, SOPS, or the External Secrets Operator.

Compared with push-based CI deploys, GitOps removes cluster credentials from CI, gives an audit trail, and turns disaster recovery into "point a new cluster at the repo".`,
      code: {
        language: "yaml",
        code: `apiVersion: argoproj.io/v1alpha1
kind: Application
metadata: { name: checkout-prod, namespace: argocd }
spec:
  project: shop
  source:
    repoURL: https://github.com/acme/platform-envs.git
    targetRevision: main
    path: apps/checkout/overlays/prod
  destination:
    server: https://kubernetes.default.svc
    namespace: shop
  syncPolicy:
    automated: { prune: true, selfHeal: true }
    syncOptions: [ServerSideApply=true, CreateNamespace=true]`,
      },
    },
  ],

  syntax: {
    body: "A namespaced CRD with a structural schema, defaults, CEL validation, a status subresource and printer columns, followed by an instance.",
    code: {
      language: "yaml",
      code: `apiVersion: apiextensions.k8s.io/v1
kind: CustomResourceDefinition
metadata:
  name: databases.platform.example.com      # <plural>.<group>
spec:
  group: platform.example.com
  scope: Namespaced
  names: { kind: Database, plural: databases, singular: database, shortNames: [db] }
  versions:
    - name: v1alpha1
      served: true
      storage: true
      subresources: { status: {} }
      additionalPrinterColumns:
        - { name: Engine, type: string, jsonPath: .spec.engine }
        - { name: Ready, type: string, jsonPath: '.status.conditions[?(@.type=="Ready")].status' }
      schema:
        openAPIV3Schema:
          type: object
          properties:
            spec:
              type: object
              required: [engine, storageGiB]
              properties:
                engine: { type: string, enum: [postgres, mysql] }
                version: { type: string, default: "17" }
                storageGiB: { type: integer, minimum: 1, maximum: 1024 }
                replicas: { type: integer, minimum: 1, default: 1 }
              x-kubernetes-validations:
                - rule: "self.engine == oldSelf.engine"
                  message: "engine is immutable"
                - rule: "self.storageGiB >= oldSelf.storageGiB"
                  message: "storage can only grow"
            status:
              type: object
              x-kubernetes-preserve-unknown-fields: true
---
apiVersion: platform.example.com/v1alpha1
kind: Database
metadata: { name: orders, namespace: shop }
spec: { engine: postgres, storageGiB: 50, replicas: 2 }`,
    },
  },

  examples: [
    {
      id: "reconcile-sim",
      title: "An idempotent reconcile loop",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Desired: Database objects. Actual: "external" databases in a fake cloud.
const cloud = new Map();

function reconcile(db) {
  const actual = cloud.get(db.name);
  if (!actual) {
    cloud.set(db.name, { size: db.spec.storageGiB });
    return "created " + db.name;
  }
  if (actual.size !== db.spec.storageGiB) {
    actual.size = db.spec.storageGiB;
    return "resized " + db.name + " to " + actual.size;
  }
  return "no-op " + db.name;
}

const orders = { name: "orders", spec: { storageGiB: 50 } };
console.log(reconcile(orders));
console.log(reconcile(orders)); // running again changes nothing
orders.spec.storageGiB = 100;
console.log(reconcile(orders));
console.log(reconcile(orders));`,
      expectedOutput: `created orders
no-op orders
resized orders to 100
no-op orders`,
      explanation: "Reconcile compares desired and actual state and only acts on the difference, so calling it again (after a restart, a resync or a duplicate event) is harmless. This idempotence is what makes level-triggered controllers robust to missed or repeated events.",
    },
    {
      id: "stuck-terminating",
      title: "An object stuck in Terminating",
      level: "intermediate",
      language: "bash",
      code: `$ kubectl delete database orders -n shop
database.platform.example.com "orders" deleted
^C   # the command hangs

$ kubectl get database orders -n shop -o jsonpath='{.metadata.deletionTimestamp} {.metadata.finalizers}'
2026-12-08T09:12:44Z ["platform.example.com/cleanup"]

$ kubectl get deploy -n platform-system db-operator
Error from server (NotFound): deployments.apps "db-operator" not found
# The operator was uninstalled before its custom resources were deleted.

# Fix properly: reinstall the operator so it can run its cleanup, or delete the
# cloud database manually and only then remove the finalizer:
$ kubectl patch database orders -n shop --type=merge -p '{"metadata":{"finalizers":null}}'`,
      explanation: "A deletion only completes when every finalizer has been removed. Nothing removes a finalizer whose controller is gone. Removing it by hand works but skips the cleanup, which can leave a paid cloud database running. Uninstall order matters: delete custom resources first, then the operator, then the CRD.",
    },
    {
      id: "admission-flow",
      title: "Seeing admission policies at work",
      level: "advanced",
      language: "bash",
      code: `$ kubectl apply -n shop -f deploy-latest.yaml
The deployments "web" is invalid: : ValidatingAdmissionPolicy 'no-latest-and-limits'
with binding 'no-latest-and-limits-prod' denied request:
images must use an explicit tag other than :latest

# Try a policy safely first: bind it with Warn and Audit instead of Deny
$ kubectl apply -n staging -f deploy-latest.yaml
Warning: Validation failed for ValidatingAdmissionPolicy 'no-latest-and-limits'
with binding 'no-latest-and-limits-staging': images must use an explicit tag other than :latest
deployment.apps/web created

# Server-side dry run runs the full admission chain without persisting
$ kubectl apply -f deploy.yaml --dry-run=server`,
      explanation: "Rolling out a new policy with `validationActions: [Warn, Audit]` shows who would be affected without breaking deploys; switch to Deny once violations are fixed. `--dry-run=server` exercises mutating and validating admission, which client-side dry runs cannot.",
    },
    {
      id: "flux-kustomization",
      title: "Real-world: Flux reconciling an environment with drift correction",
      level: "real-world",
      language: "yaml",
      code: `apiVersion: source.toolkit.fluxcd.io/v1
kind: GitRepository
metadata: { name: platform-envs, namespace: flux-system }
spec:
  interval: 1m
  url: https://github.com/acme/platform-envs
  ref: { branch: main }
---
apiVersion: kustomize.toolkit.fluxcd.io/v1
kind: Kustomization
metadata: { name: shop-prod, namespace: flux-system }
spec:
  interval: 10m              # re-apply even without new commits: corrects drift
  sourceRef: { kind: GitRepository, name: platform-envs }
  path: ./apps/shop/overlays/prod
  prune: true                # delete objects removed from Git
  wait: true                 # wait for health before reporting Ready
  timeout: 5m
  dependsOn:
    - name: platform-crds    # install CRDs and operators first`,
      explanation: "The source controller fetches the repo every minute; the kustomize controller builds the overlay and applies it with server-side apply every 10 minutes or on a new revision. A hand-edited replica count is reverted at the next interval. `dependsOn` orders CRDs before the custom resources that need them.",
    },
  ],

  visualization: {
    id: "k8s-cluster",
    caption: "Every controller in the view, built-in or custom, follows the same loop: watch through the API server, compare desired with actual, act, write status. Operators simply add new kinds and new controllers to this picture.",
  },

  internals: `### How the API server serves a CRD

When a CRD is created, the **apiextensions-apiserver** (embedded in kube-apiserver) starts serving its endpoints dynamically and publishes it in discovery and OpenAPI, so kubectl and clients see it within seconds. Custom objects are stored in etcd as JSON (built-in types use protobuf) under \`/registry/<group>/<plural>/...\`. Defaulting and pruning run on every read from etcd and every write, so changing a schema default affects existing objects when they are next read.

### Informers and the cache

client-go's **shared informer** performs a LIST, then a WATCH from the returned \`resourceVersion\`. Events update a thread-safe local cache (the indexer) and invoke handlers that enqueue keys. If the watch breaks or the resourceVersion is too old (410 Gone), it relists. Controllers read from the cache, not the API server, which keeps load low but means a reconcile can see slightly stale data; optimistic concurrency (\`resourceVersion\` on update, 409 Conflict) protects writes.

### Admission webhook mechanics

The API server sends an \`AdmissionReview\` containing the object, old object, user info and operation. Mutating webhooks return a base64 JSON Patch; the API server may call mutating webhooks again (\`reinvocationPolicy: IfNeeded\`) if later mutations change the object. Webhooks must be fast (timeouts default to 10 s, max 30 s) and idempotent. ValidatingAdmissionPolicies compile CEL once and enforce a **cost budget**, so an expensive expression is rejected at creation time rather than slowing requests.

### Server-side apply in GitOps

Both Argo CD (with \`ServerSideApply=true\`) and Flux use **server-side apply** with their own field manager. Field ownership lets them coexist with other controllers (for example an HPA owning \`spec.replicas\`, if the manifests omit that field), and conflicts surface explicitly instead of silently overwriting.`,

  mistakes: [
    {
      title: "Creating the external resource before adding the finalizer",
      explanation: "If the controller crashes between creating a cloud resource and adding the finalizer, a deletion can complete without cleanup and leak the resource. Add the finalizer first (and persist it), then create.",
    },
    {
      title: "A fail-closed webhook that also matches kube-system",
      explanation: "With `failurePolicy: Fail` and no namespace exclusion, an outage of the webhook's own Pods blocks their recreation (and CNI, CoreDNS restarts): the cluster deadlocks. Exclude system namespaces, run the webhook with multiple replicas and a PDB, and prefer ValidatingAdmissionPolicy for simple checks.",
      wrong: { language: "yaml", code: `failurePolicy: Fail\nrules:\n  - { operations: ["*"], apiGroups: ["*"], apiVersions: ["*"], resources: ["*"] }` },
      right: { language: "yaml", code: `failurePolicy: Fail\ntimeoutSeconds: 3\nnamespaceSelector:\n  matchExpressions:\n    - { key: kubernetes.io/metadata.name, operator: NotIn, values: [kube-system, policy-system] }\nrules:\n  - { operations: ["CREATE", "UPDATE"], apiGroups: ["apps"], apiVersions: ["v1"], resources: ["deployments"] }` },
    },
    {
      title: "Writing status from spec updates (no status subresource)",
      explanation: "Without `subresources.status`, the controller's status writes and users' spec writes race on the same object, and `generation`/`observedGeneration` cannot tell whether the latest spec was processed. Enable the status subresource and update status via `/status`.",
    },
    {
      title: "kubectl edits on GitOps-managed resources",
      explanation: "A manual `kubectl scale` or `kubectl edit` is reverted by self-heal (or leaves the app OutOfSync). Make the change in Git; for emergencies, pause auto-sync explicitly and record why.",
    },
  ],

  bestPractices: [
    "Use existing, well-maintained operators before writing your own; treat any operator as critical software with upgrades and RBAC review.",
    "Give CRDs strict structural schemas, CEL rules for invariants and immutability, a status subresource and status conditions with `observedGeneration`.",
    "Write reconcile functions that are idempotent, level-triggered and safe to retry; add finalizers before creating external resources.",
    "Prefer ValidatingAdmissionPolicy for in-process CEL checks; for webhooks, set short timeouts, exclude system namespaces and run them highly available.",
    "Roll out new policies with Warn/Audit first, then Deny.",
    "Use pull-based GitOps with automated prune and self-heal for environments; keep secrets encrypted or external, never plain in Git.",
    "Delete custom resources before their operator and CRD when uninstalling.",
  ],

  interview: [
    {
      question: "What is the difference between a CRD and an operator?",
      answer: "A CRD only extends the API: it defines a new resource type that the API server validates and stores. It does nothing by itself. An operator is a controller (usually shipped with its CRDs) that watches those resources and reconciles real infrastructure or applications towards their spec, encoding operational knowledge such as provisioning, upgrades, backups and failover.",
      level: "intermediate",
    },
    {
      question: "How do finalizers work and what can go wrong with them?",
      answer: "A finalizer is a string in `metadata.finalizers`. When such an object is deleted, the API server only sets `deletionTimestamp`; the object stays until all finalizers are removed. The responsible controller performs cleanup (for example deleting a cloud resource) and then removes its finalizer. If the controller is gone or buggy, objects stay Terminating forever, and namespace deletion hangs. Removing the finalizer manually unblocks deletion but skips cleanup and can leak resources.",
      level: "advanced",
    },
    {
      question: "When would you use a ValidatingAdmissionPolicy instead of a validating webhook?",
      answer: "For checks expressible over the object (and parameters) in CEL: required labels, image tag rules, resource limits, securityContext settings. Policies run inside the API server, so there is no extra service to operate, no network latency and no availability risk. Webhooks remain necessary for logic needing external data or complex code, and for mutation where MutatingAdmissionPolicy is not yet available in your version.",
      level: "advanced",
    },
    {
      question: "Explain pull-based GitOps and how it handles drift.",
      answer: "An agent inside the cluster (Argo CD, Flux) watches a Git repository holding the desired manifests, renders them and applies the differences to the cluster, continuously. CI only pushes images and commits manifest changes; it never needs cluster credentials. Drift, meaning live state differing from Git, is detected on each comparison; with self-heal enabled the agent re-applies Git's state, otherwise the app is reported OutOfSync. Rollback is a Git revert.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "finalizer-reconcile",
      title: "A finalizer-aware reconcile step",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`reconcile(obj, external)\` for a \`Database\` controller using the finalizer \`"platform.example.com/cleanup"\`. It returns \`{ actions, finalizers }\` where \`actions\` lists what to do in order and \`finalizers\` is the object's new finalizer list.

- \`obj\` is \`{ deletionTimestamp, finalizers, spec: { storageGiB } }\` (\`deletionTimestamp\` is \`null\` when not deleting). \`external\` is \`null\` or \`{ storageGiB }\`.
- **Being deleted** (\`deletionTimestamp\` set): if our finalizer is present, emit \`"delete-external"\` (only if \`external\` exists) and then \`"remove-finalizer"\`, and return finalizers without ours. If our finalizer is absent, do nothing.
- **Not deleted**: if our finalizer is missing, emit \`"add-finalizer"\` and add it (append). Then emit \`"create-external"\` if \`external\` is null, or \`"resize-external"\` if its size differs from the spec.
- Never mutate the input; keep other finalizers untouched.`,
      requirements: ["Add the finalizer before creating", "Clean up before removing the finalizer", "Leave other controllers' finalizers alone", "Do nothing for objects being deleted without our finalizer"],
      input: `reconcile({ deletionTimestamp: null, finalizers: [], spec: { storageGiB: 10 } }, null)`,
      expectedOutput: `{ actions: ["add-finalizer", "create-external"], finalizers: ["platform.example.com/cleanup"] }`,
      starter: `const FINALIZER = "platform.example.com/cleanup";

function reconcile(obj, external) {
  const actions = [];
  if (!external) actions.push("create-external");
  return { actions, finalizers: obj.finalizers };
}
`,
      hints: [
        "Branch first on `obj.deletionTimestamp`; the two paths are independent.",
        "Use `obj.finalizers.includes(FINALIZER)` and `obj.finalizers.filter(f => f !== FINALIZER)`; build a new array instead of pushing into the input.",
        "In the normal path, the finalizer step comes first so a crash can never leave an external resource without a finalizer.",
      ],
      tests: [
        { description: "new object: add finalizer then create", call: `reconcile({ deletionTimestamp: null, finalizers: [], spec: { storageGiB: 10 } }, null)`, expected: { actions: ["add-finalizer", "create-external"], finalizers: ["platform.example.com/cleanup"] } },
        { description: "steady state does nothing", call: `reconcile({ deletionTimestamp: null, finalizers: ["platform.example.com/cleanup"], spec: { storageGiB: 10 } }, { storageGiB: 10 })`, expected: { actions: [], finalizers: ["platform.example.com/cleanup"] } },
        { description: "spec change resizes", call: `reconcile({ deletionTimestamp: null, finalizers: ["platform.example.com/cleanup"], spec: { storageGiB: 20 } }, { storageGiB: 10 })`, expected: { actions: ["resize-external"], finalizers: ["platform.example.com/cleanup"] } },
        { description: "deletion cleans up and keeps other finalizers", call: `reconcile({ deletionTimestamp: "2026-12-08T09:00:00Z", finalizers: ["other/protect", "platform.example.com/cleanup"], spec: { storageGiB: 10 } }, { storageGiB: 10 })`, expected: { actions: ["delete-external", "remove-finalizer"], finalizers: ["other/protect"] } },
        { description: "deletion with external already gone", call: `reconcile({ deletionTimestamp: "2026-12-08T09:00:00Z", finalizers: ["platform.example.com/cleanup"], spec: { storageGiB: 10 } }, null)`, expected: { actions: ["remove-finalizer"], finalizers: [] }, hidden: true },
        { description: "deleting without our finalizer is a no-op", call: `reconcile({ deletionTimestamp: "2026-12-08T09:00:00Z", finalizers: ["other/protect"], spec: { storageGiB: 10 } }, { storageGiB: 10 })`, expected: { actions: [], finalizers: ["other/protect"] }, hidden: true },
        { description: "input is not mutated", call: `(() => { const o = { deletionTimestamp: null, finalizers: [], spec: { storageGiB: 1 } }; reconcile(o, null); return o.finalizers.length; })()`, expected: 0, hidden: true },
      ],
      solution: `const FINALIZER = "platform.example.com/cleanup";

function reconcile(obj, external) {
  const actions = [];
  const has = obj.finalizers.includes(FINALIZER);

  if (obj.deletionTimestamp) {
    if (!has) return { actions, finalizers: [...obj.finalizers] };
    if (external) actions.push("delete-external");
    actions.push("remove-finalizer");
    return { actions, finalizers: obj.finalizers.filter((f) => f !== FINALIZER) };
  }

  let finalizers = [...obj.finalizers];
  if (!has) {
    actions.push("add-finalizer");
    finalizers = [...finalizers, FINALIZER];
  }
  if (!external) actions.push("create-external");
  else if (external.storageGiB !== obj.spec.storageGiB) actions.push("resize-external");
  return { actions, finalizers };
}`,
      explanation: "This is the canonical controller-runtime pattern. Adding the finalizer first guarantees cleanup can always run; removing it only after cleanup succeeded guarantees the object cannot disappear while the external resource still exists. The function is idempotent: running it again on the result produces no further actions (in a real controller, the actions would be executed and the object re-read before the next reconcile).",
    },
    {
      kind: "code",
      id: "admission-check",
      title: "Implement an admission policy in JavaScript",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`admit(pod)\` that mimics a ValidatingAdmissionPolicy for Pods. It returns \`{ allowed, violations }\`, where \`violations\` is an array of messages in this order, checked per container in the order of \`pod.spec.containers\`:

1. \`"<name>: image must have an explicit non-latest tag"\` if the image has no tag or ends with \`:latest\`. An image has a tag if the part after the last \`/\` contains \`:\`; an image pinned by digest (contains \`@sha256:\`) is always fine.
2. \`"<name>: memory limit required"\` if \`resources.limits.memory\` is missing (any part may be undefined).
3. \`"<name>: must not be privileged"\` if \`securityContext.privileged === true\`.

\`allowed\` is true when there are no violations.`,
      requirements: ["Handle registry hosts with ports (e.g. `registry:5000/app`)", "Accept digests", "Tolerate missing nested fields", "Report violations in a stable order"],
      input: `admit({ spec: { containers: [{ name: "app", image: "nginx", resources: { limits: { memory: "256Mi" } } }] } })`,
      expectedOutput: `{ allowed: false, violations: ["app: image must have an explicit non-latest tag"] }`,
      starter: `function admit(pod) {
  return { allowed: true, violations: [] };
}
`,
      hints: [
        "Use optional chaining: `c.resources?.limits?.memory`, `c.securityContext?.privileged`.",
        "For the tag, take `image.slice(image.lastIndexOf(\"/\") + 1)` and check whether it contains `:`; a host port like `registry:5000/` is before the last slash.",
      ],
      tests: [
        { description: "untagged image", call: `admit({ spec: { containers: [{ name: "app", image: "nginx", resources: { limits: { memory: "256Mi" } } }] } })`, expected: { allowed: false, violations: ["app: image must have an explicit non-latest tag"] } },
        { description: "compliant pod", call: `admit({ spec: { containers: [{ name: "app", image: "ghcr.io/acme/api:2.4.1", resources: { limits: { memory: "256Mi" } } }] } })`, expected: { allowed: true, violations: [] } },
        { description: "registry port is not a tag", call: `admit({ spec: { containers: [{ name: "app", image: "registry:5000/acme/api", resources: { limits: { memory: "1Gi" } } }] } }).violations`, expected: ["app: image must have an explicit non-latest tag"] },
        { description: "several violations in order", call: `admit({ spec: { containers: [{ name: "a", image: "busybox:latest", securityContext: { privileged: true } }, { name: "b", image: "redis@sha256:abc123" }] } }).violations`, expected: ["a: image must have an explicit non-latest tag", "a: memory limit required", "a: must not be privileged", "b: memory limit required"], hidden: true },
      ],
      solution: `function admit(pod) {
  const violations = [];
  for (const c of pod.spec.containers) {
    const image = c.image;
    const lastPart = image.slice(image.lastIndexOf("/") + 1);
    const pinned = image.includes("@sha256:");
    if (!pinned && (!lastPart.includes(":") || image.endsWith(":latest"))) {
      violations.push(c.name + ": image must have an explicit non-latest tag");
    }
    if (!c.resources?.limits?.memory) violations.push(c.name + ": memory limit required");
    if (c.securityContext?.privileged === true) violations.push(c.name + ": must not be privileged");
  }
  return { allowed: violations.length === 0, violations };
}`,
      explanation: "The same rules in CEL would be `object.spec.containers.all(c, ...)` expressions inside a ValidatingAdmissionPolicy. Reporting every violation at once (instead of the first) saves developers round-trips. Note the subtle image parsing: a colon before the last slash belongs to the registry host's port, not to a tag.",
    },
    {
      kind: "self-check",
      id: "crd-design",
      title: "Design a CRD for a self-service cache",
      difficulty: "hard",
      language: "yaml",
      prompt: "Your platform team wants to offer a namespaced `RedisCache` resource (group `cache.platform.example.com`, version `v1`). Write the CRD so that: `spec.memoryMiB` is required (64–16384), `spec.replicas` defaults to 1 (1–5), `spec.persistence` is a boolean defaulting to false, `spec.memoryMiB` can never shrink and `spec.persistence` cannot be changed after creation, the status is a separate subresource, `kubectl get rediscache` shows memory, replicas and Ready, and `kubectl scale` works on it.",
      requirements: [
        "Structural schema with types, bounds and defaults",
        "CEL transition rules using oldSelf",
        "Status and scale subresources",
        "additionalPrinterColumns",
      ],
      hints: [
        "Transition rules go in `x-kubernetes-validations` on the `spec` object: `self.memoryMiB >= oldSelf.memoryMiB`.",
        "The scale subresource needs `specReplicasPath: .spec.replicas` and `statusReplicasPath: .status.replicas`.",
      ],
      checklist: [
        "`metadata.name` is `rediscaches.cache.platform.example.com` (`<plural>.<group>`), with `scope: Namespaced`",
        "Exactly one version `v1` with `served: true` and `storage: true`",
        "`memoryMiB` is an integer with `minimum: 64`, `maximum: 16384` and listed in `required`",
        "`replicas` has `default: 1`, `minimum: 1`, `maximum: 5`; `persistence` is a boolean with `default: false`",
        "`x-kubernetes-validations` rules `self.memoryMiB >= oldSelf.memoryMiB` and `self.persistence == oldSelf.persistence`",
        "`subresources.status: {}` and `subresources.scale` with spec/status replica paths",
        "Three printer columns using jsonPath `.spec.memoryMiB`, `.spec.replicas` and the Ready condition",
      ],
      solution: `apiVersion: apiextensions.k8s.io/v1
kind: CustomResourceDefinition
metadata:
  name: rediscaches.cache.platform.example.com
spec:
  group: cache.platform.example.com
  scope: Namespaced
  names: { kind: RedisCache, plural: rediscaches, singular: rediscache, shortNames: [rc] }
  versions:
    - name: v1
      served: true
      storage: true
      subresources:
        status: {}
        scale:
          specReplicasPath: .spec.replicas
          statusReplicasPath: .status.replicas
      additionalPrinterColumns:
        - { name: Memory, type: integer, jsonPath: .spec.memoryMiB }
        - { name: Replicas, type: integer, jsonPath: .spec.replicas }
        - { name: Ready, type: string, jsonPath: '.status.conditions[?(@.type=="Ready")].status' }
      schema:
        openAPIV3Schema:
          type: object
          properties:
            spec:
              type: object
              required: [memoryMiB]
              properties:
                memoryMiB: { type: integer, minimum: 64, maximum: 16384 }
                replicas: { type: integer, minimum: 1, maximum: 5, default: 1 }
                persistence: { type: boolean, default: false }
              x-kubernetes-validations:
                - rule: "self.memoryMiB >= oldSelf.memoryMiB"
                  message: "memoryMiB can only grow"
                - rule: "self.persistence == oldSelf.persistence"
                  message: "persistence is immutable"
            status:
              type: object
              properties:
                replicas: { type: integer }
                conditions:
                  type: array
                  items:
                    type: object
                    required: [type, status]
                    properties:
                      type: { type: string }
                      status: { type: string }
                      reason: { type: string }
                      message: { type: string }
                      observedGeneration: { type: integer }
                      lastTransitionTime: { type: string, format: date-time }`,
      explanation: "Validation in the schema catches bad input at `kubectl apply` time, before any controller runs. Transition rules (`oldSelf`) are only evaluated on updates, so creation is unaffected. The status subresource separates user intent from controller observations, and the scale subresource lets `kubectl scale` and an HPA drive `spec.replicas` like they do for Deployments.",
    },
  ],

  quiz: [
    {
      id: "q-crd-alone",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Creating a CRD and a custom object is enough for Kubernetes to provision whatever the object describes.",
      answer: false,
      explanation: "A CRD only adds API storage and validation. A controller (operator) must watch the objects and act on them.",
    },
    {
      id: "q-admission-order",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "In which order does the API server process a create request?",
      options: [
        "Validating admission → mutating admission → authorization → etcd",
        "Authentication → authorization → mutating admission → schema validation → validating admission → etcd",
        "Mutating admission → authentication → etcd → validating admission",
        "Authorization → etcd → admission webhooks",
      ],
      answer: 1,
      explanation: "Mutation happens before validation so validators see the final object; nothing reaches etcd until every admission step has passed.",
    },
    {
      id: "q-terminating",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A custom resource has been in `Terminating` for a day and its operator has been uninstalled. What is the safest course of action?",
      options: [
        "Remove the finalizer immediately",
        "Reinstall the operator (or perform its cleanup manually), then let or make the finalizer be removed",
        "Delete the CRD",
        "Restart the API server",
      ],
      answer: 1,
      optionNotes: ["Unblocks deletion but skips cleanup, possibly leaking external resources.", null, "Deleting the CRD also waits on the objects' finalizers and loses the definitions.", "Has no effect on finalizers."],
      explanation: "The finalizer protects a cleanup step. Make sure the cleanup happens, then the finalizer can go.",
    },
    {
      id: "q-vap-ga",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What is the main operational advantage of ValidatingAdmissionPolicy over a validating webhook?",
      options: [
        "It can call external APIs",
        "It runs CEL inside the API server, so there is no extra service to keep available",
        "It can mutate objects",
        "It bypasses RBAC",
      ],
      answer: 1,
      explanation: "No network hop and no webhook deployment that can fail closed; CEL is compiled and cost-limited by the API server.",
    },
    {
      id: "q-gitops-drift",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "An engineer runs `kubectl scale deploy/checkout --replicas=10` on an Argo CD application with `selfHeal: true` and replicas defined in Git as 4. What happens?",
      options: ["10 replicas stay forever", "Argo CD detects drift and restores 4 replicas", "Argo CD deletes the Deployment", "The scale command is rejected"],
      answer: 1,
      explanation: "Self-heal re-applies the Git state when live state drifts. Make the change in Git, or let an HPA own replicas and omit the field from Git.",
    },
    {
      id: "q-cel-immutable",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Complete the CEL transition rule that makes `spec.engine` immutable (rule placed on `spec`): `self.engine == ____`",
      accepted: ["oldSelf.engine"],
      explanation: "`oldSelf` refers to the previous value on updates; transition rules are skipped on create.",
    },
  ],

  recap: [
    "CRDs extend the API with new kinds: structural schema, CEL validation, versions with one storage version, status and scale subresources.",
    "Controllers watch via informers, queue keys and run idempotent, level-triggered reconciles; operators encode application-specific operations.",
    "Owner references drive garbage collection of in-cluster children; finalizers block deletion until external cleanup is done.",
    "Admission: authn → authz → mutating → schema validation → validating → etcd; ValidatingAdmissionPolicy (CEL, GA 1.30) avoids webhook operations.",
    "Webhooks need short timeouts, HA and exclusions for system namespaces; roll out policies with Warn/Audit first.",
    "GitOps agents (Argo CD, Flux) pull from Git, apply continuously, prune and self-heal drift.",
  ],

  flashcards: [
    { id: "fc-crd", kind: "definition", front: "CustomResourceDefinition?", back: "An API object that adds a new resource type to the API server, with schema validation, storage in etcd and full kubectl/RBAC support." },
    { id: "fc-finalizer", kind: "concept", front: "What does a finalizer do on delete?", back: "The API server only sets `deletionTimestamp`; the object remains until controllers remove all finalizers after cleanup." },
    { id: "fc-statussub", kind: "concept", front: "Why enable the status subresource on a CRD?", back: "Separates spec (users) from status (controller) writes, and makes `generation` change only on spec updates." },
    { id: "fc-failpolicy", kind: "mistake", front: "Danger of `failurePolicy: Fail` webhooks?", back: "If the webhook is down, matching requests are rejected; matching kube-system can deadlock the cluster." },
    { id: "fc-vap", kind: "definition", front: "ValidatingAdmissionPolicy?", back: "In-process CEL validation in the API server (GA 1.30), applied via a ValidatingAdmissionPolicyBinding with Deny/Warn/Audit." },
    { id: "fc-gitops", kind: "concept", front: "The four OpenGitOps principles?", back: "Declarative, versioned and immutable, pulled automatically, continuously reconciled." },
  ],

  references: [
    { label: "Kubernetes Docs: Custom Resources", url: "https://kubernetes.io/docs/concepts/extend-kubernetes/api-extension/custom-resources/" },
    { label: "Kubernetes Docs: Extend the API with CustomResourceDefinitions", url: "https://kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definitions/" },
    { label: "Kubernetes Docs: Operator pattern", url: "https://kubernetes.io/docs/concepts/extend-kubernetes/operator/" },
    { label: "Kubernetes Docs: Finalizers", url: "https://kubernetes.io/docs/concepts/overview/working-with-objects/finalizers/" },
    { label: "Kubernetes Docs: Validating Admission Policy", url: "https://kubernetes.io/docs/reference/access-authn-authz/validating-admission-policy/" },
    { label: "Kubernetes Docs: Dynamic Admission Control", url: "https://kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/" },
    { label: "Argo CD documentation", url: "https://argo-cd.readthedocs.io/en/stable/" },
    { label: "Flux documentation", url: "https://fluxcd.io/flux/" },
  ],
};

export default extendingKubernetes;
