import type { Project } from "@/types/content";

const blogPlatform: Project = {
  slug: "blog-platform",
  title: "Blog Platform",
  difficulty: "medium",
  tier: "intermediate",
  summary:
    "Build a full-stack Next.js blog with a Markdown editor, drafts and publishing, tags, comments, full-text search and SEO, backed by PostgreSQL through Prisma.",
  description: `Build a multi-author blog: authors write posts in Markdown, save drafts, preview, and publish; readers browse by tag, search, and comment. Published posts are rendered on the server and cached, so the public site is fast and search-engine friendly, while the editor is an authenticated, interactive area.

This project is about **content modelling and rendering strategy**. You will design a relational schema (users, posts, tags, comments), use **Server Actions** for mutations, use **incremental revalidation** so a newly published post appears without a full rebuild, and add **PostgreSQL full-text search** instead of a \`LIKE '%term%'\` scan.

> [!NOTE]
> Authentication can be a simple credentials login with Auth.js, or you can reuse your \`auth-app\` project. Images are uploaded to the local filesystem (or MinIO if you want an S3-compatible store) — no paid storage.`,
  technologies: ["Next.js (App Router)", "React", "TypeScript", "PostgreSQL", "Prisma", "Auth.js", "Zod", "remark/rehype", "Docker Compose", "Playwright"],
  courses: ["nextjs", "react", "typescript", "postgresql", "database-design"],
  objectives: [
    "Design a normalised relational schema with one-to-many and many-to-many relations",
    "Use Server Components for reads and Server Actions for validated mutations",
    "Apply static rendering with on-demand revalidation (`revalidatePath`/`revalidateTag`)",
    "Render user-written Markdown safely (sanitisation against XSS)",
    "Implement PostgreSQL full-text search with a GIN index",
    "Add SEO essentials: metadata, Open Graph, sitemap, RSS",
  ],
  features: [
    "Authors can create, edit, preview and delete posts written in Markdown",
    "Draft / published / scheduled status; only published posts are publicly visible",
    "Unique, human-readable slugs generated from titles",
    "Tags (many-to-many) with a tag page listing posts",
    "Comments on posts by logged-in users, with author moderation (delete)",
    "Full-text search across titles and bodies with ranked results",
    "Paginated home page, author profile pages and reading-time estimate",
    "Generated `sitemap.xml`, RSS feed and per-post Open Graph metadata",
  ],
  steps: [
    {
      title: "Model the data with Prisma",
      detail: `\`\`\`bash
npx create-next-app@latest blog --ts --app && cd blog
npm install @prisma/client zod && npm install -D prisma
npx prisma init
\`\`\`

\`\`\`text
model User    { id String @id @default(cuid())  email String @unique  name String  role Role @default(READER)  posts Post[]  comments Comment[] }
model Post    { id String @id @default(cuid())  slug String @unique  title String  body String  excerpt String
                status PostStatus @default(DRAFT)  publishedAt DateTime?  authorId String  author User @relation(fields:[authorId], references:[id])
                tags Tag[]  comments Comment[]  updatedAt DateTime @updatedAt  @@index([status, publishedAt]) }
model Tag     { id String @id @default(cuid())  name String @unique  slug String @unique  posts Post[] }
model Comment { id String @id @default(cuid())  body String  postId String  authorId String  createdAt DateTime @default(now()) ... }
\`\`\`

Run Postgres with Docker Compose and \`npx prisma migrate dev\`. Write a \`prisma/seed.ts\` with 2 authors, 20 posts and 8 tags so every page has data from day one. The composite index on \`(status, publishedAt)\` serves the home page query directly.`,
    },
    {
      title: "Add authentication and roles",
      detail: `Set up Auth.js with a Credentials provider (hash passwords with argon2 or bcrypt) and a database session or JWT strategy. Add a role: \`READER\`, \`AUTHOR\`, \`ADMIN\`.

Write one helper and use it in every Server Action and protected page:

\`\`\`ts
export async function requireAuthor() {
  const session = await auth();
  if (!session?.user || session.user.role === "READER") throw new Error("Forbidden");
  return session.user;
}
\`\`\`

Pitfall: hiding an "Edit" button is not authorization. Every Server Action is a public HTTP endpoint — it must check the session **and** that the user owns the post.`,
    },
    {
      title: "Build the editor with Server Actions",
      detail: `The editor is a Client Component with a textarea and a live preview tab. Saving calls a Server Action validated with Zod.

\`\`\`ts
"use server";
const PostInput = z.object({ title: z.string().min(3).max(120), body: z.string().min(1), tags: z.array(z.string()).max(5) });

export async function savePost(id: string | null, formData: FormData) {
  const user = await requireAuthor();
  const input = PostInput.parse({ title: formData.get("title"), body: formData.get("body"), tags: formData.getAll("tags") });
  const post = id ? await updateOwnedPost(user.id, id, input) : await createPost(user.id, input);
  revalidatePath(\`/posts/\${post.slug}\`);
  revalidatePath("/");
  return { slug: post.slug };
}
\`\`\`

Slugs: \`slugify(title)\`, and if it exists append \`-2\`, \`-3\`… Decide whether slugs change after publishing (recommended: they do **not**, because external links would break).`,
    },
    {
      title: "Render Markdown safely",
      detail: `Convert Markdown to HTML on the server with \`unified\` + \`remark-parse\` + \`remark-gfm\` + \`remark-rehype\` + \`rehype-sanitize\` + \`rehype-stringify\`. Add syntax highlighting with \`rehype-pretty-code\` or \`shiki\` if you like.

> [!WARNING]
> Markdown allows raw HTML. Without sanitisation, an author can embed \`<script>\` or \`<img onerror=...>\` and attack every reader (stored XSS). Always run \`rehype-sanitize\` before injecting HTML with \`dangerouslySetInnerHTML\`.

Compute the excerpt (first ~160 chars of plain text) and reading time (words ÷ 200) when saving, not on every render.`,
    },
    {
      title: "Build the public pages with caching",
      detail: `- \`/\` — paginated list of published posts (\`status = PUBLISHED AND publishedAt <= now()\`).
- \`/posts/[slug]\` — post with tags and comments; \`generateStaticParams\` for recent posts and \`dynamicParams = true\` for the rest.
- \`/tags/[slug]\` and \`/authors/[id]\`.

Because pages are cached, every mutation must revalidate what it affects: publishing a post revalidates the home page, the post, its tag pages and the author page. Make a small \`revalidatePostPages(post)\` helper so you cannot forget one.

Scheduled posts: a post with a future \`publishedAt\` stays hidden; set \`export const revalidate = 60\` on the home page so it appears within a minute of its time.`,
    },
    {
      title: "Add comments",
      detail: `Comments are a form with a Server Action. Use \`useOptimistic\` to show the comment immediately, and \`useActionState\` to display validation errors. Store comments as plain text and render them escaped (no Markdown) — simpler and safe.

Authorization rules: anyone logged in can comment; a comment can be deleted by its author, the post's author, or an admin. Write that rule as one pure function \`canDeleteComment(user, comment, post)\` and unit test it.`,
    },
    {
      title: "Implement full-text search",
      detail: `Add a generated \`tsvector\` column and a GIN index in a SQL migration (Prisma supports raw SQL in migrations):

\`\`\`sql
ALTER TABLE "Post" ADD COLUMN search tsvector
  GENERATED ALWAYS AS (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(body, '')), 'B')
  ) STORED;
CREATE INDEX post_search_idx ON "Post" USING GIN (search);
\`\`\`

Query with \`$queryRaw\` using \`websearch_to_tsquery\` (accepts user syntax like \`"exact phrase" -excluded\` safely) and order by \`ts_rank\`. Use \`ts_headline\` to show highlighted snippets. Always pass the term as a parameter, never string-concatenate it into SQL.`,
    },
    {
      title: "SEO, feeds and tests",
      detail: `Add \`generateMetadata\` per post (title, description, \`openGraph\`, canonical URL), \`app/sitemap.ts\`, and an RSS route handler at \`app/feed.xml/route.ts\` that returns \`application/rss+xml\`. Then write tests (see Testing) and run Lighthouse on a post page.`,
    },
  ],
  starter: `### Folder structure

\`\`\`text
blog/
├── docker-compose.yml        # postgres:16
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
├── app/
│   ├── page.tsx              # home (published posts)
│   ├── posts/[slug]/page.tsx
│   ├── tags/[slug]/page.tsx
│   ├── search/page.tsx
│   ├── dashboard/            # author area: posts list, editor
│   ├── sitemap.ts
│   └── feed.xml/route.ts
├── lib/ (db.ts, auth.ts, markdown.ts, slug.ts, permissions.ts, posts.ts)
└── tests/ + e2e/
\`\`\`

### Commands

\`\`\`bash
docker compose up -d
npm install @prisma/client zod next-auth@beta unified remark-parse remark-gfm remark-rehype rehype-sanitize rehype-stringify
npm install -D prisma vitest @playwright/test
npx prisma migrate dev && npx prisma db seed
npm run dev
\`\`\`

### Libraries

- **Prisma** — typed queries and migrations; drop to \`$queryRaw\` for full-text search.
- **Auth.js** — sessions and providers without writing cookie code yourself.
- **unified/remark/rehype** — the standard, pluggable Markdown pipeline with a sanitiser.
- **Zod** — validates every Server Action input.`,
  acceptanceCriteria: [
    "Drafts are never visible on public pages, in search, the sitemap or the RSS feed",
    "Publishing a post makes it appear on the home page without restarting or rebuilding the app",
    "A post containing `<script>alert(1)</script>` renders without executing any script",
    "An author cannot edit or delete another author's post even by calling the Server Action directly",
    "Two posts with the same title get distinct slugs and a published post's slug never changes",
    "Searching `postgres index` returns posts ranked with title matches above body-only matches",
    "Each post page has a correct `<title>`, meta description and Open Graph tags",
    "Comment deletion follows the rule: comment author, post author or admin only",
  ],
  testing: [
    "Unit: `slugify` + uniqueness suffixing, excerpt/reading-time, `canDeleteComment`, Markdown sanitisation (XSS payloads)",
    "Integration: post service functions against a test Postgres (create, publish, ownership checks, search ranking)",
    "Integration: RSS and sitemap route handlers return only published posts",
    "E2E (Playwright): author logs in → writes draft → previews → publishes → post visible to logged-out reader → reader comments",
  ],
  architecture: `A single Next.js app: Server Components read through a service layer; Server Actions mutate and then revalidate cached pages.

\`\`\`text
 Reader ──▶ /, /posts/[slug], /tags/[slug], /search    (Server Components, cached)
                         │ read
                         ▼
                 lib/posts.ts (service) ──Prisma──▶ PostgreSQL
                         ▲                          (Post.search tsvector + GIN)
                         │ write
 Author ──▶ /dashboard editor ──Server Action──▶ requireAuthor → Zod → service
                                                     └──▶ revalidatePath(...)
\`\`\`

| Table | Key columns | Relations |
|---|---|---|
| User | email, name, role | 1–N Post, 1–N Comment |
| Post | slug (unique), status, publishedAt, body, search | N–1 User, N–N Tag, 1–N Comment |
| Tag | name, slug | N–N Post (implicit join table) |
| Comment | body, createdAt | N–1 Post, N–1 User |`,
  challenges: [
    "Add image uploads to the editor stored in MinIO (S3-compatible, runs locally in Docker) with presigned URLs",
    "Add revision history: store each save as a `PostRevision` and allow diff + restore",
    "Threaded comments with a recursive CTE query and depth limit",
    "Generate Open Graph images per post with `next/og`",
    "Add a newsletter: subscribers table and an email digest sent to Mailpit via a cron route",
  ],
  estimatedHours: 35,
};

export default blogPlatform;
