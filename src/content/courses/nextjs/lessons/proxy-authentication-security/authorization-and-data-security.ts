import type { Lesson } from "@/types/content";

const authorizationAndDataSecurity: Lesson = {
  slug: "authorization-and-data-security",
  title: "Authorization, Data Access Layer and Database Integration",
  level: "advanced",
  minutes: 45,
  summary: "Enforce who may do what close to the data with a Data Access Layer and DTOs, avoid layout and Proxy pitfalls, and integrate databases safely: ORMs, pooling, server-only code and migrations.",
  objectives: [
    "Distinguish optimistic checks (Proxy, UI) from secure checks next to the data",
    "Build a Data Access Layer with `server-only`, `React.cache` and DTOs",
    "Implement role-based and ownership-based authorization for reads and mutations",
    "Explain why auth checks in layouts are insufficient",
    "Integrate a database in Next.js: ORMs, connection pooling, dev singletons, transactions and migrations",
  ],
  keyConcepts: ["Authorization", "Data Access Layer (DAL)", "DTO", "server-only", "React.cache", "RBAC", "Ownership check", "Taint APIs", "ORM", "Connection pooling", "Migrations"],

  what: `**Authorization** answers "may this authenticated user do *this* to *that*?": read this invoice, edit this post, delete this project. It is separate from authentication: a valid session says who the caller is, not what they're allowed to touch.

The pattern the Next.js docs recommend is a **Data Access Layer (DAL)**: a server-only module that is the *only* code allowed to talk to the database. Every function in it verifies the session, checks permissions, runs the query, and returns a **Data Transfer Object (DTO)**: a plain object containing only the fields the caller is allowed to see. Server Components, Server Actions and Route Handlers call the DAL instead of the database client.

This lesson also covers the database side of that layer: ORMs, connection management and migrations in a Next.js deployment.`,

  why: `In the App Router, data access is spread across many entry points: dozens of Server Components, Server Actions (public POST endpoints), Route Handlers, \`generateMetadata\` and more. If each one does its own auth check, one forgotten check is a data leak, and broken access control is consistently the top web vulnerability class in OWASP's rankings.

Server Components also make leaks easy in a new way: any prop you pass to a Client Component is serialised into the page payload, visible in the browser even if it is never rendered. Returning full database rows ("the user object") instead of DTOs sends password hashes, emails or internal flags to every visitor.

Centralising checks in a DAL makes the secure path the default path, and keeping database code \`server-only\` makes it impossible to import into client bundles by accident.`,

  how: `1. **Proxy (optional, optimistic):** checks that a session cookie exists and redirects early. Fast, but bypassable.
2. **DAL (secure):** \`verifySession()\` reads and verifies the cookie (signature/DB lookup), wrapped in \`React.cache\` so it runs once per request no matter how many components call it. If invalid it redirects or throws.
3. **Authorization:** each DAL function checks role and ownership, ideally inside the query (\`where: { id, ownerId: session.userId }\`) so data the user can't access is never even loaded.
4. **DTO:** the function maps the row to a minimal object for the caller.
5. **Rendering:** Server Components render DTOs; Client Components receive only DTO fields as props.
6. **Mutations:** Server Actions and Route Handlers call DAL mutation functions that repeat the session and permission checks.

The \`server-only\` package makes the build fail if a DAL module is ever imported from a Client Component, and React's experimental taint APIs can mark objects or values that must never cross to the client.`,

  subtopics: [
    {
      title: "Optimistic vs secure checks, and the layout trap",
      body: `**Optimistic checks** improve UX: hiding an admin link, or Proxy redirecting a visitor without a cookie to \`/login\`. They are not security boundaries, because requests can be crafted and matchers can miss paths.

**Secure checks** happen where the data is read or changed. A specific trap: **layouts don't re-render on client-side navigation** (Partial Rendering), so an auth check in \`app/dashboard/layout.tsx\` runs once, not on each route change. A layout also doesn't control whether its child pages and parallel slots render; they run and appear in the RSC payload regardless. Fetch the user in the layout for display if you like, but perform the check in the DAL function the page calls (or in the page/leaf component itself).`,
    },
    {
      title: "Building the Data Access Layer",
      body: `A DAL module starts with \`import 'server-only'\`, exposes a cached \`verifySession\`, and exports narrow functions such as \`getInvoice(id)\` or \`updatePost(id, input)\`, never the raw database client.

- **\`React.cache\`** memoises a function per request (per server render), so calling \`verifySession()\` in the layout, page and five components costs one verification.
- **DTOs** keep return values minimal and explicit; field-level rules (show the email only to its owner or an admin) live here too.
- **Ownership in the query** (\`findFirst({ where: { id, ownerId } })\`) avoids "load then check" mistakes and makes a missing permission look like a 404, which doesn't reveal that the record exists.
- **Taint APIs** (\`experimental_taintObjectReference\`, \`experimental_taintUniqueValue\`, enabled with \`experimental.taint\`) add a safety net that throws if a tainted object or secret value is passed to a Client Component. They are experimental and supplement DTOs; they don't replace them.`,
      code: {
        language: "typescript",
        filename: "app/lib/dal.ts",
        code: `import 'server-only'
import { cache } from 'react'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { decrypt } from '@/app/lib/session'

export const verifySession = cache(async () => {
  const session = await decrypt((await cookies()).get('session')?.value)
  if (!session?.userId) redirect('/login')
  return { userId: session.userId, role: session.role }
})`,
      },
    },
    {
      title: "Role-based and ownership-based authorization",
      body: `Most apps need two layers:

- **RBAC (role-based):** coarse permissions by role: \`admin\` can manage users, \`editor\` can publish, \`viewer\` can read.
- **Ownership / relationship-based:** fine-grained: a user may edit *their own* posts, members of a workspace may read its documents.

Express rules as one pure function, \`can(user, action, resource)\`, that is easy to unit-test and is called from every DAL function. Deny by default: unknown actions, missing users and locked resources return \`false\`. With \`authInterrupts\` (experimental) you can call \`forbidden()\` or \`unauthorized()\` from \`next/navigation\` to render \`forbidden.tsx\`/\`unauthorized.tsx\` with the right status code.`,
    },
    {
      title: "Database integration concepts",
      body: `Next.js has no built-in database layer; you bring a client (Prisma, Drizzle, Kysely, or a driver like \`pg\`). The Next.js-specific concerns are about **where** and **how many times** that client runs:

- **Server-only:** import the client only in DAL/server modules; secrets such as \`DATABASE_URL\` have no \`NEXT_PUBLIC_\` prefix, so they never reach the browser bundle.
- **Dev hot reload:** \`next dev\` re-evaluates modules on change; creating a client at module scope can open a new pool on every edit. Store it on \`globalThis\` in development.
- **Serverless connection limits:** each function instance opens its own pool, and hundreds of instances can exhaust Postgres's \`max_connections\`. Use a pooler (PgBouncer, RDS Proxy, Supabase/Neon poolers) or HTTP-based drivers, and keep per-instance pools small.
- **Transactions** for multi-step writes (create an order and decrement stock together), and **idempotency** for retried actions.
- **Migrations** run in CI/CD before or during deploy (\`prisma migrate deploy\`, \`drizzle-kit migrate\`), never from request handlers, and are written to be backward compatible because old and new app versions run side by side during a rollout.
- **Caching:** query results can be wrapped in \`'use cache'\` helpers with \`cacheTag\` (Cache Components), but never cache per-user data in a shared cache without the user id in the key.`,
    },
  ],

  syntax: {
    body: "A DAL function combining session verification, an ownership-scoped query and a DTO.",
    code: {
      language: "typescript",
      filename: "app/lib/dal/invoices.ts",
      code: `import 'server-only'
import { notFound } from 'next/navigation'
import { db } from '@/lib/db'
import { verifySession } from '@/app/lib/dal'

export type InvoiceDTO = { id: string; number: string; totalCents: number; status: 'draft' | 'sent' | 'paid' }

export async function getInvoice(id: string): Promise<InvoiceDTO> {
  const session = await verifySession()
  const invoice = await db.invoice.findFirst({
    where: { id, organization: { members: { some: { userId: session.userId } } } }, // authorize in the query
    select: { id: true, number: true, totalCents: true, status: true },             // select = DTO
  })
  if (!invoice) notFound() // same response whether it doesn't exist or isn't yours
  return invoice
}`,
    },
  },

  examples: [
    {
      id: "basic-page-uses-dal",
      title: "Pages call the DAL, never the database client",
      level: "basic",
      language: "tsx",
      filename: "app/invoices/[id]/page.tsx",
      code: `import { getInvoice } from '@/app/lib/dal/invoices'
import { PayButton } from './pay-button' // Client Component

export default async function InvoicePage({ params }: PageProps<'/invoices/[id]'>) {
  const { id } = await params
  const invoice = await getInvoice(id) // auth + authorization + DTO inside

  return (
    <article>
      <h1>Invoice {invoice.number}</h1>
      <p>{(invoice.totalCents / 100).toFixed(2)} EUR</p>
      {/* Only the fields the button needs cross the client boundary */}
      {invoice.status !== 'paid' && <PayButton invoiceId={invoice.id} />}
    </article>
  )
}`,
      explanation: "The page has no auth code of its own and can't forget it: `getInvoice` enforces everything. The Client Component receives an id, not the invoice row, so nothing extra is serialised into the RSC payload.",
    },
    {
      id: "intermediate-db-client",
      title: "A database client that survives hot reload",
      level: "intermediate",
      language: "typescript",
      filename: "lib/db.ts",
      code: `import 'server-only'
import { PrismaClient } from '@prisma/client'

const globalForDb = globalThis as unknown as { db?: PrismaClient }

export const db =
  globalForDb.db ??
  new PrismaClient({ log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'] })

// In development, reuse one client across module re-evaluations
if (process.env.NODE_ENV !== 'production') globalForDb.db = db`,
      explanation: "Without the `globalThis` cache, every hot reload in `next dev` would create a new client and connection pool until the database refuses connections. In production modules are evaluated once per server instance, so a plain module-level client is fine. With serverless deployments, also point `DATABASE_URL` at a connection pooler.",
    },
    {
      id: "model-dal-cache-dto",
      title: "Modelling a request-scoped DAL with DTOs",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Model of a Data Access Layer: per-request memoised session + DTO output.
let dbQueries = 0;
const sessions = { s1: { userId: "u1", role: "user" } };
const posts = [
  { id: "p1", title: "Hello", authorId: "u1", authorEmail: "ada@x.dev", passwordHash: "$2b$..." },
  { id: "p2", title: "Draft", authorId: "u2", authorEmail: "bob@x.dev", passwordHash: "$2b$..." },
];

function createRequestScope(cookie) {
  let sessionPromise = null; // what React.cache gives you: one result per request
  async function verifySession() {
    if (!sessionPromise) {
      sessionPromise = (async () => {
        dbQueries++;
        const s = sessions[cookie];
        if (!s) throw new Error("Unauthenticated");
        return s;
      })();
    }
    return sessionPromise;
  }
  async function getMyPosts() {
    const session = await verifySession(); // auth check lives next to the data
    return posts
      .filter((p) => p.authorId === session.userId)
      .map((p) => ({ id: p.id, title: p.title })); // DTO: no email, no hash
  }
  return { verifySession, getMyPosts };
}

const req = createRequestScope("s1");
const [a, b] = await Promise.all([req.getMyPosts(), req.verifySession()]);
console.log(a, b.role, "queries:", dbQueries);

try {
  await createRequestScope("forged").getMyPosts();
} catch (err) {
  console.log(err.message, "queries:", dbQueries);
}`,
      expectedOutput: `[ { id: 'p1', title: 'Hello' } ] user queries: 1
Unauthenticated queries: 2`,
      explanation: "Two callers in the same request share one session lookup, which is what `React.cache` provides (a new request gets a new scope). The data function filters by the session's user and maps rows to DTOs, so the email and hash never leave the layer. A forged cookie fails inside the DAL even though no page-level check exists.",
    },
    {
      id: "real-world-mutation-transaction",
      title: "Real-world: an authorized mutation inside a transaction",
      level: "real-world",
      language: "typescript",
      filename: "app/lib/dal/projects.ts",
      code: `import 'server-only'
import { db } from '@/lib/db'
import { verifySession } from '@/app/lib/dal'
import { can } from '@/app/lib/permissions'

export async function transferProject(projectId: string, newOwnerId: string) {
  const session = await verifySession()

  return db.$transaction(async (tx) => {
    const project = await tx.project.findUnique({
      where: { id: projectId },
      select: { id: true, ownerId: true, locked: true, workspaceId: true },
    })
    if (!project || !can(session, 'transfer', project)) throw new Error('Forbidden')

    const isMember = await tx.membership.findFirst({
      where: { workspaceId: project.workspaceId, userId: newOwnerId },
    })
    if (!isMember) throw new Error('New owner must be a workspace member')

    await tx.project.update({ where: { id: projectId }, data: { ownerId: newOwnerId } })
    await tx.auditLog.create({
      data: { actorId: session.userId, action: 'project.transfer', targetId: projectId },
    })
    return { id: projectId, ownerId: newOwnerId } // DTO
  })
}`,
      explanation: "The permission check, the membership check, the update and the audit entry happen atomically: if any step fails nothing is written. A Server Action wrapping this function only parses input and calls `updateTag`; the security logic lives in one testable place.",
    },
  ],

  internals: `### How \`server-only\` works

The \`server-only\` package's \`package.json\` uses export conditions: under the \`react-server\` condition (used by the server-component graph) it resolves to an empty module; in any other environment (the client bundle) it resolves to a file that throws. Next.js turns that into a **build-time error** that names the importing client module, so a DAL can never be bundled for the browser. \`client-only\` is the mirror image.

### Why props leak

Everything a Server Component passes to a Client Component is serialised into the RSC payload (embedded in the HTML on first load, fetched on navigation). It is plain text visible in DevTools regardless of whether the Client Component displays it. DTOs and taint APIs both target this boundary: taint registers object references or unique values in a request-scoped registry that React checks while serialising, throwing if one is about to cross.

### \`React.cache\` scope

\`cache(fn)\` memoises by argument identity in a store that lives for one server request. It does not share results between users or requests (unlike \`'use cache'\`), which makes it the right tool for session verification. Calling a cached function outside a React render (for example in a Route Handler) does not memoise.`,

  mistakes: [
    {
      title: "Checking auth only in the layout",
      explanation: "Layouts don't re-render on client navigation and don't control whether child pages render. A page under the layout can still run and serialise data. Check in the DAL the page calls.",
      wrong: { language: "tsx", code: `// app/admin/layout.tsx\nexport default async function AdminLayout({ children }) {\n  const s = await verifySession()\n  if (s.role !== 'admin') redirect('/')\n  return children // pages below fetch data with no checks\n}` },
      right: { language: "typescript", code: `// app/lib/dal/admin.ts\nexport async function listUsers() {\n  const s = await verifySession()\n  if (s.role !== 'admin') forbidden() // or throw\n  return db.user.findMany({ select: { id: true, name: true } })\n}` },
    },
    {
      title: "Passing database rows to Client Components",
      explanation: "The whole object is serialised into the page payload, including fields the component never renders.",
      wrong: { language: "tsx", code: `const user = await db.user.findUnique({ where: { id } })\nreturn <ProfileCard user={user} /> // passwordHash, email, flags all shipped` },
      right: { language: "tsx", code: `const user = await getProfile(id) // DTO: { id, name, avatarUrl }\nreturn <ProfileCard user={user} />` },
    },
    {
      title: "Load then check (or check then forget the scope)",
      explanation: "Fetching by id and then comparing `ownerId` in code is easy to get wrong in one of many call sites. Put the ownership condition in the query so unauthorised rows are never loaded.",
      wrong: { language: "typescript", code: `const doc = await db.doc.findUnique({ where: { id } })\nreturn doc // forgot: doc.ownerId === session.userId` },
      right: { language: "typescript", code: `const doc = await db.doc.findFirst({ where: { id, ownerId: session.userId } })\nif (!doc) notFound()` },
    },
    {
      title: "A new database pool per instance without a pooler",
      explanation: "On serverless platforms many concurrent instances each open a pool; the database runs out of connections under load. Use a connection pooler or an HTTP driver and keep pools small.",
    },
  ],

  bestPractices: [
    "Route all data access through a `server-only` Data Access Layer; don't export the raw database client to components.",
    "Wrap `verifySession` in `React.cache` and call it at the top of every DAL function.",
    "Authorize inside queries (ownership/membership conditions) and deny by default.",
    "Return DTOs with explicit `select`s; pass only needed fields to Client Components.",
    "Don't rely on layouts or Proxy for authorization; they are for UX and optimistic redirects.",
    "Run migrations in CI/CD, make them backward compatible, and use transactions for multi-step writes.",
    "Use a connection pooler for serverless deployments and a `globalThis` singleton client in development.",
    "Unit-test the `can()` policy function and log authorization failures for auditing.",
  ],

  interview: [
    {
      question: "What is a Data Access Layer and why do the Next.js docs recommend it?",
      answer: "A server-only module that is the single gateway to data. Each function verifies the session, checks permissions, queries, and returns a minimal DTO. With many entry points (Server Components, Server Actions, Route Handlers) it makes authorization consistent and impossible to forget, and `server-only` prevents it from being bundled for the client.",
      level: "intermediate",
    },
    {
      question: "Why is an auth check in a root layout not enough?",
      answer: "Layouts are preserved across client navigations (Partial Rendering), so they don't re-run on each route change, and they don't control whether child segments render: pages and parallel slots still execute and appear in the RSC payload. Checks must live close to the data, in the DAL or the page/leaf components.",
      level: "advanced",
    },
    {
      question: "How do you prevent sensitive fields from reaching the browser in an RSC app?",
      answer: "Return DTOs with only the needed fields, pass minimal props to Client Components, mark server modules with `server-only`, keep secrets in non-`NEXT_PUBLIC_` env vars, and optionally use React's experimental taint APIs to throw if a tainted object or value is serialised to the client.",
      level: "advanced",
    },
    {
      question: "What changes about database connections when a Next.js app runs on serverless functions?",
      answer: "Each function instance holds its own connections, and the platform can scale to many instances quickly, exhausting the database's connection limit. Mitigations: a connection pooler (PgBouncer, RDS Proxy, provider poolers), HTTP-based drivers, small per-instance pools, and avoiding long-held connections. In development, a `globalThis` singleton prevents pool leaks on hot reload.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "can-policy",
      title: "Write a deny-by-default authorization policy",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`can(user, action, resource)\`.
- \`user\`: \`null\` or \`{ id, role }\` where \`role\` is \`"admin"\`, \`"editor"\` or \`"viewer"\`
- \`resource\`: \`{ ownerId, visibility: "public" | "private", collaborators: string[], locked?: boolean }\`

Rules:
1. Admins may do anything.
2. Unknown actions (anything other than \`read\`, \`update\`, \`delete\`) are denied.
3. \`read\`: allowed if the resource is public (even for \`null\` users), or the user is the owner or a collaborator.
4. \`update\`: owner, or a collaborator whose role is \`editor\`. Denied if \`locked\`.
5. \`delete\`: owner only. Denied if \`locked\`.
6. Everything else is denied; \`null\` users can only read public resources.`,
      requirements: ["Deny by default", "Locked resources block update/delete for non-admins", "Return a boolean"],
      input: `can({ id: "u2", role: "editor" }, "update", { ownerId: "u1", visibility: "private", collaborators: ["u2"] })`,
      expectedOutput: "true",
      starter: `function can(user, action, resource) {
  if (!user) return false;
  return user.id === resource.ownerId;
}
`,
      hints: [
        "Handle admin first, then compute `isOwner` and `isCollaborator` (both false for a null user).",
        "Use a `switch (action)` with a `default: return false`.",
        "Check `resource.locked` inside the `update` and `delete` branches.",
      ],
      tests: [
        { description: "editor collaborator can update", call: `can({ id: "u2", role: "editor" }, "update", { ownerId: "u1", visibility: "private", collaborators: ["u2"] })`, expected: true },
        { description: "viewer collaborator cannot update", call: `can({ id: "u3", role: "viewer" }, "update", { ownerId: "u1", visibility: "private", collaborators: ["u3"] })`, expected: false },
        { description: "anonymous can read public only", call: `[can(null, "read", { ownerId: "u1", visibility: "public", collaborators: [] }), can(null, "read", { ownerId: "u1", visibility: "private", collaborators: [] })]`, expected: [true, false] },
        { description: "only owner deletes", call: `[can({ id: "u1", role: "viewer" }, "delete", { ownerId: "u1", visibility: "private", collaborators: [] }), can({ id: "u2", role: "editor" }, "delete", { ownerId: "u1", visibility: "private", collaborators: ["u2"] })]`, expected: [true, false] },
        { description: "locked blocks owner update but not admin", call: `[can({ id: "u1", role: "viewer" }, "update", { ownerId: "u1", visibility: "private", collaborators: [], locked: true }), can({ id: "a", role: "admin" }, "delete", { ownerId: "u1", visibility: "private", collaborators: [], locked: true })]`, expected: [false, true], hidden: true },
        { description: "unknown action denied, even for owner", call: `can({ id: "u1", role: "editor" }, "share", { ownerId: "u1", visibility: "public", collaborators: [] })`, expected: false, hidden: true },
        { description: "collaborator can read private", call: `can({ id: "u3", role: "viewer" }, "read", { ownerId: "u1", visibility: "private", collaborators: ["u3"] })`, expected: true, hidden: true },
      ],
      solution: `function can(user, action, resource) {
  if (user && user.role === "admin") return true;
  const isOwner = Boolean(user) && user.id === resource.ownerId;
  const isCollaborator = Boolean(user) && resource.collaborators.includes(user.id);

  switch (action) {
    case "read":
      return resource.visibility === "public" || isOwner || isCollaborator;
    case "update":
      if (resource.locked) return false;
      return isOwner || (isCollaborator && user.role === "editor");
    case "delete":
      if (resource.locked) return false;
      return isOwner;
    default:
      return false;
  }
}`,
      explanation: "The function is pure and deny-by-default: unknown actions and missing relationships fall through to `false`. Keeping the policy in one function means every DAL function (and its tests) use identical rules. Role (editor) and relationship (collaborator) are combined for updates, which is typical of real products.",
    },
    {
      kind: "code",
      id: "post-dto",
      title: "Shape a DTO with field-level rules",
      difficulty: "easy",
      language: "javascript",
      prompt: `Implement \`toPostDTO(post, viewer)\`.
- \`post\`: \`{ id, title, body, authorId, authorEmail, status: "draft" | "published", internalNotes }\`
- \`viewer\`: \`null\` or \`{ id, role }\`

Rules:
1. Drafts are visible only to their author or an admin; otherwise return \`null\`.
2. Everyone else who can see the post gets \`{ id, title, body, authorId }\`.
3. The author **and** admins additionally get \`status\` and \`authorEmail\`.
4. Only admins additionally get \`internalNotes\`.
No other fields may appear.`,
      requirements: ["Return a new object (never the input)", "Exact field sets per viewer type", "Hidden drafts return null"],
      input: `toPostDTO({ id: "p1", title: "T", body: "B", authorId: "u1", authorEmail: "a@x.dev", status: "published", internalNotes: "n" }, null)`,
      expectedOutput: `{ id: 'p1', title: 'T', body: 'B', authorId: 'u1' }`,
      starter: `function toPostDTO(post, viewer) {
  return post;
}
`,
      hints: ["Compute `isAuthor` and `isAdmin` first (false for null viewers).", "Build the base object, then conditionally add fields with `if` statements."],
      tests: [
        { description: "public view of a published post", call: `toPostDTO({ id: "p1", title: "T", body: "B", authorId: "u1", authorEmail: "a@x.dev", status: "published", internalNotes: "n" }, null)`, expected: { id: "p1", title: "T", body: "B", authorId: "u1" } },
        { description: "author sees status and email", call: `toPostDTO({ id: "p1", title: "T", body: "B", authorId: "u1", authorEmail: "a@x.dev", status: "draft", internalNotes: "n" }, { id: "u1", role: "viewer" })`, expected: { id: "p1", title: "T", body: "B", authorId: "u1", status: "draft", authorEmail: "a@x.dev" } },
        { description: "draft hidden from others", call: `toPostDTO({ id: "p1", title: "T", body: "B", authorId: "u1", authorEmail: "a@x.dev", status: "draft", internalNotes: "n" }, { id: "u2", role: "editor" })`, expected: null },
        { description: "admin sees everything allowed", call: `toPostDTO({ id: "p1", title: "T", body: "B", authorId: "u1", authorEmail: "a@x.dev", status: "draft", internalNotes: "n", passwordHash: "x" }, { id: "a", role: "admin" })`, expected: { id: "p1", title: "T", body: "B", authorId: "u1", status: "draft", authorEmail: "a@x.dev", internalNotes: "n" }, hidden: true },
        { description: "extra fields are never copied", call: `Object.keys(toPostDTO({ id: "p1", title: "T", body: "B", authorId: "u1", authorEmail: "e", status: "published", internalNotes: "n", secret: 1 }, { id: "u9", role: "viewer" }))`, expected: ["id", "title", "body", "authorId"], hidden: true },
      ],
      solution: `function toPostDTO(post, viewer) {
  const isAdmin = Boolean(viewer) && viewer.role === "admin";
  const isAuthor = Boolean(viewer) && viewer.id === post.authorId;
  if (post.status === "draft" && !isAuthor && !isAdmin) return null;

  const dto = { id: post.id, title: post.title, body: post.body, authorId: post.authorId };
  if (isAuthor || isAdmin) {
    dto.status = post.status;
    dto.authorEmail = post.authorEmail;
  }
  if (isAdmin) dto.internalNotes = post.internalNotes;
  return dto;
}`,
      explanation: "Building the DTO from an allow-list of fields means new columns added to the database later (like `passwordHash` or `secret`) are never exposed by accident. Returning `null` for hidden drafts lets the caller respond with `notFound()`, which doesn't confirm the draft exists.",
    },
    {
      kind: "self-check",
      id: "design-dal",
      title: "Design the DAL for a multi-tenant notes app",
      difficulty: "hard",
      language: "typescript",
      prompt: "Design `app/lib/dal/notes.ts` for an app where users belong to workspaces and notes belong to workspaces. Members can read notes; editors and the note's author can edit; only workspace admins can delete. Write `getNote(id)`, `listNotes(workspaceId)`, `updateNote(id, input)` and `deleteNote(id)`.",
      requirements: ["server-only module", "Cached session verification", "Membership enforced in queries", "DTOs only"],
      hints: ["Look up the membership row (user, workspace, role) once per call and base decisions on it.", "Return `notFound()` (or `null`) when the user is not a member, so existence isn't revealed."],
      checklist: [
        "The module imports `server-only` and never exports the database client",
        "Every function calls a `React.cache`-wrapped `verifySession()` first",
        "Queries include the workspace membership condition rather than checking after loading",
        "`updateNote` allows editors and the author; `deleteNote` allows only workspace admins; both deny by default",
        "Functions return DTOs with explicit fields, never raw rows",
        "Multi-step writes (e.g. update + audit log) use a transaction",
      ],
      solution: `import 'server-only'
import { notFound, forbidden } from 'next/navigation'
import { db } from '@/lib/db'
import { verifySession } from '@/app/lib/dal'

type NoteDTO = { id: string; title: string; body: string; authorId: string; updatedAt: string }
const select = { id: true, title: true, body: true, authorId: true, updatedAt: true } as const
const toDTO = (n: { id: string; title: string; body: string; authorId: string; updatedAt: Date }): NoteDTO =>
  ({ ...n, updatedAt: n.updatedAt.toISOString() })

async function membershipFor(noteId: string, userId: string) {
  const note = await db.note.findFirst({
    where: { id: noteId, workspace: { members: { some: { userId } } } },
    select: { ...select, workspace: { select: { members: { where: { userId }, select: { role: true } } } } },
  })
  if (!note) notFound()
  return { note, role: note.workspace.members[0].role as 'admin' | 'editor' | 'member' }
}

export async function getNote(id: string) {
  const { userId } = await verifySession()
  const { note } = await membershipFor(id, userId)
  return toDTO(note)
}

export async function listNotes(workspaceId: string) {
  const { userId } = await verifySession()
  const notes = await db.note.findMany({
    where: { workspaceId, workspace: { members: { some: { userId } } } },
    select, orderBy: { updatedAt: 'desc' },
  })
  return notes.map(toDTO)
}

export async function updateNote(id: string, input: { title: string; body: string }) {
  const { userId } = await verifySession()
  const { note, role } = await membershipFor(id, userId)
  if (!(role === 'editor' || role === 'admin' || note.authorId === userId)) forbidden()
  const updated = await db.$transaction(async (tx) => {
    const n = await tx.note.update({ where: { id }, data: input, select })
    await tx.auditLog.create({ data: { actorId: userId, action: 'note.update', targetId: id } })
    return n
  })
  return toDTO(updated)
}

export async function deleteNote(id: string) {
  const { userId } = await verifySession()
  const { role } = await membershipFor(id, userId)
  if (role !== 'admin') forbidden()
  await db.note.delete({ where: { id } })
}`,
      explanation: "Membership is part of every query, so non-members get a 404 and never load data. Role checks are explicit and deny by default; `forbidden()` requires the experimental `authInterrupts` flag (throwing an Error works otherwise). DTOs convert dates to strings and include only the listed fields, and the update plus audit entry are atomic.",
    },
  ],

  quiz: [
    {
      id: "q-az-layout",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "An auth check in `app/dashboard/layout.tsx` runs again on every client-side navigation between dashboard pages.",
      answer: false,
      explanation: "Layouts are preserved and don't re-render on navigation, so checks there don't run per route change. Put checks in the DAL or pages.",
    },
    {
      id: "q-az-server-only",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What happens if a Client Component imports a module that starts with `import 'server-only'`?",
      options: ["The module silently runs in the browser", "The build fails with an error", "Next.js converts it to a Server Action", "Only the exports used are bundled"],
      answer: 1,
      optionNotes: ["Preventing that is the package's whole purpose.", null, "Only `'use server'` creates Server Functions.", "Tree-shaking does not bypass the guard."],
      explanation: "`server-only` resolves to a throwing module outside the server graph, which Next.js reports as a build error.",
    },
    {
      id: "q-az-leak",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "The Avatar component only renders `user.image`. Is anything leaked?",
      code: { language: "tsx", code: `// Server Component\nconst user = await db.user.findUnique({ where: { id } })\nreturn <Avatar user={user} /> // 'use client'` },
      options: ["No, only rendered fields are sent", "Yes, the whole `user` object is serialised into the RSC payload", "Yes, but only in development", "No, Client Components can't receive objects"],
      answer: 1,
      optionNotes: ["Serialisation includes every prop field, rendered or not.", null, "Production payloads include the props too.", "Plain objects are serialisable props."],
      explanation: "Props to Client Components are serialised in full. Pass a DTO such as `{ image }`.",
    },
    {
      id: "q-az-where",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Where must the check 'only project owners can delete' be enforced? (Select all that apply)",
      options: ["In the DAL function or Server Action that performs the delete", "In the database query/transaction (owner condition)", "Only by hiding the Delete button", "Only in `proxy.ts`"],
      answers: [0, 1],
      optionNotes: [null, null, "Hiding UI is an optimistic check; the endpoint can be called directly.", "Proxy can be bypassed and runs before routing, without the data."],
      explanation: "Authorization belongs where the mutation happens, ideally expressed in the query itself.",
    },
    {
      id: "q-az-pool",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "After moving to a serverless platform, Postgres errors with 'too many clients' during traffic spikes. Best fix?",
      options: ["Increase `max_connections` to 100,000", "Put a connection pooler (or HTTP driver) between functions and Postgres", "Open a new connection per query and close it", "Cache the database client in a Client Component"],
      answer: 1,
      optionNotes: ["Each connection costs memory; the limit exists for a reason.", null, "Connection setup per query is slow and still spikes connection counts.", "Client Components run in the browser and must never hold DB clients."],
      explanation: "Many function instances each open pools; a pooler multiplexes them onto a small number of database connections.",
    },
    {
      id: "q-az-cache",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which React function deduplicates `verifySession()` within a single server request? (function name)",
      accepted: ["cache", "React.cache"],
      explanation: "`React.cache` memoises per request, so many components can call `verifySession()` for one verification.",
    },
  ],

  recap: [
    "Authorization decides what an authenticated user may do; enforce it next to the data, not in UI, layouts or Proxy alone.",
    "A Data Access Layer is the single, `server-only` gateway to data: verify session, check permissions, query, return DTOs.",
    "`React.cache` makes `verifySession` cheap to call everywhere within one request.",
    "Put ownership/membership conditions in queries and deny by default; respond with not-found to avoid revealing existence.",
    "Everything passed to Client Components is serialised: pass DTOs; taint APIs are an experimental extra guard.",
    "Database integration: server-only clients, dev singleton on `globalThis`, poolers for serverless, transactions, CI-run backward-compatible migrations.",
  ],

  flashcards: [
    { id: "fc-az-dal", kind: "definition", front: "Data Access Layer (DAL)", back: "Server-only module through which all data access flows; verifies the session, authorizes, queries and returns DTOs." },
    { id: "fc-az-dto", kind: "concept", front: "Why DTOs in an RSC app?", back: "Props to Client Components are serialised in full; DTOs ensure only intended fields leave the server." },
    { id: "fc-az-layout", kind: "mistake", front: "Why not authorize in a layout?", back: "Layouts don't re-render on navigation and don't stop child pages from rendering and serialising data." },
    { id: "fc-az-serverless", kind: "interview", front: "Serverless + Postgres connection problem?", back: "Many instances × pools exhaust connections; use a pooler or HTTP driver and small pools." },
    { id: "fc-az-taint", kind: "syntax", front: "Enable React taint APIs in Next.js", back: "`experimental: { taint: true }` in next.config, then `experimental_taintObjectReference` / `experimental_taintUniqueValue`." },
  ],

  references: [
    { label: "Next.js: Data Security guide", url: "https://nextjs.org/docs/app/guides/data-security" },
    { label: "Next.js: Authentication guide (Authorization, DAL, DTO)", url: "https://nextjs.org/docs/app/guides/authentication" },
    { label: "React: cache", url: "https://react.dev/reference/react/cache" },
    { label: "React: experimental_taintObjectReference", url: "https://react.dev/reference/react/experimental_taintObjectReference" },
    { label: "OWASP Top 10: Broken Access Control", url: "https://owasp.org/Top10/A01_2021-Broken_Access_Control/" },
  ],
};

export default authorizationAndDataSecurity;
