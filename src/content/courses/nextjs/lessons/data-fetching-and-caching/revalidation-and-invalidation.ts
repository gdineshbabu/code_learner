import type { Lesson } from "@/types/content";

const revalidationAndInvalidation: Lesson = {
  slug: "revalidation-and-invalidation",
  title: "Revalidation and Cache Invalidation",
  level: "advanced",
  minutes: 40,
  summary: "Keep cached data fresh: time-based revalidation with cacheLife, on-demand invalidation with revalidateTag, updateTag and revalidatePath, refresh(), CMS webhooks and multi-instance concerns.",
  objectives: [
    "Choose between time-based and on-demand revalidation",
    "Use `revalidateTag(tag, 'max')`, `updateTag`, `revalidatePath` and `refresh` for the right scenarios",
    "Build a secure CMS webhook Route Handler that invalidates tags",
    "Explain how invalidation affects the server cache, the static shell and the client cache",
    "Recognise legacy revalidation APIs (`export const revalidate`, `next.revalidate`, `res.revalidate`)",
  ],
  keyConcepts: ["Time-based revalidation", "On-demand revalidation", "revalidateTag", "updateTag", "revalidatePath", "refresh()", "Read-your-own-writes", "Stale-while-revalidate", "Webhook"],

  what: `**Revalidation** is how cached data gets updated. Next.js offers two triggers:

- **Time-based:** a cached result is refreshed after its \`cacheLife\` window (\`revalidate\`), using stale-while-revalidate.
- **On-demand:** after a mutation or an external event, you invalidate specific data yourself:
  - \`revalidateTag(tag, "max")\`: mark everything tagged \`tag\` as stale; the next visitor gets stale content while fresh content is generated in the background.
  - \`updateTag(tag)\`: immediately expire tagged data, so the next read waits for fresh data (read-your-own-writes). Server Actions only.
  - \`revalidatePath(path)\`: invalidate everything cached for a route path.
  - \`refresh()\`: re-run the current route's dynamic work from a Server Action **without** touching cached data.`,

  why: `A cache without a good invalidation story forces a bad trade-off: short lifetimes (expensive and still slightly stale) or long lifetimes (cheap but wrong after edits).

On-demand revalidation removes the trade-off. A blog can cache posts for 30 days *and* show an edit within seconds, because the publish event invalidates exactly the affected tags. An admin who saves a product expects to see the change immediately: \`updateTag\` guarantees that their next view is fresh, while \`revalidateTag(..., "max")\` lets a high-traffic catalogue refresh in the background without making anyone wait.

Getting this wrong shows up as the classic bug reports: "I saved but still see the old value", or "every publish makes the site slow for a minute".`,

  how: `Cache entries carry **tags** (from \`cacheTag()\` in a \`use cache\` scope, or \`fetch(url, { next: { tags } })\`) and are associated with the **route paths** that render them.

1. **\`revalidateTag(tag, profile)\`** marks tagged entries as stale. Nothing is recomputed at call time: the **next request** for that data is served the stale value and triggers a background regeneration. The \`profile\` sets how long stale content may still be served (\`"max"\` ≈ one year, effectively always serve stale while refreshing). \`{ expire: 0 }\` means never serve stale: the next request blocks. Callable from Server Actions and Route Handlers.
2. **\`updateTag(tag)\`** expires tagged entries immediately. In a Server Action, Next.js re-renders the current route, sends the fresh UI in the action response and clears the client's prefetch and back/forward caches.
3. **\`revalidatePath(path, type?)\`** invalidates the cached data for a page, or for a layout and everything beneath it (\`type: "layout"\`). Use the route file path (the rewrite *destination*), and pass \`type\` when the path contains a dynamic segment pattern like \`/product/[slug]\`.
4. **\`refresh()\`** (Server Actions only) re-renders the current route's uncached work and clears back/forward pages, but does not invalidate tagged data.

Because regeneration is request-driven, pages using a tag revalidate as they are visited, not all at once, which protects your data source after a large invalidation.`,

  subtopics: [
    {
      title: "Time-based revalidation with cacheLife",
      body: `Time-based revalidation is the lifetime you already set with \`cacheLife\`. After \`revalidate\` seconds, the next request is served the cached value and a background refresh starts; after \`expire\` with no traffic, the next request waits.

Use it for data that changes on its own schedule without telling you: exchange rates (\`minutes\`), weather (\`hours\`), a third-party feed. For data you control (CMS, admin panels, your own database), prefer a long lifetime plus on-demand invalidation, so you do not refresh unchanged data every few minutes.`,
      code: {
        language: "typescript",
        filename: "app/lib/rates.ts",
        code: `import { cacheLife, cacheTag } from "next/cache";

export async function getRates() {
  "use cache";
  cacheLife("minutes");   // stale 5m, revalidate 1m, expire 1h
  cacheTag("rates");
  const res = await fetch("https://fx.example.com/latest");
  return res.json();
}`,
      },
    },
    {
      title: "revalidateTag vs updateTag",
      body: `Both invalidate by tag, but with different guarantees:

| | \`updateTag(tag)\` | \`revalidateTag(tag, "max")\` |
| --- | --- | --- |
| Where | Server Actions only | Server Actions and Route Handlers |
| Behaviour | expires immediately; next read waits for fresh data | stale-while-revalidate |
| Client cache | refreshes the current route, clears prefetches | unchanged |
| Use case | read-your-own-writes (the user sees their change) | background refresh (slight delay OK) |

The single-argument \`revalidateTag(tag)\` is **deprecated**: it behaves like \`{ expire: 0 }\`. Migrate to \`updateTag\` in Server Actions or \`revalidateTag(tag, "max")\`.`,
      code: {
        language: "typescript",
        filename: "app/posts/actions.ts",
        code: `"use server";
import { updateTag, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";

export async function publishPost(formData: FormData) {
  const session = await requireEditor();          // always authorise inside actions
  const post = await db.post.create({ data: { title: String(formData.get("title")), authorId: session.userId } });

  updateTag("posts");                // the editor's next view is fresh
  updateTag(\`post-\${post.id}\`);
  revalidateTag("homepage", "max");  // public home page can refresh in the background
  redirect(\`/posts/\${post.id}\`);    // redirect throws: call invalidation first
}`,
      },
    },
    {
      title: "revalidatePath and refresh",
      body: `\`revalidatePath\` is useful when you do not know which tags a route uses: \`revalidatePath("/blog/hello")\` refreshes one page; \`revalidatePath("/blog/[slug]", "page")\` refreshes all pages matching the pattern; \`revalidatePath("/dashboard", "layout")\` refreshes a layout and everything below it. Prefer tags when you can: they target server-side cached data precisely and avoid over-invalidating.

\`refresh()\` solves a different problem: after a Server Action changes data that is **not cached** (for example a per-user list rendered at request time), you only need the current page to re-render. It does not touch the server cache.`,
      code: {
        language: "typescript",
        filename: "app/settings/actions.ts",
        code: `"use server";
import { refresh, revalidatePath } from "next/cache";

export async function toggleNotifications() {
  await saveUserSetting("notifications", "toggle");
  refresh();                       // uncached per-user UI re-renders
}

export async function renameWorkspace(name: string) {
  await db.workspace.update({ data: { name } });
  revalidatePath("/(app)/[workspace]", "layout"); // every page under the workspace layout
}`,
      },
    },
    {
      title: "On-demand revalidation from a CMS webhook",
      body: `Headless CMSs, e-commerce platforms and payment providers can call a URL when content changes. A **Route Handler** receives the webhook, verifies it, maps the event to tags and calls \`revalidateTag\`.

- **Verify the sender**: a shared secret in a header (compare in constant time) or an HMAC signature of the body.
- \`updateTag\` is not available outside Server Actions; use \`revalidateTag(tag, "max")\`, or \`revalidateTag(tag, { expire: 0 })\` when stale content must never be served again.
- Return quickly; regeneration happens on the next visit anyway.
- On multiple instances, configure distributed tag coordination in your cache handler so all instances see the invalidation.`,
    },
    {
      title: "Legacy: revalidation in the previous model and the Pages Router",
      body: `You will see these in older code:

- **Route segment config (App Router, previous model):** \`export const revalidate = 60\` set a route-level ISR window (lowest value across layouts and page wins). Removed when Cache Components is enabled; use \`cacheLife\`.
- **fetch options:** \`fetch(url, { next: { revalidate: 60, tags: ["posts"] } })\`. Tags set this way still work with \`revalidateTag\`/\`updateTag\`.
- **\`unstable_cache(fn, keys, { revalidate, tags })\`** for non-\`fetch\` data.
- **Pages Router:** \`return { props, revalidate: 60 }\` from \`getStaticProps\`, and \`await res.revalidate("/path")\` in an API route for on-demand ISR.
- **\`revalidateTag(tag)\` with one argument:** deprecated since Next.js 16.`,
      code: {
        language: "typescript",
        filename: "pages/api/revalidate.ts",
        code: `// LEGACY (Pages Router) on-demand ISR
export default async function handler(req, res) {
  if (req.query.secret !== process.env.REVALIDATE_SECRET) {
    return res.status(401).json({ message: "Invalid token" });
  }
  await res.revalidate(\`/blog/\${req.query.slug}\`);
  return res.json({ revalidated: true });
}`,
      },
    },
  ],

  syntax: {
    body: "The revalidation APIs in Next.js 16 (all from `next/cache`).",
    code: {
      language: "typescript",
      filename: "app/lib/invalidation.ts",
      code: `import { revalidateTag, updateTag, revalidatePath, refresh, cacheLife, cacheTag } from "next/cache";

// Time-based (inside a "use cache" scope)
cacheLife("hours");
cacheTag("products", "product-42");

// On-demand
revalidateTag("products", "max");          // SWR; Server Actions + Route Handlers
revalidateTag("products", { expire: 0 });  // never serve stale (e.g. from a webhook)
updateTag("product-42");                   // immediate; Server Actions only
revalidatePath("/products/42");            // a literal path
revalidatePath("/products/[id]", "page");  // every page matching a pattern
refresh();                                 // re-render current route; Server Actions only`,
    },
  },

  examples: [
    {
      id: "swr-vs-expire",
      title: "revalidateTag('max') vs updateTag, step by step",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `let dbValue = "v1";
const entry = { value: "v1", stale: false };

async function read(label) {
  if (entry.value === null) {               // expired: block on fresh data
    entry.value = dbValue;
    console.log(label, "-> waited for", entry.value);
  } else if (entry.stale) {                 // stale: serve now, refresh in background
    console.log(label, "-> served stale", entry.value);
    entry.stale = false;
    setTimeout(() => { entry.value = dbValue; }, 10);
  } else {
    console.log(label, "-> hit", entry.value);
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

dbValue = "v2";
entry.stale = true;          // revalidateTag("posts", "max")
await read("visitor A");
await sleep(20);
await read("visitor B");

dbValue = "v3";
entry.value = null;          // updateTag("posts")
await read("editor");`,
      expectedOutput: `visitor A -> served stale v1
visitor B -> hit v2
editor -> waited for v3`,
      explanation: "After `revalidateTag(tag, 'max')` the first visitor still sees the old version but nobody waits; the background refresh makes the next visitor see v2. After `updateTag`, the entry is gone, so the next read waits and is guaranteed to see v3: that is read-your-own-writes.",
    },
    {
      id: "tag-granularity",
      title: "Designing tags: collection and item tags",
      level: "intermediate",
      language: "typescript",
      filename: "app/lib/products.ts",
      code: `import { cacheLife, cacheTag } from "next/cache";

export async function getProduct(id: string) {
  "use cache";
  cacheLife("days");
  cacheTag("products", \`product-\${id}\`);        // collection + item
  return db.product.findUnique({ where: { id } });
}

export async function getProductsByCategory(category: string) {
  "use cache";
  cacheLife("days");
  cacheTag("products", \`category-\${category}\`);
  return db.product.findMany({ where: { category } });
}

// Editing one product:  updateTag(\`product-\${id}\`); updateTag(\`category-\${product.category}\`)
// Bulk price import:    revalidateTag("products", "max")`,
      explanation: "Tag each entry with a broad collection tag and narrow item tags. Single edits invalidate only what changed; bulk operations can sweep the whole collection with stale-while-revalidate so the site stays fast.",
    },
    {
      id: "webhook-route",
      title: "A verified CMS webhook Route Handler",
      level: "advanced",
      language: "typescript",
      filename: "app/api/webhooks/cms/route.ts",
      code: `import { revalidateTag } from "next/cache";
import { timingSafeEqual } from "node:crypto";

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function POST(request: Request) {
  const secret = request.headers.get("x-webhook-secret") ?? "";
  if (!safeEqual(secret, process.env.CMS_WEBHOOK_SECRET!)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const event = (await request.json()) as { type: string; slug?: string };
  const tags =
    event.type === "post.published" || event.type === "post.deleted"
      ? ["posts", \`post-\${event.slug}\`]
      : event.type === "settings.updated"
        ? ["settings"]
        : [];

  if (tags.length === 0) return Response.json({ error: "Unknown event" }, { status: 400 });
  for (const tag of tags) revalidateTag(tag, "max");
  return Response.json({ revalidated: tags });
}`,
      explanation: "The handler authenticates the caller with a constant-time comparison, maps CMS events to tags and marks them stale. `updateTag` is not allowed here (Route Handler), so `revalidateTag(..., 'max')` is used; switch to `{ expire: 0 }` for content such as a takedown that must disappear immediately.",
    },
    {
      id: "admin-flow",
      title: "Real-world: an admin edit with immediate feedback",
      level: "real-world",
      language: "tsx",
      filename: "app/admin/products/[id]/actions.ts",
      code: `"use server";
import { updateTag, revalidateTag } from "next/cache";
import { z } from "zod";

const Input = z.object({ id: z.string(), price: z.coerce.number().positive() });

export async function updatePrice(_prev: unknown, formData: FormData) {
  const admin = await requireRole("admin");
  const parsed = Input.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: "Invalid price" };

  const product = await db.product.update({
    where: { id: parsed.data.id },
    data: { price: parsed.data.price, updatedBy: admin.id },
  });

  updateTag(\`product-\${product.id}\`);          // admin sees the new price right away
  revalidateTag(\`category-\${product.category}\`, "max"); // listings refresh in the background
  return { ok: true };
}`,
      explanation: "The admin's own page is refreshed through `updateTag` in the same Server Action response, while category listings (high traffic, shared) refresh lazily. Authorisation is checked inside the action because actions are reachable by direct POST requests.",
    },
  ],

  internals: `### Tags and paths are metadata on cache entries

Every cache entry (a \`use cache\` result, a tagged \`fetch\`, a prerendered route) records its tags plus implicit tags derived from the route path that rendered it. \`revalidatePath\` works by invalidating those implicit path tags, which is why it must be given the route file path (rewrite destination), and why \`type: "layout"\` reaches everything below a layout.

### What an invalidation call actually does

Conceptually, \`revalidateTag\` and \`updateTag\` record an invalidation timestamp for the tag in the cache handler, rather than deleting and recomputing entries eagerly. When an entry is read, its creation time is compared with the latest invalidation of any of its tags:

- invalidated with a nonzero \`expire\` profile (e.g. \`"max"\`): the entry is **stale**, served once while a background regeneration runs;
- invalidated with \`expire: 0\` (or \`updateTag\`): the entry is treated as a **miss**, and the reader waits.

This lazy design means invalidating a tag used by 100,000 pages costs nothing up front; pages regenerate as they are visited.

### Client cache effects

In a Server Action, \`updateTag\`, \`revalidatePath\` and \`revalidateTag\` with an \`expire: 0\` profile re-render the current route in the action response and clear prefetched routes and back/forward pages in the router. \`revalidateTag(tag, "max")\` leaves the client cache alone; \`refresh()\` clears only back/forward pages. Calls from Route Handlers never refresh an open page directly.

### Multiple instances

With several server instances, each has its own in-memory cache. Tag invalidations must be propagated through the cache handler (distributed tag coordination) or a shared remote handler, otherwise instance B keeps serving data that instance A invalidated.`,

  mistakes: [
    {
      title: "Calling updateTag from a Route Handler",
      explanation: "`updateTag` throws outside Server Actions. In webhooks and API endpoints use `revalidateTag(tag, 'max')`, or `{ expire: 0 }` for immediate expiry.",
      wrong: { language: "typescript", filename: "app/api/revalidate/route.ts", code: `export async function POST() {\n  updateTag("posts"); // Error: only callable from a Server Action\n}` },
      right: { language: "typescript", filename: "app/api/revalidate/route.ts", code: `export async function POST() {\n  revalidateTag("posts", "max");\n  return Response.json({ ok: true });\n}` },
    },
    {
      title: "Invalidating after redirect()",
      explanation: "`redirect()` throws a control-flow exception, so any code after it never runs. Invalidate first, then redirect.",
      wrong: { language: "typescript", code: `redirect(\`/posts/\${post.id}\`);\nupdateTag("posts"); // never runs` },
      right: { language: "typescript", code: `updateTag("posts");\nredirect(\`/posts/\${post.id}\`);` },
    },
    {
      title: "Using the deprecated single-argument revalidateTag",
      explanation: "`revalidateTag(tag)` without a profile is deprecated and behaves like immediate expiry. Choose explicitly: `updateTag(tag)` in Server Actions or `revalidateTag(tag, 'max')`.",
      wrong: { language: "typescript", code: `revalidateTag("products");` },
      right: { language: "typescript", code: `revalidateTag("products", "max");` },
    },
    {
      title: "Passing the rewrite source to revalidatePath",
      explanation: "`revalidatePath` operates on route files. If `/blog` is rewritten to `/news`, revalidate `/news`. Dynamic route patterns also need the `type` argument.",
      wrong: { language: "typescript", code: `revalidatePath("/blog");             // rewrite source\nrevalidatePath("/product/[slug]");   // missing type` },
      right: { language: "typescript", code: `revalidatePath("/news");\nrevalidatePath("/product/[slug]", "page");` },
    },
    {
      title: "Unauthenticated revalidation endpoints",
      explanation: "A public endpoint that revalidates any tag lets anyone force regenerations and hammer your database. Verify a secret or signature and restrict which tags can be invalidated.",
    },
  ],

  bestPractices: [
    "Tag every cached function with a collection tag and item tags so invalidation can be precise.",
    "Use `updateTag` for the user's own writes and `revalidateTag(tag, 'max')` for shared data that can refresh in the background.",
    "Prefer tags over `revalidatePath`; reach for paths when you cannot know which tags a route uses.",
    "For CMS content, combine a long `cacheLife` (e.g. `max`) with webhook-driven `revalidateTag`.",
    "Authenticate webhooks (secret or HMAC, constant-time compare) and whitelist the tags they can touch.",
    "On multi-instance deployments, verify that invalidations propagate across instances before relying on them.",
  ],

  interview: [
    {
      question: "What is the difference between updateTag and revalidateTag?",
      answer: "`updateTag(tag)` immediately expires tagged entries so the next read waits for fresh data; it is only allowed in Server Actions and also refreshes the current route and client cache, giving read-your-own-writes. `revalidateTag(tag, 'max')` marks entries stale: the next request gets stale content and triggers a background refresh. It works in Server Actions and Route Handlers and does not touch the client cache.",
      level: "intermediate",
    },
    {
      question: "Does calling revalidateTag regenerate all affected pages immediately?",
      answer: "No. It records the invalidation; regeneration is triggered by the next request for each affected entry. This lazy approach avoids a thundering herd against the data source after invalidating a widely used tag.",
      level: "advanced",
    },
    {
      question: "How would you keep a CMS-driven site fresh without short cache windows?",
      answer: "Cache CMS reads with `use cache`, a long `cacheLife` such as `max`, and tags per content type and item. Configure the CMS to call a Route Handler webhook on publish/unpublish; the handler verifies a secret or signature, maps the event to tags and calls `revalidateTag(tag, 'max')` (or `{ expire: 0 }` for takedowns).",
      level: "intermediate",
    },
    {
      question: "When would you call refresh() instead of revalidating?",
      answer: "When a Server Action changed data that is not cached (rendered per request), so the current page just needs to re-run its dynamic work. `refresh()` does not invalidate cached data; if cached data used by other routes changed, use `updateTag` or `revalidatePath`.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "tagged-cache",
      title: "Build a tagged cache with SWR and immediate invalidation",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`createTaggedCache()\` returning an object with:

- \`set(key, value, tags)\`: store a fresh entry with an array of tags.
- \`get(key)\`: return \`{ status, value }\` where status is \`"hit"\` (fresh), \`"stale"\` (marked stale; still return the value) or \`"miss"\` (no entry; \`value\` is \`null\`).
- \`revalidateTag(tag)\`: mark every entry with that tag as **stale** (stale-while-revalidate).
- \`updateTag(tag)\`: **remove** every entry with that tag (the next read is a miss).

Calling \`set\` again on a key replaces it with a fresh entry.`,
      requirements: ["Entries can have several tags", "Invalidation affects only matching entries", "Return plain objects `{ status, value }`"],
      input: `const c = createTaggedCache(); c.set("post:1", "Hello", ["posts", "post-1"]); c.revalidateTag("posts"); c.get("post:1")`,
      expectedOutput: `{ status: "stale", value: "Hello" }`,
      starter: `function createTaggedCache() {
  const entries = new Map();
  return {
    set(key, value, tags) { entries.set(key, { value, tags }); },
    get(key) { return { status: "hit", value: entries.get(key).value }; },
    revalidateTag(tag) {},
    updateTag(tag) {},
  };
}
`,
      hints: [
        "Store `{ value, tags, stale: false }` per key.",
        "`revalidateTag` loops over entries and sets `stale = true` where `tags.includes(tag)`.",
        "`updateTag` deletes matching keys; collect them first or delete while iterating a copy.",
      ],
      tests: [
        { description: "fresh hit", call: `(() => { const c = createTaggedCache(); c.set("a", 1, ["x"]); return c.get("a"); })()`, expected: { status: "hit", value: 1 } },
        { description: "revalidateTag makes entries stale", call: `(() => { const c = createTaggedCache(); c.set("post:1", "Hello", ["posts", "post-1"]); c.revalidateTag("posts"); return c.get("post:1"); })()`, expected: { status: "stale", value: "Hello" } },
        { description: "updateTag removes entries", call: `(() => { const c = createTaggedCache(); c.set("post:1", "Hello", ["posts"]); c.updateTag("posts"); return c.get("post:1"); })()`, expected: { status: "miss", value: null } },
        { description: "other tags are untouched", call: `(() => { const c = createTaggedCache(); c.set("a", 1, ["x"]); c.set("b", 2, ["y"]); c.revalidateTag("x"); c.updateTag("z"); return [c.get("a").status, c.get("b").status]; })()`, expected: ["stale", "hit"] },
        { description: "set refreshes a stale entry", call: `(() => { const c = createTaggedCache(); c.set("a", 1, ["x"]); c.revalidateTag("x"); c.set("a", 2, ["x"]); return c.get("a"); })()`, expected: { status: "hit", value: 2 }, hidden: true },
        { description: "item tag only affects one entry", call: `(() => { const c = createTaggedCache(); c.set("p1", "A", ["products", "product-1"]); c.set("p2", "B", ["products", "product-2"]); c.updateTag("product-1"); return [c.get("p1").status, c.get("p2").status]; })()`, expected: ["miss", "hit"], hidden: true },
        { description: "unknown key is a miss", call: `createTaggedCache().get("nope")`, expected: { status: "miss", value: null }, hidden: true },
      ],
      solution: `function createTaggedCache() {
  const entries = new Map();
  return {
    set(key, value, tags) {
      entries.set(key, { value, tags: tags || [], stale: false });
    },
    get(key) {
      const entry = entries.get(key);
      if (!entry) return { status: "miss", value: null };
      return { status: entry.stale ? "stale" : "hit", value: entry.value };
    },
    revalidateTag(tag) {
      for (const entry of entries.values()) {
        if (entry.tags.includes(tag)) entry.stale = true;
      }
    },
    updateTag(tag) {
      for (const [key, entry] of [...entries]) {
        if (entry.tags.includes(tag)) entries.delete(key);
      }
    },
  };
}`,
      explanation: "`revalidateTag` keeps the value but flags it, so a reader can serve it immediately and refresh in the background. `updateTag` removes it, so the next reader must fetch fresh data. Real Next.js does this lazily with timestamps instead of loops, but the observable behaviour is the same.",
    },
    {
      kind: "code",
      id: "webhook-handler",
      title: "Map CMS webhooks to revalidation",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`handleWebhook(req, secret)\` modelling a webhook Route Handler. \`req\` is \`{ method, headers, body }\` (headers is a plain object with lowercase keys). Return \`{ status, tags }\`:

1. \`method !== "POST"\` → \`{ status: 405, tags: [] }\`.
2. \`headers["x-webhook-secret"] !== secret\` → \`{ status: 401, tags: [] }\`.
3. Map \`body.type\`:
   - \`"post.published"\`, \`"post.updated"\`, \`"post.deleted"\` → \`["posts", "post-<body.slug>"]\`
   - \`"author.updated"\` → \`["authors", "author-<body.id>", "posts"]\`
   - \`"settings.updated"\` → \`["settings"]\`
   - anything else → \`{ status: 400, tags: [] }\`.
4. Success → \`{ status: 200, tags }\`.`,
      requirements: ["Check method before the secret", "Never revalidate when authentication fails", "Return tags in the documented order"],
      input: `handleWebhook({ method: "POST", headers: { "x-webhook-secret": "s3cret" }, body: { type: "post.published", slug: "hello" } }, "s3cret")`,
      expectedOutput: `{ status: 200, tags: ["posts", "post-hello"] }`,
      starter: `function handleWebhook(req, secret) {
  return { status: 200, tags: [] };
}
`,
      hints: [
        "Guard clauses first: method, then secret.",
        "A `switch (req.body.type)` with grouped cases keeps the mapping readable.",
        "Build item tags with template strings like `post-` + slug.",
      ],
      tests: [
        { description: "published post", call: `handleWebhook({ method: "POST", headers: { "x-webhook-secret": "s3cret" }, body: { type: "post.published", slug: "hello" } }, "s3cret")`, expected: { status: 200, tags: ["posts", "post-hello"] } },
        { description: "wrong secret", call: `handleWebhook({ method: "POST", headers: { "x-webhook-secret": "nope" }, body: { type: "post.published", slug: "hello" } }, "s3cret")`, expected: { status: 401, tags: [] } },
        { description: "wrong method", call: `handleWebhook({ method: "GET", headers: {}, body: {} }, "s3cret")`, expected: { status: 405, tags: [] } },
        { description: "unknown event", call: `handleWebhook({ method: "POST", headers: { "x-webhook-secret": "k" }, body: { type: "comment.created" } }, "k")`, expected: { status: 400, tags: [] } },
        { description: "author update also refreshes posts", call: `handleWebhook({ method: "POST", headers: { "x-webhook-secret": "k" }, body: { type: "author.updated", id: 7 } }, "k")`, expected: { status: 200, tags: ["authors", "author-7", "posts"] }, hidden: true },
        { description: "settings", call: `handleWebhook({ method: "POST", headers: { "x-webhook-secret": "k" }, body: { type: "settings.updated" } }, "k")`, expected: { status: 200, tags: ["settings"] }, hidden: true },
        { description: "missing header is unauthorized", call: `handleWebhook({ method: "POST", headers: {}, body: { type: "settings.updated" } }, "k")`, expected: { status: 401, tags: [] }, hidden: true },
      ],
      solution: `function handleWebhook(req, secret) {
  if (req.method !== "POST") return { status: 405, tags: [] };
  if (req.headers["x-webhook-secret"] !== secret) return { status: 401, tags: [] };

  const body = req.body || {};
  let tags;
  switch (body.type) {
    case "post.published":
    case "post.updated":
    case "post.deleted":
      tags = ["posts", "post-" + body.slug];
      break;
    case "author.updated":
      tags = ["authors", "author-" + body.id, "posts"];
      break;
    case "settings.updated":
      tags = ["settings"];
      break;
    default:
      return { status: 400, tags: [] };
  }
  return { status: 200, tags };
}`,
      explanation: "In the real Route Handler each returned tag would be passed to `revalidateTag(tag, 'max')`. Mapping events to an explicit whitelist of tags means a compromised or misconfigured sender cannot invalidate arbitrary caches. In production, also compare secrets in constant time or verify an HMAC signature of the raw body.",
    },
  ],

  quiz: [
    {
      id: "q-update-where",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Where can `updateTag` be called?",
      options: ["Anywhere on the server", "Server Actions only", "Route Handlers only", "Proxy and Route Handlers"],
      answer: 1,
      optionNotes: ["It throws outside Server Actions.", null, "Route Handlers must use revalidateTag.", "Neither: proxy cannot revalidate at all."],
      explanation: "`updateTag` is designed for read-your-own-writes in Server Actions. Use `revalidateTag` elsewhere.",
    },
    {
      id: "q-next-visitor",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A webhook calls `revalidateTag(\"posts\", \"max\")`. What does the next visitor to the blog index see?",
      options: [
        "A blocking render with fresh posts",
        "The cached (stale) posts, while fresh posts are generated in the background",
        "An empty list",
        "A 503 until regeneration completes",
      ],
      answer: 1,
      explanation: "With the `max` profile, stale content is served while revalidation runs. The following visitor gets the fresh version.",
    },
    {
      id: "q-redirect-order",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "After this action, editors still see the old post list. Why?",
      code: { language: "typescript", code: `export async function createPost(formData: FormData) {\n  "use server";\n  const post = await db.post.create({ data: parse(formData) });\n  redirect(\`/posts/\${post.id}\`);\n  updateTag("posts");\n}` },
      options: [
        "`updateTag` needs a second argument",
        "`redirect` throws, so `updateTag` never runs",
        "Server Actions cannot invalidate caches",
        "`db.post.create` must be wrapped in `use cache`",
      ],
      answer: 1,
      explanation: "`redirect()` throws a framework control-flow exception. Invalidate before redirecting.",
    },
    {
      id: "q-lazy",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Calling `revalidateTag` immediately re-renders every page that uses the tag.",
      answer: false,
      explanation: "Revalidation is triggered by the next request to each affected entry, which spreads the regeneration cost over time.",
    },
    {
      id: "q-path-pattern",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Complete the call to revalidate every product page: `revalidatePath(\"/products/[id]\", ______)`",
      accepted: ["\"page\"", "'page'", "page"],
      explanation: "When the path contains a dynamic segment pattern, the `type` argument (`'page'` or `'layout'`) is required.",
    },
    {
      id: "q-choose",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "Which pairings are appropriate? (Select all that apply)",
      options: [
        "User edits their profile in a Server Action → `updateTag(\"user-42\")`",
        "Nightly price import job via Route Handler → `revalidateTag(\"products\", \"max\")`",
        "Legal takedown webhook → `revalidateTag(\"post-9\", { expire: 0 })`",
        "User toggles an uncached per-user setting → `revalidatePath(\"/\", \"layout\")`",
      ],
      answers: [0, 1, 2],
      optionNotes: [null, null, null, "That invalidates the whole app's cache; `refresh()` re-renders the current route without touching cached data."],
      explanation: "Match the guarantee to the need: immediate for own writes and takedowns, background for bulk shared updates, and `refresh()` for uncached UI.",
    },
  ],

  recap: [
    "Time-based revalidation comes from `cacheLife`; on-demand uses `revalidateTag`, `updateTag`, `revalidatePath`.",
    "`revalidateTag(tag, 'max')` = stale-while-revalidate, from Server Actions and Route Handlers; single-argument form is deprecated.",
    "`updateTag(tag)` = immediate expiry and client refresh for read-your-own-writes, Server Actions only.",
    "`revalidatePath` works on route files (use `type` for patterns and layouts); `refresh()` re-renders without invalidating caches.",
    "Invalidation is lazy: entries regenerate on their next request.",
    "Webhooks must be authenticated and map events to a whitelist of tags; multi-instance setups need tag coordination.",
  ],

  flashcards: [
    { id: "fc-rt", kind: "syntax", front: "Recommended revalidateTag call", back: "`revalidateTag(tag, 'max')`: stale-while-revalidate." },
    { id: "fc-ut", kind: "definition", front: "What is `updateTag` for?", back: "Read-your-own-writes in Server Actions: expires tagged data immediately so the next read is fresh." },
    { id: "fc-lazy", kind: "concept", front: "When are pages regenerated after `revalidateTag`?", back: "On their next request, not at call time." },
    { id: "fc-redirect", kind: "mistake", front: "Why invalidate before `redirect()`?", back: "`redirect()` throws; code after it never runs." },
    { id: "fc-legacy", kind: "interview", front: "Legacy equivalents of on-demand ISR?", back: "Pages Router `res.revalidate('/path')`; previous App Router model: `export const revalidate`, `fetch(..., { next: { revalidate, tags } })`." },
  ],

  references: [
    { label: "Next.js: Revalidating", url: "https://nextjs.org/docs/app/getting-started/revalidating" },
    { label: "Next.js: revalidateTag", url: "https://nextjs.org/docs/app/api-reference/functions/revalidateTag" },
    { label: "Next.js: updateTag", url: "https://nextjs.org/docs/app/api-reference/functions/updateTag" },
    { label: "Next.js: revalidatePath", url: "https://nextjs.org/docs/app/api-reference/functions/revalidatePath" },
    { label: "Next.js: refresh", url: "https://nextjs.org/docs/app/api-reference/functions/refresh" },
  ],
};

export default revalidationAndInvalidation;
