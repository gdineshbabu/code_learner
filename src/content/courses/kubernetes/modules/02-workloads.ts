import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 3: Pods                                                             */
/* -------------------------------------------------------------------------- */

const pods: Lesson = {
  slug: "pods",
  title: "Pods: Lifecycle, Probes, Resources and QoS",
  level: "beginner",
  minutes: 40,
  summary: "Learn what a Pod is, how it moves through its lifecycle, how liveness, readiness and startup probes work, and how requests and limits determine scheduling, throttling, OOM kills and QoS class.",
  objectives: [
    "Explain why the Pod, not the container, is the smallest deployable unit",
    "Describe Pod phases, container states and restart policies",
    "Configure liveness, readiness and startup probes for the right purpose",
    "Set CPU and memory requests and limits and predict the resulting QoS class",
    "Use init containers and native sidecar containers",
  ],
  keyConcepts: ["Pod", "Pod phase", "Container state", "restartPolicy", "Init container", "Sidecar container", "Liveness probe", "Readiness probe", "Startup probe", "Requests", "Limits", "QoS class", "OOMKilled"],

  what: `A **Pod** is the smallest unit Kubernetes runs: a group of one or more containers that are **scheduled together on the same node** and share:

- one **network namespace**: a single Pod IP; containers talk to each other over \`localhost\`;
- **volumes** declared in the Pod spec;
- a lifecycle: they start, run and are deleted as a unit.

Most Pods contain one application container. Extra containers are added for tightly coupled helpers: **init containers** that run to completion before the app starts, and **sidecars** (log shippers, proxies) that run alongside it.

You rarely create bare Pods. Controllers such as Deployments, StatefulSets and Jobs create them from a **Pod template**, because a bare Pod is not recreated if its node dies.`,

  why: `Pods solve two production problems:

1. **Co-location.** Some processes must share a network and disk to work (an app and its service-mesh proxy, a web server and a content-sync helper). The Pod guarantees they land on the same node and share localhost.
2. **A contract with the platform.** Through the Pod spec you tell Kubernetes *how much* CPU and memory the app needs (requests and limits), *how to know it is healthy* (liveness), *when it may receive traffic* (readiness), and *how to shut it down* (\`terminationGracePeriodSeconds\`, \`preStop\`).

Getting this contract wrong is the most common cause of production incidents on Kubernetes: Pods killed for exceeding memory limits, traffic sent to Pods that are not ready, liveness probes restarting healthy-but-slow apps in a loop, or nodes overcommitted because nobody set requests.`,

  how: `The life of a Pod:

1. **Pending**: the Pod is accepted but not running yet: waiting for scheduling, pulling images, or running init containers.
2. Once bound, the kubelet creates the **sandbox** (network namespace via CNI), runs **init containers one at a time** (each must exit 0), then starts app containers.
3. **Running**: at least one container is running (or starting/restarting).
4. **Succeeded** / **Failed**: all containers terminated; used by Jobs (\`restartPolicy: Never\` or \`OnFailure\`).
5. **Unknown**: the node stopped reporting.

While running, the kubelet:

- runs **probes**: a failing **startup** probe kills the container; until it succeeds the other probes are paused. A failing **liveness** probe restarts the container. A failing **readiness** probe marks the Pod *NotReady*, removing it from Service endpoints without restarting it.
- enforces **limits** through Linux **cgroups**: CPU over the limit is **throttled**; memory over the limit triggers the kernel **OOM killer** (exit code 137, reason \`OOMKilled\`).
- restarts crashed containers per \`restartPolicy\` (\`Always\` by default) with exponential back-off (10s, 20s, 40s … capped at 5 minutes): the **CrashLoopBackOff** state.

On deletion, the Pod is removed from endpoints, \`preStop\` hooks run, containers receive **SIGTERM**, and after \`terminationGracePeriodSeconds\` (default 30) any survivors get **SIGKILL**.`,

  subtopics: [
    {
      title: "Phases, container states and conditions",
      body: `The Pod **phase** is a coarse summary (\`Pending\`, \`Running\`, \`Succeeded\`, \`Failed\`, \`Unknown\`). Each container also has a **state**: \`Waiting\` (with a reason such as \`ContainerCreating\`, \`ImagePullBackOff\`, \`CrashLoopBackOff\`), \`Running\` or \`Terminated\` (with \`exitCode\` and \`reason\`).

Pod **conditions** give more detail: \`PodScheduled\`, \`Initialized\`, \`ContainersReady\` and \`Ready\`. Note that \`STATUS\` in \`kubectl get pods\` is a kubectl summary, not the phase: \`CrashLoopBackOff\` is a container waiting reason inside a Pod whose phase is still \`Running\`.`,
    },
    {
      title: "The three probes",
      body: `| Probe | Question it answers | On failure |
|---|---|---|
| **startupProbe** | Has the app finished starting? | Container killed and restarted (after \`failureThreshold\` × \`periodSeconds\`) |
| **livenessProbe** | Is the process stuck beyond recovery? | Container restarted |
| **readinessProbe** | Can it serve traffic *right now*? | Removed from Service endpoints; not restarted |

Probes can be \`httpGet\` (2xx/3xx = success), \`tcpSocket\`, \`exec\` (exit 0) or \`grpc\`. Key fields: \`initialDelaySeconds\`, \`periodSeconds\` (default 10), \`timeoutSeconds\` (default 1), \`failureThreshold\` (default 3), \`successThreshold\`.

> [!WARNING]
> A liveness probe must check only the process itself. If it calls the database, a database outage will restart **every** Pod at once and turn a partial outage into a total one. Dependency checks belong in readiness, if anywhere.`,
      code: {
        language: "yaml",
        code: `startupProbe:            # up to 30 x 2s = 60s to start
  httpGet: { path: /healthz, port: 8080 }
  periodSeconds: 2
  failureThreshold: 30
livenessProbe:           # restart if stuck for 3 x 10s
  httpGet: { path: /healthz, port: 8080 }
  periodSeconds: 10
  failureThreshold: 3
readinessProbe:          # stop traffic quickly when overloaded
  httpGet: { path: /ready, port: 8080 }
  periodSeconds: 5
  failureThreshold: 2`,
      },
    },
    {
      title: "Requests, limits and units",
      body: `- **requests**: what the scheduler reserves. CPU requests also set the container's relative CPU **weight** under contention.
- **limits**: the hard ceiling enforced by cgroups. CPU above the limit is **throttled** (the app slows down); memory above the limit is **OOM-killed**.

Units: CPU \`1\` = one core, \`500m\` = half a core. Memory uses \`Mi\`/\`Gi\` (powers of 2) or \`M\`/\`G\` (powers of 10): \`128Mi\` ≈ 134 MB. Writing \`128m\` for memory means 0.128 *bytes*, a classic typo.

If you set a limit but no request, the request defaults to the limit. Many teams set memory requests = limits (memory is not compressible) and omit CPU limits to avoid throttling, relying on CPU requests for fairness.

> [!NOTE]
> In-place Pod resize (changing a running container's CPU/memory without recreating it) is beta and on by default since Kubernetes 1.33; before that, any resource change replaced the Pod.`,
    },
    {
      title: "QoS classes and eviction",
      body: `Kubernetes derives a **QoS class** from requests and limits:

- **Guaranteed**: every container has CPU *and* memory limits, and requests equal limits.
- **Burstable**: at least one container has a CPU or memory request or limit, but the Guaranteed rules are not met.
- **BestEffort**: no container has any request or limit.

When a node runs short of memory, the kubelet **evicts** Pods. It first targets Pods whose usage exceeds their requests, ranked by priority and by how far usage exceeds the request, so BestEffort Pods (request 0) are evicted first and Guaranteed Pods last. The kernel OOM killer also uses QoS via \`oom_score_adj\`.`,
    },
    {
      title: "Init containers and native sidecars",
      body: `**Init containers** run sequentially before app containers: wait for a dependency, run migrations, render config files into a shared \`emptyDir\`.

**Sidecars** used to be ordinary extra containers, which caused problems: Jobs never finished because the sidecar kept running, and sidecars could start after the app. **Native sidecars** fix this: declare an *init container* with \`restartPolicy: Always\`. It starts before the app containers (in order), keeps running alongside them, is restarted if it exits, and is stopped **after** the app containers on termination. Introduced in 1.28, on by default since 1.29 (beta), and GA in **Kubernetes 1.33**.`,
      code: {
        language: "yaml",
        code: `spec:
  initContainers:
    - name: migrate                    # classic init: runs to completion first
      image: ghcr.io/example/api:2.4.1
      command: ["./migrate", "up"]
    - name: log-shipper                # native sidecar: keeps running
      image: fluent/fluent-bit:3.2
      restartPolicy: Always
  containers:
    - name: api
      image: ghcr.io/example/api:2.4.1`,
      },
    },
  ],

  syntax: {
    body: "A production-ready single-container Pod template (normally embedded in a Deployment):",
    code: {
      language: "yaml",
      filename: "pod.yaml",
      code: `apiVersion: v1
kind: Pod
metadata:
  name: api
  labels: { app.kubernetes.io/name: api }
spec:
  terminationGracePeriodSeconds: 30
  containers:
    - name: api
      image: ghcr.io/example/api:2.4.1
      ports:
        - name: http
          containerPort: 8080
      resources:
        requests: { cpu: 250m, memory: 256Mi }
        limits:   { memory: 256Mi }
      readinessProbe:
        httpGet: { path: /ready, port: http }
        periodSeconds: 5
      livenessProbe:
        httpGet: { path: /healthz, port: http }
        periodSeconds: 10
        failureThreshold: 3
      lifecycle:
        preStop:
          sleep: { seconds: 5 }   # let endpoints update before SIGTERM (sleep action: beta, on by default since 1.30)`,
    },
  },

  examples: [
    {
      id: "multi-container",
      title: "Two containers sharing localhost and a volume",
      level: "basic",
      language: "yaml",
      code: `apiVersion: v1
kind: Pod
metadata:
  name: web-with-sync
spec:
  volumes:
    - name: site
      emptyDir: {}
  containers:
    - name: nginx
      image: nginx:1.27
      volumeMounts:
        - { name: site, mountPath: /usr/share/nginx/html, readOnly: true }
    - name: git-sync
      image: registry.k8s.io/git-sync/git-sync:v4.4.0
      args: ["--repo=https://github.com/example/site", "--root=/data", "--link=current", "--period=60s"]
      volumeMounts:
        - { name: site, mountPath: /data }`,
      explanation: "Both containers are scheduled to the same node and share the `emptyDir` volume: `git-sync` writes files, nginx serves them. They also share a network namespace, so they could talk over `localhost`. This is the canonical reason a Pod can hold several containers: tightly coupled helpers that must live and die together.",
    },
    {
      id: "probe-sim",
      title: "How failureThreshold turns probe results into actions",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// One probe result per period (true = success). failureThreshold = 3.
function simulateLiveness(results, failureThreshold) {
  let consecutiveFailures = 0;
  let restarts = 0;
  results.forEach((ok, i) => {
    if (ok) {
      consecutiveFailures = 0;
      return;
    }
    consecutiveFailures++;
    if (consecutiveFailures === failureThreshold) {
      restarts++;
      console.log("t=" + (i + 1) * 10 + "s restart #" + restarts);
      consecutiveFailures = 0; // fresh container
    }
  });
  return restarts;
}

const probes = [true, false, false, true, false, false, false, true, false, false, false];
console.log("total restarts:", simulateLiveness(probes, 3));`,
      expectedOutput: `t=70s restart #1
t=110s restart #2
total restarts: 2`,
      explanation: "Two failures followed by a success reset the counter, so the blip at 20–30s causes nothing. Only **consecutive** failures reaching `failureThreshold` trigger a restart. With `periodSeconds: 10` and `failureThreshold: 3`, a stuck app is restarted after roughly 30 seconds. Readiness uses the same counting, but the action is \"remove from endpoints\" instead of \"restart\".",
    },
    {
      id: "qos-sim",
      title: "Predicting QoS and eviction order",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function qos(c) {
  const hasAny = c.requests || c.limits;
  if (!hasAny) return "BestEffort";
  const l = c.limits || {};
  const r = Object.assign({}, l, c.requests || {}); // requests default to limits
  const guaranteed = l.cpu && l.memory && r.cpu === l.cpu && r.memory === l.memory;
  return guaranteed ? "Guaranteed" : "Burstable";
}

const pods = [
  { name: "cache", c: { limits: { cpu: "500m", memory: "1Gi" } } },
  { name: "batch", c: {} },
  { name: "api", c: { requests: { cpu: "250m", memory: "256Mi" }, limits: { memory: "512Mi" } } },
];
const order = { BestEffort: 0, Burstable: 1, Guaranteed: 2 };
pods
  .map((p) => ({ name: p.name, qos: qos(p.c) }))
  .sort((a, b) => order[a.qos] - order[b.qos])
  .forEach((p, i) => console.log(i + 1, p.name, p.qos));`,
      expectedOutput: `1 batch BestEffort
2 api Burstable
3 cache Guaranteed`,
      explanation: "`cache` sets only limits; requests default to limits, so it is **Guaranteed**. `api` has requests that differ from limits (and no CPU limit): **Burstable**. `batch` has nothing: **BestEffort**, the first eviction candidate under memory pressure. (Real eviction ranks by whether usage exceeds requests, then priority, then the amount over requests; QoS is a good first approximation.)",
    },
    {
      id: "graceful-shutdown",
      title: "Real-world: zero-downtime shutdown",
      level: "real-world",
      language: "yaml",
      code: `spec:
  terminationGracePeriodSeconds: 45
  containers:
    - name: api
      image: ghcr.io/example/api:2.4.1
      lifecycle:
        preStop:
          exec:
            command: ["sh", "-c", "sleep 10"]   # wait for endpoint removal to propagate
      readinessProbe:
        httpGet: { path: /ready, port: 8080 }
        periodSeconds: 5

# Shutdown sequence when the Pod is deleted:
# 1. Pod marked Terminating -> removed from EndpointSlices (in parallel with step 2)
# 2. preStop runs (10s) while kube-proxy/ingress controllers stop routing to it
# 3. SIGTERM to PID 1 -> app stops accepting, drains in-flight requests
# 4. After 45s total, SIGKILL anything still running`,
      explanation: "Endpoint removal and SIGTERM happen **concurrently**, so without a `preStop` delay a fast-exiting app can still receive requests from load balancers that have not updated yet, causing 502s during every rollout. The grace period must cover preStop plus the app's drain time. The app must also handle SIGTERM: if PID 1 is a shell that does not forward signals, the app only dies at SIGKILL.",
    },
  ],

  visualization: {
    id: "k8s-cluster",
    caption: "Select a Pod to see its phase, container states and conditions. Make its readiness probe fail and notice it leaves the Service endpoints while staying Running; make liveness fail and watch the restart count increase.",
  },

  internals: `### The pause container and namespaces

When the kubelet creates a Pod, the CRI runtime first starts a tiny **sandbox** ("pause") container that holds the Pod's network namespace (and IPC namespace). The CNI plugin configures that namespace with the Pod IP. App containers then *join* it, which is why they share \`localhost\` and the IP, and why restarting an app container does not change the Pod IP.

### cgroups

Each Pod gets a cgroup under its QoS-class parent (\`kubepods/burstable/pod<uid>/\`). With **cgroup v2** (the default on modern distributions; cgroup v1 support is in maintenance mode since 1.31):

- CPU **requests** become \`cpu.weight\` (relative share under contention).
- CPU **limits** become \`cpu.max\` (quota per 100ms period). A container with limit \`500m\` gets 50ms of CPU per 100ms; a multi-threaded app can burn that in 10ms and then be throttled for 90ms, which shows up as latency spikes.
- Memory **limits** become \`memory.max\`; exceeding it invokes the OOM killer inside that cgroup.

### Restart back-off

The kubelet restarts crashed containers with exponential back-off starting at 10s and capped at 5 minutes, reset after a container runs successfully for 10 minutes. That is what \`CrashLoopBackOff\` means: "I will try again later".`,

  mistakes: [
    {
      title: "Liveness probe that checks dependencies",
      explanation: "If the liveness endpoint fails when the database is down, every replica restarts at once and the outage gets worse. Liveness should only detect a stuck process (deadlock, event loop blocked). Use readiness for \"temporarily cannot serve\".",
      wrong: { language: "yaml", code: `livenessProbe:\n  httpGet: { path: /health/deep, port: 8080 }   # pings DB, Redis, payment API\n  periodSeconds: 5\n  failureThreshold: 1` },
      right: { language: "yaml", code: `livenessProbe:\n  httpGet: { path: /healthz, port: 8080 }       # process responds at all\n  periodSeconds: 10\n  failureThreshold: 3\nreadinessProbe:\n  httpGet: { path: /ready, port: 8080 }         # may include critical deps` },
    },
    {
      title: "Using a long initialDelaySeconds instead of a startup probe",
      explanation: "A fixed `initialDelaySeconds: 120` delays failure detection for every restart and is still too short on a slow day. A startup probe allows a generous start window only once, then hands over to a fast liveness probe.",
    },
    {
      title: "Writing memory as `m`",
      explanation: "`memory: 512m` means 0.512 bytes, not 512 MiB. Use `Mi` or `Gi` for memory; `m` (millicores) is for CPU.",
      wrong: { language: "yaml", code: `resources:\n  limits: { memory: 512m }` },
      right: { language: "yaml", code: `resources:\n  limits: { memory: 512Mi }` },
    },
    {
      title: "Ignoring SIGTERM",
      explanation: "If the app runs under a shell script (`CMD ./start.sh`) that does not `exec` the process, SIGTERM goes to the shell, the app never drains, and it is SIGKILLed after the grace period. Use `exec` in scripts or an init like `tini`, and handle SIGTERM in code.",
    },
  ],

  bestPractices: [
    "Always set memory requests and limits (often equal) and CPU requests; add CPU limits only when you need hard isolation.",
    "Use readiness probes on every Service-backed container; use liveness probes sparingly and only for unrecoverable states.",
    "Use a startup probe for slow-starting apps instead of large initialDelaySeconds.",
    "Handle SIGTERM and add a short preStop delay for zero-downtime rollouts.",
    "Prefer native sidecars (`initContainers` with `restartPolicy: Always`) for helpers on Kubernetes 1.29+.",
    "Do not create bare Pods in production; use a controller so Pods are recreated after node failure.",
  ],

  interview: [
    {
      question: "What is the difference between liveness and readiness probes?",
      answer: "Liveness answers \"should this container be restarted?\"; on failure the kubelet kills and restarts it. Readiness answers \"should this Pod receive traffic now?\"; on failure the Pod is removed from Service endpoints but keeps running. Startup probes guard slow initialisation and pause the other probes until they succeed.",
      level: "beginner",
    },
    {
      question: "A container keeps restarting with exit code 137. What is happening?",
      answer: "137 = 128 + 9: the process received SIGKILL. With `reason: OOMKilled` it exceeded its memory limit (or the node ran out of memory). Without OOMKilled it might be a liveness probe failure or the grace period expiring after SIGTERM. Check `kubectl describe pod` (Last State), memory metrics, and raise the limit or fix the leak.",
      level: "intermediate",
    },
    {
      question: "Explain the three QoS classes and why they matter.",
      answer: "Guaranteed: all containers have CPU and memory limits equal to requests. Burstable: some requests/limits but not Guaranteed. BestEffort: none at all. Under node memory pressure the kubelet evicts BestEffort first, then Burstable Pods exceeding their requests, and Guaranteed last; the kernel OOM score follows the same order. Critical workloads should be Guaranteed or at least have accurate memory requests.",
      level: "intermediate",
    },
    {
      question: "Why can CPU limits hurt latency even when average CPU usage is low?",
      answer: "CFS quotas are enforced per 100ms period. A multi-threaded app can consume its whole quota in a short burst and then be throttled for the rest of the period, adding tens of milliseconds to requests. Average utilisation hides this; check `container_cpu_cfs_throttled_periods_total`. Many teams therefore set CPU requests but no CPU limits.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "qos-classifier",
      title: "Compute a Pod's QoS class",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`qosClass(containers)\` that returns \`"Guaranteed"\`, \`"Burstable"\` or \`"BestEffort"\` for a Pod.

Each container is \`{ requests?: { cpu?, memory? }, limits?: { cpu?, memory? } }\` with values as strings (\`"500m"\`, \`"1Gi"\`). Rules:

- If a resource has a limit but no request, the request **defaults to the limit**.
- **Guaranteed**: *every* container has both CPU and memory limits, and its (defaulted) requests equal the limits.
- **BestEffort**: *no* container has any request or limit.
- Otherwise **Burstable**.

Compare values as strings (assume they are written consistently).`,
      requirements: ["Apply request defaulting", "Check every container for Guaranteed", "Treat empty objects as no resources"],
      input: `qosClass([{ limits: { cpu: "1", memory: "1Gi" } }])`,
      expectedOutput: `"Guaranteed"`,
      starter: `function qosClass(containers) {
  // Decide BestEffort first, then check every container for Guaranteed.
  return "Burstable";
}
`,
      hints: [
        "A container has resources if any of requests.cpu, requests.memory, limits.cpu, limits.memory is set.",
        "Build the effective request per resource as `requests?.cpu ?? limits?.cpu`.",
        "Guaranteed requires `limits.cpu && limits.memory` and effective requests equal to them, for every container (use `every`).",
      ],
      tests: [
        { description: "limits only → Guaranteed", call: `qosClass([{ limits: { cpu: "1", memory: "1Gi" } }])`, expected: "Guaranteed" },
        { description: "nothing set → BestEffort", call: `qosClass([{}, { requests: {}, limits: {} }])`, expected: "BestEffort" },
        { description: "requests differ from limits → Burstable", call: `qosClass([{ requests: { cpu: "250m", memory: "256Mi" }, limits: { cpu: "500m", memory: "256Mi" } }])`, expected: "Burstable" },
        { description: "one container without resources → Burstable", call: `qosClass([{ requests: { cpu: "1", memory: "1Gi" }, limits: { cpu: "1", memory: "1Gi" } }, {}])`, expected: "Burstable" },
        { description: "missing CPU limit → Burstable", call: `qosClass([{ requests: { memory: "1Gi" }, limits: { memory: "1Gi" } }])`, expected: "Burstable", hidden: true },
        { description: "two equal containers → Guaranteed", call: `qosClass([{ requests: { cpu: "1", memory: "1Gi" }, limits: { cpu: "1", memory: "1Gi" } }, { limits: { cpu: "100m", memory: "64Mi" } }])`, expected: "Guaranteed", hidden: true },
      ],
      solution: `function qosClass(containers) {
  const has = (c) =>
    Boolean(c.requests?.cpu || c.requests?.memory || c.limits?.cpu || c.limits?.memory);
  if (!containers.some(has)) return "BestEffort";

  const guaranteed = containers.every((c) => {
    const limits = c.limits || {};
    if (!limits.cpu || !limits.memory) return false;
    const reqCpu = c.requests?.cpu ?? limits.cpu;      // defaulting
    const reqMem = c.requests?.memory ?? limits.memory;
    return reqCpu === limits.cpu && reqMem === limits.memory;
  });
  return guaranteed ? "Guaranteed" : "Burstable";
}`,
      explanation: "The API server defaults missing requests to limits before QoS is computed, which is why limit-only containers are Guaranteed. Guaranteed is an all-containers property: a single container without resources makes the whole Pod Burstable. BestEffort is the opposite extreme: nothing set anywhere.",
    },
    {
      kind: "self-check",
      id: "write-probes",
      title: "Configure probes for a slow-starting Java service",
      difficulty: "medium",
      language: "yaml",
      prompt: "A Spring Boot service takes up to 90 seconds to start, exposes `/actuator/health/liveness` and `/actuator/health/readiness` on port 8081, and must be restarted if it hangs for ~30 seconds. It needs 1 CPU and 1 GiB of memory, and must not be evicted before BestEffort/Burstable Pods. Write the container spec.",
      requirements: ["Startup, liveness and readiness probes", "Resources giving Guaranteed QoS", "Use named ports"],
      hints: ["Startup window = failureThreshold × periodSeconds ≥ 90s.", "Guaranteed QoS needs CPU and memory limits equal to requests."],
      checklist: [
        "startupProbe with `failureThreshold × periodSeconds` ≥ 90 (e.g. 30 × 3s or 10 × 10s)",
        "livenessProbe on `/actuator/health/liveness` with roughly 30s to detect a hang (e.g. period 10, threshold 3)",
        "readinessProbe on `/actuator/health/readiness`, separate from liveness",
        "`requests` and `limits` both `cpu: \"1\"` and `memory: 1Gi`",
        "No large `initialDelaySeconds` on the liveness probe",
      ],
      solution: `containers:
  - name: orders
    image: ghcr.io/example/orders:3.2.0
    ports:
      - { name: http, containerPort: 8080 }
      - { name: mgmt, containerPort: 8081 }
    resources:
      requests: { cpu: "1", memory: 1Gi }
      limits:   { cpu: "1", memory: 1Gi }
    startupProbe:
      httpGet: { path: /actuator/health/liveness, port: mgmt }
      periodSeconds: 3
      failureThreshold: 40        # 120s max start time
    livenessProbe:
      httpGet: { path: /actuator/health/liveness, port: mgmt }
      periodSeconds: 10
      failureThreshold: 3
    readinessProbe:
      httpGet: { path: /actuator/health/readiness, port: mgmt }
      periodSeconds: 5
      failureThreshold: 2`,
      explanation: "The startup probe absorbs the slow boot once, after which liveness can be aggressive. Readiness reacts fastest so traffic stops before anything restarts. Equal requests and limits for both resources give the Guaranteed QoS class.",
    },
  ],

  quiz: [
    {
      id: "q-pod-readiness",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What happens when a readiness probe fails?",
      options: ["The container is restarted", "The Pod is deleted", "The Pod is removed from Service endpoints but keeps running", "The node is cordoned"],
      answer: 2,
      explanation: "Readiness controls traffic, not lifecycle. The Pod keeps running and rejoins endpoints when the probe passes again.",
    },
    {
      id: "q-pod-qos",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What QoS class does this Pod get?",
      code: { language: "yaml", code: `containers:\n  - name: app\n    resources:\n      limits: { cpu: 500m, memory: 512Mi }` },
      options: ["BestEffort", "Burstable", "Guaranteed"],
      answer: 2,
      explanation: "Requests default to limits when only limits are set, so requests equal limits for CPU and memory: Guaranteed.",
    },
    {
      id: "q-pod-137",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "A container exceeded its memory limit. What `reason` does `kubectl describe pod` show in its last state?",
      accepted: ["OOMKilled"],
      explanation: "The kernel OOM killer terminates the process with SIGKILL (exit code 137), and the kubelet records reason `OOMKilled`.",
    },
    {
      id: "q-pod-cpu-limit",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A container that exceeds its CPU limit is killed.",
      answer: false,
      explanation: "CPU is compressible: the container is throttled. Only exceeding the memory limit gets it killed.",
    },
    {
      id: "q-pod-sidecar",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A Job's Pod never completes because its log-shipping sidecar keeps running after the main container exits. What is the modern fix?",
      options: ["Set `activeDeadlineSeconds`", "Declare the sidecar as an init container with `restartPolicy: Always`", "Use `restartPolicy: Never` on the Pod", "Add a liveness probe to the sidecar"],
      answer: 1,
      explanation: "Native sidecars (GA in 1.33) are stopped automatically once the main containers finish, so the Job can complete. Older workarounds involved the app signalling the sidecar to exit.",
    },
  ],

  recap: [
    "A Pod is one or more containers sharing a network namespace, volumes and a lifecycle on one node.",
    "Phases: Pending → Running → Succeeded/Failed; CrashLoopBackOff is a container waiting reason, not a phase.",
    "Startup gates the others; liveness restarts; readiness controls traffic.",
    "Requests drive scheduling; limits are enforced by cgroups (CPU throttled, memory OOM-killed).",
    "QoS: Guaranteed (requests = limits for CPU and memory everywhere), Burstable, BestEffort; eviction targets BestEffort first.",
    "Native sidecars are init containers with `restartPolicy: Always` (GA in 1.33).",
  ],

  flashcards: [
    { id: "fc-probes", kind: "concept", front: "Liveness vs readiness vs startup?", back: "Liveness failure → restart. Readiness failure → removed from endpoints. Startup → guards slow boot; other probes wait for it." },
    { id: "fc-qos", kind: "definition", front: "Guaranteed QoS requirements", back: "Every container has CPU and memory limits, and requests equal limits." },
    { id: "fc-137", kind: "interview", front: "Exit code 137?", back: "128 + 9 = SIGKILL. Usually OOMKilled (memory limit) or killed after the grace period." },
    { id: "fc-memm", kind: "mistake", front: "`memory: 512m` means?", back: "0.512 bytes. Use `512Mi`." },
    { id: "fc-sidecar", kind: "syntax", front: "How do you declare a native sidecar?", back: "An entry in `initContainers` with `restartPolicy: Always`." },
  ],

  references: [
    { label: "Kubernetes: Pod Lifecycle", url: "https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/" },
    { label: "Kubernetes: Configure Liveness, Readiness and Startup Probes", url: "https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/" },
    { label: "Kubernetes: Resource Management for Pods and Containers", url: "https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/" },
    { label: "Kubernetes: Pod Quality of Service Classes", url: "https://kubernetes.io/docs/concepts/workloads/pods/pod-qos/" },
    { label: "Kubernetes: Sidecar Containers", url: "https://kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 4: ReplicaSets and Deployments                                      */
/* -------------------------------------------------------------------------- */

const deployments: Lesson = {
  slug: "deployments",
  title: "ReplicaSets and Deployments: Rolling Updates and Rollbacks",
  level: "intermediate",
  minutes: 40,
  summary: "See how Deployments manage ReplicaSets to roll out new versions with maxSurge and maxUnavailable, how to pause, monitor and roll back, and how Recreate differs from RollingUpdate.",
  objectives: [
    "Explain the relationship between Deployments, ReplicaSets and Pods",
    "Calculate how maxSurge and maxUnavailable bound a rolling update, including percentage rounding",
    "Monitor, pause, resume and roll back rollouts with kubectl",
    "Use minReadySeconds, progressDeadlineSeconds and revisionHistoryLimit",
  ],
  keyConcepts: ["ReplicaSet", "Deployment", "pod-template-hash", "RollingUpdate", "Recreate", "maxSurge", "maxUnavailable", "minReadySeconds", "progressDeadlineSeconds", "Rollback", "revisionHistoryLimit"],

  what: `A **ReplicaSet** keeps a fixed number of identical Pods running. A **Deployment** sits on top and manages **ReplicaSets over time**: every time you change the Pod template (new image, new env var), the Deployment creates a **new ReplicaSet** and gradually shifts replicas from the old one to the new one. This is a **rolling update**.

Old ReplicaSets are kept (scaled to zero) as **revision history**, which is what makes \`kubectl rollout undo\` possible.

You almost never create ReplicaSets yourself: Deployments are the standard way to run stateless applications.`,

  why: `Shipping a new version should not require downtime or a maintenance window. Doing it by hand means: start some new instances, check they are healthy, send them traffic, stop some old ones, repeat, and if something goes wrong, reverse the whole process under pressure.

A Deployment automates exactly that loop, gated on **readiness**, with two knobs that trade speed against capacity and cost:

- **maxSurge**: how many *extra* Pods may exist above the desired count during the rollout (needs spare cluster capacity).
- **maxUnavailable**: how many Pods may be *missing* below the desired count (reduces serving capacity).

If new Pods never become ready, the rollout stops progressing instead of replacing all healthy Pods with broken ones, and you can roll back with one command.`,

  how: `When the Pod template changes:

1. The Deployment controller hashes the template (\`pod-template-hash\`) and creates a new ReplicaSet with that label, initially with 0 replicas.
2. It computes the bounds: **at most** \`replicas + maxSurge\` Pods in total, and **at least** \`replicas − maxUnavailable\` *available* Pods.
3. It **scales up** the new ReplicaSet as far as the surge bound allows.
4. As new Pods become **available** (Ready for at least \`minReadySeconds\`), it **scales down** old ReplicaSets as far as the availability bound allows.
5. Steps 3–4 repeat on every change in Pod readiness until the new ReplicaSet has all replicas and old ones are at 0.

Percentages are resolved against \`replicas\`: **maxSurge rounds up**, **maxUnavailable rounds down**. Defaults are 25% / 25%. Both cannot be 0.

If no progress is made for \`progressDeadlineSeconds\` (default 600), the Deployment's \`Progressing\` condition becomes \`False\` with reason \`ProgressDeadlineExceeded\`. Kubernetes does **not** roll back automatically: your pipeline (or a tool such as Argo Rollouts) must react.`,

  subtopics: [
    {
      title: "ReplicaSets and the pod-template-hash",
      body: `A ReplicaSet has a selector, a replica count and a Pod template. It counts matching Pods it owns and creates or deletes Pods to match \`replicas\`. Changing a ReplicaSet's template does **not** update existing Pods: only newly created ones use it. That limitation is why Deployments create a *new* ReplicaSet per template version.

The Deployment adds \`pod-template-hash\` to each ReplicaSet's selector and Pod labels, so the old and new ReplicaSets never select each other's Pods even though both match the Deployment's selector.`,
    },
    {
      title: "RollingUpdate vs Recreate",
      body: `- **RollingUpdate** (default): old and new versions run side by side during the rollout. Your app must tolerate mixed versions (backwards-compatible APIs and database schemas).
- **Recreate**: scale old Pods to zero, *then* create new ones. Causes downtime, but guarantees two versions never run together, which is needed for apps that cannot share a resource (e.g. a single-writer volume with \`ReadWriteOnce\`) or that perform incompatible migrations on start.`,
      code: {
        language: "yaml",
        code: `spec:
  replicas: 10
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 25%        # ceil(2.5)  = 3 extra Pods allowed  -> at most 13
      maxUnavailable: 25%  # floor(2.5) = 2 Pods may be missing -> at least 8 available
  minReadySeconds: 10      # a Pod must be Ready for 10s to count as available
  progressDeadlineSeconds: 300
  revisionHistoryLimit: 5`,
      },
    },
    {
      title: "Choosing maxSurge and maxUnavailable",
      body: `| Setting | Effect | When to use |
|---|---|---|
| \`maxSurge: 1, maxUnavailable: 0\` | Never below full capacity; one extra Pod at a time; slow | Small services where capacity matters |
| \`maxSurge: 25%, maxUnavailable: 25%\` | Default balance | Most stateless services |
| \`maxSurge: 100%, maxUnavailable: 0\` | Doubles Pods briefly; fastest without capacity loss | Enough headroom, quick rollouts |
| \`maxSurge: 0, maxUnavailable: 1\` | No extra Pods; temporarily reduced capacity | Tight quotas, licence-limited software |`,
    },
    {
      title: "Rollout history and rollback",
      body: `Each ReplicaSet records a revision number in the \`deployment.kubernetes.io/revision\` annotation. \`kubectl rollout undo\` simply copies an old ReplicaSet's template back into the Deployment, which triggers a *new* rolling update toward that template (and gives it a new revision number).

\`revisionHistoryLimit\` (default 10) controls how many old ReplicaSets are kept. Setting it to 0 makes rollback impossible.

The \`CHANGE-CAUSE\` column comes from the \`kubernetes.io/change-cause\` annotation; the old \`--record\` flag that set it is deprecated, so set the annotation yourself in CI.`,
      code: {
        language: "bash",
        code: `kubectl set image deployment/api api=ghcr.io/example/api:2.5.0
kubectl annotate deployment/api kubernetes.io/change-cause="deploy 2.5.0 (commit 9f1c2ab)"
kubectl rollout status deployment/api --timeout=5m   # non-zero exit if it fails/times out
kubectl rollout history deployment/api
kubectl rollout undo deployment/api                  # back to previous revision
kubectl rollout undo deployment/api --to-revision=3
kubectl rollout pause deployment/api                 # batch several edits
kubectl rollout resume deployment/api
kubectl rollout restart deployment/api               # new rollout with same image`,
      },
    },
  ],

  syntax: {
    code: {
      language: "yaml",
      filename: "deployment.yaml",
      code: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
spec:
  replicas: 4
  revisionHistoryLimit: 5
  minReadySeconds: 5
  strategy:
    type: RollingUpdate
    rollingUpdate: { maxSurge: 1, maxUnavailable: 0 }
  selector:
    matchLabels: { app.kubernetes.io/name: api }
  template:
    metadata:
      labels: { app.kubernetes.io/name: api }
    spec:
      containers:
        - name: api
          image: ghcr.io/example/api:2.5.0
          readinessProbe:
            httpGet: { path: /ready, port: 8080 }`,
    },
  },

  examples: [
    {
      id: "resolve-percentages",
      title: "Resolving percentage values",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function resolve(value, replicas, roundUp) {
  if (typeof value === "number") return value;
  const raw = (parseInt(value, 10) / 100) * replicas;
  return roundUp ? Math.ceil(raw) : Math.floor(raw);
}

for (const replicas of [1, 3, 10]) {
  const surge = resolve("25%", replicas, true);
  const unavailable = resolve("25%", replicas, false);
  console.log(
    "replicas=" + replicas,
    "maxSurge=" + surge,
    "maxUnavailable=" + unavailable,
    "pods between " + (replicas - unavailable) + " and " + (replicas + surge)
  );
}`,
      expectedOutput: `replicas=1 maxSurge=1 maxUnavailable=0 pods between 1 and 2
replicas=3 maxSurge=1 maxUnavailable=0 pods between 3 and 4
replicas=10 maxSurge=3 maxUnavailable=2 pods between 8 and 13`,
      explanation: "Rounding surge up and unavailability down is the safe choice: with small replica counts the default 25% becomes \"one extra Pod, never fewer than desired\", so a single-replica Deployment still rolls without downtime (if a node has room for the surge Pod).",
    },
    {
      id: "rollout-trace",
      title: "Watching ReplicaSets during a rollout",
      level: "intermediate",
      language: "text",
      code: `$ kubectl get rs -l app.kubernetes.io/name=api -w
NAME             DESIRED   CURRENT   READY   AGE
api-7c9d6f5b8    4         4         4       3d     # old (2.4.1)
api-5f8b7c6d9    1         1         0       1s     # new (2.5.0), surge pod
api-5f8b7c6d9    1         1         1       8s
api-7c9d6f5b8    3         4         4       8s     # old scaled down by one
api-5f8b7c6d9    2         2         1       9s
...
api-7c9d6f5b8    0         0         0       3d     # kept for rollback
api-5f8b7c6d9    4         4         4       40s`,
      explanation: "With `maxSurge: 1, maxUnavailable: 0` and 4 replicas, total Pods never exceed 5 and available Pods never drop below 4. Each new Pod must become Ready before an old one is removed. The old ReplicaSet stays at 0 replicas: that is the revision `rollout undo` returns to.",
    },
    {
      id: "rollout-planner",
      title: "Simulating the controller's scale-up / scale-down rounds",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Assumes new Pods become available immediately after creation.
function simulate(replicas, surge, unavailable) {
  let oldPods = replicas, newPods = 0;
  const rounds = [];
  while (newPods < replicas || oldPods > 0) {
    const room = replicas + surge - (oldPods + newPods);
    newPods += Math.max(0, Math.min(replicas - newPods, room));          // scale up
    const removable = oldPods + newPods - (replicas - unavailable);
    oldPods -= Math.max(0, Math.min(oldPods, removable));                 // scale down
    rounds.push("old=" + oldPods + " new=" + newPods);
  }
  return rounds;
}

console.log(simulate(4, 1, 0).join(" | "));
console.log(simulate(4, 0, 1).join(" | "));
console.log(simulate(4, 4, 0).join(" | "));`,
      expectedOutput: `old=3 new=1 | old=2 new=2 | old=1 new=3 | old=0 new=4
old=3 new=0 | old=2 new=1 | old=1 new=2 | old=0 new=3 | old=0 new=4
old=0 new=4`,
      explanation: "Surge-only rollouts keep full capacity and need one extra Pod of headroom. Unavailable-only rollouts need no extra capacity but run with 3 of 4 Pods for the whole rollout. A 100% surge replaces everything in one round, at the cost of briefly doubling resource requests. The real controller interleaves these steps as readiness events arrive, but the bounds it enforces are exactly these.",
    },
    {
      id: "ci-rollout",
      title: "Real-world: gating a CI deploy on rollout status",
      level: "real-world",
      language: "bash",
      code: `#!/usr/bin/env bash
set -euo pipefail
IMAGE="ghcr.io/example/api:\${GIT_SHA}"

kubectl -n shop set image deployment/api api="$IMAGE"
kubectl -n shop annotate deployment/api kubernetes.io/change-cause="deploy \${GIT_SHA}" --overwrite

if ! kubectl -n shop rollout status deployment/api --timeout=5m; then
  echo "Rollout failed, rolling back" >&2
  kubectl -n shop rollout undo deployment/api
  kubectl -n shop rollout status deployment/api --timeout=5m
  exit 1
fi`,
      explanation: "`rollout status` exits non-zero when `progressDeadlineSeconds` is exceeded or the timeout hits, giving CI a clear signal. Because Kubernetes never rolls back on its own, the pipeline does it explicitly. In a GitOps setup you would instead revert the commit, so Git stays the source of truth.",
    },
  ],

  visualization: {
    id: "k8s-cluster",
    caption: "Start a rolling update and adjust maxSurge and maxUnavailable. Watch the total Pod count stay within replicas + surge and available Pods never drop below replicas − unavailable. Make the new image fail readiness to see the rollout stall.",
  },

  internals: `### The Deployment controller's sync

On every relevant event (Deployment changed, ReplicaSet changed, Pod readiness changed) the controller:

1. Lists ReplicaSets owned by the Deployment and finds the one whose template hash matches the current template (creating it if missing).
2. If the Deployment is **paused**, only syncs scale and status.
3. For RollingUpdate, runs \`reconcileNewReplicaSet\` (scale up within \`replicas + maxSurge\`) and \`reconcileOldReplicaSets\` (scale down while keeping \`replicas − maxUnavailable\` available). It first cleans up **unhealthy** old Pods, which can be removed without reducing availability.
4. Updates status: \`updatedReplicas\`, \`readyReplicas\`, \`availableReplicas\`, \`unavailableReplicas\` and conditions.

### Proportional scaling

If you scale a Deployment *during* a rollout (or an HPA does), the extra replicas are distributed across the active ReplicaSets **proportionally** to their size, so a half-finished rollout keeps its old/new ratio rather than putting all new replicas on one version.

### Availability vs readiness

A Pod is **available** once it has been Ready for \`minReadySeconds\`. Setting a small \`minReadySeconds\` catches Pods that pass readiness and crash a few seconds later, slowing a bad rollout before it replaces many healthy Pods.`,

  mistakes: [
    {
      title: "Using the `latest` tag",
      explanation: "If the image reference does not change, the Pod template does not change, so no rollout happens; and nodes may run different images depending on cache. Rollbacks become meaningless. Use immutable tags (version or Git SHA) or digests.",
      wrong: { language: "yaml", code: `image: ghcr.io/example/api:latest` },
      right: { language: "yaml", code: `image: ghcr.io/example/api:2.5.0@sha256:4c1f...e9a2` },
    },
    {
      title: "No readiness probe",
      explanation: "Without a readiness probe a Pod is Ready as soon as its containers start, so the Deployment happily replaces every healthy Pod with ones that crash or return errors. Readiness is what gates a rolling update.",
    },
    {
      title: "Setting replicas in the manifest when an HPA manages it",
      explanation: "Every `kubectl apply` resets `replicas` to the manifest value, undoing autoscaling and causing a scaling spike. Omit `spec.replicas` when an HPA owns it.",
    },
    {
      title: "Expecting automatic rollback",
      explanation: "`ProgressDeadlineExceeded` only marks the Deployment as failed. The broken ReplicaSet keeps its Pods and the old one keeps serving. Something (CI, Argo Rollouts, a human) must run `rollout undo`.",
    },
  ],

  bestPractices: [
    "Always define readiness probes; consider a small `minReadySeconds` to catch crash-after-ready.",
    "Use immutable image tags or digests so each change produces a new revision.",
    "Choose maxSurge/maxUnavailable deliberately; `maxUnavailable: 0` for capacity-sensitive services.",
    "Gate pipelines on `kubectl rollout status --timeout` and roll back (or revert in Git) on failure.",
    "Keep schema and API changes backwards compatible so old and new versions can run together.",
    "Set `kubernetes.io/change-cause` so `rollout history` is meaningful.",
  ],

  interview: [
    {
      question: "How does a Deployment perform a rolling update?",
      answer: "It creates a new ReplicaSet for the new Pod template and alternates between scaling the new ReplicaSet up (bounded by replicas + maxSurge total Pods) and scaling old ones down (keeping at least replicas − maxUnavailable available), progressing as new Pods become available. Old ReplicaSets are kept at zero replicas for rollback.",
      level: "intermediate",
    },
    {
      question: "With 10 replicas, maxSurge 25% and maxUnavailable 25%, what are the bounds?",
      answer: "maxSurge rounds up: ceil(2.5) = 3, so at most 13 Pods. maxUnavailable rounds down: floor(2.5) = 2, so at least 8 available.",
      level: "intermediate",
    },
    {
      question: "How does `kubectl rollout undo` work internally?",
      answer: "It finds the ReplicaSet for the target revision and copies its Pod template back into the Deployment spec. That is a normal template change, so the controller performs a regular rolling update toward the old template, reusing the existing old ReplicaSet (matching hash) and assigning it a new revision number.",
      level: "advanced",
    },
    {
      question: "When would you choose the Recreate strategy?",
      answer: "When two versions must never run simultaneously: incompatible database migrations, a ReadWriteOnce volume that only one Pod can mount, or software with singleton licensing. You accept downtime between the old Pods terminating and new ones becoming ready.",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "rolling-update-planner",
      title: "Rolling update planner",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`planRollout(replicas, maxSurge, maxUnavailable)\` returning \`{ surge, unavailable, rounds }\`.

1. \`maxSurge\` and \`maxUnavailable\` are numbers or percentage strings like \`"25%"\`. Resolve percentages against \`replicas\`: **surge rounds up**, **unavailable rounds down**.
2. If both resolved values are 0, throw an \`Error\` with message \`"maxSurge and maxUnavailable cannot both be 0"\`.
3. Simulate rounds starting from \`old = replicas, new = 0\`. Each round: first **scale up** the new ReplicaSet by \`min(replicas − new, replicas + surge − (old + new))\` (never negative), then **scale down** old by \`min(old, (old + new) − (replicas − unavailable))\` (never negative). New Pods are available immediately.
4. After each round push \`[old, new]\` to \`rounds\`. Stop when \`old === 0\` and \`new === replicas\`.`,
      requirements: ["Percentage rounding rules", "Validation error", "Scale up before scale down each round", "Stop exactly at the target"],
      input: `planRollout(4, 1, 0)`,
      expectedOutput: `{ surge: 1, unavailable: 0, rounds: [[3,1],[2,2],[1,3],[0,4]] }`,
      starter: `function planRollout(replicas, maxSurge, maxUnavailable) {
  const toCount = (v) => (typeof v === "number" ? v : Math.round((parseInt(v, 10) / 100) * replicas));
  const surge = toCount(maxSurge);
  const unavailable = toCount(maxUnavailable);
  const rounds = [];
  // simulate here
  return { surge, unavailable, rounds };
}
`,
      hints: [
        "Write a helper `resolve(value, roundUp)`: numbers pass through; for strings compute `parseInt(value) / 100 * replicas` and apply `Math.ceil` or `Math.floor`.",
        "Inside a `while (old > 0 || nw < replicas)` loop, compute the scale-up amount and clamp it with `Math.max(0, …)`.",
        "Scale-down removable = `old + nw - (replicas - unavailable)`, clamped to `[0, old]`.",
      ],
      tests: [
        { description: "surge only", call: "planRollout(4, 1, 0)", expected: { surge: 1, unavailable: 0, rounds: [[3, 1], [2, 2], [1, 3], [0, 4]] } },
        { description: "unavailable only", call: "planRollout(3, 0, 1)", expected: { surge: 0, unavailable: 1, rounds: [[2, 0], [1, 1], [0, 2], [0, 3]] } },
        { description: "percentages round surge up and unavailable down", call: `planRollout(10, "25%", "25%")`, expected: { surge: 3, unavailable: 2, rounds: [[5, 3], [0, 8], [0, 10]] } },
        { description: "both zero throws", call: `(() => { try { planRollout(3, 0, "10%"); return "no error"; } catch (e) { return e.message; } })()`, expected: "maxSurge and maxUnavailable cannot both be 0" },
        { description: "single replica with defaults", call: `planRollout(1, "25%", "25%")`, expected: { surge: 1, unavailable: 0, rounds: [[0, 1]] }, hidden: true },
      ],
      solution: `function planRollout(replicas, maxSurge, maxUnavailable) {
  const resolve = (value, roundUp) => {
    if (typeof value === "number") return value;
    const raw = (parseInt(value, 10) / 100) * replicas;
    return roundUp ? Math.ceil(raw) : Math.floor(raw);
  };
  const surge = resolve(maxSurge, true);
  const unavailable = resolve(maxUnavailable, false);
  if (surge === 0 && unavailable === 0) {
    throw new Error("maxSurge and maxUnavailable cannot both be 0");
  }

  let old = replicas;
  let nw = 0;
  const rounds = [];
  while (old > 0 || nw < replicas) {
    const up = Math.min(replicas - nw, replicas + surge - (old + nw));
    nw += Math.max(0, up);
    const down = Math.min(old, old + nw - (replicas - unavailable));
    old -= Math.max(0, down);
    rounds.push([old, nw]);
  }
  return { surge, unavailable, rounds };
}`,
      explanation: "The two bounds fully determine the rollout shape. With 10 replicas and 25%/25%: round 1 creates 3 new Pods (13 total), then removes 5 old ones (13 − 8 minimum available); round 2 creates 5 more and removes the remaining 5; round 3 adds the final 2. Validation mirrors the API server, which rejects a strategy where both values resolve to 0 because the rollout could never make progress.",
    },
    {
      kind: "self-check",
      id: "zero-downtime-deployment",
      title: "Configure a zero-downtime Deployment",
      difficulty: "medium",
      language: "yaml",
      prompt: "Write a Deployment for `payments` (6 replicas, image `ghcr.io/example/payments:4.1.0`) that never drops below 6 available Pods during a rollout, creates at most 2 extra Pods at a time, treats a Pod as available only after 10 seconds of readiness, fails the rollout after 5 minutes without progress, and keeps 5 old revisions.",
      requirements: ["Correct strategy values", "Readiness probe", "minReadySeconds, progressDeadlineSeconds, revisionHistoryLimit"],
      hints: ["\"Never below 6 available\" means maxUnavailable 0.", "progressDeadlineSeconds is in seconds: 5 minutes = 300."],
      checklist: [
        "`strategy.rollingUpdate.maxUnavailable: 0` and `maxSurge: 2`",
        "`minReadySeconds: 10`",
        "`progressDeadlineSeconds: 300` and `revisionHistoryLimit: 5`",
        "A readiness probe is defined on the container",
        "Image uses an immutable tag (not latest)",
      ],
      solution: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: payments
spec:
  replicas: 6
  minReadySeconds: 10
  progressDeadlineSeconds: 300
  revisionHistoryLimit: 5
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 2
      maxUnavailable: 0
  selector:
    matchLabels: { app.kubernetes.io/name: payments }
  template:
    metadata:
      labels: { app.kubernetes.io/name: payments }
    spec:
      containers:
        - name: payments
          image: ghcr.io/example/payments:4.1.0
          readinessProbe:
            httpGet: { path: /ready, port: 8080 }
            periodSeconds: 5`,
      explanation: "maxUnavailable 0 keeps full capacity; maxSurge 2 bounds the extra resources (up to 8 Pods). minReadySeconds and the readiness probe together decide when a new Pod counts, and the progress deadline gives CI a failure signal to roll back on.",
    },
  ],

  quiz: [
    {
      id: "q-dep-bounds",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A Deployment has `replicas: 3`, `maxSurge: 50%`, `maxUnavailable: 50%`. What are the max total Pods and the min available Pods during a rollout?",
      options: ["5 and 2", "4 and 1", "5 and 1", "4 and 2"],
      answer: 0,
      explanation: "Surge rounds up: ceil(1.5) = 2 → at most 5 Pods. Unavailable rounds down: floor(1.5) = 1 → at least 2 available.",
    },
    {
      id: "q-dep-undo",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Kubernetes automatically rolls back a Deployment when `progressDeadlineSeconds` is exceeded.",
      answer: false,
      explanation: "It only sets the Progressing condition to False (ProgressDeadlineExceeded). Rollback must be triggered externally.",
    },
    {
      id: "q-dep-latest",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "A team pushes a new image to `api:latest` and runs `kubectl apply` with the unchanged manifest. Nothing happens. Why?",
      options: ["kubectl caches manifests", "The Pod template did not change, so no new ReplicaSet is created", "The image pull policy is Always", "The Deployment is paused"],
      answer: 1,
      explanation: "Rollouts are triggered by template changes. Same tag = same template. Use unique tags (or `kubectl rollout restart` as a workaround, which changes an annotation).",
    },
    {
      id: "q-dep-recreate",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A Deployment mounts a ReadWriteOnce volume on a single node and the new Pods hang in ContainerCreating during rollouts. Which strategy change helps most?",
      options: ["Increase maxSurge", "Use the Recreate strategy", "Set minReadySeconds", "Increase revisionHistoryLimit"],
      answer: 1,
      explanation: "With RollingUpdate, new Pods may be scheduled before old ones release the volume. Recreate stops old Pods first (or consider a StatefulSet if this is really stateful).",
    },
    {
      id: "q-dep-hash",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Which label does the Deployment controller add so that each ReplicaSet selects only its own Pods?",
      accepted: ["pod-template-hash"],
      explanation: "`pod-template-hash` is derived from the Pod template and added to the ReplicaSet's selector and its Pods' labels.",
    },
  ],

  recap: [
    "Deployments manage ReplicaSets; each template change creates a new ReplicaSet.",
    "Rolling updates keep total Pods ≤ replicas + maxSurge and available Pods ≥ replicas − maxUnavailable.",
    "Percentages: surge rounds up, unavailable rounds down; defaults 25%/25%; both cannot be 0.",
    "Readiness (plus minReadySeconds) gates progress; ProgressDeadlineExceeded marks failure but does not roll back.",
    "`kubectl rollout undo` re-applies an old template from revision history (revisionHistoryLimit).",
    "Recreate gives downtime but avoids mixed versions.",
  ],

  flashcards: [
    { id: "fc-surge", kind: "definition", front: "maxSurge", back: "How many Pods may exist above `replicas` during a rollout. Percentages round **up**." },
    { id: "fc-unavail", kind: "definition", front: "maxUnavailable", back: "How many Pods may be unavailable below `replicas` during a rollout. Percentages round **down**." },
    { id: "fc-undo", kind: "syntax", front: "Roll back to revision 3", back: "`kubectl rollout undo deployment/api --to-revision=3`" },
    { id: "fc-latest", kind: "mistake", front: "Why does pushing a new `:latest` not roll out?", back: "The Pod template is unchanged, so the Deployment sees nothing to do." },
    { id: "fc-recreate", kind: "concept", front: "When to use Recreate?", back: "When two versions must not run at the same time; accepts downtime." },
  ],

  references: [
    { label: "Kubernetes: Deployments", url: "https://kubernetes.io/docs/concepts/workloads/controllers/deployment/" },
    { label: "Kubernetes: ReplicaSet", url: "https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/" },
    { label: "Kubernetes: kubectl rollout", url: "https://kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 5: StatefulSets, DaemonSets, Jobs and CronJobs                      */
/* -------------------------------------------------------------------------- */

const statefulAndBatch: Lesson = {
  slug: "stateful-and-batch",
  title: "StatefulSets, DaemonSets, Jobs and CronJobs",
  level: "intermediate",
  minutes: 40,
  summary: "Choose the right workload controller: StatefulSets for stable identity and storage, DaemonSets for one Pod per node, Jobs for run-to-completion work and CronJobs for schedules.",
  objectives: [
    "Explain what StatefulSets guarantee (stable names, DNS, storage, ordering) and what they do not",
    "Use DaemonSets for node-level agents and control which nodes they run on",
    "Configure Jobs with completions, parallelism, backoffLimit and TTL",
    "Schedule CronJobs safely with concurrencyPolicy, time zones and history limits",
  ],
  keyConcepts: ["StatefulSet", "Ordinal index", "Headless Service", "volumeClaimTemplates", "podManagementPolicy", "DaemonSet", "Job", "completions / parallelism", "backoffLimit", "Indexed Job", "CronJob", "concurrencyPolicy"],

  what: `Deployments assume Pods are **interchangeable**. Other workloads need different guarantees, so Kubernetes provides specialised controllers:

- **StatefulSet**: Pods with a **stable identity**: predictable names (\`db-0\`, \`db-1\`), stable DNS names, and their own **persistent volume** that follows them across rescheduling. Used for databases, queues and consensus systems.
- **DaemonSet**: exactly **one Pod per (matching) node**, added automatically as nodes join. Used for log collectors, monitoring agents, CNI and storage drivers.
- **Job**: runs Pods **to completion** and retries failures. Used for migrations, batch processing, ML training.
- **CronJob**: creates Jobs on a **schedule** (cron syntax). Used for reports, backups, cleanups.`,

  why: `Running a database in a Deployment goes wrong quickly: replicas get random names, so peers cannot find each other; a replacement Pod gets a *new* empty volume, or several Pods fight over one volume; and rolling updates may restart the primary and replica at the same time.

Similarly, "run this backup at 02:00", "process these 10,000 files with 20 workers" and "run the log agent on every node, including the ones the autoscaler adds tomorrow" are not "keep N copies running forever" problems. Using the right controller means Kubernetes enforces the guarantees for you instead of you rebuilding them with scripts.`,

  how: `- **StatefulSet**: Pod \`N\` is named \`<set>-N\`. With the default \`OrderedReady\` policy, Pods are created one at a time in order (0, 1, 2 …), each waiting for the previous one to be Ready, and deleted in reverse order. A **headless Service** (\`clusterIP: None\`) gives each Pod a DNS record \`<pod>.<service>.<namespace>.svc.cluster.local\`. \`volumeClaimTemplates\` create one PVC per Pod (\`data-db-0\`, \`data-db-1\`); a rescheduled \`db-1\` reattaches \`data-db-1\`.
- **DaemonSet**: the controller computes the set of eligible nodes (node selectors, affinity, taints/tolerations) and ensures one Pod on each; it creates Pods with node affinity for the target node and the default scheduler binds them.
- **Job**: creates Pods until \`completions\` successful Pods have finished, running at most \`parallelism\` at once. Failed Pods are retried with exponential back-off (10s, 20s, 40s … capped at 6 minutes) until \`backoffLimit\` (default 6) is reached.
- **CronJob**: every schedule tick, the CronJob controller creates a Job from \`jobTemplate\`, respecting \`concurrencyPolicy\` and \`startingDeadlineSeconds\`.`,

  subtopics: [
    {
      title: "StatefulSet guarantees and limits",
      body: `StatefulSets guarantee **identity and ordering**, not data replication. Kubernetes does not know how to make a PostgreSQL replica follow its primary: the application (or an **operator** such as CloudNativePG or the Strimzi Kafka operator) must do that.

Key fields:

- \`serviceName\`: the headless Service governing DNS.
- \`podManagementPolicy\`: \`OrderedReady\` (default) or \`Parallel\` (faster, when order does not matter).
- \`updateStrategy\`: \`RollingUpdate\` (from the highest ordinal down), optionally with \`partition: N\` to only update Pods with ordinal ≥ N, which is useful for canarying a database version; or \`OnDelete\`.
- \`persistentVolumeClaimRetentionPolicy\` (GA in 1.32): whether PVCs are deleted when the StatefulSet is deleted or scaled down. By default they are **retained**, protecting data.`,
      code: {
        language: "yaml",
        code: `apiVersion: v1
kind: Service
metadata: { name: db }
spec:
  clusterIP: None            # headless: DNS returns Pod IPs
  selector: { app: db }
  ports: [{ port: 5432 }]
---
apiVersion: apps/v1
kind: StatefulSet
metadata: { name: db }
spec:
  serviceName: db
  replicas: 3
  selector: { matchLabels: { app: db } }
  template:
    metadata: { labels: { app: db } }
    spec:
      containers:
        - name: postgres
          image: postgres:17.2
          volumeMounts: [{ name: data, mountPath: /var/lib/postgresql/data }]
  volumeClaimTemplates:
    - metadata: { name: data }
      spec:
        accessModes: ["ReadWriteOnce"]
        storageClassName: fast-ssd
        resources: { requests: { storage: 50Gi } }`,
      },
    },
    {
      title: "DaemonSets: one Pod per node",
      body: `DaemonSets ignore \`replicas\`; the node set *is* the replica count. Restrict them with \`nodeSelector\` or node affinity (e.g. only GPU nodes), and add **tolerations** so agents also run on tainted nodes such as control plane nodes.

Updates use \`RollingUpdate\` with \`maxUnavailable\` (default 1) and, since 1.25, optional \`maxSurge\` so a new agent can start on a node before the old one stops. Give critical agents a \`priorityClassName\` such as \`system-node-critical\` so they are not evicted.`,
      code: {
        language: "yaml",
        code: `apiVersion: apps/v1
kind: DaemonSet
metadata: { name: node-exporter, namespace: monitoring }
spec:
  selector: { matchLabels: { app: node-exporter } }
  updateStrategy:
    rollingUpdate: { maxUnavailable: 1 }
  template:
    metadata: { labels: { app: node-exporter } }
    spec:
      hostNetwork: true
      hostPID: true
      tolerations:
        - key: node-role.kubernetes.io/control-plane
          operator: Exists
          effect: NoSchedule
      containers:
        - name: node-exporter
          image: quay.io/prometheus/node-exporter:v1.8.2
          resources: { requests: { cpu: 50m, memory: 64Mi }, limits: { memory: 128Mi } }`,
      },
    },
    {
      title: "Jobs: completions, parallelism and failure handling",
      body: `- \`completions\`: how many successful Pods are needed (default 1).
- \`parallelism\`: how many run at once (default 1).
- \`completionMode: Indexed\`: each Pod gets \`JOB_COMPLETION_INDEX\` (0 … completions−1), handy for static work partitioning ("shard 7 of 20").
- \`backoffLimit\`: retries before the Job is marked Failed. \`backoffLimitPerIndex\` (GA in 1.33) limits retries per index in Indexed Jobs.
- \`activeDeadlineSeconds\`: hard wall-clock limit for the whole Job.
- \`podFailurePolicy\`: fail fast on specific exit codes (a bug) while ignoring disruptions (node drain).
- \`ttlSecondsAfterFinished\`: auto-delete finished Jobs and their Pods.

The Pod template must use \`restartPolicy: Never\` (new Pod per retry, failed Pods kept for debugging) or \`OnFailure\` (container restarted in place).`,
    },
    {
      title: "CronJobs: schedules, time zones and concurrency",
      body: `\`schedule\` uses standard 5-field cron syntax (\`minute hour day-of-month month day-of-week\`). Set \`timeZone: "Europe/London"\` (GA since 1.27); otherwise the schedule uses the kube-controller-manager's time zone, typically UTC.

\`concurrencyPolicy\`:

- \`Allow\` (default): runs may overlap.
- \`Forbid\`: skip a run if the previous Job is still running.
- \`Replace\`: cancel the running Job and start the new one.

\`startingDeadlineSeconds\` bounds how late a missed run may start; \`successfulJobsHistoryLimit\` (3) and \`failedJobsHistoryLimit\` (1) bound kept Jobs. CronJobs can occasionally create two Jobs for one tick or skip one, so jobs must be **idempotent**.`,
      code: {
        language: "yaml",
        code: `apiVersion: batch/v1
kind: CronJob
metadata: { name: nightly-backup }
spec:
  schedule: "30 2 * * *"          # 02:30 every day
  timeZone: "Europe/Berlin"
  concurrencyPolicy: Forbid
  startingDeadlineSeconds: 600
  successfulJobsHistoryLimit: 3
  failedJobsHistoryLimit: 3
  jobTemplate:
    spec:
      backoffLimit: 2
      activeDeadlineSeconds: 3600
      ttlSecondsAfterFinished: 86400
      template:
        spec:
          restartPolicy: Never
          containers:
            - name: backup
              image: ghcr.io/example/pg-backup:1.4.0
              args: ["--target", "s3://backups/db"]`,
      },
    },
  ],

  syntax: {
    body: "Choosing a workload controller:",
    code: {
      language: "text",
      code: `Stateless, interchangeable replicas, long-running   -> Deployment
Stable names/DNS, per-Pod storage, ordered rollout  -> StatefulSet (+ headless Service)
One agent per node (or per matching node)           -> DaemonSet
Run to completion, with retries                     -> Job
Run to completion on a schedule                     -> CronJob`,
    },
  },

  examples: [
    {
      id: "statefulset-dns",
      title: "Stable network identity in a StatefulSet",
      level: "basic",
      language: "bash",
      code: `$ kubectl get pods -l app=db
NAME   READY   STATUS    RESTARTS   AGE
db-0   1/1     Running   0          10m
db-1   1/1     Running   0          9m
db-2   1/1     Running   0          8m

$ kubectl get pvc
NAME        STATUS   VOLUME          CAPACITY   ACCESS MODES
data-db-0   Bound    pvc-1f2e...     50Gi       RWO
data-db-1   Bound    pvc-8a7b...     50Gi       RWO
data-db-2   Bound    pvc-c3d4...     50Gi       RWO

$ kubectl run -it --rm dns --image=busybox:1.37 --restart=Never -- nslookup db-1.db
Name:    db-1.db.default.svc.cluster.local
Address: 10.244.2.17

$ kubectl delete pod db-1      # recreated as db-1 with the same PVC and DNS name`,
      explanation: "Pods were created in order (ages decrease 10m → 8m). Each has its own PVC named `<claimTemplate>-<pod>`. Peers address each other with stable DNS names, so a replica can always find `db-0.db` as its primary. Deleting `db-1` brings back a Pod with the same identity and data, even though its IP may change.",
    },
    {
      id: "job-backoff",
      title: "Job retry back-off schedule",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Delay before retry n (1-based): 10s * 2^(n-1), capped at 360s (6 minutes)
function retryDelays(backoffLimit) {
  const delays = [];
  for (let n = 1; n <= backoffLimit; n++) {
    delays.push(Math.min(10 * 2 ** (n - 1), 360));
  }
  return delays;
}

const delays = retryDelays(6); // default backoffLimit
console.log(delays);
console.log("worst-case waiting before Failed:", delays.reduce((a, b) => a + b, 0) + "s");`,
      expectedOutput: `[ 10, 20, 40, 80, 160, 320 ]
worst-case waiting before Failed: 630s`,
      explanation: "With the default `backoffLimit: 6`, a Job whose Pods always fail spends over ten minutes waiting between attempts before it is marked Failed (plus the runtime of each attempt). For a pipeline step that should fail fast, lower `backoffLimit` or use a `podFailurePolicy` that fails the Job immediately on a known exit code.",
    },
    {
      id: "indexed-job",
      title: "Parallel processing with an Indexed Job",
      level: "advanced",
      language: "yaml",
      code: `apiVersion: batch/v1
kind: Job
metadata: { name: resize-images }
spec:
  completions: 20            # 20 shards in total
  parallelism: 5             # 5 Pods at a time
  completionMode: Indexed
  backoffLimitPerIndex: 2    # each shard may fail twice
  maxFailedIndexes: 3        # give up if more than 3 shards fail
  podFailurePolicy:
    rules:
      - action: FailJob      # exit code 42 = bad input: do not retry
        onExitCodes: { operator: In, values: [42] }
      - action: Ignore       # node drained / preempted: does not count
        onPodConditions: [{ type: DisruptionTarget }]
  ttlSecondsAfterFinished: 3600
  template:
    spec:
      restartPolicy: Never
      containers:
        - name: worker
          image: ghcr.io/example/resizer:2.0.1
          command: ["./resize", "--shard=$(JOB_COMPLETION_INDEX)", "--shards=20"]`,
      explanation: "Each Pod gets a unique index via the `JOB_COMPLETION_INDEX` env var, so work is partitioned without a queue. `podFailurePolicy` distinguishes application bugs (fail the whole Job now) from infrastructure disruption (retry without counting it). `podFailurePolicy` requires `restartPolicy: Never`.",
    },
    {
      id: "cron-concurrency",
      title: "Real-world: what each concurrencyPolicy does with a slow job",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// A job scheduled every 10 minutes that takes 25 minutes to run.
function simulate(policy) {
  const running = []; // [start, end]
  const log = [];
  for (let t = 0; t <= 30; t += 10) {
    const active = running.filter(([, end]) => end > t);
    if (active.length && policy === "Forbid") { log.push(t + ":skip"); continue; }
    if (active.length && policy === "Replace") {
      active.forEach((job) => (job[1] = t)); // cancel running job
      log.push(t + ":replace");
    } else log.push(t + ":start");
    running.push([t, t + 25]);
  }
  const maxParallel = Math.max(...[0, 10, 20, 30].map((t) => running.filter(([s, e]) => s <= t && e > t).length));
  console.log(policy.padEnd(7), log.join(" "), "| max parallel:", maxParallel);
}

["Allow", "Forbid", "Replace"].forEach(simulate);`,
      expectedOutput: `Allow   0:start 10:start 20:start 30:start | max parallel: 3
Forbid  0:start 10:skip 20:skip 30:start | max parallel: 1
Replace 0:start 10:replace 20:replace 30:replace | max parallel: 1`,
      explanation: "With `Allow`, slow runs pile up and can overload the database they touch. `Forbid` skips ticks while a run is in progress: safest for backups. `Replace` always runs the latest, but if each run takes longer than the interval it never finishes. Pick the policy based on whether overlapping or skipped runs are worse.",
    },
  ],

  internals: `### StatefulSet controller

The controller sorts Pods by ordinal and, under \`OrderedReady\`, refuses to create or delete Pod \`N+1\` until Pod \`N\` is Running and Ready. Rolling updates proceed from the highest ordinal to the lowest, one at a time, waiting for each to be Ready. If a Pod is stuck (e.g. a failed upgrade), the rollout halts; with \`OrderedReady\`, you may need to fix or delete the broken Pod manually.

StatefulSet Pods get the label \`statefulset.kubernetes.io/pod-name\`, which lets you create a per-Pod Service. When a node becomes unreachable, Kubernetes does **not** immediately create a replacement \`db-1\` elsewhere: two Pods with the same identity could corrupt data. It waits until the old Pod is confirmed gone (node deleted, or the out-of-service taint applied).

### Job tracking with finalizers

Since 1.26, the Job controller tracks Pods using a \`batch.kubernetes.io/job-tracking\` finalizer, so it can count successes and failures accurately even if Pods are deleted (for example by Pod garbage collection) before it has observed them.

### CronJob controller

The CronJob controller (rewritten for 1.21+) computes the next schedule time and requeues itself for that moment rather than polling every 10 seconds as the old controller did. If more than 100 schedules were missed (e.g. controller down for a long time with no \`startingDeadlineSeconds\`), it logs an error and does not start the Job.`,

  mistakes: [
    {
      title: "Running a database as a Deployment with one shared PVC",
      explanation: "A Deployment's Pods share the same PVC reference; rolling updates can start a second Pod that cannot mount a ReadWriteOnce volume (or, worse with ReadWriteMany, two processes write the same data files). Use a StatefulSet with `volumeClaimTemplates`, or better, a managed database or operator.",
    },
    {
      title: "Forgetting the headless Service",
      explanation: "`serviceName` must reference an existing headless Service, or Pods will not get their per-Pod DNS records and peers cannot discover each other.",
    },
    {
      title: "CronJob without concurrencyPolicy or idempotence",
      explanation: "The default `Allow` lets slow runs overlap, and CronJobs can occasionally run twice. Make the job idempotent and set `concurrencyPolicy: Forbid` for jobs that must not overlap.",
      wrong: { language: "yaml", code: `spec:\n  schedule: "*/5 * * * *"\n  jobTemplate: ...      # default: Allow, no TZ, no limits` },
      right: { language: "yaml", code: `spec:\n  schedule: "*/5 * * * *"\n  timeZone: "Etc/UTC"\n  concurrencyPolicy: Forbid\n  startingDeadlineSeconds: 120\n  jobTemplate: ...` },
    },
    {
      title: "Using restartPolicy: Always in a Job",
      explanation: "Jobs accept only `Never` or `OnFailure`. `Always` would mean the Pod never completes.",
    },
  ],

  bestPractices: [
    "Prefer managed databases or mature operators over hand-rolled StatefulSets for stateful systems.",
    "Use `partition` in StatefulSet rolling updates to canary a new version on the highest ordinals first.",
    "Give DaemonSet agents small, explicit resource requests and tolerations for every node taint they must run on.",
    "Set `ttlSecondsAfterFinished`, `activeDeadlineSeconds` and an appropriate `backoffLimit` on every Job.",
    "Set `timeZone`, `concurrencyPolicy` and `startingDeadlineSeconds` on CronJobs, and make jobs idempotent.",
  ],

  interview: [
    {
      question: "What does a StatefulSet provide that a Deployment does not?",
      answer: "Stable, ordinal Pod names; stable per-Pod DNS through a headless Service; per-Pod PersistentVolumeClaims from volumeClaimTemplates that stick to the identity; and ordered, one-at-a-time creation, deletion and rolling updates. It does not replicate data: the application or an operator handles that.",
      level: "intermediate",
    },
    {
      question: "How do you make sure a DaemonSet also runs on control plane nodes?",
      answer: "Control plane nodes usually carry the `node-role.kubernetes.io/control-plane:NoSchedule` taint, so add a matching toleration to the DaemonSet's Pod template. Conversely, use nodeSelector or node affinity to restrict a DaemonSet to a subset of nodes.",
      level: "beginner",
    },
    {
      question: "How would you process 1,000 independent files in parallel with Kubernetes?",
      answer: "An Indexed Job with `completions` equal to the number of shards and `parallelism` set to the desired concurrency; each Pod uses `JOB_COMPLETION_INDEX` to pick its shard. Add `backoffLimitPerIndex`, a `podFailurePolicy` for non-retryable exit codes, and `ttlSecondsAfterFinished`. For dynamic work, use a work queue that workers drain until empty.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "statefulset-order",
      title: "Predict StatefulSet scaling order",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`scaleOrder(name, from, to)\` that returns the list of Pod names a StatefulSet with the \`OrderedReady\` policy creates or deletes, **in order**, when scaling from \`from\` to \`to\` replicas.

- Scaling up creates ordinals \`from … to−1\` in increasing order, prefixed with \`"+"\`.
- Scaling down deletes ordinals \`from−1 … to\` in decreasing order, prefixed with \`"-"\`.
- No change returns \`[]\`.

Example: \`scaleOrder("db", 1, 3)\` → \`["+db-1", "+db-2"]\`.`,
      requirements: ["Names are `<name>-<ordinal>`", "Creation ascending, deletion descending", "Prefix + or -"],
      input: `scaleOrder("kafka", 3, 1)`,
      expectedOutput: `["-kafka-2", "-kafka-1"]`,
      starter: `function scaleOrder(name, from, to) {
  const result = [];
  for (let i = Math.min(from, to); i < Math.max(from, to); i++) {
    result.push(name + "-" + i);
  }
  return result;
}
`,
      hints: ["Handle the two directions separately.", "Scale down: `for (let i = from - 1; i >= to; i--)`."],
      tests: [
        { description: "scale up 1 → 3", call: `scaleOrder("db", 1, 3)`, expected: ["+db-1", "+db-2"] },
        { description: "scale down 3 → 1", call: `scaleOrder("kafka", 3, 1)`, expected: ["-kafka-2", "-kafka-1"] },
        { description: "no change", call: `scaleOrder("zk", 3, 3)`, expected: [] },
        { description: "from zero", call: `scaleOrder("es", 0, 2)`, expected: ["+es-0", "+es-1"], hidden: true },
      ],
      solution: `function scaleOrder(name, from, to) {
  const result = [];
  if (to > from) {
    for (let i = from; i < to; i++) result.push("+" + name + "-" + i);
  } else {
    for (let i = from - 1; i >= to; i--) result.push("-" + name + "-" + i);
  }
  return result;
}`,
      explanation: "Ordinals are assigned densely from 0, so the highest ordinals are always the newest. Removing them first means `db-0` (often the bootstrap or primary member) is the last to go and the first to start, which is what clustered software expects.",
    },
    {
      kind: "self-check",
      id: "write-cronjob",
      title: "Write a safe cleanup CronJob",
      difficulty: "medium",
      language: "yaml",
      prompt: "Write a CronJob `purge-sessions` that runs `ghcr.io/example/tools:1.2.0` with args `[\"purge\", \"--older-than=7d\"]` every day at 03:15 New York time. Runs must never overlap, a run must be killed after 20 minutes, it should retry at most twice, and finished Jobs should be deleted after one day.",
      requirements: ["batch/v1 CronJob", "Schedule and timeZone", "Concurrency and time limits", "TTL cleanup"],
      hints: ["Cron fields are minute hour day month weekday.", "Time limits and retries belong to the Job spec inside `jobTemplate.spec`."],
      checklist: [
        "`schedule: \"15 3 * * *\"` and `timeZone: \"America/New_York\"`",
        "`concurrencyPolicy: Forbid`",
        "`jobTemplate.spec.activeDeadlineSeconds: 1200` and `backoffLimit: 2`",
        "`jobTemplate.spec.ttlSecondsAfterFinished: 86400`",
        "Pod template `restartPolicy` is `Never` or `OnFailure`",
      ],
      solution: `apiVersion: batch/v1
kind: CronJob
metadata:
  name: purge-sessions
spec:
  schedule: "15 3 * * *"
  timeZone: "America/New_York"
  concurrencyPolicy: Forbid
  startingDeadlineSeconds: 300
  jobTemplate:
    spec:
      backoffLimit: 2
      activeDeadlineSeconds: 1200
      ttlSecondsAfterFinished: 86400
      template:
        spec:
          restartPolicy: Never
          containers:
            - name: purge
              image: ghcr.io/example/tools:1.2.0
              args: ["purge", "--older-than=7d"]`,
      explanation: "Scheduling fields live on the CronJob; execution limits live on the Job it creates. `Forbid` prevents overlap, the active deadline bounds runtime (including retries), and the TTL keeps old Jobs from piling up.",
    },
  ],

  quiz: [
    {
      id: "q-sts-name",
      format: "text",
      category: "output",
      difficulty: "easy",
      prompt: "A StatefulSet `cache` with a volumeClaimTemplate named `data` has 2 replicas. What is the name of the second Pod's PVC?",
      accepted: ["data-cache-1"],
      explanation: "PVCs are named `<template>-<statefulset>-<ordinal>`; the second Pod is ordinal 1.",
    },
    {
      id: "q-ds-replicas",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "You set `replicas: 3` on a DaemonSet to run three agents per node.",
      answer: false,
      explanation: "DaemonSets have no replicas field; they run one Pod per eligible node.",
    },
    {
      id: "q-job-restart",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "The API server rejects a Job. Which field is the likely cause?",
      code: { language: "yaml", code: `kind: Job\nspec:\n  template:\n    spec:\n      restartPolicy: Always\n      containers: [{ name: m, image: migrate:1.0 }]` },
      options: ["containers", "restartPolicy: Always", "missing completions", "missing parallelism"],
      answer: 1,
      explanation: "Jobs require `Never` or `OnFailure`. completions and parallelism default to 1.",
    },
    {
      id: "q-cron-forbid",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A billing export must never run twice at the same time, and a skipped run is acceptable. Which concurrencyPolicy?",
      options: ["Allow", "Forbid", "Replace"],
      answer: 1,
      explanation: "Forbid skips the new run while one is in progress. Replace would cancel a half-finished export.",
    },
    {
      id: "q-sts-order",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which statements about a StatefulSet with default settings are true? (Select all that apply)",
      options: ["Pods are created one at a time in ordinal order", "Scaling down removes the highest ordinal first", "PVCs are deleted when Pods are deleted", "Kubernetes replicates data between Pods"],
      answers: [0, 1],
      explanation: "OrderedReady creates in order and deletes in reverse. PVCs are retained by default, and data replication is the application's job.",
    },
  ],

  recap: [
    "StatefulSet: stable names, per-Pod DNS via a headless Service, per-Pod PVCs, ordered operations.",
    "DaemonSet: one Pod per eligible node; use tolerations and selectors to control placement.",
    "Job: completions, parallelism, backoffLimit (10s → 6 min back-off), podFailurePolicy, TTL.",
    "CronJob: cron schedule + timeZone; concurrencyPolicy Allow/Forbid/Replace; jobs must be idempotent.",
    "StatefulSets give identity, not replication: use operators for real databases.",
  ],

  flashcards: [
    { id: "fc-sts-dns", kind: "syntax", front: "DNS name of StatefulSet Pod `db-0` with service `db` in `prod`", back: "`db-0.db.prod.svc.cluster.local`" },
    { id: "fc-ds", kind: "definition", front: "DaemonSet", back: "Controller ensuring one Pod on every (matching) node, including nodes added later." },
    { id: "fc-job-pol", kind: "concept", front: "restartPolicy values allowed in Jobs", back: "`Never` (new Pod per retry) or `OnFailure` (restart container in place)." },
    { id: "fc-cron-pol", kind: "concept", front: "CronJob concurrencyPolicy options", back: "Allow (overlap), Forbid (skip if running), Replace (cancel running, start new)." },
    { id: "fc-indexed", kind: "definition", front: "Indexed Job", back: "A Job where each Pod receives `JOB_COMPLETION_INDEX` for static work partitioning." },
  ],

  references: [
    { label: "Kubernetes: StatefulSets", url: "https://kubernetes.io/docs/concepts/workloads/controllers/statefulset/" },
    { label: "Kubernetes: DaemonSet", url: "https://kubernetes.io/docs/concepts/workloads/controllers/daemonset/" },
    { label: "Kubernetes: Jobs", url: "https://kubernetes.io/docs/concepts/workloads/controllers/job/" },
    { label: "Kubernetes: CronJob", url: "https://kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/" },
  ],
};

const workloads: Module = {
  slug: "workloads",
  title: "Workloads: Pods, Deployments and Specialised Controllers",
  level: "intermediate",
  introduction: `Workloads are how you tell Kubernetes what to run. This module starts with the Pod (its lifecycle, health checks and resource contract) then moves to Deployments for stateless services with rolling updates and rollbacks, and finishes with StatefulSets, DaemonSets, Jobs and CronJobs for workloads with different guarantees.`,
  objectives: [
    "Write Pod specs with correct probes, resources and graceful shutdown",
    "Roll out and roll back Deployments and reason about maxSurge/maxUnavailable",
    "Pick the right controller for stateful, per-node, batch and scheduled workloads",
  ],
  lessons: [pods, deployments, statefulAndBatch],
  quiz: [
    {
      id: "m2-k8s-probe",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "During a database outage, all API Pods restart repeatedly. What is the most likely misconfiguration?",
      options: ["Readiness probe too slow", "Liveness probe depends on the database", "No startup probe", "maxSurge too high"],
      answer: 1,
      explanation: "Liveness failures restart containers. A liveness check that includes dependencies turns a dependency outage into a restart storm.",
    },
    {
      id: "m2-k8s-controller",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which controller fits a log collector that must run on every node?",
      options: ["Deployment", "StatefulSet", "DaemonSet", "CronJob"],
      answer: 2,
      explanation: "DaemonSets run one Pod per eligible node and add Pods to new nodes automatically.",
    },
    {
      id: "m2-k8s-rollout",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "`replicas: 8`, `maxSurge: 0`, `maxUnavailable: 25%`. What is the maximum number of Pods during the rollout, and the minimum number available?",
      options: ["8 and 6", "10 and 6", "8 and 8", "9 and 7"],
      answer: 0,
      explanation: "No surge → never more than 8 Pods. 25% of 8 = 2 → at least 6 available.",
    },
    {
      id: "m2-k8s-qos",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A Pod in which every container has CPU and memory requests but no limits is in the Guaranteed QoS class.",
      answer: false,
      explanation: "Guaranteed requires limits for CPU and memory equal to requests. Requests without limits make it Burstable.",
    },
    {
      id: "m2-k8s-job",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which Job field automatically deletes a finished Job and its Pods after a number of seconds?",
      accepted: ["ttlSecondsAfterFinished", "spec.ttlSecondsAfterFinished"],
      explanation: "The TTL-after-finished controller deletes Jobs once `ttlSecondsAfterFinished` has elapsed after completion or failure.",
    },
  ],
  assignment: {
    title: "Ship a service and its batch jobs",
    brief: "Deploy a small web API (any language) to a local cluster as a Deployment, then add a migration Job and a nightly CronJob. Practise a rolling update, a failed rollout and a rollback.",
    requirements: [
      "Deployment with 3 replicas, requests/limits, readiness and liveness probes and a preStop delay",
      "Rolling update strategy with `maxUnavailable: 0` and a deliberate `maxSurge`",
      "A Job that runs a migration (or a script that prints and exits 0) with backoffLimit and TTL",
      "A CronJob with timeZone and `concurrencyPolicy: Forbid`",
      "A script that deploys a new image and rolls back if `kubectl rollout status` fails",
    ],
    acceptanceCriteria: [
      "Deploying an image whose readiness probe fails stalls the rollout without reducing available Pods below 3",
      "The rollback script restores the previous version and `kubectl rollout history` shows meaningful change causes",
      "`kubectl get pod -o jsonpath='{.status.qosClass}'` shows the class you intended",
      "Finished Jobs disappear after their TTL",
    ],
    stretchGoals: ["Add a native sidecar log shipper and show that the migration Job still completes", "Convert the Deployment into a StatefulSet and observe ordered creation"],
  },
  summary: [
    "Pods bundle containers with shared network and storage; probes and resources form their contract with the platform.",
    "Deployments create a ReplicaSet per template and roll between them within maxSurge/maxUnavailable bounds.",
    "Rollbacks reuse old ReplicaSets; Kubernetes never rolls back on its own.",
    "StatefulSets, DaemonSets, Jobs and CronJobs cover identity, per-node, run-to-completion and scheduled workloads.",
  ],
};

export default workloads;
