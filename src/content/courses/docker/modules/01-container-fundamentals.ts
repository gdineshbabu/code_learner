import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Containers vs virtual machines and the container runtime stack   */
/* -------------------------------------------------------------------------- */

const containersVsVms: Lesson = {
  slug: "containers-vs-virtual-machines",
  title: "Containers vs Virtual Machines: Images, Containers and the Runtime Stack",
  level: "beginner",
  minutes: 30,
  summary: "Understand what a container really is, how it differs from a virtual machine, and which programs (docker, dockerd, containerd, runc) cooperate to start one.",
  objectives: [
    "Explain the difference between a container and a virtual machine in terms of kernels and isolation",
    "Distinguish an image (read-only template) from a container (a running instance with a writable layer)",
    "Describe the runtime stack from the docker CLI down to runc and the OCI specifications",
    "Walk a container through its lifecycle states: created, running, paused, exited, removed",
  ],
  keyConcepts: ["Shared kernel", "Hypervisor", "Image", "Container", "OCI image and runtime specs", "containerd", "runc", "Container lifecycle"],

  what: `A **container** is an ordinary Linux process (or group of processes) that the kernel runs with a **restricted view of the system**: its own filesystem tree, its own process IDs, its own network stack and hard limits on CPU and memory. Nothing is emulated. The process runs directly on the host kernel, it just cannot see or use most of what is outside its box.

A **virtual machine (VM)** is different: a **hypervisor** emulates a complete computer (virtual CPU, memory, disks, network card) and a full guest operating system with **its own kernel** boots inside it.

**Docker** is the tool that made containers easy: it packages an application and everything it needs (runtime, libraries, config) into an **image**, and starts **containers** from that image with one command.`,

  why: `Before containers, "it works on my machine" was a daily problem. A service depended on a specific Python or Node.js version, system libraries and environment variables, and each server drifted over time. VMs solved isolation but are heavy: each one carries a full OS, needs gigabytes of RAM and boots in tens of seconds.

Containers solve both problems at once:

- **Reproducibility.** The image contains the exact runtime and libraries, so the same artefact runs on a laptop, in CI and in production.
- **Density and speed.** A container starts in milliseconds because no kernel boots; dozens can share one host.
- **Immutable deployments.** You ship a new image instead of patching servers in place, which makes rollbacks a matter of running the previous image.

This is why containers became the unit of deployment for CI pipelines, Kubernetes and most cloud platforms.`,

  how: `When you type \`docker run nginx\`, several programs cooperate:

1. The **docker CLI** sends a REST request to the **Docker daemon** (\`dockerd\`) over a Unix socket (\`/var/run/docker.sock\`).
2. \`dockerd\` checks whether the image exists locally. If not, it **pulls** it from a registry: it downloads the image **manifest**, then each compressed **layer** (identified by a SHA-256 digest).
3. \`dockerd\` hands the work to **containerd**, a long-running daemon that manages images, snapshots (filesystems) and container lifecycles.
4. containerd prepares the container's root filesystem by stacking the image layers with **OverlayFS** and adding a thin **writable layer** on top.
5. containerd starts a small **shim** process per container, which invokes **runc**. runc reads an **OCI runtime bundle** (\`config.json\` + root filesystem), asks the kernel to create **namespaces** and **cgroups**, then \`exec\`s your program as PID 1 inside them, and exits.
6. The shim stays as the container's parent, keeps its stdio open and reports its exit code, so \`dockerd\` can even be restarted without killing containers.

The result is a normal process on the host (\`ps aux\` on the host shows it) that believes it is alone on a fresh machine.`,

  subtopics: [
    {
      title: "Containers vs virtual machines",
      body: `| | Virtual machine | Container |
|---|---|---|
| Isolation boundary | Hypervisor + separate guest kernel | Kernel features (namespaces, cgroups, seccomp) on a **shared** kernel |
| Startup time | Seconds to minutes (OS boot) | Milliseconds (process start) |
| Size | Gigabytes (full OS) | Megabytes (app + userland libraries) |
| Guest OS | Any OS the hypervisor supports | Must match the host kernel (Linux containers need a Linux kernel) |
| Security isolation | Strong: a kernel exploit stays inside the guest | Weaker by default: a kernel exploit affects the host |

Containers do **not** replace VMs everywhere. Cloud providers typically run your containers *inside* VMs, and sandboxed runtimes such as **gVisor** or **Kata Containers** (lightweight VMs per container) exist precisely because a shared kernel is a weaker security boundary for untrusted code.`,
    },
    {
      title: "Images vs containers",
      body: `An **image** is a read-only, layered filesystem plus metadata (default command, environment variables, exposed ports, user). It is like a class, or a program on disk.

A **container** is a running (or stopped) **instance** of an image. Docker adds a thin **writable layer** on top of the image layers, so many containers can share one image while each gets its own changes. Delete the container and its writable layer (and anything written there) is gone. That is why persistent data must live in **volumes** (covered in the Volumes lesson).

> [!TIP]
> \`docker images\` lists images; \`docker ps -a\` lists containers. Removing an image that a container still uses fails until the container is removed.`,
      code: {
        language: "bash",
        code: `docker pull nginx:1.27          # download the image (layers + manifest)
docker run -d --name web1 nginx:1.27
docker run -d --name web2 nginx:1.27   # second container, same image, own writable layer
docker ps                       # two running containers
docker images nginx             # still one image`,
      },
    },
    {
      title: "The runtime stack and the OCI standards",
      body: `Docker is no longer a single monolith. Its pieces are standardised by the **Open Container Initiative (OCI)**:

- **OCI Image Specification**: how an image is stored (manifest, config JSON, tar layers, digests). Any OCI-compliant tool (Docker, Podman, Buildah, Kaniko) can build images any runtime can run.
- **OCI Runtime Specification**: the \`config.json\` bundle a low-level runtime (runc, crun, gVisor's runsc) executes.
- **OCI Distribution Specification**: the HTTP API registries implement.

Kubernetes does not use \`dockerd\` at all since version 1.24 (dockershim was removed). The kubelet talks to **containerd** or **CRI-O** through the **Container Runtime Interface (CRI)**. Images built with Docker still run there unchanged, because they are OCI images.`,
    },
    {
      title: "Docker on macOS and Windows",
      body: `Linux containers need a Linux kernel. **Docker Desktop** on macOS and Windows therefore runs a small Linux **VM** (using Apple's Virtualization framework or WSL 2) and runs \`dockerd\` inside it. The \`docker\` CLI on your Mac talks to that VM.

Consequences you will notice: bind-mounted files cross a VM boundary (slower file I/O than on Linux), \`--network host\` means the VM's network rather than your Mac's, and images built on Apple Silicon are \`linux/arm64\` unless you request \`--platform linux/amd64\`.`,
    },
  ],

  syntax: {
    body: "The core lifecycle commands. Every container goes through create → start → (pause/unpause) → stop → rm. `docker run` is shorthand for pull (if needed) + create + start.",
    code: {
      language: "bash",
      code: `docker run [OPTIONS] IMAGE[:TAG|@DIGEST] [COMMAND] [ARG...]

docker create --name api my-api:1.4.2   # created (filesystem prepared, not running)
docker start api                         # running
docker pause api                         # paused (processes frozen via cgroup freezer)
docker unpause api                       # running again
docker stop api                          # SIGTERM, then SIGKILL after 10s → exited
docker rm api                            # removed (writable layer deleted)

docker run --rm -it alpine:3.20 sh       # interactive, auto-remove on exit`,
    },
  },

  examples: [
    {
      id: "first-container",
      title: "Running and inspecting your first container",
      level: "basic",
      language: "bash",
      code: `$ docker run -d --name hello -p 8080:80 nginx:1.27
3f1c9a...   # container ID

$ docker ps --format '{{.Names}} {{.Status}} {{.Ports}}'
hello Up 3 seconds 0.0.0.0:8080->80/tcp

$ curl -s localhost:8080 | head -n 4
<!DOCTYPE html>
<html>
<head>
<title>Welcome to nginx!</title>

$ docker stop hello && docker rm hello`,
      explanation: "`-d` detaches (runs in the background), `--name` gives a stable name instead of a random one, and `-p 8080:80` publishes container port 80 on host port 8080. The nginx process is a normal host process; `docker stop` sends it SIGTERM and waits up to 10 seconds before SIGKILL.",
    },
    {
      id: "same-kernel",
      title: "Proving containers share the host kernel",
      level: "intermediate",
      language: "bash",
      code: `$ uname -r                                 # on a Linux host
6.8.0-45-generic

$ docker run --rm alpine:3.20 uname -r
6.8.0-45-generic                           # same kernel!

$ docker run --rm alpine:3.20 cat /etc/os-release | head -n 1
NAME="Alpine Linux"                        # different userland

$ docker run -d --name sleeper alpine:3.20 sleep 300
$ ps -ef | grep "sleep 300"                # visible on the host as a normal process
root   48211  48190  0 10:02 ?  00:00:00 sleep 300`,
      explanation: "An Alpine container on an Ubuntu host reports the **host's** kernel version, because there is only one kernel. What differs is the userland: the files under `/` come from the image. The `sleep` process appears in the host's process list with a host PID, even though inside the container it is PID 1.",
    },
    {
      id: "lifecycle-model",
      title: "Modelling the container lifecycle as a state machine",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Allowed transitions, mirroring what dockerd accepts.
const transitions = {
  created: { start: "running", rm: "removed" },
  running: { pause: "paused", stop: "exited", kill: "exited" },
  paused:  { unpause: "running", stop: "exited", kill: "exited" },
  exited:  { start: "running", rm: "removed" },
};

function run(commands) {
  let state = "created";
  for (const cmd of commands) {
    const next = transitions[state]?.[cmd];
    if (!next) {
      console.log(\`  docker \${cmd}: error, container is \${state}\`);
      continue;
    }
    console.log(\`  docker \${cmd}: \${state} -> \${next}\`);
    state = next;
  }
  return state;
}

console.log("final:", run(["start", "pause", "rm", "unpause", "stop", "rm"]));`,
      expectedOutput: `  docker start: created -> running
  docker pause: running -> paused
  docker rm: error, container is paused
  docker unpause: paused -> running
  docker stop: running -> exited
  docker rm: exited -> removed
final: removed`,
      explanation: "Docker refuses to remove a running or paused container unless you pass `-f` (which kills it first). A stopped (`exited`) container still exists: its writable layer and logs are kept until `docker rm`. That is why `docker ps -a` can show hundreds of forgotten exited containers on a developer machine.",
    },
    {
      id: "pid1-signals",
      title: "Advanced: PID 1 and graceful shutdown",
      level: "advanced",
      language: "bash",
      code: `# The process you start becomes PID 1 inside the container's PID namespace.
$ docker run -d --name app node:24-alpine node -e "setInterval(()=>{},1000)"
$ docker exec app ps -o pid,comm
PID   COMMAND
    1 node
   12 ps

$ time docker stop app
real    0m10.4s     # node ignored SIGTERM, Docker waited 10s then sent SIGKILL

# Fix: handle SIGTERM in the app, or run with an init that forwards signals
$ docker run -d --init --name app2 node:24-alpine node -e "setInterval(()=>{},1000)"
$ time docker stop app2
real    0m0.6s`,
      explanation: "The kernel treats PID 1 specially: signals with no handler installed are **ignored** for PID 1 instead of killing it. A Node.js process with no SIGTERM handler therefore does not exit on `docker stop`, and Docker falls back to SIGKILL after the grace period. `--init` runs a tiny init (tini) as PID 1 that forwards signals and reaps zombie processes. In production, also handle SIGTERM in your code to finish in-flight requests.",
    },
    {
      id: "choosing-isolation",
      title: "Real-world: choosing an isolation level",
      level: "real-world",
      language: "text",
      code: `Workload                                   Choice
-----------------------------------------  -----------------------------------------
Your own stateless web API                 Container on a shared host (or Kubernetes)
Legacy Windows app needing a full desktop  Virtual machine
Running customers' untrusted code (CI,     Sandboxed containers (gVisor) or microVMs
  serverless functions)                      (Firecracker, Kata Containers)
Kernel module / custom kernel needed       Virtual machine
Local dev database                         Container with a named volume`,
      explanation: "The decision hinges on the shared kernel. If you trust the code and only need packaging and resource limits, a container is ideal. If you need a different kernel or must contain hostile code, add a VM boundary. AWS Lambda and Fargate, for example, run each workload in a Firecracker microVM for exactly this reason.",
    },
  ],

  internals: `### What runc actually does

runc receives a bundle: a directory with \`config.json\` (OCI runtime spec) and a \`rootfs\`. It then:

1. Calls \`clone()\` with flags such as \`CLONE_NEWPID | CLONE_NEWNS | CLONE_NEWNET | CLONE_NEWUTS | CLONE_NEWIPC\` to create a process in new **namespaces**.
2. Writes the process into a new **cgroup** (\`/sys/fs/cgroup/system.slice/docker-<id>.scope\` with the systemd driver) and sets limits such as \`memory.max\`.
3. Mounts \`/proc\`, \`/dev\`, and the prepared root filesystem, then calls \`pivot_root\` so the container sees the image as \`/\`.
4. Drops **capabilities** (by default Docker keeps a short list such as \`CHOWN\`, \`NET_BIND_SERVICE\`, \`KILL\`), applies a **seccomp** profile that blocks dozens of dangerous syscalls, and an AppArmor or SELinux profile when available.
5. \`execve()\`s the configured command. runc exits; the **containerd-shim** becomes the parent.

### Where things live on disk

- Images and layers: \`/var/lib/docker/\` (with the classic overlay2 storage driver) or containerd's content store (\`/var/lib/containerd\`) when the **containerd image store** is enabled, which is the default for new installs since Docker Engine 29.
- Container logs: by default the \`json-file\` log driver writes to a JSON file per container, which is what \`docker logs\` reads.

> [!NOTE]
> Since a container is just a process, \`docker stop\` is literally "send SIGTERM to PID 1 of the container, wait, then SIGKILL". There is no VM to shut down.`,

  mistakes: [
    {
      title: "Treating a container like a lightweight VM",
      explanation: "Installing SSH, cron and several services in one container and logging in to patch it defeats the point. Containers should run **one main process**, be **immutable**, and be replaced rather than modified. Configuration comes from environment variables or mounted files; updates come from a new image.",
      wrong: { language: "bash", code: `docker exec -it prod-api bash
apt-get update && apt-get install -y libfoo   # hand-patched, lost on next deploy` },
      right: { language: "dockerfile", code: `# Bake dependencies into the image and redeploy
RUN apt-get update && apt-get install -y --no-install-recommends libfoo \\
 && rm -rf /var/lib/apt/lists/*` },
    },
    {
      title: "Storing important data in the container's writable layer",
      explanation: "Files written inside a container live in its writable layer and disappear with `docker rm`. Databases, uploads and anything you cannot regenerate must go in a named volume or external storage.",
      wrong: { language: "bash", code: `docker run -d --name db postgres:17   # data in the writable layer
docker rm -f db                       # all data gone` },
      right: { language: "bash", code: `docker run -d --name db -v pgdata:/var/lib/postgresql/data postgres:17
docker rm -f db      # volume "pgdata" survives; a new container can reuse it` },
    },
    {
      title: "Assuming containers are a strong security boundary",
      explanation: "All containers share the host kernel. A container running as root with `--privileged` or with the Docker socket mounted can take over the host. Treat container isolation as defence in depth, not as a sandbox for hostile code.",
    },
  ],

  bestPractices: [
    "Run one main process per container and let the orchestrator (Compose, Kubernetes) manage multiple processes as multiple containers.",
    "Treat containers as disposable: never patch a running container; build and deploy a new image.",
    "Make PID 1 handle SIGTERM (or use `--init` / tini) so deployments shut down gracefully within the stop timeout.",
    "Keep persistent state in volumes or managed services, never in the writable layer.",
    "Use a VM or sandboxed runtime boundary when running untrusted code.",
  ],

  interview: [
    {
      question: "What is the difference between a container and a virtual machine?",
      answer: "A VM virtualises hardware and boots its own guest kernel on a hypervisor. A container is a host process isolated with kernel features (namespaces for visibility, cgroups for resource limits) and shares the host kernel. Containers are smaller and start in milliseconds; VMs provide stronger isolation and can run a different OS kernel.",
      level: "beginner",
    },
    {
      question: "What happens, component by component, when you run `docker run nginx`?",
      answer: "The CLI calls the dockerd REST API. dockerd pulls the image if missing (manifest, then layers by digest), then asks containerd to create the container. containerd prepares an OverlayFS snapshot with a writable layer, starts a shim, and the shim calls runc with an OCI bundle. runc creates namespaces and cgroups, pivots into the rootfs, drops capabilities, applies seccomp and execs nginx as PID 1, then exits. The shim remains as the parent and reports the exit status.",
      level: "intermediate",
    },
    {
      question: "Kubernetes removed dockershim. Do Docker-built images still work in Kubernetes?",
      answer: "Yes. Docker builds OCI-compliant images. Kubernetes runs them through a CRI runtime such as containerd or CRI-O, which implement the same OCI image and runtime specifications. Only the use of dockerd as the node runtime was removed in Kubernetes 1.24.",
      level: "intermediate",
    },
    {
      question: "Why might `docker stop` take exactly 10 seconds?",
      answer: "Docker sends SIGTERM to PID 1 and waits the stop timeout (10s by default) before SIGKILL. If PID 1 has no SIGTERM handler, the kernel ignores the signal for PID 1, so the process only dies at SIGKILL. Shell-form CMD (`/bin/sh -c`) also swallows signals. Fix with an exec-form CMD, a signal handler, or `--init`.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "lifecycle-validator",
      title: "Container lifecycle simulator",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `simulate(commands)` that starts from the `created` state and applies each Docker command. Use these transitions: created → `start` → running; running → `pause` → paused; paused → `unpause` → running; running or paused → `stop` → exited; exited → `start` → running; created or exited → `rm` → removed. Any command not allowed in the current state is **rejected** and leaves the state unchanged. Return `{ state, rejected }` where `rejected` is the number of rejected commands.",
      requirements: ["Start in the `created` state", "Apply valid transitions", "Count invalid commands without changing state", "Return an object `{ state, rejected }`"],
      input: `simulate(["start", "rm", "stop", "rm"])`,
      expectedOutput: `{ state: "removed", rejected: 1 }`,
      starter: `function simulate(commands) {
  let state = "created";
  let rejected = 0;
  // Look up the next state for each command.
  return { state, rejected };
}
`,
      hints: [
        "Store the transitions in a nested object: `transitions[state][command]`.",
        "Use optional chaining: `transitions[state]?.[cmd]` is `undefined` for an invalid command.",
        "`removed` has no outgoing transitions, so every command after removal is rejected.",
      ],
      tests: [
        { description: "start, rm (rejected), stop, rm", call: `simulate(["start", "rm", "stop", "rm"])`, expected: { state: "removed", rejected: 1 } },
        { description: "pause/unpause cycle", call: `simulate(["start", "pause", "unpause", "pause"])`, expected: { state: "paused", rejected: 0 } },
        { description: "cannot pause a created container", call: `simulate(["pause", "unpause"])`, expected: { state: "created", rejected: 2 } },
        { description: "restart after exit", call: `simulate(["start", "stop", "start"])`, expected: { state: "running", rejected: 0 } },
        { description: "commands after removal are rejected", call: `simulate(["rm", "start", "stop"])`, expected: { state: "removed", rejected: 2 }, hidden: true },
      ],
      solution: `function simulate(commands) {
  const transitions = {
    created: { start: "running", rm: "removed" },
    running: { pause: "paused", stop: "exited" },
    paused: { unpause: "running", stop: "exited" },
    exited: { start: "running", rm: "removed" },
    removed: {},
  };
  let state = "created";
  let rejected = 0;
  for (const cmd of commands) {
    const next = transitions[state]?.[cmd];
    if (next) state = next;
    else rejected++;
  }
  return { state, rejected };
}`,
      explanation: "A lookup table makes the allowed transitions explicit and easy to audit. This is the same rule dockerd enforces: you cannot `rm` a running container without `-f`, you cannot `unpause` something that is not paused, and a removed container no longer exists.",
    },
    {
      kind: "self-check",
      id: "vm-or-container",
      title: "Choose the isolation boundary",
      difficulty: "medium",
      language: "text",
      prompt: `For each scenario, choose **container**, **VM**, or **sandboxed container / microVM**, and justify it in one sentence:

1. A team's Node.js REST API deployed 20 times a day.
2. A SaaS product that runs arbitrary Python submitted by its customers.
3. A vendor appliance that requires a custom Linux kernel module.
4. A PostgreSQL instance for local development.`,
      requirements: ["Pick one option per scenario", "Justify each choice by referring to the shared kernel or startup cost"],
      hints: ["Ask: do I trust this code?", "Ask: does it need its own kernel?"],
      checklist: [
        "1 → container: trusted code, fast start, frequent immutable deployments",
        "2 → sandboxed container or microVM (gVisor, Firecracker, Kata): untrusted code must not share the host kernel directly",
        "3 → VM: kernel modules cannot be loaded per container because the kernel is shared",
        "4 → container with a named volume so data survives container replacement",
      ],
      solution: "1: container. 2: microVM or gVisor sandbox, because untrusted code could exploit the shared kernel. 3: VM, since it needs its own kernel. 4: container with a named volume for the data directory.",
      explanation: "The shared kernel is the key trade-off. It gives containers their speed and density and is also their weakest isolation point.",
    },
  ],

  quiz: [
    {
      id: "q-kernel",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "You run `uname -r` inside an Ubuntu-based container on a host whose kernel is 6.8. What is printed?",
      options: ["The Ubuntu image's default kernel version", "6.8 (the host kernel)", "Nothing, containers have no kernel", "The Docker Engine version"],
      answer: 1,
      optionNotes: ["Images contain no kernel that is ever booted.", null, "There is a kernel: the host's.", "`uname` reports the kernel, not Docker."],
      explanation: "Containers share the host kernel. Only the userland files (libraries, shell, package manager) come from the image.",
    },
    {
      id: "q-runc",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which component actually creates the namespaces and cgroups for a new container?",
      options: ["docker CLI", "dockerd", "runc (the OCI runtime)", "The registry"],
      answer: 2,
      explanation: "The CLI talks to dockerd, dockerd delegates to containerd, and containerd's shim invokes runc, which makes the kernel calls (`clone`, cgroup writes, `pivot_root`) and then execs the process.",
    },
    {
      id: "q-writable",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Files a container writes to its own filesystem (outside volumes) survive `docker rm` of that container.",
      answer: false,
      explanation: "They live in the container's writable layer, which is deleted with the container. Use volumes for data that must persist.",
    },
    {
      id: "q-stop-slow",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "`docker stop api` always takes about 10 seconds and the app's shutdown logs never appear. What is the most likely cause?",
      options: [
        "The image is too large",
        "PID 1 does not handle SIGTERM, so Docker waits for the timeout and sends SIGKILL",
        "The container has too many layers",
        "The registry is slow",
      ],
      answer: 1,
      explanation: "Stopping sends SIGTERM to PID 1, waits 10s, then SIGKILL. A PID 1 without a handler ignores SIGTERM. Use exec-form CMD, handle the signal, or run with `--init`.",
    },
    {
      id: "q-multi",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about OCI are true? (Select all that apply)",
      options: [
        "It standardises the image format",
        "It standardises the low-level runtime bundle runc executes",
        "It is a Docker-only format that Kubernetes cannot use",
        "It standardises the registry HTTP API (distribution)",
      ],
      answers: [0, 1, 3],
      explanation: "OCI defines the image, runtime and distribution specifications. Because of them, images built by Docker run under containerd, CRI-O and Podman.",
    },
  ],

  recap: [
    "A container is an isolated host process sharing the host kernel; a VM boots its own kernel on a hypervisor.",
    "An image is a read-only layered template; a container is an instance with a thin writable layer.",
    "docker CLI → dockerd → containerd → shim → runc → your process as PID 1.",
    "OCI standardises images, runtimes and registries, so Docker images run on any compliant runtime, including Kubernetes nodes.",
    "PID 1 must handle SIGTERM (or use an init) for graceful shutdown.",
    "Use VMs or sandboxed runtimes when you need a different kernel or must isolate untrusted code.",
  ],

  flashcards: [
    { id: "fc-container", kind: "definition", front: "What is a container?", back: "A host process (tree) isolated by namespaces, limited by cgroups, with its own root filesystem from an image. It shares the host kernel." },
    { id: "fc-image-vs-container", kind: "concept", front: "Image vs container?", back: "Image: read-only layered template + config. Container: an instance of an image with its own writable layer and runtime state." },
    { id: "fc-stack", kind: "concept", front: "The Docker runtime stack, top to bottom?", back: "docker CLI → dockerd → containerd → containerd-shim → runc → container process." },
    { id: "fc-pid1", kind: "mistake", front: "Why does a container ignore SIGTERM?", back: "PID 1 ignores signals it has no handler for. Add a handler, use exec-form CMD, or run with `--init`." },
  ],

  references: [
    { label: "Docker Docs: What is a container?", url: "https://docs.docker.com/get-started/docker-concepts/the-basics/what-is-a-container/" },
    { label: "Docker Engine overview", url: "https://docs.docker.com/engine/" },
    { label: "Open Container Initiative specifications", url: "https://opencontainers.org/" },
    { label: "containerd documentation", url: "https://containerd.io/docs/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Namespaces, cgroups and union filesystems                         */
/* -------------------------------------------------------------------------- */

const linuxPrimitives: Lesson = {
  slug: "namespaces-cgroups-overlayfs",
  title: "Under the Hood: Namespaces, cgroups and OverlayFS",
  level: "intermediate",
  minutes: 35,
  summary: "The three Linux kernel features that make containers possible: namespaces limit what a process can see, cgroups limit what it can use, and OverlayFS gives it a layered copy-on-write filesystem.",
  objectives: [
    "List the Linux namespaces and what each one isolates",
    "Explain how cgroups v2 enforce memory, CPU and PID limits and what happens when a limit is hit",
    "Describe how OverlayFS merges read-only lower layers with a writable upper layer",
    "Predict copy-up and whiteout behaviour when a container modifies or deletes image files",
  ],
  keyConcepts: ["Namespaces", "PID namespace", "Network namespace", "User namespace", "cgroups v2", "OOM killer", "CPU quota", "OverlayFS", "Copy-on-write", "Whiteout"],

  what: `Containers are not a single kernel feature. They are a **combination** of three mechanisms that Docker (via runc) configures for every container:

- **Namespaces** control what a process can **see**: its own process tree, network interfaces, mount points, hostname, IPC objects and user IDs.
- **Control groups (cgroups)** control what a process can **use**: how much memory, CPU time, number of processes and I/O bandwidth.
- A **union filesystem** (OverlayFS on modern Linux) gives each container a **root filesystem** assembled from read-only image layers plus a private writable layer, using **copy-on-write**.

Add **capabilities**, **seccomp** and **AppArmor/SELinux** to restrict what the process may *do*, and you have a container.`,

  why: `Knowing these primitives turns mysterious production incidents into explainable ones:

- A container exits with code **137** and \`OOMKilled: true\`: the cgroup memory limit was hit and the kernel's OOM killer ended the process.
- A Java or Node.js service is slow under load although the host is idle: its **CPU quota** is being throttled by cgroups.
- A container writing a 2 GB log file fills the host disk: the writable layer lives on the host's disk.
- Editing a large file from the image is suddenly slow the first time: OverlayFS **copies the whole file up** before the first write.

They also explain the security model: a container is only as isolated as its namespace, capability and seccomp configuration.`,

  how: `**Namespaces.** A process belongs to one namespace of each type. The \`clone()\`/\`unshare()\` system calls create new ones. Inside a new PID namespace, the first process gets PID 1 and cannot see host processes; inside a new network namespace there is only a loopback interface until Docker plugs in a virtual Ethernet (veth) pair.

**cgroups v2.** The kernel exposes cgroups as a filesystem at \`/sys/fs/cgroup\`. Each container gets a directory; writing values to files such as \`memory.max\`, \`cpu.max\` and \`pids.max\` sets limits for every process in it. The kernel accounts usage continuously and enforces limits: memory over the limit triggers reclaim and then the **OOM killer**; CPU over the quota is **throttled** until the next period.

**OverlayFS.** The kernel mounts a single "merged" view from several directories: one or more read-only **lowerdirs** (image layers) and one writable **upperdir** (container layer). Reads fall through to the topmost layer containing the file. The first write to a lower file triggers a **copy-up** into the upperdir. Deleting a lower file creates a **whiteout** entry in the upperdir that hides it.`,

  subtopics: [
    {
      title: "The namespaces and what they isolate",
      body: `| Namespace | Isolates | Effect in a container |
|---|---|---|
| \`pid\` | Process IDs | Your app is PID 1 and sees only its own processes |
| \`net\` | Interfaces, routes, iptables, ports | Own \`eth0\` and IP; port 80 can be used by many containers |
| \`mnt\` | Mount points | Own root filesystem and mounts |
| \`uts\` | Hostname, domain name | \`hostname\` returns the container ID or \`--hostname\` |
| \`ipc\` | System V IPC, POSIX message queues | Shared memory not visible to other containers |
| \`user\` | UID/GID mappings | Root inside can map to an unprivileged UID outside (rootless Docker, userns-remap) |
| \`cgroup\` | View of the cgroup tree | Container sees its cgroup as the root |
| \`time\` | Boot and monotonic clocks | Rarely used by Docker |

Docker can **share** namespaces deliberately: \`--network host\` joins the host's network namespace, \`--pid container:web\` joins another container's PID namespace (useful for debugging sidecars). Kubernetes Pods are exactly this: several containers sharing a network (and optionally PID) namespace.`,
      code: {
        language: "bash",
        code: `# Create a new PID + mount namespace by hand, no Docker involved:
sudo unshare --pid --fork --mount-proc bash
ps aux        # only bash and ps are visible, bash is PID 1

# List namespaces of a running container's process:
PID=$(docker inspect -f '{{.State.Pid}}' web)
sudo ls -l /proc/$PID/ns`,
      },
    },
    {
      title: "cgroups v2: memory, CPU and PID limits",
      body: `Docker flags map directly to cgroup v2 files:

| Docker flag | cgroup v2 file | Behaviour at the limit |
|---|---|---|
| \`--memory=512m\` | \`memory.max = 536870912\` | Reclaim page cache, then OOM-kill a process (exit 137) |
| \`--cpus=1.5\` | \`cpu.max = "150000 100000"\` | Throttled: may use 150 ms of CPU per 100 ms period, then waits |
| \`--cpu-shares=512\` | \`cpu.weight\` (converted) | Relative priority only when CPU is contended |
| \`--pids-limit=100\` | \`pids.max = 100\` | \`fork()\` fails with EAGAIN (fork-bomb protection) |

**CPU quota vs weight.** \`--cpus\` is a hard ceiling enforced every period (100 ms by default) even if the host is idle. Weights only matter under contention. A multithreaded runtime can burn its 150 ms quota in 20 ms of wall-clock time on 8 cores and then sit throttled for 80 ms, which shows up as latency spikes.

Since Docker 20.10, cgroup v2 is supported, and modern distributions use it by default (cgroup v1 support is deprecated in recent runc and systemd releases).`,
    },
    {
      title: "OverlayFS: layers, copy-up and whiteouts",
      body: `The \`overlay2\` storage driver (and containerd's overlayfs snapshotter) mounts each container's root like this:

\`\`\`bash
mount -t overlay overlay \\
  -o lowerdir=/layers/L3:/layers/L2:/layers/L1,upperdir=/c/upper,workdir=/c/work \\
  /c/merged
\`\`\`

- **lowerdir**: image layers, read-only, listed **top-most first**. Shared by every container using the image, so 50 containers from one image store the image once.
- **upperdir**: the container's writable layer.
- **workdir**: scratch space OverlayFS needs for atomic operations.
- **merged**: what the container sees as \`/\`.

**Lookup:** the topmost layer that has the path wins. **Copy-up:** opening a lower file for writing copies the *entire* file into upperdir first (slow for big files; one reason databases belong on volumes). **Whiteout:** deleting a lower file creates a special character device (0/0) with the same name in upperdir, hiding the file. The bytes still exist in the lower layer, which is why \`RUN rm\` in a later Dockerfile layer never shrinks an image.`,
    },
    {
      title: "Capabilities, seccomp and the root user",
      body: `Linux splits root's power into ~40 **capabilities** (\`CAP_NET_ADMIN\`, \`CAP_SYS_ADMIN\`, \`CAP_SYS_PTRACE\`, …). Docker grants a container only a small default set, so "root in a container" cannot load kernel modules or reconfigure host networking. The default **seccomp** profile additionally blocks syscalls like \`mount\`, \`reboot\`, \`kexec_load\` and \`bpf\` for unprivileged use.

\`--privileged\` removes almost all of these protections (all capabilities, no seccomp, all devices). Use \`--cap-add\` for the one capability you need instead, and prefer non-root users (covered in the Image Security lesson).`,
    },
  ],

  syntax: {
    body: "Resource limits are set on `docker run` (or in Compose under `deploy.resources`). Inspect the resulting cgroup files to confirm them.",
    code: {
      language: "bash",
      code: `docker run -d --name api \\
  --memory=512m --memory-swap=512m \\   # hard memory limit, no extra swap
  --cpus=1.5 \\                          # cpu.max = 150000 100000
  --pids-limit=200 \\                    # pids.max
  --cap-drop=ALL --cap-add=NET_BIND_SERVICE \\
  --security-opt no-new-privileges \\
  my-api:2.3.0

docker exec api cat /sys/fs/cgroup/memory.max   # 536870912
docker exec api cat /sys/fs/cgroup/cpu.max      # 150000 100000
docker stats --no-stream api                    # live usage vs limit`,
    },
  },

  examples: [
    {
      id: "oom-137",
      title: "Hitting a memory limit: exit code 137",
      level: "basic",
      language: "bash",
      code: `$ docker run --name hog --memory=64m node:24-alpine \\
    node -e "const a=[]; while(true) a.push(Buffer.alloc(1e6,1))"
$ echo $?
137

$ docker inspect hog --format '{{.State.OOMKilled}} {{.State.ExitCode}}'
true 137`,
      explanation: "137 = 128 + 9: the process was terminated by signal 9 (SIGKILL), sent by the kernel's OOM killer when the cgroup exceeded `memory.max`. `OOMKilled: true` confirms the cause. Note that Node's own heap limit is separate; set `--max-old-space-size` below the container limit so V8 garbage-collects before the kernel kills it.",
    },
    {
      id: "overlay-model",
      title: "Modelling OverlayFS lookup, copy-up and whiteouts",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Lower layers are listed bottom-first here (like Dockerfile order).
const lower = [
  { "/etc/os-release": "alpine", "/app/config.json": "v1", "/tmp/cache": "x" }, // base
  { "/app/server.js": "code" },                                                 // COPY
];
const upper = {}; // container's writable layer
const WHITEOUT = Symbol("whiteout");

function read(path) {
  if (path in upper) return upper[path] === WHITEOUT ? "ENOENT" : upper[path];
  for (let i = lower.length - 1; i >= 0; i--) {      // topmost layer wins
    if (path in lower[i]) return lower[i][path];
  }
  return "ENOENT";
}
function write(path, data) {
  if (!(path in upper) && read(path) !== "ENOENT") console.log("copy-up", path);
  upper[path] = data;
}
function remove(path) { upper[path] = WHITEOUT; }

write("/app/config.json", "v2");
remove("/tmp/cache");
console.log(read("/app/config.json"), read("/tmp/cache"), read("/app/server.js"));
console.log("lower layer unchanged:", lower[0]["/app/config.json"]);`,
      expectedOutput: `copy-up /app/config.json
v2 ENOENT code
lower layer unchanged: v1`,
      explanation: "Writes never touch the lower (image) layers: the file is copied up into the container layer and modified there. Deletions are recorded as whiteouts that hide the lower file. Every other container using the same image still sees `v1` and `/tmp/cache`, which is exactly why images can be shared safely.",
    },
    {
      id: "cpu-quota",
      title: "Converting --cpus into a cgroup quota",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// cpu.max format: "<quota_us> <period_us>"; period defaults to 100000 (100 ms)
function cpuMax(cpus, periodUs = 100000) {
  if (cpus <= 0) return "max " + periodUs; // "max" means unlimited
  return Math.round(cpus * periodUs) + " " + periodUs;
}

for (const c of [0.5, 1.5, 4, 0]) console.log(\`--cpus=\${c} -> cpu.max "\${cpuMax(c)}"\`);

// A 4-thread process with --cpus=1 can spend its quota fast:
const quotaMs = 100, threads = 4;
console.log(\`throttled after \${quotaMs / threads} ms of each 100 ms period\`);`,
      expectedOutput: `--cpus=0.5 -> cpu.max "50000 100000"
--cpus=1.5 -> cpu.max "150000 100000"
--cpus=4 -> cpu.max "400000 100000"
--cpus=0 -> cpu.max "max 100000"
throttled after 25 ms of each 100 ms period`,
      explanation: "The quota is CPU time per period summed across all threads. Four busy threads consume a 100 ms quota in 25 ms of wall time, then the whole cgroup waits 75 ms. This is the root cause of tail-latency spikes in CPU-limited containers and why some teams avoid tight CPU limits on latency-sensitive services.",
    },
    {
      id: "rm-does-not-shrink",
      title: "Advanced: why deleting files in a later layer does not shrink images",
      level: "advanced",
      language: "dockerfile",
      code: `FROM debian:bookworm-slim
RUN curl -o /tmp/sdk.tar.gz https://example.com/sdk.tar.gz   # layer +300 MB
RUN tar -xzf /tmp/sdk.tar.gz -C /opt                         # layer +700 MB
RUN rm /tmp/sdk.tar.gz                                       # layer: a 0-byte whiteout
# Image is still ~1 GB + base: the tarball lives on in layer 2.

# Fix: download, extract and delete in ONE layer
# RUN curl -o /tmp/sdk.tar.gz https://example.com/sdk.tar.gz \\
#  && tar -xzf /tmp/sdk.tar.gz -C /opt && rm /tmp/sdk.tar.gz`,
      explanation: "Each RUN produces a layer that records only its filesystem diff. A deletion is a whiteout in a new layer; the original bytes remain in the earlier layer and are still pulled by every host. Combine create-and-delete in one RUN, or better, use a multi-stage build (next module).",
    },
    {
      id: "debug-namespaces",
      title: "Real-world: debugging a container's network with nsenter",
      level: "real-world",
      language: "bash",
      code: `# The image is minimal: no ip, ss or tcpdump inside.
PID=$(docker inspect -f '{{.State.Pid}}' payments-api)

# Run the HOST's tools inside the container's network namespace only:
sudo nsenter --target "$PID" --net ss -ltnp
sudo nsenter --target "$PID" --net ip addr show eth0
sudo nsenter --target "$PID" --net tcpdump -i eth0 port 5432

# Alternative without root on the host: share the namespace with a tool container
docker run --rm -it --network container:payments-api nicolaka/netshoot ss -ltn`,
      explanation: "Because namespaces are per-type, you can join **only** the network namespace of a container while keeping the host's filesystem and tools. `--network container:<name>` does the same from Docker's side. This is how you debug distroless or scratch images that contain no shell.",
    },
  ],

  visualization: {
    id: "docker-layers",
    caption: "Watch the read-only image layers stack beneath a container's writable layer. Modify a file to see a copy-up, delete one to see a whiteout hide it, and note that lower layers never change.",
  },

  internals: `### How Docker wires up a container's network namespace

1. runc creates an empty network namespace (only \`lo\`).
2. Docker (libnetwork) creates a **veth pair**: one end is moved into the container and renamed \`eth0\`, the other stays on the host attached to the \`docker0\` (or user-defined) **bridge**.
3. An IP from the bridge subnet (e.g. 172.17.0.2) is assigned and a default route via the bridge is added.
4. iptables/nftables NAT rules provide outbound masquerading and inbound port publishing.

### How memory is accounted

\`memory.current\` counts anonymous memory (heap) **and** page cache for files the container read or wrote. When usage nears \`memory.max\`, the kernel first reclaims cache; only if it cannot free enough does it invoke the OOM killer **within that cgroup**. That is why a container doing heavy file I/O can show high usage yet never be killed, while a container with a leaking heap dies at exactly its limit.

### OverlayFS details

- Layer directories are content-addressed by digest; identical layers (same base image) are stored once.
- Copy-up copies the whole file, not just the changed blocks. A 1 GB SQLite file modified by one byte costs a 1 GB copy.
- Opaque directories (\`trusted.overlay.opaque=y\`) hide the *entire* lower directory, used when a layer replaces a directory.
- Older drivers (aufs, devicemapper) are removed from current Docker releases; \`overlay2\` (or containerd's overlayfs snapshotter) is the default everywhere.

> [!INFO]
> Rootless Docker runs dockerd itself inside a **user namespace**, so even a container escape lands as an unprivileged host user.`,

  mistakes: [
    {
      title: "Setting container memory without telling the runtime",
      explanation: "Language runtimes size their heaps from what they think the machine has. Modern JVMs and Node.js are cgroup-aware, but older versions or explicit flags may still exceed the container limit and get OOM-killed instead of garbage-collecting.",
      wrong: { language: "bash", code: `docker run --memory=512m my-node-app   # heap limit may be set too high by flags elsewhere` },
      right: { language: "bash", code: `docker run --memory=512m -e NODE_OPTIONS="--max-old-space-size=384" my-node-app` },
    },
    {
      title: "Using --privileged to fix a permission error",
      explanation: "`--privileged` grants every capability, disables seccomp and exposes all host devices, effectively giving the container root on the host. Find the specific capability or device needed and grant only that.",
      wrong: { language: "bash", code: `docker run --privileged my-vpn-client` },
      right: { language: "bash", code: `docker run --cap-add=NET_ADMIN --device /dev/net/tun my-vpn-client` },
    },
    {
      title: "Writing heavy data into the container layer",
      explanation: "OverlayFS copy-up and the extra filesystem layer make write-heavy workloads (databases, caches, logs) slower and fill the host's Docker disk. Use volumes for write-heavy paths and log to stdout.",
    },
  ],

  bestPractices: [
    "Always set memory limits in production and size the runtime's heap below the limit.",
    "Prefer CPU requests/weights over tight CPU quotas for latency-sensitive services; if you set `--cpus`, monitor throttling (`cpu.stat` nr_throttled).",
    "Set `--pids-limit` to protect hosts from fork bombs.",
    "Drop all capabilities and add back only what you need; add `no-new-privileges`.",
    "Never use `--privileged` or mount `/var/run/docker.sock` into application containers.",
    "Put write-heavy paths on volumes to avoid OverlayFS copy-up costs.",
  ],

  interview: [
    {
      question: "Which Linux features make containers possible?",
      answer: "Namespaces (pid, net, mnt, uts, ipc, user, cgroup, time) isolate what a process can see; cgroups limit what it can consume (memory, CPU, PIDs, I/O); a union filesystem such as OverlayFS provides a layered copy-on-write root filesystem. Capabilities, seccomp and LSMs (AppArmor/SELinux) restrict what it is allowed to do.",
      level: "intermediate",
    },
    {
      question: "A container keeps exiting with code 137. How do you investigate?",
      answer: "137 means killed by SIGKILL. Check `docker inspect --format '{{.State.OOMKilled}}'`; if true, the cgroup memory limit was exceeded. Compare `docker stats` usage to the limit, look for leaks, and ensure the runtime heap (JVM `-Xmx`, Node `--max-old-space-size`) is below the limit. If OOMKilled is false, something else sent SIGKILL, for example a `docker stop` timeout or a Kubernetes eviction.",
      level: "intermediate",
    },
    {
      question: "Why doesn't `RUN rm big-file` in a later Dockerfile line reduce the image size?",
      answer: "Each layer is an immutable filesystem diff. Deleting in a later layer adds a whiteout that hides the file in the merged view, but the earlier layer still contains the bytes and is still stored and pulled. Delete in the same RUN that created the file, or use a multi-stage build and copy only the outputs.",
      level: "advanced",
    },
    {
      question: "What is the difference between `--cpus` and `--cpu-shares`?",
      answer: "`--cpus` sets a hard CFS quota (`cpu.max`): the container can use at most N CPUs' worth of time per period even if the host is idle, and is throttled beyond it. `--cpu-shares` (cgroup v2 `cpu.weight`) is a relative weight that only matters when CPUs are contended; an uncontended container can use all idle CPU.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "overlay-merge",
      title: "Compute the merged OverlayFS view",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `mergedView(lowers, upper)` that returns the files a container sees. `lowers` is an array of layer objects ordered **bottom-first** (`lowers[0]` is the base image). `upper` is the container layer. Each layer maps a path to its content; a value of `null` is a **whiteout** that deletes the path from everything below. Return an object of visible paths, with keys **sorted alphabetically**.",
      requirements: ["Higher layers override lower ones", "`null` hides the path from lower layers", "Whiteouts themselves are not visible", "Return keys sorted alphabetically"],
      input: `mergedView([{ "/a": "1", "/b": "1" }, { "/b": "2" }], { "/a": null })`,
      expectedOutput: `{ "/b": "2" }`,
      starter: `function mergedView(lowers, upper) {
  const result = {};
  // Apply layers from the bottom up.
  return result;
}
`,
      hints: [
        "Process layers in order: all lowers bottom-first, then upper last.",
        "For each entry: if the value is `null`, delete the key; otherwise set it.",
        "Build the final object from `Object.keys(view).sort()` so the order is deterministic.",
      ],
      tests: [
        { description: "upper whiteout hides a base file", call: `mergedView([{ "/a": "1", "/b": "1" }, { "/b": "2" }], { "/a": null })`, expected: { "/b": "2" } },
        { description: "upper overrides a lower file (copy-up)", call: `mergedView([{ "/etc/conf": "old" }], { "/etc/conf": "new", "/tmp/x": "y" })`, expected: { "/etc/conf": "new", "/tmp/x": "y" } },
        { description: "a whiteout in a middle layer, re-created above", call: `mergedView([{ "/f": "base" }, { "/f": null }, { "/f": "again" }], {})`, expected: { "/f": "again" } },
        { description: "empty upper returns the image view", call: `mergedView([{ "/z": "1" }, { "/m": "2" }], {})`, expected: { "/m": "2", "/z": "1" } },
        { description: "whiteout of a missing path is harmless", call: `mergedView([{ "/a": "1" }], { "/nope": null })`, expected: { "/a": "1" }, hidden: true },
      ],
      solution: `function mergedView(lowers, upper) {
  const view = {};
  for (const layer of [...lowers, upper]) {
    for (const [path, content] of Object.entries(layer)) {
      if (content === null) delete view[path]; // whiteout
      else view[path] = content;               // add or override
    }
  }
  const result = {};
  for (const key of Object.keys(view).sort()) result[key] = view[key];
  return result;
}`,
      explanation: "Applying layers bottom-up is equivalent to OverlayFS's top-down lookup: the last writer wins, and a whiteout removes whatever lower layers contributed. A later layer can bring the path back, which is how a Dockerfile can delete and re-create a file.",
    },
    {
      kind: "code",
      id: "memory-parse",
      title: "Parse Docker memory limits and detect OOM risk",
      difficulty: "medium",
      language: "javascript",
      prompt: "Docker accepts memory sizes like `\"512m\"`, `\"1g\"`, `\"256k\"` or plain bytes `\"1048576\"` (units are binary: k = 1024). Write `parseMemory(str)` that returns bytes, and `willOom(limitStr, usageBytes)` that returns `true` when usage is **strictly greater** than the parsed limit.",
      requirements: ["Support suffixes b, k, m, g (case-insensitive)", "Units are powers of 1024", "Plain numbers are bytes", "`willOom` compares usage with the parsed limit"],
      input: `parseMemory("512m")`,
      expectedOutput: "536870912",
      starter: `function parseMemory(str) {
  return Number(str);
}

function willOom(limitStr, usageBytes) {
  return false;
}
`,
      hints: [
        "Use a regex like `/^(\\d+)([bkmg]?)$/i` to split number and unit.",
        "Map units to multipliers: b → 1, k → 1024, m → 1024 ** 2, g → 1024 ** 3.",
        "`willOom` is `usageBytes > parseMemory(limitStr)`.",
      ],
      tests: [
        { description: "512m", call: `parseMemory("512m")`, expected: 536870912 },
        { description: "1g", call: `parseMemory("1g")`, expected: 1073741824 },
        { description: "uppercase 256K", call: `parseMemory("256K")`, expected: 262144 },
        { description: "plain bytes", call: `parseMemory("1048576")`, expected: 1048576 },
        { description: "600 MiB used with a 512m limit", call: `willOom("512m", 600 * 1024 * 1024)`, expected: true },
        { description: "exactly at the limit is not over", call: `willOom("1g", 1073741824)`, expected: false, hidden: true },
      ],
      solution: `function parseMemory(str) {
  const match = /^(\\d+)([bkmg]?)$/i.exec(String(str).trim());
  if (!match) throw new Error("invalid size: " + str);
  const units = { "": 1, b: 1, k: 1024, m: 1024 ** 2, g: 1024 ** 3 };
  return Number(match[1]) * units[match[2].toLowerCase()];
}

function willOom(limitStr, usageBytes) {
  return usageBytes > parseMemory(limitStr);
}`,
      explanation: "Docker writes the parsed byte count into the cgroup's `memory.max`. Units are binary, so `512m` is 512 × 1024 × 1024 = 536,870,912 bytes. Mixing decimal (MB) and binary (MiB) units is a classic source of confusion when comparing dashboards to limits.",
    },
  ],

  quiz: [
    {
      id: "q-ns-net",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which namespace lets two containers both listen on port 80 on the same host?",
      options: ["pid", "net", "uts", "ipc"],
      answer: 1,
      explanation: "Each network namespace has its own interfaces, IP addresses and port space, so port 80 in one container does not conflict with port 80 in another. Publishing to the *host* port is a different matter.",
    },
    {
      id: "q-137",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "A container killed by the OOM killer exits with code ___ (a number).",
      accepted: ["137"],
      explanation: "128 + signal number 9 (SIGKILL) = 137.",
    },
    {
      id: "q-overlay-delete",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A container deletes `/usr/share/doc` (which came from the base image). What happens on disk?",
      options: [
        "The files are removed from the image layer",
        "A whiteout is created in the container's upper layer; the image layer is untouched",
        "Docker refuses: image files are read-only",
        "The files are moved to a trash directory",
      ],
      answer: 1,
      explanation: "Lower layers are read-only and shared. OverlayFS records the deletion as a whiteout in the upper layer, hiding the directory in the merged view of this container only.",
    },
    {
      id: "q-cpus",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A container started with `--cpus=1` can use more than one CPU's worth of time if the host is otherwise idle.",
      answer: false,
      explanation: "`--cpus` sets a hard quota in `cpu.max`, enforced even on an idle host. Relative weights (`--cpu-shares`) are what only apply under contention.",
    },
    {
      id: "q-priv",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which of these does `--privileged` do? (Select all that apply)",
      options: ["Grants all capabilities", "Disables the default seccomp profile", "Gives access to host devices", "Creates a separate kernel for the container"],
      answers: [0, 1, 2],
      explanation: "Privileged mode strips nearly all isolation except namespaces. It never creates a separate kernel; containers always share the host kernel.",
    },
  ],

  recap: [
    "Namespaces isolate visibility: pid, net, mnt, uts, ipc, user, cgroup, time.",
    "cgroups v2 enforce limits through files like memory.max, cpu.max and pids.max.",
    "Exceeding memory.max triggers the OOM killer: exit code 137, OOMKilled true.",
    "CPU quotas throttle per 100 ms period even on idle hosts; weights only apply under contention.",
    "OverlayFS merges read-only lower layers with a writable upper layer; writes copy-up, deletes create whiteouts.",
    "Deleting a file in a later layer never shrinks an image.",
  ],

  flashcards: [
    { id: "fc-ns", kind: "definition", front: "Namespaces vs cgroups?", back: "Namespaces limit what a process can **see**; cgroups limit what it can **use**." },
    { id: "fc-copyup", kind: "concept", front: "What is copy-up?", back: "The first write to a file from a lower (image) layer copies the entire file into the container's upper layer, then modifies the copy." },
    { id: "fc-whiteout", kind: "concept", front: "What is a whiteout?", back: "A marker in an upper layer that hides a file from lower layers. The bytes remain in the lower layer." },
    { id: "fc-cpumax", kind: "syntax", front: "`--cpus=1.5` as cgroup v2?", back: "`cpu.max = \"150000 100000\"`: 150 ms of CPU time per 100 ms period." },
    { id: "fc-priv", kind: "mistake", front: "Why avoid `--privileged`?", back: "It grants all capabilities, disables seccomp and exposes host devices, so a compromise of the container is a compromise of the host." },
  ],

  references: [
    { label: "Docker Docs: Resource constraints", url: "https://docs.docker.com/engine/containers/resource_constraints/" },
    { label: "Docker Docs: OverlayFS storage driver", url: "https://docs.docker.com/engine/storage/drivers/overlayfs-driver/" },
    { label: "Linux man-pages: namespaces(7)", url: "https://man7.org/linux/man-pages/man7/namespaces.7.html" },
    { label: "Linux kernel: Control Group v2", url: "https://docs.kernel.org/admin-guide/cgroup-v2.html" },
    { label: "Docker Docs: Seccomp security profiles", url: "https://docs.docker.com/engine/security/seccomp/" },
  ],
};

const containerFundamentals: Module = {
  slug: "container-fundamentals",
  title: "Container Fundamentals",
  level: "beginner",
  introduction: `Before writing Dockerfiles, you need an accurate mental model of what a container is. This module compares containers with virtual machines, follows \`docker run\` through dockerd, containerd and runc, and then opens the hood on the three kernel features that make it all work: namespaces, cgroups and the OverlayFS union filesystem.`,
  objectives: [
    "Explain containers vs VMs and choose the right isolation level",
    "Describe the Docker runtime stack and the OCI standards",
    "Explain namespaces, cgroups and OverlayFS and diagnose problems they cause",
    "Interpret exit code 137, CPU throttling and copy-up behaviour",
  ],
  lessons: [containersVsVms, linuxPrimitives],
  quiz: [
    {
      id: "m1-share",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What do all containers on one Linux host share?",
      options: ["The writable layer", "The kernel", "The network namespace", "The PID 1 process"],
      answer: 1,
      explanation: "Every container is a process on the same kernel. Writable layers, network namespaces and PID namespaces are per container by default.",
    },
    {
      id: "m1-image-shared",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Ten containers started from the same image store ten copies of the image layers on disk.",
      answer: false,
      explanation: "Image layers are read-only lower directories shared by all containers. Each container only adds its own (initially empty) upper layer.",
    },
    {
      id: "m1-k8s",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which component does a Kubernetes 1.3x node typically use to run containers?",
      options: ["dockerd via dockershim", "containerd or CRI-O via the CRI", "A hypervisor per pod", "runc called directly by kube-proxy"],
      answer: 1,
      explanation: "Dockershim was removed in 1.24. The kubelet talks to a CRI runtime (containerd or CRI-O), which uses an OCI runtime such as runc.",
    },
    {
      id: "m1-throttle",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A service with `--cpus=1` and 8 worker threads shows p99 latency spikes of ~90 ms although host CPU is 20%. Most likely cause?",
      options: ["OOM kills", "CFS quota throttling: the threads burn the 100 ms quota early in each period", "OverlayFS copy-up", "DNS resolution"],
      answer: 1,
      explanation: "Eight busy threads can consume 100 ms of quota in ~12 ms, then the cgroup is throttled for the rest of the period. Raise the limit, reduce parallelism, or remove the hard CPU limit.",
    },
    {
      id: "m1-pid1",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Why does this container take 10 seconds to stop?",
      code: { language: "dockerfile", code: `FROM node:24-alpine\nCOPY server.js .\nCMD node server.js` },
      options: ["Alpine is slow", "Shell-form CMD runs `/bin/sh -c`, so sh is PID 1 and does not forward SIGTERM to node", "COPY should be ADD", "node:24 does not support signals"],
      answer: 1,
      explanation: "Shell form wraps the command in `/bin/sh -c`. Use exec form `CMD [\"node\", \"server.js\"]` so node is PID 1 and receives SIGTERM (and still handle it in code).",
    },
  ],
  assignment: {
    title: "Explore container isolation by hand",
    brief: "Use Docker and standard Linux tools to observe namespaces, cgroups and OverlayFS on a running container, and write a short report explaining what you saw.",
    requirements: [
      "Start an `nginx:1.27` container with `--memory=128m --cpus=0.5 --pids-limit=50`",
      "Show the container's process from the host (`ps`) and its PID inside the container",
      "Read `memory.max`, `cpu.max` and `pids.max` from inside the container and match them to the flags",
      "Use `docker inspect` to find the overlay `LowerDir`, `UpperDir` and `MergedDir`; create, modify and delete a file and observe the upper directory",
      "Trigger an OOM kill in a separate container and capture the exit code and `OOMKilled` flag",
    ],
    acceptanceCriteria: [
      "The report maps each flag to the exact cgroup file value",
      "The report shows a copy-up and a whiteout in the upper directory",
      "The OOM test shows exit code 137 and `OOMKilled: true`",
      "The report explains in your own words why containers share a kernel and what that implies for security",
    ],
    stretchGoals: ["Recreate PID and mount isolation without Docker using `unshare --pid --fork --mount-proc`", "Run a container with `--cap-drop=ALL` and find which command fails"],
  },
  summary: [
    "Containers are isolated host processes; VMs run separate kernels.",
    "dockerd delegates to containerd and runc, all built on OCI standards.",
    "Namespaces isolate, cgroups limit, OverlayFS layers the filesystem.",
    "Exit 137, CPU throttling and copy-up costs are direct consequences of these primitives.",
  ],
};

export default containerFundamentals;
