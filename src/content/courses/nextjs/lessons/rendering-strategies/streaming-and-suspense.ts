import type { Lesson } from "@/types/content";

const streamingAndSuspense: Lesson = {
  slug: "streaming-and-suspense",
  title: "Streaming and Suspense",
  level: "advanced",
  minutes: 40,
  summary: "Send a page in pieces: how Suspense boundaries become streamed HTML chunks, how to place them, and what the HTTP contract and your infrastructure mean for streaming.",
  objectives: [
    "Explain how the App Router streams HTML and the RSC payload using Suspense boundaries",
    "Place sibling and nested Suspense boundaries for progressive, independent loading",
    "Choose between `loading.tsx` and explicit `<Suspense>`",
    "Stream promises from Server Components to Client Components with `use()`",
    "Reason about status codes, redirects, bots and infrastructure that buffers responses",
  ],
  keyConcepts: ["Chunked transfer encoding", "Suspense boundary", "Fallback swap", "Selective hydration", "use() API", "loading.tsx", "HTTP contract", "X-Accel-Buffering"],

  what: `**Streaming** means sending a response in parts as soon as each part is ready, instead of waiting for the whole page. In the App Router, the parts are defined by React **\`<Suspense>\` boundaries**: everything outside a boundary (plus each boundary's \`fallback\`) is sent first, and each boundary's real content is sent later, as its own chunk, the moment its data resolves.

The browser paints the first chunk immediately, then swaps each fallback for its content as chunks arrive. No client-side fetching is involved: it is one HTTP response that keeps arriving. Next.js does this automatically for Server Components; \`loading.tsx\` is a file convention that creates a boundary around a page.`,

  why: `Without streaming, a server render is only as fast as its slowest query. A product page whose reviews service takes 2 seconds sends **nothing** for 2 seconds, even though the title, price and photo were ready after 50 ms.

Streaming decouples these:

- **TTFB and FCP** drop to the time it takes to render the layout and fallbacks.
- Slow sections no longer block fast ones; sibling boundaries resolve **independently**.
- Hydration is split per boundary (**selective hydration**), so the page becomes interactive in pieces and keeps the main thread responsive (better INP).
- The first chunk contains \`<link>\` and \`<script>\` tags, so CSS, JS and fonts download during server think time.

It also changes your responsibilities: once the first byte is sent, the **status code and headers are fixed**.`,

  how: `When a request is rendered:

1. React renders the tree on the server. When a component inside a \`<Suspense>\` boundary awaits something not yet resolved, React emits the boundary's **fallback HTML** with a marker and keeps going.
2. The **static shell** (layouts, navigation, fallbacks; prerendered at build time with Cache Components) is flushed as the first chunk using chunked transfer encoding (\`Transfer-Encoding: chunked\` on HTTP/1.1, data frames on HTTP/2+).
3. As each suspended subtree resolves, React streams its HTML inside a hidden element, plus an inline \`<script>\` that moves it into place, replacing the fallback, and the **RSC payload** for that subtree so React can hydrate it later.
4. The browser executes the swap immediately, without waiting for the JavaScript bundle or hydration.
5. On **client-side navigations**, no HTML is sent at all: the router fetches the RSC payload (with an \`rsc: 1\` header), which also streams per boundary.

Each boundary is an independent streaming point. Boundaries nested inside another boundary are revealed only after their parent's content has been revealed, giving progressive detail.`,

  subtopics: [
    {
      title: "Sibling boundaries for parallel streaming",
      body: `Give each independent slow section its own boundary. Their data is fetched in parallel (each async component starts as soon as React reaches it) and each section appears as soon as *its* data is ready, in whatever order that happens.

One boundary around several slow components would wait for the slowest of them; no boundary at all would block the page (and with Cache Components, fail validation).`,
      code: {
        language: "tsx",
        filename: "app/dashboard/page.tsx",
        code: `import { Suspense } from "react";

export default function Dashboard() {
  return (
    <main>
      <h1>Dashboard</h1>
      <Suspense fallback={<CardSkeleton />}>
        <Revenue />        {/* 300 ms */}
      </Suspense>
      <Suspense fallback={<CardSkeleton />}>
        <LatestInvoices /> {/* 1.2 s, does not delay Revenue */}
      </Suspense>
    </main>
  );
}`,
      },
    },
    {
      title: "loading.tsx versus explicit <Suspense>",
      body: `\`loading.tsx\` wraps the segment's **page** (and children segments) in a Suspense boundary whose fallback is the file's component. The **layout of the same segment is outside it**, so shared navigation stays visible. It is prefetched as an instant fallback for navigations.

| | \`loading.tsx\` | \`<Suspense>\` |
| --- | --- | --- |
| Scope | entire page | any component |
| Setup | drop in a file | wrap explicitly |
| Navigation | prefetched as instant fallback | not prefetched by default |
| Best for | pages where nothing renders without data | most pages, granular control |

Prefer boundaries **close to the dynamic access**. A high \`loading.tsx\` satisfies the "needs a Suspense ancestor" rule, but turns the whole page into one skeleton instead of streaming granularly.`,
      code: {
        language: "tsx",
        filename: "app/dashboard/loading.tsx",
        code: `// Rendered instantly while app/dashboard/page.tsx streams.
export default function Loading() {
  return <div className="h-96 animate-pulse rounded bg-gray-100" aria-busy="true" />;
}`,
      },
    },
    {
      title: "Streaming promises to Client Components with use()",
      body: `Start a fetch in a Server Component **without awaiting it** and pass the promise as a prop to a Client Component. The client reads it with React's \`use()\` API, which suspends until the promise resolves. Only the component that calls \`use()\` needs a Suspense boundary. The resolved value is streamed in the RSC payload, so it must be serialisable.

This lets interactive components (filters, charts) receive server data without an extra client request and without blocking the page.`,
      code: {
        language: "tsx",
        filename: "app/posts/page.tsx",
        code: `import { Suspense } from "react";
import { PostFilter } from "./post-filter";

export default function Page() {
  const postsPromise = getPosts(); // not awaited
  return (
    <Suspense fallback={<p>Loading posts…</p>}>
      <PostFilter posts={postsPromise} />
    </Suspense>
  );
}

// app/posts/post-filter.tsx
// "use client";
// import { use, useState } from "react";
// export function PostFilter({ posts }: { posts: Promise<Post[]> }) {
//   const all = use(posts);
//   const [q, setQ] = useState("");
//   return <List items={all.filter((p) => p.title.includes(q))} />;
// }`,
      },
    },
    {
      title: "The HTTP contract: status codes, redirects and errors",
      body: `Headers and the status code travel with the **first** chunk. After that:

- \`notFound()\` thrown inside a streamed boundary cannot change the status to 404. Next.js renders the not-found UI and injects \`<meta name="robots" content="noindex">\`.
- \`redirect()\` mid-stream becomes a **client-side** redirect, not a 307 header.
- An error thrown mid-stream is caught by the nearest \`error.tsx\`, replacing only that section; the response is still 200.

To return a real 404 or redirect, decide **before** the first boundary suspends (a fast existence check at the top of the page), or in \`proxy.ts\` / \`next.config\` redirects. With Cache Components the prerendered shell (and its preload headers) is sent first, so a request-time \`notFound()\` behaves like the mid-stream case.`,
      code: {
        language: "tsx",
        filename: "app/post/[slug]/page.tsx",
        code: `export default async function PostPage({ params }: PageProps<"/post/[slug]">) {
  const { slug } = await params;
  if (!(await postExists(slug))) notFound(); // before streaming: real 404 status

  return (
    <Suspense fallback={<p>Loading post…</p>}>
      <PostBody slug={slug} />
    </Suspense>
  );
}`,
      },
    },
    {
      title: "Bots, metadata and infrastructure that buffers",
      body: `**Bots:** HTML-limited crawlers need metadata in the initial \`<head>\`. Next.js detects them by user agent (configurable with \`htmlLimitedBots\`) and waits for \`generateMetadata\` before streaming; with Cache Components they skip the prerendered shell and get a dynamic render. Browsers and DOM-capable crawlers receive **streaming metadata**.

**Buffering layers** silently turn streaming back into one late response:

- Reverse proxies like nginx buffer by default: send \`X-Accel-Buffering: no\` (for example via \`headers()\` in \`next.config.js\`).
- Some CDNs and serverless platforms need streaming enabled explicitly (AWS Lambda requires response streaming mode).
- Gzip/Brotli may hold small chunks until they have enough data.
- Safari buffers the first 1024 bytes; \`curl\` needs \`-N\` to show chunks as they arrive.`,
    },
  ],

  syntax: {
    body: "The three ways to create a streaming point in the App Router.",
    code: {
      language: "tsx",
      filename: "app/(shop)/product/[id]/page.tsx",
      code: `// 1. A file convention: app/(shop)/product/[id]/loading.tsx
export default function Loading() { return <ProductSkeleton />; }

// 2. An explicit boundary around an async Server Component
<Suspense fallback={<ReviewsSkeleton />}>
  <Reviews productId={id} />
</Suspense>

// 3. A promise passed to a Client Component that calls use()
<Suspense fallback={<ChartSkeleton />}>
  <SalesChart data={getSales(id)} />   {/* SalesChart: const rows = use(data) */}
</Suspense>`,
    },
  },

  examples: [
    {
      id: "chunk-model",
      title: "What actually goes over the wire",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const write = (chunk) => console.log("chunk:", chunk);

async function Price() { await sleep(20); return "<p>$49</p>"; }
async function Reviews() { await sleep(60); return "<section>4.8 stars</section>"; }

// 1. Shell + fallbacks, flushed immediately
write('<h1>Running shoe</h1><div id="B:1">Loading price…</div><div id="B:2">Loading reviews…</div>');

// 2. Each boundary streams independently, with a script that swaps it in
function reveal(boundary, html) {
  write('<template id="S:' + boundary + '">' + html + '</template><script>$RC("B:' + boundary + '","S:' + boundary + '")</script>');
}

await Promise.all([
  Reviews().then((html) => reveal(2, html)),
  Price().then((html) => reveal(1, html)),
]);

// 3. Close the document
write("</body></html>");`,
      expectedOutput: `chunk: <h1>Running shoe</h1><div id="B:1">Loading price…</div><div id="B:2">Loading reviews…</div>
chunk: <template id="S:1"><p>$49</p></template><script>$RC("B:1","S:1")</script>
chunk: <template id="S:2"><section>4.8 stars</section></template><script>$RC("B:2","S:2")</script>
chunk: </body></html>`,
      explanation: "This is a simplified version of React's real output (the helper names and markers differ in practice). The first chunk is usable on its own. Price arrives after 20 ms even though Reviews was started first, because sibling boundaries resolve independently. The inline script moves the hidden content into the fallback's place without waiting for hydration.",
    },
    {
      id: "nested-boundaries",
      title: "Nested boundaries for progressive detail",
      level: "intermediate",
      language: "tsx",
      filename: "app/product/[id]/page.tsx",
      code: `import { Suspense } from "react";

export default function ProductPage({ params }: PageProps<"/product/[id]">) {
  return (
    <Suspense fallback={<ProductSkeleton />}>
      {params.then(({ id }) => (
        <Product id={id}>
          {/* Revealed only after <Product> has been revealed */}
          <Suspense fallback={<p>Loading recommendations…</p>}>
            <Recommendations id={id} />
          </Suspense>
        </Product>
      ))}
    </Suspense>
  );
}

async function Product({ id, children }: { id: string; children: React.ReactNode }) {
  const product = await getProduct(id);
  return (
    <article>
      <h1>{product.name}</h1>
      {children}
    </article>
  );
}`,
      explanation: "The outer boundary shows a page skeleton, then the product with an inner fallback, then the recommendations. Even if recommendations resolve first, the inner content cannot appear before its parent: nested boundaries reveal outside-in, which avoids content popping in before its context.",
    },
    {
      id: "route-handler-stream",
      title: "Streaming from a Route Handler with ReadableStream",
      level: "advanced",
      language: "typescript",
      filename: "app/api/export/route.ts",
      code: `export async function GET() {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      controller.enqueue(encoder.encode("id,total\\n"));
      for await (const order of iterateOrders()) {   // e.g. a database cursor
        controller.enqueue(encoder.encode(\`\${order.id},\${order.total}\\n\`));
      }
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="orders.csv"',
    },
  });
}`,
      explanation: "Route Handlers use the Web `Response`, which accepts a `ReadableStream`. The CSV starts downloading immediately and memory stays flat because rows are never collected into one big string. The same technique powers streamed AI responses and server-sent events.",
    },
    {
      id: "proxy-buffering",
      title: "Real-world: making streaming survive nginx",
      level: "real-world",
      language: "javascript",
      filename: "next.config.js",
      code: `/** @type {import('next').NextConfig} */
module.exports = {
  async headers() {
    return [
      {
        source: "/:path*{/}?",
        headers: [{ key: "X-Accel-Buffering", value: "no" }],
      },
    ];
  },
};

// Verify from a terminal (no client buffering):
//   curl -N https://shop.example.com/product/42
// You should see the shell, a pause, then each boundary's chunk.`,
      explanation: "A self-hosted app behind nginx looked fine locally but every page appeared all at once in production: nginx buffered the response. `X-Accel-Buffering: no` tells nginx to pass chunks through. Always verify streaming through your real infrastructure (proxy, CDN, compression), not only with `next start` on your laptop.",
    },
  ],

  visualization: {
    id: "next-streaming",
    caption: "Play the request and watch the shell and fallbacks arrive first, then each Suspense boundary stream in when its data resolves. Try making one boundary slower: siblings are not delayed, and nested boundaries wait for their parent.",
  },

  internals: `### React's streaming renderer

On the server, React renders into a stream (\`renderToReadableStream\` / its Node equivalent). Each Suspense boundary is a **segment** of the output. When a boundary suspends, React writes the fallback wrapped in markers and registers the pending work. When the work completes, React writes the boundary's HTML into a hidden element followed by a tiny inline script that calls a runtime helper to replace the fallback. React also holds back very large boundaries briefly, since sending big HTML costs time too.

### Two streams in one response

On the initial load, the HTML stream is interleaved with the **RSC payload** (serialized component tree) embedded in \`<script>\` tags. The HTML is what the user sees; the payload is what React uses to hydrate. On client navigations only the RSC payload is fetched, and it streams per boundary in the same way.

### Selective hydration

Each boundary is also a **hydration unit**. React hydrates boundaries as their code and data arrive, and if the user clicks inside a not-yet-hydrated boundary, React prioritises hydrating that one first.

### Why the status code is fixed

HTTP sends the status line and headers before the body. Once the first body chunk is flushed, there is no way to send a different status, which is why mid-stream \`notFound()\` falls back to a \`noindex\` meta tag and mid-stream \`redirect()\` becomes a client-side navigation.`,

  mistakes: [
    {
      title: "One boundary around many independent slow sections",
      explanation: "A single boundary waits for its slowest child, so fast sections are held hostage. Give each independent section its own boundary.",
      wrong: { language: "tsx", code: `<Suspense fallback={<Spinner />}>\n  <Revenue />\n  <Invoices />\n  <Customers />\n</Suspense>` },
      right: { language: "tsx", code: `<Suspense fallback={<CardSkeleton />}><Revenue /></Suspense>\n<Suspense fallback={<CardSkeleton />}><Invoices /></Suspense>\n<Suspense fallback={<CardSkeleton />}><Customers /></Suspense>` },
    },
    {
      title: "Calling notFound() after streaming has started and expecting a 404",
      explanation: "Inside a streamed boundary the 200 status is already committed. Check existence before the first boundary suspends, or use `proxy.ts`, when the status code matters (SEO, API clients, monitoring).",
      wrong: { language: "tsx", code: `<Suspense fallback={<Skeleton />}>\n  <Post slug={slug} /> {/* calls notFound() inside: response is 200 + noindex */}\n</Suspense>` },
      right: { language: "tsx", code: `if (!(await postExists(slug))) notFound(); // real 404\nreturn <Suspense fallback={<Skeleton />}><Post slug={slug} /></Suspense>;` },
    },
    {
      title: "Putting the LCP element inside a boundary",
      explanation: "If the hero image or main heading is behind a Suspense boundary it cannot paint until the boundary streams and its swap script runs, which hurts Largest Contentful Paint. Keep LCP content in the shell.",
      wrong: { language: "tsx", code: `<Suspense fallback={<HeroSkeleton />}>\n  <Hero /> {/* awaits CMS data before rendering the main image */}\n</Suspense>` },
      right: { language: "tsx", code: `<HeroImage />   {/* static, in the shell */}\n<Suspense fallback={<OfferSkeleton />}>\n  <PersonalisedOffer />\n</Suspense>` },
    },
    {
      title: "Fallbacks with a different size than the content",
      explanation: "When a small spinner is replaced by a tall card grid, everything below jumps (CLS). Make skeletons match the final dimensions or reserve space with a min-height container.",
    },
  ],

  bestPractices: [
    "Place Suspense boundaries close to the slow or request-time access, one per independent section.",
    "Design skeleton fallbacks with the same dimensions as the final content to avoid layout shift.",
    "Keep LCP elements (hero image, main heading) outside boundaries so they are part of the shell.",
    "Decide 404s and redirects before the first boundary suspends, or in `proxy.ts`, when the status code matters.",
    "Pass un-awaited promises to Client Components and read them with `use()` instead of fetching again in an effect.",
    "Verify streaming end to end (`curl -N`, browser network panel) through your real proxy/CDN, and disable proxy buffering where needed.",
  ],

  interview: [
    {
      question: "How does streaming with Suspense work in the Next.js App Router?",
      answer: "React renders the tree on the server; when a component inside a Suspense boundary suspends, its fallback is emitted and the rest continues. The shell (layouts + fallbacks) is flushed as the first chunk of a chunked HTTP response. As each boundary's data resolves, React streams its HTML in a hidden element plus an inline script that swaps it into place, along with the RSC payload for hydration. Boundaries resolve independently and hydrate selectively.",
      level: "intermediate",
    },
    {
      question: "Why can't you return a 404 from inside a streamed Suspense boundary?",
      answer: "The status code and headers are sent with the first chunk. By the time a boundary resolves and calls `notFound()`, the response has already committed to 200. Next.js renders the not-found UI and adds a `noindex` meta tag instead. For a real 404, check before streaming starts or handle it in proxy.",
      level: "advanced",
    },
    {
      question: "When would you use loading.tsx instead of explicit Suspense boundaries?",
      answer: "When nothing meaningful on the page can render without data, or when you want an instant, prefetched fallback for navigations into that segment. For most pages, explicit boundaries close to the slow component give more granular streaming; a high `loading.tsx` turns the whole page into one skeleton.",
      level: "intermediate",
    },
    {
      question: "Streaming works locally but production pages appear all at once. What do you check?",
      answer: "Buffering layers: a reverse proxy (nginx needs `X-Accel-Buffering: no`), a CDN that buffers responses, a serverless platform without response streaming enabled (e.g. Lambda), or compression holding small chunks. Verify with `curl -N` against each layer.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "simulate-stream",
      title: "Simulate the order of streamed chunks",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write an **async** function \`simulateStream(shell, boundaries)\` that resolves to the list of chunks in the order they would be flushed. Each boundary is \`{ id, delay, content, parent? }\` where \`delay\` is milliseconds until its data resolves (all data starts loading at time 0) and \`parent\` is the id of an enclosing boundary.

1. The first chunk is \`shell\`.
2. Then, immediately, \`"fallback:<id>"\` for every **top-level** boundary (no \`parent\`), in array order. Nested fallbacks travel inside their parent's content, so they get no chunk of their own.
3. A boundary's content chunk \`"<id>:<content>"\` is flushed when **both** its own delay has elapsed **and** its parent's content chunk (if any) has been flushed.

Use real timers (\`setTimeout\`) and promises.`,
      requirements: ["Resolve to an array of strings", "Respect independent sibling timing", "Never flush a nested boundary before its parent"],
      input: `await simulateStream("<header>", [{ id: "reviews", delay: 60, content: "5 stars" }, { id: "price", delay: 20, content: "$10" }])`,
      expectedOutput: `["<header>", "fallback:reviews", "fallback:price", "price:$10", "reviews:5 stars"]`,
      starter: `async function simulateStream(shell, boundaries) {
  const chunks = [shell];
  return chunks;
}
`,
      hints: [
        "Create one promise per boundary that resolves after `delay` ms.",
        "A boundary's flush promise is `Promise.all([ownDelay, parentFlushPromise])` followed by pushing its chunk.",
        "Memoise flush promises by id so a parent is only scheduled once, then `await Promise.all(...)` over all boundaries.",
      ],
      tests: [
        { description: "siblings stream in resolution order", call: `simulateStream("<header>", [{ id: "reviews", delay: 60, content: "5 stars" }, { id: "price", delay: 20, content: "$10" }])`, expected: ["<header>", "fallback:reviews", "fallback:price", "price:$10", "reviews:5 stars"] },
        { description: "fast child waits for slow parent", call: `simulateStream("shell", [{ id: "product", delay: 50, content: "Shoe" }, { id: "related", parent: "product", delay: 10, content: "Socks" }])`, expected: ["shell", "fallback:product", "product:Shoe", "related:Socks"] },
        { description: "no boundaries", call: `simulateStream("static page", [])`, expected: ["static page"] },
        { description: "slow child after fast parent", call: `simulateStream("s", [{ id: "a", delay: 10, content: "A" }, { id: "b", parent: "a", delay: 40, content: "B" }, { id: "c", delay: 25, content: "C" }])`, expected: ["s", "fallback:a", "fallback:c", "a:A", "c:C", "b:B"] },
        { description: "child listed before parent", call: `simulateStream("s", [{ id: "inner", parent: "outer", delay: 5, content: "I" }, { id: "outer", delay: 30, content: "O" }])`, expected: ["s", "fallback:outer", "outer:O", "inner:I"], hidden: true },
      ],
      solution: `async function simulateStream(shell, boundaries) {
  const chunks = [shell];
  for (const b of boundaries) {
    if (!b.parent) chunks.push("fallback:" + b.id);
  }

  const byId = {};
  for (const b of boundaries) byId[b.id] = b;
  const flushes = {};

  function flush(b) {
    if (flushes[b.id]) return flushes[b.id];
    const data = new Promise((resolve) => setTimeout(resolve, b.delay));
    const parentDone = b.parent ? flush(byId[b.parent]) : Promise.resolve();
    flushes[b.id] = Promise.all([data, parentDone]).then(() => {
      chunks.push(b.id + ":" + b.content);
    });
    return flushes[b.id];
  }

  await Promise.all(boundaries.map(flush));
  return chunks;
}`,
      explanation: "Every boundary's data starts at time 0 (React starts rendering all reachable async components), so siblings resolve in delay order regardless of their position. Nesting adds a dependency: a child's HTML lives inside its parent's HTML, so it can only be revealed after the parent. Memoising the flush promise ensures the parent is scheduled once even when children are listed first.",
    },
    {
      kind: "self-check",
      id: "place-boundaries",
      title: "Place Suspense boundaries on a real page",
      difficulty: "medium",
      language: "tsx",
      prompt: "Design the boundaries for a product page with: a header and breadcrumbs (static), a product title and hero image (cached, LCP), price for the signed-in user (reads cookies, 100 ms), reviews (external API, 1.5 s), and \"customers also bought\" (ML service, 800 ms) shown under the reviews section. Write the page component and the fallbacks, and explain where the 404 for an unknown product is decided.",
      requirements: ["Keep LCP content in the shell", "Avoid one boundary around everything", "Decide the 404 before streaming"],
      hints: ["Which sections are independent of each other?", "Recommendations are visually inside the reviews section: nested or sibling?"],
      checklist: [
        "Header, breadcrumbs, title and hero image are outside every boundary",
        "Price and reviews each have their own boundary (siblings)",
        "Recommendations are either a sibling boundary or nested inside the reviews boundary, with the trade-off explained",
        "Fallbacks reserve the same space as the final content",
        "The product existence check (`notFound()`) runs before any boundary suspends, or in proxy",
      ],
      solution: `export default async function Page({ params }: PageProps<"/p/[id]">) {
  const { id } = await params;
  const product = await getProduct(id); // "use cache" + cacheTag
  if (!product) notFound();             // real 404, before streaming starts
  return (
    <>
      <Header /><Breadcrumbs id={id} />
      <h1>{product.name}</h1>
      <Image src={product.image} alt="" width={800} height={600} preload />
      <Suspense fallback={<PriceSkeleton />}><Price id={id} /></Suspense>
      <Suspense fallback={<ReviewsSkeleton />}>
        <Reviews id={id}>
          <Suspense fallback={<RecsSkeleton />}><AlsoBought id={id} /></Suspense>
        </Reviews>
      </Suspense>
    </>
  );
}`,
      explanation: "The cached product data lets the title and image join the shell (good LCP) and lets the 404 be decided before streaming. Price and reviews stream independently. Nesting recommendations inside reviews avoids them appearing above an empty reviews skeleton; making them a sibling would show them sooner (800 ms) at the cost of a more jumpy layout.",
    },
  ],

  quiz: [
    {
      id: "q-sibling-order",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "`<A />` takes 500 ms and `<B />` takes 100 ms. Each is in its own sibling `<Suspense>` boundary, with A first in the JSX. In what order does their content appear?",
      options: ["A then B", "B then A", "Both together after 500 ms", "Both together after 600 ms"],
      answer: 1,
      optionNotes: ["JSX order does not decide streaming order for sibling boundaries.", null, "That would be one shared boundary.", "Work in sibling boundaries runs in parallel, not sequentially."],
      explanation: "Sibling boundaries stream independently; each appears when its own data resolves.",
    },
    {
      id: "q-loading-layout",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`app/dashboard/loading.tsx` also replaces `app/dashboard/layout.tsx` while the page loads.",
      answer: false,
      explanation: "The loading boundary wraps the page (and nested segments), inside the segment's layout. The layout stays visible.",
    },
    {
      id: "q-mid-stream-404",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A component inside a streamed Suspense boundary calls `notFound()`. What does the client receive?",
      options: [
        "A 404 status with the not-found page",
        "A 200 status, the not-found UI and a `noindex` robots meta tag",
        "A 500 error",
        "A client-side redirect to /404",
      ],
      answer: 1,
      explanation: "The 200 status was committed with the first chunk. Next.js renders the not-found UI and injects `noindex` so search engines do not index the page.",
    },
    {
      id: "q-use-api",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which React API does a Client Component call to read a promise passed from a Server Component (suspending until it resolves)?",
      accepted: ["use", "use()", "React.use"],
      explanation: "`use(promise)` suspends the Client Component until the streamed value is available; wrap it in `<Suspense>`.",
    },
    {
      id: "q-buffering",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which of these can prevent users from seeing progressive streaming? (Select all that apply)",
      options: [
        "nginx proxy buffering",
        "A serverless platform without response streaming enabled",
        "Too many Suspense boundaries",
        "Compression middleware that waits for enough data before flushing",
      ],
      answers: [0, 1, 3],
      optionNotes: [null, null, "More boundaries change granularity, not whether the response is delivered progressively.", null],
      explanation: "Any layer that collects the whole response before forwarding it undoes streaming. Use `X-Accel-Buffering: no`, enable platform streaming and check compression flushing.",
    },
  ],

  recap: [
    "Streaming sends the shell and fallbacks first, then each Suspense boundary's content as its own chunk.",
    "Each chunk carries HTML plus an inline swap script and the RSC payload; client navigations stream only the RSC payload.",
    "Sibling boundaries resolve independently; nested boundaries reveal outside-in.",
    "`loading.tsx` wraps the page (not its layout) and is prefetched; explicit `<Suspense>` gives granular control.",
    "Status and headers are committed with the first chunk: mid-stream `notFound()` → 200 + noindex, mid-stream `redirect()` → client redirect.",
    "Proxies, CDNs, serverless platforms and compression can buffer responses; verify streaming end to end.",
  ],

  flashcards: [
    { id: "fc-stream-def", kind: "definition", front: "What is streaming in the App Router?", back: "Sending one HTTP response in chunks: shell + fallbacks first, each Suspense boundary's HTML when it resolves." },
    { id: "fc-status", kind: "concept", front: "Why can't a streamed boundary set a 404 status?", back: "Status and headers are sent with the first chunk; afterwards only the body can change." },
    { id: "fc-use", kind: "syntax", front: "How does a Client Component consume a server promise?", back: "`const data = use(promise)` inside a `<Suspense>` boundary; the promise is created (not awaited) in a Server Component." },
    { id: "fc-nginx", kind: "mistake", front: "Streaming works locally but not behind nginx. Fix?", back: "Disable proxy buffering: send `X-Accel-Buffering: no` (e.g. via `headers()` in next.config)." },
    { id: "fc-selective", kind: "interview", front: "What is selective hydration?", back: "React hydrates each Suspense boundary independently as it arrives and prioritises the one the user interacts with." },
  ],

  references: [
    { label: "Next.js: Streaming guide", url: "https://nextjs.org/docs/app/guides/streaming" },
    { label: "Next.js: loading.js", url: "https://nextjs.org/docs/app/api-reference/file-conventions/loading" },
    { label: "React: <Suspense>", url: "https://react.dev/reference/react/Suspense" },
    { label: "React: use", url: "https://react.dev/reference/react/use" },
  ],
};

export default streamingAndSuspense;
