import type { Project } from "@/types/content";

const multiTenantSaas: Project = {
  slug: "multi-tenant-saas",
  title: "Multi-Tenant SaaS",
  difficulty: "hard",
  tier: "advanced",
  summary:
    "Build a multi-tenant project-management SaaS where organizations, roles, invitations, plan limits and data isolation are enforced with PostgreSQL row-level security.",
  description: `Almost every B2B product is multi-tenant: many customer organizations share one deployment, and one tenant must **never** see another tenant's data. This project builds a small project/task management SaaS ("Acme Tasks") and focuses on the parts that make SaaS hard: tenant isolation, organization membership with roles, invitations, per-plan limits, audit logging and tenant-aware routing.

You will use the **shared database, shared schema** model with a \`tenant_id\` column on every tenant-owned table, and back it up with **PostgreSQL Row-Level Security (RLS)** so that even a forgotten \`WHERE\` clause cannot leak data.

> [!NOTE]
> Billing is simulated: plans (Free, Pro) are rows in a table and "upgrading" flips a flag through a mock checkout page. No payment provider is required.`,
  technologies: ["Next.js (App Router)", "TypeScript", "PostgreSQL (RLS)", "Drizzle or Prisma", "Zod", "Docker Compose", "Mailpit", "Vitest", "Playwright"],
  courses: ["nextjs", "typescript", "postgresql", "database-design", "rest-apis", "software-engineering", "docker"],
  objectives: [
    "Compare tenancy models (database-per-tenant, schema-per-tenant, shared schema) and justify a choice",
    "Enforce tenant isolation in depth: application scoping plus PostgreSQL Row-Level Security",
    "Implement organization membership with role-based access control (owner, admin, member, viewer)",
    "Build a secure invitation flow with single-use, expiring tokens",
    "Enforce plan limits and feature flags per tenant",
    "Record an append-only audit log of security-relevant actions",
  ],
  features: [
    "Sign up creates a user and their first organization; users can belong to many organizations",
    "Organization switcher; tenant resolved from the URL (`/o/acme/...`) or a subdomain",
    "Projects and tasks (title, status, assignee, due date) scoped to the organization",
    "Roles: owner, admin, member, viewer with a permission matrix enforced on the server",
    "Invite members by email (Mailpit), accept via a single-use link that expires in 72 hours",
    "Plans: Free (3 projects, 5 members) and Pro (unlimited) with a mock upgrade flow",
    "Audit log page listing who did what and when, filterable by action",
    "Organization settings: rename, transfer ownership, delete organization (soft delete)",
  ],
  steps: [
    {
      title: "Choose and document the tenancy model",
      detail: `Write a short ADR (architecture decision record) in your repo comparing the three models:

| Model | Isolation | Ops cost | Good for |
|---|---|---|---|
| Database per tenant | strongest | high (migrations × N) | few, large, regulated tenants |
| Schema per tenant | strong | medium | tens to hundreds of tenants |
| Shared schema + \`tenant_id\` | relies on discipline + RLS | low | many small tenants |

Pick shared schema + RLS for this project. Every tenant-owned table gets \`tenant_id uuid NOT NULL REFERENCES organizations(id)\` and every index starts with \`tenant_id\`.`,
    },
    {
      title: "Design the schema",
      detail: `Global tables: \`users\`, \`organizations\` (\`slug\`, \`plan\`, \`deleted_at\`), \`memberships\` (\`user_id\`, \`tenant_id\`, \`role\`, unique pair), \`invitations\` (\`tenant_id\`, \`email\`, \`role\`, \`token_hash\`, \`expires_at\`, \`accepted_at\`).

Tenant tables: \`projects\`, \`tasks\`, \`audit_events\`. Use composite foreign keys so a task can only reference a project of the **same** tenant:

\`\`\`sql
ALTER TABLE projects ADD UNIQUE (tenant_id, id);
ALTER TABLE tasks ADD FOREIGN KEY (tenant_id, project_id) REFERENCES projects (tenant_id, id);
\`\`\`

This catches cross-tenant references at the database level, not just in code.`,
    },
    {
      title: "Enable Row-Level Security",
      detail: `Connect as a non-superuser application role (superusers bypass RLS). Set the current tenant per transaction and write policies that read it:

\`\`\`sql
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON projects
  USING (tenant_id = current_setting('app.tenant_id')::uuid)
  WITH CHECK (tenant_id = current_setting('app.tenant_id')::uuid);
\`\`\`

\`\`\`ts
export async function withTenant<T>(tenantId: string, fn: (tx: Tx) => Promise<T>) {
  return db.transaction(async (tx) => {
    await tx.execute(sql\`select set_config('app.tenant_id', \${tenantId}, true)\`);
    return fn(tx);
  });
}
\`\`\`

> [!WARNING]
> Use \`set_config(..., true)\` (transaction-local). A session-level setting on a pooled connection would leak one tenant's id into the next request that borrows the connection.`,
    },
    {
      title: "Resolve the tenant and authorise every request",
      detail: `Tenant resolution: read the \`[org]\` route segment (or subdomain in middleware), look up the organization, then load the current user's membership. If there is no membership, return **404** (not 403) so you do not reveal that the organization exists.

Define permissions as data and check them in one place:

\`\`\`ts
const PERMISSIONS = {
  "project:create": ["owner", "admin", "member"],
  "member:invite": ["owner", "admin"],
  "org:delete": ["owner"],
} as const;
export function can(role: Role, action: keyof typeof PERMISSIONS) {
  return (PERMISSIONS[action] as readonly Role[]).includes(role);
}
\`\`\`

Call \`requirePermission\` in every Server Action and route handler. Hiding buttons in the UI is a convenience, not security.`,
    },
    {
      title: "Build the invitation flow",
      detail: `Generate 32 random bytes, email the raw token in a link, store only its SHA-256 hash. On accept: hash the incoming token, find a non-expired, non-accepted invitation, check the logged-in user's email matches, create the membership and set \`accepted_at\` — all in one transaction.

Edge cases to handle: re-inviting an existing member, inviting while at the member limit, expired links (show a friendly page), and an admin trying to invite someone as **owner** (forbidden; admins cannot grant roles higher than their own).`,
    },
    {
      title: "Plans, limits and feature flags",
      detail: `Store plan definitions in code and the tenant's plan in the database:

\`\`\`ts
export const PLANS = {
  free: { maxProjects: 3, maxMembers: 5, auditLog: false },
  pro: { maxProjects: Infinity, maxMembers: Infinity, auditLog: true },
};
\`\`\`

Check limits inside the same transaction as the insert (\`SELECT count(*) ... FOR UPDATE\` on the organization row) so two parallel "create project" requests cannot exceed the limit. Build a mock checkout page that flips the plan and writes an audit event.`,
    },
    {
      title: "Audit log",
      detail: `Write an \`audit_events\` row for: member invited/joined/removed, role changed, project deleted, plan changed, ownership transferred. Columns: \`tenant_id\`, \`actor_id\`, \`action\`, \`target_type\`, \`target_id\`, \`metadata jsonb\`, \`created_at\`.

Make it append-only: revoke \`UPDATE\` and \`DELETE\` on the table from the app role. Show it in a paginated, filterable table (Pro plan only).`,
    },
    {
      title: "Write isolation tests",
      detail: `Seed two tenants (Acme and Globex) with overlapping data. For every API endpoint and Server Action, write a test that a user of Acme cannot read, update or delete Globex's resources — expect 404.

Also add a test that bypasses the app layer: run \`SELECT * FROM projects\` inside \`withTenant(acmeId)\` and assert that only Acme rows come back. This proves RLS works even if a query forgets its \`WHERE\` clause.`,
    },
  ],
  starter: `### Folder structure

\`\`\`text
multi-tenant-saas/
├── docker-compose.yml          # postgres, mailpit
├── db/
│   ├── migrations/             # includes RLS policies (raw SQL)
│   └── seed.ts                 # two tenants: acme, globex
├── docs/adr/0001-tenancy.md
└── src/
    ├── app/
    │   ├── (auth)/login, signup
    │   ├── o/[org]/projects/...       # tenant-scoped pages
    │   ├── o/[org]/settings/members
    │   └── invite/[token]/page.tsx
    └── lib/
        ├── tenant.ts           # resolveTenant, withTenant
        ├── permissions.ts      # can(), requirePermission()
        ├── plans.ts
        └── audit.ts
\`\`\`

### Commands

\`\`\`bash
npx create-next-app@latest multi-tenant-saas --ts --app
npm install drizzle-orm pg zod nodemailer bcryptjs
npm install -D drizzle-kit vitest @playwright/test
docker compose up -d
\`\`\`

### Libraries

- **Drizzle** — thin, SQL-like ORM; easy to drop down to raw SQL for RLS policies and \`set_config\`.
- **pg** — two connection roles: \`app_migrator\` (owner) and \`app_user\` (subject to RLS).
- **Mailpit** — catches invitation emails locally.`,
  acceptanceCriteria: [
    "A user can belong to two organizations and switch between them; data never mixes",
    "Accessing another tenant's project URL returns 404",
    "With RLS enabled, a raw `SELECT * FROM tasks` inside a tenant transaction returns only that tenant's rows",
    "Viewers cannot create or edit; admins cannot delete the organization or grant owner role",
    "Invitation links are single-use and stop working after 72 hours",
    "Free organizations cannot create a 4th project, even with parallel requests",
    "Every role change and membership change appears in the audit log",
  ],
  testing: [
    "Unit tests for the permission matrix (`can`) covering every role/action pair",
    "Unit tests for plan limit checks and invitation token hashing/expiry",
    "Integration tests against PostgreSQL proving RLS isolation and composite foreign keys",
    "Cross-tenant test suite: every endpoint is called by a user of the other tenant and must 404",
    "Concurrency test for plan limits (5 parallel project creations on a Free plan → exactly 3 exist)",
    "Playwright e2e: sign up, invite a colleague, accept invite in a second browser context, collaborate on a task",
  ],
  architecture: `\`\`\`text
 Request /o/acme/projects
      │
      ▼
 middleware: session ──▶ resolveTenant(slug) ──▶ membership + role
      │
      ▼
 Server Action / Route handler
   requirePermission(role, "project:create")
   checkPlanLimit(tenant)
      │
      ▼
 withTenant(tenantId, tx => ...)   -- set_config('app.tenant_id', ..., true)
      │
      ▼
 PostgreSQL (RLS policies on every tenant table)  +  audit_events (append-only)
\`\`\`

| Layer | Isolation mechanism |
|---|---|
| Routing | tenant slug in URL, membership required |
| Application | permission matrix, plan limits, scoped queries |
| Database | RLS policies, composite FKs, app role without BYPASSRLS |

**Data model:** users ⟷ memberships (role) ⟷ organizations → projects → tasks; organizations → invitations, audit_events.`,
  challenges: [
    "Add subdomain routing (`acme.localhost:3000`) resolved in Next.js middleware",
    "Implement SSO-ready login using a local Keycloak container (OIDC)",
    "Offer per-tenant data export (ZIP of JSON/CSV) and full tenant deletion with a 30-day grace period",
    "Add usage metering (tasks created per month) and show it on a billing page",
    "Migrate one large tenant to its own schema while keeping the app code unchanged",
  ],
  estimatedHours: 45,
};

export default multiTenantSaas;
