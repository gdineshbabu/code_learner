import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 6: Image size and security                                          */
/* -------------------------------------------------------------------------- */

const imageSizeSecurity: Lesson = {
  slug: "image-size-and-security",
  title: "Small and Secure Images: Base Images, Non-Root, Distroless, Scanning and Pinning",
  level: "intermediate",
  minutes: 40,
  summary: "Choose a base image, strip what you do not need, run as non-root, scan for vulnerabilities in CI and pin dependencies by digest so builds are reproducible and safe.",
  objectives: [
    "Compare full, slim, Alpine, distroless and scratch base images and their trade-offs",
    "Run containers as a non-root user with a read-only root filesystem and minimal capabilities",
    "Integrate vulnerability scanning into CI with a severity gate",
    "Pin base images and downloads by digest or checksum for reproducible builds",
  ],
  keyConcepts: ["Base image", "Alpine and musl", "Distroless", "scratch", "Non-root user", "Read-only rootfs", "CVE scanning", "Digest pinning", "Attack surface"],

  what: `A production image should contain **exactly what the application needs to run and nothing else**, run with the **least privilege** possible, and be built from **known, pinned inputs**.

That breaks down into four practices:

1. **Choose a minimal base**: \`-slim\` variants, Alpine, Google's **distroless** images (no shell, no package manager) or \`scratch\` (empty) for static binaries.
2. **Drop privileges**: run as a non-root user, make the root filesystem read-only, drop Linux capabilities.
3. **Scan**: check the image's OS packages and language dependencies against vulnerability databases (CVEs) with tools such as Docker Scout, Trivy or Grype.
4. **Pin**: reference base images by **digest** and verify downloads by checksum, so the same Dockerfile always produces the same image.`,

  why: `Every file in an image is something you ship, store, pull, scan and defend:

- **Attack surface.** A shell, \`curl\` and a package manager inside the image are exactly what an attacker uses after exploiting your app (download tools, open reverse shells). Distroless images remove them.
- **Vulnerability noise.** A \`node:24\` (Debian full) image carries hundreds of OS packages; scanners report dozens of CVEs, most in packages you never use, burying the ones that matter. Minimal images report few, actionable findings.
- **Root in the container is root on the kernel.** A container escape vulnerability is far more dangerous if the process runs as UID 0. Kubernetes Pod Security Standards (\`restricted\`) reject root containers outright.
- **Supply-chain integrity.** \`FROM node:24\` can point to different bytes tomorrow. Pinning by digest makes builds reproducible and makes base-image updates an explicit, reviewable change.`,

  how: `**Base image layers.** Typical sizes (uncompressed, approximate): \`node:24\` ~1.1 GB (Debian + build tools), \`node:24-slim\` ~220 MB, \`node:24-alpine\` ~160 MB, \`gcr.io/distroless/nodejs24-debian12\` ~130 MB, \`distroless/static\` ~2 MB, \`scratch\` 0 B.

**Non-root.** \`USER 10001\` in the Dockerfile sets the UID the runtime uses. The kernel checks file permissions against that UID, so files the app needs to write must be owned by it (\`COPY --chown\`), and it cannot bind ports below 1024 unless granted \`CAP_NET_BIND_SERVICE\` (or you listen on 8080 and publish to 80).

**Scanning.** Scanners read the image's package databases (\`/var/lib/dpkg/status\`, \`/lib/apk/db/installed\`) and language lockfiles or embedded metadata (\`node_modules/*/package.json\`, Go build info) to build an inventory (an SBOM), then match each package version against advisories. Results are graded by severity (CRITICAL, HIGH, MEDIUM, LOW) and whether a **fixed version** exists.

**Digest pinning.** \`FROM node:24-alpine@sha256:<digest>\` makes the builder fetch exactly that manifest; the tag is ignored for resolution and kept for readability. Tools such as Renovate or Dependabot open PRs to bump the digest when the tag moves.`,

  subtopics: [
    {
      title: "Choosing a base image",
      body: `| Base | Contains | Good for | Watch out for |
|---|---|---|---|
| Full (\`node:24\`, \`python:3.13\`) | Debian + compilers + tools | Build stages | Huge, many CVEs |
| \`-slim\` | Minimal Debian, glibc, apt | Most runtimes needing glibc | Still has shell and apt |
| Alpine | musl libc, busybox, apk | Small images | musl differences: DNS quirks, slower some workloads, native modules need rebuild |
| Distroless | Runtime + CA certs + tzdata, **no shell/package manager** | Production runtime | Debugging needs \`:debug\` tags or ephemeral debug containers |
| \`scratch\` | Nothing | Static Go/Rust binaries | Add CA certs, tzdata, \`/etc/passwd\` yourself if needed |

Alpine's **musl** libc is not glibc: Python wheels built for manylinux (glibc) do not install, so pip compiles from source; some programs behave differently with DNS search domains. If in doubt, \`-slim\` is the safe default and distroless the hardened one.`,
    },
    {
      title: "Running as non-root and other runtime hardening",
      body: `Least privilege is layered:

- **Image**: \`USER 10001:10001\` (numeric IDs work with Kubernetes \`runAsNonRoot\` checks; names cannot be verified without reading \`/etc/passwd\`).
- **Run time**: \`--read-only\` root filesystem plus \`--tmpfs /tmp\` for scratch space; \`--cap-drop=ALL\`; \`--security-opt no-new-privileges\` (blocks setuid binaries from gaining privileges).
- **Daemon**: **rootless Docker** or **user namespace remapping** (\`userns-remap\`) maps container UID 0 to an unprivileged host UID.

Common breakage when switching to non-root: the app writes to a directory owned by root (fix with \`COPY --chown\` or \`RUN mkdir -p /app/data && chown 10001 /app/data\`), or binds port 80 (listen on 8080 instead).`,
      code: {
        language: "bash",
        code: `docker run -d --name api \\
  --user 10001:10001 \\
  --read-only --tmpfs /tmp:rw,size=64m \\
  --cap-drop=ALL \\
  --security-opt no-new-privileges \\
  -p 80:8080 \\
  ghcr.io/acme/api:2.4.1`,
      },
    },
    {
      title: "Vulnerability scanning in CI",
      body: `Scan every image **in CI before pushing** and **continuously in the registry** (new CVEs are published daily against images you already shipped).

A practical gate: fail the pipeline on **CRITICAL or HIGH vulnerabilities that have a fix available**, report the rest. Unfixable CVEs in packages you do not use are tracked with an expiry-dated ignore file (\`.trivyignore\`, Grype \`ignore\` rules or VEX documents) rather than silently ignored forever.

\`\`\`bash
trivy image --severity CRITICAL,HIGH --ignore-unfixed --exit-code 1 ghcr.io/acme/api:2.4.1
docker scout cves --only-severity critical,high --exit-code ghcr.io/acme/api:2.4.1
grype ghcr.io/acme/api:2.4.1 --fail-on high
\`\`\`

Also lint the Dockerfile itself (\`hadolint\`) and check for secrets accidentally baked into layers (\`trivy image --scanners secret\`).`,
    },
    {
      title: "Pinning: digests, versions and checksums",
      body: `Reproducibility needs every input pinned:

- **Base image**: \`FROM python:3.13.1-slim-bookworm@sha256:…\`. A specific version tag alone is better than \`latest\` but can still be re-pushed.
- **OS packages**: \`apt-get install curl=7.88.1-10+deb12u8\` (or accept unpinned packages but rebuild regularly to pick up security fixes).
- **Language dependencies**: always install from a lockfile (\`npm ci\`, \`pip install --require-hashes\`, \`go.sum\`).
- **Downloads**: \`ADD --checksum=sha256:…\` or \`curl … && echo "<sha256>  file" | sha256sum -c -\`.

> [!TIP]
> Pinning and patching are not in conflict: pin so changes are deliberate, then let a bot (Renovate, Dependabot) propose updates every week so you never fall behind.`,
    },
  ],

  syntax: {
    body: "A hardened runtime stage: distroless base pinned by digest, non-root numeric user, no shell needed.",
    code: {
      language: "dockerfile",
      code: `# syntax=docker/dockerfile:1
FROM node:24-slim@sha256:3d6f8a0c… AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM gcr.io/distroless/nodejs24-debian12:nonroot@sha256:9b1e5c7d…
WORKDIR /app
COPY --from=build --chown=65532:65532 /app/node_modules ./node_modules
COPY --from=build --chown=65532:65532 /app/dist ./dist
USER 65532:65532
EXPOSE 8080
CMD ["dist/server.js"]      # distroless node images set ENTRYPOINT ["/nodejs/bin/node"]`,
    },
  },

  examples: [
    {
      id: "size-comparison",
      title: "Comparing base image sizes",
      level: "basic",
      language: "bash",
      code: `$ docker images --format 'table {{.Repository}}:{{.Tag}}\\t{{.Size}}' | sort
gcr.io/distroless/nodejs24-debian12:nonroot   134MB
gcr.io/distroless/static-debian12:nonroot     2.6MB
node:24                                        1.12GB
node:24-alpine                                 162MB
node:24-slim                                   227MB
python:3.13                                    1.02GB
python:3.13-slim                               125MB`,
      explanation: "The full images include compilers and hundreds of packages useful for building, not running. Choosing the runtime base is usually the single biggest size reduction, before any Dockerfile tuning. Sizes vary slightly by version and architecture.",
    },
    {
      id: "scan-gate",
      title: "A severity gate for scanner results",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Simplified scanner output (Trivy/Grype-like)
const findings = [
  { id: "CVE-2025-0001", pkg: "openssl", severity: "CRITICAL", fixedIn: "3.0.15" },
  { id: "CVE-2025-0002", pkg: "zlib", severity: "HIGH", fixedIn: null },
  { id: "CVE-2025-0003", pkg: "lodash", severity: "HIGH", fixedIn: "4.17.21" },
  { id: "CVE-2025-0004", pkg: "ncurses", severity: "LOW", fixedIn: null },
  { id: "CVE-2025-0005", pkg: "express", severity: "MEDIUM", fixedIn: "5.1.0" },
];
const ignored = new Set(["CVE-2025-0003"]); // accepted risk, documented with an expiry

function gate(findings, { failOn = ["CRITICAL", "HIGH"], ignoreUnfixed = true } = {}) {
  const blocking = findings.filter(
    (f) => failOn.includes(f.severity) && !(ignoreUnfixed && !f.fixedIn) && !ignored.has(f.id),
  );
  const counts = {};
  for (const f of findings) counts[f.severity] = (counts[f.severity] ?? 0) + 1;
  return { pass: blocking.length === 0, blocking: blocking.map((f) => f.id), counts };
}

console.log(gate(findings));
console.log(gate(findings, { failOn: ["CRITICAL"], ignoreUnfixed: true }).pass);`,
      expectedOutput: `{ pass: false, blocking: [ 'CVE-2025-0001' ], counts: { CRITICAL: 1, HIGH: 2, LOW: 1, MEDIUM: 1 } }
false`,
      explanation: "Only fixable CRITICAL/HIGH findings that are not explicitly accepted block the pipeline. The unfixable zlib HIGH and the documented lodash exception are reported but do not fail the build. This keeps the gate strict enough to matter and quiet enough that teams do not learn to ignore it.",
    },
    {
      id: "nonroot-breakage",
      title: "Intermediate: the classic non-root permission error",
      level: "intermediate",
      language: "dockerfile",
      code: `FROM python:3.13-slim
WORKDIR /app
COPY . .                     # files owned by root
RUN useradd --uid 10001 app
USER 10001
CMD ["python", "app.py"]     # app writes /app/uploads → PermissionError: [Errno 13]

# Fix: create writable paths owned by the runtime user
FROM python:3.13-slim
RUN useradd --uid 10001 app
WORKDIR /app
COPY --chown=10001:10001 . .
RUN mkdir -p /app/uploads && chown 10001:10001 /app/uploads
USER 10001
CMD ["python", "app.py"]`,
      explanation: "After `USER 10001`, the process can only write where UID 10001 has permission. Code should usually stay read-only (owned by root, readable by all); only data or cache directories need to be writable, ideally as volumes or tmpfs.",
    },
    {
      id: "scratch-static",
      title: "Advanced: a scratch image with certificates and a user",
      level: "advanced",
      language: "dockerfile",
      code: `FROM golang:1.24-alpine AS build
RUN apk add --no-cache ca-certificates tzdata
RUN echo "app:x:10001:10001::/:/sbin/nologin" > /etc/passwd.app
WORKDIR /src
COPY . .
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/app ./cmd/app

FROM scratch
COPY --from=build /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/
COPY --from=build /usr/share/zoneinfo /usr/share/zoneinfo
COPY --from=build /etc/passwd.app /etc/passwd
COPY --from=build /out/app /app
USER 10001
ENTRYPOINT ["/app"]`,
      explanation: "`scratch` is truly empty: no CA bundle (HTTPS calls fail with `x509: certificate signed by unknown authority`), no timezone database (`time.LoadLocation` fails) and no `/etc/passwd`. Copying those three items in gives a ~10 MB image with nothing an attacker can use. `distroless/static` packages exactly these for you.",
    },
    {
      id: "pinned-ci",
      title: "Real-world: pinned base, lint, build, scan, push",
      level: "real-world",
      language: "bash",
      code: `#!/usr/bin/env bash
set -euo pipefail
IMAGE=ghcr.io/acme/orders:sha-\${GIT_SHA}

hadolint Dockerfile                                   # Dockerfile lint (e.g. DL3007: avoid :latest)
docker buildx build --load -t "$IMAGE" .              # FROM lines are pinned by digest
trivy image --scanners vuln,secret \\
  --severity CRITICAL,HIGH --ignore-unfixed --exit-code 1 "$IMAGE"
docker push "$IMAGE"

# renovate.json keeps digests fresh:
# { "extends": ["config:recommended", "docker:pinDigests"] }`,
      explanation: "Linting catches Dockerfile anti-patterns, the scanner gate blocks fixable serious CVEs and leaked secrets, and only then is the image pushed. Renovate's `docker:pinDigests` preset pins every FROM by digest and opens PRs when upstream tags move, so pinning does not mean falling behind on patches.",
    },
  ],

  internals: `### How scanners see an image

1. Pull the image and unpack each layer (respecting whiteouts) into a virtual filesystem.
2. Detect the OS from \`/etc/os-release\` and read the package database (dpkg, apk, rpm).
3. Find language packages: \`package-lock.json\`/\`node_modules\`, Python \`*.dist-info\`, Java JARs' \`pom.properties\`, Go binaries' embedded build info (\`go version -m\`).
4. Match each (ecosystem, name, version) against advisory databases: distribution security trackers (Debian, Alpine secdb), GitHub Advisory Database, NVD, OSV.
5. Use **distribution** advisories for OS packages: Debian may have backported a fix into \`1.2.3-4+deb12u1\` even though upstream says "fixed in 1.2.4". This is why scanners and NVD often disagree.

Distroless images still contain a package database (for exactly this reason), while \`scratch\` images built from static binaries are scanned through Go/Rust build metadata only.

### Non-root and the kernel

The UID inside the container is the **same number** on the host unless user namespaces are used. A file on a bind mount owned by host UID 1000 is writable by container UID 1000, whatever the user is called in either \`/etc/passwd\`. That is why fixed, high numeric UIDs (10001, 65532) avoid accidental collisions with real host users.

> [!WARNING]
> \`USER root\` later in a Dockerfile, or a CMD running \`sudo\`/\`gosu\`, silently undoes hardening. Scanners and linters (hadolint DL3002) flag a final \`USER root\`.`,

  mistakes: [
    {
      title: "Using `latest` or floating tags in FROM",
      explanation: "`FROM node:latest` changes major versions without warning and makes builds irreproducible. Pin a specific version and preferably the digest, and update deliberately.",
      wrong: { language: "dockerfile", code: `FROM node:latest` },
      right: { language: "dockerfile", code: `FROM node:24.11.0-alpine3.22@sha256:5d1f…` },
    },
    {
      title: "Running as root because \"it is just a container\"",
      explanation: "Root in a container shares UID 0 with the host kernel. Combined with any misconfiguration (a mounted host path, an extra capability, a kernel bug) it becomes host root. Kubernetes' restricted Pod Security Standard rejects such pods.",
      wrong: { language: "dockerfile", code: `FROM python:3.13-slim\nCOPY . /app\nCMD ["python", "/app/main.py"]   # runs as UID 0` },
      right: { language: "dockerfile", code: `FROM python:3.13-slim\nRUN useradd --uid 10001 app\nCOPY . /app\nUSER 10001\nCMD ["python", "/app/main.py"]` },
    },
    {
      title: "Scanning once and never again",
      explanation: "An image that was clean at build time accumulates CVEs as new advisories are published. Enable registry scanning (ECR enhanced scanning, Docker Scout, Harbor + Trivy) and rebuild on base-image updates.",
    },
    {
      title: "Installing debugging tools in production images",
      explanation: "Adding `curl`, `vim`, `bash` and `procps` \"for debugging\" grows the image and the attack surface. Debug from outside instead: `docker debug`, `--network container:<name>` with a tools image, or Kubernetes ephemeral containers.",
    },
  ],

  bestPractices: [
    "Use full images only for build stages; ship slim, distroless or scratch runtimes.",
    "Set a numeric non-root USER and make only specific data directories writable.",
    "Run with `--read-only`, `--cap-drop=ALL` and `no-new-privileges` where the app allows it.",
    "Gate CI on fixable CRITICAL/HIGH CVEs and secrets; scan continuously in the registry.",
    "Pin FROM by digest and automate updates with Renovate or Dependabot.",
    "Install dependencies from lockfiles and verify downloaded artefacts with checksums.",
  ],

  interview: [
    {
      question: "What is a distroless image and why use it?",
      answer: "A distroless image contains only the application runtime and its essential files (libc if needed, CA certificates, tzdata, a passwd entry) with no shell, package manager or coreutils. It reduces image size, CVE count and the tools available to an attacker after a compromise. The trade-off is harder debugging, handled with `:debug` variants or ephemeral debug containers.",
      level: "intermediate",
    },
    {
      question: "Why should containers run as non-root if they are already isolated?",
      answer: "Isolation is not absolute: containers share the host kernel. UID 0 in a container is UID 0 on the host unless user namespaces are used, so a container escape, a writable host mount or an over-granted capability becomes host-level compromise. Non-root reduces the blast radius and is required by restrictive platforms like Kubernetes' restricted Pod Security Standard.",
      level: "intermediate",
    },
    {
      question: "How would you design an image vulnerability policy that teams actually follow?",
      answer: "Scan in CI and continuously in the registry. Block only on actionable findings (CRITICAL/HIGH with a fix available) plus leaked secrets; report everything else. Allow documented, expiring exceptions (VEX or ignore files with owners). Reduce noise at the source with minimal bases, and automate base-image and dependency updates so fixing is a merged PR, not a project.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "dockerfile-audit",
      title: "Write a Dockerfile security linter",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`audit(dockerfile)\` that takes Dockerfile text and returns an array of rule IDs (in this order, each at most once) for the problems found:

- \`"LATEST_TAG"\`: any \`FROM\` image (ignore \`scratch\` and references to earlier stages named with \`AS\`) that has no tag or uses \`:latest\`, unless it is pinned with \`@sha256:\`.
- \`"ROOT_USER"\`: there is no \`USER\` instruction, or the **last** \`USER\` is \`root\` or \`0\` (with or without \`:group\`).
- \`"SECRET_IN_ENV"\`: an \`ENV\` or \`ARG\` declares a variable whose name contains \`PASSWORD\`, \`SECRET\`, \`TOKEN\` or \`API_KEY\` (case-insensitive).
- \`"ADD_URL"\`: an \`ADD\` with an \`http://\` or \`https://\` source and no \`--checksum\`.

Instructions are case-insensitive. Ignore blank lines and comments.`,
      requirements: ["Return rule IDs in the listed order", "Treat stage names as non-images", "Only the last USER matters", "Instruction keywords are case-insensitive"],
      input: `audit("FROM node\\nCMD [\\"node\\", \\"app.js\\"]")`,
      expectedOutput: `["LATEST_TAG", "ROOT_USER"]`,
      starter: `function audit(dockerfile) {
  const findings = [];
  return findings;
}
`,
      hints: [
        "Split into lines, trim them, skip empty lines and lines starting with `#`, and split each into `keyword` and `rest`.",
        "Collect stage names from `FROM image AS name` so later `FROM name` lines are not treated as images.",
        "A tag exists if the part after the last `/` contains `:`. A digest is `@sha256:`.",
      ],
      tests: [
        { description: "untagged base and no USER", call: `audit("FROM node\\nCMD [\\"node\\", \\"app.js\\"]")`, expected: ["LATEST_TAG", "ROOT_USER"] },
        { description: "clean Dockerfile", call: `audit("FROM node:24-alpine\\nUSER node\\nCMD [\\"node\\", \\"app.js\\"]")`, expected: [] },
        { description: "explicit :latest and a token arg", call: `audit("FROM python:latest\\nARG GITHUB_TOKEN\\nUSER 10001")`, expected: ["LATEST_TAG", "SECRET_IN_ENV"] },
        { description: "last USER is root", call: `audit("FROM alpine:3.20\\nUSER app\\nRUN apk add curl\\nuser root")`, expected: ["ROOT_USER"] },
        { description: "stage references and scratch are fine", call: `audit("FROM golang:1.24 AS build\\nFROM build AS test\\nFROM scratch\\nUSER 10001")`, expected: [] },
        { description: "digest pin without tag is fine; ADD URL without checksum", call: `audit("FROM node@sha256:abc123\\nADD https://example.com/tool.tgz /tmp/\\nUSER 1000")`, expected: ["ADD_URL"] },
        { description: "ADD with checksum and ENV password", call: `audit("from nginx:1.27\\nenv DB_Password=hunter2\\nadd --checksum=sha256:ff https://x.io/a.tgz /\\nUSER 0:0")`, expected: ["ROOT_USER", "SECRET_IN_ENV"], hidden: true },
        { description: "registry with port is not a tag", call: `audit("FROM localhost:5000/base\\nUSER 1")`, expected: ["LATEST_TAG"], hidden: true },
      ],
      solution: `function audit(dockerfile) {
  const lines = dockerfile
    .split("\\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));

  const stages = new Set();
  let latestTag = false;
  let lastUser = null;
  let secret = false;
  let addUrl = false;

  for (const line of lines) {
    const [keywordRaw, ...restParts] = line.split(/\\s+/);
    const keyword = keywordRaw.toUpperCase();
    const rest = restParts;

    if (keyword === "FROM") {
      const args = rest.filter((a) => !a.startsWith("--"));
      const image = args[0];
      const asIndex = args.findIndex((a) => a.toUpperCase() === "AS");
      const isStage = stages.has(image);
      if (asIndex !== -1) stages.add(args[asIndex + 1]);
      if (image === "scratch" || isStage) continue;
      if (image.includes("@sha256:")) continue;
      const lastSegment = image.split("/").pop();
      const tag = lastSegment.includes(":") ? lastSegment.split(":")[1] : null;
      if (!tag || tag === "latest") latestTag = true;
    } else if (keyword === "USER") {
      lastUser = rest[0];
    } else if (keyword === "ENV" || keyword === "ARG") {
      for (const part of rest) {
        const name = part.split("=")[0].toUpperCase();
        if (/PASSWORD|SECRET|TOKEN|API_KEY/.test(name)) secret = true;
      }
    } else if (keyword === "ADD") {
      const hasChecksum = rest.some((a) => a.startsWith("--checksum"));
      const hasUrl = rest.some((a) => /^https?:\\/\\//.test(a));
      if (hasUrl && !hasChecksum) addUrl = true;
    }
  }

  const findings = [];
  if (latestTag) findings.push("LATEST_TAG");
  const userName = lastUser ? lastUser.split(":")[0] : null;
  if (!userName || userName === "root" || userName === "0") findings.push("ROOT_USER");
  if (secret) findings.push("SECRET_IN_ENV");
  if (addUrl) findings.push("ADD_URL");
  return findings;
}`,
      explanation: "This is a miniature hadolint. The subtle parts mirror real linters: a stage name in FROM is not an image, the registry port in `localhost:5000/base` must not be mistaken for a tag (so only the last path segment is checked), a digest makes a missing tag acceptable, and only the final USER determines the runtime user.",
    },
    {
      kind: "self-check",
      id: "harden-image",
      title: "Harden a Python service image",
      difficulty: "hard",
      language: "dockerfile",
      prompt: `Harden this Dockerfile and the command used to run it. Explain each change in a comment.

\`\`\`dockerfile
FROM python:latest
ENV DATABASE_PASSWORD=supersecret
COPY . /app
RUN pip install -r /app/requirements.txt
EXPOSE 80
CMD python /app/main.py --port 80
\`\`\`

\`\`\`bash
docker run -d -p 80:80 myapp
\`\`\``,
      requirements: ["Minimal pinned base", "No secrets in the image", "Non-root and port > 1024", "Hardened run flags", "Scan step"],
      hints: ["Multi-stage is optional here; a pinned `-slim` base with a non-root user is enough to pass.", "Secrets move to runtime: `-e` from a secret store, or a mounted file."],
      checklist: [
        "Base is a specific version (e.g. `python:3.13.1-slim`), ideally with `@sha256:` digest",
        "No password in ENV/ARG; it is supplied at runtime (env var from a secret manager or a mounted file)",
        "Dependencies install from `requirements.txt` copied before the source; `--no-cache-dir` used",
        "A numeric non-root `USER` is set and the app listens on a port ≥ 1024 (e.g. 8000)",
        "CMD uses exec form",
        "The run command adds `--read-only`, `--tmpfs /tmp`, `--cap-drop=ALL`, `--security-opt no-new-privileges` and publishes `-p 80:8000`",
        "A scan (`trivy image --severity CRITICAL,HIGH --exit-code 1`) runs before deployment",
      ],
      solution: `# syntax=docker/dockerfile:1
# Pinned, minimal base
FROM python:3.13.1-slim@sha256:<digest>
ENV PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
RUN useradd --system --uid 10001 app
WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt
COPY --chown=root:root . .          # code is read-only for the app user
USER 10001
EXPOSE 8000
CMD ["python", "main.py", "--port", "8000"]

# Build, scan, run:
# docker build -t myapp:1.0.0 .
# trivy image --severity CRITICAL,HIGH --ignore-unfixed --exit-code 1 myapp:1.0.0
# docker run -d -p 80:8000 \\
#   --read-only --tmpfs /tmp --cap-drop=ALL --security-opt no-new-privileges \\
#   -e DATABASE_PASSWORD="$(vault kv get -field=password secret/myapp/db)" \\
#   myapp:1.0.0`,
      explanation: "Each change removes a class of risk: floating base (reproducibility), baked secret (credential leak to anyone with pull access), root user and privileged port (blast radius), writable filesystem and capabilities (post-exploit tooling), and unscanned image (known CVEs shipped).",
    },
  ],

  quiz: [
    {
      id: "q-distroless",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What does a distroless image deliberately NOT contain?",
      options: ["The language runtime", "CA certificates", "A shell and package manager", "The application"],
      answer: 2,
      explanation: "Distroless keeps the runtime and essential files but removes shells, package managers and utilities.",
    },
    {
      id: "q-alpine",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Alpine images use glibc, so any binary built on Debian runs on Alpine unchanged.",
      answer: false,
      explanation: "Alpine uses musl libc. Dynamically linked glibc binaries and manylinux Python wheels do not work without a compatibility layer.",
    },
    {
      id: "q-x509",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A Go service in a `FROM scratch` image fails every HTTPS call with `x509: certificate signed by unknown authority`. Fix?",
      options: ["Use `--privileged`", "Copy a CA bundle (e.g. `/etc/ssl/certs/ca-certificates.crt`) into the image or use distroless/static", "Disable TLS verification", "Run as root"],
      answer: 1,
      explanation: "scratch has no CA certificates. Copy them from a build stage or use a base that includes them. Disabling verification is never the fix.",
    },
    {
      id: "q-pin",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which FROM line guarantees identical base image bytes on every build?",
      options: ["`FROM node:24`", "`FROM node:24.11.0-alpine`", "`FROM node:24-alpine@sha256:5d1f…`", "`FROM node:lts`"],
      answer: 2,
      explanation: "Only a digest is immutable. Version tags can be re-pushed (for example with OS security patches).",
    },
    {
      id: "q-gate",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "Which findings should block a pipeline under a typical \"fixable CRITICAL/HIGH\" policy? (Select all that apply)",
      options: ["CRITICAL in openssl, fixed in a newer package", "HIGH in zlib with no fix available", "HIGH in a dependency, fixed in a newer version", "MEDIUM with a fix available"],
      answers: [0, 2],
      explanation: "The policy blocks only serious findings that can actually be fixed now. Unfixed and lower-severity findings are reported and tracked.",
    },
  ],

  recap: [
    "Ship minimal runtimes: slim, distroless or scratch; keep full images for build stages.",
    "Run as a numeric non-root user; add read-only rootfs, dropped capabilities and no-new-privileges.",
    "Scan in CI (block fixable CRITICAL/HIGH and secrets) and continuously in the registry.",
    "Pin base images by digest, install from lockfiles, verify downloads with checksums.",
    "Automate updates so pinning never means falling behind on patches.",
  ],

  flashcards: [
    { id: "fc-distroless", kind: "definition", front: "Distroless image?", back: "A runtime-only base with no shell or package manager: smaller, fewer CVEs, less for attackers to use." },
    { id: "fc-nonroot", kind: "syntax", front: "Hardened `docker run` flags?", back: "`--user 10001 --read-only --tmpfs /tmp --cap-drop=ALL --security-opt no-new-privileges`" },
    { id: "fc-musl", kind: "mistake", front: "Why might pip compile everything on Alpine?", back: "manylinux wheels target glibc; Alpine uses musl, so pip falls back to source builds (musllinux wheels exist for some packages)." },
    { id: "fc-digestpin", kind: "concept", front: "Tag vs digest pin?", back: "A tag can be moved to new bytes; a digest identifies exact content and never changes." },
  ],

  references: [
    { label: "Docker Docs: Building best practices", url: "https://docs.docker.com/build/building/best-practices/" },
    { label: "Docker Docs: Rootless mode", url: "https://docs.docker.com/engine/security/rootless/" },
    { label: "Docker Scout documentation", url: "https://docs.docker.com/scout/" },
    { label: "GoogleContainerTools distroless", url: "https://github.com/GoogleContainerTools/distroless" },
    { label: "Trivy documentation", url: "https://trivy.dev/latest/docs/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 7: Registries and tagging                                           */
/* -------------------------------------------------------------------------- */

const registriesTagging: Lesson = {
  slug: "registries-and-tagging",
  title: "Registries, Image References and Tagging Strategies",
  level: "intermediate",
  minutes: 30,
  summary: "How image references resolve to a registry, repository, tag and digest; how push and pull work; and how to tag images so deployments are traceable and rollbacks are trivial.",
  objectives: [
    "Parse an image reference into registry, repository, tag and digest, including Docker Hub defaults",
    "Push and pull images to Docker Hub, GHCR and cloud registries with authentication",
    "Design a tagging strategy using immutable commit tags and semantic version tags",
    "Explain rate limits, pull-through caches, retention policies and image signing",
  ],
  keyConcepts: ["Registry", "Repository", "Tag", "Digest", "Image reference", "Docker Hub library namespace", "Immutable tags", "Semantic versioning", "Pull-through cache", "Image signing"],

  what: `A **registry** is a server that stores and distributes images using the **OCI Distribution API**: Docker Hub, GitHub Container Registry (GHCR), Amazon ECR, Google Artifact Registry, Azure Container Registry, or self-hosted ones such as Harbor.

Inside a registry, images are grouped into **repositories** (\`acme/orders\`). Each repository holds many image manifests, addressed by **digest** and optionally labelled with one or more **tags** (\`1.4.2\`, \`sha-3f9c2e1\`, \`latest\`).

An **image reference** names all of this in one string:

\`\`\`text
ghcr.io/acme/orders:1.4.2@sha256:7a9e…
└──┬──┘ └────┬────┘ └─┬─┘ └────┬─────┘
registry  repository  tag     digest
\`\`\``,

  why: `Tags are how humans and deployment systems decide *which* code runs in production. A sloppy strategy causes real incidents:

- Deploying \`:latest\` means two nodes can run different code depending on when they pulled, and "roll back to the previous version" has no well-defined target.
- Re-pushing \`1.4.2\` with a hotfix silently changes what a running cluster pulls on its next restart.
- Docker Hub's pull **rate limits** for anonymous and free users can break CI pipelines and autoscaling during a traffic spike.
- Without a **retention policy**, registries grow to terabytes of untagged images.

A good strategy makes every running container traceable to a commit and every rollback a one-line change.`,

  how: `**Resolving a reference.** Docker normalises short names: \`nginx\` → \`docker.io/library/nginx:latest\`. The first path component is treated as a registry host only if it contains a \`.\` or \`:\` or is \`localhost\`; otherwise the image is on Docker Hub, and single-component names live in the \`library/\` namespace (official images).

**Pull.** The client authenticates (token exchange), requests \`GET /v2/<repo>/manifests/<tag or digest>\`, follows an image index to the manifest for its platform, then downloads the config and each layer blob it does not already have (\`GET /v2/<repo>/blobs/<digest>\`), verifying every blob against its digest.

**Push.** The client uploads blobs the registry does not already have (it checks with \`HEAD\` first and can **mount** blobs from another repository in the same registry), then uploads the manifest under a tag. A tag is just a mutable pointer from a name to a manifest digest; pushing the same tag again moves the pointer.`,

  subtopics: [
    {
      title: "Image reference anatomy and defaults",
      body: `| Reference | Registry | Repository | Tag |
|---|---|---|---|
| \`nginx\` | docker.io | library/nginx | latest |
| \`bitnami/redis:7.4\` | docker.io | bitnami/redis | 7.4 |
| \`ghcr.io/acme/api:2.0.0\` | ghcr.io | acme/api | 2.0.0 |
| \`localhost:5000/team/app\` | localhost:5000 | team/app | latest |
| \`123456789012.dkr.ecr.eu-west-1.amazonaws.com/orders@sha256:…\` | ECR host | orders | (none: digest) |

If a reference contains a digest, the digest decides what is pulled; the tag (if any) is informational. \`docker tag SOURCE TARGET\` adds another reference to an existing local image without copying any data.`,
    },
    {
      title: "Authentication and registry types",
      body: `- **Docker Hub**: \`docker login\` with a personal access token. Official images live under \`library/\`; verified publishers under their org.
- **GHCR**: \`echo $GITHUB_TOKEN | docker login ghcr.io -u USER --password-stdin\`. In GitHub Actions, \`GITHUB_TOKEN\` with \`packages: write\` permission can push.
- **ECR / Artifact Registry / ACR**: short-lived tokens from the cloud CLI (\`aws ecr get-login-password | docker login --password-stdin <host>\`) or a **credential helper** (\`docker-credential-ecr-login\`) configured in \`~/.docker/config.json\`.

Credentials are stored in the OS keychain via credential helpers, or base64-encoded (not encrypted) in \`~/.docker/config.json\` if no helper is configured. Never bake that file into an image.`,
    },
    {
      title: "Tagging strategies",
      body: `A robust scheme publishes **several tags for the same digest**:

| Tag | Mutable? | Used for |
|---|---|---|
| \`sha-3f9c2e1\` (git commit) | No | Deployments, traceability, rollbacks |
| \`1.4.2\` (full semver) | No (by policy) | Releases, changelogs |
| \`1.4\`, \`1\` | Yes: move to newest patch/minor | Consumers wanting automatic patches |
| \`latest\` | Yes | Local experiments only, never production manifests |
| \`main\`, \`pr-123\` | Yes | Preview environments |

Enable **tag immutability** in the registry (ECR, Artifact Registry, Harbor support it) for release and commit tags, so \`1.4.2\` can never be overwritten. Deploy by commit tag or, better, by digest: Kubernetes and Argo CD can record \`image@sha256:…\` so the running bytes are unambiguous.`,
    },
    {
      title: "Rate limits, mirrors, retention and signing",
      body: `- **Rate limits.** Docker Hub limits pulls for unauthenticated and free accounts (per IP or per user, over a time window). Always authenticate CI, and put a **pull-through cache** (ECR pull-through cache, Artifact Registry remote repositories, Harbor proxy cache, or \`registry:2\` in proxy mode) in front of Docker Hub for clusters.
- **Retention.** Lifecycle policies delete untagged manifests after N days and keep the last N release tags; make sure tags referenced by running workloads are excluded.
- **Signing and attestations.** Sign images with **Sigstore cosign** (keyless signing with CI's OIDC identity) and attach SBOM and provenance attestations; admission controllers (Kyverno, Sigstore policy-controller) then refuse unsigned images. Supply-chain security is covered in depth in [Image supply-chain security](/learn/docker/container-security/supply-chain-security).`,
    },
  ],

  syntax: {
    body: "Tagging and pushing one image under several references, then deploying by digest.",
    code: {
      language: "bash",
      code: `docker build -t ghcr.io/acme/orders:sha-3f9c2e1 .
docker tag ghcr.io/acme/orders:sha-3f9c2e1 ghcr.io/acme/orders:1.4.2
docker tag ghcr.io/acme/orders:sha-3f9c2e1 ghcr.io/acme/orders:1.4
docker push --all-tags ghcr.io/acme/orders

# Resolve the digest you just pushed
docker buildx imagetools inspect ghcr.io/acme/orders:1.4.2 --format '{{json .Manifest.Digest}}'
# "sha256:7a9e…"

docker pull ghcr.io/acme/orders@sha256:7a9e…`,
    },
  },

  examples: [
    {
      id: "ref-normalise",
      title: "How Docker normalises short image names",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function normalise(ref) {
  const [first, ...rest] = ref.split("/");
  const isRegistry = rest.length > 0 && (first.includes(".") || first.includes(":") || first === "localhost");
  const registry = isRegistry ? first : "docker.io";
  let path = isRegistry ? rest.join("/") : ref;
  if (registry === "docker.io" && !path.includes("/")) path = "library/" + path;
  const lastSegment = path.split("/").pop();
  if (!lastSegment.includes(":") && !path.includes("@")) path += ":latest";
  return registry + "/" + path;
}

for (const r of ["nginx", "bitnami/redis:7.4", "ghcr.io/acme/api", "localhost:5000/app:dev", "postgres:17"]) {
  console.log(r.padEnd(24), "->", normalise(r));
}`,
      expectedOutput: `nginx                    -> docker.io/library/nginx:latest
bitnami/redis:7.4        -> docker.io/bitnami/redis:7.4
ghcr.io/acme/api         -> ghcr.io/acme/api:latest
localhost:5000/app:dev   -> localhost:5000/app:dev
postgres:17              -> docker.io/library/postgres:17`,
      explanation: "`bitnami` contains no dot or colon, so it is a Docker Hub namespace, not a registry. `localhost:5000` contains a colon in the **first** component, so it is a registry host with a port, and that colon is not a tag. Getting this wrong is why `myregistry/app` silently pulls from Docker Hub: a private registry host must contain a dot or a port.",
    },
    {
      id: "push-dedupe",
      title: "Intermediate: why a second push is fast",
      level: "intermediate",
      language: "bash",
      code: `$ docker push ghcr.io/acme/orders:sha-9b1d7aa
The push refers to repository [ghcr.io/acme/orders]
5f70bf18a086: Layer already exists
a1b2c3d4e5f6: Layer already exists
0c8d1e2f3a4b: Layer already exists
7e1a9c0b2d3f: Pushed                     # only the changed app layer (3 MB)
sha-9b1d7aa: digest: sha256:41c0… size: 1782`,
      explanation: "Before uploading, the client asks the registry whether each blob digest exists (`HEAD /v2/<repo>/blobs/<digest>`). Unchanged base and dependency layers are skipped. Good Dockerfile ordering therefore speeds up both builds and pushes.",
    },
    {
      id: "semver-tags",
      title: "Computing the tags for a release",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function releaseTags(version, sha) {
  const [major, minor] = version.split(".");
  return ["sha-" + sha.slice(0, 7), version, major + "." + minor, major];
}

console.log(releaseTags("2.7.3", "3f9c2e1a8b7d6c5e"));
console.log(releaseTags("10.0.0", "0a1b2c3d4e5f6a7b").join(" "));`,
      expectedOutput: `[ 'sha-3f9c2e1', '2.7.3', '2.7', '2' ]
sha-0a1b2c3 10.0.0 10.0 10`,
      explanation: "One digest, four tags. The commit and full-version tags never move; `2.7` and `2` are moved forward by each new compatible release so consumers can opt into automatic patch or minor updates. This is the scheme `docker/metadata-action` generates in GitHub Actions.",
    },
    {
      id: "digest-deploy",
      title: "Advanced: deploying by digest in Kubernetes",
      level: "advanced",
      language: "yaml",
      code: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: orders
spec:
  template:
    spec:
      containers:
        - name: orders
          # tag kept for humans, digest decides what runs
          image: ghcr.io/acme/orders:1.4.2@sha256:7a9e3c1d5b0f2e4a6c8d0b1e3f5a7c9e1d3b5f7a9c1e3d5b7f9a1c3e5d7b9f1a
          imagePullPolicy: IfNotPresent`,
      explanation: "With a digest, every node runs identical bytes even if someone re-pushes `1.4.2`, and `IfNotPresent` is safe because the digest cannot point to different content. Rolling back means changing one digest in Git. Tools such as Kustomize (`images:` with `digest:`) and Argo CD Image Updater automate this.",
    },
    {
      id: "pull-through",
      title: "Real-world: a pull-through cache for Docker Hub",
      level: "real-world",
      language: "bash",
      code: `# ECR pull-through cache rule: docker.io → <account>.dkr.ecr.<region>.amazonaws.com/docker-hub/
aws ecr create-pull-through-cache-rule \\
  --ecr-repository-prefix docker-hub \\
  --upstream-registry-url registry-1.docker.io \\
  --credential-arn arn:aws:secretsmanager:eu-west-1:123456789012:secret:ecr-pullthroughcache/dockerhub

# Workloads now reference:
#   123456789012.dkr.ecr.eu-west-1.amazonaws.com/docker-hub/library/nginx:1.27
# First pull fetches from Docker Hub; later pulls are served from ECR in-region.`,
      explanation: "A pull-through cache removes the dependency on Docker Hub's availability and rate limits during scale-out, keeps traffic in-region (faster and cheaper), and gives you one place to scan third-party images.",
    },
  ],

  internals: `### The Distribution API in brief

| Operation | Request |
|---|---|
| Check / fetch manifest | \`HEAD\` / \`GET /v2/<name>/manifests/<reference>\` with \`Accept\` media types for OCI index/manifest |
| Fetch blob | \`GET /v2/<name>/blobs/<digest>\` (often redirected to object storage such as S3) |
| Start upload | \`POST /v2/<name>/blobs/uploads/\` (or \`?mount=<digest>&from=<other repo>\` for cross-repo mount) |
| Finish upload | \`PUT <upload-url>?digest=<digest>\` (registry verifies the digest) |
| Push manifest | \`PUT /v2/<name>/manifests/<tag>\` |
| List tags | \`GET /v2/<name>/tags/list\` |

The \`Docker-Content-Digest\` response header returns the manifest digest. Because everything is content-addressed, a registry can deduplicate blobs across repositories and clients can verify every byte they receive.

### Tags, deletion and garbage collection

Deleting a tag removes the pointer only. The manifest becomes **untagged**, and its blobs are freed later by the registry's **garbage collection** if no other manifest references them. This is why lifecycle policies target untagged images, and why deleting an image in one repository may not free space if another repository shares its layers.

> [!INFO]
> OCI 1.1 added the **referrers API**: signatures, SBOMs and attestations are stored as artefacts that point to an image's digest (\`subject\` field), so they travel with the image across registries.`,

  mistakes: [
    {
      title: "Deploying `:latest`",
      explanation: "`latest` is just a default tag name; it is not \"the newest\" anything and it moves. Different nodes may run different code, and rollbacks have no target. Deploy commit or version tags, ideally pinned by digest.",
      wrong: { language: "yaml", code: `image: ghcr.io/acme/orders:latest` },
      right: { language: "yaml", code: `image: ghcr.io/acme/orders:sha-3f9c2e1@sha256:7a9e…` },
    },
    {
      title: "Re-pushing a release tag",
      explanation: "Overwriting `1.4.2` with a fix means hosts that cached the old digest keep running it, while new hosts get the new one. Release a new version (`1.4.3`) and enable tag immutability in the registry.",
    },
    {
      title: "A private registry host without a dot or port",
      explanation: "`docker pull myregistry/app` is interpreted as Docker Hub user `myregistry`. Use a fully qualified host (`registry.internal.acme.com/app`) or include a port.",
      wrong: { language: "bash", code: `docker push myregistry/app:1.0   # goes to docker.io/myregistry/app` },
      right: { language: "bash", code: `docker push registry.acme.internal/app:1.0` },
    },
  ],

  bestPractices: [
    "Tag every image with its commit SHA; add semver tags for releases; never deploy `latest`.",
    "Enable tag immutability for release and commit tags.",
    "Deploy by digest (or record the digest at deploy time) so running bytes are unambiguous.",
    "Authenticate CI to Docker Hub and use a pull-through cache for clusters.",
    "Use credential helpers or OIDC-based short-lived tokens, not long-lived passwords in config files.",
    "Configure lifecycle policies for untagged images and old pre-release tags.",
  ],

  interview: [
    {
      question: "What is the difference between a tag and a digest, and which should a deployment use?",
      answer: "A tag is a mutable name pointing to a manifest; it can be moved by pushing again. A digest is the SHA-256 of the manifest and always identifies the same content. Deployments should use a digest (often alongside a human-readable tag) so every node runs identical bytes and rollbacks are exact.",
      level: "beginner",
    },
    {
      question: "How does Docker decide whether `foo/bar` refers to Docker Hub or a private registry?",
      answer: "The first component is treated as a registry hostname only if it contains a dot or a colon (port) or equals `localhost`. Otherwise the reference is on docker.io, and single-name references are expanded to `library/<name>`. So `foo/bar` is Docker Hub user `foo`, while `foo.io/bar` or `foo:5000/bar` are private registries.",
      level: "intermediate",
    },
    {
      question: "Your cluster fails to scale during a traffic spike with `toomanyrequests` errors. What happened and how do you prevent it?",
      answer: "Nodes pulled images from Docker Hub and hit its pull rate limits (anonymous pulls are limited per IP; NAT gateways make a whole cluster share one IP). Fix by authenticating pulls, mirroring images into your own registry or a pull-through cache, and pre-pulling or caching critical images on nodes.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "parse-ref",
      title: "Parse an image reference",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`parseRef(ref)\` returning \`{ registry, repository, tag, digest }\` using Docker's rules:

- A digest follows \`@\` (e.g. \`@sha256:abc\`); otherwise \`digest\` is \`null\`.
- The tag follows the last \`:\` **in the last path segment** (before any \`@\`).
- The first path segment is the registry only if there is more than one segment and it contains \`.\` or \`:\` or equals \`localhost\`; otherwise the registry is \`"docker.io"\`.
- On \`docker.io\`, a single-segment repository gets a \`library/\` prefix.
- If there is no tag: \`tag\` is \`"latest"\` when there is no digest, otherwise \`null\`.`,
      requirements: ["Split off the digest first", "Detect registry hosts correctly (dot, port or localhost)", "Apply the library/ prefix on Docker Hub", "Default tag only when there is no digest"],
      input: `parseRef("nginx")`,
      expectedOutput: `{ registry: "docker.io", repository: "library/nginx", tag: "latest", digest: null }`,
      starter: `function parseRef(ref) {
  const [name, tag] = ref.split(":");
  return { registry: "docker.io", repository: name, tag: tag ?? "latest", digest: null };
}
`,
      hints: [
        "Use `ref.indexOf(\"@\")` to split off the digest before looking for a tag.",
        "Split the remaining name by `/`; inspect the first segment for `.`, `:` or `localhost`.",
        "Look for a `:` only in the last segment, so `localhost:5000/app` is not mistaken for a tag.",
      ],
      tests: [
        { description: "official image short name", call: `parseRef("nginx")`, expected: { registry: "docker.io", repository: "library/nginx", tag: "latest", digest: null } },
        { description: "Docker Hub namespace with tag", call: `parseRef("bitnami/redis:7.4")`, expected: { registry: "docker.io", repository: "bitnami/redis", tag: "7.4", digest: null } },
        { description: "GHCR", call: `parseRef("ghcr.io/acme/api:2.0.0")`, expected: { registry: "ghcr.io", repository: "acme/api", tag: "2.0.0", digest: null } },
        { description: "registry with port, no tag", call: `parseRef("localhost:5000/team/app")`, expected: { registry: "localhost:5000", repository: "team/app", tag: "latest", digest: null } },
        { description: "tag and digest", call: `parseRef("node:24-alpine@sha256:abc")`, expected: { registry: "docker.io", repository: "library/node", tag: "24-alpine", digest: "sha256:abc" } },
        { description: "ECR digest only", call: `parseRef("123456789012.dkr.ecr.eu-west-1.amazonaws.com/orders@sha256:def")`, expected: { registry: "123456789012.dkr.ecr.eu-west-1.amazonaws.com", repository: "orders", tag: null, digest: "sha256:def" }, hidden: true },
        { description: "plain localhost registry", call: `parseRef("localhost/app:dev")`, expected: { registry: "localhost", repository: "app", tag: "dev", digest: null }, hidden: true },
      ],
      solution: `function parseRef(ref) {
  let name = ref;
  let digest = null;
  const at = name.indexOf("@");
  if (at !== -1) {
    digest = name.slice(at + 1);
    name = name.slice(0, at);
  }

  const segments = name.split("/");
  const last = segments[segments.length - 1];
  let tag = null;
  const colon = last.lastIndexOf(":");
  if (colon !== -1) {
    tag = last.slice(colon + 1);
    segments[segments.length - 1] = last.slice(0, colon);
  }

  const first = segments[0];
  const hasRegistry =
    segments.length > 1 && (first.includes(".") || first.includes(":") || first === "localhost");
  const registry = hasRegistry ? first : "docker.io";
  let repository = (hasRegistry ? segments.slice(1) : segments).join("/");
  if (registry === "docker.io" && !repository.includes("/")) repository = "library/" + repository;

  if (tag === null && digest === null) tag = "latest";
  return { registry, repository, tag, digest };
}`,
      explanation: "Order matters: remove the digest first (it contains a colon), then look for the tag only in the last segment (the registry may contain a port colon), then decide whether the first segment is a host. These are the same normalisation rules the Docker CLI and containerd apply.",
    },
    {
      kind: "code",
      id: "floating-tags",
      title: "Decide which floating tags a release should move",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`tagsToPublish(version, existing)\` for semantic versions \`MAJOR.MINOR.PATCH\` (pre-releases like \`2.0.0-rc.1\` contain a \`-\`). \`existing\` is an array of versions already released. Return an array of tags in this order:

1. Always the full \`version\`.
2. \`MAJOR.MINOR\` if \`version\` is the highest **stable** version within that minor line (considering \`existing\`).
3. \`MAJOR\` if it is the highest stable version within that major line.
4. \`latest\` if it is the highest stable version overall.

Pre-release versions only get their full tag. Ignore pre-releases in \`existing\` when comparing.`,
      requirements: ["Numeric comparison (10 > 9)", "Pre-releases only get the exact tag", "Backport releases (e.g. 1.9.5 after 2.0.0) do not move `1`'s siblings or `latest` incorrectly"],
      input: `tagsToPublish("1.4.3", ["1.4.2", "1.3.9"])`,
      expectedOutput: `["1.4.3", "1.4", "1", "latest"]`,
      starter: `function tagsToPublish(version, existing) {
  const [major, minor] = version.split(".");
  return [version, major + "." + minor, major, "latest"];
}
`,
      hints: [
        "Parse versions into arrays of numbers and write a `compare(a, b)` function.",
        "Filter `existing` to stable versions (no `-`), then check whether any existing version in the same line is greater.",
        "The same-line filter for MAJOR.MINOR compares the first two numbers; for MAJOR, the first number; for latest, none.",
      ],
      tests: [
        { description: "newest release moves everything", call: `tagsToPublish("1.4.3", ["1.4.2", "1.3.9"])`, expected: ["1.4.3", "1.4", "1", "latest"] },
        { description: "backport patch on an old minor", call: `tagsToPublish("1.3.10", ["1.3.9", "1.4.2"])`, expected: ["1.3.10", "1.3"] },
        { description: "backport on old major", call: `tagsToPublish("1.9.5", ["1.9.4", "2.0.0"])`, expected: ["1.9.5", "1.9", "1"] },
        { description: "pre-release gets exact tag only", call: `tagsToPublish("3.0.0-rc.1", ["2.5.0"])`, expected: ["3.0.0-rc.1"] },
        { description: "numeric comparison: 10 > 9", call: `tagsToPublish("2.10.0", ["2.9.7"])`, expected: ["2.10.0", "2.10", "2", "latest"], hidden: true },
        { description: "existing pre-releases are ignored", call: `tagsToPublish("3.0.0", ["3.0.0-rc.2", "2.5.0"])`, expected: ["3.0.0", "3.0", "3", "latest"], hidden: true },
      ],
      solution: `function parse(v) {
  return v.split(".").map(Number);
}

function compare(a, b) {
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}

function tagsToPublish(version, existing) {
  if (version.includes("-")) return [version];
  const v = parse(version);
  const stable = existing.filter((e) => !e.includes("-")).map(parse);

  const isHighest = (sameLine) =>
    stable.filter(sameLine).every((e) => compare(v, e) >= 0);

  const tags = [version];
  if (isHighest((e) => e[0] === v[0] && e[1] === v[1])) tags.push(v[0] + "." + v[1]);
  if (isHighest((e) => e[0] === v[0])) tags.push(String(v[0]));
  if (isHighest(() => true)) tags.push("latest");
  return tags;
}`,
      explanation: "Floating tags must only move forward. Comparing numerically (not as strings, where \"10\" < \"9\") and restricting each comparison to the relevant version line means a backport like 1.3.10 updates `1.3` without stealing `1` or `latest` from newer releases. This is the logic tools like `docker/metadata-action` implement for semver tags.",
    },
  ],

  quiz: [
    {
      id: "q-norm",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What is the fully qualified form of `redis:7.4`?",
      options: ["redis.io/redis:7.4", "docker.io/library/redis:7.4", "docker.io/redis/redis:7.4", "localhost/redis:7.4"],
      answer: 1,
      explanation: "Single-name references are official images on Docker Hub under the `library/` namespace.",
    },
    {
      id: "q-repush",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Pushing a new image with an existing tag moves that tag to the new digest.",
      answer: true,
      explanation: "Tags are mutable pointers unless the registry enforces tag immutability.",
    },
    {
      id: "q-hub-ns",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "`docker push corpregistry/api:1.0` fails with `denied: requested access to the resource is denied`. Why?",
      options: ["The image is too large", "`corpregistry` has no dot or port, so Docker treats it as a Docker Hub namespace you cannot push to", "Tags cannot contain dots", "You must push the digest"],
      answer: 1,
      explanation: "Use the registry's full hostname, e.g. `corpregistry.acme.com/api:1.0`.",
    },
    {
      id: "q-tags",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which tags should normally be immutable? (Select all that apply)",
      options: ["sha-3f9c2e1", "1.4.2", "1.4", "latest"],
      answers: [0, 1],
      explanation: "Commit and full-version tags identify one build forever. `1.4` and `latest` are designed to float.",
    },
  ],

  recap: [
    "Reference = registry/repository:tag@digest; Docker Hub and `library/` are the defaults.",
    "A registry host must contain a dot, a port, or be `localhost`.",
    "Tags are mutable pointers; digests are immutable content identifiers.",
    "Publish commit + semver tags; deploy by digest; never deploy `latest`.",
    "Push/pull transfer only missing blobs; registries deduplicate by digest.",
    "Authenticate, mirror Docker Hub, set retention policies and sign images.",
  ],

  flashcards: [
    { id: "fc-ref", kind: "definition", front: "Parts of an image reference?", back: "registry / repository : tag @ digest, e.g. `ghcr.io/acme/api:1.2.0@sha256:…`" },
    { id: "fc-library", kind: "concept", front: "What does `nginx` expand to?", back: "`docker.io/library/nginx:latest`" },
    { id: "fc-latest", kind: "mistake", front: "Why not deploy `:latest`?", back: "It moves, so nodes may run different code and rollbacks have no fixed target." },
    { id: "fc-immut", kind: "concept", front: "Tag immutability?", back: "A registry setting that rejects pushes that would move an existing tag." },
  ],

  references: [
    { label: "Docker Docs: docker image tag", url: "https://docs.docker.com/reference/cli/docker/image/tag/" },
    { label: "Docker Docs: Docker Hub usage and limits", url: "https://docs.docker.com/docker-hub/usage/" },
    { label: "OCI Distribution Specification", url: "https://github.com/opencontainers/distribution-spec/blob/main/spec.md" },
    { label: "Sigstore cosign documentation", url: "https://docs.sigstore.dev/cosign/signing/overview/" },
  ],
};

const productionImages: Module = {
  slug: "production-images",
  title: "Production-Ready Images",
  level: "intermediate",
  introduction: `A working image is not yet a production image. This module hardens what you built in the previous module: minimal base images, non-root users, read-only filesystems, vulnerability scanning gates and digest pinning, then covers how images are named, tagged, pushed and pulled across registries so every deployment is traceable and every rollback is exact.`,
  objectives: [
    "Choose base images and reduce image size and attack surface",
    "Apply least privilege at image and run time",
    "Scan images in CI with an actionable severity gate",
    "Parse image references and design a tagging and registry strategy",
  ],
  lessons: [imageSizeSecurity, registriesTagging],
  quiz: [
    {
      id: "m3-root",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Without user namespaces, UID 0 inside a container is…",
      options: ["An unprivileged host user", "UID 0 on the host kernel", "A virtual user with no kernel identity", "Always blocked by Docker"],
      answer: 1,
      explanation: "UIDs are not translated unless user namespaces (rootless Docker, userns-remap) are used.",
    },
    {
      id: "m3-digest",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "If a manifest's content changes, its digest changes too.",
      answer: true,
      explanation: "The digest is a SHA-256 hash of the content; any change produces a different hash.",
    },
    {
      id: "m3-gate",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Scans of a `node:24` (full Debian) image report 180 CVEs, mostly in packages the app never uses. What is the most effective long-term fix?",
      options: ["Ignore all scanner output", "Switch the runtime stage to slim or distroless and gate on fixable CRITICAL/HIGH", "Scan less often", "Run as root to avoid permission issues"],
      answer: 1,
      explanation: "Removing unused packages removes their CVEs. A focused gate keeps the remaining findings actionable.",
    },
    {
      id: "m3-registry",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Which registry does `docker pull registry.acme.io:8443/payments/api:3.1` contact?",
      options: ["docker.io", "registry.acme.io:8443", "payments", "ghcr.io"],
      answer: 1,
      explanation: "The first component contains a dot and a port, so it is the registry host.",
    },
  ],
  assignment: {
    title: "Ship a hardened, traceable image",
    brief: "Take the image you optimised in the previous module and make it production-ready: harden it, scan it, tag it with a traceable scheme and push it to a registry, then deploy it by digest.",
    requirements: [
      "Use a slim, distroless or scratch runtime pinned by digest, with a numeric non-root USER",
      "Run it with `--read-only`, `--tmpfs /tmp`, `--cap-drop=ALL` and `no-new-privileges`, and fix anything that breaks",
      "Add `hadolint` and a Trivy (or Docker Scout/Grype) gate for fixable CRITICAL/HIGH CVEs and secrets",
      "Push with commit and semver tags to GHCR, ECR or a local `registry:2`",
      "Start the container using the pushed digest, not a tag",
    ],
    acceptanceCriteria: [
      "`docker inspect` shows a non-root user and the container works with a read-only root filesystem",
      "The scan gate passes and its output is saved as evidence",
      "The registry shows one digest with at least a `sha-…` tag and a semver tag",
      "A write-up explains how you would roll back to the previous release",
    ],
    stretchGoals: ["Sign the image with `cosign sign` (keyless) and verify it with `cosign verify`", "Add a Renovate config that pins and updates base image digests"],
  },
  summary: [
    "Minimal bases, non-root users and dropped capabilities shrink the attack surface.",
    "Scan in CI and continuously; block only actionable findings.",
    "Pin by digest for reproducibility; automate updates to stay patched.",
    "Tag by commit and semver, deploy by digest, never deploy `latest`.",
  ],
};

export default productionImages;
