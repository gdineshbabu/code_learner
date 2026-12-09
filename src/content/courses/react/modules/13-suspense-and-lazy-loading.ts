import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson: Suspense                                                            */
/* -------------------------------------------------------------------------- */

const suspense: Lesson = {
  slug: "suspense",
  title: "Suspense: Declarative Loading States",
  level: "advanced",
  minutes: 40,
  summary: "Understand how components suspend, how Suspense boundaries choose what to show while data or code loads, and how use(), transitions and streaming SSR build on the same mechanism.",
  objectives: [
    "Explain what it means for a component to suspend and how the nearest boundary responds",
    "Read data with React 19's use() from a cached promise",
    "Design nested boundaries to control the reveal order of a page",
    "Use transitions to keep existing content visible instead of showing a fallback",
    "Describe how Suspense enables streaming server rendering and selective hydration",
  ],
  keyConcepts: ["<Suspense>", "fallback", "Suspending (thrown thenable)", "use(promise)", "Cached promises", "Nested boundaries", "Transitions", "Streaming SSR", "Selective hydration"],

  what: `\`<Suspense>\` lets you declare **what to show while part of the tree is not ready yet**. A component that cannot render because it is waiting for something (code from a lazy import, data from a promise) **suspends**. React then shows the \`fallback\` of the **nearest \`<Suspense>\` boundary above it**, and renders the real content once the wait is over.

\`\`\`tsx
<Suspense fallback={<Spinner />}>
  <Comments postId={id} />   {/* may suspend */}
</Suspense>
\`\`\`

Instead of every component managing \`isLoading\` flags, the *loading state becomes part of the tree structure*: you decide where the loading boundaries are, and components simply read the data they need.`,

  why: `Hand-written loading states have recurring problems:

- **Spinner soup.** Each component shows its own spinner; the page pops in piece by piece in an unpredictable order.
- **Waterfalls and flags everywhere.** \`isLoading\`, \`error\` and \`data\` must be threaded through props and checked in every component.
- **Jarring navigation.** Clicking a tab replaces visible content with a spinner even when the new content would arrive in 100 ms.
- **Slow server rendering.** A traditional SSR response cannot be sent until the *slowest* query has finished.

Suspense addresses all four: boundaries group content so related parts reveal together, components read data without loading flags, **transitions** keep old content on screen while new content prepares, and **streaming SSR** sends the page shell immediately and streams each boundary's HTML as its data arrives.`,

  how: `Suspending is a protocol between a data source and React:

1. During render, a component asks a Suspense-enabled source for a value (\`use(promise)\`, a \`lazy\` component, or a library such as TanStack Query's \`useSuspenseQuery\`).
2. If the value is ready, render continues normally.
3. If not, the source **interrupts rendering** by throwing a special exception that carries the pending promise (internally React throws a \`SuspenseException\` and tracks the thenable). Render of that component stops.
4. React walks up to the **nearest \`<Suspense>\` boundary**, commits its \`fallback\` in place of the boundary's children (or, inside a transition, keeps showing the previous content), and attaches a listener to the promise.
5. When the promise settles, React **retries** rendering the boundary's children from scratch. This time the source returns the cached value, and the real content replaces the fallback. If the promise rejected, the error is thrown to the nearest **error boundary**.

Because React retries by re-rendering, the promise must be **stable across renders** (cached), otherwise every retry would create a new pending promise and loop forever.`,

  subtopics: [
    {
      title: "Boundaries and fallbacks",
      body: `A boundary shows its \`fallback\` if **any** descendant suspends, and shows all of its children together once **every** descendant is ready. Children inside one boundary are revealed as a unit; React will not show half of them.

The fallback should be a lightweight placeholder with the same approximate layout (a skeleton) to avoid layout shift. Fallbacks should not themselves suspend.

> [!NOTE]
> Since React 19, when a component suspends, React commits the nearest fallback immediately without first rendering the suspended component's siblings, and then "pre-warms" the siblings in the background. This makes fallbacks appear sooner than in React 18.`,
    },
    {
      title: "Suspending with use() in React 19",
      body: `\`use(promise)\` reads the result of a promise during render. If the promise is pending, the component suspends; if it rejected, the error is thrown to the nearest error boundary. Unlike hooks, \`use\` can be called inside conditions and loops.

The promise must be **created outside render** or **cached**: pass it from a Server Component, create it in an event handler, or get it from a cache keyed by the request. A promise created inside a Client Component's render is new on every render, so React warns that the component suspended on an uncached promise.

\`use\` also reads **context** (\`use(ThemeContext)\`), with the same conditional-call flexibility.`,
      code: {
        language: "tsx",
        code: `import { use, Suspense } from "react";

function Comments({ commentsPromise }: { commentsPromise: Promise<Comment[]> }) {
  const comments = use(commentsPromise); // suspends until resolved
  return <ul>{comments.map((c) => <li key={c.id}>{c.text}</li>)}</ul>;
}

// Server Component (Next.js App Router): start the fetch, do not await it
export default function PostPage({ params }: { params: { id: string } }) {
  const commentsPromise = getComments(params.id);
  return (
    <Suspense fallback={<CommentsSkeleton />}>
      <Comments commentsPromise={commentsPromise} />
    </Suspense>
  );
}`,
      },
    },
    {
      title: "Which data sources can suspend",
      body: `Only **Suspense-enabled** sources trigger a boundary:

- \`lazy()\` components (code loading),
- \`use()\` with a cached promise,
- Suspense-enabled libraries and frameworks: TanStack Query \`useSuspenseQuery\`, Relay, SWR with \`suspense: true\`, Next.js async Server Components.

Data fetched **inside \`useEffect\`** does *not* suspend: the component has already rendered and committed by the time the effect runs. Wrapping such a component in \`<Suspense>\` has no effect on its loading state.`,
    },
    {
      title: "Nested boundaries and reveal order",
      body: `Boundaries nest. An outer boundary around the whole page and inner boundaries around slower sections let you reveal content progressively: first the shell, then the main content, then secondary panels.

Design boundaries around **what users should see together**: a product's title, price and image belong in one boundary (seeing a price without its product is confusing), while reviews can arrive later in their own boundary.

\`<Suspense>\` boundaries also define the units of **streaming** and **selective hydration** on the server, so their placement affects server performance too.`,
      code: {
        language: "tsx",
        code: `<Suspense fallback={<PageSkeleton />}>          {/* shell */}
  <ProductDetails id={id} />                    {/* title, price, image together */}
  <Suspense fallback={<ReviewsSkeleton />}>      {/* reveals later, independently */}
    <Reviews id={id} />
  </Suspense>
</Suspense>`,
      },
    },
    {
      title: "Transitions: keep old content instead of a fallback",
      body: `If an update causes **already visible** content to suspend (switching tabs, navigating), replacing it with a spinner feels broken. Marking the update as a **transition** (\`startTransition\` or \`useTransition\`) tells React that this update is not urgent: React keeps the old UI on screen, renders the new one in the background, and swaps when it is ready. \`isPending\` lets you show a subtle indicator.

Fallbacks are still shown for boundaries that are being **mounted for the first time**. Routers in React-aware frameworks wrap navigations in transitions automatically. \`useDeferredValue\` gives the same behaviour for a value (e.g. search results lag behind the input instead of flashing a fallback).`,
      code: {
        language: "tsx",
        code: `function Tabs() {
  const [tab, setTab] = useState("about");
  const [isPending, startTransition] = useTransition();

  function select(next: string) {
    startTransition(() => setTab(next)); // keep current tab visible while next loads
  }

  return (
    <>
      <TabButtons onSelect={select} dimmed={isPending} />
      <Suspense fallback={<Spinner />}>
        {tab === "about" ? <About /> : <Posts />}
      </Suspense>
    </>
  );
}`,
      },
    },
    {
      title: "Streaming SSR and selective hydration",
      body: `With \`renderToPipeableStream\` (Node) or \`renderToReadableStream\` (Web streams), React sends HTML as soon as the content **outside** pending boundaries is ready, with each pending boundary's fallback in place. When a boundary's data resolves, React streams its HTML plus a tiny inline script that swaps it into position, without waiting for the rest of the page.

On the client, \`hydrateRoot\` hydrates boundaries independently (**selective hydration**), prioritising the boundary the user is interacting with. Before React 18, SSR was all-or-nothing: the server waited for all data, and the client hydrated the whole page in one blocking pass.`,
    },
  ],

  syntax: {
    body: "The boundary API is a single component with a `fallback` prop; the reading side is `use()`, `lazy()` or a Suspense-enabled library.",
    code: {
      language: "tsx",
      code: `import { Suspense, use } from "react";

<Suspense fallback={<Skeleton />}>
  <Profile userPromise={userPromise} />
</Suspense>

function Profile({ userPromise }: { userPromise: Promise<User> }) {
  const user = use(userPromise);
  return <h1>{user.name}</h1>;
}`,
    },
  },

  examples: [
    {
      id: "throw-promise-model",
      title: "The suspend → fallback → retry protocol",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const cache = new Map();

function fetchUser(id) {
  return new Promise((resolve) => setTimeout(() => resolve({ id, name: "User " + id }), 10));
}

// A Suspense-enabled data source: throws the pending promise
function readUser(id) {
  let entry = cache.get(id);
  if (!entry) {
    entry = { status: "pending", value: undefined };
    entry.promise = fetchUser(id).then((value) => {
      entry.status = "fulfilled";
      entry.value = value;
    });
    cache.set(id, entry);
  }
  if (entry.status === "pending") throw entry.promise;
  return entry.value;
}

function Profile(id) {
  return "<h1>" + readUser(id).name + "</h1>";
}

// A tiny "Suspense boundary"
async function renderWithSuspense(component, fallback) {
  while (true) {
    try {
      console.log("commit:", component());
      return;
    } catch (thrown) {
      if (!thrown || typeof thrown.then !== "function") throw thrown;
      console.log("commit:", fallback);
      await thrown;          // wait for the data...
      console.log("retry");  // ...then render again from scratch
    }
  }
}

await renderWithSuspense(() => Profile(1), "<p>Loading...</p>");`,
      expectedOutput: `commit: <p>Loading...</p>
retry
commit: <h1>User 1</h1>`,
      explanation: "The first render finds no cached value, starts the request, stores the promise and throws it. The boundary catches the thrown thenable, shows the fallback and waits. On retry, `readUser` finds the fulfilled entry and returns synchronously, so `Profile` renders. React's real implementation follows the same shape, with the cache provided by `use()` tracking or a data library.",
    },
    {
      id: "uncached-loop",
      title: "Why the promise must be cached",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function fetchPosts() {
  return new Promise((resolve) => setTimeout(() => resolve(["a", "b"]), 5));
}

// BUG: a new promise on every render, and nothing remembers the result
function readPostsUncached() {
  const promise = fetchPosts();
  throw promise; // always pending from this render's point of view
}

async function renderWithSuspense(component, maxAttempts) {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return component();
    } catch (thrown) {
      console.log("attempt " + attempt + ": suspended");
      await thrown;
    }
  }
  return "gave up: the promise is recreated on every render";
}

console.log(await renderWithSuspense(() => readPostsUncached(), 3));`,
      expectedOutput: `attempt 1: suspended
attempt 2: suspended
attempt 3: suspended
gave up: the promise is recreated on every render`,
      explanation: "Each retry re-runs render, which starts a brand-new request and suspends again. In React this shows as an endless fallback plus repeated network requests. The fix is to create the promise once (in a parent, a Server Component, an event handler) or store it in a cache keyed by the request, which is exactly what data libraries do.",
    },
    {
      id: "nested-reveal",
      title: "Nested boundaries reveal content in stages",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function makeResource(value, ms) {
  let ready = false;
  const promise = new Promise((resolve) =>
    setTimeout(() => { ready = true; resolve(); }, ms));
  return { read() { if (!ready) throw promise; return value; } };
}

const post = makeResource("Post body", 10);
const comments = makeResource("3 comments", 30);

// A boundary: render children, or record the promise and show the fallback
function boundary(fallback, renderChildren, pending) {
  try {
    return renderChildren();
  } catch (thrown) {
    if (typeof thrown?.then !== "function") throw thrown;
    pending.add(thrown);
    return fallback;
  }
}

function App(pending) {
  return boundary("[page skeleton]", () =>
    "Post: " + post.read() + " | " +
    boundary("[comments skeleton]", () => comments.read(), pending), pending);
}

let pass = 1;
while (true) {
  const pending = new Set();
  console.log("pass " + pass++ + ": " + App(pending));
  if (pending.size === 0) break;
  await Promise.race(pending); // retry when anything resolves
}`,
      expectedOutput: `pass 1: [page skeleton]
pass 2: Post: Post body | [comments skeleton]
pass 3: Post: Post body | 3 comments`,
      explanation: "The outer boundary waits for the post; while it is pending the inner boundary is never even reached. Once the post resolves, the outer content commits with the inner boundary's fallback in place. When comments arrive, only the inner boundary switches. Moving `comments.read()` into the outer boundary would instead delay the whole page until both are ready: boundary placement decides the reveal order.",
    },
    {
      id: "transition-keeps-ui",
      title: "Transitions keep the committed UI instead of falling back",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const pages = {
  home: { ready: true, html: "Home page" },
  posts: { ready: false, html: "Posts page" },
};

let committed = "Home page";

function renderPage(name) {
  if (!pages[name].ready) throw Promise.resolve(); // suspends
  return pages[name].html;
}

function navigate(name, { transition }) {
  try {
    committed = renderPage(name);
    console.log("show:", committed);
  } catch (thrown) {
    if (transition) {
      console.log("transition: keep showing '" + committed + "' (isPending = true)");
    } else {
      committed = "<Spinner/>";
      console.log("urgent: replace content with fallback", committed);
    }
  }
}

navigate("posts", { transition: true });
navigate("posts", { transition: false });
pages.posts.ready = true;
navigate("posts", { transition: true });`,
      expectedOutput: `transition: keep showing 'Home page' (isPending = true)
urgent: replace content with fallback <Spinner/>
show: Posts page`,
      explanation: "Inside a transition, React does not commit a fallback for content that is already visible; it keeps the previous tree and exposes `isPending`. An urgent update has to commit something now, so the boundary shows its fallback. Once the data is ready, the transition commits the new page in one step.",
    },
    {
      id: "streaming-ssr",
      title: "Real-world: streaming a page with Suspense on the server",
      level: "real-world",
      language: "tsx",
      filename: "server.tsx",
      code: `import { renderToPipeableStream } from "react-dom/server";

app.get("/product/:id", (req, res) => {
  const { pipe } = renderToPipeableStream(<ProductPage id={req.params.id} />, {
    bootstrapScripts: ["/client.js"],
    onShellReady() {
      // Everything outside pending Suspense boundaries is ready:
      // send it now, with fallbacks in place of slow sections.
      res.setHeader("Content-Type", "text/html");
      pipe(res);
    },
    onShellError() {
      res.status(500).send("<h1>Something went wrong</h1>");
    },
    onError(error) {
      console.error(error); // errors inside boundaries: client will retry
    },
  });
});

function ProductPage({ id }: { id: string }) {
  return (
    <Layout>
      <Suspense fallback={<DetailsSkeleton />}>
        <ProductDetails id={id} />
        <Suspense fallback={<ReviewsSkeleton />}>
          <Reviews id={id} />  {/* slow query streams in last */}
        </Suspense>
      </Suspense>
    </Layout>
  );
}`,
      explanation: "The browser receives the layout and skeletons immediately (fast first paint), then product details, then reviews, each as a chunk of HTML with an inline script that swaps it in. On the client, `hydrateRoot` hydrates each boundary as its code and HTML are available, prioritising the one the user clicks. Frameworks like Next.js App Router do this wiring for you.",
    },
  ],

  internals: `### Throwing and catching a thenable

When \`use(promise)\` sees a pending promise, React records the thenable and throws an internal \`SuspenseException\`. The work loop's \`handleThrow\` recognises it, marks the current fiber as suspended, and calls \`throwException\`, which walks the **return** path to the nearest \`SuspenseComponent\` fiber. That boundary is flagged \`ShouldCapture\`; React discards the suspended children's work-in-progress and re-renders the boundary in its fallback state. The thenable gets a **ping listener** that schedules a retry lane for the boundary when it settles.

React also **tracks promise status** on the thenable object itself (\`status\`, \`value\`, \`reason\` fields). If the same promise is passed again after it settled, \`use\` reads the value synchronously without suspending, which is why a stable promise reference is enough to make \`use\` work.

### Offscreen children

While showing the fallback, the boundary keeps its primary children in an **Offscreen** fiber. On a re-suspend of already-visible content inside a transition, React does not commit at all; it leaves the current tree in place. When content shown before is replaced by a fallback (urgent update), the existing children are hidden (\`display: none\` on host nodes, layout effects cleaned up) rather than destroyed, so their state survives.

### Throttled reveals

React batches reveals of nested boundaries that resolve close together (a short throttle, about 300 ms) to avoid a staccato of tiny layout changes.

> [!NOTE]
> Throwing promises directly from your own components was never a public API. Before React 19, libraries relied on this undocumented behaviour; React 19's \`use()\` is the supported way to suspend on data.`,

  mistakes: [
    {
      title: "Creating the promise during render",
      explanation: "A promise created in a Client Component's body is new on every render, so retries suspend forever and requests repeat. Create the promise outside render (Server Component, event handler, router loader) or cache it by key.",
      wrong: { language: "tsx", code: `function Profile({ id }: { id: string }) {
  const user = use(fetch(\`/api/users/\${id}\`).then((r) => r.json())); // new promise every render
  return <h1>{user.name}</h1>;
}` },
      right: { language: "tsx", code: `const userCache = new Map<string, Promise<User>>();
function getUser(id: string) {
  if (!userCache.has(id)) userCache.set(id, fetch(\`/api/users/\${id}\`).then((r) => r.json()));
  return userCache.get(id)!;
}
function Profile({ id }: { id: string }) {
  const user = use(getUser(id)); // same promise across renders
  return <h1>{user.name}</h1>;
}` },
    },
    {
      title: "Expecting Suspense to handle useEffect fetching",
      explanation: "A component that fetches in `useEffect` has already rendered when the request starts; it never suspends. The boundary's fallback never appears, and the component still needs its own loading state. Use `use()`, `useSuspenseQuery` or a framework data API.",
    },
    {
      title: "One boundary around the whole app",
      explanation: "A single top-level boundary means any suspension anywhere (including a lazy modal) replaces the entire page with a spinner. Add boundaries around independently loading regions, and use transitions for navigations.",
      wrong: { language: "tsx", code: `<Suspense fallback={<FullPageSpinner />}>
  <App />   {/* opening a lazy dialog blanks everything */}
</Suspense>` },
      right: { language: "tsx", code: `<Suspense fallback={<FullPageSpinner />}>
  <Layout>
    <Suspense fallback={<MainSkeleton />}><Routes /></Suspense>
    <Suspense fallback={null}><LazyDialog /></Suspense>
  </Layout>
</Suspense>` },
    },
    {
      title: "Forgetting error handling for rejected promises",
      explanation: "A rejected promise read with `use()` throws to the nearest error boundary, not the Suspense boundary. Without an error boundary the whole root unmounts. Pair Suspense boundaries with error boundaries, or `.catch()` to a fallback value when a failure is acceptable.",
    },
  ],

  bestPractices: [
    "Place boundaries around content that should appear together; nest boundaries for progressive reveal.",
    "Use skeleton fallbacks that match the final layout to avoid layout shift.",
    "Start fetches early (in a parent, Server Component, route loader) and pass promises down; never create them in render.",
    "Wrap navigations and tab switches in transitions so visible content is not replaced by fallbacks.",
    "Pair each significant Suspense boundary with an error boundary.",
    "Prefer a Suspense-enabled data library or framework over hand-rolled promise caches in production.",
  ],

  interview: [
    {
      question: "What happens when a component suspends?",
      answer: "Rendering of that component is interrupted (the data source throws, carrying the pending promise). React finds the nearest `<Suspense>` boundary, renders its fallback (or, in a transition, keeps the current UI), and subscribes to the promise. When it settles, React retries rendering the boundary's children; the data source now returns the value synchronously. A rejection goes to the nearest error boundary.",
      level: "intermediate",
    },
    {
      question: "Why must promises passed to use() be cached or created outside render?",
      answer: "React retries by re-rendering. If render creates the promise, each retry creates a new, pending promise, so the component suspends again forever and refetches. React tracks the status on the promise object, so a stable reference that has settled is read synchronously on retry.",
      level: "advanced",
    },
    {
      question: "How do transitions interact with Suspense?",
      answer: "If an update inside a transition causes already-visible content to suspend, React keeps the previous UI on screen and renders the new tree in the background, exposing `isPending`. Without a transition, the nearest boundary would replace visible content with its fallback. Newly mounted boundaries still show their fallbacks.",
      level: "advanced",
    },
    {
      question: "How does Suspense improve server rendering?",
      answer: "With streaming SSR, React sends the shell as soon as content outside pending boundaries is ready, with fallbacks in their place, then streams each boundary's HTML when its data resolves. On the client, selective hydration hydrates boundaries independently and prioritises the one the user interacts with. Before React 18, SSR waited for all data and hydrated the whole page at once.",
      level: "expert",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "create-resource",
      title: "Build a Suspense-compatible resource",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`createResource(fetcher)\` that returns an object with \`read(key)\`:

- The first \`read(key)\` calls \`fetcher(key)\` (which returns a promise) and **throws a promise** that settles when the fetch settles.
- While pending, further \`read(key)\` calls throw **the same promise** and do not call \`fetcher\` again.
- After it fulfils, \`read(key)\` returns the value synchronously.
- After it rejects, \`read(key)\` throws the rejection error.
- Different keys are cached independently.`,
      requirements: ["Cache entries by key in a Map", "Track status: pending / fulfilled / rejected", "Throw the same promise while pending", "Call the fetcher at most once per key"],
      input: "const r = createResource((k) => Promise.resolve(k * 2)); /* after the promise settles */ r.read(2)",
      expectedOutput: "4",
      starter: `function createResource(fetcher) {
  return {
    read(key) {
      throw fetcher(key);
    },
  };
}
`,
      hints: [
        "Store `{ status, value, error, promise }` objects in a `Map` keyed by `key`.",
        "Create `promise = fetcher(key).then((v) => { entry.status = 'fulfilled'; entry.value = v; }, (e) => { entry.status = 'rejected'; entry.error = e; })` so the thrown promise never rejects itself.",
        "In `read`, switch on `entry.status`: throw `entry.promise`, return `entry.value`, or throw `entry.error`.",
      ],
      tests: [
        {
          description: "throws the same promise while pending, then returns the value",
          call: `(async () => {
  const r = createResource((k) => Promise.resolve(k * 2));
  let first, second;
  try { r.read(2); } catch (p) { first = p; }
  try { r.read(2); } catch (p) { second = p; }
  await first;
  return [typeof first.then, first === second, r.read(2)];
})()`,
          expected: ["function", true, 4],
        },
        {
          description: "fetcher is called once per key",
          call: `(async () => {
  let calls = 0;
  const r = createResource((k) => { calls++; return Promise.resolve(k); });
  let p;
  try { r.read("a"); } catch (e) { p = e; }
  try { r.read("a"); } catch (e) {}
  await p;
  r.read("a");
  return calls;
})()`,
          expected: 1,
        },
        {
          description: "rejections are rethrown by read",
          call: `(async () => {
  const r = createResource(() => Promise.reject(new Error("nope")));
  let p;
  try { r.read("x"); } catch (e) { p = e; }
  await Promise.resolve(p).catch(() => {});
  try { r.read("x"); return "no throw"; } catch (e) { if (e && typeof e.then === "function") { e.then(null, () => {}); return "threw a promise"; } return e.message; }
})()`,
          expected: "nope",
        },
        {
          description: "keys are independent",
          call: `(async () => {
  const r = createResource((k) => Promise.resolve(k + "!"));
  const ps = [];
  for (const k of ["a", "b"]) { try { r.read(k); } catch (p) { ps.push(p); } }
  await Promise.all(ps);
  return [r.read("a"), r.read("b")];
})()`,
          expected: ["a!", "b!"],
          hidden: true,
        },
      ],
      solution: `function createResource(fetcher) {
  const cache = new Map();
  return {
    read(key) {
      let entry = cache.get(key);
      if (!entry) {
        entry = { status: "pending", value: undefined, error: undefined, promise: null };
        entry.promise = fetcher(key).then(
          (value) => { entry.status = "fulfilled"; entry.value = value; },
          (error) => { entry.status = "rejected"; entry.error = error; },
        );
        cache.set(key, entry);
      }
      if (entry.status === "pending") throw entry.promise;
      if (entry.status === "rejected") throw entry.error;
      return entry.value;
    },
  };
}`,
      explanation: "The cache gives every key a single, stable promise, which is the property `use()` relies on. Recording the status on settlement lets later renders read synchronously. Handling rejection in the chained promise means the thrown promise always fulfils (so a Suspense boundary's retry runs), and the retry then throws the real error for an error boundary to catch.",
    },
    {
      kind: "code",
      id: "suspense-renderer",
      title: "A minimal Suspense boundary",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`async function renderWithSuspense(component, fallback)\` that returns the **list of committed outputs**:

- Call \`component()\`. If it returns, push the result and return the list.
- If it throws a **thenable** (an object with a \`then\` method), push \`fallback\` (only if the last committed output is not already \`fallback\`), await the thenable, and try again.
- If it throws anything else, rethrow it (the returned promise rejects).`,
      requirements: ["Retry until the component renders", "Commit the fallback once per continuous suspension", "Rethrow non-thenable errors"],
      input: "a component that suspends once on a 5 ms promise, then returns 'done'",
      expectedOutput: "[ 'loading', 'done' ]",
      starter: `async function renderWithSuspense(component, fallback) {
  return [component()];
}
`,
      hints: [
        "Use a `while (true)` loop around `try { ... } catch (thrown) { ... }`.",
        "Check `thrown && typeof thrown.then === \"function\"` to detect a suspension.",
        "Only push the fallback when `commits[commits.length - 1] !== fallback`.",
      ],
      tests: [
        {
          description: "suspends once, then renders",
          call: `(async () => {
  let ready = false;
  const p = new Promise((r) => setTimeout(() => { ready = true; r(); }, 5));
  return renderWithSuspense(() => { if (!ready) throw p; return "done"; }, "loading");
})()`,
          expected: ["loading", "done"],
        },
        {
          description: "no suspension commits immediately",
          call: `renderWithSuspense(() => "hello", "loading")`,
          expected: ["hello"],
        },
        {
          description: "suspending twice in a row shows the fallback once",
          call: `(async () => {
  let step = 0;
  return renderWithSuspense(() => {
    step++;
    if (step < 3) throw Promise.resolve();
    return "ready after " + step;
  }, "spinner");
})()`,
          expected: ["spinner", "ready after 3"],
        },
        {
          description: "real errors are rethrown",
          call: `renderWithSuspense(() => { throw new Error("crash"); }, "l").then(() => "resolved", (e) => e.message)`,
          expected: "crash",
          hidden: true,
        },
      ],
      solution: `async function renderWithSuspense(component, fallback) {
  const commits = [];
  while (true) {
    try {
      commits.push(component());
      return commits;
    } catch (thrown) {
      if (!thrown || typeof thrown.then !== "function") throw thrown;
      if (commits[commits.length - 1] !== fallback) commits.push(fallback);
      await thrown;
    }
  }
}`,
      explanation: "This is the boundary half of the protocol: distinguish suspensions (thenables) from errors, commit a fallback, wait, and retry the whole subtree. React additionally keeps the fallback committed across consecutive suspensions instead of flickering, and routes real errors to error boundaries; both behaviours are reflected here.",
    },
  ],

  quiz: [
    {
      id: "q-susp-effect",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Wrapping a component that fetches data in `useEffect` with `<Suspense>` makes the boundary show its fallback while the data loads.",
      answer: false,
      explanation: "Effects run after the component has committed. Only Suspense-enabled sources (`lazy`, `use()` with a cached promise, Suspense-enabled libraries) suspend rendering.",
    },
    {
      id: "q-susp-nearest",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "`<Reviews>` suspends. What does the user see?",
      code: { language: "tsx", code: `<Suspense fallback={<p>Page loading</p>}>
  <Title />
  <Suspense fallback={<p>Reviews loading</p>}>
    <Reviews />
  </Suspense>
</Suspense>` },
      options: ["Page loading", "Title and Reviews loading", "Nothing until Reviews is ready", "Title only"],
      answer: 1,
      explanation: "The nearest boundary to `<Reviews>` is the inner one, so only that part shows its fallback. `<Title>` is not affected.",
    },
    {
      id: "q-susp-bug",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "This component shows its fallback forever and the network tab shows repeated requests. Why?",
      code: { language: "tsx", code: `function Stats() {
  const stats = use(fetch("/api/stats").then((r) => r.json()));
  return <Chart data={stats} />;
}` },
      options: ["`use` cannot be used with fetch", "A new promise is created on every render, so every retry suspends again", "`use` must be called inside `useEffect`", "The component needs `async`"],
      answer: 1,
      optionNotes: ["`use` works with any promise.", null, "`use` is called during render; it cannot be called in effects.", "Async components are a Server Component feature; this is a client component."],
      explanation: "React retries by re-rendering, and each render makes a new pending promise. Cache the promise by key or create it outside render.",
    },
    {
      id: "q-susp-transition",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Switching tabs replaces the current tab's content with a spinner for 200 ms. How do you keep the old tab visible until the new one is ready?",
      options: ["Remove the Suspense boundary", "Wrap the state update in `startTransition`", "Use `flushSync` for the update", "Increase the fallback's size"],
      answer: 1,
      explanation: "A transition marks the update as non-urgent, so React keeps showing committed content instead of a fallback and exposes `isPending`.",
    },
    {
      id: "q-susp-reject",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "When a promise read with `use()` rejects, the error is handled by the nearest ______ boundary.",
      accepted: ["error", "error boundary"],
      explanation: "Suspense boundaries handle pending states; rejections are thrown as errors to the nearest error boundary.",
    },
  ],

  recap: [
    "A component suspends when a Suspense-enabled source is not ready; the nearest `<Suspense>` shows its fallback.",
    "React retries rendering when the promise settles; promises must be stable (cached or created outside render).",
    "React 19's `use()` reads promises and context during render and can be called conditionally.",
    "Nested boundaries control the reveal order; children of one boundary appear together.",
    "Transitions keep visible content instead of showing fallbacks; rejections go to error boundaries.",
    "Streaming SSR sends the shell immediately and streams each boundary; hydration is selective.",
  ],

  flashcards: [
    { id: "fc-susp-def", kind: "definition", front: "What does it mean for a component to suspend?", back: "Its render is interrupted because a Suspense-enabled source is not ready; React shows the nearest boundary's fallback and retries later." },
    { id: "fc-susp-use", kind: "syntax", front: "Read a promise during render in React 19", back: "`const data = use(promise);` inside a component under a `<Suspense>` boundary." },
    { id: "fc-susp-cache", kind: "mistake", front: "Why does `use(fetch(url))` in a client component loop forever?", back: "A new promise is created on every render, so every retry suspends again." },
    { id: "fc-susp-transition", kind: "concept", front: "How do transitions change Suspense behaviour?", back: "Already-visible content stays on screen (with `isPending`) instead of being replaced by a fallback." },
    { id: "fc-susp-ssr", kind: "interview", front: "What does Suspense enable on the server?", back: "Streaming HTML per boundary (`renderToPipeableStream`) and selective hydration on the client." },
  ],

  references: [
    { label: "react.dev: <Suspense>", url: "https://react.dev/reference/react/Suspense" },
    { label: "react.dev: use", url: "https://react.dev/reference/react/use" },
    { label: "react.dev: renderToPipeableStream", url: "https://react.dev/reference/react-dom/server/renderToPipeableStream" },
    { label: "React 18 working group: New Suspense SSR architecture", url: "https://github.com/reactwg/react-18/discussions/37" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson: Lazy loading                                                        */
/* -------------------------------------------------------------------------- */

const lazyLoading: Lesson = {
  slug: "lazy-loading",
  title: "Lazy Loading and Code Splitting",
  level: "advanced",
  minutes: 35,
  summary: "Split your bundle with React.lazy and dynamic import(), load routes and heavy widgets on demand, preload before the user needs them, and recover from failed chunk loads.",
  objectives: [
    "Split a component into its own chunk with lazy() and dynamic import()",
    "Choose split points: routes, heavy widgets, rarely used dialogs",
    "Preload chunks on hover or intent to hide loading time",
    "Handle chunk-load failures with error boundaries and retries",
    "Lazy-load named exports correctly",
  ],
  keyConcepts: ["Code splitting", "Dynamic import()", "React.lazy", "Chunks", "Route-based splitting", "Preloading", "ChunkLoadError", "Named export workaround"],

  what: `**Code splitting** breaks your JavaScript bundle into several **chunks** so the browser downloads only what the current screen needs. Bundlers (Vite/Rollup, webpack, Turbopack, esbuild) create a separate chunk wherever they see a **dynamic \`import()\`**.

\`React.lazy\` connects that to rendering: it turns a function returning \`import("./Chart")\` into a component. The first time the component renders, React starts loading the chunk and **suspends**; the nearest \`<Suspense>\` boundary shows its fallback until the code arrives.

\`\`\`tsx
const Chart = lazy(() => import("./Chart"));
\`\`\``,

  why: `Every kilobyte of JavaScript must be downloaded, parsed, compiled and executed before your app becomes interactive, and mobile devices do this several times slower than a developer laptop. A single-bundle app ships the admin panel, the charting library and the rich-text editor to a user who only opened the login page.

Splitting by route and by heavy feature typically cuts the initial bundle dramatically, improving **First Contentful Paint**, **Largest Contentful Paint** and **Interaction to Next Paint**. Lazy loading also means a deploy only invalidates the chunks that changed, so returning users re-download less.

The trade-off is a delay when the user first needs the split code, which is why preloading and good fallbacks are part of the technique.`,

  how: `1. \`import("./Chart")\` is a standard JavaScript expression that returns a **promise of the module namespace object**. The bundler sees it at build time, emits \`Chart\` (and its dependencies not already in the main bundle) as a separate file, and rewrites the call to fetch that file.
2. \`lazy(load)\` returns a special component. It does **not** call \`load\` yet.
3. On first render, React calls \`load()\` once, stores the promise, and suspends. The nearest Suspense boundary shows its fallback.
4. When the promise resolves, React reads \`module.default\`, which must be a component, caches it on the lazy object, and retries rendering. Later renders use the cached component synchronously.
5. If the promise rejects (network error, deleted chunk after a deploy), the lazy component throws the error during render, so the nearest **error boundary** handles it. The rejected result is cached too: rendering the same lazy component again rethrows the same error.`,

  subtopics: [
    {
      title: "React.lazy and dynamic import()",
      body: `Rules for \`lazy\`:

- Call it **at module top level**, never inside a component. A \`lazy\` created during render is a new component type on every render, so React unmounts and remounts it (losing state) each time.
- The loader must return a promise of an object whose \`default\` export is a React component.
- A lazy component must render inside a \`<Suspense>\` boundary (somewhere above it).

\`lazy\` is for **client-side code splitting**. In Next.js App Router, Server Components are already split per route and \`next/dynamic\` wraps \`lazy\` with SSR options.`,
      code: {
        language: "tsx",
        code: `import { lazy, Suspense, useState } from "react";

const MarkdownEditor = lazy(() => import("./MarkdownEditor")); // top level

export function NewPost() {
  const [editing, setEditing] = useState(false);
  return (
    <>
      <button onClick={() => setEditing(true)}>Write</button>
      {editing && (
        <Suspense fallback={<EditorSkeleton />}>
          <MarkdownEditor />
        </Suspense>
      )}
    </>
  );
}`,
      },
    },
    {
      title: "Route-level splitting",
      body: `Routes are the natural first split: users visit one page at a time, and route changes already imply a short wait. Lazy-load each page component and put a Suspense boundary inside the layout so the navigation chrome stays visible.

React Router (v6.4+/v7) also supports a \`lazy\` route property that loads the component *and* its loader in parallel, avoiding a "download code, then start fetching data" waterfall. Frameworks (Next.js, Remix/React Router framework mode) split per route automatically.`,
      code: {
        language: "tsx",
        code: `const Dashboard = lazy(() => import("./pages/Dashboard"));
const Settings = lazy(() => import("./pages/Settings"));

function AppRoutes() {
  return (
    <Layout>                                     {/* stays visible */}
      <Suspense fallback={<PageSkeleton />}>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </Suspense>
    </Layout>
  );
}`,
      },
    },
    {
      title: "Preloading on hover or intent",
      body: `The chunk does not have to wait for the first render. Calling the same \`import()\` earlier (on hover, on focus, when the browser is idle, or right after the main page loads) starts the download; the module system caches it, so when \`lazy\` calls the loader the promise is already resolved or in flight.

Keep the loader in a variable so the preload and the \`lazy\` call share it. Link-level \`<link rel="modulepreload">\` and router "prefetch on hover/visible" features do the same at the HTML level.`,
      code: {
        language: "tsx",
        code: `const loadSettings = () => import("./pages/Settings");
const Settings = lazy(loadSettings);

<NavLink
  to="/settings"
  onMouseEnter={loadSettings}  // start downloading on hover
  onFocus={loadSettings}       // keyboard users too
>
  Settings
</NavLink>`,
      },
    },
    {
      title: "Handling chunk-load failures",
      body: `Chunk loads fail in production: flaky mobile networks, ad blockers, and most commonly **a new deploy that removed old hashed chunk files** while a user still has the old \`index.js\` open. The failed \`import()\` rejects (webpack calls it \`ChunkLoadError\`; Vite reports "Failed to fetch dynamically imported module").

Strategies:

- Wrap lazy regions in an **error boundary** with a "Reload" action.
- **Retry** the import a couple of times with a delay before giving up.
- On deploy-related failures, do a **full page reload** once (guarded so it cannot loop) to fetch the new \`index.html\`.
- Keep previous deploys' assets available for a while on your CDN so old clients can still load them.

Because \`lazy\` caches a rejection, a retry must happen *inside* the loader, or you must create a new lazy component (for example by changing a key that recreates it outside render).`,
    },
    {
      title: "Lazy-loading named exports",
      body: `\`lazy\` requires a **default** export. For a module that only has named exports, map the namespace to a \`default\` in the loader. This keeps tree-shaking working inside the chunk; avoid creating a re-export file just for this.`,
      code: {
        language: "tsx",
        code: `// charts.tsx exports: export function LineChart() {...}; export function BarChart() {...}
const LineChart = lazy(() =>
  import("./charts").then((module) => ({ default: module.LineChart }))
);`,
      },
    },
  ],

  syntax: {
    body: "`lazy(load)` where `load: () => Promise<{ default: ComponentType }>`, rendered under `<Suspense>`.",
    code: {
      language: "tsx",
      code: `import { lazy, Suspense } from "react";

const Chart = lazy(() => import("./Chart"));                       // default export
const Map = lazy(() => import("./geo").then((m) => ({ default: m.Map }))); // named export

<Suspense fallback={<Skeleton />}>
  <Chart data={data} />
</Suspense>`,
    },
  },

  examples: [
    {
      id: "lazy-model",
      title: "How lazy() works: load once, suspend, cache",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Fake module registry standing in for the network + bundler
function fakeImport(name, ms) {
  console.log("download chunk:", name);
  return new Promise((resolve) =>
    setTimeout(() => resolve({ default: (props) => "<" + name + " title=" + props.title + ">" }), ms));
}

function lazy(load) {
  const payload = { status: "uninitialized", result: null };
  return function LazyComponent(props) {
    if (payload.status === "uninitialized") {
      payload.status = "pending";
      payload.result = load().then(
        (module) => { payload.status = "resolved"; payload.result = module.default; },
        (error) => { payload.status = "rejected"; payload.result = error; },
      );
    }
    if (payload.status === "pending") throw payload.result;   // suspend
    if (payload.status === "rejected") throw payload.result;  // error boundary
    return payload.result(props);                              // render the real component
  };
}

const Chart = lazy(() => fakeImport("Chart", 10));

async function render(element) {
  while (true) {
    try { return element(); }
    catch (thrown) { console.log("fallback: <Spinner/>"); await thrown; }
  }
}

console.log(await render(() => Chart({ title: "Sales" })));
console.log(await render(() => Chart({ title: "Costs" }))); // cached: no download, no fallback`,
      expectedOutput: `download chunk: Chart
fallback: <Spinner/>
<Chart title=Sales>
<Chart title=Costs>`,
      explanation: "The loader runs on first render, not when `lazy` is called. While the chunk downloads, the component throws the pending promise and the boundary shows the fallback. After resolution the component is cached on the lazy object, so the second render is synchronous: no second download and no fallback. React's real `lazy` keeps the same status/result payload.",
    },
    {
      id: "preload-shared",
      title: "Preloading shares the in-flight download",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const moduleCache = new Map(); // what the browser's module map does for import()

function importChunk(name) {
  if (!moduleCache.has(name)) {
    console.log("network request:", name);
    moduleCache.set(name, new Promise((resolve) =>
      setTimeout(() => resolve({ default: () => name + " page" }), 20)));
  }
  return moduleCache.get(name);
}

const loadSettings = () => importChunk("settings");

// 1. User hovers the "Settings" link: start downloading early
loadSettings();
console.log("hover: preload started");

// 2. 15 ms later the user clicks; the lazy component calls the same loader
await new Promise((r) => setTimeout(r, 15));
console.log("click: render <Settings/>");
const module = await loadSettings(); // reuses the in-flight promise

console.log(module.default());
console.log("requests made:", moduleCache.size);`,
      expectedOutput: `network request: settings
hover: preload started
click: render <Settings/>
settings page
requests made: 1`,
      explanation: "The hover handler starts the download 15 ms before the click. When the lazy component's loader runs, it receives the same in-flight promise from the module cache, so there is only one request and the user waits only for the remaining few milliseconds instead of the full download. The browser's module map gives real `import()` calls exactly this sharing, which is why the preload and the `lazy` call should use the same loader function.",
    },
    {
      id: "retry-import",
      title: "Retrying a failed chunk load",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `let attempts = 0;
// Simulates a flaky network: the first two requests fail
function flakyImport() {
  attempts++;
  if (attempts < 3) return Promise.reject(new Error("Failed to fetch dynamically imported module"));
  return Promise.resolve({ default: () => "<Editor/>" });
}

async function retryImport(load, retries, delayMs) {
  for (let i = 0; ; i++) {
    try {
      return await load();
    } catch (error) {
      if (i >= retries) throw error;
      console.log("attempt " + (i + 1) + " failed, retrying");
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
}

// Used as: const Editor = lazy(() => retryImport(() => import("./Editor"), 2, 500));
const module = await retryImport(flakyImport, 2, 5);
console.log("loaded:", module.default(), "after", attempts, "attempts");

attempts = 0;
try {
  await retryImport(flakyImport, 1, 5);
} catch (error) {
  console.log("gave up:", error.message);
}`,
      expectedOutput: `attempt 1 failed, retrying
attempt 2 failed, retrying
loaded: <Editor/> after 3 attempts
attempt 1 failed, retrying
gave up: Failed to fetch dynamically imported module`,
      explanation: "Retrying *inside* the loader matters because `lazy` caches a rejected result: once the loader's promise rejects, that lazy component will rethrow the same error on every render. With retries inside, transient failures never reach `lazy`. When retries are exhausted, the error propagates to the nearest error boundary, which should offer a reload.",
    },
    {
      id: "chunk-error-boundary",
      title: "Real-world: route splitting with preloading and chunk-error recovery",
      level: "real-world",
      language: "tsx",
      code: `import { lazy, Suspense } from "react";
import { ErrorBoundary } from "react-error-boundary";

const pages = {
  reports: () => import("./pages/Reports"),
  billing: () => import("./pages/Billing"),
};
const Reports = lazy(pages.reports);
const Billing = lazy(pages.billing);

function ChunkErrorFallback({ error }: { error: Error }) {
  const isChunkError = /dynamically imported module|ChunkLoadError|Loading chunk/i.test(error.message);
  return (
    <div role="alert">
      <p>{isChunkError ? "A new version is available." : "Something went wrong."}</p>
      <button onClick={() => window.location.reload()}>Reload</button>
    </div>
  );
}

export function Shell() {
  return (
    <Layout
      nav={[
        { to: "/reports", label: "Reports", preload: pages.reports },
        { to: "/billing", label: "Billing", preload: pages.billing },
      ]}
    >
      <ErrorBoundary FallbackComponent={ChunkErrorFallback} resetKeys={[location.pathname]}>
        <Suspense fallback={<PageSkeleton />}>
          <Routes>
            <Route path="/reports" element={<Reports />} />
            <Route path="/billing" element={<Billing />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </Layout>
  );
}

// Idle preloading after the first paint for likely next pages
requestIdleCallback(() => pages.reports());`,
      explanation: "Each page is its own chunk. The nav calls `preload` on hover/focus, and the most likely next page is fetched when the browser is idle. A failed chunk load (typical after a deploy) reaches the error boundary, which recognises it and offers a reload to fetch the new `index.html`. The Suspense boundary sits inside the layout, so navigation stays visible while a page loads; wrapping navigations in transitions (routers do this) keeps the old page visible instead of the skeleton.",
    },
  ],

  internals: `### What the bundler produces

For \`import("./Chart")\` the bundler emits a separate file such as \`Chart-3f9a1c.js\` (content-hashed for caching) and replaces the call with a runtime helper that fetches it (Vite emits native \`import()\` plus a \`__vitePreload\` helper that also preloads the chunk's CSS and shared dependencies). Modules shared by several chunks are extracted into common chunks so they download once.

### The lazy payload

\`lazy(load)\` returns an object \`{ $$typeof: REACT_LAZY_TYPE, _payload, _init }\`. The payload has a status (\`Uninitialized\`, \`Pending\`, \`Resolved\`, \`Rejected\`) and a result. During reconciliation, when React meets a lazy element type it calls \`_init(_payload)\`:

- uninitialized → call \`load()\`, attach handlers, mark pending, then throw the promise (suspend),
- pending → throw the same promise,
- resolved → return \`module.default\`; React then reconciles using that real component type,
- rejected → throw the stored error (error boundary).

Because the resolved type is cached on the payload, all future renders of that lazy component skip loading entirely. Because a rejection is cached too, a retry needs either retry logic inside \`load\` or a new lazy object.

### Server rendering

\`lazy\` works with streaming SSR: the server waits for the chunk (on the server it is just a module load) and streams the boundary's HTML; the client must load the same chunk before it can hydrate that boundary, which is why frameworks emit \`modulepreload\` links for chunks used in the initial HTML.`,

  mistakes: [
    {
      title: "Declaring lazy() inside a component",
      explanation: "Each render creates a new lazy component type. React sees a different type at the same position, unmounts the old subtree (losing state) and suspends again.",
      wrong: { language: "tsx", code: `function Page() {
  const Chart = lazy(() => import("./Chart")); // new type every render
  return <Chart />;
}` },
      right: { language: "tsx", code: `const Chart = lazy(() => import("./Chart")); // once, at module level
function Page() {
  return <Chart />;
}` },
    },
    {
      title: "Lazy-loading a named export directly",
      explanation: "`lazy` reads `module.default`. If the module only has named exports, React throws an error saying the lazy result is not a valid component (`default` is `undefined`).",
      wrong: { language: "tsx", code: `const Map = lazy(() => import("./geo")); // geo.tsx has: export function Map()` },
      right: { language: "tsx", code: `const Map = lazy(() => import("./geo").then((m) => ({ default: m.Map })));` },
    },
    {
      title: "Splitting tiny components",
      explanation: "Every chunk adds a network round-trip and a loading state. Splitting a 2 KB button costs more than it saves. Split routes, large third-party libraries (charts, editors, maps) and rarely used features.",
    },
    {
      title: "No error boundary around lazy content",
      explanation: "A failed chunk load throws during render. Without an error boundary, a flaky connection or a fresh deploy unmounts the whole app. Add an error boundary with a reload action around lazy regions.",
    },
  ],

  bestPractices: [
    "Split by route first, then by heavy and rarely used features (editors, charts, maps, admin tools).",
    "Declare lazy components at module level and share the loader with preload triggers.",
    "Preload on hover/focus or during idle time for likely next screens.",
    "Place Suspense boundaries inside layouts so navigation chrome stays visible, and wrap navigations in transitions.",
    "Wrap lazy regions in error boundaries; retry transient failures inside the loader and reload on deploy-related chunk errors.",
    "Measure with a bundle analyser (e.g. `rollup-plugin-visualizer`, `webpack-bundle-analyzer`) and Web Vitals rather than guessing.",
  ],

  interview: [
    {
      question: "How does React.lazy work?",
      answer: "`lazy(load)` returns a special component type with a payload. On first render React calls `load()`, which returns a promise of a module (`import()`), and suspends by throwing that promise; the nearest Suspense boundary shows its fallback. When it resolves, React caches `module.default` on the payload and retries; later renders use the cached component synchronously. A rejection is cached and thrown to an error boundary.",
      level: "intermediate",
    },
    {
      question: "Where would you split a React application, and what do you watch out for?",
      answer: "Routes first, then large, rarely used features such as editors, charts, maps or admin areas. Watch out for over-splitting (too many tiny chunks and loading states), request waterfalls (code then data), fallbacks causing layout shift, and failed chunk loads after deploys. Preload likely next chunks and measure bundle size and Web Vitals.",
      level: "intermediate",
    },
    {
      question: "Users report a blank screen right after each deploy. What is happening and how do you fix it?",
      answer: "Their tab still runs the old main bundle, which requests old hashed chunks that the deploy removed, so dynamic imports fail. Fix: keep old assets available for a grace period, wrap lazy regions in an error boundary that detects chunk-load errors and reloads the page once (guarded against loops), and optionally retry imports. Service workers or version checks can prompt users to refresh proactively.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "preloadable",
      title: "A preloadable lazy component",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`createPreloadable(loader)\` returning \`{ preload, read }\`:

- \`preload()\` starts loading (calling \`loader()\` **at most once** overall) and returns the loading promise.
- \`read()\` returns \`module.default\` if loaded; if loading has not started, it starts it; while pending it **throws the loading promise** (to suspend); if loading failed it throws the error.

\`loader\` returns a promise of a module object like \`{ default: Component }\`.`,
      requirements: ["Call `loader` at most once", "`preload` and `read` share the same promise", "`read` throws the promise while pending and the error after a failure", "`read` returns `module.default` once loaded"],
      input: `const p = createPreloadable(() => Promise.resolve({ default: "Chart" })); await p.preload(); p.read()`,
      expectedOutput: "'Chart'",
      starter: `function createPreloadable(loader) {
  return {
    preload() {
      return loader();
    },
    read() {
      throw loader();
    },
  };
}
`,
      hints: [
        "Keep `status`, `result` and `promise` in variables closed over by both methods.",
        "Write a `start()` helper that creates the promise only if `promise` is still `null`.",
        "Chain `.then(onOk, onErr)` so the stored promise records status and never rejects itself.",
      ],
      tests: [
        { description: "preload then read returns the default export", call: `(async () => { const p = createPreloadable(() => Promise.resolve({ default: "Chart" })); await p.preload(); return p.read(); })()`, expected: "Chart" },
        { description: "loader called once across preload and read", call: `(async () => { let calls = 0; const p = createPreloadable(() => { calls++; return Promise.resolve({ default: "X" }); }); p.preload(); p.preload(); let thrown; try { p.read(); } catch (e) { thrown = e; } await thrown; p.read(); return calls; })()`, expected: 1 },
        { description: "read before preload throws a promise (suspends)", call: `(() => { const p = createPreloadable(() => new Promise(() => {})); try { p.read(); return "no throw"; } catch (e) { return typeof e.then; } })()`, expected: "function" },
        { description: "failed load: read throws the error", call: `(async () => { const p = createPreloadable(() => Promise.reject(new Error("chunk failed"))); await p.preload(); try { p.read(); return "no throw"; } catch (e) { return e.message; } })()`, expected: "chunk failed", hidden: true },
      ],
      solution: `function createPreloadable(loader) {
  let status = "idle";
  let result;
  let promise = null;

  function start() {
    if (!promise) {
      status = "pending";
      promise = loader().then(
        (module) => { status = "resolved"; result = module.default; },
        (error) => { status = "rejected"; result = error; },
      );
    }
    return promise;
  }

  return {
    preload: start,
    read() {
      start();
      if (status === "pending") throw promise;
      if (status === "rejected") throw result;
      return result;
    },
  };
}`,
      explanation: "This is `lazy` plus an exposed `preload`. Both methods go through `start()`, so the loader runs once and everyone shares one promise. The stored promise settles status before resolving, which guarantees that a render retried after awaiting it sees `resolved` or `rejected`. In a real app, `preload` is wired to hover/focus and `read` is what the lazy component does when it renders.",
    },
    {
      kind: "code",
      id: "retry-import-exercise",
      title: "Retry dynamic imports",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `async function retryImport(load, retries)` that calls `load()` and returns its result. If it rejects, call it again, up to `retries` additional times. If every attempt fails, reject with the **last** error.",
      requirements: ["At most `retries + 1` calls to `load`", "Resolve with the first successful result", "Reject with the last error when all attempts fail"],
      input: "retryImport(loaderThatFailsTwice, 2)",
      expectedOutput: "the module from the third attempt",
      starter: `async function retryImport(load, retries) {
  return load();
}
`,
      hints: ["Loop from `0` to `retries` inclusive with `try { return await load(); } catch (e) { lastError = e; }`.", "After the loop, `throw lastError`."],
      tests: [
        { description: "succeeds after two failures with 2 retries", call: `(async () => { let n = 0; const m = await retryImport(() => ++n < 3 ? Promise.reject(new Error("fail " + n)) : Promise.resolve({ default: "Editor" }), 2); return [m.default, n]; })()`, expected: ["Editor", 3] },
        { description: "gives up with the last error", call: `(async () => { let n = 0; try { await retryImport(() => Promise.reject(new Error("fail " + ++n)), 1); return "resolved"; } catch (e) { return [e.message, n]; } })()`, expected: ["fail 2", 2] },
        { description: "no retries needed: one call", call: `(async () => { let n = 0; await retryImport(() => { n++; return Promise.resolve({}); }, 5); return n; })()`, expected: 1, hidden: true },
      ],
      solution: `async function retryImport(load, retries) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await load();
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}`,
      explanation: "`return await` inside `try` is essential: without `await`, a rejected promise would be returned before the `catch` could handle it. Using this inside the `lazy` loader (`lazy(() => retryImport(() => import(\"./Editor\"), 2))`) means transient failures never reach `lazy`'s cached rejected state. In production you would add a delay or backoff between attempts.",
    },
  ],

  quiz: [
    {
      id: "q-lazy-when",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "When does `lazy(() => import(\"./Chart\"))` start downloading the Chart chunk?",
      options: ["When the module containing the `lazy` call is evaluated", "The first time `<Chart />` renders (unless preloaded)", "At build time", "When the Suspense fallback unmounts"],
      answer: 1,
      explanation: "`lazy` stores the loader without calling it. React calls it on first render. You can start earlier by calling the same `import()` yourself (preloading).",
    },
    {
      id: "q-lazy-named",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`dashboard.tsx` contains `export function Dashboard() {...}` and no default export. What is wrong with `lazy(() => import(\"./dashboard\"))`?",
      options: ["Nothing", "`lazy` reads `module.default`, which is undefined", "Dynamic import only works for `.js` files", "Named exports cannot be code-split"],
      answer: 1,
      explanation: "Map the named export: `import(\"./dashboard\").then((m) => ({ default: m.Dashboard }))`.",
    },
    {
      id: "q-lazy-inside",
      format: "boolean",
      category: "bug",
      difficulty: "medium",
      prompt: "Declaring `const Editor = lazy(() => import(\"./Editor\"))` inside a component body is fine because the module system caches the import.",
      answer: false,
      explanation: "The module is cached, but `lazy` returns a new component type each render. React treats it as a different component, unmounting and remounting the subtree (losing state) and suspending again.",
    },
    {
      id: "q-lazy-deploy",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "After deploys, some users get `Failed to fetch dynamically imported module` when opening the Settings page. Which response addresses the root cause best?",
      options: ["Stop code splitting", "Keep old chunks available for a while and show a reload prompt from an error boundary on chunk errors", "Wrap Settings in a second Suspense boundary", "Increase the Suspense fallback timeout"],
      answer: 1,
      explanation: "Old clients request hashed chunks that the deploy deleted. Keeping previous assets and recovering via an error boundary (reload to get the new HTML) fixes the experience without giving up splitting. Suspense only handles pending states, not failures.",
    },
    {
      id: "q-lazy-split",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which are good candidates for lazy loading? (Select all that apply)",
      options: ["Route pages", "A rich-text editor used only when composing", "The primary navigation bar", "An admin-only analytics dashboard", "A 1 KB icon component used on every page"],
      answers: [0, 1, 3],
      explanation: "Split code that is large or not needed on every screen. The navigation and tiny shared components are needed immediately; splitting them only adds round-trips and loading states.",
    },
  ],

  recap: [
    "Dynamic `import()` creates split points; bundlers emit separate, hashed chunks.",
    "`lazy(load)` calls the loader on first render, suspends while loading and caches the component.",
    "Declare lazy components at module level; map named exports to `default`.",
    "Split routes first, then heavy or rarely used features; avoid splitting tiny components.",
    "Preload with the same loader on hover, focus or idle to hide latency.",
    "Chunk loads can fail (especially after deploys): retry inside the loader and recover with an error boundary.",
  ],

  flashcards: [
    { id: "fc-lazy-def", kind: "definition", front: "What does `React.lazy` do?", back: "Turns a function returning `import()` into a component that loads its code on first render and suspends until it arrives." },
    { id: "fc-lazy-named", kind: "syntax", front: "Lazy-load a named export `Map` from `./geo`", back: "`lazy(() => import(\"./geo\").then((m) => ({ default: m.Map })))`" },
    { id: "fc-lazy-preload", kind: "concept", front: "How do you preload a lazy component?", back: "Call the same loader function (`() => import(...)`) early, e.g. on hover; the module system shares the download." },
    { id: "fc-lazy-inside", kind: "mistake", front: "Why not call `lazy()` inside a component?", back: "It creates a new component type every render, remounting the subtree and losing state." },
    { id: "fc-lazy-fail", kind: "interview", front: "What happens when a lazy chunk fails to load?", back: "The rejection is cached and thrown during render to the nearest error boundary; retry inside the loader or reload." },
  ],

  references: [
    { label: "react.dev: lazy", url: "https://react.dev/reference/react/lazy" },
    { label: "MDN: import() (dynamic import)", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/import" },
    { label: "Vite: Load error handling", url: "https://vite.dev/guide/build#load-error-handling" },
    { label: "web.dev: Code splitting with React.lazy and Suspense", url: "https://web.dev/articles/code-splitting-suspense" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                      */
/* -------------------------------------------------------------------------- */

const suspenseAndLazyLoading: Module = {
  slug: "suspense-and-lazy-loading",
  title: "Suspense and Lazy Loading",
  level: "advanced",
  introduction: `Real apps wait: for code to download and for data to arrive. This module shows how React turns waiting into a declarative part of the component tree. You will learn how components **suspend**, how **Suspense boundaries**, \`use()\` and **transitions** decide what users see while content loads, how Suspense powers **streaming SSR**, and how \`lazy()\` and dynamic \`import()\` split your bundle so users only download what they need.`,
  objectives: [
    "Explain the suspend → fallback → retry protocol and its requirements",
    "Design nested Suspense boundaries and use transitions to avoid jarring fallbacks",
    "Read data with use() from stable promises",
    "Code-split routes and heavy features with lazy(), preload them and recover from chunk failures",
  ],
  lessons: [suspense, lazyLoading],
  quiz: [
    {
      id: "m13-shared",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What do `lazy()` components and `use(promise)` have in common?",
      options: ["Both only work on the server", "Both suspend rendering until a promise resolves, triggering the nearest Suspense boundary", "Both require class components", "Both cache results in localStorage"],
      answer: 1,
      explanation: "Both are Suspense-enabled sources: they interrupt rendering while a promise is pending and let the nearest boundary show a fallback.",
    },
    {
      id: "m13-error",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A lazy chunk fails to load. Which component decides what the user sees?",
      options: ["The nearest Suspense boundary", "The nearest error boundary", "The lazy component's fallback prop", "The router"],
      answer: 1,
      explanation: "Suspense handles pending states; a rejected load is thrown as an error and handled by the nearest error boundary.",
    },
    {
      id: "m13-transition",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Inside a transition, if a navigation causes visible content to suspend, React keeps showing the previous content instead of the fallback.",
      answer: true,
      explanation: "Transitions are non-urgent, so React can keep the committed UI and expose `isPending` until the new tree is ready.",
    },
    {
      id: "m13-output",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "`Header` is ready immediately; `Feed` suspends for 1 s. What is shown at 500 ms?",
      code: { language: "tsx", code: `<Suspense fallback={<p>Loading…</p>}>
  <Header />
  <Feed />
</Suspense>` },
      options: ["Header and Loading…", "Loading… only", "Header only", "Header and an empty Feed"],
      answer: 1,
      explanation: "A boundary reveals its children together. Since `Feed` is not ready, the whole boundary shows its fallback, including in place of `Header`. Give `Feed` its own boundary to show `Header` earlier.",
    },
    {
      id: "m13-preload",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "The JavaScript expression that creates a code-splitting point and returns a promise of a module is `______(\"./Chart\")`.",
      accepted: ["import", "import()"],
      explanation: "Dynamic `import()` returns a promise of the module namespace; bundlers emit a separate chunk for it.",
    },
  ],
  assignment: {
    title: "Progressive product page",
    brief: "Build a product page that loads progressively: details first, then reviews and recommendations in their own boundaries, with a lazily loaded image-zoom viewer and a settings route that is code-split and preloaded.",
    requirements: [
      "Read product, reviews and recommendations with `use()` from promises created outside the components (a cached fetch helper or a parent)",
      "Use nested Suspense boundaries so product details appear before reviews and recommendations, with skeleton fallbacks",
      "Lazy-load the image-zoom viewer and a `/settings` route; preload the route on link hover",
      "Wrap navigation between products in a transition and dim the current page while `isPending`",
      "Add error boundaries for data errors and chunk-load failures with retry/reload actions",
    ],
    acceptanceCriteria: [
      "With network throttling, product details render before reviews; reviews and recommendations reveal independently",
      "Switching products keeps the current product visible (no full-page fallback) until the next one is ready",
      "The zoom viewer's chunk is not downloaded until it is opened (verified in the Network tab)",
      "Blocking the settings chunk in DevTools shows the chunk-error fallback, not a blank page",
    ],
    stretchGoals: ["Render the page with `renderToPipeableStream` and observe streamed chunks with `curl --no-buffer`", "Replace the hand-written cache with TanStack Query's `useSuspenseQuery`"],
  },
  summary: [
    "Components suspend when Suspense-enabled sources are not ready; the nearest boundary shows its fallback and React retries later.",
    "Promises read with `use()` must be stable; rejections go to error boundaries.",
    "Boundary placement controls reveal order; transitions keep visible content during updates.",
    "Suspense enables streaming SSR and selective hydration.",
    "`lazy()` plus dynamic `import()` splits bundles; preload likely chunks and handle load failures.",
  ],
};

export default suspenseAndLazyLoading;
