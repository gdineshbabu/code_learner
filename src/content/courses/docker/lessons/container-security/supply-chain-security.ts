import type { Lesson } from "@/types/content";

const supplyChainSecurity: Lesson = {
  slug: "supply-chain-security",
  title: "Image Supply-Chain Security: SBOMs, Provenance, Signing and Verification",
  level: "advanced",
  minutes: 45,
  summary: "Prove what is inside an image and where it came from: generate SBOMs with BuildKit and Syft, attach SLSA provenance, sign images by digest with Sigstore cosign (keyless) or Notation, verify identities before deploy, and use VEX to keep scanner results honest.",
  objectives: [
    "Explain the supply-chain questions that scanning alone cannot answer: what is in the image, who built it, from which source and how",
    "Generate SBOMs and provenance attestations with BuildKit and inspect them in a registry",
    "Sign images by digest with cosign keyless signing and explain the roles of OIDC, Fulcio and Rekor",
    "Write verification policies that pin the signer identity and issuer, and enforce them before deployment",
    "Use VEX statements and SBOM diffs to triage vulnerabilities and review dependency changes",
  ],
  keyConcepts: ["Software supply chain", "SBOM (SPDX, CycloneDX)", "BuildKit attestations", "in-toto statement", "SLSA provenance and build levels", "Image digest", "Sigstore cosign", "Keyless signing (Fulcio, Rekor)", "Certificate identity and OIDC issuer", "Notation / Notary Project", "OCI referrers", "VEX", "Admission enforcement"],

  what: `The [scanning lesson](/learn/docker/production-images/image-size-and-security) answers "does this image contain known-vulnerable packages *today*?". **Supply-chain security** answers the questions around it:

- **What is in it?** A **Software Bill of Materials (SBOM)** lists every OS package and library with versions and licences, in a standard format (SPDX or CycloneDX).
- **Where did it come from?** **Provenance** is a signed record of how the image was built: source repository and commit, build workflow, builder, base image digests and build arguments. The SLSA framework defines its format and trust levels.
- **Has it been tampered with, and who vouches for it?** A **signature** over the image **digest** binds a verifiable identity (a CI workflow, a release key) to exactly those bytes.
- **Is it allowed to run?** **Verification policies** check signatures and attestations before an image is deployed.

SBOMs, provenance and signatures travel with the image in the registry as **attestations** and **OCI referrers** attached to its digest.`,

  why: `Attackers increasingly target the path from source to production rather than the running app: a compromised CI token pushes a backdoored image under a legitimate tag (the Codecov and SolarWinds incidents were build-pipeline compromises), a typosquatted base image slips into a Dockerfile, or a registry account is taken over. A vulnerability scan passes on all of these, because the malicious code is not a known CVE.

When the next Log4Shell-style vulnerability is announced, the first question is "which of our 400 images contain this library?". With SBOMs stored next to every image you answer with a query in minutes; without them you rebuild and rescan everything. Regulations and customers now ask for it too: US federal software procurement (Executive Order 14028) and the EU Cyber Resilience Act both push SBOMs and provenance.`,

  how: `1. **Build** with BuildKit. Buildx attaches a minimal **provenance** attestation by default when it pushes; \`--provenance=mode=max\` records more detail and \`--sbom=true\` runs a Syft-based scanner over the final image filesystem to produce an SPDX SBOM.
2. BuildKit wraps each document in an **in-toto statement** (subject = the image's digest, predicate = SBOM or SLSA provenance) and stores it as an extra **attestation manifest** inside the image index, pushed together with the image.
3. **Sign** the digest. With **cosign keyless** signing, the CI job proves its identity with an OIDC token; Sigstore's **Fulcio** CA issues a short-lived (10-minute) certificate embedding that identity (for GitHub Actions, the workflow file and ref); cosign signs the digest with an ephemeral key and records the signature in the public **Rekor** transparency log. No long-lived private key exists to steal.
4. **Verify** before deploy: \`cosign verify\` checks the certificate chain to Fulcio's root, the Rekor inclusion proof, and that the certificate's **identity** and **OIDC issuer** match your policy. The same works for attestations (\`cosign verify-attestation\`).
5. **Enforce**: deployment pipelines or a Kubernetes admission controller (Kyverno, Sigstore policy-controller) refuse images that fail verification.`,

  subtopics: [
    {
      title: "SBOMs: formats, generation and use",
      body: `Two formats dominate: **SPDX** (Linux Foundation, ISO/IEC 5962) and **CycloneDX** (OWASP). Both list components with a **purl** (package URL, e.g. \`pkg:npm/express@5.1.0\`, \`pkg:deb/debian/openssl@3.0.15-1~deb12u1\`), version, licence and relationships.

Generate them at build time, from the final image, so the SBOM matches what ships:

\`\`\`bash
# BuildKit: SPDX SBOM attached to the pushed image
docker buildx build --sbom=true --provenance=mode=max -t ghcr.io/acme/api:2.4.1 --push .

# Standalone tools work on any existing image
syft ghcr.io/acme/api:2.4.1 -o cyclonedx-json=sbom.cdx.json
docker scout sbom --format spdx --output sbom.spdx.json ghcr.io/acme/api:2.4.1
\`\`\`

An SBOM is an **inventory**, not a verdict. Feed it to scanners later without pulling the image again (\`grype sbom:./sbom.cdx.json\`, \`trivy sbom sbom.cdx.json\`), store it in a dependency-tracking system (OWASP Dependency-Track, GUAC) to answer "where is library X?", and diff SBOMs between releases in code review to spot unexpected new dependencies.

> [!NOTE]
> An SBOM only lists what the scanner can detect: packages from package managers and language lockfiles or build metadata. A binary copied in with \`curl\` and no metadata is invisible, which is one more reason to install software through package managers in your Dockerfile.`,
    },
    {
      title: "Provenance and SLSA build levels",
      body: `**SLSA** (Supply-chain Levels for Software Artifacts, v1.0) defines **build levels** for how trustworthy provenance is:

| Level | Requirement | What it protects against |
|---|---|---|
| Build L1 | Provenance exists, describing how the artefact was built | Mistakes; enables debugging and inventory |
| Build L2 | Provenance is **signed** by a hosted build platform | Tampering after the build |
| Build L3 | The build platform is **hardened**: builds are isolated from each other and the signing material is out of reach of user-defined build steps | Tampering during the build, compromised build scripts |

BuildKit's provenance (\`https://slsa.dev/provenance/v0.2\` or v1 predicate) records the build definition: frontend, Dockerfile, build args, materials (base images **by digest**, Git source and commit) and, in \`mode=max\`, the full build steps. On its own it is **unsigned** (L1). Signing it in CI, for example with \`actions/attest-build-provenance\` on GitHub-hosted runners or the SLSA GitHub generator, gets you towards L2/L3.

\`\`\`bash
docker buildx imagetools inspect ghcr.io/acme/api:2.4.1 --format '{{ json .Provenance }}'
docker buildx imagetools inspect ghcr.io/acme/api:2.4.1 --format '{{ json .SBOM }}'
\`\`\`

> [!WARNING]
> \`mode=max\` includes build arguments in the provenance. Never pass secrets as \`--build-arg\`; use BuildKit secret mounts (covered in the multi-stage builds lesson), which are not recorded.`,
    },
    {
      title: "Signing images with Sigstore cosign",
      body: `Always sign and verify the **digest**, never a tag: tags are mutable pointers, a digest identifies exact bytes.

**Keyless (recommended in CI).** The job needs an OIDC token (in GitHub Actions: \`permissions: id-token: write\`).

\`\`\`bash
cosign sign --yes ghcr.io/acme/api@sha256:3f1c...e9
\`\`\`

The certificate Fulcio issues contains the **subject** (for GitHub: \`https://github.com/acme/api/.github/workflows/release.yml@refs/tags/v2.4.1\`) and the **issuer** (\`https://token.actions.githubusercontent.com\`). Because the certificate expires after minutes, verification relies on the **Rekor** log entry proving the signature was made while the certificate was valid.

**Key-based.** \`cosign generate-key-pair\` (or a KMS key: \`--key awskms://...\`, \`gcpkms://...\`, \`hashivault://...\`) for air-gapped or private setups where public Rekor is not acceptable. You then own key rotation and protection.

**Attestations.** Sign an SBOM or other predicate and attach it to the digest:

\`\`\`bash
cosign attest --yes --type cyclonedx --predicate sbom.cdx.json ghcr.io/acme/api@sha256:3f1c...e9
\`\`\`

Signatures and attestations are stored in the registry next to the image: older cosign releases used a tag named \`sha256-<digest>.sig\`, while the newer Sigstore bundle format can use the OCI 1.1 **referrers API**. Either way they follow the image when you copy it with \`cosign copy\` or \`oras\`/\`regctl\` tools that understand referrers.

**Alternatives.** The **Notary Project's Notation** signs with X.509 certificates from your own PKI (common on Azure and in regulated environments). **Docker Content Trust** (Notary v1, \`DOCKER_CONTENT_TRUST=1\`) is legacy: it signs tags rather than referrers, and Docker is retiring it for Docker Official Images, so do not start new work with it.`,
    },
    {
      title: "Verification policies and enforcement",
      body: `A signature only helps if someone checks **who** signed. Verifying "any valid Sigstore signature" is useless: anyone can get a Fulcio certificate for their own GitHub account.

\`\`\`bash
cosign verify ghcr.io/acme/api@sha256:3f1c...e9 \\
  --certificate-oidc-issuer https://token.actions.githubusercontent.com \\
  --certificate-identity-regexp '^https://github\\.com/acme/api/\\.github/workflows/release\\.yml@refs/tags/v[0-9]+\\.[0-9]+\\.[0-9]+$'

gh attestation verify oci://ghcr.io/acme/api@sha256:3f1c...e9 --owner acme
\`\`\`

Anchor regular expressions (\`^...$\`) and escape dots, or \`acme/api-evil\` and other repositories could match.

Where to enforce:

- **Deploy pipeline**: verify, then deploy by digest. Simple, but anyone who bypasses the pipeline bypasses the check.
- **Cluster admission**: Kyverno \`verifyImages\` rules or Sigstore **policy-controller** reject Pods whose images are unsigned or signed by the wrong identity, and can rewrite tags to verified digests.
- **Base images**: verify upstream signatures too (Docker Official Images, Chainguard and many distro images publish signatures or attestations).`,
    },
    {
      title: "VEX: making scanner results actionable",
      body: `Scanners match package versions against advisories; they do not know whether the vulnerable function is reachable. A **VEX** (Vulnerability Exploitability eXchange) document states, per CVE and product, one of \`not_affected\` (with a justification such as \`vulnerable_code_not_in_execute_path\`), \`affected\`, \`fixed\` or \`under_investigation\`.

\`\`\`json
{
  "@context": "https://openvex.dev/ns/v0.2.0",
  "author": "security@acme.example",
  "timestamp": "2026-11-02T10:00:00Z",
  "statements": [{
    "vulnerability": { "name": "CVE-2024-45337" },
    "products": [{ "@id": "pkg:oci/api?repository_url=ghcr.io/acme/api" }],
    "status": "not_affected",
    "justification": "vulnerable_code_not_in_execute_path"
  }]
}
\`\`\`

Trivy (\`--vex\`), Grype and Docker Scout (\`--vex-location\`) apply VEX documents to suppress findings with an auditable reason, instead of an ignore file with no explanation. VEX can itself be attached to the image as a signed attestation, so consumers of your image see the same triage.`,
    },
  ],

  syntax: {
    body: "The core commands of an image supply-chain pipeline, in the order they run.",
    code: {
      language: "bash",
      code: `# 1. Build and push with SBOM and full provenance; capture the digest
docker buildx build --sbom=true --provenance=mode=max \\
  -t ghcr.io/acme/api:2.4.1 --push --metadata-file meta.json .
DIGEST=$(jq -r '."containerimage.digest"' meta.json)
IMAGE=ghcr.io/acme/api@$DIGEST

# 2. Inspect what was attached
docker buildx imagetools inspect "$IMAGE" --format '{{ json .SBOM.SPDX }}' | jq '.packages | length'

# 3. Sign the digest (keyless, in CI with an OIDC token)
cosign sign --yes "$IMAGE"

# 4. Verify signer identity before deploying
cosign verify "$IMAGE" \\
  --certificate-oidc-issuer https://token.actions.githubusercontent.com \\
  --certificate-identity-regexp '^https://github\\.com/acme/api/\\.github/workflows/release\\.yml@refs/tags/v'

# 5. Scan the SBOM, applying VEX triage
trivy sbom --vex vex.openvex.json --severity CRITICAL,HIGH --exit-code 1 sbom.spdx.json`,
    },
  },

  examples: [
    {
      id: "sbom-generate",
      title: "Generating and querying an SBOM",
      level: "basic",
      language: "bash",
      code: `# Generate a CycloneDX SBOM for an existing image
syft ghcr.io/acme/api:2.4.1 -o cyclonedx-json=sbom.cdx.json

# Which version of openssl and express does this image ship?
jq -r '.components[] | select(.name=="openssl" or .name=="express") | "\\(.name) \\(.version) \\(.purl)"' sbom.cdx.json
# openssl 3.0.15-1~deb12u1 pkg:deb/debian/openssl@3.0.15-1~deb12u1?arch=amd64&distro=debian-12
# express 5.1.0 pkg:npm/express@5.1.0

# Scan the SBOM later, without pulling the image
grype sbom:./sbom.cdx.json --fail-on high`,
      explanation: "The SBOM is generated once from the final image and reused: queried for a specific library during an incident, and rescanned daily as new advisories appear. The `purl` identifies the ecosystem, name and version unambiguously, which is what scanners and dependency-tracking tools match on.",
    },
    {
      id: "inspect-attestations",
      title: "What BuildKit actually pushes",
      level: "intermediate",
      language: "bash",
      code: `docker buildx build --platform linux/amd64,linux/arm64 \\
  --sbom=true --provenance=mode=max -t ghcr.io/acme/api:2.4.1 --push .

docker buildx imagetools inspect ghcr.io/acme/api:2.4.1
# Name:      ghcr.io/acme/api:2.4.1
# MediaType: application/vnd.oci.image.index.v1+json
# Digest:    sha256:3f1c...e9
#
# Manifests:
#   Name:      ghcr.io/acme/api:2.4.1@sha256:aa01...
#   Platform:  linux/amd64
#   Name:      ghcr.io/acme/api:2.4.1@sha256:bb02...
#   Platform:  linux/arm64
#   Name:      ghcr.io/acme/api:2.4.1@sha256:cc03...
#   Platform:  unknown/unknown
#   Annotations:
#     vnd.docker.reference.digest: sha256:aa01...
#     vnd.docker.reference.type:   attestation-manifest
#   ...one attestation manifest per platform image

docker buildx imagetools inspect ghcr.io/acme/api:2.4.1 \\
  --format '{{ json (index .Provenance "linux/amd64").SLSA }}' | jq '.materials'`,
      explanation: "Attestations are stored as extra manifests in the image index with platform `unknown/unknown`, each pointing at the platform image it describes. Runtimes ignore them when pulling, but registries and tools that copy the whole index keep them. The provenance's `materials` list (`resolvedDependencies` in SLSA v1 predicates) shows the base images by digest and the Git source, which is how you trace an image back to the exact inputs.",
    },
    {
      id: "identity-policy",
      title: "Modelling a keyless verification policy",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Simplified certificate claims that cosign extracts after checking the chain and Rekor entry
const signatures = [
  { issuer: "https://token.actions.githubusercontent.com",
    subject: "https://github.com/acme/api/.github/workflows/release.yml@refs/tags/v2.4.1" },
  { issuer: "https://token.actions.githubusercontent.com",
    subject: "https://github.com/mallory/api/.github/workflows/release.yml@refs/tags/v2.4.1" },
  { issuer: "https://token.actions.githubusercontent.com",
    subject: "https://github.com/acme/api/.github/workflows/release.yml@refs/heads/feature-x" },
  { issuer: "https://accounts.google.com", subject: "dev@acme.example" },
];

const policy = {
  issuer: "https://token.actions.githubusercontent.com",
  identity: /^https:\\/\\/github\\.com\\/acme\\/api\\/\\.github\\/workflows\\/release\\.yml@refs\\/tags\\/v\\d+\\.\\d+\\.\\d+$/,
};
const loose = /github.com\\/.*\\/api/; // a careless, unanchored pattern

for (const s of signatures) {
  const strict = s.issuer === policy.issuer && policy.identity.test(s.subject);
  console.log(strict ? "ACCEPT" : "REJECT", "| loose:", loose.test(s.subject) ? "accept" : "reject", "|", s.subject);
}`,
      expectedOutput: `ACCEPT | loose: accept | https://github.com/acme/api/.github/workflows/release.yml@refs/tags/v2.4.1
REJECT | loose: accept | https://github.com/mallory/api/.github/workflows/release.yml@refs/tags/v2.4.1
REJECT | loose: accept | https://github.com/acme/api/.github/workflows/release.yml@refs/heads/feature-x
REJECT | loose: reject | dev@acme.example`,
      explanation: "Every one of these signatures is cryptographically valid: Fulcio issues certificates to anyone with an OIDC identity. Security comes entirely from the policy. The strict, anchored pattern accepts only the release workflow of the right repository running on a version tag; the loose one also accepts an attacker's fork and an unreviewed feature branch.",
    },
    {
      id: "sign-verify",
      title: "Advanced: signing an SBOM attestation and verifying it",
      level: "advanced",
      language: "bash",
      code: `IMAGE=ghcr.io/acme/api@sha256:3f1c...e9

# In CI (OIDC available): sign the image and attach a signed CycloneDX SBOM
cosign sign --yes "$IMAGE"
cosign attest --yes --type cyclonedx --predicate sbom.cdx.json "$IMAGE"

# Anywhere: verify both against the same identity policy
ID='^https://github\\.com/acme/api/\\.github/workflows/release\\.yml@refs/tags/v'
ISS=https://token.actions.githubusercontent.com

cosign verify "$IMAGE" --certificate-identity-regexp "$ID" --certificate-oidc-issuer "$ISS" \\
  | jq -r '.[0].optional.Subject'

cosign verify-attestation "$IMAGE" --type cyclonedx \\
  --certificate-identity-regexp "$ID" --certificate-oidc-issuer "$ISS" \\
  | jq -r '.payload' | base64 -d | jq '.predicate.components | length'
# 312`,
      explanation: "An unsigned SBOM is only a claim; a signed attestation proves the same trusted workflow that built and signed the image also produced this inventory. `verify-attestation` returns DSSE envelopes whose base64 payload is the in-toto statement, so the SBOM can be extracted and fed to a scanner or policy engine only after verification succeeds.",
    },
    {
      id: "gha-release",
      title: "Real-world: a GitHub Actions release pipeline",
      level: "real-world",
      language: "yaml",
      filename: ".github/workflows/release.yml",
      code: `name: release
on:
  push:
    tags: ["v*.*.*"]

permissions:
  contents: read
  packages: write        # push to GHCR
  id-token: write        # OIDC token for keyless signing
  attestations: write    # GitHub artifact attestations

jobs:
  image:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: docker/setup-buildx-action@v3
      - uses: docker/login-action@v3
        with:
          registry: ghcr.io
          username: \${{ github.actor }}
          password: \${{ secrets.GITHUB_TOKEN }}
      - id: build
        uses: docker/build-push-action@v6
        with:
          push: true
          tags: ghcr.io/\${{ github.repository }}:\${{ github.ref_name }}
          sbom: true
          provenance: mode=max
      - uses: actions/attest-build-provenance@v3
        with:
          subject-name: ghcr.io/\${{ github.repository }}
          subject-digest: \${{ steps.build.outputs.digest }}
          push-to-registry: true
      - uses: sigstore/cosign-installer@v3
      - name: Sign by digest
        run: cosign sign --yes ghcr.io/\${{ github.repository }}@\${{ steps.build.outputs.digest }}
      - name: Gate on fixable critical/high CVEs
        run: |
          docker run --rm aquasec/trivy:latest image --severity CRITICAL,HIGH \\
            --ignore-unfixed --exit-code 1 ghcr.io/\${{ github.repository }}@\${{ steps.build.outputs.digest }}`,
      explanation: "Only tags trigger the workflow, which matches the identity pattern used at verification time. Permissions are minimal and explicit: `id-token: write` is what enables keyless signing, and no signing key is stored as a secret. Every step after the build uses the **digest** output, never the tag, so a concurrent push to the same tag cannot cause a different image to be signed. In production, pin third-party actions to commit SHAs (managed by Dependabot or Renovate) because the actions themselves are part of the supply chain.",
    },
  ],

  internals: `### Where attestations live

A BuildKit image index contains one manifest per platform plus one **attestation manifest** per platform with \`platform: unknown/unknown\` and the annotations \`vnd.docker.reference.type: attestation-manifest\` and \`vnd.docker.reference.digest: <platform image digest>\`. Its layers are in-toto statements with media type \`application/vnd.in-toto+json\`, each with a \`predicateType\` such as \`https://spdx.dev/Document\` or \`https://slsa.dev/provenance/v0.2\`.

Cosign stores signatures separately from the index. A signature is a small OCI artefact whose payload is a "simple signing" JSON document containing the image digest; the artefact also carries the signature, the Fulcio certificate chain and the Rekor bundle (log index, integrated time, signed entry timestamp and inclusion proof). Attestations are **DSSE envelopes** (Dead Simple Signing Envelope) wrapping an in-toto statement.

### What keyless verification actually checks

1. The certificate chains to the Fulcio root in Sigstore's trust root (distributed via TUF, cached in \`~/.sigstore\`).
2. The Rekor entry exists and its inclusion proof and signed timestamp are valid; the integrated time falls within the certificate's 10-minute validity window.
3. The signature verifies over the payload, and the payload's digest equals the image digest being verified.
4. The certificate's SAN (subject) and the OIDC issuer extension match the policy (\`--certificate-identity\`/\`-regexp\`, \`--certificate-oidc-issuer\`). GitHub certificates also carry extensions such as repository, ref and workflow SHA, which policies can match exactly.

Because the transparency log is public and append-only, a maintainer can monitor Rekor for **unexpected** signatures made with their identity, which turns a stolen CI token into a detectable event.`,

  mistakes: [
    {
      title: "Signing or verifying a tag instead of a digest",
      explanation: "Between `docker push` and `cosign sign`, another job can push a different image to the same tag, and you sign the wrong bytes. At deploy time, the tag can move after verification. Use the digest from the build output for both signing and deployment.",
      wrong: { language: "bash", code: `docker push ghcr.io/acme/api:latest
cosign sign --yes ghcr.io/acme/api:latest
kubectl set image deploy/api api=ghcr.io/acme/api:latest` },
      right: { language: "bash", code: `DIGEST=$(jq -r '."containerimage.digest"' meta.json)
cosign sign --yes ghcr.io/acme/api@$DIGEST
kubectl set image deploy/api api=ghcr.io/acme/api@$DIGEST` },
    },
    {
      title: "Verifying without pinning the signer identity",
      explanation: "A keyless signature from *any* identity is trivially obtainable. Older guides used `COSIGN_EXPERIMENTAL=1 cosign verify` with no identity flags; cosign 2.x and later refuse that and require `--certificate-identity(-regexp)` and `--certificate-oidc-issuer`. Do not work around it with `.*`.",
      wrong: { language: "bash", code: `cosign verify ghcr.io/acme/api@sha256:3f1c...e9 \\
  --certificate-identity-regexp '.*' --certificate-oidc-issuer-regexp '.*'` },
      right: { language: "bash", code: `cosign verify ghcr.io/acme/api@sha256:3f1c...e9 \\
  --certificate-oidc-issuer https://token.actions.githubusercontent.com \\
  --certificate-identity-regexp '^https://github\\.com/acme/api/\\.github/workflows/release\\.yml@refs/tags/v'` },
    },
    {
      title: "Generating the SBOM from the source tree instead of the image",
      explanation: "An SBOM of `package-lock.json` misses the base image's OS packages (often the majority of CVEs) and includes devDependencies that a multi-stage build never ships. Generate it from the final image, ideally at build time with `--sbom=true`.",
    },
    {
      title: "Passing secrets as build arguments with provenance mode=max",
      explanation: "Full provenance records build arguments, so `--build-arg NPM_TOKEN=...` ends up in a document attached to a public image. Use `--secret id=npm,src=$HOME/.npmrc` and `RUN --mount=type=secret,id=npm`, which are not recorded in provenance or layers.",
    },
  ],

  bestPractices: [
    "Build in CI only, from a tagged commit, with `--sbom=true --provenance=mode=max`; never push release images from laptops.",
    "Sign the digest with keyless cosign (or Notation with your PKI) and verify with an anchored identity regex plus an exact OIDC issuer.",
    "Deploy by digest, and enforce verification at admission (Kyverno or Sigstore policy-controller), not only in the pipeline.",
    "Store SBOMs centrally (Dependency-Track, GUAC or your registry's tooling) so you can answer \"which images contain X?\" in minutes.",
    "Record vulnerability triage as signed VEX statements with justifications instead of unexplained ignore lists.",
    "Treat CI configuration as part of the supply chain: pin actions and base images by SHA/digest, minimise workflow permissions, protect release tags.",
  ],

  interview: [
    {
      question: "Your image passes the vulnerability scan. Why is that not enough to trust it?",
      answer: "A scan only matches known CVEs against detected packages. It cannot tell you whether the image was built from the reviewed source by your pipeline, whether someone pushed a backdoored image with a stolen token, or whether a dependency is malicious but not yet reported. Provenance (signed, SLSA L2+) ties the image to a commit and workflow; a signature with a pinned identity proves your pipeline produced these exact bytes; admission enforcement makes it impossible to run anything else. The SBOM additionally lets you respond fast when a new CVE appears.",
      level: "intermediate",
    },
    {
      question: "How does cosign keyless signing work, and what stops an attacker from signing their own image as yours?",
      answer: "The signer presents an OIDC token (e.g. GitHub Actions' workflow token) to Fulcio, which issues a ~10-minute certificate binding an ephemeral public key to that identity. cosign signs the image digest, and the signature plus certificate are recorded in the Rekor transparency log, whose timestamp proves signing happened while the certificate was valid. Anyone can obtain such a certificate for *their own* identity, so protection comes from verification policy: the verifier requires the exact issuer and a subject matching your repository's release workflow on a release tag. An attacker would need to run code inside that workflow, which also leaves a public Rekor entry you can monitor.",
      level: "advanced",
    },
    {
      question: "SPDX vs CycloneDX, and where should the SBOM come from?",
      answer: "Both are standard SBOM formats with tooling support: SPDX (Linux Foundation, ISO standard, strong on licensing) and CycloneDX (OWASP, security-focused, also supports VEX and services). Pick what your consumers and tools require; converters exist. What matters more is generating it from the final built image, at build time, so it includes OS packages from the base image and excludes build-only dependencies, and attaching it to the image digest as a signed attestation.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "verify-claims",
      title: "Implement a signature verification policy",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`verifySignature(sig, policy)\` that checks the claims cosign extracts from a (cryptographically valid) keyless signature and returns an **alphabetically sorted** array of failure codes (empty array = accept).

\`sig\` has \`digest\`, \`issuer\`, \`subject\` and \`rekor\` (boolean: a transparency-log entry was found). \`policy\` has \`digest\` (the digest being deployed), \`issuer\` and \`identityPrefix\`.

| Code | When |
|---|---|
| \`"digest-mismatch"\` | \`sig.digest !== policy.digest\` |
| \`"wrong-issuer"\` | \`sig.issuer !== policy.issuer\` (exact match) |
| \`"wrong-identity"\` | \`sig.subject\` does not start with \`policy.identityPrefix\` **followed by** \`refs/tags/v\` |
| \`"no-tlog"\` | \`sig.rekor\` is not \`true\` |`,
      requirements: ["Exact comparison for digest and issuer", "Identity must start with the prefix immediately followed by refs/tags/v", "Return all failures, sorted"],
      input: `verifySignature({ digest: "sha256:aa", issuer: "https://token.actions.githubusercontent.com", subject: "https://github.com/acme/api/.github/workflows/release.yml@refs/heads/main", rekor: true }, { digest: "sha256:aa", issuer: "https://token.actions.githubusercontent.com", identityPrefix: "https://github.com/acme/api/.github/workflows/release.yml@" })`,
      expectedOutput: `[ 'wrong-identity' ]`,
      starter: `function verifySignature(sig, policy) {
  const failures = [];
  if (sig.digest !== policy.digest) failures.push("digest-mismatch");
  return failures;
}
`,
      hints: [
        "Check each rule independently and push a code for each failure, then sort.",
        "Build the required start string with `policy.identityPrefix + \"refs/tags/v\"` and use `startsWith`; use `!== true` for the Rekor flag so missing values fail too.",
      ],
      tests: [
        { description: "valid release signature", call: `verifySignature({ digest: "sha256:aa", issuer: "https://token.actions.githubusercontent.com", subject: "https://github.com/acme/api/.github/workflows/release.yml@refs/tags/v2.4.1", rekor: true }, { digest: "sha256:aa", issuer: "https://token.actions.githubusercontent.com", identityPrefix: "https://github.com/acme/api/.github/workflows/release.yml@" })`, expected: [] },
        { description: "branch build is rejected", call: `verifySignature({ digest: "sha256:aa", issuer: "https://token.actions.githubusercontent.com", subject: "https://github.com/acme/api/.github/workflows/release.yml@refs/heads/main", rekor: true }, { digest: "sha256:aa", issuer: "https://token.actions.githubusercontent.com", identityPrefix: "https://github.com/acme/api/.github/workflows/release.yml@" })`, expected: ["wrong-identity"] },
        { description: "signature for another digest", call: `verifySignature({ digest: "sha256:bb", issuer: "https://token.actions.githubusercontent.com", subject: "https://github.com/acme/api/.github/workflows/release.yml@refs/tags/v1.0.0", rekor: true }, { digest: "sha256:aa", issuer: "https://token.actions.githubusercontent.com", identityPrefix: "https://github.com/acme/api/.github/workflows/release.yml@" })`, expected: ["digest-mismatch"] },
        { description: "everything wrong, sorted", call: `verifySignature({ digest: "sha256:bb", issuer: "https://accounts.google.com", subject: "dev@acme.example", rekor: false }, { digest: "sha256:aa", issuer: "https://token.actions.githubusercontent.com", identityPrefix: "https://github.com/acme/api/.github/workflows/release.yml@" })`, expected: ["digest-mismatch", "no-tlog", "wrong-identity", "wrong-issuer"] },
        { description: "lookalike repository", call: `verifySignature({ digest: "sha256:aa", issuer: "https://token.actions.githubusercontent.com", subject: "https://github.com/acme/api-fork/.github/workflows/release.yml@refs/tags/v1.0.0", rekor: true }, { digest: "sha256:aa", issuer: "https://token.actions.githubusercontent.com", identityPrefix: "https://github.com/acme/api/.github/workflows/release.yml@" })`, expected: ["wrong-identity"], hidden: true },
        { description: "missing rekor flag", call: `verifySignature({ digest: "sha256:aa", issuer: "https://token.actions.githubusercontent.com", subject: "https://github.com/acme/api/.github/workflows/release.yml@refs/tags/v3.0.0" }, { digest: "sha256:aa", issuer: "https://token.actions.githubusercontent.com", identityPrefix: "https://github.com/acme/api/.github/workflows/release.yml@" })`, expected: ["no-tlog"], hidden: true },
      ],
      solution: `function verifySignature(sig, policy) {
  const failures = [];
  if (sig.digest !== policy.digest) failures.push("digest-mismatch");
  if (sig.issuer !== policy.issuer) failures.push("wrong-issuer");
  if (typeof sig.subject !== "string" || !sig.subject.startsWith(policy.identityPrefix + "refs/tags/v")) {
    failures.push("wrong-identity");
  }
  if (sig.rekor !== true) failures.push("no-tlog");
  return failures.sort();
}`,
      explanation: "These are the policy checks that remain after cosign has verified the cryptography: the signature must cover the digest you are about to run, come from the expected OIDC issuer and workflow on a release tag, and be recorded in the transparency log. Because the prefix includes the full workflow path ending in `@`, a repository named `api-fork` cannot match, which is the same reason real regex policies must be anchored.",
    },
    {
      kind: "code",
      id: "sbom-diff",
      title: "Diff two SBOMs for code review",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`diffSbom(before, after)\` where each argument is an array of components \`{ name, version }\` (names are unique within one SBOM). Return:

\`\`\`js
{ added: [...names], removed: [...names], changed: ["name old->new", ...] }
\`\`\`

All three arrays must be sorted alphabetically. A component is **changed** when it exists in both with a different version.`,
      requirements: ["Detect added, removed and version-changed components", "Format changes as `name old->new`", "Sort every array"],
      input: `diffSbom([{ name: "openssl", version: "3.0.14" }, { name: "lodash", version: "4.17.21" }], [{ name: "openssl", version: "3.0.15" }, { name: "left-pad", version: "1.3.0" }])`,
      expectedOutput: `{ added: [ 'left-pad' ], removed: [ 'lodash' ], changed: [ 'openssl 3.0.14->3.0.15' ] }`,
      starter: `function diffSbom(before, after) {
  return { added: [], removed: [], changed: [] };
}
`,
      hints: [
        "Build a Map from name to version for each SBOM.",
        "Walk `after` to find added and changed names, then walk `before` to find removed ones; sort at the end.",
      ],
      tests: [
        { description: "basic diff", call: `diffSbom([{ name: "openssl", version: "3.0.14" }, { name: "lodash", version: "4.17.21" }], [{ name: "openssl", version: "3.0.15" }, { name: "left-pad", version: "1.3.0" }])`, expected: { added: ["left-pad"], removed: ["lodash"], changed: ["openssl 3.0.14->3.0.15"] } },
        { description: "identical SBOMs", call: `diffSbom([{ name: "zlib", version: "1.3" }], [{ name: "zlib", version: "1.3" }])`, expected: { added: [], removed: [], changed: [] } },
        { description: "sorted output", call: `diffSbom([], [{ name: "zod", version: "3.23.8" }, { name: "axios", version: "1.7.9" }])`, expected: { added: ["axios", "zod"], removed: [], changed: [] } },
        { description: "multiple changes sorted", call: `diffSbom([{ name: "tar", version: "6.2.0" }, { name: "curl", version: "7.88.1" }], [{ name: "tar", version: "7.4.3" }, { name: "curl", version: "8.11.1" }])`, expected: { added: [], removed: [], changed: ["curl 7.88.1->8.11.1", "tar 6.2.0->7.4.3"] }, hidden: true },
      ],
      solution: `function diffSbom(before, after) {
  const prev = new Map(before.map((c) => [c.name, c.version]));
  const next = new Map(after.map((c) => [c.name, c.version]));
  const added = [];
  const removed = [];
  const changed = [];
  for (const [name, version] of next) {
    if (!prev.has(name)) added.push(name);
    else if (prev.get(name) !== version) changed.push(name + " " + prev.get(name) + "->" + version);
  }
  for (const name of prev.keys()) if (!next.has(name)) removed.push(name);
  return { added: added.sort(), removed: removed.sort(), changed: changed.sort() };
}`,
      explanation: "Posting an SBOM diff on every pull request makes dependency changes visible to reviewers: a new package nobody asked for (a possible typosquat or a transitive surprise) or an unexpected major upgrade stands out immediately. Real tools key on purl rather than name to distinguish ecosystems, but the logic is the same.",
    },
    {
      kind: "self-check",
      id: "verify-before-deploy",
      title: "Add verification to a deploy script",
      difficulty: "hard",
      language: "bash",
      prompt: `A deploy script currently runs \`docker compose pull && docker compose up -d\` on a production host, with \`image: ghcr.io/acme/api:latest\` in \`compose.yaml\`. Images are built by \`.github/workflows/release.yml\` in \`acme/api\` on version tags, with SBOM, provenance and a keyless cosign signature.

Rewrite the deploy so that only images built and signed by that workflow on a release tag can run, and so that a scan of the signed SBOM gates the deploy.`,
      requirements: [
        "Resolve the release tag to a digest once and use only the digest afterwards",
        "Verify the cosign signature with an anchored identity and exact issuer",
        "Verify and extract the SBOM attestation and scan it",
        "Deploy the verified digest, not a tag",
      ],
      hints: [
        "`docker buildx imagetools inspect <ref> --format '{{ .Manifest.Digest }}'` (or `crane digest`) resolves a tag to a digest.",
        "Compose interpolates variables: `image: ghcr.io/acme/api@${API_DIGEST}`.",
        "`cosign verify-attestation --type cyclonedx` (or `spdxjson`) returns a DSSE envelope; decode `.payload` and take `.predicate`.",
      ],
      checklist: [
        "The script fails (`set -euo pipefail`) if any verification step fails",
        "The digest is resolved once and every later command uses `ghcr.io/acme/api@sha256:...`",
        "`cosign verify` uses `--certificate-oidc-issuer https://token.actions.githubusercontent.com` and an identity regex anchored with `^` that includes `refs/tags/v`",
        "The SBOM comes from `cosign verify-attestation` (signed), not from an unauthenticated download",
        "compose.yaml references the image by digest via a variable",
      ],
      solution: `#!/usr/bin/env bash
set -euo pipefail
TAG="\${1:?usage: deploy.sh v2.4.1}"
REPO=ghcr.io/acme/api
ISS=https://token.actions.githubusercontent.com
ID='^https://github\\.com/acme/api/\\.github/workflows/release\\.yml@refs/tags/v[0-9]+\\.[0-9]+\\.[0-9]+$'

# 1. Resolve the tag once
DIGEST=$(docker buildx imagetools inspect "$REPO:$TAG" --format '{{ .Manifest.Digest }}')
IMAGE="$REPO@$DIGEST"
echo "deploying $IMAGE"

# 2. Signature with pinned identity
cosign verify "$IMAGE" --certificate-oidc-issuer "$ISS" --certificate-identity-regexp "$ID" >/dev/null

# 3. Signed SBOM -> scan
cosign verify-attestation "$IMAGE" --type cyclonedx \\
  --certificate-oidc-issuer "$ISS" --certificate-identity-regexp "$ID" \\
  | jq -r '.payload' | base64 -d | jq '.predicate' > /tmp/sbom.cdx.json
trivy sbom --severity CRITICAL,HIGH --ignore-unfixed --exit-code 1 /tmp/sbom.cdx.json

# 4. Deploy the digest
# compose.yaml:  image: ghcr.io/acme/api@\${API_DIGEST}
API_DIGEST="$DIGEST" docker compose up -d --wait`,
      explanation: "Resolving the tag once removes the race between verification and deployment. Every trust decision is based on a signature whose identity is pinned to the release workflow on a version tag. Scanning the **signed** SBOM avoids trusting an inventory an attacker could substitute, and deploying by digest guarantees the running image is the one that was verified.",
    },
  ],

  quiz: [
    {
      id: "q-sbom-source",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A team generates its SBOM from `package-lock.json` in the repository. A scanner later finds a critical OpenSSL CVE in the running image that the SBOM-based scan missed. Why?",
      options: [
        "OpenSSL is not a real dependency",
        "The SBOM was built from the source tree, so it does not include the base image's OS packages",
        "SPDX cannot represent OpenSSL",
        "The scanner database was outdated",
      ],
      answer: 1,
      explanation: "Generate the SBOM from the final image so OS packages from the base image are included.",
    },
    {
      id: "q-keyless-identity",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Checking that an image has a valid Sigstore keyless signature, without checking the certificate identity and issuer, proves it was built by your organisation.",
      answer: false,
      explanation: "Fulcio issues certificates to any OIDC identity. Only the identity/issuer policy ties a signature to your workflow.",
    },
    {
      id: "q-digest",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "What is wrong with this release step?",
      code: { language: "bash", code: `docker push ghcr.io/acme/api:latest
cosign sign --yes ghcr.io/acme/api:latest` },
      options: [
        "cosign cannot sign images in GHCR",
        "It signs whatever `latest` points to at that moment, which may not be the image just pushed; sign the digest from the build output",
        "--yes disables verification",
        "Nothing; this is the recommended pattern",
      ],
      answer: 1,
      explanation: "Tags are mutable. Use `image@sha256:...` from the build metadata for signing and deployment.",
    },
    {
      id: "q-rekor",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "Fulcio certificates expire after about 10 minutes. Why does a keyless signature still verify months later?",
      options: [
        "cosign ignores certificate expiry",
        "The Rekor transparency log entry proves the signature was created while the certificate was valid",
        "The registry renews the certificate",
        "The image digest never expires",
      ],
      answer: 1,
      explanation: "Verification checks that Rekor's integrated time (signed by the log) falls inside the certificate's validity window.",
    },
    {
      id: "q-slsa",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which BuildKit flag value records full build details, including build steps and arguments, in the provenance attestation? `--provenance=mode=____`",
      accepted: ["max"],
      explanation: "`mode=min` (the default attached on push) records basics; `mode=max` adds build steps, arguments and full material details.",
    },
    {
      id: "q-vex",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about VEX are true?",
      options: [
        "It records whether a product is actually affected by a CVE, with a justification",
        "It patches the vulnerable package",
        "Scanners such as Trivy and Docker Scout can apply it to suppress findings",
        "It can be attached to an image as a signed attestation",
      ],
      answers: [0, 2, 3],
      explanation: "VEX is a statement about exploitability, consumed by scanners and shareable as an attestation. It does not change the image.",
    },
  ],

  recap: [
    "Scanning finds known CVEs; supply-chain security adds what is inside (SBOM), how it was built (provenance) and who vouches for it (signature).",
    "`docker buildx build --sbom=true --provenance=mode=max --push` attaches SPDX SBOM and SLSA provenance as in-toto attestations in the image index.",
    "cosign keyless: OIDC identity → short-lived Fulcio certificate → signature recorded in Rekor; no long-lived keys.",
    "Verification is only as strong as its policy: pin the exact OIDC issuer and an anchored identity that includes the release ref.",
    "Sign, verify and deploy by digest; enforce at admission as well as in pipelines.",
    "Use VEX for auditable triage and SBOM diffs to review dependency changes.",
  ],

  flashcards: [
    { id: "fc-sbom", kind: "definition", front: "SBOM?", back: "Software Bill of Materials: a machine-readable inventory of components (purl, version, licence) in SPDX or CycloneDX format." },
    { id: "fc-provenance", kind: "definition", front: "Provenance attestation?", back: "A signed in-toto statement describing how an artefact was built: source, commit, builder, inputs by digest, parameters (SLSA predicate)." },
    { id: "fc-keyless", kind: "concept", front: "The three Sigstore components in keyless signing?", back: "OIDC provider (identity), Fulcio (short-lived certificate for that identity), Rekor (transparency log proving when the signature was made)." },
    { id: "fc-verify-flags", kind: "syntax", front: "Flags that pin a keyless signer in `cosign verify`?", back: "`--certificate-oidc-issuer <exact issuer>` and `--certificate-identity <exact>` or `--certificate-identity-regexp '^...$'`." },
    { id: "fc-digest", kind: "mistake", front: "Why never sign `image:latest`?", back: "Tags are mutable; you may sign a different image than you built. Sign and deploy `image@sha256:...`." },
    { id: "fc-dct", kind: "concept", front: "Docker Content Trust today?", back: "Legacy Notary v1 tag signing, being retired for Docker Official Images; use Sigstore cosign or Notation instead." },
  ],

  references: [
    { label: "Docker Docs: Build attestations", url: "https://docs.docker.com/build/metadata/attestations/" },
    { label: "Docker Docs: SBOM attestations", url: "https://docs.docker.com/build/metadata/attestations/sbom/" },
    { label: "Docker Docs: Provenance attestations", url: "https://docs.docker.com/build/metadata/attestations/slsa-provenance/" },
    { label: "Sigstore: Signing containers with cosign", url: "https://docs.sigstore.dev/cosign/signing/signing_with_containers/" },
    { label: "Sigstore: Verifying signatures", url: "https://docs.sigstore.dev/cosign/verifying/verify/" },
    { label: "SLSA v1.0 specification", url: "https://slsa.dev/spec/v1.0/" },
    { label: "OpenVEX specification", url: "https://github.com/openvex/spec" },
    { label: "Notary Project (Notation) documentation", url: "https://notaryproject.dev/docs/" },
  ],
};

export default supplyChainSecurity;
