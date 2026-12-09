import type { Lesson } from "@/types/content";

const daemonAndHostSecurity: Lesson = {
  slug: "daemon-and-host-security",
  title: "Securing the Docker Daemon: the Socket, Rootless Mode, User Namespaces and Remote Access",
  level: "advanced",
  minutes: 45,
  summary: "Why access to the Docker API equals root on the host, and how to shrink that risk: socket hygiene and proxies, rootless Docker, user namespace remapping, SSH and mutual-TLS remote access, safer container builds in CI, and auditing a host against the CIS benchmark.",
  objectives: [
    "Explain why the Docker socket and the `docker` group are root-equivalent and recognise risky socket mounts",
    "Compare rootful Docker, `userns-remap` and rootless mode, including how UIDs are mapped and what each breaks",
    "Configure remote daemon access safely with SSH contexts or mutual TLS, never plain TCP",
    "Choose a build strategy for CI (socket mount, Docker-in-Docker, rootless BuildKit, ephemeral VMs) based on its trust boundary",
    "Audit a host and its containers for dangerous settings",
  ],
  keyConcepts: ["Docker socket", "docker group", "Socket proxy", "Rootless mode", "RootlessKit", "userns-remap", "subuid / subgid", "uid_map", "Docker contexts", "Mutual TLS (port 2376)", "Docker-in-Docker", "Rootless BuildKit", "CIS Docker Benchmark"],

  what: `Earlier lessons hardened **individual containers** (non-root users, dropped capabilities, read-only filesystems). This lesson hardens what sits underneath them: the **Docker daemon** and the **host**.

In a default ("rootful") installation, \`dockerd\` runs as **root** and exposes a REST API on the Unix socket \`/var/run/docker.sock\`. Every \`docker\` command is an HTTP request to that API. Whoever can send requests to it can create a container that mounts the host's root filesystem, joins the host's namespaces, or runs \`--privileged\`. In other words, **API access is root access**.

Three tools reduce that blast radius:

- **Socket hygiene**: never hand the socket to untrusted code; when a tool genuinely needs it, put a filtering **socket proxy** in between.
- **User namespaces**: \`userns-remap\` maps root *inside* containers to an unprivileged range of host UIDs; **rootless mode** goes further and runs the daemon itself as an ordinary user.
- **Authenticated remote access**: SSH-based **contexts** or **mutual TLS** on port 2376 instead of an open TCP port.`,

  why: `Real incidents rarely start with an exotic kernel exploit. They start with configuration:

- Internet scanners constantly look for Docker APIs exposed on **TCP 2375** without TLS. A found daemon is used within minutes to start cryptominers or mount the host filesystem and plant SSH keys.
- Developers add CI users or colleagues to the **\`docker\` group** "so they do not need sudo", unknowingly granting passwordless root.
- Dashboards, reverse proxies and updaters (Portainer, Traefik, Watchtower) and CI runners **mount \`docker.sock\`**. A vulnerability in any of them becomes a host takeover.
- A container escape (for example the runc CVEs covered in the next lesson) lands as **real root** on a rootful host, but as an **unprivileged user** under rootless mode or \`userns-remap\`.

Knowing these boundaries is also what interviewers and security reviewers probe: "Who can talk to the daemon, and what happens if a container breaks out?"`,

  how: `**The API path.** The CLI resolves a target from \`--context\`, \`DOCKER_HOST\` or the current context (default \`unix:///var/run/docker.sock\`) and sends HTTP requests such as \`POST /v1.47/containers/create\`. The socket file is owned by \`root:docker\` with mode \`660\`, so root and members of the \`docker\` group may connect. There is no further authorisation by default: one connection can do anything the API offers.

**User namespaces.** A user namespace has a \`uid_map\` with lines \`<inside> <outside> <count>\`. A process that is UID 0 inside may be UID 231072 outside. The kernel performs permission checks on the host with the outside ID, so a "root" process that escapes owns nothing on the host.

- **userns-remap**: the daemon still runs as root, but every container gets a user namespace using a range from \`/etc/subuid\` and \`/etc/subgid\` (for the \`dockremap\` user when set to \`"default"\`).
- **Rootless mode**: \`dockerd\`, containerd and runc all run inside a user namespace created by **RootlessKit** for an unprivileged user. Container root maps to that user; other container UIDs map to the user's subordinate range. Networking is provided in user space (slirp4netns, or pasta in recent releases) because an unprivileged user cannot create bridges and iptables rules on the host.

**Remote access.** \`ssh://user@host\` tunnels the API over SSH using normal SSH keys and runs \`docker system dial-stdio\` on the remote side. Alternatively, \`dockerd\` listens on \`tcp://0.0.0.0:2376\` with \`--tlsverify\`, accepting only clients that present a certificate signed by your CA.`,

  subtopics: [
    {
      title: "The socket and the docker group are root",
      body: `Anyone who can reach the API can do this:

\`\`\`bash
docker run --rm -it -v /:/host alpine chroot /host sh
# you now have a root shell on the host's filesystem
\`\`\`

That is why:

- Adding a user to the \`docker\` group is equivalent to giving them **passwordless sudo**. Grant it only to people who already have root, or use rootless mode per user.
- Mounting the socket into a container (\`-v /var/run/docker.sock:/var/run/docker.sock\`) gives that container control of the host. Adding \`:ro\` does **not** help: read-only stops the file being deleted or renamed, not the API calls made through it.
- If a tool truly needs the API (a reverse proxy discovering containers, a monitoring agent), put a **socket proxy** in front, for example \`tecnativa/docker-socket-proxy\`, which allows only the API sections you enable (\`CONTAINERS=1\`, \`EVENTS=1\`) and blocks writes (\`POST=0\`). Docker also supports **authorization plugins** that inspect every API request.`,
    },
    {
      title: "userns-remap: remapping container root",
      body: `Enable it in \`/etc/docker/daemon.json\`:

\`\`\`json
{ "userns-remap": "default" }
\`\`\`

Docker creates a \`dockremap\` user, uses its ranges in \`/etc/subuid\` and \`/etc/subgid\` (for example \`dockremap:231072:65536\`), and maps container UID 0 to host UID 231072, UID 1000 to 232072, and so on.

Consequences to plan for:

- Images and containers are stored in a **separate directory** (\`/var/lib/docker/231072.231072/\`), so existing images "disappear" after enabling it and must be pulled again.
- **Bind mounts** see host files owned by real host UIDs. A container root process cannot write to a host directory owned by host root; \`chown\` the directory to the remapped range.
- Some features need the host user namespace: \`--privileged\`, \`--pid=host\` and \`--network=host\` must be combined with \`--userns=host\`, which disables the protection for that container. Treat every \`--userns=host\` as an exception to review.`,
    },
    {
      title: "Rootless mode: an unprivileged daemon",
      body: `Rootless mode removes root from the whole stack. Setup on a Linux host (requires the \`uidmap\` package and at least 65,536 subordinate IDs for the user):

\`\`\`bash
dockerd-rootless-setuptool.sh install      # from docker-ce-rootless-extras
systemctl --user enable --now docker
docker context use rootless                # socket: $XDG_RUNTIME_DIR/docker.sock
\`\`\`

Data lives under \`~/.local/share/docker\`. Trade-offs to know:

| Area | Behaviour in rootless mode |
|---|---|
| Ports below 1024 | Not publishable by default; set \`net.ipv4.ip_unprivileged_port_start\` or grant \`CAP_NET_BIND_SERVICE\` to \`rootlesskit\` |
| Resource limits | Need cgroup v2 with systemd delegation of the controllers (\`cpu\`, \`io\` and \`cpuset\` are not delegated by default) |
| Networking | User-space network stack: slightly lower throughput; the default port driver does not preserve client source IPs |
| \`--privileged\` | Allowed, but only "privileged" within the user namespace: it cannot load kernel modules or touch host devices |
| Storage | overlay2 works on modern kernels (5.11+); older ones fall back to fuse-overlayfs |

> [!TIP]
> Rootless and userns-remap protect against **escapes**. They do not make it safe to give untrusted users the API: a rootless daemon still controls everything that user owns, including their SSH keys and source code.`,
    },
    {
      title: "Remote daemons: contexts, SSH and mutual TLS",
      body: `Never expose \`tcp://0.0.0.0:2375\`: it is an unauthenticated root shell over the network. Two safe options:

**SSH (simplest).** No daemon reconfiguration is needed; the remote user must be allowed to use Docker there.

\`\`\`bash
docker context create prod --docker "host=ssh://deploy@prod-1.internal"
docker --context prod ps
\`\`\`

**Mutual TLS on 2376.** Run \`dockerd --tlsverify --tlscacert=ca.pem --tlscert=server-cert.pem --tlskey=server-key.pem -H tcp://0.0.0.0:2376\`; clients connect with \`--tlsverify\` and their own certificate. Anyone holding a client certificate is root on that host, so keep certificates short-lived, store them like SSH keys and restrict the port with a firewall.

Contexts (\`docker context ls/use/inspect\`) store endpoints and TLS material, so switching between local, rootless and remote daemons does not require editing environment variables.`,
    },
    {
      title: "Building images in CI without handing out root",
      body: `CI jobs run code from pull requests, so the build strategy is a security decision:

| Strategy | How | Risk |
|---|---|---|
| Mount the host socket | Job talks to the runner's daemon | Any job (including a malicious PR) is root on the runner and can read other jobs' images and caches |
| Docker-in-Docker (DinD) | A \`docker:dind\` service per job | Needs \`--privileged\`; isolates jobs from each other but not from the host |
| Rootless BuildKit / Buildah | \`moby/buildkit:rootless\`, \`buildah bud\` | No privileged container and no daemon socket; best fit for Kubernetes runners |
| Ephemeral VM per job | GitHub-hosted runners, Firecracker-based runners | The VM is discarded after the job, so a socket inside it is acceptable |

Google's Kaniko, long a popular daemonless option, was archived in 2025; prefer rootless BuildKit or Buildah for new pipelines. Image signing and SBOM generation in the pipeline are covered in the CI/CD course's supply-chain lesson.`,
    },
    {
      title: "Auditing a host",
      body: `- \`docker info --format '{{json .SecurityOptions}}'\` shows what is active, for example \`["name=apparmor","name=seccomp,profile=builtin","name=cgroupns","name=rootless"]\`.
- **docker-bench-security** runs the checks from the **CIS Docker Benchmark** (daemon configuration, file permissions on the socket and \`daemon.json\`, container runtime flags) and prints PASS/WARN per item.
- Audit running containers for the dangerous settings this lesson's exercise detects: \`docker inspect --format '{{.Name}} privileged={{.HostConfig.Privileged}} binds={{.HostConfig.Binds}}' $(docker ps -q)\`.
- On Docker Desktop for teams, **Enhanced Container Isolation** runs containers in a Linux user namespace and blocks socket mounts unless an admin allow-lists the image.`,
    },
  ],

  syntax: {
    body: "Daemon-level hardening lives in `/etc/docker/daemon.json` (rootful) or `~/.config/docker/daemon.json` (rootless). Restart the daemon after changes.",
    code: {
      language: "json",
      filename: "/etc/docker/daemon.json",
      code: `{
  "userns-remap": "default",
  "no-new-privileges": true,
  "live-restore": true,
  "icc": false,
  "userland-proxy": false,
  "log-driver": "local",
  "log-opts": { "max-size": "20m", "max-file": "5" },
  "hosts": ["unix:///var/run/docker.sock"]
}`,
    },
  },

  examples: [
    {
      id: "socket-escape",
      title: "Why a socket mount is a host takeover",
      level: "basic",
      language: "bash",
      code: `# A "harmless" dashboard container with the socket mounted read-only
$ docker run -d --name dash -v /var/run/docker.sock:/var/run/docker.sock:ro dash:1.0

# An attacker who gets code execution inside it can talk to the API:
$ docker exec dash sh -c 'curl -s --unix-socket /var/run/docker.sock \\
    -H "Content-Type: application/json" \\
    -d "{\\"Image\\":\\"alpine\\",\\"Cmd\\":[\\"cat\\",\\"/host/etc/shadow\\"],\\"HostConfig\\":{\\"Binds\\":[\\"/:/host\\"]}}" \\
    http://localhost/v1.47/containers/create'
{"Id":"4f2c...","Warnings":[]}
# ...then POST /containers/4f2c.../start and read the logs: the host's /etc/shadow.`,
      explanation: "The `:ro` flag applies to the socket *file*, not to the requests sent through it. Any process that can `connect()` to the socket can create a container that bind-mounts `/` and read or modify anything on the host. This is the most common real-world Docker privilege escalation.",
    },
    {
      id: "uid-mapping",
      title: "Modelling how user namespaces map UIDs",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Lines from /proc/<pid>/uid_map: "<inside> <outside> <count>"
function parseUidMap(lines) {
  return lines.map((line) => {
    const [inside, outside, count] = line.trim().split(/\\s+/).map(Number);
    return { inside, outside, count };
  });
}

function toHostUid(uid, map) {
  for (const r of map) {
    if (uid >= r.inside && uid < r.inside + r.count) return r.outside + (uid - r.inside);
  }
  return 65534; // unmapped IDs show up as the overflow user "nobody"
}

const remap = parseUidMap(["0 231072 65536"]);            // userns-remap
const rootless = parseUidMap(["0 1000 1", "1 100000 65536"]); // rootless, user 1000

for (const uid of [0, 1000]) console.log("userns-remap", uid, "->", toHostUid(uid, remap));
for (const uid of [0, 1, 1000, 70000]) console.log("rootless", uid, "->", toHostUid(uid, rootless));`,
      expectedOutput: `userns-remap 0 -> 231072
userns-remap 1000 -> 232072
rootless 0 -> 1000
rootless 1 -> 100000
rootless 1000 -> 100999
rootless 70000 -> 65534`,
      explanation: "Under `userns-remap` the whole container range is shifted into `dockremap`'s subordinate range. Under rootless mode, container root becomes the user who runs the daemon (UID 1000) and every other UID comes from that user's `/etc/subuid` range. A file written by container UID 1000 therefore appears on the host as owned by 100999, which explains many bind-mount permission surprises.",
    },
    {
      id: "socket-proxy",
      title: "Restricting API access with a socket proxy",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Simplified model of tecnativa/docker-socket-proxy: each API section is
// enabled with an env var; POST=0 blocks every non-GET/HEAD request.
function allowed(method, path, policy) {
  const unversioned = path.replace(/^\\/v[\\d.]+/, "");     // "/v1.47/containers/json" -> "/containers/json"
  const section = unversioned.split("/")[1].toUpperCase();  // "CONTAINERS"
  if (!policy[section]) return false;
  if (method !== "GET" && method !== "HEAD" && !policy.POST) return false;
  return true;
}

const traefikPolicy = { CONTAINERS: 1, EVENTS: 1, VERSION: 1, POST: 0 };
const requests = [
  ["GET", "/v1.47/containers/json"],
  ["GET", "/v1.47/events"],
  ["POST", "/v1.47/containers/create"],
  ["POST", "/v1.47/containers/abc/exec"],
  ["GET", "/v1.47/images/json"],
];
for (const [method, path] of requests) {
  console.log(method + " " + path + " -> " + (allowed(method, path, traefikPolicy) ? "allowed" : "denied"));
}`,
      expectedOutput: `GET /v1.47/containers/json -> allowed
GET /v1.47/events -> allowed
POST /v1.47/containers/create -> denied
POST /v1.47/containers/abc/exec -> denied
GET /v1.47/images/json -> denied`,
      explanation: "A reverse proxy such as Traefik only needs to list containers and watch events. The proxy gives it exactly that; creating containers or exec-ing into them is refused. The application container mounts nothing; it connects to `tcp://socket-proxy:2375` on an internal network, and only the proxy mounts the real socket.",
    },
    {
      id: "rootless-setup",
      title: "Advanced: rootless Docker on a shared build host",
      level: "advanced",
      language: "bash",
      code: `# As root, once: subordinate IDs and the helper binaries
$ sudo apt-get install -y uidmap docker-ce-rootless-extras
$ grep ci /etc/subuid
ci:100000:65536

# As the unprivileged "ci" user
$ dockerd-rootless-setuptool.sh install
[INFO] Creating CLI context "rootless"
$ systemctl --user enable --now docker
$ sudo loginctl enable-linger ci          # keep the user daemon running without a login session
$ docker context use rootless
$ docker info --format '{{json .SecurityOptions}}'
["name=seccomp,profile=builtin","name=rootless","name=cgroupns"]

$ docker run -d -p 80:80 nginx:1.27
Error starting userland proxy: listen tcp4 0.0.0.0:80: bind: permission denied
$ docker run -d -p 8080:80 nginx:1.27     # use a high port, or lower ip_unprivileged_port_start
$ ps -o user,pid,cmd -C nginx | head -2
USER       PID CMD
ci       41233 nginx: master process nginx -g daemon off;`,
      explanation: "Each CI user gets their own daemon, images and cache; none of them is root. On the host, the container's \"root\" nginx master process is owned by `ci`. The port-80 failure is the most common first surprise: unprivileged users cannot bind privileged ports unless the sysctl is lowered.",
    },
    {
      id: "remote-context",
      title: "Real-world: deploying to a remote host over SSH",
      level: "real-world",
      language: "bash",
      code: `# One-time: a context per environment (stored in ~/.docker/contexts)
docker context create staging --docker "host=ssh://deploy@staging-1.internal"
docker context create prod    --docker "host=ssh://deploy@prod-1.internal"

# Deploy a Compose stack to staging without exposing any Docker port
docker --context staging compose -f compose.yaml -f compose.prod.yaml up -d --wait

# In CI: the context comes from an SSH key held in the CI secret store
export DOCKER_HOST=ssh://deploy@prod-1.internal
docker compose pull && docker compose up -d --wait

# Firewall check: nothing should listen on 2375/2376
ss -ltnp | grep -E ':(2375|2376)\\b' || echo "no TCP API exposed"`,
      explanation: "SSH reuses keys, host-key verification, bastions and audit logging you already have; the daemon keeps listening only on its Unix socket. Combine with a dedicated `deploy` user and forced-command or restricted SSH keys if the CI system is less trusted than the host.",
    },
  ],

  internals: `### What happens on \`docker run\` in rootless mode

1. \`systemctl --user\` starts **RootlessKit**, which calls \`newuidmap\`/\`newgidmap\` (setuid helpers that read \`/etc/subuid\`) to create a user namespace mapping the user's own UID to 0 and the subordinate range to 1..65536.
2. Inside that namespace RootlessKit creates a mount and network namespace, starts the user-space network stack (slirp4netns or pasta) and launches \`dockerd\`, which believes it is root.
3. dockerd starts containerd and runc as usual. runc creates each container's **nested** namespaces, cgroups (under the user's delegated systemd slice) and an overlay mount.
4. For \`-p 8080:80\`, RootlessKit's **port driver** listens on the host as the unprivileged user and forwards connections into the namespace.

### Why the daemon socket grants root

The Docker API has no notion of users. dockerd authenticates the connection only by the socket's file permissions, then performs every action with its own (root) privileges: creating mounts, configuring iptables, starting runc. Authorization plugins can veto requests, but by default nothing does.

### The user namespace permission check

When a containerised process touches a host resource (a bind-mounted file, a device), the kernel translates its UID through the namespace's \`uid_map\` and checks permissions against the resulting host UID. Capabilities held inside a user namespace apply only to resources *owned by* that namespace, which is why "root" in a rootless container cannot load kernel modules or change the host's network configuration.

> [!INFO]
> Kubernetes adopted the same idea: \`hostUsers: false\` in a Pod spec runs the Pod in its own user namespace (beta since Kubernetes 1.30 and enabled by default since 1.33; it needs a recent kernel and a runtime with idmapped-mount support such as containerd 2.x or CRI-O).`,

  mistakes: [
    {
      title: "Believing a read-only socket mount is safe",
      explanation: "`:ro` prevents changing the socket file itself; every API call still works. Use a socket proxy with an allow-list, or avoid giving the container API access at all.",
      wrong: { language: "yaml", code: `services:\n  traefik:\n    image: traefik:v3.4\n    volumes:\n      - /var/run/docker.sock:/var/run/docker.sock:ro` },
      right: { language: "yaml", code: `services:\n  socket-proxy:\n    image: tecnativa/docker-socket-proxy:latest\n    environment: { CONTAINERS: 1, EVENTS: 1, POST: 0 }\n    volumes:\n      - /var/run/docker.sock:/var/run/docker.sock\n    networks: [proxy-api]\n  traefik:\n    image: traefik:v3.4\n    command: --providers.docker.endpoint=tcp://socket-proxy:2375\n    networks: [proxy-api, web]\nnetworks:\n  proxy-api: { internal: true }\n  web: {}` },
    },
    {
      title: "Adding developers or CI users to the docker group",
      explanation: "Membership in `docker` is root on that host. On shared machines give each user rootless Docker instead, and keep group membership to administrators who already have sudo.",
      wrong: { language: "bash", code: `sudo usermod -aG docker intern` },
      right: { language: "bash", code: `# as the user, after installing uidmap and docker-ce-rootless-extras\ndockerd-rootless-setuptool.sh install` },
    },
    {
      title: "Exposing the API on TCP without TLS",
      explanation: "`-H tcp://0.0.0.0:2375` lets anyone who can reach the port run containers as root. Use SSH contexts, or `--tlsverify` on 2376 with client certificates and a firewall rule.",
      wrong: { language: "bash", code: `dockerd -H unix:///var/run/docker.sock -H tcp://0.0.0.0:2375` },
      right: { language: "bash", code: `docker context create prod --docker "host=ssh://deploy@prod-1.internal"` },
    },
    {
      title: "Mounting the runner's socket into CI jobs that build pull requests",
      explanation: "A pull request can change the Dockerfile or build scripts, so it can run arbitrary containers on the runner's daemon: read secrets from other jobs, poison the shared build cache, or take over the host. Use ephemeral VMs, rootless BuildKit or isolated DinD per job.",
    },
  ],

  bestPractices: [
    "Treat access to the Docker API (socket, `docker` group, TCP endpoint, client certificates) as root access and review it like sudo rights.",
    "Never mount `docker.sock` into application containers; if a tool needs read access, use a socket proxy with an allow-list and an internal network.",
    "Prefer rootless Docker on developer machines, shared build hosts and CI; use `userns-remap` where rootless limitations are unacceptable.",
    "Reach remote daemons over SSH contexts; if TCP is required, use mutual TLS on 2376, short-lived certificates and a firewall.",
    "Build untrusted code (pull requests) on ephemeral VMs or with rootless BuildKit, never on a long-lived runner's socket.",
    "Run docker-bench-security (CIS Docker Benchmark) after provisioning hosts and after daemon upgrades, and keep Docker, containerd and runc patched.",
  ],

  interview: [
    {
      question: "Why is membership in the `docker` group considered equivalent to root?",
      answer: "The daemon runs as root and performs whatever the API asks without further authorisation. A group member can run `docker run -v /:/host --privileged ...` and get a root shell on the host filesystem, add SSH keys, or modify `/etc/sudoers`. Access to the socket is therefore access to root.",
      level: "beginner",
    },
    {
      question: "Compare `userns-remap` and rootless mode.",
      answer: "Both use user namespaces so container root maps to an unprivileged host UID. With `userns-remap` the daemon, containerd and runc still run as root; only containers are remapped (using the `dockremap` subordinate range), so daemon vulnerabilities still yield root. Rootless mode runs the daemon itself inside a user namespace as a normal user, so neither a container escape nor a daemon compromise grants host root. Rootless has more limitations: user-space networking, no privileged ports by default, cgroup delegation requirements.",
      level: "intermediate",
    },
    {
      question: "A monitoring agent needs to list containers. How do you give it access safely?",
      answer: "Do not mount the raw socket. Run a socket proxy that mounts the socket, enable only the read endpoints it needs (containers, events, info) and deny all POST/DELETE requests, put the proxy on an internal network shared only with the agent, and point the agent at `tcp://socket-proxy:2375`. Alternatively, use an agent that reads cgroup and `/proc` data or the container runtime's metrics endpoint instead of the Docker API.",
      level: "intermediate",
    },
    {
      question: "How would you build container images in a Kubernetes-based CI system without privileged pods?",
      answer: "Use a daemonless or rootless builder: rootless BuildKit (`moby/buildkit:rootless`, often via `buildctl-daemonless.sh`) or Buildah, with the build cache exported to a registry. These need no Docker socket and no `--privileged`, although rootless BuildKit may need relaxed seccomp/AppArmor settings or `--oci-worker-no-process-sandbox` depending on the cluster. Kaniko was a common answer but was archived in 2025.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "to-host-uid",
      title: "Translate container UIDs to host UIDs",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`toHostUid(uid, uidMap)\`, where \`uidMap\` is an array of \`/proc/<pid>/uid_map\` lines (\`"<inside> <outside> <count>"\`, separated by one or more spaces).

Return the host UID for the container UID, or \`65534\` (the overflow "nobody" user) if no line covers it. A line covers IDs from \`inside\` to \`inside + count - 1\`.`,
      requirements: ["Parse each line into three numbers", "Handle multiple mapping lines", "Return 65534 for unmapped IDs"],
      input: `toHostUid(1000, ["0 1000 1", "1 100000 65536"])`,
      expectedOutput: "100999",
      starter: `function toHostUid(uid, uidMap) {
  return uid;
}
`,
      hints: [
        "Split each line on whitespace (`/\\s+/`) and convert the parts with `Number`.",
        "A line matches when `inside <= uid < inside + count`; the result is `outside + (uid - inside)`.",
      ],
      tests: [
        { description: "userns-remap root", call: `toHostUid(0, ["0 231072 65536"])`, expected: 231072 },
        { description: "rootless: root is the user", call: `toHostUid(0, ["0 1000 1", "1 100000 65536"])`, expected: 1000 },
        { description: "rootless: other UIDs use subuid range", call: `toHostUid(1000, ["0 1000 1", "1 100000 65536"])`, expected: 100999 },
        { description: "last ID in range", call: `toHostUid(65535, ["0 231072 65536"])`, expected: 296607 },
        { description: "unmapped", call: `toHostUid(65536, ["0 231072 65536"])`, expected: 65534, hidden: true },
        { description: "extra spaces", call: `toHostUid(5, ["  0   5000   10 "])`, expected: 5005, hidden: true },
      ],
      solution: `function toHostUid(uid, uidMap) {
  for (const line of uidMap) {
    const [inside, outside, count] = line.trim().split(/\\s+/).map(Number);
    if (uid >= inside && uid < inside + count) return outside + (uid - inside);
  }
  return 65534;
}`,
      explanation: "This is exactly the translation the kernel applies whenever a namespaced process touches a host resource. It explains why files created by container root under `userns-remap` appear as owned by 231072 on the host, and why host files owned by UIDs outside the map show up as `nobody` inside the container.",
    },
    {
      kind: "code",
      id: "audit-container",
      title: "Audit container settings for host-takeover risks",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`auditContainer(hc)\` that receives a simplified \`docker inspect\` object and returns an **alphabetically sorted** array of finding codes:

| Code | When |
|---|---|
| \`"privileged"\` | \`hc.Privileged === true\` |
| \`"docker-socket"\` | a bind (\`"src:dst[:opts]"\` in \`hc.Binds\`) whose source is \`/var/run/docker.sock\` or \`/run/docker.sock\` |
| \`"host-root-mount"\` | a bind whose source is exactly \`/\` |
| \`"host-network"\` | \`hc.NetworkMode === "host"\` |
| \`"host-pid"\` | \`hc.PidMode === "host"\` |
| \`"cap:<NAME>"\` | each entry of \`hc.CapAdd\` in \`SYS_ADMIN, SYS_PTRACE, SYS_MODULE, NET_ADMIN, DAC_READ_SEARCH, ALL\`; accept an optional \`CAP_\` prefix and any case, and report the name upper-case without the prefix |
| \`"seccomp-unconfined"\` | \`hc.SecurityOpt\` contains \`"seccomp=unconfined"\` or \`"seccomp:unconfined"\` |
| \`"runs-as-root"\` | \`hc.User\` is missing, empty, \`"0"\`, \`"root"\`, or starts with \`"0:"\` or \`"root:"\` |

Missing arrays count as empty. Each code appears at most once.`,
      requirements: ["Parse bind sources", "Normalise capability names", "Deduplicate and sort findings", "Treat missing fields safely"],
      input: `auditContainer({ User: "10001", Binds: ["/var/run/docker.sock:/var/run/docker.sock:ro"] })`,
      expectedOutput: `["docker-socket"]`,
      starter: `function auditContainer(hc) {
  const findings = [];
  if (hc.Privileged) findings.push("privileged");
  return findings;
}
`,
      hints: [
        "Use a `Set` for findings and return `[...set].sort()` at the end.",
        "The bind source is `bind.split(\":\")[0]`.",
        "Normalise capabilities with `c.toUpperCase().replace(/^CAP_/, \"\")` before checking the dangerous list.",
      ],
      tests: [
        { description: "hardened container has no findings", call: `auditContainer({ User: "10001:10001", Binds: ["data:/var/lib/app"], CapAdd: ["NET_BIND_SERVICE"], SecurityOpt: ["no-new-privileges"] })`, expected: [] },
        { description: "read-only socket mount is still flagged", call: `auditContainer({ User: "10001", Binds: ["/var/run/docker.sock:/var/run/docker.sock:ro"] })`, expected: ["docker-socket"] },
        { description: "default user is root", call: `auditContainer({})`, expected: ["runs-as-root"] },
        { description: "many findings sorted", call: `auditContainer({ Privileged: true, NetworkMode: "host", PidMode: "host", User: "0:0", Binds: ["/:/host"] })`, expected: ["host-network", "host-pid", "host-root-mount", "privileged", "runs-as-root"] },
        { description: "capabilities normalised", call: `auditContainer({ User: "app", CapAdd: ["cap_sys_admin", "NET_ADMIN", "CHOWN"] })`, expected: ["cap:NET_ADMIN", "cap:SYS_ADMIN"], hidden: true },
        { description: "seccomp unconfined and /run socket", call: `auditContainer({ User: "root:root", SecurityOpt: ["seccomp:unconfined"], Binds: ["/run/docker.sock:/sock"] })`, expected: ["docker-socket", "runs-as-root", "seccomp-unconfined"], hidden: true },
      ],
      solution: `function auditContainer(hc) {
  const findings = new Set();
  const dangerousCaps = ["SYS_ADMIN", "SYS_PTRACE", "SYS_MODULE", "NET_ADMIN", "DAC_READ_SEARCH", "ALL"];

  if (hc.Privileged === true) findings.add("privileged");
  for (const bind of hc.Binds || []) {
    const src = bind.split(":")[0];
    if (src === "/var/run/docker.sock" || src === "/run/docker.sock") findings.add("docker-socket");
    if (src === "/") findings.add("host-root-mount");
  }
  if (hc.NetworkMode === "host") findings.add("host-network");
  if (hc.PidMode === "host") findings.add("host-pid");
  for (const cap of hc.CapAdd || []) {
    const name = cap.toUpperCase().replace(/^CAP_/, "");
    if (dangerousCaps.includes(name)) findings.add("cap:" + name);
  }
  const opts = hc.SecurityOpt || [];
  if (opts.includes("seccomp=unconfined") || opts.includes("seccomp:unconfined")) findings.add("seccomp-unconfined");
  const user = hc.User || "";
  if (user === "" || user === "0" || user === "root" || user.startsWith("0:") || user.startsWith("root:")) {
    findings.add("runs-as-root");
  }
  return [...findings].sort();
}`,
      explanation: "These are the settings that most often turn a container compromise into a host compromise, and they map directly to CIS Docker Benchmark section 5 checks. Running a function like this over `docker inspect $(docker ps -q)` output in a cron job or CI step catches risky containers before an attacker does.",
    },
    {
      kind: "self-check",
      id: "harden-build-host",
      title: "Harden a shared build host",
      difficulty: "hard",
      language: "bash",
      prompt: `A team shares one Linux VM for builds. Today: five developers are in the \`docker\` group, Jenkins builds pull requests by mounting \`/var/run/docker.sock\` into agent containers, the daemon listens on \`tcp://0.0.0.0:2375\` "for the deploy script", and Portainer has the socket mounted.

Write the commands and configuration that remove each root-equivalent access path while keeping builds, deployments and container visibility working.`,
      requirements: [
        "Remove the TCP listener and replace remote deploys with an SSH context",
        "Replace docker-group membership with per-user rootless Docker",
        "Change PR builds so they cannot reach the host daemon",
        "Restrict Portainer (or replace it) so it cannot create containers",
        "Show how you would verify the result",
      ],
      hints: [
        "Start with the most exposed path: anything reachable over the network.",
        "Rootless mode needs `uidmap`, subordinate IDs and `loginctl enable-linger` for long-running user daemons.",
        "For PR builds think: rootless BuildKit or an ephemeral VM per build.",
      ],
      checklist: [
        "`daemon.json` / systemd unit no longer contains `tcp://0.0.0.0:2375`, and `ss -ltnp` shows nothing on 2375/2376",
        "The deploy script uses `docker context create ... host=ssh://...` or `DOCKER_HOST=ssh://...`",
        "Developers are removed from the `docker` group (`gpasswd -d <user> docker`) and use `dockerd-rootless-setuptool.sh install`",
        "PR builds run rootless BuildKit/Buildah or on disposable VMs, with no socket mount",
        "Portainer or other tools reach the API only through a socket proxy with `POST=0` on an internal network, or are removed",
        "Verification includes `docker info` SecurityOptions showing `name=rootless` for user daemons and a docker-bench-security run",
      ],
      solution: `# 1. Close the network API
sudo sed -i '/2375/d' /etc/docker/daemon.json        # remove "tcp://0.0.0.0:2375" from "hosts"
sudo systemctl restart docker
ss -ltnp | grep -E ':(2375|2376)\\b' || echo "no TCP API"
# deploy script:
docker context create prod --docker "host=ssh://deploy@prod-1.internal"
docker --context prod compose up -d --wait

# 2. Per-user rootless Docker instead of the docker group
sudo apt-get install -y uidmap docker-ce-rootless-extras
for u in alice bob carol dan erin; do
  sudo gpasswd -d "$u" docker
  sudo loginctl enable-linger "$u"
done
# each developer, once:
dockerd-rootless-setuptool.sh install && docker context use rootless

# 3. PR builds without the host daemon (Jenkins agent pod/container)
#    buildctl-daemonless.sh starts a rootless buildkitd inside the job
docker run --rm --security-opt seccomp=unconfined --security-opt apparmor=unconfined \\
  -e BUILDKITD_FLAGS=--oci-worker-no-process-sandbox \\
  -v "$PWD":/work -w /work moby/buildkit:rootless \\
  buildctl-daemonless.sh build --frontend dockerfile.v0 \\
    --local context=. --local dockerfile=. \\
    --output type=image,name=registry.internal/app:pr-123,push=true
#    (better still: run PR builds on ephemeral VMs and discard them)

# 4. Portainer behind a read-only socket proxy
#    compose: socket-proxy (CONTAINERS=1 IMAGES=1 NETWORKS=1 VOLUMES=1 INFO=1 POST=0)
#    on an internal network; Portainer endpoint = tcp://socket-proxy:2375

# 5. Verify
docker info --format '{{json .SecurityOptions}}'    # as a developer: includes name=rootless
getent group docker                                  # only admins remain
docker run --rm --net host --pid host --userns host --cap-add audit_control \\
  -v /etc:/etc:ro -v /var/lib:/var/lib:ro -v /var/run/docker.sock:/var/run/docker.sock:ro \\
  docker/docker-bench-security`,
      explanation: "Each step removes one path to root: the network listener, group membership, CI jobs that could drive the host daemon, and a dashboard with unrestricted API access. The relaxed seccomp/AppArmor options for rootless BuildKit are a deliberate trade: the builder runs unprivileged and without a daemon socket, which is far less risky than `--privileged` DinD or a socket mount. The final docker-bench run is a legitimate exception that needs host access because it audits the host itself.",
    },
  ],

  quiz: [
    {
      id: "q-ro-socket",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Mounting the Docker socket with `:ro` prevents a container from starting new containers.",
      answer: false,
      explanation: "Read-only applies to the socket file, not to requests sent over the connection. The container can still use the full API.",
    },
    {
      id: "q-remap-uid",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "With `userns-remap` and `/etc/subuid` containing `dockremap:231072:65536`, a container process runs as UID 33 (www-data). Which host UID owns the files it creates in a bind mount?",
      options: ["33", "231072", "231105", "65534"],
      answer: 2,
      optionNotes: ["That is the UID inside the container; the host sees the remapped one.", "That is container root (UID 0).", null, "65534 is used only for IDs that are not mapped."],
      explanation: "Host UID = 231072 + 33 = 231105.",
    },
    {
      id: "q-remote",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A deploy script must run `docker compose up` on a remote server. Which option is safest?",
      options: [
        "Expose `tcp://0.0.0.0:2375` and restrict it by IP",
        "Use a Docker context with `host=ssh://deploy@server`",
        "Mount the remote socket over NFS",
        "Run the script with `sudo` on the CI runner",
      ],
      answer: 1,
      optionNotes: ["Still unauthenticated and unencrypted; any host in the allowed range is root.", null, "Unix sockets cannot be shared over NFS this way, and it would bypass authentication anyway.", "Local sudo does nothing for a remote host."],
      explanation: "SSH contexts reuse SSH authentication and encryption and need no daemon TCP listener.",
    },
    {
      id: "q-rootless-port",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Under rootless Docker, `docker run -p 443:8443 web` fails with `bind: permission denied`. Why?",
      options: [
        "The image does not EXPOSE 443",
        "The unprivileged user cannot bind host ports below 1024 unless `net.ipv4.ip_unprivileged_port_start` is lowered or rootlesskit gets CAP_NET_BIND_SERVICE",
        "Rootless mode does not support port publishing",
        "Port 8443 is already in use inside the container",
      ],
      answer: 1,
      explanation: "RootlessKit's port driver listens on the host as the unprivileged user, so the normal privileged-port rule applies.",
    },
    {
      id: "q-ci-builds",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "Which approaches prevent a malicious pull request build from taking over a long-lived CI host? (Select all that apply)",
      options: [
        "Mount the host's docker.sock into the job",
        "Build with rootless BuildKit or Buildah inside the job",
        "Run each job on an ephemeral VM that is destroyed afterwards",
        "Docker-in-Docker with `--privileged` on the long-lived host",
      ],
      answers: [1, 2],
      optionNotes: ["The job becomes root on the runner.", null, null, "Privileged containers can escape to the host; DinD isolates jobs from each other, not from the host."],
      explanation: "Either remove root from the build (rootless builders) or make the host disposable (ephemeral VMs).",
    },
    {
      id: "q-tls-port",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "By convention, which TCP port does dockerd use for its TLS-protected API?",
      accepted: ["2376"],
      explanation: "2376 is TLS; 2375 is the unencrypted, unauthenticated port that must never be exposed.",
    },
  ],

  recap: [
    "Docker API access (socket, `docker` group, TCP endpoint, client certificate) is root on the host.",
    "`:ro` on a socket mount does not limit the API; use a socket proxy with an allow-list or avoid the mount.",
    "`userns-remap` remaps container UIDs using `/etc/subuid`; rootless mode also runs the daemon as an unprivileged user.",
    "Rootless trade-offs: user-space networking, no privileged ports by default, cgroup delegation needed for limits.",
    "Remote access: SSH contexts or mutual TLS on 2376; never plain 2375.",
    "Build untrusted code with rootless BuildKit/Buildah or on ephemeral VMs, and audit hosts with docker-bench-security.",
  ],

  flashcards: [
    { id: "fc-docker-group", kind: "concept", front: "What does membership in the `docker` group grant?", back: "Effectively root on the host: the user can start containers that mount `/`, run `--privileged`, or join host namespaces." },
    { id: "fc-ro-sock", kind: "mistake", front: "Does `-v /var/run/docker.sock:/var/run/docker.sock:ro` restrict the API?", back: "No. It only stops the socket file being modified. Use a socket proxy with an allow-list." },
    { id: "fc-uidmap", kind: "definition", front: "Format of a `uid_map` line?", back: "`<inside> <outside> <count>`: container IDs `inside..inside+count-1` map to host IDs starting at `outside`." },
    { id: "fc-rootless", kind: "definition", front: "Rootless mode in one sentence?", back: "dockerd, containerd and runc run inside a user namespace created by RootlessKit for an unprivileged user, so no part of the stack is host root." },
    { id: "fc-context", kind: "syntax", front: "Create a context for a remote daemon over SSH?", back: "`docker context create prod --docker \"host=ssh://deploy@prod-1\"` then `docker --context prod ps`." },
    { id: "fc-2375", kind: "interview", front: "2375 vs 2376?", back: "2375: plain TCP, no authentication: never expose. 2376: TLS, with `--tlsverify` requiring client certificates." },
  ],

  references: [
    { label: "Docker Docs: Docker Engine security", url: "https://docs.docker.com/engine/security/" },
    { label: "Docker Docs: Rootless mode", url: "https://docs.docker.com/engine/security/rootless/" },
    { label: "Docker Docs: Isolate containers with a user namespace", url: "https://docs.docker.com/engine/security/userns-remap/" },
    { label: "Docker Docs: Protect the Docker daemon socket", url: "https://docs.docker.com/engine/security/protect-access/" },
    { label: "Docker Docs: Docker contexts", url: "https://docs.docker.com/engine/manage-resources/contexts/" },
    { label: "Docker Bench for Security (CIS Docker Benchmark)", url: "https://github.com/docker/docker-bench-security" },
    { label: "Linux man page: user_namespaces(7)", url: "https://man7.org/linux/man-pages/man7/user_namespaces.7.html" },
  ],
};

export default daemonAndHostSecurity;
