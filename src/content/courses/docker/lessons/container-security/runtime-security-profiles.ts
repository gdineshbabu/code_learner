import type { Lesson } from "@/types/content";

const runtimeSecurityProfiles: Lesson = {
  slug: "runtime-security-profiles",
  title: "Runtime Hardening in Depth: Capabilities, Seccomp, AppArmor/SELinux and Sandboxed Runtimes",
  level: "expert",
  minutes: 50,
  summary: "Look inside Docker's default security profile: which capabilities a container gets and how they behave for root and non-root users, how seccomp filters syscalls, how AppArmor and SELinux confine files, when to reach for gVisor or Kata Containers, and what real container-escape CVEs teach about defence in depth.",
  objectives: [
    "List Docker's default capabilities, decode a capability mask and predict the effective set for root and non-root users",
    "Read and write seccomp profiles and explain how Docker's default profile blocks dangerous syscalls",
    "Apply AppArmor or SELinux confinement, including SELinux volume relabelling",
    "Use resource limits as security controls and choose a sandboxed runtime (gVisor, Kata) for untrusted code",
    "Explain how runc escape CVEs worked and which layers would have stopped them",
  ],
  keyConcepts: ["Linux capabilities", "Capability sets (bounding, permitted, effective, ambient)", "Default capability set", "no-new-privileges", "seccomp-bpf", "Seccomp profile", "AppArmor docker-default", "SELinux container_t and :z/:Z", "pids-limit", "gVisor (runsc)", "Kata Containers", "RuntimeClass", "Container escape CVEs"],

  what: `When runc starts a container it applies several **independent** kernel security mechanisms on top of namespaces and cgroups. Together they form Docker's **default security profile**:

| Layer | Question it answers | Docker default |
|---|---|---|
| **Capabilities** | Which root privileges may the process use? | 14 of the 41 Linux capabilities |
| **seccomp** | Which system calls may it make at all? | An allow-list that blocks around 40+ dangerous syscalls |
| **LSM** (AppArmor or SELinux) | Which files, mounts and paths may it touch? | \`docker-default\` AppArmor profile, or the \`container_t\` SELinux type |
| **no-new-privileges** | Can it gain privileges through setuid binaries? | Off unless you enable it |
| **Runtime** | Does it share the host kernel directly? | Yes (runc); gVisor or Kata add a sandbox |

Module 1 introduced capabilities and seccomp in one paragraph, and the production-images lesson applied \`--cap-drop=ALL\` and \`no-new-privileges\`. This lesson explains how each mechanism actually decides, so you can tighten profiles confidently and relax them only as much as an application really needs.`,

  why: `The most common way teams "fix" a permission error in a container is \`--privileged\` or \`seccomp=unconfined\`, which switches **every** layer off at once. The second most common is copying flags from a blog post without knowing what they do.

Understanding the layers pays off in three situations:

- **Debugging**: \`Operation not permitted\` can come from a missing capability, a seccomp denial, an AppArmor rule or an SELinux label. Each has a different fix and a different log.
- **Least privilege**: a service that needs one capability (\`CHOWN\`, \`NET_ADMIN\`) or one device should get exactly that, not \`--privileged\`.
- **Untrusted workloads**: running customer code, CI jobs or plugins on a shared kernel is risky. Kernel and runc vulnerabilities (CVE-2019-5736, CVE-2024-21626 "Leaky Vessels") show that the shared kernel is the real boundary, and that sandboxed runtimes, user namespaces and patching are what contain a breakout.`,

  how: `**Capabilities.** The kernel tracks five capability sets per thread. The **bounding** set caps what can ever be gained; **permitted** and **effective** are what the thread holds and uses; **inheritable** and **ambient** control what survives \`execve\`. runc puts the container's configured capabilities into the bounding, permitted and effective sets of a root process. When the process runs as a **non-root UID**, \`execve\` clears permitted and effective unless the binary carries file capabilities, so \`--cap-add\` alone does nothing for a non-root app.

**seccomp-bpf.** runc compiles the JSON profile into a BPF program and installs it with \`seccomp()\` before executing the entrypoint. On every syscall the kernel runs the filter, which returns an action: \`ALLOW\`, \`ERRNO\` (fail with EPERM), \`KILL_PROCESS\`, \`TRAP\`, \`LOG\`, \`TRACE\` or \`USER_NOTIF\`. Docker's default profile allows a list of ~300+ syscalls and returns EPERM for everything else; some entries (\`mount\`, \`unshare\`, \`bpf\`) are allowed only if the container also holds the matching capability.

**LSMs.** AppArmor (Ubuntu, Debian, SUSE) confines a process by path rules: \`docker-default\` denies writes to \`/proc/sys\`, most of \`/sys\`, and \`mount\`. SELinux (RHEL, Fedora) labels every process and file: containers run as \`container_t\` with unique MCS categories (\`s0:c123,c456\`), so one container cannot read another's files even if both run as root.

**Sandboxed runtimes.** Docker can call any OCI runtime. **gVisor** (\`runsc\`) intercepts syscalls with a user-space kernel (the Sentry), so the container talks to a small, memory-safe Go kernel instead of the host kernel. **Kata Containers** boots each container or Pod in a lightweight VM with its own guest kernel.`,

  subtopics: [
    {
      title: "Docker's default capabilities and what they allow",
      body: `A default container (root user) holds these 14 capabilities:

| Capability | Allows | Usually needed? |
|---|---|---|
| \`CHOWN\`, \`DAC_OVERRIDE\`, \`FOWNER\`, \`FSETID\` | Change ownership; bypass file permission checks | Only for entrypoints that fix volume ownership |
| \`SETUID\`, \`SETGID\`, \`SETPCAP\` | Switch users (e.g. \`gosu\`, \`su-exec\`, nginx dropping to \`www-data\`) | Only for images that start as root and drop privileges |
| \`KILL\` | Signal processes of other users | Rarely |
| \`NET_BIND_SERVICE\` | Bind ports below 1024 | Rarely: Docker sets \`net.ipv4.ip_unprivileged_port_start=0\` in container network namespaces since 20.10 |
| \`NET_RAW\` | Raw and packet sockets (\`ping\`, ARP/DNS spoofing on the bridge) | Rarely; drop it |
| \`MKNOD\` | Create device nodes (the device cgroup still restricts use) | No |
| \`SYS_CHROOT\` | \`chroot()\` | No |
| \`AUDIT_WRITE\` | Write to the kernel audit log (\`sshd\`, \`login\`) | No |
| \`SETFCAP\` | Set file capabilities | Only during image builds |

Not granted, and dangerous to add: \`SYS_ADMIN\` (mounts, namespaces: "the new root"), \`SYS_PTRACE\` (read other processes' memory), \`SYS_MODULE\` (load kernel modules), \`NET_ADMIN\` (reconfigure networking), \`DAC_READ_SEARCH\` (\`open_by_handle_at\`, used by the 2014 "shocker" escape), \`BPF\`/\`PERFMON\`.

Start from \`--cap-drop=ALL\` and add back only what fails, one capability at a time.`,
    },
    {
      title: "Root vs non-root, file capabilities and no-new-privileges",
      body: `Capabilities behave differently by user:

- **Root in the container**: effective set = the configured set (defaults, plus \`--cap-add\`, minus \`--cap-drop\`).
- **Non-root** (\`USER 10001\`): effective set is **empty** after \`execve\`, even with \`--cap-add\`, unless the executable has **file capabilities** (\`setcap cap_net_bind_service=+ep /app/server\`). The bounding set still limits what file capabilities can grant.
- **no-new-privileges** (\`--security-opt no-new-privileges\`) sets the kernel's \`PR_SET_NO_NEW_PRIVS\` flag: setuid/setgid bits **and file capabilities** are ignored on \`execve\`. It neutralises setuid-root binaries such as \`su\`, \`passwd\` or \`mount\` in the image, but it also means a \`setcap\`'d binary no longer gains its capability. Choose one approach deliberately.

\`\`\`bash
docker run --rm alpine grep CapEff /proc/self/status               # 00000000a80425fb (14 caps)
docker run --rm --user 1000 alpine grep CapEff /proc/self/status   # 0000000000000000
docker run --rm --cap-drop=ALL alpine grep CapEff /proc/self/status # 0000000000000000
\`\`\`

\`capsh --decode=00000000a80425fb\` (from libcap) turns a mask into names.`,
    },
    {
      title: "Seccomp profiles",
      body: `A Docker seccomp profile is JSON:

\`\`\`json
{
  "defaultAction": "SCMP_ACT_ERRNO",
  "defaultErrnoRet": 1,
  "architectures": ["SCMP_ARCH_X86_64", "SCMP_ARCH_AARCH64"],
  "syscalls": [
    { "names": ["read", "write", "openat", "close", "epoll_wait", "futex"], "action": "SCMP_ACT_ALLOW" },
    { "names": ["mount", "umount2"], "action": "SCMP_ACT_ALLOW", "includes": { "caps": ["CAP_SYS_ADMIN"] } },
    { "names": ["ptrace"], "action": "SCMP_ACT_ERRNO" }
  ]
}
\`\`\`

- \`defaultAction\` applies to every syscall not matched by a rule; allow-list profiles use \`SCMP_ACT_ERRNO\` (EPERM, errno 1).
- \`includes\`/\`excludes\` with \`caps\`, \`arches\` or \`minKernel\` make a rule conditional. This is how the default profile lets \`--cap-add SYS_ADMIN\` also unlock \`mount\`.
- Rules can also filter on syscall **arguments** (\`args\`), e.g. allow \`personality\` only with specific values, or \`clone\` without namespace flags.

Apply with \`--security-opt seccomp=./profile.json\`; never use \`seccomp=unconfined\` in production. Notable syscalls the default profile denies: \`kexec_load\`, \`reboot\`, \`init_module\`/\`finit_module\`/\`delete_module\`, \`open_by_handle_at\`, \`add_key\`/\`keyctl\`/\`request_key\`, \`swapon\`, \`clock_settime\`, and \`mount\`, \`unshare\`, \`bpf\` and \`perf_event_open\` unless the matching capability is present.

> [!NOTE]
> Kubernetes does **not** apply the runtime's default seccomp profile unless you ask: set \`securityContext.seccompProfile.type: RuntimeDefault\` (required by the \`restricted\` Pod Security Standard) or enable the kubelet's \`--seccomp-default\` flag.`,
    },
    {
      title: "AppArmor and SELinux",
      body: `**AppArmor** (path-based). dockerd generates and loads \`docker-default\` and applies it unless told otherwise. Custom profiles are loaded with \`apparmor_parser -r -W profile\` and applied with \`--security-opt apparmor=my-profile\`. Denials appear in the kernel log as \`apparmor="DENIED" operation="open" profile="docker-default" name="/proc/sys/kernel/..."\`.

**SELinux** (label-based). With SELinux enabled in dockerd (\`"selinux-enabled": true\`; Podman enables it by default on Fedora/RHEL), each container runs as \`system_u:system_r:container_t:s0:cX,cY\`. Files must carry a matching label to be accessible, which is why bind mounts fail with \`Permission denied\` even for root:

| Mount option | Effect |
|---|---|
| \`-v /srv/data:/data:z\` | Relabel with a **shared** label: all containers may use it |
| \`-v /srv/data:/data:Z\` | Relabel with this container's **private** MCS label |

Never relabel system directories such as \`/home\` or \`/usr\` with \`:z\`/\`:Z\`: you would change their labels for the host too. Kubernetes exposes both: \`securityContext.appArmorProfile\` (GA in 1.30) and \`securityContext.seLinuxOptions\`.`,
    },
    {
      title: "Resource limits are security controls",
      body: `Containers share the kernel's finite resources, so a missing limit is a denial-of-service vector:

- \`--pids-limit 256\`: stops fork bombs (\`:(){ :|:& };:\`) from exhausting the host's PID space.
- \`--memory\` / \`--memory-swap\`: an unbounded container can push the host into global OOM, where the kernel may kill *other* containers or system daemons.
- \`--ulimit nofile=4096:4096\`, \`--ulimit nproc=...\`: bound file descriptors and processes per user.
- \`--read-only\` with \`--tmpfs /tmp:size=64m,noexec\`: no persistent tampering with binaries, and a bounded scratch area.
- \`--device /dev/fuse\` (plus only the capability it needs) instead of \`--privileged\` when an app needs one device. \`--privileged\` exposes **every** host device.`,
    },
    {
      title: "Sandboxed runtimes: gVisor and Kata Containers",
      body: `| | runc (default) | gVisor (\`runsc\`) | Kata Containers |
|---|---|---|---|
| Isolation | Namespaces + cgroups on the host kernel | User-space kernel (Sentry) intercepts syscalls; only a small set reaches the host | Lightweight VM with its own guest kernel per Pod/container |
| Kernel attack surface | Full host kernel (filtered by seccomp) | Small, memory-safe Go kernel | Hypervisor + guest kernel |
| Overhead | Lowest | Higher syscall and I/O cost; good for CPU-bound work | VM boot time (~100s of ms) and memory per sandbox |
| Compatibility | Full | Most applications; some syscalls and \`/proc\` details differ | Near full Linux compatibility |
| Typical use | Trusted workloads | Untrusted code, multi-tenant SaaS, CI | Strong tenant isolation, regulated workloads |

Register a runtime in \`daemon.json\` (\`"runtimes": {"runsc": {"path": "/usr/local/bin/runsc"}}\`) and select it per container with \`--runtime=runsc\`. In Kubernetes, a **RuntimeClass** maps a name (\`gvisor\`, \`kata\`) to a configured CRI handler and Pods opt in with \`runtimeClassName\`.`,
    },
  ],

  syntax: {
    body: "All runtime security flags on one command. Each flag is independent; combine them to build least privilege layer by layer.",
    code: {
      language: "bash",
      code: `# non-root (effective caps empty), minimal bounding set, no privilege escalation,
# custom seccomp + AppArmor profiles, read-only root, DoS limits, gVisor sandbox,
# and an SELinux private relabel for the data volume (RHEL/Fedora hosts)
docker run -d --name worker \\
  --user 10001:10001 \\
  --cap-drop=ALL --cap-add=CHOWN \\
  --security-opt no-new-privileges \\
  --security-opt seccomp=./seccomp-worker.json \\
  --security-opt apparmor=worker-profile \\
  --read-only --tmpfs /tmp:rw,size=64m,noexec \\
  --pids-limit=256 --memory=512m --memory-swap=512m --cpus=1 \\
  --ulimit nofile=4096:4096 \\
  --runtime=runsc \\
  -v /srv/uploads:/data:Z \\
  ghcr.io/acme/thumbnailer:3.2.0

docker inspect worker --format '{{.HostConfig.CapAdd}} {{.HostConfig.SecurityOpt}} {{.HostConfig.Runtime}}'`,
    },
  },

  examples: [
    {
      id: "cap-denials",
      title: "Seeing capabilities at work",
      level: "basic",
      language: "bash",
      code: `$ docker run --rm alpine ip link add dummy0 type dummy
ip: RTNETLINK answers: Operation not permitted        # NET_ADMIN is not in the default set

$ docker run --rm --cap-add NET_ADMIN alpine ip link add dummy0 type dummy && echo ok
ok

$ docker run --rm --cap-drop NET_RAW alpine ping -c1 1.1.1.1
ping: permission denied (are you root?)                # raw sockets need NET_RAW

$ docker run --rm --user 1000 --cap-add NET_ADMIN alpine ip link add dummy0 type dummy
ip: RTNETLINK answers: Operation not permitted        # non-root: added cap is not effective`,
      explanation: "The same root user can or cannot do something depending only on its capability set. The last command shows the non-root rule: `--cap-add` widens the bounding set, but a non-root process gets no effective capabilities after `execve` unless the binary has file capabilities.",
    },
    {
      id: "decode-capeff",
      title: "Decoding a CapEff mask",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Capability numbers from <linux/capability.h>, index = bit position
const CAPS = ["CHOWN", "DAC_OVERRIDE", "DAC_READ_SEARCH", "FOWNER", "FSETID", "KILL",
  "SETGID", "SETUID", "SETPCAP", "LINUX_IMMUTABLE", "NET_BIND_SERVICE", "NET_BROADCAST",
  "NET_ADMIN", "NET_RAW", "IPC_LOCK", "IPC_OWNER", "SYS_MODULE", "SYS_RAWIO", "SYS_CHROOT",
  "SYS_PTRACE", "SYS_PACCT", "SYS_ADMIN", "SYS_BOOT", "SYS_NICE", "SYS_RESOURCE", "SYS_TIME",
  "SYS_TTY_CONFIG", "MKNOD", "LEASE", "AUDIT_WRITE", "AUDIT_CONTROL", "SETFCAP",
  "MAC_OVERRIDE", "MAC_ADMIN", "SYSLOG", "WAKE_ALARM", "BLOCK_SUSPEND", "AUDIT_READ",
  "PERFMON", "BPF", "CHECKPOINT_RESTORE"];

function decode(hex) {
  const mask = BigInt("0x" + hex);
  return CAPS.filter((_, bit) => ((mask >> BigInt(bit)) & 1n) === 1n);
}

const docker = decode("00000000a80425fb");
console.log(docker.length + " default caps: " + docker.join(","));
console.log("cap-drop ALL + cap-add NET_BIND_SERVICE: " + decode("0000000000000400").join(","));
console.log("non-root user: " + (decode("0000000000000000").join(",") || "(none)"));
console.log("--privileged: " + decode("000001ffffffffff").length + " caps");`,
      expectedOutput: `14 default caps: CHOWN,DAC_OVERRIDE,FOWNER,FSETID,KILL,SETGID,SETUID,SETPCAP,NET_BIND_SERVICE,NET_RAW,SYS_CHROOT,MKNOD,AUDIT_WRITE,SETFCAP
cap-drop ALL + cap-add NET_BIND_SERVICE: NET_BIND_SERVICE
non-root user: (none)
--privileged: 41 caps`,
      explanation: "`/proc/<pid>/status` shows each capability set as a 64-bit hex mask where bit N is capability N. `00000000a80425fb` is the well-known Docker default; seeing it in an audit tells you nobody tightened the container. `--privileged` grants every capability the kernel knows (41 on current kernels), in addition to disabling seccomp and the LSM profile.",
    },
    {
      id: "custom-seccomp",
      title: "Intermediate: tightening the default seccomp profile",
      level: "intermediate",
      language: "bash",
      code: `# Start from Docker's default profile (moby/profiles/seccomp/default.json)
$ curl -sLo seccomp.json https://raw.githubusercontent.com/moby/profiles/main/seccomp/default.json

# Remove syscalls this Go service never uses (found by tracing it in staging),
# e.g. drop "ptrace", "process_vm_readv", "process_vm_writev", "personality"
$ jq '.syscalls |= map(.names -= ["ptrace","process_vm_readv","process_vm_writev","personality"])' \\
    seccomp.json > seccomp-api.json

$ docker run -d --name api --security-opt seccomp=./seccomp-api.json ghcr.io/acme/api:2.4.1

# A denied syscall returns EPERM; with "SCMP_ACT_LOG" during a trial run,
# denials appear in the audit log instead of failing:
$ sudo journalctl -k | grep 'type=1326'
audit: type=1326 ... comm="api" exe="/app/api" sig=0 arch=c000003e syscall=101 ... action=0x7ffc0000`,
      explanation: "Tightening beats writing a profile from scratch: start from the maintained default and remove what your service provably does not use. Trace in staging first (for example with Inspektor Gadget's seccomp advisor or by running with `SCMP_ACT_LOG`), because a missing syscall only fails on the code path that needs it. Audit type 1326 is a seccomp event; syscall 101 on x86_64 is `ptrace`.",
    },
    {
      id: "gvisor",
      title: "Advanced: running untrusted code under gVisor",
      level: "advanced",
      language: "bash",
      code: `# /etc/docker/daemon.json
# { "runtimes": { "runsc": { "path": "/usr/local/bin/runsc" } } }
$ sudo systemctl restart docker

$ docker run --rm alpine uname -r
6.8.0-51-generic                         # the host kernel

$ docker run --rm --runtime=runsc alpine uname -r
4.4.0                                    # gVisor's Sentry reports its own kernel version

$ docker run --rm --runtime=runsc alpine dmesg | head -3
[   0.000000] Starting gVisor...
[   0.412347] Mounting deweydecimalfs...
[   0.538812] Setting up VFS...

$ docker info --format '{{json .Runtimes}}' | jq 'keys'
["io.containerd.runc.v2", "runc", "runsc"]`,
      explanation: "Under gVisor the container's syscalls are served by the Sentry, a user-space kernel written in Go, which itself uses only a small, seccomp-restricted set of host syscalls. A kernel bug reachable from a normal container is usually not reachable from a gVisor sandbox. The cost is extra latency on syscall- and I/O-heavy workloads, so teams typically use it per workload (code runners, untrusted plugins), not cluster-wide.",
    },
    {
      id: "compose-hardened",
      title: "Real-world: a hardened Compose service processing user uploads",
      level: "real-world",
      language: "yaml",
      filename: "compose.yaml",
      code: `services:
  thumbnailer:
    image: ghcr.io/acme/thumbnailer:3.2.0@sha256:9f2c...
    user: "10001:10001"
    read_only: true
    tmpfs:
      - /tmp:rw,size=64m,noexec,nosuid
    cap_drop: [ALL]
    security_opt:
      - no-new-privileges:true
      - seccomp=./security/seccomp-thumbnailer.json
      - apparmor=thumbnailer
    pids_limit: 128
    ulimits:
      nofile: { soft: 4096, hard: 4096 }
    runtime: runsc                 # image decoders are a classic exploit target
    networks: [internal]           # no route to the internet
    volumes:
      - uploads:/data:ro
      - thumbs:/out
    deploy:
      resources:
        limits: { cpus: "1.0", memory: 512M }
networks:
  internal: { internal: true }
volumes:
  uploads: {}
  thumbs: {}`,
      explanation: "Image and video decoders parse attacker-controlled bytes, so this service gets every layer: non-root with no capabilities, no setuid escalation, a trimmed syscall list, an AppArmor profile, a read-only root with a small non-executable scratch area, PID/memory/CPU caps, a gVisor sandbox, read-only input and no internet egress. If one layer is bypassed, the next still holds.",
    },
  ],

  visualization: {
    id: "docker-layers",
    caption: "The read-only image layers are only one part of the picture. While exploring them, remember that `--read-only` also freezes the container's writable layer, so the only writable paths are explicit volumes and tmpfs mounts, which is where you apply `noexec` and size limits.",
  },

  internals: `### Order of operations in runc

When runc creates a container it applies the security layers in a specific order (simplified):

1. Create namespaces and join the cgroup; set up mounts, \`/dev\` (only allowed devices) and \`pivot_root\` into the rootfs.
2. Mask and make read-only sensitive paths (\`/proc/kcore\`, \`/proc/sys\`, \`/sys/firmware\` ...).
3. Apply the **LSM** label or profile for the upcoming \`execve\` (AppArmor \`aa_change_onexec\`, SELinux \`setexeccon\`).
4. Set \`PR_SET_NO_NEW_PRIVS\` if requested; switch to the target UID/GID and supplementary groups.
5. Drop capabilities to the configured bounding, permitted, effective, inheritable and ambient sets.
6. Install the **seccomp** filter (as late as possible, so runc's own setup syscalls are not blocked).
7. \`execve\` the entrypoint. The kernel recomputes capabilities for the new program, honouring file capabilities unless no-new-privileges is set.

### Escapes that shaped today's defaults

- **CVE-2019-5736 (runc)**: a malicious container could overwrite the host's \`runc\` binary through \`/proc/self/exe\` while \`docker exec\` ran, gaining host root. Fixed by having runc execute from a sealed, cloned copy of itself. User namespaces (rootless/userns-remap) blocked it because container root did not own the host binary.
- **CVE-2024-21626 "Leaky Vessels" (runc 1.1.11 and earlier)**: runc leaked a file descriptor for the host's \`/sys/fs/cgroup\` into the container. An image with \`WORKDIR /proc/self/fd/7\` (or an \`exec\` with that working directory) started with its working directory *on the host filesystem*. Fixed in runc 1.1.12 (shipped with Docker 25.0.2), together with related BuildKit fixes. Defences that would have reduced the damage: not running untrusted images, non-root users and user namespaces, and an LSM profile.

The lesson: seccomp and capabilities shrink the kernel attack surface, but runtime and kernel bugs still happen. **Patch runc, containerd and the kernel promptly**, and use user namespaces or sandboxed runtimes where workloads are untrusted.

> [!INFO]
> \`--privileged\` turns off almost all of the above at once: all capabilities, no seccomp, no AppArmor/SELinux confinement, all host devices, and writable \`/sys\` and \`/proc/sys\`. It is effectively "root on the host with extra steps".`,

  mistakes: [
    {
      title: "Using --privileged to fix one permission error",
      explanation: "A tool needs one device or one capability, and `--privileged` grants all 41 capabilities, every host device and disables seccomp and the LSM. Identify the exact missing permission (capability, device, syscall, LSM rule) and grant only that.",
      wrong: { language: "bash", code: `docker run --privileged -v /srv/fs:/mnt fuse-app` },
      right: { language: "bash", code: `docker run --device /dev/fuse --cap-add SYS_ADMIN \\\n  --security-opt apparmor=fuse-app -v /srv/fs:/mnt fuse-app` },
    },
    {
      title: "Disabling seccomp when a syscall is blocked",
      explanation: "`--security-opt seccomp=unconfined` removes protection against every dangerous syscall to unblock one. Copy the default profile, allow the single syscall (ideally with argument filters), and apply the custom profile.",
      wrong: { language: "bash", code: `docker run --security-opt seccomp=unconfined perf-tool` },
      right: { language: "bash", code: `jq '.syscalls += [{"names":["perf_event_open"],"action":"SCMP_ACT_ALLOW"}]' default.json > perf.json\ndocker run --cap-add PERFMON --security-opt seccomp=./perf.json perf-tool` },
    },
    {
      title: "Expecting --cap-add to work for a non-root user",
      explanation: "With `USER 10001`, added capabilities sit in the bounding set but are not effective after `execve`. Either give the binary a file capability at build time (`setcap cap_net_admin=+ep /app/bin`, and do not combine with no-new-privileges), or reconsider whether the app really needs the capability.",
    },
    {
      title: "Relabelling host system directories with :Z",
      explanation: "On SELinux hosts `:z`/`:Z` changes the label of the host directory itself. Applied to `/home`, `/var` or `/etc` it can break the host's own services. Only relabel directories dedicated to the container.",
      wrong: { language: "bash", code: `docker run -v /home:/home:Z dev-image` },
      right: { language: "bash", code: `mkdir -p /srv/devdata && docker run -v /srv/devdata:/data:Z dev-image` },
    },
  ],

  bestPractices: [
    "Start every service from `--cap-drop=ALL` and add back single capabilities only when a specific operation fails.",
    "Run as a non-root UID and enable `no-new-privileges` unless you deliberately rely on file capabilities.",
    "Keep the runtime default seccomp profile (and set `RuntimeDefault` explicitly in Kubernetes); tighten it per service rather than disabling it.",
    "Leave AppArmor/SELinux enabled; fix denials with targeted profile rules or correct volume labels, never by turning the LSM off.",
    "Set PID, memory, CPU and file-descriptor limits on every container: they are denial-of-service controls, not just capacity settings.",
    "Run untrusted or multi-tenant code in a sandboxed runtime (gVisor, Kata) and patch runc, containerd and the kernel quickly after advisories.",
  ],

  interview: [
    {
      question: "What does `--privileged` actually change?",
      answer: "It grants all capabilities, disables the seccomp filter, runs without the AppArmor/SELinux confinement profile, exposes all host devices through `/dev` and lifts the device cgroup restrictions, and mounts `/sys` and `/proc/sys` read-write. Together that makes escaping to the host trivial (mount the host disk, load a kernel module), so it should be reserved for special infrastructure such as nested container runtimes, and even then isolated on dedicated nodes.",
      level: "intermediate",
    },
    {
      question: "A process in a container gets `Operation not permitted`. How do you find out which layer denied it?",
      answer: "Check, in order: capabilities (`grep Cap /proc/1/status` in the container, decode with `capsh`; does the operation need a capability that is missing, or is the user non-root?); seccomp (`dmesg`/audit log for type=1326 events, or retry with a logging profile); the LSM (`apparmor=\"DENIED\"` messages in the kernel log on Ubuntu, AVC denials via `ausearch -m avc` on SELinux hosts); then ordinary file permissions and read-only mounts. Each layer logs differently, which is how you tell them apart.",
      level: "advanced",
    },
    {
      question: "Why are capabilities often ineffective for non-root container users, and how do you grant one anyway?",
      answer: "On `execve` the kernel recomputes a non-root process's permitted and effective sets from the file's capabilities and the ambient set; Docker does not set ambient capabilities, so they come out empty. To grant one, add a file capability to the binary in the image (`setcap cap_net_bind_service=+ep`), keep it in the container's bounding set, and do not enable no-new-privileges (which ignores file caps). For low ports specifically it is unnecessary, because Docker sets `ip_unprivileged_port_start=0` in container network namespaces.",
      level: "expert",
    },
    {
      question: "When would you choose gVisor or Kata Containers over runc?",
      answer: "When the workload is untrusted or tenants must be strongly separated: code execution services, CI for external contributors, plugin systems, multi-tenant SaaS. gVisor reduces the host-kernel attack surface with a user-space kernel and suits CPU-bound workloads but adds syscall/I/O overhead and has some compatibility gaps. Kata gives each Pod a VM with its own kernel, with near-full compatibility but more memory and start-up cost. For trusted first-party services, runc with a tight profile, non-root users and user namespaces is usually enough.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "effective-caps",
      title: "Predict a container's effective capabilities",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`effectiveCaps({ user, capAdd, capDrop })\` that returns the **alphabetically sorted** effective capability names of the container's main process, following Docker's rules:

1. Start from Docker's 14 defaults: \`AUDIT_WRITE, CHOWN, DAC_OVERRIDE, FOWNER, FSETID, KILL, MKNOD, NET_BIND_SERVICE, NET_RAW, SETFCAP, SETGID, SETPCAP, SETUID, SYS_CHROOT\`.
2. If \`capDrop\` contains \`"ALL"\`, start from an empty set instead; otherwise remove each dropped capability.
3. Add each capability in \`capAdd\`.
4. Names may be in any case and may carry a \`CAP_\` prefix; return them upper-case without the prefix.
5. If \`user\` is set and is not root (\`""\`, \`"0"\`, \`"root"\`, or starting with \`"0:"\` / \`"root:"\`), the effective set is empty (assume no file capabilities).

\`capAdd\`, \`capDrop\` and \`user\` may be missing.`,
      requirements: ["Normalise names", "Handle ALL in capDrop", "Apply the non-root rule", "Return a sorted array"],
      input: `effectiveCaps({ capDrop: ["ALL"], capAdd: ["cap_net_bind_service"] })`,
      expectedOutput: `["NET_BIND_SERVICE"]`,
      starter: `const DEFAULT_CAPS = ["AUDIT_WRITE", "CHOWN", "DAC_OVERRIDE", "FOWNER", "FSETID", "KILL", "MKNOD",
  "NET_BIND_SERVICE", "NET_RAW", "SETFCAP", "SETGID", "SETPCAP", "SETUID", "SYS_CHROOT"];

function effectiveCaps({ user, capAdd, capDrop } = {}) {
  return [...DEFAULT_CAPS].concat(capAdd || []);
}
`,
      hints: [
        "Write a small `norm(name)` helper: `name.toUpperCase().replace(/^CAP_/, \"\")`.",
        "Use a `Set`: initialise it from the defaults (or empty when ALL is dropped), delete drops, add adds.",
        "Check the user first: for a non-root user you can return `[]` immediately.",
      ],
      tests: [
        { description: "defaults for root", call: `effectiveCaps({})`, expected: ["AUDIT_WRITE", "CHOWN", "DAC_OVERRIDE", "FOWNER", "FSETID", "KILL", "MKNOD", "NET_BIND_SERVICE", "NET_RAW", "SETFCAP", "SETGID", "SETPCAP", "SETUID", "SYS_CHROOT"] },
        { description: "drop ALL, add one", call: `effectiveCaps({ capDrop: ["ALL"], capAdd: ["cap_net_bind_service"] })`, expected: ["NET_BIND_SERVICE"] },
        { description: "drop two defaults", call: `effectiveCaps({ user: "root", capDrop: ["NET_RAW", "CAP_MKNOD"] })`, expected: ["AUDIT_WRITE", "CHOWN", "DAC_OVERRIDE", "FOWNER", "FSETID", "KILL", "NET_BIND_SERVICE", "SETFCAP", "SETGID", "SETPCAP", "SETUID", "SYS_CHROOT"] },
        { description: "non-root user gets nothing", call: `effectiveCaps({ user: "10001:10001", capAdd: ["NET_ADMIN"] })`, expected: [] },
        { description: "root via 0:0 with an added cap", call: `effectiveCaps({ user: "0:0", capDrop: ["all"], capAdd: ["sys_ptrace", "CHOWN"] })`, expected: ["CHOWN", "SYS_PTRACE"], hidden: true },
        { description: "duplicate adds", call: `effectiveCaps({ capDrop: ["ALL"], capAdd: ["KILL", "cap_kill"] })`, expected: ["KILL"], hidden: true },
      ],
      solution: `const DEFAULT_CAPS = ["AUDIT_WRITE", "CHOWN", "DAC_OVERRIDE", "FOWNER", "FSETID", "KILL", "MKNOD",
  "NET_BIND_SERVICE", "NET_RAW", "SETFCAP", "SETGID", "SETPCAP", "SETUID", "SYS_CHROOT"];

function effectiveCaps({ user, capAdd, capDrop } = {}) {
  const norm = (name) => name.toUpperCase().replace(/^CAP_/, "");
  const u = user || "";
  const isRoot = u === "" || u === "0" || u === "root" || u.startsWith("0:") || u.startsWith("root:");
  if (!isRoot) return [];

  const drops = (capDrop || []).map(norm);
  const caps = new Set(drops.includes("ALL") ? [] : DEFAULT_CAPS);
  for (const d of drops) caps.delete(d);
  for (const a of capAdd || []) caps.add(norm(a));
  return [...caps].sort();
}`,
      explanation: "This mirrors how Docker builds the capability list it hands to runc, plus the kernel rule that non-root processes lose permitted/effective capabilities on `execve` without file capabilities. In practice `--cap-drop=ALL` followed by explicit `--cap-add` is the only form worth writing: the result is obvious from reading the command.",
    },
    {
      kind: "code",
      id: "seccomp-eval",
      title: "Evaluate a seccomp profile",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`seccompAction(profile, syscall, caps = [])\` that returns the action a Docker-style seccomp profile applies to a syscall.

- \`profile.syscalls\` is an array of rules \`{ names, action, includes?, excludes? }\`.
- A rule **applies** when \`names\` contains the syscall **and** every capability in \`includes.caps\` (if present) is in \`caps\` **and** no capability in \`excludes.caps\` (if present) is in \`caps\`. Capabilities are written like \`"CAP_SYS_ADMIN"\`.
- No applicable rule: return \`profile.defaultAction\`.
- Several applicable rules: return the **most restrictive** action using the kernel's precedence: \`SCMP_ACT_KILL_PROCESS\` > \`SCMP_ACT_KILL_THREAD\` = \`SCMP_ACT_KILL\` > \`SCMP_ACT_TRAP\` > \`SCMP_ACT_ERRNO\` > \`SCMP_ACT_NOTIFY\` > \`SCMP_ACT_TRACE\` > \`SCMP_ACT_LOG\` > \`SCMP_ACT_ALLOW\`.`,
      requirements: ["Match syscall names", "Respect includes and excludes conditions", "Fall back to defaultAction", "Resolve overlaps by precedence"],
      input: `seccompAction(profile, "mount", ["CAP_SYS_ADMIN"])`,
      expectedOutput: `"SCMP_ACT_ALLOW"`,
      starter: `function seccompAction(profile, syscall, caps = []) {
  const rule = profile.syscalls.find((r) => r.names.includes(syscall));
  return rule ? rule.action : profile.defaultAction;
}
`,
      hints: [
        "Filter the rules down to the applicable ones first, then pick the winner.",
        "For `includes.caps` use `every(c => caps.includes(c))`; for `excludes.caps` use `some(...)` and negate.",
        "Store the precedence as an array ordered from most to least restrictive and pick the action with the smallest index (treat `SCMP_ACT_KILL` like `SCMP_ACT_KILL_THREAD`).",
      ],
      tests: [
        {
          description: "allowed syscall",
          call: `seccompAction({ defaultAction: "SCMP_ACT_ERRNO", syscalls: [{ names: ["read", "write"], action: "SCMP_ACT_ALLOW" }] }, "read")`,
          expected: "SCMP_ACT_ALLOW",
        },
        {
          description: "unlisted syscall uses the default",
          call: `seccompAction({ defaultAction: "SCMP_ACT_ERRNO", syscalls: [{ names: ["read"], action: "SCMP_ACT_ALLOW" }] }, "reboot")`,
          expected: "SCMP_ACT_ERRNO",
        },
        {
          description: "conditional rule without the capability",
          call: `seccompAction({ defaultAction: "SCMP_ACT_ERRNO", syscalls: [{ names: ["mount"], action: "SCMP_ACT_ALLOW", includes: { caps: ["CAP_SYS_ADMIN"] } }] }, "mount", ["CAP_CHOWN"])`,
          expected: "SCMP_ACT_ERRNO",
        },
        {
          description: "conditional rule with the capability",
          call: `seccompAction({ defaultAction: "SCMP_ACT_ERRNO", syscalls: [{ names: ["mount"], action: "SCMP_ACT_ALLOW", includes: { caps: ["CAP_SYS_ADMIN"] } }] }, "mount", ["CAP_SYS_ADMIN"])`,
          expected: "SCMP_ACT_ALLOW",
        },
        {
          description: "most restrictive wins",
          call: `seccompAction({ defaultAction: "SCMP_ACT_ALLOW", syscalls: [{ names: ["ptrace"], action: "SCMP_ACT_LOG" }, { names: ["ptrace", "kexec_load"], action: "SCMP_ACT_KILL_PROCESS" }, { names: ["ptrace"], action: "SCMP_ACT_ERRNO" }] }, "ptrace")`,
          expected: "SCMP_ACT_KILL_PROCESS",
          hidden: true,
        },
        {
          description: "excludes removes a rule",
          call: `seccompAction({ defaultAction: "SCMP_ACT_ALLOW", syscalls: [{ names: ["unshare"], action: "SCMP_ACT_ERRNO", excludes: { caps: ["CAP_SYS_ADMIN"] } }] }, "unshare", ["CAP_SYS_ADMIN"])`,
          expected: "SCMP_ACT_ALLOW",
          hidden: true,
        },
        {
          description: "KILL ranks with KILL_THREAD above TRAP",
          call: `seccompAction({ defaultAction: "SCMP_ACT_ALLOW", syscalls: [{ names: ["bpf"], action: "SCMP_ACT_TRAP" }, { names: ["bpf"], action: "SCMP_ACT_KILL" }] }, "bpf")`,
          expected: "SCMP_ACT_KILL",
          hidden: true,
        },
      ],
      solution: `const PRECEDENCE = [
  ["SCMP_ACT_KILL_PROCESS"],
  ["SCMP_ACT_KILL_THREAD", "SCMP_ACT_KILL"],
  ["SCMP_ACT_TRAP"],
  ["SCMP_ACT_ERRNO"],
  ["SCMP_ACT_NOTIFY"],
  ["SCMP_ACT_TRACE"],
  ["SCMP_ACT_LOG"],
  ["SCMP_ACT_ALLOW"],
];
const rank = (action) => PRECEDENCE.findIndex((group) => group.includes(action));

function seccompAction(profile, syscall, caps = []) {
  const applicable = profile.syscalls.filter((rule) => {
    if (!rule.names.includes(syscall)) return false;
    const inc = (rule.includes && rule.includes.caps) || [];
    const exc = (rule.excludes && rule.excludes.caps) || [];
    return inc.every((c) => caps.includes(c)) && !exc.some((c) => caps.includes(c));
  });
  if (applicable.length === 0) return profile.defaultAction;
  return applicable.reduce((best, rule) => (rank(rule.action) < rank(best) ? rule.action : best), applicable[0].action);
}`,
      explanation: "Docker's default profile relies on exactly this conditional matching: `mount`, `unshare`, `bpf` and friends appear in rules guarded by `includes.caps`, so adding the capability also unlocks the syscall, while everything unmatched falls through to `SCMP_ACT_ERRNO`. Resolving overlaps by restrictiveness matches what the kernel does when several seccomp filters are stacked on one process: the most restrictive result wins.",
    },
    {
      kind: "self-check",
      id: "least-privilege-service",
      title: "Find the least privilege for a legacy service",
      difficulty: "expert",
      language: "bash",
      prompt: `A legacy PDF-rendering service currently runs with \`docker run --privileged -p 80:80 pdf-render:4.1\`. You know it:

- starts as root, writes temporary files to \`/tmp\` and \`/var/cache/render\`, then drops to the \`render\` user with \`gosu\`;
- listens on port 80 inside the container;
- receives untrusted PDFs from the internet;
- runs on Ubuntu hosts (AppArmor) in production.

Describe a step-by-step process to replace \`--privileged\` with least privilege, and give the final \`docker run\` command.`,
      requirements: [
        "Remove --privileged first and record what breaks",
        "Choose capabilities, user handling and port strategy explicitly",
        "Keep seccomp and AppArmor enabled (default or custom)",
        "Add resource limits and a read-only root filesystem",
        "Decide whether a sandboxed runtime is justified",
      ],
      hints: [
        "Iterate: drop everything, run the test suite, read the denial (capability, seccomp audit event, AppArmor DENIED line), add back one thing.",
        "`gosu` needs SETUID and SETGID while the entrypoint runs as root. Can you avoid it by setting `--user` directly?",
        "Docker already allows unprivileged users to bind port 80 inside the container's network namespace.",
      ],
      checklist: [
        "The final command has no `--privileged` and no `seccomp=unconfined`/`apparmor=unconfined`",
        "Capabilities start from `--cap-drop=ALL`; any `--cap-add` is justified by a specific failing operation",
        "The process runs as a non-root UID (via `--user`, removing the need for gosu, SETUID and SETGID)",
        "`--read-only` is combined with tmpfs mounts for `/tmp` and `/var/cache/render`",
        "`--pids-limit`, `--memory` and `--cpus` are set, and `no-new-privileges` is enabled",
        "A sandboxed runtime (gVisor) is used or explicitly considered because the service parses untrusted documents",
      ],
      solution: `# 1. Baseline: run without --privileged, default profile, and the test suite
docker run -d --name pdf -p 80:80 pdf-render:4.1 && ./smoke-test.sh
#    -> passes: --privileged was never needed. Now tighten.

# 2. Skip the root-then-gosu dance: run as the render user from the start
docker run --rm --entrypoint id pdf-render:4.1 render     # uid=10001(render) gid=10001(render)

# 3. Drop everything and add back only on evidence
docker run -d --name pdf --user 10001:10001 --cap-drop=ALL -p 80:80 pdf-render:4.1
./smoke-test.sh
#    port 80 still binds: Docker sets ip_unprivileged_port_start=0 in the container netns
#    temp files fail -> fixed by tmpfs mounts below, not by capabilities

# 4. Read-only root + scratch space, limits, no privilege escalation
# 5. Untrusted input -> gVisor (verify the renderer works under runsc in staging)
#    seccomp-pdf.json = the default profile minus ptrace, personality, etc.
docker run -d --name pdf \\
  --user 10001:10001 \\
  --cap-drop=ALL \\
  --security-opt no-new-privileges \\
  --security-opt seccomp=./seccomp-pdf.json \\
  --security-opt apparmor=docker-default \\
  --read-only \\
  --tmpfs /tmp:rw,size=128m,noexec,nosuid \\
  --tmpfs /var/cache/render:rw,size=256m,noexec,nosuid,uid=10001,gid=10001 \\
  --pids-limit=128 --memory=768m --memory-swap=768m --cpus=1.5 \\
  --runtime=runsc \\
  -p 80:80 \\
  pdf-render:4.1

# 6. Verify
docker exec pdf grep CapEff /proc/1/status     # 0000000000000000
docker inspect pdf --format '{{.HostConfig.Privileged}} {{.HostConfig.SecurityOpt}}'
journalctl -k --since -10m | grep -E 'apparmor="DENIED"|type=1326'   # no denials under load`,
      explanation: "The method matters more than the final flags: remove the blanket privilege, observe concrete failures, and fix each with the narrowest tool (a tmpfs mount instead of DAC_OVERRIDE, `--user` instead of SETUID/SETGID for gosu, Docker's unprivileged-port sysctl instead of NET_BIND_SERVICE). Because the service parses hostile files, a gVisor sandbox plus tight limits contains a renderer exploit; if gVisor's overhead or compatibility is unacceptable, document the decision and rely on user namespaces and the custom seccomp profile.",
    },
  ],

  quiz: [
    {
      id: "q-default-caps",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which capabilities does a default Docker container (root user) have? (Select all that apply)",
      options: ["CHOWN", "NET_RAW", "SYS_ADMIN", "NET_ADMIN", "SETUID", "SYS_PTRACE"],
      answers: [0, 1, 4],
      optionNotes: [null, null, "Never in the default set: it allows mounts and namespace manipulation.", "Not default: needed to change interfaces or routes.", null, "Not default: it allows reading other processes' memory."],
      explanation: "The 14 defaults include CHOWN, NET_RAW and SETUID. SYS_ADMIN, NET_ADMIN and SYS_PTRACE must be added explicitly, and rarely should be.",
    },
    {
      id: "q-nonroot-capadd",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "What does this print?",
      code: { language: "bash", code: `docker run --rm --user 1000 --cap-add NET_ADMIN alpine grep CapEff /proc/self/status` },
      options: ["CapEff: 0000000000001000", "CapEff: 00000000a80435fb", "CapEff: 0000000000000000", "An error: --cap-add requires root"],
      answer: 2,
      optionNotes: ["That would be NET_ADMIN alone, but non-root processes lose effective caps on execve.", "That is the default set plus NET_ADMIN, as root would get.", null, "Docker accepts the flag; it just has no effect on the effective set."],
      explanation: "Non-root processes get empty permitted/effective sets after `execve` unless the binary has file capabilities.",
    },
    {
      id: "q-unconfined",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A profiling tool fails because `perf_event_open` is blocked. What is the best fix?",
      options: [
        "`--security-opt seccomp=unconfined`",
        "`--privileged`",
        "A custom profile based on the default that allows `perf_event_open`, plus `--cap-add PERFMON`",
        "Run the tool on the host as root",
      ],
      answer: 2,
      explanation: "Allow exactly the syscall and capability needed and keep the rest of the default protection.",
    },
    {
      id: "q-selinux-z",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "On a Fedora host with SELinux enforcing, `docker run -v /srv/app-data:/data app` fails with `Permission denied` on `/data` even though the process runs as root and the directory is mode 777. What fixes it?",
      options: ["chmod 777 again", "Add `:Z` (or `:z` if shared) to the volume to relabel it for the container", "`--cap-add DAC_OVERRIDE`", "Run with `--user 0`"],
      answer: 1,
      explanation: "SELinux checks labels independently of Unix permissions and capabilities. The directory needs a container-accessible label (`container_file_t`).",
    },
    {
      id: "q-gvisor",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Under gVisor, a container's system calls are handled by a user-space kernel instead of going directly to the host kernel.",
      answer: true,
      explanation: "gVisor's Sentry implements the Linux syscall interface in user space and uses only a small, filtered set of host syscalls.",
    },
    {
      id: "q-pids",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the flag that stops a fork bomb inside a container from exhausting the host: `docker run --______=256 app`",
      accepted: ["pids-limit", "--pids-limit"],
      explanation: "`--pids-limit` sets the cgroup `pids.max`, capping how many processes and threads the container can create.",
    },
  ],

  recap: [
    "Docker's default profile = 14 capabilities + seccomp allow-list + AppArmor/SELinux confinement; `--privileged` turns all of it off.",
    "Capability masks are hex bitmaps; the Docker default is `00000000a80425fb`. Non-root processes have no effective caps without file capabilities.",
    "no-new-privileges ignores setuid bits and file capabilities on exec.",
    "Seccomp profiles: defaultAction plus rules, with conditional `includes`/`excludes`; tighten the default, never use `unconfined`.",
    "AppArmor confines by path, SELinux by label; use `:z`/`:Z` only on directories dedicated to containers.",
    "PID, memory and FD limits are security controls; gVisor and Kata add a sandbox for untrusted code; patch runc and the kernel promptly.",
  ],

  flashcards: [
    { id: "fc-capeff", kind: "definition", front: "What is `00000000a80425fb`?", back: "The CapEff mask of a default Docker root container: its 14 default capabilities." },
    { id: "fc-nnp", kind: "concept", front: "What does `no-new-privileges` block?", back: "Gaining privileges on `execve`: setuid/setgid bits and file capabilities are ignored." },
    { id: "fc-seccomp-default", kind: "concept", front: "What does Docker's default seccomp profile return for unlisted syscalls?", back: "`SCMP_ACT_ERRNO` with errno 1 (EPERM): the call fails with Operation not permitted." },
    { id: "fc-z", kind: "syntax", front: "`:z` vs `:Z` on a volume?", back: "SELinux relabel: `:z` shared label for many containers, `:Z` private label for one container." },
    { id: "fc-privileged", kind: "mistake", front: "Why not use `--privileged` to fix a permission error?", back: "It grants all capabilities and devices and disables seccomp and the LSM. Grant the single capability, device or syscall instead." },
    { id: "fc-runtimes", kind: "interview", front: "gVisor vs Kata Containers?", back: "gVisor: user-space kernel intercepting syscalls (low memory, syscall overhead). Kata: lightweight VM with its own kernel per Pod (strong isolation, more memory/start-up cost)." },
  ],

  references: [
    { label: "Docker Docs: Seccomp security profiles", url: "https://docs.docker.com/engine/security/seccomp/" },
    { label: "Docker Docs: AppArmor security profiles", url: "https://docs.docker.com/engine/security/apparmor/" },
    { label: "Docker Docs: Runtime privilege and Linux capabilities", url: "https://docs.docker.com/engine/containers/run/#runtime-privilege-and-linux-capabilities" },
    { label: "Linux man page: capabilities(7)", url: "https://man7.org/linux/man-pages/man7/capabilities.7.html" },
    { label: "Linux man page: seccomp(2)", url: "https://man7.org/linux/man-pages/man2/seccomp.2.html" },
    { label: "gVisor documentation", url: "https://gvisor.dev/docs/" },
    { label: "Kata Containers documentation", url: "https://katacontainers.io/docs/" },
    { label: "runc advisory: CVE-2024-21626", url: "https://github.com/opencontainers/runc/security/advisories/GHSA-xr7r-f8xq-vfvv" },
  ],
};

export default runtimeSecurityProfiles;
