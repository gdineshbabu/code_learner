import type { Project } from "@/types/content";

const cloudNativeApp: Project = {
  slug: "cloud-native-app",
  title: "Cloud-Native Full-Stack Application",
  difficulty: "expert",
  tier: "expert",
  summary:
    "Take a full-stack Next.js + NestJS app from laptop to a production-grade platform: containers, Kubernetes, infrastructure as code against LocalStack, GitOps CI/CD, autoscaling, observability and zero-downtime releases — all locally and free.",
  description: `"Cloud-native" means an application designed to run well on elastic, automated infrastructure: stateless processes, configuration from the environment, health checks, horizontal scaling, declarative deployments and observability built in. This project is about the *platform* around an application as much as the application itself.

The application is a **team event-planning tool** (create events, RSVP, upload a cover image, get an email reminder) — small enough to finish, rich enough to need a database, object storage, a queue, a cache, a scheduled job and an outbound email.

You will:

1. Build it as a **Next.js** frontend + **NestJS** API + a **worker**, following the twelve-factor principles.
2. Containerise it with minimal, non-root images.
3. Describe AWS infrastructure (S3, SQS, Secrets Manager, DynamoDB or RDS-style Postgres) with **Terraform**, applied against **LocalStack**.
4. Run it on a local **k3d** Kubernetes cluster with Ingress, HPA, probes, PodDisruptionBudgets and NetworkPolicies.
5. Deliver it with a **GitOps** pipeline: GitHub Actions builds and tests, **Argo CD** syncs manifests from Git.
6. Observe it with Prometheus, Grafana, Loki and OpenTelemetry, and define SLOs.

| AWS / SaaS in production | Local, free substitute |
|---|---|
| S3, SQS, Secrets Manager | **LocalStack** (community edition) |
| RDS Postgres | Postgres in the cluster (or Docker) |
| ElastiCache | Redis |
| SES | **Mailpit** |
| EKS + ECR | **k3d** + k3d's local registry |
| Managed Grafana/Datadog | kube-prometheus-stack + Loki |

> [!NOTE]
> The same Terraform and manifests should be able to target real AWS by changing a provider endpoint and an overlay. Write them as if that day will come, but never apply them to a paid account as part of this project.`,
  technologies: [
    "Next.js",
    "NestJS",
    "TypeScript",
    "PostgreSQL",
    "Redis",
    "Docker",
    "Kubernetes (k3d) + Kustomize/Helm",
    "Terraform",
    "LocalStack (S3, SQS, Secrets Manager)",
    "GitHub Actions",
    "Argo CD",
    "Prometheus, Grafana, Loki, OpenTelemetry",
  ],
  courses: ["aws", "devops", "docker", "kubernetes", "cicd", "nextjs", "nestjs", "postgresql", "redis", "git", "system-design"],
  objectives: [
    "Apply twelve-factor principles: config in the environment, stateless processes, disposability, dev/prod parity",
    "Build small, secure, reproducible container images with multi-stage builds",
    "Provision cloud resources declaratively with Terraform and manage state and environments",
    "Deploy to Kubernetes with health probes, resource limits, autoscaling, Ingress and network policies",
    "Implement a CI pipeline (test, scan, build, push) and GitOps continuous delivery with Argo CD",
    "Perform zero-downtime rolling updates and fast rollbacks, including safe database migrations",
    "Instrument the system and define SLOs with alerting on error budget burn",
  ],
  features: [
    "Events: create, edit, list upcoming, RSVP (going / maybe / no) with capacity limits",
    "Cover image upload to S3 (LocalStack) via presigned URL, with thumbnail generation by the worker",
    "Reminder emails 24 hours before an event, sent by a worker consuming SQS (LocalStack) to Mailpit",
    "Session cache and rate limiting in Redis",
    "Secrets loaded from Secrets Manager (LocalStack) at startup — none in images or Git",
    "`/healthz` (liveness) and `/readyz` (readiness) endpoints that reflect real dependencies",
    "Horizontal Pod Autoscaler on API and worker; graceful shutdown on SIGTERM",
    "GitOps delivery: merging to `main` updates the image tag in the manifests repo and Argo CD syncs",
    "Dashboards and alerts for request rate, errors, duration (RED) and queue depth",
  ],
  steps: [
    {
      title: "Build the app the twelve-factor way",
      detail: `Build the API (NestJS), web (Next.js) and worker (Node) as a monorepo. Rules from day one:

- **Config** only via environment variables, validated at startup with zod — crash fast on missing config.
- **No local state**: uploads go to S3, sessions to Redis, never to the container filesystem.
- **Logs** to stdout as JSON. The platform collects them.
- **Disposability**: handle \`SIGTERM\` — stop accepting requests, finish in-flight work, close DB pools.

\`\`\`ts
const Env = z.object({
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url(),
  AWS_ENDPOINT_URL: z.string().url().optional(), // set to LocalStack locally
  S3_BUCKET: z.string(),
  REMINDER_QUEUE_URL: z.string().url(),
});
export const env = Env.parse(process.env);
\`\`\`

> [!TIP]
> The AWS SDK v3 honours \`AWS_ENDPOINT_URL\`, so the same code talks to LocalStack locally and real AWS in production.`,
    },
    {
      title: "Containerise with small, secure images",
      detail: `Multi-stage Dockerfile per app. Use Next.js \`output: "standalone"\` so the runtime image contains only what is needed.

\`\`\`dockerfile
FROM node:22-slim AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci

FROM deps AS build
COPY . .
RUN npm run build --workspace api && npm prune --omit=dev

FROM node:22-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/apps/api/dist ./dist
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
\`\`\`

Add a \`.dockerignore\`, pin base image versions, and scan images with **Trivy** (free). Target: API image under 250 MB, no critical CVEs, runs as non-root.`,
    },
    {
      title: "Provision AWS resources with Terraform against LocalStack",
      detail: `Write Terraform modules for the bucket, the reminder queue (+ dead-letter queue) and secrets. Point the provider at LocalStack:

\`\`\`text
provider "aws" {
  region                      = "us-east-1"
  access_key                  = "test"
  secret_key                  = "test"
  skip_credentials_validation = true
  skip_requesting_account_id  = true
  s3_use_path_style           = true
  endpoints {
    s3             = "http://localhost:4566"
    sqs            = "http://localhost:4566"
    secretsmanager = "http://localhost:4566"
  }
}
\`\`\`

Structure: \`infra/modules/{storage,queue,secrets}\` and \`infra/envs/{local,prod}\`. The \`prod\` env differs only by provider config and variables — that is the point. Configure the SQS redrive policy (\`maxReceiveCount = 5\`) in Terraform, not by hand. Run \`terraform fmt\`, \`validate\` and \`tflint\` in CI.`,
    },
    {
      title: "Write Kubernetes manifests with Kustomize",
      detail: `Create a \`base\` with Deployments, Services and ConfigMaps, and overlays for \`local\` (k3d) and \`prod\`. Each Deployment needs:

\`\`\`yaml
readinessProbe: { httpGet: { path: /readyz, port: 3000 }, periodSeconds: 5 }
livenessProbe:  { httpGet: { path: /healthz, port: 3000 }, initialDelaySeconds: 10 }
resources:
  requests: { cpu: 100m, memory: 128Mi }
  limits:   { memory: 256Mi }
lifecycle:
  preStop: { exec: { command: ["sleep", "5"] } }   # let the Service stop routing first
securityContext: { runAsNonRoot: true, readOnlyRootFilesystem: true, allowPrivilegeEscalation: false }
\`\`\`

Add an Ingress (Traefik ships with k3d) routing \`/\` to web and \`/api\` to the API, an **HPA** (CPU 70%, 2–8 replicas), a **PodDisruptionBudget** (\`minAvailable: 1\`), and **NetworkPolicies** so only the API and worker can reach Postgres.

Pitfall: a liveness probe that checks the database will restart every pod when the database blips. Liveness = "is this process alive"; readiness = "can it serve traffic now".`,
    },
    {
      title: "Handle database migrations safely",
      detail: `Run migrations as a Kubernetes **Job** (an Argo CD PreSync hook), never inside app startup where several replicas would race.

For zero-downtime, use **expand → migrate → contract**:

1. *Expand*: add the new nullable column; deploy code that writes both old and new.
2. *Migrate*: backfill in batches.
3. *Contract*: deploy code that reads only the new column; later drop the old one.

Never rename or drop a column in the same release as the code change — during a rolling update, old and new pods run at the same time against the same schema.`,
    },
    {
      title: "Build the CI pipeline",
      detail: `GitHub Actions workflow on every pull request and on \`main\`:

\`\`\`yaml
jobs:
  ci:
    runs-on: ubuntu-latest
    services:
      postgres: { image: postgres:16, env: { POSTGRES_PASSWORD: test }, ports: ["5432:5432"] }
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: npm run lint && npm run typecheck && npm test
      - run: docker build -t app-api:\${{ github.sha }} -f apps/api/Dockerfile .
      - uses: aquasecurity/trivy-action@master
        with: { image-ref: "app-api:\${{ github.sha }}", severity: CRITICAL, exit-code: "1" }
\`\`\`

On \`main\`, push images tagged with the commit SHA (never \`latest\`) and open a commit in the manifests repo (or \`deploy/\` folder) bumping the tag with \`kustomize edit set image\`. You can run workflows locally with **act** and push to the k3d registry.`,
    },
    {
      title: "Deliver with GitOps using Argo CD",
      detail: `Install Argo CD into k3d and create an \`Application\` pointing at \`deploy/overlays/local\`. From now on, **Git is the source of truth**: nobody runs \`kubectl apply\` by hand.

\`\`\`bash
kubectl create namespace argocd
kubectl apply -n argocd -f https://raw.githubusercontent.com/argoproj/argo-cd/stable/manifests/install.yaml
kubectl apply -f deploy/argocd/app.yaml
\`\`\`

Enable automated sync with \`selfHeal: true\` and \`prune: true\`, then prove it: delete a Deployment manually and watch Argo recreate it. Rollback = \`git revert\` the tag bump.`,
    },
    {
      title: "Observability and SLOs",
      detail: `Install **kube-prometheus-stack** and **Loki** with Helm. Expose \`/metrics\` from the API (\`http_requests_total\`, \`http_request_duration_seconds\` histogram) and the worker (\`reminders_sent_total\`, queue depth from SQS \`ApproximateNumberOfMessages\`).

Define SLOs and alerts:

| SLO | Target | Alert |
|---|---|---|
| API availability | 99.5% of requests non-5xx over 30 days | Burn rate > 14× over 1h |
| API latency | 95% under 300 ms | p95 > 300 ms for 15 min |
| Reminder freshness | 99% sent within 5 min of due time | Queue age > 10 min |

Add OpenTelemetry traces from web → API → DB/S3/SQS → worker, exported to Grafana Tempo or Jaeger.`,
    },
    {
      title: "Prove resilience: release, scale and fail",
      detail: `Run a short "game day" and record results in the README:

1. **Rolling update** under k6 load (\`maxUnavailable: 0\`, \`maxSurge: 1\`): zero failed requests.
2. **Autoscaling**: ramp load and watch the HPA add pods, then scale back down.
3. **Pod failure**: \`kubectl delete pod\` on an API pod during load — no user-visible errors.
4. **Dependency failure**: stop LocalStack SQS; API keeps serving, reminders queue up and are sent after recovery.
5. **Bad release**: ship an image whose readiness fails — rollout stalls, old pods keep serving, revert via Git.`,
    },
  ],
  starter: `### Folder structure

\`\`\`text
cloud-native-app/
├── apps/
│   ├── web/            # Next.js (output: standalone)
│   ├── api/            # NestJS REST API
│   └── worker/         # SQS consumer: reminders, thumbnails
├── packages/config/    # zod env schema shared by all apps
├── infra/
│   ├── modules/{storage,queue,secrets}/
│   └── envs/{local,prod}/          # Terraform roots (local → LocalStack)
├── deploy/
│   ├── base/                        # Kustomize base
│   ├── overlays/{local,prod}/
│   └── argocd/app.yaml
├── docker-compose.yml               # postgres, redis, localstack, mailpit for fast local dev
├── load/k6.js
└── .github/workflows/{ci.yml,release.yml}
\`\`\`

### Commands

\`\`\`bash
docker compose up -d                                   # localstack, postgres, redis, mailpit
cd infra/envs/local && terraform init && terraform apply -auto-approve && cd -
npm install && npm run dev                             # fast inner loop without Kubernetes
k3d cluster create cna --registry-create cna-registry:0.0.0.0:5050 -p "8080:80@loadbalancer"
docker build -t localhost:5050/api:dev -f apps/api/Dockerfile . && docker push localhost:5050/api:dev
kubectl apply -k deploy/overlays/local
\`\`\`

### Tools and why

- **k3d** — a real Kubernetes (k3s) in Docker with a built-in registry and Traefik ingress; free and fast.
- **LocalStack** — emulates S3, SQS and Secrets Manager so Terraform and the AWS SDK work without an AWS account.
- **Terraform** — declarative infrastructure; the same modules target LocalStack and AWS.
- **Kustomize** — environment overlays without templating; **Helm** for third-party charts (Prometheus, Loki, Argo CD).
- **Argo CD** — GitOps: the cluster continuously converges to what is in Git.
- **Trivy**, **tflint**, **kubeconform** — free scanners/linters for images, Terraform and manifests.

> [!WARNING]
> Do not point Terraform at a real AWS account for this project. LocalStack community edition covers everything required.`,
  acceptanceCriteria: [
    "`terraform apply` in `infra/envs/local` creates the S3 bucket, SQS queue with DLQ and secrets in LocalStack with no manual steps",
    "The whole app runs on k3d from `kubectl apply -k deploy/overlays/local` (or via Argo CD) and is reachable through the Ingress",
    "No secrets appear in images, Git or ConfigMaps; the API reads them from Secrets Manager (LocalStack) or Kubernetes Secrets",
    "All containers run as non-root with resource requests/limits, and images pass a Trivy scan with no critical vulnerabilities",
    "A rolling update under a k6 load test completes with zero failed requests",
    "The HPA scales the API from 2 to at least 4 replicas under load and back down afterwards",
    "A reminder email arrives in Mailpit for an event due within 24 hours; failed messages land in the SQS DLQ after 5 attempts",
    "Merging a change to `main` results in Argo CD deploying the new image tag without manual `kubectl` commands",
    "Grafana shows RED metrics for the API and queue depth for the worker, with SLO alerts defined",
  ],
  testing: [
    "Unit tests for domain logic (RSVP capacity, reminder scheduling across timezones) and env validation",
    "Integration tests against LocalStack (S3 presigned upload, SQS send/receive/redrive) using Testcontainers",
    "API integration tests with a real Postgres in CI (GitHub Actions service container)",
    "Static checks in CI: `terraform validate` + `tflint`, `kubeconform` on rendered manifests, Hadolint on Dockerfiles, Trivy image scan",
    "Playwright E2E against the k3d deployment: create event → upload cover → RSVP",
    "k6 load test during a rolling update with threshold `http_req_failed rate == 0`",
    "Chaos checks: delete pods and stop dependencies, assert readiness and recovery behaviour",
  ],
  architecture: `### Platform view

\`\`\`text
 Developer ──git push──▶ GitHub ──Actions: test, scan, build──▶ registry (k3d)
                                   └─ bump image tag in deploy/ ──┐
                                                                   ▼
                          ┌───────────── k3d cluster ────────────────────────────┐
                          │  Argo CD ──sync──▶ namespace app                      │
 Browser ──▶ Traefik ─────┼──▶ web (Next.js) ──▶ api (NestJS, HPA 2–8) ──▶ Postgres│
            Ingress       │                         │  │                 Redis   │
                          │                         │  └─ presigned URL ─────────┼──▶ LocalStack S3
                          │                         └─ send message ─────────────┼──▶ LocalStack SQS
                          │  worker (HPA) ◀── poll ──────────────────────────────┼─── SQS (+DLQ)
                          │     └─ SMTP ──▶ Mailpit                               │
                          │  Prometheus · Grafana · Loki · Tempo                  │
                          └───────────────────────────────────────────────────────┘
 Terraform ──▶ LocalStack (S3 bucket, SQS queue + DLQ, Secrets Manager)
\`\`\`

### Components

| Component | Scales by | State |
|---|---|---|
| web | HPA on CPU | none |
| api | HPA on CPU / RPS | none (Postgres, Redis, S3) |
| worker | HPA on queue depth (KEDA stretch) | none (SQS) |
| Postgres | vertical; managed in prod | events, rsvps, users |
| Redis | single instance locally | sessions, rate limits |

### Data model

\`users\` 1─n \`events(id, owner_id, title, starts_at, tz, capacity, cover_key)\` 1─n \`rsvps(event_id, user_id, status, UNIQUE(event_id, user_id))\`; \`reminders(event_id, user_id, due_at, sent_at)\` scheduled by the API and published to SQS when due.`,
  challenges: [
    "Replace the CPU-based worker HPA with KEDA scaling on SQS queue length",
    "Add progressive delivery with Argo Rollouts (canary 10% → 50% → 100%) gated on Prometheus error rate",
    "Manage secrets with External Secrets Operator syncing from LocalStack Secrets Manager",
    "Add policy-as-code with Kyverno or OPA Gatekeeper (block privileged pods, require limits)",
    "Create a preview environment per pull request in its own namespace, torn down on merge",
    "Write a cost model for running this on real AWS (EKS, RDS, S3, SQS) and identify the top three savings",
  ],
  estimatedHours: 70,
};

export default cloudNativeApp;
