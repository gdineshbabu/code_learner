# CI/CD and Delivery: Coverage Map

Every curriculum topic → module → lesson (→ subtopic). Status ✅ = covered with explanation, examples, exercises and quiz.

| Topic | Module | Lesson | Subtopic / where | Status |
|---|---|---|---|---|
| CI principles | 01 ci-foundations | ci-principles | what / how; "Keeping main green" | ✅ |
| CI vs continuous delivery vs continuous deployment | 01 ci-foundations | ci-principles | what; interview; quiz | ✅ |
| Fast feedback / ten-minute build | 01 ci-foundations | ci-principles | "Fast feedback and the ten-minute build"; exercise `fast-feedback-order` | ✅ |
| Trunk-based development, short-lived branches | 01 ci-foundations | ci-principles | "Trunk-based development and short-lived branches" | ✅ |
| Test pyramid in CI | 01 ci-foundations | ci-principles | "The test pyramid in CI"; example `pyramid-cost` | ✅ |
| Flaky tests and quarantine | 01 ci-foundations | ci-principles | "Flaky tests and quarantine"; exercise `find-flaky-tests` | ✅ |
| Merge queues / required checks | 01 ci-foundations | ci-principles | "Keeping main green"; self-check `branch-protection-policy` | ✅ |
| Pipeline stages, build once deploy many | 01 ci-foundations | pipeline-design | "Stages and build once, deploy many" | ✅ |
| Caching and cache keys | 01 ci-foundations | pipeline-design | "Caching and cache keys"; example `cache-key-yaml` | ✅ |
| Artefacts vs caches | 01 ci-foundations | pipeline-design | "Artefacts vs caches" | ✅ |
| Parallelism, sharding, critical path | 01 ci-foundations | pipeline-design | "Parallelism, sharding and the critical path"; exercise `critical-path-length` | ✅ |
| Matrix builds, fail-fast, path filters | 01 ci-foundations | pipeline-design | "Matrix builds, fail-fast and path filters"; exercise `expand-matrix` | ✅ |
| GitHub Actions workflows, jobs, steps | 02 github-actions | workflows-jobs-steps | what / how; syntax | ✅ |
| Events and trigger filters | 02 github-actions | workflows-jobs-steps | "Events and filters" | ✅ |
| `needs`, job outputs, job DAG scheduling | 02 github-actions | workflows-jobs-steps | "Jobs, needs and outputs"; exercise `schedule-waves` | ✅ |
| Contexts, expressions, status functions | 02 github-actions | workflows-jobs-steps | "Contexts, expressions and status functions"; exercise `job-results` | ✅ |
| Runners (hosted, self-hosted, ephemeral) | 02 github-actions | workflows-jobs-steps | "Runners: GitHub-hosted and self-hosted" | ✅ |
| Concurrency, timeouts, script injection | 02 github-actions | workflows-jobs-steps | "Concurrency, timeouts and script injection" | ✅ |
| Reusable workflows | 02 github-actions | reusable-secure-workflows | "Reusable workflows vs composite actions"; syntax | ✅ |
| Composite actions | 02 github-actions | reusable-secure-workflows | "Reusable workflows vs composite actions"; example `composite-action` | ✅ |
| Secrets and GITHUB_TOKEN permissions | 02 github-actions | reusable-secure-workflows | "Secrets and the GITHUB_TOKEN"; exercise `effective-permissions` | ✅ |
| OIDC to cloud | 02 github-actions | reusable-secure-workflows | "OIDC trust policies and subject claims"; exercise `subject-matches` | ✅ |
| Environments and approvals | 02 github-actions | reusable-secure-workflows | "Environments, required reviewers and deployment branches"; self-check `secure-deploy-workflow` | ✅ |
| Recreate deployments | 03 deployment-strategies | deployment-strategies | "Recreate and rolling updates" | ✅ |
| Rolling deployments, version skew | 03 deployment-strategies | deployment-strategies | "Recreate and rolling updates"; example `rolling-timeline` | ✅ |
| Blue-green deployments | 03 deployment-strategies | deployment-strategies | "Blue-green deployments"; example `blue-green-switch` | ✅ |
| Canary releases and automated analysis | 03 deployment-strategies | deployment-strategies | "Canary releases and automated analysis"; exercises `canary-decision`, `progressive-rollout` | ✅ |
| Choosing a strategy | 03 deployment-strategies | deployment-strategies | "Choosing a strategy"; self-check `choose-strategy` | ✅ |
| Feature flags (types, deploy vs release) | 03 deployment-strategies | feature-flags-dark-launches | "Types of flags and their lifetimes" | ✅ |
| Percentage rollouts / stable bucketing | 03 deployment-strategies | feature-flags-dark-launches | "Percentage rollouts with stable bucketing"; exercise `percentage-rollout` | ✅ |
| Kill switches | 03 deployment-strategies | feature-flags-dark-launches | "Kill switches and operational flags" | ✅ |
| Dark launches / shadow traffic | 03 deployment-strategies | feature-flags-dark-launches | "Dark launches and shadow traffic"; example `dark-launch` | ✅ |
| Flag debt | 03 deployment-strategies | feature-flags-dark-launches | "Flag debt and lifecycle"; exercise `expired-flags` | ✅ |
| Rollbacks vs roll-forward | 03 deployment-strategies | rollbacks-and-migrations | "Rollback vs roll forward vs flag off"; exercise `rollback-target` | ✅ |
| Immutable artefacts | 03 deployment-strategies | rollbacks-and-migrations | "Immutable, versioned artefacts" | ✅ |
| Database migrations in pipelines (expand/contract) | 03 deployment-strategies | rollbacks-and-migrations | "Expand/contract (parallel change)", "Running migrations in the pipeline"; exercise `migration-linter` | ✅ |
| Supply-chain threats, pull_request_target | 04 security-and-metrics | supply-chain-security | "Dangerous triggers and least privilege"; example `pwn-request` | ✅ |
| Pinning actions by SHA | 04 security-and-metrics | supply-chain-security | "Pinning actions by full commit SHA"; exercise `find-unpinned-actions` | ✅ |
| SBOM (SPDX, CycloneDX) | 04 security-and-metrics | supply-chain-security | "SBOMs: SPDX and CycloneDX"; exercise `vulnerable-components` | ✅ |
| Signing (Sigstore / cosign keyless) | 04 security-and-metrics | supply-chain-security | "Signing with Sigstore (keyless)" | ✅ |
| Provenance and SLSA | 04 security-and-metrics | supply-chain-security | "Provenance and SLSA build levels" | ✅ |
| DORA: deployment frequency, lead time | 04 security-and-metrics | dora-metrics | "Throughput metrics"; exercise `commit-lead-times` | ✅ |
| DORA: change failure rate, recovery time, rework rate | 04 security-and-metrics | dora-metrics | "Stability metrics"; exercise `dora-calculator` | ✅ |
| Using metrics well (Goodhart's law) | 04 security-and-metrics | dora-metrics | "Using metrics well (and badly)" | ✅ |

## Course objectives

| Objective | Covered in |
|---|---|
| Design CI pipelines with fast, reliable feedback | Module 01 |
| Write GitHub Actions workflows | Module 02 |
| Manage artefacts, environments and secrets | Module 01 (pipeline-design), Module 02 (reusable-secure-workflows) |
| Choose deployment strategies: rolling, blue-green, canary, feature flags | Module 03 |
| Measure delivery performance with DORA metrics | Module 04 (dora-metrics) |

## task.md bullets (COURSE 12 "AWS Cloud and DevOps" → DevOps section)

The CI/CD-related bullets of the DevOps section in `task.md` are owned by this course. Container, Kubernetes, Terraform, monitoring and logging bullets live in the `docker`, `kubernetes` and `devops` courses.

| task.md bullet | Module | Lessons |
|---|---|---|
| CI/CD | 01 ci-foundations | ci-principles, pipeline-design (plus delivery metrics in 04 dora-metrics) |
| GitHub Actions | 02 github-actions | workflows-jobs-steps, reusable-secure-workflows (hardening in 04 supply-chain-security) |
| Deployment strategies | 03 deployment-strategies | deployment-strategies, feature-flags-dark-launches, rollbacks-and-migrations |
| Secrets (as used by pipelines) | 02 github-actions | reusable-secure-workflows (secrets, GITHUB_TOKEN, OIDC, environments) |

Review (2026-12): all bullets and all five course objectives are covered; no gaps found, so no modules were added.
