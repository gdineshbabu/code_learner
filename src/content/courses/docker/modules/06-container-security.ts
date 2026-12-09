import type { Module } from "@/types/content";
import runtimeSecurityProfiles from "../lessons/container-security/runtime-security-profiles";
import daemonAndHostSecurity from "../lessons/container-security/daemon-and-host-security";
import supplyChainSecurity from "../lessons/container-security/supply-chain-security";

const containerSecurity: Module = {
  slug: "container-security",
  title: "Container Security in Depth",
  level: "expert",
  introduction: `Module 03 made images small, non-root and scanned. This module goes deeper on the three layers an attacker targets after that. First the **container boundary**: Linux capabilities, seccomp, AppArmor/SELinux, resource limits and sandboxed runtimes such as gVisor and Kata. Then the **daemon and host**: why the Docker socket is root, rootless mode and user namespaces, safe remote access and CI builds. Finally the **supply chain**: SBOMs, provenance, signing images by digest and verifying who built them before they run.`,
  objectives: [
    "Predict a container's effective privileges and grant the minimum capabilities, syscalls and LSM permissions a workload needs",
    "Choose between runc defaults, hardened profiles and sandboxed runtimes for untrusted workloads",
    "Remove root-equivalent access paths to the Docker daemon with rootless mode, user namespaces, socket proxies and SSH or mTLS contexts",
    "Attach SBOM and provenance attestations to images, sign them by digest and enforce identity-pinned verification",
  ],
  lessons: [runtimeSecurityProfiles, daemonAndHostSecurity, supplyChainSecurity],
  quiz: [
    {
      id: "m6-privileged",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A network diagnostics container fails with `Operation not permitted` when it changes a route. A teammate proposes `--privileged`. What is the least-privilege fix?",
      options: [
        "Run it with `--privileged`",
        "Add only `--cap-add NET_ADMIN` (and run the tool as root inside, or give the binary file capabilities)",
        "Disable seccomp with `--security-opt seccomp=unconfined`",
        "Mount the Docker socket",
      ],
      answer: 1,
      optionNotes: [
        "This grants every capability and device and disables seccomp and AppArmor/SELinux at once.",
        null,
        "The failure is a capability check, not a blocked syscall, and this removes a whole defence layer.",
        "That hands over the host.",
      ],
      explanation: "Changing routes needs CAP_NET_ADMIN. Add that one capability; remember a non-root process only gets it with ambient or file capabilities.",
    },
    {
      id: "m6-socket",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Mounting `/var/run/docker.sock` into a container, even read-only, gives that container effective root on the host.",
      answer: true,
      explanation: "Read-only applies to the socket file; the API behind it can still create a privileged container that mounts `/`.",
    },
    {
      id: "m6-rootless",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What is the key difference between `userns-remap` and rootless mode?",
      options: [
        "There is none; both are names for the same feature",
        "userns-remap remaps container UIDs but the daemon still runs as root; rootless mode runs the daemon itself as an unprivileged user",
        "Rootless mode disables seccomp",
        "userns-remap only works on Windows",
      ],
      answer: 1,
      explanation: "Rootless removes root from the whole stack (dockerd, containerd, runc), so a daemon compromise is limited to that user.",
    },
    {
      id: "m6-gvisor",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "You run user-submitted code in containers. Hardened seccomp and dropped capabilities are already in place. What most reduces the impact of a kernel vulnerability reachable through allowed syscalls?",
      options: [
        "A smaller base image",
        "A sandboxed runtime such as gVisor (runsc) or Kata Containers, so the code does not talk to the host kernel directly",
        "Running as UID 1000",
        "Read-only root filesystem",
      ],
      answer: 1,
      explanation: "All other options still share the host kernel. gVisor implements syscalls in a user-space kernel; Kata runs each container in a lightweight VM with its own kernel.",
    },
    {
      id: "m6-verify",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A deploy pipeline runs `cosign verify --certificate-identity-regexp '.*' --certificate-oidc-issuer-regexp '.*' ghcr.io/acme/api:latest`. Which two problems does it have?",
      options: [
        "It verifies a mutable tag, and it accepts a signature from any identity",
        "cosign cannot verify GHCR images, and regexps are not supported",
        "It should use DOCKER_CONTENT_TRUST instead, and needs --yes",
        "Nothing is wrong",
      ],
      answer: 0,
      explanation: "Verify the digest you will deploy, and pin the exact OIDC issuer and an anchored identity for your release workflow.",
    },
    {
      id: "m6-sbom",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the Buildx flag that attaches an SBOM attestation to a pushed image: `docker buildx build --____=true --push .`",
      accepted: ["sbom", "--sbom"],
      explanation: "`--sbom=true` runs BuildKit's Syft-based generator over the final image and attaches an SPDX SBOM as an in-toto attestation.",
    },
  ],
  assignment: {
    title: "Harden an upload-processing service end to end",
    brief: `You maintain an image-thumbnail service that processes untrusted user uploads, built in CI and deployed with Docker Compose to a single Linux host that the team also uses for builds. Harden every layer covered in this module and document the residual risk.`,
    requirements: [
      "Run the service as non-root with `cap_drop: [ALL]`, only the capabilities it proves it needs, `no-new-privileges`, a read-only root filesystem with tmpfs for scratch, and pids/memory/CPU limits",
      "Apply a custom seccomp profile derived from Docker's default that removes at least five syscalls the service never uses, and keep AppArmor or SELinux enabled",
      "Move the host to rootless Docker (or userns-remap with a justification) and remove all users from the docker group; remote deploys use an SSH context",
      "Build in CI with `--sbom=true --provenance=mode=max`, sign the digest with keyless cosign and deploy by digest",
      "The deploy script verifies the signature and the SBOM attestation with a pinned identity and gates on fixable CRITICAL/HIGH vulnerabilities",
    ],
    acceptanceCriteria: [
      "`docker inspect` shows no added capabilities beyond the documented ones, `ReadonlyRootfs: true` and `SecurityOpt` including `no-new-privileges` and the custom seccomp profile",
      "`grep CapEff /proc/1/status` inside the container matches the documented capability set",
      "`docker info` on the host reports `name=rootless` (or `name=userns`), and `ss -ltnp` shows no Docker API on TCP",
      "Deploying an unsigned image, or one signed from a feature branch, fails before any container starts",
      "A short threat-model note lists which attacks each control stops and what remains (e.g. kernel bugs reachable through allowed syscalls)",
    ],
    stretchGoals: [
      "Run the processing worker under gVisor (`--runtime=runsc`) and measure the latency overhead",
      "Run docker-bench-security before and after and record the change in findings",
      "Publish a signed OpenVEX document for one unreachable CVE and show the scanner honouring it",
    ],
  },
  summary: [
    "The default container profile stacks capabilities, seccomp, AppArmor/SELinux and cgroups; `--privileged` switches all of them off.",
    "Grant single capabilities, syscalls or devices instead of disabling layers; non-root processes need ambient or file capabilities to use added ones.",
    "Sandboxed runtimes (gVisor, Kata) add a kernel boundary for untrusted code.",
    "Docker API access is root: avoid the docker group and socket mounts, prefer rootless mode, and use SSH or mTLS for remote daemons.",
    "SBOMs and provenance describe what is in an image and how it was built; signatures by digest plus identity-pinned verification decide what may run.",
  ],
};

export default containerSecurity;
