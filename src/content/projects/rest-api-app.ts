import type { Project } from "@/types/content";

const restApiApp: Project = {
  slug: "rest-api-app",
  title: "Production-Style REST API",
  difficulty: "medium",
  tier: "intermediate",
  summary:
    "Build a well-designed REST API for a task-management domain with Express, TypeScript and PostgreSQL: resource modelling, validation, pagination, error format, auth, OpenAPI docs, tests and Docker.",
  description: `Build the backend for a team task tracker — **projects, tasks, comments and users** — as a REST API that another developer could use without asking you a single question. That means consistent resource URLs, correct status codes, a single error format, cursor pagination, filtering and sorting, idempotent updates, API documentation, and a test suite.

The stack is **Node.js + Express + TypeScript + PostgreSQL**, structured in layers (routes → controllers → services → repositories) so business logic can be tested without HTTP and data access can change without touching business logic. Everything runs locally with **Docker Compose**.

> [!NOTE]
> Prefer NestJS? You may build the same API with NestJS (modules, controllers, providers, pipes). The requirements and acceptance criteria are identical; only the structure in the Starter section changes.`,
  technologies: ["Node.js", "Express", "TypeScript", "PostgreSQL", "Kysely or Prisma", "Zod", "JWT (access tokens)", "OpenAPI / Swagger UI", "pino", "Vitest", "Supertest", "Docker Compose"],
  courses: ["nodejs", "express", "rest-apis", "postgresql", "database-design", "docker", "typescript"],
  objectives: [
    "Design resource-oriented URLs, methods and status codes following REST conventions",
    "Structure an Express application in layers with dependency injection for testability",
    "Validate input and produce a consistent, machine-readable error format (RFC 9457 problem details)",
    "Implement cursor-based pagination, filtering and sorting safely",
    "Secure endpoints with JWT authentication and resource-level authorization",
    "Document the API with OpenAPI and test it with integration tests against a real database",
    "Containerise the API and database with Docker Compose",
  ],
  features: [
    "Resources: `/users`, `/projects`, `/projects/:id/tasks`, `/tasks/:id`, `/tasks/:id/comments`",
    "Register/login returning a short-lived JWT access token; `GET /me`",
    "Project membership: only members can read a project; only owners can delete it",
    "Task filtering (`status`, `assigneeId`, `dueBefore`), sorting (`sort=-dueDate`) and cursor pagination",
    "PATCH partial updates with optimistic concurrency via `ETag` / `If-Match`",
    "Consistent `application/problem+json` errors with field-level validation details",
    "OpenAPI 3.1 spec served with Swagger UI at `/docs`",
    "Structured JSON logging with request ids, `/health` and `/ready` endpoints, graceful shutdown",
  ],
  steps: [
    {
      title: "Design the API before writing code",
      detail: `Write the resource table and example payloads first (in \`docs/api.md\` or straight into \`openapi.yaml\`).

| Method | Path | Success | Notes |
|---|---|---|---|
| POST | \`/auth/register\` | 201 | returns user (no password) |
| POST | \`/auth/login\` | 200 | \`{ accessToken }\` |
| GET | \`/projects\` | 200 | projects the caller is a member of |
| POST | \`/projects\` | 201 + \`Location\` | caller becomes owner |
| GET | \`/projects/:id/tasks\` | 200 | filters, sort, cursor |
| PATCH | \`/tasks/:id\` | 200 | requires \`If-Match\` |
| DELETE | \`/tasks/:id\` | 204 | |

Decisions to write down: plural nouns, nested only one level deep, \`camelCase\` JSON, ISO-8601 UTC timestamps, ids as UUIDs. Use **404 (not 403)** when a user requests a project they are not a member of, so you do not leak its existence.`,
    },
    {
      title: "Set up the project, Docker Compose and database schema",
      detail: `\`\`\`yaml
services:
  db:
    image: postgres:16
    environment: { POSTGRES_PASSWORD: dev, POSTGRES_DB: tasks }
    ports: ["5432:5432"]
    healthcheck: { test: ["CMD-SHELL", "pg_isready -U postgres"], interval: 5s }
  api:
    build: .
    environment: { DATABASE_URL: postgres://postgres:dev@db:5432/tasks, JWT_SECRET: dev-secret }
    ports: ["3000:3000"]
    depends_on: { db: { condition: service_healthy } }
\`\`\`

\`\`\`sql
CREATE TABLE projects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, owner_id uuid NOT NULL REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE project_members (project_id uuid REFERENCES projects(id) ON DELETE CASCADE, user_id uuid REFERENCES users(id), role text NOT NULL CHECK (role IN ('owner','member')), PRIMARY KEY (project_id, user_id));
CREATE TABLE tasks (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title text NOT NULL, status text NOT NULL DEFAULT 'todo' CHECK (status IN ('todo','in_progress','done')),
  assignee_id uuid REFERENCES users(id), due_date date, version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX tasks_project_created_idx ON tasks (project_id, created_at, id);
\`\`\`

The \`version\` column powers optimistic concurrency; the composite index serves the default list query and cursor pagination.`,
    },
    {
      title: "Build the layered architecture",
      detail: `Create the app with a factory that receives its dependencies — this is what makes testing easy.

\`\`\`ts
export function createApp(deps: { db: Kysely<DB>; clock?: () => Date }) {
  const taskRepo = new TaskRepository(deps.db);
  const taskService = new TaskService(taskRepo, new ProjectRepository(deps.db));
  const app = express();
  app.use(requestId(), pinoHttp({ logger }), express.json({ limit: "100kb" }));
  app.use("/auth", authRouter(new AuthService(new UserRepository(deps.db))));
  app.use(authenticate);
  app.use("/projects", projectRouter(/* ... */));
  app.use("/tasks", taskRouter(taskService));
  app.use(notFoundHandler, errorHandler);
  return app;
}
\`\`\`

Rules: controllers only parse input and shape responses; services hold business rules and throw **domain errors** (\`NotFoundError\`, \`ConflictError\`, \`ForbiddenError\`); repositories only talk SQL. Since Express 5, rejected promises from async handlers are forwarded to the error middleware automatically; on Express 4 you need a wrapper.`,
    },
    {
      title: "Validation and a single error format",
      detail: `Validate \`params\`, \`query\` and \`body\` with Zod in a reusable middleware. The central error handler maps errors to RFC 9457 problem details:

\`\`\`ts
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const map = (status: number, title: string, extra = {}) =>
    res.status(status).type("application/problem+json").json({ type: "about:blank", title, status, instance: req.originalUrl, ...extra });
  if (err instanceof z.ZodError) return map(422, "Validation failed", { errors: err.issues.map((i) => ({ field: i.path.join("."), message: i.message })) });
  if (err instanceof NotFoundError) return map(404, err.message);
  if (err instanceof ConflictError) return map(409, err.message);
  if (err instanceof PreconditionFailedError) return map(412, err.message);
  req.log.error({ err }, "unhandled error");
  return map(500, "Internal Server Error"); // never leak stack traces
};
\`\`\``,
    },
    {
      title: "Implement filtering, sorting and cursor pagination",
      detail: `Offset pagination (\`OFFSET 10000\`) gets slower as pages grow and skips/duplicates rows when data changes. Use a **cursor**: an opaque base64 of the last row's sort key + id.

\`\`\`ts
// GET /projects/:id/tasks?status=todo&limit=20&cursor=eyJjIjoi...
let q = db.selectFrom("tasks").selectAll().where("project_id", "=", projectId);
if (filters.status) q = q.where("status", "=", filters.status);
if (cursor) {
  const { createdAt, id } = decodeCursor(cursor);
  q = q.where((eb) => eb.or([eb("created_at", ">", createdAt), eb.and([eb("created_at", "=", createdAt), eb("id", ">", id)])]));
}
const rows = await q.orderBy("created_at").orderBy("id").limit(limit + 1).execute();
const hasMore = rows.length > limit;
\`\`\`

Respond with \`{ data, page: { nextCursor, hasMore } }\`. Sorting: accept only an **allow-list** of sortable fields — never interpolate a user-provided column name into SQL. Cap \`limit\` at 100.`,
    },
    {
      title: "Authentication, authorization and concurrency",
      detail: `- Hash passwords with argon2; issue a JWT (\`sub\`, \`exp\` 15 min) signed with HS256 via \`jose\`. The \`authenticate\` middleware verifies it and sets \`req.user\`.
- Authorization lives in services: \`assertMember(userId, projectId)\` throws \`NotFoundError\`; \`assertOwner\` throws \`ForbiddenError\` (403) for members who are not owners.
- Optimistic concurrency: \`GET /tasks/:id\` returns \`ETag: "v3"\`. \`PATCH\` requires \`If-Match\` (428 if missing) and runs \`UPDATE ... SET version = version + 1 WHERE id = $1 AND version = $2\`; zero rows updated → **412 Precondition Failed**. This prevents two users silently overwriting each other.`,
    },
    {
      title: "Document with OpenAPI and add operational endpoints",
      detail: `Generate the OpenAPI document from your Zod schemas with \`@asteasolutions/zod-to-openapi\` (one source of truth) and serve it with \`swagger-ui-express\` at \`/docs\`. Include examples and error responses for every operation.

Add \`GET /health\` (process up) and \`GET /ready\` (can query the DB). Handle \`SIGTERM\`: stop accepting connections with \`server.close()\`, wait for in-flight requests, close the DB pool, then exit — this is what Docker and Kubernetes expect.`,
    },
    {
      title: "Write integration tests and a production Dockerfile",
      detail: `Run tests against a real Postgres (a \`tasks_test\` database, migrated once, tables truncated before each test). Build the app with \`createApp({ db })\` and drive it with Supertest.

\`\`\`dockerfile
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
USER node
CMD ["node", "dist/server.js"]
\`\`\``,
    },
  ],
  starter: `### Folder structure

\`\`\`text
task-api/
├── docker-compose.yml
├── Dockerfile
├── openapi/ (generated)
├── migrations/
├── src/
│   ├── app.ts              # createApp(deps)
│   ├── server.ts           # listen + graceful shutdown
│   ├── config.ts           # zod-validated env
│   ├── db/ (kysely.ts, types.ts)
│   ├── modules/
│   │   ├── auth/           # router, controller, service, schemas
│   │   ├── projects/       # router, controller, service, repository, schemas
│   │   └── tasks/
│   ├── middleware/ (authenticate, validate, requestId, errorHandler)
│   └── errors.ts           # NotFoundError, ConflictError, ...
└── test/ (setup.ts, tasks.test.ts, ...)
\`\`\`

### Commands

\`\`\`bash
docker compose up -d db
npm install express kysely pg zod jose argon2 pino pino-http swagger-ui-express @asteasolutions/zod-to-openapi
npm install -D typescript tsx vitest supertest @types/express @types/supertest @types/pg
npm run migrate && npm run dev      # tsx watch src/server.ts
docker compose up --build           # full stack in containers
\`\`\`

### Libraries

- **Kysely** (or Prisma) — type-safe SQL; Kysely keeps you close to real SQL, which suits this course.
- **Zod** — runtime validation + TypeScript types + OpenAPI generation from one schema.
- **jose** — standards-compliant JWT signing/verification.
- **pino** — fast structured logging with per-request child loggers.
- **Supertest** — HTTP assertions without starting a real server.`,
  acceptanceCriteria: [
    "Every endpoint returns the documented status code: 201 + `Location` on create, 204 on delete, 404 for unknown or non-member resources, 422 for invalid input",
    "All errors use `application/problem+json` with `title`, `status` and, for validation, a per-field `errors` array; no stack traces are ever returned",
    "Paginating through 250 tasks with `limit=100` returns every task exactly once even if new tasks are inserted mid-way",
    "Sorting by a field that is not on the allow-list returns 422 rather than being passed to SQL",
    "A PATCH with a stale `If-Match` returns 412 and does not modify the task",
    "A project member cannot delete the project (403); a non-member gets 404",
    "`/docs` shows an OpenAPI document covering every route with request/response schemas",
    "`docker compose up --build` starts the API and database; `/ready` returns 200 once migrations have run",
  ],
  testing: [
    "Unit: services with in-memory fake repositories (membership rules, concurrency conflict, cursor encode/decode)",
    "Integration (Supertest + real Postgres): every route's happy path and main error paths; at least 40 tests",
    "Integration: pagination correctness test that inserts rows between page requests",
    "Contract: validate real responses against the OpenAPI schema (e.g. `jest-openapi`-style matcher or `openapi-response-validator`)",
    "Smoke: CI job that runs `docker compose up`, waits for `/ready`, and hits `/health`",
  ],
  architecture: `Layered architecture with dependencies pointing inwards; HTTP concerns never reach the repositories.

\`\`\`text
 HTTP request
     │
     ▼
 Express middleware: requestId → pino-http → json → authenticate → validate(zod)
     │
     ▼
 Controller  (parse req, call service, shape response, set headers like ETag/Location)
     │
     ▼
 Service     (business rules, authorization, domain errors)
     │
     ▼
 Repository  (Kysely SQL) ──────▶ PostgreSQL
     │
 errors ──▶ errorHandler ──▶ application/problem+json
\`\`\`

| Entity | Key fields | Relations |
|---|---|---|
| users | id, email (unique), password_hash | N–N projects via project_members |
| projects | id, name, owner_id | 1–N tasks |
| project_members | (project_id, user_id), role | join table |
| tasks | id, project_id, status, assignee_id, due_date, version | 1–N comments |
| comments | id, task_id, author_id, body | |`,
  challenges: [
    "Add idempotency keys for POST (`Idempotency-Key` header stored with the response for 24 h)",
    "Add per-user rate limiting backed by Redis and return `RateLimit-*` headers",
    "Add refresh tokens with rotation and reuse detection",
    "Add a webhook system: projects can register URLs that receive signed task events with retries",
    "Rebuild the same API in NestJS and compare structure, testing and boilerplate",
    "Add a GraphQL endpoint over the same service layer",
  ],
  estimatedHours: 35,
};

export default restApiApp;
