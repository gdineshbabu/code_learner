import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 8: Software supply-chain security                                   */
/* -------------------------------------------------------------------------- */

const supplyChainSecurity: Lesson = {
  slug: "supply-chain-security",
  title: "Supply-Chain Security in CI/CD: SBOMs, Signing, Provenance and Pinning",
  level: "advanced",
  minutes: 45,
  summary: "Protect the path from source to production: pin third-party actions by commit SHA, restrict token permissions, generate SBOMs, sign artefacts keylessly with Sigstore and publish verifiable SLSA provenance.",
  objectives: [
    "Describe the main attack points of a CI/CD pipeline",
    "Pin GitHub Actions and container images immutably and keep pins up to date",
    "Generate an SBOM and use it to answer 'are we affected?'",
    "Sign and verify artefacts with Sigstore keyless signing",
    "Explain SLSA build levels and produce build provenance attestations",
  ],
  keyConcepts: ["Software supply chain", "Pinning by SHA", "Mutable tags", "Dependency review", "SBOM", "SPDX", "CycloneDX", "Sigstore", "cosign", "Fulcio", "Rekor", "Provenance", "SLSA", "Attestations", "pull_request_target"],

  what: `Your **software supply chain** is everything that goes into producing and delivering an artefact: source code, dependencies, base images, build tools, CI actions, runners, registries and deployment systems. **Supply-chain security** ensures that what runs in production is exactly what you intended to build, from the sources you intended, built by the system you trust.

Key controls covered in this lesson:

- **Pinning**: reference third-party actions, images and dependencies by immutable identifiers (commit SHA, digest, lockfile hashes).
- **SBOM** (Software Bill of Materials): a machine-readable inventory of every component in an artefact, in **SPDX** or **CycloneDX** format.
- **Signing**: cryptographically proving who produced an artefact, increasingly with **Sigstore** keyless signing.
- **Provenance**: a signed statement of *how* an artefact was built (source repo, commit, workflow, builder), standardised by **SLSA** (Supply-chain Levels for Software Artifacts).`,

  why: `Attackers increasingly target the pipeline instead of the application, because one compromise reaches every downstream user:

- **SolarWinds (2020)**: malicious code was injected during the build, so signed, official updates shipped a backdoor to around 18,000 customers.
- **Codecov (2021)**: a modified uploader script in CI exfiltrated environment variables (secrets) from thousands of pipelines.
- **xz-utils (2024)**: a long-running social-engineering campaign inserted a backdoor into release tarballs of a compression library used by OpenSSH on several Linux distributions.
- **tj-actions/changed-files (March 2025)**: an attacker re-pointed the action's version tags to a malicious commit that printed CI secrets into workflow logs; repositories that pinned the action by full commit SHA were not affected.

Pinning, least privilege, SBOMs, signatures and provenance each break one link of such attacks, and regulators (for example US federal software procurement rules and the EU Cyber Resilience Act) increasingly require SBOMs and secure development attestations.`,

  how: `A hardened pipeline adds controls at every stage:

1. **Source**: branch protection, required reviews, signed commits optional; \`dependency-review-action\` blocks pull requests that add known-vulnerable or disallowed-licence dependencies.
2. **Workflow definition**: third-party actions pinned to a **40-character commit SHA**; top-level \`permissions: contents: read\`; no untrusted code in privileged triggers (\`pull_request_target\`, \`workflow_run\`).
3. **Build**: on ephemeral hosted runners, from lockfiles (\`npm ci\`), base images pinned by digest.
4. **Outputs**: generate an **SBOM** for the artefact; produce **provenance** describing the build; **sign** the artefact and attestations. With Sigstore keyless signing, the job's OIDC token is exchanged with the **Fulcio** certificate authority for a short-lived certificate bound to the workflow identity, the signature is recorded in the **Rekor** transparency log, and no long-lived private key exists.
5. **Deploy**: an admission policy (for example Kyverno or Sigstore policy-controller in Kubernetes) **verifies** the signature and provenance (correct repository, workflow and branch) before the artefact may run.`,

  subtopics: [
    {
      title: "Pinning actions by full commit SHA",
      body: `\`uses: actions/checkout@v4\` points at a **Git tag**, and tags are mutable: whoever controls the action's repository (or an attacker who compromises it) can move \`v4\` to different code, and your next run executes it with your secrets and token. A branch reference (\`@main\`) is even worse.

A full-length commit SHA is immutable (and practically impossible to collide):

\`\`\`yaml
- uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2
\`\`\`

Keep the version in a trailing comment so humans can read it, and let **Dependabot** or **Renovate** open PRs that update both the SHA and the comment. Pinning a SHA does not protect you from what that commit *itself* downloads at run time (for example a Docker action using \`:latest\` or a script fetched with \`curl\`), so review high-privilege actions. Organisation and repository policies can restrict which actions are allowed, and GitHub has added an option to require full-SHA pinning.`,
    },
    {
      title: "SBOMs: SPDX and CycloneDX",
      body: `An SBOM lists every component (name, version, supplier, package URL such as \`pkg:npm/lodash@4.17.21\`, licences, hashes) and their relationships. Two standards dominate:

- **SPDX** (Linux Foundation; ISO/IEC 5962:2021), strong on licensing.
- **CycloneDX** (OWASP; standardised as ECMA-424), strong on security use cases such as vulnerability exchange (VEX).

Generate SBOMs **in the pipeline from the built artefact** (for example with Syft, \`docker buildx build --sbom=true\`, or language tools), store them with the artefact (registry attachment or release asset) and attest them. When the next critical CVE lands, you can query SBOMs to answer "which services ship the vulnerable version?" in minutes rather than days.`,
    },
    {
      title: "Signing with Sigstore (keyless)",
      body: `Traditional signing requires managing a private key: generate, store, rotate, revoke, and hope it never leaks. **Sigstore** (an OpenSSF project) replaces this with identity-based signing:

1. \`cosign sign\` in CI obtains the workflow's OIDC token.
2. **Fulcio** verifies the token and issues a certificate valid for about **10 minutes**, embedding the identity (for example \`https://github.com/acme/shop/.github/workflows/release.yml@refs/heads/main\`) and issuer.
3. The artefact digest is signed with an ephemeral key, and the signature plus certificate are recorded in **Rekor**, a public append-only transparency log, which proves the signature was made while the certificate was valid.
4. Verifiers check the signature, the Rekor inclusion proof, and that the certificate identity and issuer match what they expect.

npm package provenance, PyPI attestations and GitHub artifact attestations are built on Sigstore.`,
    },
    {
      title: "Provenance and SLSA build levels",
      body: `**Provenance** is a signed, machine-readable statement (in-toto attestation format) saying: *this artefact digest was built from repository X at commit Y by workflow Z on builder B, with these parameters.*

**SLSA v1.0 build track** levels:

| Level | Requirement | Protects against |
|---|---|---|
| Build L1 | Provenance exists, describing how the artefact was built | Mistakes, unknown build origins |
| Build L2 | Builds run on a hosted build platform that generates and **signs** provenance | Tampering after the build |
| Build L3 | Hardened platform: builds are isolated from each other and signing keys are inaccessible to user-defined build steps | Tampering during the build, including by a compromised build step faking provenance |

GitHub's \`actions/attest-build-provenance\` produces Sigstore-signed SLSA provenance (verifiable with \`gh attestation verify\`); combined with reusable workflows that isolate the signing step, it can reach Build L3.`,
    },
    {
      title: "Dangerous triggers and least privilege",
      body: `\`pull_request_target\` and \`workflow_run\` run with the **base repository's** permissions and secrets, even when triggered by a fork. They exist for safe tasks such as labelling PRs. Checking out and executing the PR's code in them ("pwn request") hands an attacker your secrets and a write token.

Least-privilege checklist:

- \`permissions: contents: read\` at the top of every workflow; elevate per job.
- Grant \`id-token: write\` only to jobs that sign or deploy.
- Use environment secrets with protection rules for deploy credentials.
- Never use persistent self-hosted runners for public repositories.
- Use OpenSSF **Scorecard** to audit repositories for these practices (pinned dependencies, token permissions, dangerous workflows, branch protection).`,
    },
  ],

  syntax: {
    body: "A release job that pins every action by SHA, generates an SBOM, signs the image keylessly and attaches build provenance. (SHAs are illustrative; resolve real ones with Dependabot or `git ls-remote`.)",
    code: {
      language: "yaml",
      filename: ".github/workflows/release.yml",
      code: `name: release
on:
  push:
    tags: ["v*"]
permissions:
  contents: read
jobs:
  image:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      packages: write       # push to ghcr.io
      id-token: write       # Sigstore keyless signing + attestations
      attestations: write   # store provenance attestations
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2
      - uses: docker/login-action@74a5d142397b4f367a81961eba4e8cd7edddf772 # v3.4.0
        with:
          registry: ghcr.io
          username: \${{ github.actor }}
          password: \${{ secrets.GITHUB_TOKEN }}
      - id: build
        uses: docker/build-push-action@263435318d21b8e681c14492fe198d362a7d2c83 # v6.18.0
        with:
          push: true
          tags: ghcr.io/acme/shop:\${{ github.ref_name }}
          sbom: true          # BuildKit SBOM attestation
          provenance: mode=max
      - uses: sigstore/cosign-installer@3454372f43399081ed03b604cb2d021dabca52bb # v3.8.2
      - name: Sign the image by digest (keyless)
        env:
          DIGEST: \${{ steps.build.outputs.digest }}
        run: cosign sign --yes "ghcr.io/acme/shop@$DIGEST"
      - uses: actions/attest-build-provenance@e8998f949152b193b063cb0ec769d69d929409be # v2.4.0
        with:
          subject-name: ghcr.io/acme/shop
          subject-digest: \${{ steps.build.outputs.digest }}
          push-to-registry: true`,
    },
  },

  examples: [
    {
      id: "verify-signature",
      title: "Verifying a keyless signature and provenance",
      level: "basic",
      language: "bash",
      code: `# Accept the image only if it was signed by our release workflow on a tag
cosign verify ghcr.io/acme/shop@sha256:9b7c...e1 \\
  --certificate-oidc-issuer=https://token.actions.githubusercontent.com \\
  --certificate-identity-regexp='^https://github.com/acme/shop/\\.github/workflows/release\\.yml@refs/tags/v'

# Verify GitHub artifact attestations (SLSA provenance)
gh attestation verify oci://ghcr.io/acme/shop@sha256:9b7c...e1 --owner acme`,
      explanation: "Verification checks *who* signed, not just *that* something was signed: anyone can create a valid Sigstore signature with their own identity. Pinning the issuer and the exact workflow identity is what makes the check meaningful. Admission controllers run the same verification automatically before a pod is admitted.",
    },
    {
      id: "pin-check",
      title: "Detecting mutable action references",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const workflow = [
  "steps:",
  "  - uses: actions/checkout@v4",
  "  - uses: actions/setup-node@39370e3970a6d050c480ffad4ff0ed4d3fdee5af # v4.1.0",
  "  - uses: acme/deploy-action@main",
  "  - uses: ./.github/actions/setup-app",
  "  - run: npm test",
];

const FULL_SHA = /^[0-9a-f]{40}$/;
for (const line of workflow) {
  const match = line.match(/uses:\\s*([^\\s#]+)/);
  if (!match) continue;
  const ref = match[1];
  if (ref.startsWith("./")) { console.log("local  " + ref); continue; }
  const version = ref.split("@")[1];
  console.log((FULL_SHA.test(version) ? "pinned " : "MUTABLE ") + ref);
}`,
      expectedOutput: `MUTABLE actions/checkout@v4
pinned actions/setup-node@39370e3970a6d050c480ffad4ff0ed4d3fdee5af
MUTABLE acme/deploy-action@main
local  ./.github/actions/setup-app`,
      explanation: "Tags (`v4`) and branches (`main`) can be moved to different code at any time; only a full 40-character commit SHA is immutable. Local actions live in your own repository and are versioned with your code. Tools such as OpenSSF Scorecard, `zizmor` and `actionlint`-based checks perform this audit in CI.",
    },
    {
      id: "sbom-query",
      title: "Answering 'are we affected?' from SBOMs",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Simplified CycloneDX-style SBOMs for three services
const sboms = {
  checkout: [{ name: "lodash", version: "4.17.21" }, { name: "xz", version: "5.6.1" }],
  search: [{ name: "express", version: "5.1.0" }],
  billing: [{ name: "xz", version: "5.4.6" }, { name: "pg", version: "8.13.0" }],
};

// The xz backdoor affected releases 5.6.0 and 5.6.1
const affected = { name: "xz", versions: ["5.6.0", "5.6.1"] };

for (const [service, components] of Object.entries(sboms)) {
  const hit = components.find(
    (c) => c.name === affected.name && affected.versions.includes(c.version)
  );
  console.log(service + ": " + (hit ? "AFFECTED (" + hit.name + " " + hit.version + ")" : "ok"));
}`,
      expectedOutput: `checkout: AFFECTED (xz 5.6.1)
search: ok
billing: ok`,
      explanation: "With SBOMs stored for every deployed artefact, incident response becomes a query instead of a scramble through Dockerfiles and lockfiles. `billing` ships xz too, but an unaffected version. Real tooling matches by package URL (purl) and version ranges, often using vulnerability databases such as OSV.",
    },
    {
      id: "pwn-request",
      title: "Real-world: a 'pwn request' and its fix",
      level: "real-world",
      language: "yaml",
      code: `# DANGEROUS: privileged trigger + checkout of untrusted fork code + execution
on: pull_request_target
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          ref: \${{ github.event.pull_request.head.sha }}   # attacker's code
      - run: npm install && npm test                      # runs attacker's scripts
        env:
          NPM_TOKEN: \${{ secrets.NPM_TOKEN }}             # ...with your secrets

# SAFE: untrusted code runs in the unprivileged pull_request context
on: pull_request
permissions:
  contents: read
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2
      - run: npm ci && npm test        # no secrets available to fork PRs`,
      explanation: "`npm install` runs lifecycle scripts from the attacker's `package.json`, so in the first workflow the fork author executes arbitrary code with access to `NPM_TOKEN` and a token that may have write permissions. The fix runs fork code only in `pull_request`, where secrets are withheld and the token is read-only. If privileged follow-up work is needed (commenting results), do it in a separate workflow that never executes PR code.",
    },
  ],

  internals: `### Why a commit SHA is safe and a tag is not

Git tags and branches are just named pointers that can be force-updated. A commit SHA is the hash of the commit object (tree, parents, metadata), so pointing a SHA at different content would require a hash collision. GitHub resolves \`owner/repo@<sha>\` directly to that commit. One subtlety: a SHA from a **fork** of a repository can be addressable through the parent repository's network, so confirm that pinned SHAs belong to the upstream repository's history (Dependabot and Renovate only propose upstream commits).

### What happens during keyless signing

1. cosign generates an **ephemeral key pair** in memory.
2. It sends the public key and the OIDC token to Fulcio, which verifies the token with the issuer's public keys and returns an X.509 certificate containing the identity (Subject Alternative Name = workflow ref) and extensions such as repository, commit SHA and trigger.
3. cosign signs the artefact digest, uploads the signature, certificate and digest to Rekor, and receives a signed inclusion promise with a timestamp.
4. The private key is discarded. Verification later checks that the Rekor timestamp falls within the certificate's 10-minute validity window.

### Provenance format

SLSA provenance is an **in-toto Statement**: a \`subject\` (artefact name + digest) and a \`predicate\` of type \`https://slsa.dev/provenance/v1\` containing \`buildDefinition\` (build type, external parameters such as workflow path and ref, resolved dependencies) and \`runDetails\` (builder id, invocation id). It is wrapped in a signed DSSE envelope and stored in the registry or an attestation store.`,

  mistakes: [
    {
      title: "Referencing third-party actions by tag or branch",
      explanation: "Tags and branches are mutable, so a compromised or malicious maintainer can change the code your pipeline runs, with your secrets. Pin to a full commit SHA with a version comment and automate updates.",
      wrong: { language: "yaml", code: `- uses: tj-actions/changed-files@v45` },
      right: { language: "yaml", code: `- uses: tj-actions/changed-files@<full 40-char commit sha> # v45.0.x (reviewed)` },
    },
    {
      title: "Verifying that a signature exists without checking the identity",
      explanation: "Anyone can produce a valid Sigstore signature using their own GitHub or Google identity. Always pin the expected issuer and certificate identity (repository, workflow and ref).",
      wrong: { language: "bash", code: `cosign verify ghcr.io/acme/shop@sha256:... --certificate-identity-regexp='.*' --certificate-oidc-issuer-regexp='.*'` },
      right: { language: "bash", code: `cosign verify ghcr.io/acme/shop@sha256:... \\
  --certificate-oidc-issuer=https://token.actions.githubusercontent.com \\
  --certificate-identity=https://github.com/acme/shop/.github/workflows/release.yml@refs/heads/main` },
    },
    {
      title: "Signing a mutable tag instead of a digest",
      explanation: "Signatures attach to a digest. Signing `app:1.4` resolves the tag at signing time; if the tag later moves, consumers who verify the tag may get a different image. Sign and deploy by digest.",
    },
    {
      title: "Generating the SBOM from the source tree only",
      explanation: "An SBOM derived from `package.json` misses the base image's OS packages and anything installed during the build. Generate it from the final artefact (image or bundle).",
    },
  ],

  bestPractices: [
    "Pin third-party actions to full commit SHAs with version comments, and let Dependabot/Renovate update them.",
    "Set `permissions: contents: read` by default and grant `id-token: write` / `packages: write` only to release jobs.",
    "Never execute untrusted PR code in `pull_request_target` or `workflow_run` workflows.",
    "Generate an SBOM from every released artefact and store it alongside the artefact.",
    "Sign artefacts by digest with Sigstore keyless signing and verify identity and issuer at deploy time.",
    "Publish SLSA provenance and enforce it with an admission policy in production clusters.",
    "Block vulnerable or disallowed dependencies in PRs with dependency review, and track repository posture with OpenSSF Scorecard.",
  ],

  interview: [
    {
      question: "Why pin GitHub Actions by commit SHA instead of a version tag?",
      answer: "Tags are mutable pointers; if the action's repository is compromised or the maintainer changes the tag, your pipeline silently runs new code with your token and secrets (as in the 2025 tj-actions/changed-files incident). A full commit SHA is immutable. Keep a version comment for readability and automate updates with Dependabot or Renovate.",
      level: "intermediate",
    },
    {
      question: "What is an SBOM and how is it used?",
      answer: "A Software Bill of Materials is a machine-readable inventory of all components in an artefact (names, versions, purls, licences, hashes) in SPDX or CycloneDX format. It is generated during the build and used for vulnerability response (which artefacts contain a vulnerable version?), licence compliance and customer or regulatory requirements.",
      level: "beginner",
    },
    {
      question: "How does Sigstore keyless signing work and what must the verifier check?",
      answer: "The CI job exchanges its OIDC identity token with Fulcio for a short-lived certificate binding an ephemeral public key to the workflow identity, signs the artefact digest, and records the signature in the Rekor transparency log. The verifier checks the signature, the certificate chain, the Rekor inclusion and timestamp, and, crucially, that the certificate's issuer and identity (repository, workflow, ref) match the expected values.",
      level: "advanced",
    },
    {
      question: "Explain SLSA build levels 1 to 3.",
      answer: "L1: provenance describing the build exists. L2: the build runs on a hosted platform that generates and signs the provenance, preventing tampering after the build. L3: the platform is hardened so builds are isolated and user-controlled build steps cannot access the signing material or forge provenance, preventing tampering during the build.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "find-unpinned-actions",
      title: "Workflow linter: find unpinned actions",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`findUnpinned(lines)\` that receives a workflow file as an array of lines and returns the \`uses\` references that are **not immutably pinned**, in order of appearance. Rules:

- A reference is the text after \`uses:\` up to whitespace or \`#\`, with surrounding quotes removed.
- Local actions (starting with \`./\`) are ignored.
- \`docker://\` references are pinned only if they contain \`@sha256:\` followed by 64 lowercase hex characters.
- Other references (\`owner/repo[/path]@ref\`) are pinned only if \`ref\` is exactly 40 lowercase hex characters.
- A reference without \`@\` is unpinned.`,
      requirements: ["Parse `uses:` anywhere on the line (e.g. after `- `)", "Strip quotes and trailing comments", "Ignore local actions", "Apply SHA rules for actions and digest rules for docker://"],
      input: `findUnpinned([
  "- uses: actions/checkout@v4",
  "- uses: actions/cache@0c45773b623bea8c8e75f6c82b208c3cf94ea4f9 # v4.0.2",
  "- uses: ./local",
])`,
      expectedOutput: `["actions/checkout@v4"]`,
      starter: `function findUnpinned(lines) {
  return lines
    .filter((l) => l.includes("uses:"))
    .map((l) => l.split("uses:")[1].trim())
    .filter((ref) => ref.includes("@v"));
}
`,
      hints: [
        "A regex such as `/uses:\\s*['\"]?([^\\s'\"#]+)/` captures the reference without quotes or comments.",
        "Use `/^[0-9a-f]{40}$/` for commit SHAs and `/@sha256:[0-9a-f]{64}$/` for docker digests.",
        "Split normal references on the last `@` to get the ref.",
      ],
      tests: [
        { description: "flags a tag, accepts a SHA, ignores local", call: `findUnpinned(["- uses: actions/checkout@v4", "- uses: actions/cache@0c45773b623bea8c8e75f6c82b208c3cf94ea4f9 # v4.0.2", "- uses: ./local"])`, expected: ["actions/checkout@v4"] },
        { description: "branches and missing refs are unpinned", call: `findUnpinned(["  uses: acme/deploy@main", "  uses: acme/no-ref", "  run: echo uses: nothing"])`, expected: ["acme/deploy@main", "acme/no-ref", "nothing"] },
        { description: "quoted references", call: `findUnpinned(["- uses: 'actions/setup-node@v4'", "- uses: \\"actions/setup-go@41dfa10bad2bb2ae585af6ee5bb4d7d973ad74ed\\""])`, expected: ["actions/setup-node@v4"] },
        { description: "docker references", call: `findUnpinned(["- uses: docker://alpine:3.20", "- uses: docker://alpine@sha256:" + "a".repeat(64)])`, expected: ["docker://alpine:3.20"] },
        { description: "short SHA is not enough", call: `findUnpinned(["- uses: actions/checkout@11bd719"])`, expected: ["actions/checkout@11bd719"], hidden: true },
        { description: "subdirectory actions", call: `findUnpinned(["- uses: github/codeql-action/init@v3", "- uses: github/codeql-action/analyze@" + "b".repeat(40)])`, expected: ["github/codeql-action/init@v3"], hidden: true },
      ],
      solution: `function findUnpinned(lines) {
  const SHA = /^[0-9a-f]{40}$/;
  const DIGEST = /@sha256:[0-9a-f]{64}$/;
  const result = [];
  for (const line of lines) {
    const match = line.match(/uses:\\s*['"]?([^\\s'"#]+)/);
    if (!match) continue;
    const ref = match[1];
    if (ref.startsWith("./")) continue;
    if (ref.startsWith("docker://")) {
      if (!DIGEST.test(ref)) result.push(ref);
      continue;
    }
    const at = ref.lastIndexOf("@");
    if (at === -1 || !SHA.test(ref.slice(at + 1))) result.push(ref);
  }
  return result;
}`,
      explanation: "The regex skips optional quotes and stops at whitespace, quotes or `#`, so version comments are ignored. Local actions are versioned with your repository. A full 40-hex SHA (or a 64-hex image digest) identifies content immutably; anything shorter or symbolic can be repointed. Note the linter deliberately treats `run: echo uses: nothing` as a reference: simple line-based linters have false positives, which is why real tools parse the YAML structure.",
    },
    {
      kind: "code",
      id: "vulnerable-components",
      title: "Match SBOM components against advisories",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`vulnerable(components, advisories)\`. \`components\` is an SBOM list of \`{ name, version }\` with versions in \`MAJOR.MINOR.PATCH\` form. Each advisory is \`{ name, introduced, fixed }\`: versions **>= introduced and < fixed** are vulnerable (\`fixed\` may be \`null\`, meaning no fix yet). Return the matching components as \`"name@version"\` strings, sorted alphabetically, without duplicates.`,
      requirements: ["Compare versions numerically per segment (1.10.0 > 1.9.0)", "introduced is inclusive, fixed is exclusive", "fixed null means every version >= introduced", "Sorted unique output"],
      input: `vulnerable([{ name: "xz", version: "5.6.1" }, { name: "lodash", version: "4.17.21" }], [{ name: "xz", introduced: "5.6.0", fixed: "5.6.2" }])`,
      expectedOutput: `["xz@5.6.1"]`,
      starter: `function vulnerable(components, advisories) {
  // String comparison is wrong for versions like 1.10.0 vs 1.9.0
  return components
    .filter((c) => advisories.some((a) => a.name === c.name && c.version >= a.introduced && (a.fixed === null || c.version < a.fixed)))
    .map((c) => c.name + "@" + c.version);
}
`,
      hints: [
        "Write `cmp(a, b)` that splits on `.`, converts to numbers and compares segment by segment.",
        "A component matches if `cmp(v, introduced) >= 0` and (`fixed === null` or `cmp(v, fixed) < 0`).",
        "Use a Set for uniqueness, then sort.",
      ],
      tests: [
        { description: "xz backdoor range", call: `vulnerable([{ name: "xz", version: "5.6.1" }, { name: "lodash", version: "4.17.21" }], [{ name: "xz", introduced: "5.6.0", fixed: "5.6.2" }])`, expected: ["xz@5.6.1"] },
        { description: "numeric comparison, not string", call: `vulnerable([{ name: "lib", version: "1.10.0" }, { name: "lib", version: "1.9.5" }], [{ name: "lib", introduced: "1.9.0", fixed: "1.10.0" }])`, expected: ["lib@1.9.5"] },
        { description: "no fix available", call: `vulnerable([{ name: "old", version: "3.0.0" }, { name: "old", version: "2.9.9" }], [{ name: "old", introduced: "3.0.0", fixed: null }])`, expected: ["old@3.0.0"] },
        { description: "fixed version is not vulnerable", call: `vulnerable([{ name: "a", version: "2.0.0" }], [{ name: "a", introduced: "1.0.0", fixed: "2.0.0" }])`, expected: [] },
        { description: "sorted and de-duplicated", call: `vulnerable([{ name: "z", version: "1.0.0" }, { name: "b", version: "1.2.0" }, { name: "z", version: "1.0.0" }], [{ name: "z", introduced: "0.1.0", fixed: null }, { name: "b", introduced: "1.0.0", fixed: "1.10.0" }])`, expected: ["b@1.2.0", "z@1.0.0"], hidden: true },
      ],
      solution: `function vulnerable(components, advisories) {
  const cmp = (a, b) => {
    const pa = a.split(".").map(Number);
    const pb = b.split(".").map(Number);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      const d = (pa[i] || 0) - (pb[i] || 0);
      if (d !== 0) return d;
    }
    return 0;
  };
  const hits = new Set();
  for (const c of components) {
    const affected = advisories.some(
      (a) =>
        a.name === c.name &&
        cmp(c.version, a.introduced) >= 0 &&
        (a.fixed === null || cmp(c.version, a.fixed) < 0)
    );
    if (affected) hits.add(c.name + "@" + c.version);
  }
  return [...hits].sort();
}`,
      explanation: "Lexicographic comparison ranks `\"1.10.0\"` below `\"1.9.0\"` because `\"1\" < \"9\"`, which would misclassify versions. Comparing numeric segments fixes that. The half-open range `[introduced, fixed)` is the same model used by the OSV vulnerability schema. Real ecosystems add pre-release tags and ecosystem-specific ordering rules on top.",
    },
    {
      kind: "self-check",
      id: "harden-workflow",
      title: "Harden a release workflow",
      difficulty: "hard",
      language: "yaml",
      prompt: "Harden this workflow. It publishes an npm package and a container image on every push to `main`.",
      starter: `on: [push, pull_request_target]
jobs:
  release:
    runs-on: self-hosted
    steps:
      - uses: actions/checkout@main
        with:
          ref: \${{ github.event.pull_request.head.sha }}
      - uses: docker/build-push-action@v6
        with:
          push: true
          tags: ghcr.io/acme/lib:latest
      - run: npm publish
        env:
          NODE_AUTH_TOKEN: \${{ secrets.NPM_TOKEN }}`,
      requirements: ["Remove dangerous triggers and checkouts", "Least-privilege permissions", "Pin actions", "Immutable tags, SBOM, signing and provenance"],
      hints: [
        "Releases should run only on `push` to `main` or on tags, never for pull requests.",
        "npm supports `npm publish --provenance` using the job's OIDC token.",
        "Tag images with the version or SHA and sign the digest.",
      ],
      checklist: [
        "Trigger is limited to `push` on `main` (or tags); `pull_request_target` and PR head checkout are removed",
        "Top-level `permissions: contents: read`; the job adds only `packages: write`, `id-token: write` (and `attestations: write` if attesting)",
        "Every third-party action is pinned to a 40-character SHA with a version comment",
        "Runs on a GitHub-hosted (or ephemeral) runner instead of a persistent self-hosted one",
        "Image tagged with an immutable version or commit SHA (not only `latest`) and signed by digest with cosign keyless",
        "SBOM and provenance are generated (`sbom: true`, `provenance`, `attest-build-provenance`, or `npm publish --provenance`)",
        "The publish credential is an environment secret behind a protected `release` environment (or npm trusted publishing via OIDC)",
      ],
      solution: `name: release
on:
  push:
    branches: [main]
permissions:
  contents: read
jobs:
  release:
    runs-on: ubuntu-latest
    environment: release            # protected: main only, reviewers
    permissions:
      contents: read
      packages: write
      id-token: write
      attestations: write
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2
      - uses: actions/setup-node@39370e3970a6d050c480ffad4ff0ed4d3fdee5af # v4.1.0
        with:
          node-version: 24
          registry-url: https://registry.npmjs.org
      - run: npm ci && npm test
      - run: npm publish --provenance --access public
        env:
          NODE_AUTH_TOKEN: \${{ secrets.NPM_TOKEN }}   # environment secret
      - uses: docker/login-action@74a5d142397b4f367a81961eba4e8cd7edddf772 # v3.4.0
        with:
          registry: ghcr.io
          username: \${{ github.actor }}
          password: \${{ secrets.GITHUB_TOKEN }}
      - id: build
        uses: docker/build-push-action@263435318d21b8e681c14492fe198d362a7d2c83 # v6.18.0
        with:
          push: true
          tags: ghcr.io/acme/lib:\${{ github.sha }}
          sbom: true
          provenance: mode=max
      - uses: sigstore/cosign-installer@3454372f43399081ed03b604cb2d021dabca52bb # v3.8.2
      - run: cosign sign --yes "ghcr.io/acme/lib@$DIGEST"
        env:
          DIGEST: \${{ steps.build.outputs.digest }}`,
      explanation: "The original workflow let any fork PR run code on a persistent self-hosted runner with publish secrets, used mutable action references, and pushed only a mutable `latest` tag. The hardened version releases only from `main` behind a protected environment, gives the token only the scopes it uses, pins every action immutably, publishes npm provenance, and produces a signed image with an SBOM and provenance.",
    },
  ],

  quiz: [
    {
      id: "q-mutable",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which reference to a third-party action is immutable?",
      options: ["`actions/checkout@v4`", "`actions/checkout@main`", "`actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683`", "`actions/checkout@v4.2.2`"],
      answer: 2,
      explanation: "Only a full commit SHA cannot be re-pointed. Both major and exact version tags are mutable Git tags.",
    },
    {
      id: "q-sbom-formats",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are standard SBOM formats? (Select all that apply)",
      options: ["SPDX", "CycloneDX", "SLSA", "in-toto"],
      answers: [0, 1],
      optionNotes: [null, null, "SLSA is a framework of supply-chain security levels, not an SBOM format.", "in-toto is an attestation format used for provenance, not an inventory format."],
      explanation: "SPDX (ISO/IEC 5962) and CycloneDX (OWASP, ECMA-424) are the two widely adopted SBOM standards.",
    },
    {
      id: "q-keyless",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "In Sigstore keyless signing, what replaces a long-lived private signing key?",
      options: [
        "A password stored in repository secrets",
        "An ephemeral key whose public key is bound to the CI identity by a short-lived Fulcio certificate, with the signature logged in Rekor",
        "The GitHub deploy key of the repository",
        "A hardware security module on the runner",
      ],
      answer: 1,
      explanation: "The identity (OIDC) is the root of trust; keys exist only for the signing operation and the transparency log proves when the signature was made.",
    },
    {
      id: "q-pwn",
      format: "boolean",
      category: "bug",
      difficulty: "medium",
      prompt: "It is safe to check out and run `npm install` on a fork's PR head inside a `pull_request_target` workflow as long as the workflow does not reference secrets explicitly.",
      answer: false,
      explanation: "`pull_request_target` runs with the base repository's token (potentially write-capable) and cache access; install scripts in the fork can abuse them, poison caches or read other credentials on the runner.",
    },
    {
      id: "q-slsa-level",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Which SLSA build level (number only) first requires a hosted build platform that generates and signs provenance?",
      accepted: ["2", "L2", "level 2", "build l2"],
      explanation: "Build L1 only requires that provenance exists; L2 requires a hosted platform that signs it; L3 adds hardening against tampering during the build.",
    },
  ],

  recap: [
    "Attackers target pipelines: SolarWinds, Codecov, xz-utils and tj-actions show the range.",
    "Pin third-party actions to full commit SHAs and images to digests; automate updates.",
    "Least privilege: default `contents: read`, elevate per job, no untrusted code in privileged triggers.",
    "SBOMs (SPDX, CycloneDX) inventory components so you can answer 'are we affected?'.",
    "Sigstore keyless signing binds signatures to CI identities; verify issuer and identity.",
    "SLSA provenance records how an artefact was built; levels 1–3 add signing and hardening.",
  ],

  flashcards: [
    { id: "fc-sha-pin", kind: "concept", front: "Why pin actions by SHA?", back: "Tags and branches are mutable; a full commit SHA always refers to the same code." },
    { id: "fc-sbom", kind: "definition", front: "SBOM", back: "Software Bill of Materials: machine-readable inventory of an artefact's components (SPDX or CycloneDX)." },
    { id: "fc-sigstore", kind: "concept", front: "Fulcio and Rekor", back: "Fulcio: CA issuing short-lived certs bound to OIDC identities. Rekor: append-only transparency log of signatures." },
    { id: "fc-slsa", kind: "definition", front: "SLSA build L3", back: "Hardened build platform: isolated builds, signing material inaccessible to build steps, unforgeable provenance." },
    { id: "fc-prt", kind: "mistake", front: "What is a 'pwn request'?", back: "Running a fork's PR code in a privileged trigger such as `pull_request_target`, exposing secrets and write tokens." },
  ],

  references: [
    { label: "GitHub Docs: Security hardening for GitHub Actions (using third-party actions)", url: "https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions#using-third-party-actions" },
    { label: "GitHub Docs: Using artifact attestations", url: "https://docs.github.com/en/actions/security-for-github-actions/using-artifact-attestations/using-artifact-attestations-to-establish-provenance-for-builds" },
    { label: "SLSA v1.0: Security levels", url: "https://slsa.dev/spec/v1.0/levels" },
    { label: "Sigstore documentation", url: "https://docs.sigstore.dev/" },
    { label: "CycloneDX specification", url: "https://cyclonedx.org/specification/overview/" },
    { label: "SPDX specifications", url: "https://spdx.dev/use/specifications/" },
    { label: "OpenSSF Scorecard", url: "https://scorecard.dev/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 9: DORA metrics                                                     */
/* -------------------------------------------------------------------------- */

const doraMetrics: Lesson = {
  slug: "dora-metrics",
  title: "Measuring Delivery Performance with DORA Metrics",
  level: "intermediate",
  minutes: 35,
  summary: "Measure software delivery throughput and stability with the DORA metrics, compute them from pipeline and incident data, and use them to improve the system rather than to judge individuals.",
  objectives: [
    "Define deployment frequency, change lead time, change failure rate, failed deployment recovery time and rework rate",
    "Explain why throughput and stability improve together rather than trading off",
    "Compute the metrics from deployment and incident records",
    "Avoid common measurement pitfalls such as averages, gaming and individual-level comparisons",
  ],
  keyConcepts: ["DORA", "Deployment frequency", "Change lead time", "Change failure rate", "Failed deployment recovery time", "Rework rate", "Throughput vs instability", "Median vs mean", "Goodhart's law"],

  what: `**DORA** (DevOps Research and Assessment, now part of Google Cloud) has run the largest long-term research programme on software delivery since 2014, published in the annual *State of DevOps* / *Accelerate State of DevOps* reports and the book *Accelerate* (Forsgren, Humble, Kim, 2018).

DORA's core software delivery performance metrics are:

| Metric | Question it answers | Category |
|---|---|---|
| **Deployment frequency** | How often do we deploy to production? | Throughput |
| **Change lead time** | How long from a change being committed to it running in production? | Throughput |
| **Failed deployment recovery time** (formerly *time to restore service* / MTTR) | When a deployment causes a failure, how long until service is restored? | Throughput (as of the 2024 report) |
| **Change failure rate** | What share of deployments cause a failure that needs immediate remediation? | Instability |
| **Rework rate** (added in the 2024 report) | What share of deployments are unplanned, made to fix user-facing problems? | Instability |

The original "four key metrics" are the first four.`,

  why: `"Are we getting better at delivering software?" is otherwise answered with opinions, story points or lines of code, none of which correlate with outcomes. DORA's research found that:

- These metrics predict **organisational performance** (profitability, market share, goals) and team well-being.
- **Speed and stability are not a trade-off**: the teams that deploy most often also have the lowest failure rates and fastest recovery. Small batches, automation and fast feedback improve both at once.
- The metrics are **system-level and outcome-oriented**, so they show the effect of investments such as CI, trunk-based development, test automation or deployment automation.

They give teams a shared, objective baseline and a way to check whether improvements actually work.`,

  how: `Each metric is computed from data your tooling already has:

- **Deployment frequency**: count successful production deployments per day/week from the CD system or GitHub deployments API.
- **Change lead time**: for each change (commit or PR) deployed, \`deployedAt - committedAt\` (some teams start from first commit, others from PR merge; be consistent). Report the **median**, because the distribution has a long tail.
- **Change failure rate**: deployments linked to an incident, rollback or hotfix ÷ total deployments.
- **Failed deployment recovery time**: for each failed deployment, \`restoredAt - failureStartedAt\`, reported as a median.
- **Rework rate**: unplanned remediation deployments ÷ total deployments.

Linking data is the hard part: tag deployments with commit SHAs, and link incidents to the deployment that caused them (for example a \`caused_by_deploy\` field in the incident tool). Measure per **service or team** over a rolling window (for example 30 or 90 days) and look at **trends**, not single values.`,

  subtopics: [
    {
      title: "Throughput metrics: deployment frequency and lead time",
      body: `**Deployment frequency** reflects batch size: teams that deploy many times per day ship small changes that are easy to review, test and roll back. Low frequency usually means large, risky batches and manual steps.

**Change lead time** measures the delivery pipeline from commit to production: review wait time, CI duration, queueing for release trains, manual approvals and deploy duration. Breaking it into stages (coding → review → CI → waiting → deploy) shows where time goes; review waiting time and batching for scheduled releases are often the largest parts.

The 2023 report described its *elite* cluster as deploying on demand (multiple times per day) with lead times under one day. Thresholds change between annual reports, so compare against the current report and, more importantly, against your own trend.`,
    },
    {
      title: "Stability metrics: change failure rate, recovery time and rework",
      body: `**Change failure rate** counts deployments that cause degraded service and need remediation (rollback, hotfix, patch, flag off). It does not count failures caught in CI before production; those are the pipeline doing its job.

**Failed deployment recovery time** was renamed from "time to restore service" (MTTR) in the 2023 report to focus on failures caused by changes, rather than all incidents such as hardware outages, which the delivery process does not control. It rewards fast detection (monitoring, canary analysis) and fast mitigation (rollback, kill switches).

**Rework rate**, introduced in 2024, counts unplanned deployments made to fix user-visible defects, capturing instability that does not show up as a formal incident.`,
    },
    {
      title: "Using metrics well (and badly)",
      body: `**Goodhart's law**: "when a measure becomes a target, it ceases to be a good measure." If deployment frequency becomes a target, teams can split deployments artificially; if change failure rate is punished, incidents stop being reported.

Guidelines from DORA:

- Measure **teams and services**, never individuals.
- Use metrics for **learning and improvement**, not rankings or performance reviews.
- Look at all metrics together: throughput without stability (or the reverse) is misleading.
- Prefer **medians and distributions** over means; one 30-day-old PR can dominate an average.
- Combine with the **capabilities** that drive them (continuous integration, trunk-based development, loosely coupled architecture, test and deployment automation, observability, generative culture).

DORA's free *Quick Check* (dora.dev) benchmarks a team against the current report.`,
    },
  ],

  syntax: {
    body: "Recording deployments with the GitHub Deployments API from a workflow makes deployment frequency and lead time computable later. Environments do this automatically for jobs that declare `environment:`.",
    code: {
      language: "bash",
      code: `# List the latest production deployments of a repository (newest first)
gh api "repos/acme/shop/deployments?environment=production&per_page=100" \\
  --jq '.[] | {sha: .sha, created_at: .created_at}'

# Commit time of a deployed SHA (lead time = deployment created_at - commit time)
gh api repos/acme/shop/commits/9f2c1ab --jq '.commit.committer.date'

# Statuses of a deployment (success / failure / inactive)
gh api repos/acme/shop/deployments/123456789/statuses --jq '.[0].state'`,
    },
  },

  examples: [
    {
      id: "dora-basic",
      title: "Computing the four key metrics for one month",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const days = 30;
const deployments = [
  { leadHours: 5, failed: false },
  { leadHours: 20, failed: true, recoveryMinutes: 45 },
  { leadHours: 3, failed: false },
  { leadHours: 8, failed: false },
  { leadHours: 50, failed: true, recoveryMinutes: 15 },
  { leadHours: 4, failed: false },
  { leadHours: 6, failed: false },
  { leadHours: 2, failed: false },
];

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

const failures = deployments.filter((d) => d.failed);
console.log("deployment frequency: " + (deployments.length / days).toFixed(2) + " per day");
console.log("median lead time: " + median(deployments.map((d) => d.leadHours)) + " h");
console.log("change failure rate: " + (failures.length / deployments.length) * 100 + "%");
console.log("median recovery time: " + median(failures.map((d) => d.recoveryMinutes)) + " min");`,
      expectedOutput: `deployment frequency: 0.27 per day
median lead time: 5.5 h
change failure rate: 25%
median recovery time: 30 min`,
      explanation: "Eight deployments in 30 days is roughly two per week. The median lead time (5.5 h) ignores the 50-hour outlier that would pull a mean up to 12.25 h. Two of eight deployments caused failures (25%), and they were restored in 45 and 15 minutes (median 30). The next step would be investigating why a quarter of changes fail: perhaps missing tests or large batches.",
    },
    {
      id: "batch-size",
      title: "Why smaller batches improve both throughput and stability",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// 40 changes per month. Each change independently has a 3% chance of
// introducing a production defect. Compare monthly releases with daily ones.
const changes = 40;
const defectRate = 0.03;

for (const deploys of [1, 20]) {
  const perDeploy = changes / deploys;
  const pDeployFails = 1 - Math.pow(1 - defectRate, perDeploy);
  const avgWaitDays = 30 / deploys / 2; // a change waits half an interval on average
  console.log(
    deploys + " deploy(s)/month: " + perDeploy + " changes each, " +
    (pDeployFails * 100).toFixed(1) + "% of deploys fail, " +
    "average wait " + avgWaitDays + " days"
  );
}`,
      expectedOutput: `1 deploy(s)/month: 40 changes each, 70.4% of deploys fail, average wait 15 days
20 deploy(s)/month: 2 changes each, 5.9% of deploys fail, average wait 0.75 days`,
      explanation: "With one big release, most releases contain at least one defect, and when one fails you must search 40 changes for the cause. With small, frequent deploys each one rarely fails, the culprit is one of two changes, and lead time drops from about two weeks to under a day. This simplified model illustrates DORA's finding that throughput and stability improve together.",
    },
    {
      id: "lead-time-stages",
      title: "Breaking lead time into stages to find the bottleneck",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Timestamps (hours since first commit) for three PRs
const prs = [
  { firstCommit: 0, prOpened: 2, approved: 26, merged: 27, deployed: 30 },
  { firstCommit: 0, prOpened: 1, approved: 4, merged: 4.5, deployed: 7 },
  { firstCommit: 0, prOpened: 6, approved: 54, merged: 55, deployed: 58 },
];

const stages = {
  coding: (p) => p.prOpened - p.firstCommit,
  "waiting for review": (p) => p.approved - p.prOpened,
  "merge after approval": (p) => p.merged - p.approved,
  "CI + deploy": (p) => p.deployed - p.merged,
};

for (const [name, fn] of Object.entries(stages)) {
  const total = prs.reduce((sum, p) => sum + fn(p), 0);
  console.log(name.padEnd(21) + (total / prs.length).toFixed(1) + " h average");
}`,
      expectedOutput: `coding               3.0 h average
waiting for review   25.0 h average
merge after approval 0.8 h average
CI + deploy          2.8 h average`,
      explanation: "The pipeline (CI + deploy) is not the bottleneck: changes spend most of their lead time waiting for review. Speeding up CI would barely help; smaller PRs, review SLAs or pairing would. Measuring stages turns a single DORA number into an actionable improvement.",
    },
    {
      id: "four-keys-sql",
      title: "Real-world: change failure rate in SQL",
      level: "real-world",
      language: "sql",
      code: `-- deployments(id, service, sha, deployed_at)
-- incidents(id, caused_by_deployment_id, started_at, restored_at)
SELECT
  d.service,
  COUNT(*)                                             AS deployments,
  COUNT(i.id)                                          AS failed_deployments,
  ROUND(100.0 * COUNT(i.id) / COUNT(*), 1)             AS change_failure_rate_pct,
  percentile_cont(0.5) WITHIN GROUP (
    ORDER BY EXTRACT(EPOCH FROM (i.restored_at - i.started_at)) / 60
  )                                                    AS median_recovery_minutes
FROM deployments d
LEFT JOIN incidents i ON i.caused_by_deployment_id = d.id
WHERE d.deployed_at >= now() - interval '90 days'
GROUP BY d.service
ORDER BY change_failure_rate_pct DESC;`,
      explanation: "The query depends on one crucial piece of data hygiene: incidents must record which deployment caused them. The median uses `percentile_cont` because recovery times are heavily skewed. If one deployment caused two incidents, it would be counted twice here; production versions de-duplicate with `COUNT(DISTINCT ...)`. Google's open-source *Four Keys* project used the same approach with BigQuery.",
    },
  ],

  internals: `### Where the data comes from

| Metric | Source events |
|---|---|
| Deployment frequency | CD system or Git host deployment records (\`deployment\`, \`deployment_status\` webhooks) |
| Change lead time | Commit timestamps + the deployment that first included each commit |
| Change failure rate | Incident/rollback records linked to deployments |
| Recovery time | Incident start and resolution timestamps |
| Rework rate | Deployments labelled as unplanned fixes (hotfix branches, incident links) |

### Computing lead time per commit

A deployment of SHA \`X\` releases every commit reachable from \`X\` but not from the previously deployed SHA (\`git log PREV..X\`). Each of those commits gets lead time \`deploy_time - commit_time\`. Using only the head commit of each deployment underestimates lead time for batched releases.

### Why medians

Lead time and recovery distributions are right-skewed: most changes are fast, a few take weeks. The mean is dominated by outliers and jumps around; the median (and p90 for tails) is stable and representative.`,

  mistakes: [
    {
      title: "Using means for lead time and recovery time",
      explanation: "One forgotten 40-day branch can triple the average. Report the median (and perhaps p90) instead.",
      wrong: { language: "javascript", code: `const leadTime = times.reduce((a, b) => a + b, 0) / times.length;` },
      right: { language: "javascript", code: `const sorted = [...times].sort((a, b) => a - b);
const mid = Math.floor(sorted.length / 2);
const leadTime = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;` },
    },
    {
      title: "Ranking individuals or making metrics targets",
      explanation: "DORA metrics describe a team's delivery system. Using them for individual performance reviews or hard targets leads to gaming (splitting deploys, hiding incidents) and destroys their value.",
    },
    {
      title: "Counting CI failures as change failures",
      explanation: "Change failure rate is about failures in **production** that require remediation. A red build that blocks a bad change is a success of the pipeline, not a failed change.",
    },
    {
      title: "Optimising one metric in isolation",
      explanation: "Pushing deployment frequency up while ignoring change failure rate, or freezing deployments to reduce failures, misses the point: the metrics are designed to be read together.",
    },
  ],

  bestPractices: [
    "Automate collection from deployment and incident tools; manual spreadsheets go stale.",
    "Link every incident to the deployment that caused it, and every deployment to its commits.",
    "Report medians over a rolling window per service or team and watch trends.",
    "Read throughput and stability metrics together; improve the capabilities (CI, small batches, automation) that drive them.",
    "Break lead time into stages to find the real bottleneck before investing.",
    "Use the metrics for team learning and retrospectives, never for individual evaluation.",
  ],

  interview: [
    {
      question: "What are the DORA metrics?",
      answer: "Deployment frequency, change lead time (commit to production), change failure rate (share of deployments causing failures needing remediation) and failed deployment recovery time (previously time to restore service). Since the 2024 report DORA also tracks rework rate, and groups the metrics into throughput (lead time, deployment frequency, recovery time) and instability (change failure rate, rework rate).",
      level: "beginner",
    },
    {
      question: "Isn't there a trade-off between deploying faster and staying stable?",
      answer: "DORA's data consistently shows the opposite: high performers are better on both. Frequent deployments mean small batches, which are easier to test, review, diagnose and roll back, and the automation required to deploy often also makes recovery fast.",
      level: "intermediate",
    },
    {
      question: "Your change failure rate is 30%. How would you investigate and improve it?",
      answer: "Classify the failed deployments: which services, what root causes (missing tests, config errors, migrations, dependency upgrades), batch sizes. Then improve the relevant capabilities: tests at the right pyramid level, smaller changes, canary analysis to catch issues before full rollout, feature flags, safer migration practices, config validation in CI. Track the rate per service over time to confirm improvements.",
      level: "advanced",
    },
    {
      question: "Why median rather than mean for lead time?",
      answer: "Lead time is right-skewed: a few very slow changes would dominate the mean and make it volatile. The median reflects a typical change and is robust to outliers; p90 can be added to watch the tail.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "dora-calculator",
      title: "DORA metrics calculator",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`doraMetrics(deployments, days)\`. Each deployment is \`{ leadHours, failed, recoveryMinutes }\` (\`recoveryMinutes\` is present only when \`failed\` is true). Return:

\`\`\`js
{
  deploysPerDay,          // deployments / days, rounded to 2 decimals
  medianLeadHours,        // median of leadHours (null if no deployments)
  changeFailureRate,      // failed / total * 100, rounded to 1 decimal (0 if no deployments)
  medianRecoveryMinutes,  // median of recoveryMinutes of failed deployments (null if none)
}
\`\`\`

For an even count, the median is the average of the two middle values. Round with \`Math.round(x * 100) / 100\` (or \`* 10 / 10\`).`,
      requirements: ["Medians, not means", "Correct rounding", "Handle empty inputs", "Do not mutate the input"],
      input: `doraMetrics([
  { leadHours: 4, failed: false },
  { leadHours: 10, failed: true, recoveryMinutes: 30 },
  { leadHours: 2, failed: false },
], 7)`,
      expectedOutput: `{ deploysPerDay: 0.43, medianLeadHours: 4, changeFailureRate: 33.3, medianRecoveryMinutes: 30 }`,
      starter: `function doraMetrics(deployments, days) {
  const n = deployments.length;
  const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
  return {
    deploysPerDay: n / days,
    medianLeadHours: mean(deployments.map((d) => d.leadHours)),
    changeFailureRate: deployments.filter((d) => d.failed).length / n,
    medianRecoveryMinutes: null,
  };
}
`,
      hints: [
        "Write `median(xs)` that sorts a copy numerically and returns null for an empty list.",
        "changeFailureRate = Math.round((failed / n) * 1000) / 10.",
        "Filter failed deployments before computing the recovery median.",
      ],
      tests: [
        { description: "basic metrics", call: `doraMetrics([{ leadHours: 4, failed: false }, { leadHours: 10, failed: true, recoveryMinutes: 30 }, { leadHours: 2, failed: false }], 7)`, expected: { deploysPerDay: 0.43, medianLeadHours: 4, changeFailureRate: 33.3, medianRecoveryMinutes: 30 } },
        { description: "even count medians", call: `doraMetrics([{ leadHours: 1, failed: true, recoveryMinutes: 10 }, { leadHours: 3, failed: false }, { leadHours: 8, failed: true, recoveryMinutes: 50 }, { leadHours: 100, failed: false }], 2)`, expected: { deploysPerDay: 2, medianLeadHours: 5.5, changeFailureRate: 50, medianRecoveryMinutes: 30 } },
        { description: "no failures", call: `doraMetrics([{ leadHours: 6, failed: false }], 30)`, expected: { deploysPerDay: 0.03, medianLeadHours: 6, changeFailureRate: 0, medianRecoveryMinutes: null } },
        { description: "no deployments", call: `doraMetrics([], 30)`, expected: { deploysPerDay: 0, medianLeadHours: null, changeFailureRate: 0, medianRecoveryMinutes: null }, hidden: true },
        { description: "does not mutate input order", call: `(() => { const d = [{ leadHours: 9, failed: false }, { leadHours: 1, failed: false }]; doraMetrics(d, 1); return d[0].leadHours; })()`, expected: 9, hidden: true },
      ],
      solution: `function doraMetrics(deployments, days) {
  const median = (xs) => {
    if (xs.length === 0) return null;
    const s = [...xs].sort((a, b) => a - b);
    const mid = Math.floor(s.length / 2);
    return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
  };
  const n = deployments.length;
  const failed = deployments.filter((d) => d.failed);
  return {
    deploysPerDay: Math.round((n / days) * 100) / 100,
    medianLeadHours: median(deployments.map((d) => d.leadHours)),
    changeFailureRate: n === 0 ? 0 : Math.round((failed.length / n) * 1000) / 10,
    medianRecoveryMinutes: median(failed.map((d) => d.recoveryMinutes)),
  };
}`,
      explanation: "The median function sorts a copy (so the input is untouched) and handles both odd and even counts. Change failure rate is a percentage of deployments, so dividing failed by total and scaling by 100 gives 33.3 for one in three. Returning `null` rather than `0` for medians of empty sets avoids claiming a recovery time of zero when nothing failed.",
    },
    {
      kind: "code",
      id: "commit-lead-times",
      title: "Lead time per commit from deployment history",
      difficulty: "hard",
      language: "javascript",
      prompt: `Commits are released in batches. Write \`commitLeadTimes(commits, deployments)\`:

- \`commits\`: array of \`{ sha, committedAt }\` in **commit order** (oldest first); \`committedAt\` is in hours.
- \`deployments\`: array of \`{ sha, deployedAt }\` in time order; deploying a SHA releases that commit **and every earlier commit not yet released**.

Return an object mapping each **released** commit SHA to its lead time (\`deployedAt - committedAt\`). Commits never released are omitted. Ignore deployments of SHAs that are already released (redeploys/rollbacks).`,
      requirements: ["A deployment releases all earlier unreleased commits", "Lead time uses the first deployment that released the commit", "Unreleased commits are omitted", "Redeploys of older SHAs do not change lead times"],
      input: `commitLeadTimes(
  [{ sha: "a", committedAt: 0 }, { sha: "b", committedAt: 2 }, { sha: "c", committedAt: 5 }],
  [{ sha: "b", deployedAt: 6 }]
)`,
      expectedOutput: `{ a: 6, b: 4 }`,
      starter: `function commitLeadTimes(commits, deployments) {
  const result = {};
  for (const d of deployments) {
    const c = commits.find((c) => c.sha === d.sha);
    if (c) result[c.sha] = d.deployedAt - c.committedAt;
  }
  return result;
}
`,
      hints: [
        "Keep an index `releasedUpTo` of the last released commit position (start at -1).",
        "For each deployment, find the commit index of its SHA; if it is greater than `releasedUpTo`, release every commit in between.",
        "Unknown SHAs or indexes <= `releasedUpTo` are ignored.",
      ],
      tests: [
        { description: "batch release", call: `commitLeadTimes([{ sha: "a", committedAt: 0 }, { sha: "b", committedAt: 2 }, { sha: "c", committedAt: 5 }], [{ sha: "b", deployedAt: 6 }])`, expected: { a: 6, b: 4 } },
        { description: "two deployments", call: `commitLeadTimes([{ sha: "a", committedAt: 0 }, { sha: "b", committedAt: 2 }, { sha: "c", committedAt: 5 }], [{ sha: "a", deployedAt: 1 }, { sha: "c", deployedAt: 9 }])`, expected: { a: 1, b: 7, c: 4 } },
        { description: "redeploy of an old sha is ignored", call: `commitLeadTimes([{ sha: "a", committedAt: 0 }, { sha: "b", committedAt: 1 }], [{ sha: "b", deployedAt: 3 }, { sha: "a", deployedAt: 10 }])`, expected: { a: 3, b: 2 } },
        { description: "nothing deployed", call: `commitLeadTimes([{ sha: "a", committedAt: 0 }], [])`, expected: {}, hidden: true },
      ],
      solution: `function commitLeadTimes(commits, deployments) {
  const result = {};
  let releasedUpTo = -1;
  for (const d of deployments) {
    const index = commits.findIndex((c) => c.sha === d.sha);
    if (index <= releasedUpTo) continue; // unknown sha (-1) or already released
    for (let i = releasedUpTo + 1; i <= index; i++) {
      result[commits[i].sha] = d.deployedAt - commits[i].committedAt;
    }
    releasedUpTo = index;
  }
  return result;
}`,
      explanation: "This mirrors `git log PREV..DEPLOYED`: a deployment releases everything between the previously released commit and the deployed one. Commit `a` in the first test waited for `b`'s deployment, so its lead time (6 h) is longer than `b`'s (4 h): batching inflates lead time for early commits. Measuring only the deployed head commit would hide that.",
    },
    {
      kind: "self-check",
      id: "dora-dashboard-plan",
      title: "Design a DORA measurement plan",
      difficulty: "medium",
      language: "text",
      prompt: "Your organisation (12 teams, GitHub Actions, Kubernetes, PagerDuty for incidents) wants DORA metrics. Describe what data you would collect, how you would link it, how each metric is computed, how results are presented and what you would explicitly not do with them.",
      requirements: ["Data sources per metric", "Linking strategy", "Computation details", "Usage guidelines"],
      hints: ["Which system knows when a deployment to production happened?", "How will an incident know which deployment caused it?"],
      checklist: [
        "Deployments come from GitHub environments/deployments (or the CD tool), recorded with service, SHA and timestamp",
        "Lead time is computed per commit (commits between previous and current deployed SHA), reported as a median",
        "Incidents carry a field linking them to the causing deployment; change failure rate = linked deployments / all deployments",
        "Recovery time uses incident start and resolution timestamps for deployment-caused incidents, reported as a median",
        "Metrics are shown per team/service over rolling windows with trends",
        "The plan states metrics are not used for individual performance evaluation or as hard targets",
      ],
      solution: `Data: (1) GitHub deployment events for environment "production" (service, sha, created_at, status) exported nightly; (2) git history per repo; (3) PagerDuty incidents with a required custom field "caused_by_deployment" filled during the post-incident review; (4) deployments labelled "hotfix" for rework rate.
Computation (per service, 30- and 90-day windows):
- Deployment frequency = successful production deployments / days.
- Lead time = for each deployment, commits in PREV_SHA..SHA, deployed_at - committed_at; median and p90.
- Change failure rate = deployments with >= 1 linked incident / deployments.
- Recovery time = median(resolved_at - started_at) over linked incidents.
- Rework rate = hotfix deployments / deployments.
Presentation: one dashboard per team with trends and stage breakdown of lead time; reviewed in monthly retrospectives alongside improvement experiments.
Not done: no individual metrics, no cross-team league tables, no bonus targets; metrics are inputs to conversations about capabilities (CI speed, review latency, test coverage).`,
      explanation: "Reliable DORA metrics depend on linking deployments to commits and incidents to deployments; everything else is arithmetic. Presenting trends per team and using them in retrospectives keeps the metrics a learning tool rather than a target to game.",
    },
  ],

  quiz: [
    {
      id: "q-dora-four",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "Which are among DORA's original four key metrics? (Select all that apply)",
      options: ["Deployment frequency", "Lead time for changes", "Lines of code per developer", "Change failure rate", "Time to restore service"],
      answers: [0, 1, 3, 4],
      explanation: "Lines of code is not a DORA metric. Time to restore service has since been renamed failed deployment recovery time.",
    },
    {
      id: "q-tradeoff",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "DORA research shows that teams must choose between high deployment frequency and low change failure rate.",
      answer: false,
      explanation: "High performers excel at both; small batches and automation improve throughput and stability together.",
    },
    {
      id: "q-median-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is the median lead time (hours) for these deployments: `[2, 3, 4, 5, 200]`?",
      options: ["4", "42.8", "3.5", "200"],
      answer: 0,
      optionNotes: [null, "That is the mean, dominated by the 200-hour outlier.", "That would be the median of four values.", "That is the maximum."],
      explanation: "Sorted, the middle of five values is 4. The mean (42.8) is distorted by one outlier, which is why DORA metrics use medians.",
    },
    {
      id: "q-cfr-scenario",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Last month: 50 production deployments; 4 caused incidents requiring rollback; CI blocked 12 bad changes before deployment. What is the change failure rate?",
      options: ["8%", "24%", "32%", "16/62 ≈ 26%"],
      answer: 0,
      explanation: "4 / 50 = 8%. Changes blocked by CI never reached production, so they are not change failures.",
    },
    {
      id: "q-renamed",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "DORA renamed 'time to restore service' to 'failed ______ recovery time'. Fill the missing word.",
      accepted: ["deployment"],
      explanation: "The 2023 report adopted 'failed deployment recovery time' to focus on recovery from change-caused failures.",
    },
  ],

  recap: [
    "DORA metrics: deployment frequency, change lead time, change failure rate, failed deployment recovery time, plus rework rate since 2024.",
    "Throughput and stability improve together through small batches and automation.",
    "Compute from deployment, commit and incident data; linking them is the hard part.",
    "Use medians, rolling windows and trends per team or service.",
    "Break lead time into stages to find the bottleneck.",
    "Never use DORA metrics to rank individuals or as hard targets (Goodhart's law).",
  ],

  flashcards: [
    { id: "fc-dora-four", kind: "definition", front: "The original four DORA key metrics", back: "Deployment frequency, lead time for changes, change failure rate, time to restore service (now failed deployment recovery time)." },
    { id: "fc-cfr", kind: "definition", front: "Change failure rate", back: "Percentage of production deployments that cause a failure requiring remediation (rollback, hotfix, flag off)." },
    { id: "fc-lead-time", kind: "definition", front: "Change lead time", back: "Time from a change being committed to it running successfully in production." },
    { id: "fc-median", kind: "mistake", front: "Why not report mean lead time?", back: "Lead times are skewed; a few outliers dominate the mean. Use the median (and p90)." },
    { id: "fc-goodhart", kind: "interview", front: "Goodhart's law and DORA", back: "When a metric becomes a target it gets gamed; use DORA metrics for team learning, not targets or individual reviews." },
  ],

  references: [
    { label: "DORA: Software delivery performance metrics", url: "https://dora.dev/guides/dora-metrics-four-keys/" },
    { label: "DORA Research and State of DevOps reports", url: "https://dora.dev/research/" },
    { label: "DORA Quick Check", url: "https://dora.dev/quickcheck/" },
    { label: "GitHub Docs: REST API for deployments", url: "https://docs.github.com/en/rest/deployments/deployments" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                     */
/* -------------------------------------------------------------------------- */

const securityAndMetrics: Module = {
  slug: "security-and-metrics",
  title: "Supply-Chain Security and Delivery Metrics",
  level: "advanced",
  introduction: "A mature delivery pipeline must be trustworthy and measurable. This module hardens the pipeline against supply-chain attacks (pinning, least privilege, SBOMs, signing and SLSA provenance) and then measures delivery performance with the DORA metrics, so you can prove that changes to your process actually help.",
  objectives: [
    "Identify and mitigate supply-chain risks in CI/CD pipelines",
    "Produce SBOMs, signatures and provenance for released artefacts",
    "Verify artefact identity before deployment",
    "Compute and interpret DORA metrics from real delivery data",
  ],
  lessons: [supplyChainSecurity, doraMetrics],
  quiz: [
    {
      id: "m4-tag-attack",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A popular action's `v3` tag was moved to a malicious commit. Which of your workflows are protected?",
      options: ["Those using `@v3`", "Those using `@v3.2.1`", "Those using a full commit SHA of a known-good commit", "Those using `@main`"],
      answer: 2,
      explanation: "Every tag and branch can be moved. Only workflows pinned to a full SHA keep running the reviewed code.",
    },
    {
      id: "m4-verify",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "What makes a Sigstore signature verification meaningful?",
      options: [
        "Checking that any signature exists",
        "Checking the signature, its transparency-log entry and that the certificate identity and issuer match the expected workflow",
        "Checking the image tag name",
        "Checking that the image was pushed recently",
      ],
      answer: 1,
      explanation: "Anyone can sign with their own identity; trust comes from matching the identity to the expected repository and workflow.",
    },
    {
      id: "m4-cfr",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "20 deployments, 3 of which required a rollback. Change failure rate?",
      options: ["3%", "15%", "20%", "85%"],
      answer: 1,
      explanation: "3 / 20 = 0.15 = 15%.",
    },
    {
      id: "m4-sbom-use",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "An SBOM generated from the final container image can reveal vulnerable OS packages that are not listed in `package.json`.",
      answer: true,
      explanation: "Image SBOMs include base-image OS packages and anything installed during the build, not only application dependencies.",
    },
    {
      id: "m4-metric-misuse",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which uses of DORA metrics are likely to backfire? (Select all that apply)",
      options: [
        "Ranking individual engineers by deployment count",
        "Tracking a team's median lead time trend in retrospectives",
        "Bonuses tied to a change failure rate below 5%",
        "Breaking lead time into stages to find bottlenecks",
      ],
      answers: [0, 2],
      explanation: "Individual rankings and incentive targets invite gaming (splitting deploys, hiding incidents). Team-level trends and stage analysis support improvement.",
    },
  ],
  assignment: {
    title: "Secure and measure your release pipeline",
    brief: "Harden an existing release workflow against supply-chain attacks and add a small DORA metrics report built from your repository's deployment history.",
    requirements: [
      "Pin every third-party action by full SHA and configure Dependabot to update them",
      "Set least-privilege `permissions` on every workflow and job",
      "Generate an SBOM and build provenance for the release artefact and sign it keylessly",
      "Add a verification step (or admission policy) that rejects artefacts not signed by your release workflow",
      "Write a script that reads deployments and incidents (real or sample data) and prints the DORA metrics using medians",
    ],
    acceptanceCriteria: [
      "A linter step fails the build if a workflow references an action by tag or branch",
      "`cosign verify` (or `gh attestation verify`) succeeds for released artefacts with a pinned identity and fails for an image built locally",
      "The SBOM is attached to the release and lists both application and OS packages",
      "The metrics script handles even/odd counts, no failures and no deployments correctly",
    ],
    stretchGoals: [
      "Run OpenSSF Scorecard on the repository and fix the top three findings",
      "Break lead time into review wait, CI and deploy stages and present a 90-day trend",
    ],
  },
  summary: [
    "Pipelines are high-value targets; pin dependencies immutably and apply least privilege.",
    "SBOMs inventory components, signatures prove who built an artefact, provenance proves how.",
    "SLSA levels describe increasingly tamper-resistant build platforms.",
    "DORA metrics measure throughput and stability of delivery; they improve together.",
    "Use medians, trends and team-level views; never turn metrics into individual targets.",
  ],
};

export default securityAndMetrics;
