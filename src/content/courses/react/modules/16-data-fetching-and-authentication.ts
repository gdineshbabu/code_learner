import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson: TanStack Query (curriculum item 37)                                */
/* -------------------------------------------------------------------------- */

const tanstackQuery: Lesson = {
  slug: "tanstack-query",
  title: "TanStack Query: Server State, Caching and Mutations",
  level: "advanced",
  minutes: 40,
  summary: "Treat server data as a cache, not as component state: query keys, staleTime vs gcTime, deduplication, background refetching, invalidation and optimistic updates with TanStack Query v5.",
  objectives: ["Explain the difference between server state and client state", "Use useQuery and useMutation with well-structured query keys", "Choose staleTime and gcTime deliberately and explain what each controls", "Invalidate and optimistically update cached data after a mutation", "Read the v5 status flags (isPending, isFetching, isLoading) correctly"],
  keyConcepts: ["Server state", "Query key", "QueryClient and QueryCache", "staleTime", "gcTime", "Request deduplication", "Stale-while-revalidate", "Invalidation", "Optimistic update"],

  what: `**TanStack Query** (formerly React Query) is a library for managing **server state**: data that lives on a server, is owned by someone else, can change without your app knowing, and must be fetched asynchronously.

Instead of storing fetched data in \`useState\` and wiring up loading flags by hand, you describe *what* data a component needs with a **query key** and a **query function**. TanStack Query keeps a shared, in-memory **cache** keyed by those query keys, decides *when* to fetch or refetch, deduplicates identical requests, and re-renders every subscribed component when the cached data changes. Writes go through **mutations**, after which you invalidate or update the affected queries.

This lesson targets **TanStack Query v5** (\`@tanstack/react-query\` 5.x).`,

  why: `Hand-written fetching with \`useEffect\` + \`useState\` looks simple but quietly fails in production:

- Two components that need the same user trigger **two identical requests**.
- Navigating back to a page shows a spinner again even though the data was loaded seconds ago.
- Data goes **stale** while a tab sits in the background, and nothing refreshes it.
- Out-of-order responses overwrite newer results (race conditions).
- After a POST, every list that contains the changed item has to be updated manually.

Server state is fundamentally a **caching problem** (freshness, sharing, invalidation, garbage collection), not a state problem. TanStack Query solves the caching problem once, so components only declare what they need.`,

  how: `A single **QueryClient** (provided at the root with \`QueryClientProvider\`) owns a **QueryCache**: a map from a *hashed* query key to a **Query** object. Each Query holds the data, error, status, \`dataUpdatedAt\` timestamp and a list of **observers** (one per mounted \`useQuery\` that uses that key).

1. When \`useQuery({ queryKey, queryFn })\` mounts, it creates a **QueryObserver** and subscribes it to the Query for that key (creating the Query if needed).
2. If there is no data, or the data is **stale** (older than \`staleTime\`), the Query runs \`queryFn\`. If a fetch for that key is already in flight, the observer simply waits for the **same promise**: that is deduplication.
3. Stale data is still **returned immediately**; the refetch happens in the background (*stale-while-revalidate*). Refetches are also triggered by window focus, network reconnect, new observers mounting, and \`invalidateQueries\`.
4. When the fetch resolves, the Query updates its state and notifies all observers, which re-render via \`useSyncExternalStore\`.
5. When the last observer unmounts, the Query becomes **inactive**. After \`gcTime\` (default 5 minutes) it is garbage-collected from the cache.`,

  subtopics: [
    {
      title: "Server state vs client state",
      body: `**Client state** (a modal is open, the selected tab, a form draft) is owned by the browser and is always up to date: use \`useState\`, \`useReducer\`, Zustand or Redux for it. **Server state** is a *snapshot* of remote data that can be outdated the moment it arrives. Mixing the two in one global store forces you to reimplement caching, so the modern split is: a client-state tool for UI state plus TanStack Query (or a framework data layer) for server state.

> [!TIP]
> If you find yourself writing \`isLoading\`, \`error\` and \`data\` fields into a Redux or Zustand store for every endpoint, that store is doing a query library's job.`,
    },
    {
      title: "Query keys: the cache's primary key",
      body: `A query key is an **array** that uniquely describes the data: \`['todos']\`, \`['todos', { status: 'done', page: 2 }]\`, \`['user', userId]\`. TanStack Query hashes it deterministically (object keys are sorted), so \`{ page: 2, status: 'done' }\` and \`{ status: 'done', page: 2 }\` hit the same entry. Every variable the \`queryFn\` uses **must** be in the key; when the key changes, the observer switches to a different cache entry and fetches if needed. Keys are hierarchical, which makes **prefix invalidation** possible: invalidating \`['todos']\` matches every key that starts with \`'todos'\`.`,
      code: {
        language: "typescript",
        code: `// A key factory keeps keys consistent across the codebase
export const todoKeys = {
  all: ["todos"] as const,
  lists: () => [...todoKeys.all, "list"] as const,
  list: (filters: { status?: string; page: number }) => [...todoKeys.lists(), filters] as const,
  detail: (id: number) => [...todoKeys.all, "detail", id] as const,
};`,
      },
    },
    {
      title: "staleTime vs gcTime",
      body: `These two timers are the most misunderstood settings:

| Option | Default | Question it answers |
|---|---|---|
| \`staleTime\` | \`0\` | *How long is fetched data considered fresh?* Fresh data is served from cache **without** refetching. |
| \`gcTime\` | 5 minutes | *How long is an **unused** (inactive) query kept in memory* before it is garbage-collected? |

With the default \`staleTime: 0\`, data is stale immediately, so a remount or window focus triggers a background refetch, but the cached data is still shown instantly. Raise \`staleTime\` for data that changes rarely (\`Infinity\` for static data). In **v5, \`cacheTime\` was renamed to \`gcTime\`** precisely because people thought it controlled freshness.`,
    },
    {
      title: "Status flags in v5: isPending, isFetching, isLoading",
      body: `v5 separates *do we have data?* from *is a request running?*:

- \`status\`: \`'pending'\` (no data yet), \`'error'\`, or \`'success'\`. Exposed as \`isPending\`, \`isError\`, \`isSuccess\`.
- \`fetchStatus\`: \`'fetching'\`, \`'paused'\` (offline), or \`'idle'\`. \`isFetching\` is true for **any** fetch, including background refetches.
- \`isLoading\` is derived: \`isPending && isFetching\`, i.e. the *first* load is in flight.

In v4 the first state was called \`'loading'\` and \`isLoading\` meant what \`isPending\` means now. Use \`isPending\` to show a full skeleton, and \`isFetching\` for a subtle "refreshing" indicator.`,
    },
    {
      title: "Mutations, invalidation and optimistic updates",
      body: `\`useMutation\` wraps a write (POST/PUT/DELETE). It does not touch the cache by itself; you decide in its callbacks:

- **Invalidate**: \`queryClient.invalidateQueries({ queryKey: ['todos'] })\` marks matching queries stale and refetches the active ones. Simple and always correct.
- **Update from the response**: \`queryClient.setQueryData(key, updater)\` writes the server's response straight into the cache, saving a round-trip.
- **Optimistic update**: in \`onMutate\`, cancel in-flight queries, snapshot the current data, write the expected result, and return the snapshot as context; in \`onError\`, roll back; in \`onSettled\`, invalidate to resync with the server.

v5 also lets you render optimistic UI straight from \`useMutation\`'s \`variables\` while \`isPending\`, without touching the cache.`,
    },
  ],

  syntax: {
    body: "The core API: a QueryClient at the root, `useQuery` to read, `useMutation` plus the QueryClient to write. In v5 every hook takes a **single options object**.",
    code: {
      language: "tsx",
      filename: "TodosPage.tsx",
      code: `import { QueryClient, QueryClientProvider, useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000 } }, // 30s fresh window app-wide
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Todos status="open" />
    </QueryClientProvider>
  );
}

function Todos({ status }: { status: string }) {
  const qc = useQueryClient();
  const { data, isPending, isError, error, isFetching } = useQuery({
    queryKey: ["todos", { status }],               // every input of queryFn is in the key
    queryFn: ({ signal }) => api.getTodos({ status }, { signal }),
  });

  const addTodo = useMutation({
    mutationFn: (title: string) => api.createTodo({ title }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["todos"] }), // prefix match
  });

  if (isPending) return <Spinner />;
  if (isError) return <ErrorMessage error={error} />;
  return (
    <>
      {isFetching && <small>Refreshing…</small>}
      <TodoList todos={data} />
      <button disabled={addTodo.isPending} onClick={() => addTodo.mutate("New task")}>Add</button>
    </>
  );
}`,
    },
  },

  examples: [
    {
      id: "dedup-inflight",
      title: "Deduplicating concurrent requests for the same key",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `let networkCalls = 0;

async function fetchUser(id) {
  networkCalls++;
  await new Promise((r) => setTimeout(r, 10)); // simulated latency
  return { id, name: "User " + id };
}

// The query cache keeps one in-flight promise per hashed key.
const inflight = new Map();

function fetchQuery(queryKey, queryFn) {
  const hash = JSON.stringify(queryKey);
  if (inflight.has(hash)) return inflight.get(hash); // join the running request
  const promise = queryFn().finally(() => inflight.delete(hash));
  inflight.set(hash, promise);
  return promise;
}

// Two components mount at the same time and both need user 1.
const [header, sidebar] = await Promise.all([
  fetchQuery(["user", 1], () => fetchUser(1)),
  fetchQuery(["user", 1], () => fetchUser(1)),
]);

console.log("same object:", header === sidebar);
console.log("network calls:", networkCalls);
console.log(header);`,
      expectedOutput: `same object: true
network calls: 1
{ id: 1, name: 'User 1' }`,
      explanation: "This is the core of deduplication: while a request for a key is pending, later requests for the same key receive the **same promise** instead of starting a new fetch. With hand-written `useEffect` fetching, the header and sidebar would each fire their own request.",
    },
    {
      id: "stale-while-revalidate",
      title: "staleTime and stale-while-revalidate with a fake clock",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `let now = 0; // fake clock in ms so the output is deterministic
let version = 0;
const fetchPrice = () => "price v" + ++version;

const cache = new Map();

function readQuery(key, queryFn, { staleTime }) {
  const hash = JSON.stringify(key);
  const entry = cache.get(hash);
  if (!entry) {
    const data = queryFn();
    cache.set(hash, { data, updatedAt: now });
    return data + " (first load, spinner shown)";
  }
  const isStale = now - entry.updatedAt >= staleTime;
  if (!isStale) return entry.data + " (fresh, no request)";
  // Stale: return cached data immediately, refetch in the background.
  const shown = entry.data;
  entry.data = queryFn();
  entry.updatedAt = now;
  return shown + " (stale, shown instantly; background refetch -> " + entry.data + ")";
}

const opts = { staleTime: 5000 };
now = 0;    console.log("t=0s ", readQuery(["price"], fetchPrice, opts));
now = 2000; console.log("t=2s ", readQuery(["price"], fetchPrice, opts));
now = 7000; console.log("t=7s ", readQuery(["price"], fetchPrice, opts));
now = 8000; console.log("t=8s ", readQuery(["price"], fetchPrice, opts));`,
      expectedOutput: `t=0s  price v1 (first load, spinner shown)
t=2s  price v1 (fresh, no request)
t=7s  price v1 (stale, shown instantly; background refetch -> price v2)
t=8s  price v2 (fresh, no request)`,
      explanation: "Within `staleTime` the cache answers without any request. After it, the component still gets the old data **immediately** (no spinner) while a refetch runs; when it lands, subscribers re-render with v2, which is fresh again. Note that `staleTime` never deletes data: removal is `gcTime`'s job, and only for queries with no observers.",
    },
    {
      id: "key-hash-invalidate",
      title: "Stable key hashing and prefix invalidation",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Hash like TanStack Query: plain-object keys are sorted so order does not matter.
function hashKey(queryKey) {
  return JSON.stringify(queryKey, (_, value) =>
    value && typeof value === "object" && !Array.isArray(value)
      ? Object.keys(value).sort().reduce((acc, k) => { acc[k] = value[k]; return acc; }, {})
      : value
  );
}

console.log(hashKey(["todos", { page: 2, status: "done" }]) === hashKey(["todos", { status: "done", page: 2 }]));

// Prefix ("partial") matching used by invalidateQueries({ queryKey })
function partialMatch(queryKey, filterKey) {
  return filterKey.every((part, i) => hashKey([part]) === hashKey([queryKey[i]]));
}

const cache = [
  { key: ["todos", "list", { page: 1 }], stale: false },
  { key: ["todos", "detail", 7], stale: false },
  { key: ["user", 7], stale: false },
];

function invalidateQueries(filterKey) {
  for (const q of cache) if (partialMatch(q.key, filterKey)) q.stale = true;
}

invalidateQueries(["todos"]);
console.log(cache.filter((q) => q.stale).map((q) => hashKey(q.key)));
invalidateQueries(["user", 8]);
console.log(cache.find((q) => q.key[0] === "user").stale);`,
      expectedOutput: `true
[ '["todos","list",{"page":1}]', '["todos","detail",7]' ]
false`,
      explanation: "Deterministic hashing is why you can build keys inline without worrying about property order. Prefix matching is why hierarchical keys (`['todos', 'list', filters]`, `['todos', 'detail', id]`) are recommended: one `invalidateQueries({ queryKey: ['todos'] })` after a mutation refreshes every task-list view, while `['user', 8]` does not touch user 7.",
    },
    {
      id: "optimistic-rollback",
      title: "Real-world: optimistic update with rollback",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const cache = new Map([["todos", [{ id: 1, title: "Write tests", done: false }]]]);
const getQueryData = (k) => cache.get(k);
const setQueryData = (k, updater) => cache.set(k, typeof updater === "function" ? updater(cache.get(k)) : updater);

// Simulated server that rejects the write
const api = { toggleTodo: async (id) => { throw new Error("500 Internal Server Error"); } };

// The same lifecycle useMutation runs: onMutate -> mutationFn -> onError/onSuccess -> onSettled
async function mutate(id) {
  // onMutate: snapshot, then write the expected result
  const previous = getQueryData("todos");
  setQueryData("todos", (old) => old.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  console.log("optimistic:", getQueryData("todos")[0].done);
  try {
    await api.toggleTodo(id);
  } catch (error) {
    // onError: roll back to the snapshot
    setQueryData("todos", previous);
    console.log("rolled back:", getQueryData("todos")[0].done, "-", error.message);
  } finally {
    // onSettled: invalidateQueries({ queryKey: ['todos'] }) to resync with the server
    console.log("invalidate ['todos']");
  }
}

await mutate(1);`,
      expectedOutput: `optimistic: true
rolled back: false - 500 Internal Server Error
invalidate ['todos']`,
      explanation: "The UI updates instantly, which matters for toggles, likes and reordering. Because updates are **immutable** (`map` + spread), the snapshot `previous` is untouched and rollback is a single `setQueryData`. In the real hook, you also `await queryClient.cancelQueries({ queryKey: ['todos'] })` first so an in-flight refetch cannot overwrite the optimistic value.",
    },
  ],

  visualization: {
    id: "react-state-updates",
    caption: "When cached query data changes, every subscribed component receives a new state snapshot and re-renders. Watch how one update fans out to all consumers, the same way a single `setQueryData` re-renders every `useQuery` observing that key.",
  },

  internals: `### The object model

- **QueryClient** is the public API. It holds a **QueryCache** and a **MutationCache**.
- **Query** (one per hashed key) stores \`state\` (\`data\`, \`error\`, \`status\`, \`fetchStatus\`, \`dataUpdatedAt\`), the current fetch promise (the **retryer**) and its observers. It schedules its own garbage collection with \`gcTime\` once it has no observers.
- **QueryObserver** (one per \`useQuery\` call) computes the result for a component: it applies \`select\`, \`placeholderData\`, and **tracked properties**. By default the hook proxies the result object and records which fields you read; if only \`isFetching\` changes and you never read it, your component does not re-render.
- \`useQuery\` subscribes the observer with \`useSyncExternalStore\`, so updates are tear-free under concurrent rendering.

### Fetch lifecycle

On fetch, the Query creates a retryer that calls \`queryFn\` with an \`AbortSignal\` and retries failures (default **3 retries** on the client with exponential backoff capped at 30s). If every observer unmounts and the \`signal\` was consumed, the request is aborted. A **focusManager** and **onlineManager** listen for \`visibilitychange\` and \`online\` events to trigger refetches and pause fetches while offline (\`fetchStatus: 'paused'\`).

### Structural sharing

When new data arrives, TanStack Query deep-compares it with the old data and **reuses unchanged object references** (\`replaceEqualDeep\`). If a refetch returns identical JSON, \`data\` keeps the same reference, so memoised children and effects depending on it do not re-run.

> [!NOTE]
> v5 removed the \`onSuccess\`/\`onError\`/\`onSettled\` callbacks from \`useQuery\` (they remain on mutations), replaced \`keepPreviousData: true\` with \`placeholderData: keepPreviousData\`, and requires React 18+ because it relies on \`useSyncExternalStore\`.`,

  mistakes: [
    {
      title: "Leaving variables out of the query key",
      explanation: "If `queryFn` depends on a value that is not in the key, every value shares one cache entry and changing it does not refetch. The ESLint plugin `@tanstack/eslint-plugin-query` flags this (`exhaustive-deps` rule).",
      wrong: { language: "tsx", code: `useQuery({\n  queryKey: ["todos"],\n  queryFn: () => api.getTodos({ page }), // page 2 shows cached page 1\n});` },
      right: { language: "tsx", code: `useQuery({\n  queryKey: ["todos", { page }],\n  queryFn: () => api.getTodos({ page }),\n});` },
    },
    {
      title: "Copying query data into useState",
      explanation: "Copying `data` into local state with an effect creates a second source of truth that never sees background refetches or invalidation. Derive values during render or use the `select` option instead.",
      wrong: { language: "tsx", code: `const { data } = useQuery(todosQuery);\nconst [todos, setTodos] = useState([]);\nuseEffect(() => { if (data) setTodos(data); }, [data]);` },
      right: { language: "tsx", code: `const { data: openTodos } = useQuery({\n  ...todosQuery,\n  select: (todos) => todos.filter((t) => !t.done),\n});` },
    },
    {
      title: "Confusing gcTime with staleTime",
      explanation: "Raising `gcTime` does not stop refetches; it only keeps unused data in memory longer. If you want fewer requests, raise `staleTime`. If `gcTime` is shorter than `staleTime`, data can be garbage-collected while it would still have been considered fresh.",
    },
    {
      title: "Creating the QueryClient inside a component",
      explanation: "`new QueryClient()` in a component body creates a new, empty cache on every render. Create it once at module scope, or in `useState(() => new QueryClient())` when you need one per request (for example in SSR frameworks).",
      wrong: { language: "tsx", code: `function App() {\n  const client = new QueryClient(); // cache lost on every render\n  return <QueryClientProvider client={client}>…</QueryClientProvider>;\n}` },
      right: { language: "tsx", code: `function App() {\n  const [client] = useState(() => new QueryClient());\n  return <QueryClientProvider client={client}>…</QueryClientProvider>;\n}` },
    },
  ],

  bestPractices: [
    "Use a **query key factory** per feature so keys are consistent and invalidation by prefix is reliable.",
    "Set an app-wide `staleTime` (for example 30–60s) instead of fighting refetches with `refetchOnWindowFocus: false` everywhere.",
    "Wrap each query in a custom hook or `queryOptions()` object (`queryOptions({ queryKey, queryFn })`) to share type-safe options between `useQuery`, `prefetchQuery` and `useSuspenseQuery`.",
    "Pass the `signal` from the query function context to `fetch` so abandoned requests are cancelled.",
    "After mutations, prefer `invalidateQueries`; use `setQueryData` or optimistic updates only where latency is noticeable.",
    "Keep client-only UI state (filters, modals) out of the query cache; put it in component state or a client store and include it in query keys.",
    "Install the React Query Devtools during development to inspect keys, freshness and observers.",
  ],

  interview: [
    {
      question: "What is the difference between staleTime and gcTime?",
      answer: "`staleTime` (default 0) controls freshness: while data is fresh, TanStack Query serves it from cache without refetching on mount, focus or reconnect. `gcTime` (default 5 minutes, called `cacheTime` before v5) controls how long a query with **no observers** stays in memory before it is garbage-collected. Stale data is still shown; garbage-collected data is gone and requires a hard load.",
      level: "intermediate",
    },
    {
      question: "Why not just store API responses in Redux or Zustand?",
      answer: "Server state needs caching semantics: deduplication, freshness, background revalidation, retries, garbage collection, invalidation after writes, and pagination. A generic store gives you none of that, so you rebuild it per endpoint. A query library provides those semantics declaratively. (Redux Toolkit's RTK Query exists for the same reason.) Keep client stores for genuinely client-owned state.",
      level: "intermediate",
    },
    {
      question: "How does TanStack Query avoid duplicate requests when ten components use the same query?",
      answer: "All ten observers subscribe to one Query object found by the hashed key. When a fetch is needed, the Query starts one retryer and stores its promise; other observers that request a fetch while it is pending join the same promise. When it resolves, the Query updates once and notifies all observers.",
      level: "advanced",
    },
    {
      question: "Walk through an optimistic update and its failure path.",
      answer: "In `onMutate`: cancel outgoing refetches for the key, snapshot the current cached value, write the optimistic value with `setQueryData`, and return the snapshot as context. If the mutation fails, `onError` restores the snapshot. In `onSettled` (success or failure), invalidate the key so the cache converges on the server's truth.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "query-status-flags",
      title: "Derive the v5 status flags",
      difficulty: "easy",
      language: "javascript",
      prompt: "TanStack Query v5 tracks two independent fields: `status` (`'pending' | 'error' | 'success'`) and `fetchStatus` (`'fetching' | 'paused' | 'idle'`). Write `deriveFlags({ status, fetchStatus })` that returns `{ isPending, isSuccess, isError, isFetching, isLoading }` using the v5 definitions.",
      requirements: ["`isPending`, `isSuccess`, `isError` come from `status`", "`isFetching` is true only when `fetchStatus` is `'fetching'`", "`isLoading` is `isPending && isFetching`"],
      input: "deriveFlags({ status: 'success', fetchStatus: 'fetching' })",
      expectedOutput: "{ isPending: false, isSuccess: true, isError: false, isFetching: true, isLoading: false }",
      starter: `function deriveFlags({ status, fetchStatus }) {
  return {
    isPending: status === "pending",
    isSuccess: status === "success",
    isError: status === "error",
    isFetching: false,
    isLoading: status === "pending",
  };
}
`,
      hints: ["Status and fetchStatus are orthogonal: a successful query can be fetching (background refetch).", "A pending query whose fetch is paused (offline) is not 'loading'.", "`isLoading: status === 'pending' && fetchStatus === 'fetching'`."],
      tests: [
        { description: "first load", call: "deriveFlags({ status: 'pending', fetchStatus: 'fetching' })", expected: { isPending: true, isSuccess: false, isError: false, isFetching: true, isLoading: true } },
        { description: "background refetch", call: "deriveFlags({ status: 'success', fetchStatus: 'fetching' })", expected: { isPending: false, isSuccess: true, isError: false, isFetching: true, isLoading: false } },
        { description: "pending but paused offline", call: "deriveFlags({ status: 'pending', fetchStatus: 'paused' })", expected: { isPending: true, isSuccess: false, isError: false, isFetching: false, isLoading: false } },
        { description: "settled error", call: "deriveFlags({ status: 'error', fetchStatus: 'idle' })", expected: { isPending: false, isSuccess: false, isError: true, isFetching: false, isLoading: false }, hidden: true },
      ],
      solution: `function deriveFlags({ status, fetchStatus }) {
  const isPending = status === "pending";
  const isFetching = fetchStatus === "fetching";
  return {
    isPending,
    isSuccess: status === "success",
    isError: status === "error",
    isFetching,
    isLoading: isPending && isFetching,
  };
}`,
      explanation: "Keeping *data availability* (`status`) separate from *network activity* (`fetchStatus`) is what lets the UI show cached data while refreshing, and show an 'offline' message rather than an endless spinner when a first load is paused. `isLoading` is just the combination 'no data yet AND a request is running'.",
    },
    {
      kind: "code",
      id: "mini-query-cache",
      title: "Build a mini query cache with staleTime, dedup and invalidation",
      difficulty: "hard",
      language: "javascript",
      prompt: `Implement \`createQueryCache(now)\`, where \`now()\` returns the current time in ms (injected so tests are deterministic). It returns an object with:

- \`fetch(queryKey, queryFn, staleTime)\` → Promise of the data.
  - If a fetch for the same key is **in flight**, return the same promise (dedup).
  - If cached data is **fresh** (\`now() - updatedAt < staleTime\`), resolve it without calling \`queryFn\`.
  - Otherwise call \`queryFn()\`, store \`{ data, updatedAt: now() }\` and resolve the data.
- \`invalidate(prefixKey)\` → marks every entry whose key **starts with** \`prefixKey\` as stale, so the next \`fetch\` calls \`queryFn\`.

Keys are arrays; hash them so that plain-object key parts are order-independent. (Simplification: when data is stale this \`fetch\` waits for the new data. The real library returns stale data immediately and refetches in the background.)`,
      requirements: ["Concurrent fetches of the same key call queryFn once", "Fresh data is served without calling queryFn", "Stale data (age ≥ staleTime) is refetched", "invalidate(prefix) forces a refetch for all matching keys only", "Object parts of keys are hashed order-independently"],
      starter: `function createQueryCache(now) {
  return {
    async fetch(queryKey, queryFn, staleTime) {
      return queryFn();
    },
    invalidate(prefixKey) {},
  };
}
`,
      hints: ["Keep two maps keyed by a hash: one for cached entries `{ data, updatedAt, invalidated }` and one for in-flight promises.", "Hash with `JSON.stringify(key, replacer)` where the replacer rebuilds plain objects with sorted keys.", "For invalidation, compare `hash(prefix)` part by part: `prefix.every((p, i) => hash([p]) === hash([key[i]]))`. Store the original key alongside each entry.", "Remove the in-flight entry in `.finally()` so later fetches can start a new request."],
      tests: [
        { description: "concurrent fetches are deduplicated", call: "(async () => { let t = 0, calls = 0; const c = createQueryCache(() => t); const fn = async () => ++calls; const r = await Promise.all([c.fetch(['a'], fn, 1000), c.fetch(['a'], fn, 1000)]); return [r, calls]; })()", expected: [[1, 1], 1] },
        { description: "fresh data is served from cache", call: "(async () => { let t = 0, calls = 0; const c = createQueryCache(() => t); const fn = async () => ++calls; await c.fetch(['a'], fn, 1000); t = 999; const second = await c.fetch(['a'], fn, 1000); return [second, calls]; })()", expected: [1, 1] },
        { description: "stale data is refetched", call: "(async () => { let t = 0, calls = 0; const c = createQueryCache(() => t); const fn = async () => ++calls; await c.fetch(['a'], fn, 1000); t = 1000; const second = await c.fetch(['a'], fn, 1000); return [second, calls]; })()", expected: [2, 2] },
        { description: "invalidate refetches matching keys only", call: "(async () => { let t = 0, calls = 0; const c = createQueryCache(() => t); const fn = async () => ++calls; await c.fetch(['todos', 1], fn, 60000); await c.fetch(['user', 1], fn, 60000); c.invalidate(['todos']); const first = await c.fetch(['todos', 1], fn, 60000); const user = await c.fetch(['user', 1], fn, 60000); return [first, user, calls]; })()", expected: [3, 2, 3] },
        { description: "object key order does not matter", call: "(async () => { let t = 0, calls = 0; const c = createQueryCache(() => t); const fn = async () => ++calls; await c.fetch(['todos', { page: 1, status: 'done' }], fn, 1000); await c.fetch(['todos', { status: 'done', page: 1 }], fn, 1000); return calls; })()", expected: 1, hidden: true },
        { description: "different keys are cached separately", call: "(async () => { let t = 0, calls = 0; const c = createQueryCache(() => t); const fn = async () => ++calls; await c.fetch(['a'], fn, 1000); await c.fetch(['b'], fn, 1000); return calls; })()", expected: 2, hidden: true },
      ],
      solution: `function createQueryCache(now) {
  const hash = (key) =>
    JSON.stringify(key, (_, value) =>
      value && typeof value === "object" && !Array.isArray(value)
        ? Object.keys(value).sort().reduce((acc, k) => { acc[k] = value[k]; return acc; }, {})
        : value
    );

  const entries = new Map();  // hash -> { key, data, updatedAt, invalidated }
  const inflight = new Map(); // hash -> Promise

  return {
    fetch(queryKey, queryFn, staleTime) {
      const h = hash(queryKey);
      if (inflight.has(h)) return inflight.get(h);

      const entry = entries.get(h);
      if (entry && !entry.invalidated && now() - entry.updatedAt < staleTime) {
        return Promise.resolve(entry.data);
      }

      const promise = Promise.resolve()
        .then(() => queryFn())
        .then((data) => {
          entries.set(h, { key: queryKey, data, updatedAt: now(), invalidated: false });
          return data;
        })
        .finally(() => inflight.delete(h));
      inflight.set(h, promise);
      return promise;
    },

    invalidate(prefixKey) {
      for (const entry of entries.values()) {
        const matches = prefixKey.every((part, i) => hash([part]) === hash([entry.key[i]]));
        if (matches) entry.invalidated = true;
      }
    },
  };
}`,
      explanation: "The in-flight map gives deduplication; the entries map plus `updatedAt` gives freshness; the `invalidated` flag lets a mutation force the next read to hit the network regardless of age. The real QueryCache adds observers, background refetching, retries and gcTime-based removal, but these three mechanisms are its heart. Note `fetch` is not `async`: returning the stored promise directly guarantees both callers get the identical promise.",
    },
  ],

  quiz: [
    {
      id: "q-tq-defaults",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "With TanStack Query's default options, a component using `useQuery({ queryKey: ['me'], queryFn })` unmounts and remounts 10 seconds later. What happens?",
      options: ["A spinner shows while data is fetched again from scratch", "Cached data renders immediately and a background refetch starts", "Cached data renders and no request is made for 5 minutes", "The query errors because its cache entry was garbage-collected"],
      answer: 1,
      optionNotes: ["The data is still in cache: gcTime (5 min) has not elapsed.", null, "That would require staleTime of at least 5 minutes; the default staleTime is 0.", "gcTime defaults to 5 minutes, and GC never produces an error."],
      explanation: "Default `staleTime: 0` makes data stale immediately, so a new observer triggers a refetch, but `gcTime` (5 min) kept the data in memory, so it is shown instantly: stale-while-revalidate.",
    },
    {
      id: "q-tq-key-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Clicking 'Next page' updates `page` but the list keeps showing page 1. Why?",
      code: { language: "tsx", code: `const { data } = useQuery({\n  queryKey: ["products"],\n  queryFn: () => fetchProducts(page),\n});` },
      options: ["`fetchProducts` must be wrapped in useCallback", "`page` is missing from the query key", "staleTime must be set to 0", "useQuery cannot be used for paginated data"],
      answer: 1,
      explanation: "The cache entry is identified only by `['products']`. Changing `page` neither changes the key nor marks anything stale, so the cached page 1 is returned. Use `queryKey: ['products', page]`.",
    },
    {
      id: "q-tq-v5-rename",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "In TanStack Query v5, the option formerly called `cacheTime` is now called ____.",
      accepted: ["gcTime"],
      explanation: "It was renamed to `gcTime` (garbage-collection time) to make clear it controls how long *inactive* data is kept, not how long data is fresh.",
    },
    {
      id: "q-tq-flags",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "A query already has data and is refetching in the background after window focus. Which flags are true? (Select all that apply)",
      options: ["isSuccess", "isFetching", "isPending", "isLoading"],
      answers: [0, 1],
      explanation: "`status` stays `'success'` because data exists; `fetchStatus` is `'fetching'`. `isPending` is only for 'no data yet', and `isLoading` is `isPending && isFetching`, so both are false.",
    },
    {
      id: "q-tq-invalidate",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`queryClient.invalidateQueries({ queryKey: ['todos'] })` also affects a query with the key `['todos', { page: 3 }]`.",
      answer: true,
      explanation: "Query filters match by key **prefix** by default. Pass `exact: true` to match only `['todos']` itself.",
    },
    {
      id: "q-tq-dedup-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Three components mount simultaneously and call `useQuery({ queryKey: ['user', 1], queryFn: getUser })`. How many times is `getUser` called?",
      options: ["0", "1", "3", "Depends on React Strict Mode only"],
      answer: 1,
      explanation: "All three observers share one Query; the first triggers the fetch and the others join the in-flight promise.",
    },
  ],

  recap: [
    "Server state is a remote snapshot: treat it as a cache with freshness, sharing and invalidation.",
    "Query keys are arrays hashed deterministically; every queryFn input belongs in the key.",
    "`staleTime` (default 0) = how long data is fresh; `gcTime` (default 5 min, formerly cacheTime) = how long unused data stays in memory.",
    "Concurrent requests for one key are deduplicated; stale data is shown while a background refetch runs.",
    "v5: `isPending` = no data yet, `isFetching` = any request running, `isLoading` = both.",
    "After writes, invalidate by key prefix; use setQueryData or optimistic updates with rollback when latency matters.",
  ],

  flashcards: [
    { id: "fc-tq-stale", kind: "definition", front: "What does `staleTime` control?", back: "How long fetched data counts as **fresh**. Fresh data is served from cache without refetching. Default `0`." },
    { id: "fc-tq-gc", kind: "definition", front: "What does `gcTime` control?", back: "How long a query with **no observers** stays in the cache before garbage collection. Default 5 minutes. Called `cacheTime` before v5." },
    { id: "fc-tq-loading", kind: "concept", front: "v5: `isLoading` vs `isPending`?", back: "`isPending`: no data yet. `isLoading`: `isPending && isFetching`, the first load is actually in flight." },
    { id: "fc-tq-optimistic", kind: "interview", front: "Four steps of an optimistic update in useMutation?", back: "onMutate: cancelQueries, snapshot, setQueryData, return context. onError: restore. onSettled: invalidate." },
    { id: "fc-tq-key", kind: "mistake", front: "Most common useQuery bug?", back: "A variable used by `queryFn` is missing from `queryKey`, so different inputs share one cache entry." },
  ],

  references: [
    { label: "TanStack Query: Overview", url: "https://tanstack.com/query/latest/docs/framework/react/overview" },
    { label: "TanStack Query: Important defaults", url: "https://tanstack.com/query/latest/docs/framework/react/guides/important-defaults" },
    { label: "TanStack Query: Migrating to v5", url: "https://tanstack.com/query/latest/docs/framework/react/guides/migrating-to-v5" },
    { label: "TanStack Query: Optimistic updates", url: "https://tanstack.com/query/latest/docs/framework/react/guides/optimistic-updates" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson: API integration (curriculum item 38)                               */
/* -------------------------------------------------------------------------- */

const apiIntegration: Lesson = {
  slug: "api-integration",
  title: "API Integration: Clients, Race Conditions, Errors and Retries",
  level: "advanced",
  minutes: 40,
  summary: "Integrate React with HTTP APIs robustly: a typed API client, correct effect-based fetching, cancellation with AbortController, explicit loading/error states, retries with backoff and React 19 actions for mutations.",
  objectives: ["Fetch data in an effect without race conditions or leaked requests", "Build a typed API client that centralises base URLs, headers and error handling", "Model loading, error, empty and success states explicitly", "Retry transient failures with exponential backoff, and only those", "Use React 19 actions (useActionState, useOptimistic) for form-driven mutations"],
  keyConcepts: ["Race condition", "AbortController", "Typed API client", "HTTP error vs network error", "Exponential backoff", "Idempotency", "Environment configuration", "Actions"],

  what: `**API integration** is everything between a React component and a remote HTTP API: building the request, sending it, cancelling it when it is no longer needed, turning the response (or failure) into typed data, and reflecting each stage in the UI.

React itself has no data-fetching API for client components beyond \`use()\` with a cached promise. You either fetch in an **effect**, use a **data library** (TanStack Query, RTK Query, SWR), or let a **framework** (Next.js, React Router) load data on the server or in route loaders. In all cases you still need a well-designed **API client layer** underneath.`,

  why: `Most production bugs in React data code are not about React; they are about networks:

- A slow response for an old search arrives **after** a fast response for the new one and overwrites it.
- \`fetch\` does **not reject on 404 or 500**, so error UI never appears.
- A component unmounts mid-request and the late response updates state that no longer matters.
- A flaky gateway returns 503 once, and the user sees a hard error instead of an automatic retry.
- Base URLs, auth headers and JSON parsing are copy-pasted into dozens of components and drift apart.

A thin, typed client plus disciplined component patterns removes whole categories of these bugs.`,

  how: `A robust integration has three layers:

1. **Transport / client** (\`api.ts\`): one function that prefixes the base URL from configuration, sets headers (JSON, auth), serialises the body, sends with \`fetch\`, checks \`response.ok\`, parses JSON, and throws a typed \`ApiError\` (with \`status\` and server message) for non-2xx responses. Retries and timeouts live here or in the data library.
2. **Endpoint functions** (\`getUser(id)\`, \`createOrder(input)\`): typed wrappers that describe each endpoint's input and output, ideally validated at runtime (for example with Zod) because the server is outside the type system.
3. **React layer**: hooks that call endpoint functions and expose \`{ data, error, status }\`. With an effect, the hook must **cancel or ignore** stale requests in its cleanup. With TanStack Query, the hook is a \`useQuery\` wrapper and the library handles caching, retries and cancellation via the \`signal\` it passes to your function.`,

  subtopics: [
    {
      title: "Fetching in effects, correctly",
      body: `If you fetch in \`useEffect\`, the cleanup function must stop a stale request from updating state. Two techniques: an **ignore flag** (\`let ignore = false\`, set to \`true\` in cleanup, checked before \`setState\`) and an **AbortController** (abort in cleanup, which also frees the network connection). Strict Mode's mount → unmount → mount in development will exercise this cleanup, which is the point.

> [!WARNING]
> React's docs recommend effects only as a last resort for fetching: they cause request waterfalls (child fetches start only after parents render), do not cache, and do not run on the server. Prefer a framework loader or a query library in production apps.`,
    },
    {
      title: "HTTP errors vs network errors",
      body: `\`fetch\` only rejects for **network-level** failures (DNS, CORS, offline, abort). A \`404\` or \`500\` **resolves** normally with \`response.ok === false\`. Your client must check \`ok\` and throw. Distinguish error classes because they demand different UI and retry behaviour:

| Failure | Example | Retry? | UI |
|---|---|---|---|
| Network / timeout | offline, DNS | Yes, with backoff | "Check your connection" |
| 5xx / 429 | 503, rate limited | Yes, respect \`Retry-After\` | "Temporarily unavailable" |
| 4xx | 400, 404, 422 | No | Validation or not-found message |
| 401 / 403 | expired session | No (refresh token instead) | Redirect to login / forbidden |`,
    },
    {
      title: "A typed API client and environment configuration",
      body: `Centralise the base URL and headers in one place. In Vite apps, configuration comes from \`import.meta.env.VITE_API_URL\`; in Next.js client code from \`process.env.NEXT_PUBLIC_API_URL\`. Both are **inlined at build time** into the JavaScript bundle, so they are public: never put secrets there. Different values per environment (dev, staging, prod) come from different \`.env\` files or CI variables at build time, or from a runtime \`/config.json\` if one build must serve several environments.

TypeScript generics (\`request<T>()\`) describe the *expected* shape, but they do not check it. Validate untrusted responses at the boundary with a schema library when correctness matters.`,
    },
    {
      title: "Retries with exponential backoff",
      body: `Transient failures (network blips, 502/503/504, 429) are often fixed by retrying after a delay. **Exponential backoff** doubles the delay each attempt (\`base * 2 ** attempt\`) so a struggling server is not hammered; **jitter** (randomising the delay) prevents thousands of clients retrying in lockstep. Only retry **idempotent** requests (GET, PUT, DELETE) automatically; a retried POST can create duplicate orders unless the API supports an **idempotency key** header. TanStack Query retries queries 3 times by default but does **not** retry mutations unless you configure it.`,
    },
    {
      title: "React 19: actions, useActionState and useOptimistic",
      body: `React 19 adds first-class support for **mutations triggered by forms**. An *action* is an async function passed to \`<form action={fn}>\` or run inside \`startTransition\`. React tracks its pending state, and:

- \`useActionState(action, initialState)\` returns \`[state, formAction, isPending]\`; the action receives the previous state and the \`FormData\` and returns the next state (for example a validation error).
- \`useOptimistic(state, updateFn)\` shows a temporary value while an action is pending; React discards it automatically when the action settles.
- \`useFormStatus()\` lets a nested submit button read the parent form's pending state.

These replace hand-rolled \`isSubmitting\` state for simple forms; a query library is still useful for caching the data that the mutation changes.`,
      code: {
        language: "tsx",
        code: `function RenameForm({ project }: { project: Project }) {
  const [optimisticName, setOptimisticName] = useOptimistic(project.name);
  const [error, submitAction, isPending] = useActionState(
    async (_prev: string | null, formData: FormData) => {
      const name = String(formData.get("name"));
      setOptimisticName(name);
      try {
        await api.renameProject(project.id, name);
        return null;
      } catch (e) {
        return (e as Error).message; // becomes the new "error" state
      }
    },
    null
  );
  return (
    <form action={submitAction}>
      <h2>{optimisticName}</h2>
      <input name="name" defaultValue={project.name} />
      <button disabled={isPending}>Save</button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}`,
      },
    },
  ],

  syntax: {
    body: "A minimal typed client. Everything else (endpoints, hooks) is built on `request<T>()`.",
    code: {
      language: "typescript",
      filename: "api/client.ts",
      code: `const BASE_URL = import.meta.env.VITE_API_URL ?? "/api"; // public, inlined at build time

export class ApiError extends Error {
  constructor(public status: number, message: string, public body?: unknown) {
    super(message);
    this.name = "ApiError";
  }
}

export async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(BASE_URL + path, {
    ...init,
    credentials: "include", // send the session cookie
    headers: { "Content-Type": "application/json", Accept: "application/json", ...init.headers },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => undefined);
    throw new ApiError(response.status, body?.message ?? response.statusText, body);
  }
  return response.status === 204 ? (undefined as T) : ((await response.json()) as T);
}

export const api = {
  getUser: (id: string, init?: RequestInit) => request<User>("/users/" + id, init),
  createOrder: (input: NewOrder) => request<Order>("/orders", { method: "POST", body: JSON.stringify(input) }),
};`,
    },
  },

  examples: [
    {
      id: "race-condition",
      title: "The search race condition and the ignore-flag fix",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Simulated network: the older query is slower than the newer one.
const fakeSearch = (query, delay) =>
  new Promise((resolve) => setTimeout(() => resolve("results for '" + query + "'"), delay));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Naive: whichever response arrives last wins.
let shown = "";
function searchNaive(query, delay) {
  fakeSearch(query, delay).then((result) => { shown = result; });
}
searchNaive("re", 50);    // user typed "re" ...
searchNaive("react", 10); // ... then "react"
await wait(80);
console.log("naive:", shown);

// Effect-style cleanup: each new request marks the previous one as ignored.
let cleanupPrevious = () => {};
function searchSafe(query, delay) {
  cleanupPrevious(); // like React running the previous effect's cleanup
  let ignore = false;
  cleanupPrevious = () => { ignore = true; };
  fakeSearch(query, delay).then((result) => { if (!ignore) shown = result; });
}
searchSafe("re", 50);
searchSafe("react", 10);
await wait(80);
console.log("safe:", shown);`,
      expectedOutput: `naive: results for 're'
safe: results for 'react'`,
      explanation: "The input says 'react' but the naive version shows results for 're', because the slower, older response arrived last. In React, an effect that depends on `query` runs its cleanup before the next effect; setting `ignore = true` there makes the stale response harmless. This is exactly the pattern React's docs show for fetching in effects.",
    },
    {
      id: "abort-controller",
      title: "Cancelling superseded requests with AbortController",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// A fake fetch that honours an AbortSignal, as the real fetch does.
function fakeFetch(url, { signal } = {}) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve({ ok: true, status: 200, json: async () => ({ url }) }), 30);
    signal?.addEventListener("abort", () => {
      clearTimeout(timer); // the real fetch closes the connection
      const error = new Error("The operation was aborted.");
      error.name = "AbortError";
      reject(error);
    });
  });
}

async function load(label, url, signal) {
  try {
    const res = await fakeFetch(url, { signal });
    console.log(label, "->", await res.json());
  } catch (error) {
    if (error.name === "AbortError") console.log(label, "-> aborted (ignored, not an error state)");
    else console.log(label, "-> failed:", error.message);
  }
}

let controller = new AbortController();
const first = load("request 1", "/api/search?q=re", controller.signal);

// The query changes: abort the old request before starting the new one.
controller.abort();
controller = new AbortController();
const second = load("request 2", "/api/search?q=react", controller.signal);

await Promise.all([first, second]);`,
      expectedOutput: `request 1 -> aborted (ignored, not an error state)
request 2 -> { url: '/api/search?q=react' }`,
      explanation: "Aborting does more than an ignore flag: the browser cancels the network request, saving bandwidth and server work. The aborted promise rejects with an `AbortError`, which your code must treat as *expected* rather than showing an error message. TanStack Query does this for you when you pass its `signal` to `fetch`.",
    },
    {
      id: "typed-client",
      title: "A typed client that turns HTTP failures into typed errors",
      level: "advanced",
      language: "typescript",
      runnable: true,
      code: `type Transport = (url: string) => Promise<{ status: number; body: unknown }>;

class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = "ApiError";
  }
}

function createClient(baseUrl: string, transport: Transport) {
  async function request<T>(path: string): Promise<T> {
    const url = baseUrl.replace(/\\/+$/, "") + "/" + path.replace(/^\\/+/, "");
    const { status, body } = await transport(url);
    if (status < 200 || status >= 300) {
      const message = (body as { message?: string })?.message ?? "HTTP " + status;
      throw new ApiError(status, message);
    }
    return body as T;
  }
  return { request };
}

// In-memory server instead of the network
const routes: Record<string, { status: number; body: unknown }> = {
  "https://api.example.com/users/1": { status: 200, body: { id: 1, name: "Ada" } },
  "https://api.example.com/users/2": { status: 404, body: { message: "User not found" } },
};
const transport: Transport = async (url) => routes[url] ?? { status: 503, body: null };

interface User { id: number; name: string }
const client = createClient("https://api.example.com/", transport);

for (const path of ["/users/1", "/users/2", "/users/3"]) {
  try {
    const user = await client.request<User>(path);
    console.log("ok", user.name);
  } catch (error) {
    if (error instanceof ApiError) console.log(error.name, error.status, error.message);
  }
}`,
      expectedOutput: `ok Ada
ApiError 404 User not found
ApiError 503 HTTP 503`,
      explanation: "The client normalises the URL join (no double slashes), treats every non-2xx status as an error, and surfaces the server's message when there is one. Components can now branch on `error.status` (404 → not-found page, 503 → retry banner) instead of parsing strings. The `<T>` type parameter documents the expected shape but is not a runtime check.",
    },
    {
      id: "retry-backoff",
      title: "Real-world: retrying only transient failures with backoff",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const isTransient = (error) => error.status === undefined || error.status >= 500 || error.status === 429;

async function withRetry(fn, { retries = 3, baseDelay = 10 } = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn(attempt);
    } catch (error) {
      if (attempt >= retries || !isTransient(error)) throw error;
      const delay = baseDelay * 2 ** attempt; // 10, 20, 40 ...
      console.log("  attempt " + (attempt + 1) + " failed (" + error.message + "), retrying in " + delay + "ms");
      await sleep(delay);
    }
  }
}

const httpError = (status, message) => Object.assign(new Error(message), { status });

console.log("flaky gateway:");
let calls = 0;
const result = await withRetry(async () => {
  calls++;
  if (calls < 3) throw httpError(503, "503 Service Unavailable");
  return { orders: 12 };
});
console.log("  result:", result);

console.log("validation error:");
try {
  await withRetry(async () => { throw httpError(422, "422 email is invalid"); });
} catch (error) {
  console.log("  not retried:", error.message);
}`,
      expectedOutput: `flaky gateway:
  attempt 1 failed (503 Service Unavailable), retrying in 10ms
  attempt 2 failed (503 Service Unavailable), retrying in 20ms
  result: { orders: 12 }
validation error:
  not retried: 422 email is invalid`,
      explanation: "A 503 is likely to succeed later, so it is retried with doubling delays. A 422 will fail identically every time, so retrying only wastes time and delays the error message. Production versions add jitter (`delay * (0.5 + Math.random())`), cap the delay, honour `Retry-After`, and only auto-retry idempotent requests.",
    },
  ],

  internals: `### What \`fetch\` actually does

\`fetch()\` returns a promise that resolves as soon as the **response headers** arrive; the body is a stream read later by \`.json()\` or \`.text()\`. That is why parsing is a second \`await\`, and why aborting can interrupt either phase. It rejects with \`TypeError\` for network failures and CORS blocks, and with an \`AbortError\` \`DOMException\` when its signal aborts. Cookies are sent for same-origin requests by default; cross-origin requests need \`credentials: 'include'\` *and* a server that allows credentials in its CORS headers.

### Why the effect cleanup pattern works

Each render that changes the dependencies causes React to run the previous effect's **cleanup**, then the new effect. The cleanup closes over its own \`ignore\` variable (or controller), so it disables exactly the request that effect started. Because closures capture per-render values, there is no shared mutable "latest request id" to get wrong.

### Where React 19 actions fit

When you pass an async function to \`<form action>\` or \`startTransition\`, React runs it inside a **transition**. The transition stays pending until the promise settles, which is what \`isPending\` from \`useActionState\`/\`useTransition\` reports, and any \`useOptimistic\` values are reverted when it ends. Updates inside the action are batched and rendered as non-urgent work, so typing elsewhere stays responsive.

> [!NOTE]
> Before React 19, async functions in transitions were not tracked; \`isPending\` only covered the synchronous part. Libraries like TanStack Query filled this gap with \`useMutation().isPending\`.`,

  mistakes: [
    {
      title: "Assuming fetch rejects on HTTP errors",
      explanation: "`fetch` resolves for 404 and 500 responses. Without an `ok` check, your code tries to use an error payload as data.",
      wrong: { language: "typescript", code: `const user = await fetch("/api/users/1").then((r) => r.json()); // 404 body used as a User` },
      right: { language: "typescript", code: `const res = await fetch("/api/users/1");\nif (!res.ok) throw new ApiError(res.status, res.statusText);\nconst user: User = await res.json();` },
    },
    {
      title: "Making the effect callback async",
      explanation: "An effect must return nothing or a cleanup function. An `async` callback returns a promise, so React cannot run your cleanup and you lose race-condition protection. Define an inner async function or use `.then`.",
      wrong: { language: "tsx", code: `useEffect(async () => {\n  setData(await api.search(query));\n}, [query]);` },
      right: { language: "tsx", code: `useEffect(() => {\n  let ignore = false;\n  api.search(query).then((d) => { if (!ignore) setData(d); });\n  return () => { ignore = true; };\n}, [query]);` },
    },
    {
      title: "Showing an error for aborted requests",
      explanation: "When a request is aborted because the user typed again or navigated away, the rejection is expected. Check `error.name === 'AbortError'` and ignore it, or the UI flashes an error on every keystroke.",
    },
    {
      title: "Putting secrets in client environment variables",
      explanation: "`VITE_*` and `NEXT_PUBLIC_*` variables are inlined into the shipped JavaScript; anyone can read them in DevTools. API secrets belong on a server (a backend-for-frontend or route handler) that calls the third-party API on the client's behalf.",
    },
    {
      title: "Automatically retrying non-idempotent writes",
      explanation: "If a POST timed out, the server may have processed it. Retrying blindly can charge a card twice. Retry writes only with an idempotency key the server deduplicates on, or let the user retry explicitly.",
    },
  ],

  bestPractices: [
    "Route every request through one client module that owns base URL, headers, credentials, JSON parsing and error normalisation.",
    "Throw typed errors (`ApiError` with `status`) so UI code can branch on the kind of failure.",
    "Always cancel or ignore stale requests; pass `AbortSignal` through your endpoint functions.",
    "Model UI states explicitly (`idle | loading | error | success`, plus empty) instead of several independent booleans that can contradict each other.",
    "Retry only transient failures (network, 5xx, 429) with capped exponential backoff and jitter; never auto-retry non-idempotent writes without idempotency keys.",
    "Validate response shapes at runtime for critical data; TypeScript types are erased at runtime.",
    "In production apps, prefer a framework loader or a query library over raw effects for reads.",
  ],

  interview: [
    {
      question: "How do you prevent race conditions when fetching data in useEffect?",
      answer: "Each effect run gets its own cancellation mechanism, used in the cleanup: either a local `ignore` flag checked before setting state, or an `AbortController` whose `abort()` is called in cleanup (which also cancels the network request). React runs the previous cleanup before the next effect, so only the latest request can update state. Libraries like TanStack Query do this automatically.",
      level: "intermediate",
    },
    {
      question: "Does fetch reject when the server returns a 500?",
      answer: "No. `fetch` resolves with a `Response` whose `ok` is false for any non-2xx status. It only rejects for network failures, CORS errors and aborts. You must check `response.ok` (or `status`) and throw yourself.",
      level: "beginner",
    },
    {
      question: "Explain exponential backoff and when you would not retry.",
      answer: "After each failed attempt, wait `base * 2^attempt` (plus random jitter, capped) before retrying, so load on a struggling service decreases and clients do not synchronise. Do not retry client errors (4xx except 408/429) because they will fail again, auth failures (refresh or re-login instead), or non-idempotent requests without an idempotency key.",
      level: "intermediate",
    },
    {
      question: "What do useActionState and useOptimistic add in React 19?",
      answer: "`useActionState` wraps an async action and returns the latest returned state, a form-compatible action, and an `isPending` flag, removing manual submitting/error state. `useOptimistic` lets you render an assumed result while the action is pending; React automatically reverts to the real state when the action's transition ends.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "typed-api-client",
      title: "Build an API client with base URL, query params and typed errors",
      difficulty: "medium",
      language: "typescript",
      prompt: `Implement \`createApiClient(baseUrl, transport)\`. \`transport(url)\` returns a promise of \`{ status, body }\` (it stands in for \`fetch\`). The client exposes \`get(path, query?)\`:

- Join \`baseUrl\` and \`path\` with exactly one \`/\` between them, whether or not either side has a slash.
- If \`query\` (a plain object) is given and non-empty, append \`?\` plus its URL-encoded parameters (use \`URLSearchParams\`).
- Resolve with \`body\` for statuses 200–299.
- Otherwise throw an \`ApiError\` (a class you define, \`name === 'ApiError'\`) with a \`status\` property and \`message\` equal to \`body.message\` if present, else \`'HTTP <status>'\`.`,
      requirements: ["Exactly one slash between base URL and path", "Query params encoded with URLSearchParams", "2xx resolves with the body", "Non-2xx throws ApiError with status and message"],
      input: "createApiClient('https://api.test/', echo).get('/users', { q: 'ada lovelace' })",
      expectedOutput: "URL requested: https://api.test/users?q=ada+lovelace",
      starter: `class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

type Transport = (url: string) => Promise<{ status: number; body: any }>;

function createApiClient(baseUrl: string, transport: Transport) {
  return {
    async get(path: string, query?: Record<string, string>) {
      const { body } = await transport(baseUrl + path);
      return body;
    },
  };
}
`,
      hints: ["Trim trailing slashes from the base and leading slashes from the path, then join with '/'.", "`new URLSearchParams(query).toString()` encodes spaces as '+'. Only append '?' if the string is non-empty.", "Set `this.name = 'ApiError'` in the constructor, and throw when `status < 200 || status >= 300`."],
      tests: [
        { description: "joins URLs with one slash", call: "(async () => { const c = createApiClient('https://api.test/', async (url) => ({ status: 200, body: url })); return [await c.get('/users/1'), await c.get('users/2')]; })()", expected: ["https://api.test/users/1", "https://api.test/users/2"] },
        { description: "encodes query parameters", call: "(async () => { const c = createApiClient('https://api.test', async (url) => ({ status: 200, body: url })); return c.get('/search', { q: 'ada lovelace', page: '2' }); })()", expected: "https://api.test/search?q=ada+lovelace&page=2" },
        { description: "404 throws ApiError with server message", call: "(async () => { const c = createApiClient('https://api.test', async () => ({ status: 404, body: { message: 'Not found' } })); try { await c.get('/x'); return 'no error'; } catch (e) { return [e.name, e.status, e.message, e instanceof ApiError]; } })()", expected: ["ApiError", 404, "Not found", true] },
        { description: "500 without body uses a fallback message", call: "(async () => { const c = createApiClient('https://api.test', async () => ({ status: 500, body: null })); try { await c.get('/x'); return 'no error'; } catch (e) { return [e.status, e.message]; } })()", expected: [500, "HTTP 500"], hidden: true },
        { description: "empty query adds no question mark", call: "(async () => { const c = createApiClient('https://api.test', async (url) => ({ status: 200, body: url })); return c.get('/a', {}); })()", expected: "https://api.test/a", hidden: true },
      ],
      solution: `class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

type Transport = (url: string) => Promise<{ status: number; body: any }>;

function createApiClient(baseUrl: string, transport: Transport) {
  const base = baseUrl.replace(/\\/+$/, "");
  return {
    async get(path: string, query?: Record<string, string>) {
      let url = base + "/" + path.replace(/^\\/+/, "");
      const qs = query ? new URLSearchParams(query).toString() : "";
      if (qs) url += "?" + qs;

      const { status, body } = await transport(url);
      if (status < 200 || status >= 300) {
        throw new ApiError(status, body?.message ?? "HTTP " + status);
      }
      return body;
    },
  };
}`,
      explanation: "Normalising both sides of the join makes the client robust to how base URLs are written in different `.env` files. `URLSearchParams` handles encoding (spaces become `+`, `&` is escaped). Converting non-2xx responses into a typed error is the step `fetch` leaves to you; once it is centralised, no component can forget it.",
    },
    {
      kind: "code",
      id: "retry-with-backoff",
      title: "Retry with exponential backoff and a retry predicate",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`retryWithBackoff(fn, options)\` that calls the async function \`fn()\` and retries failures.

Options: \`retries\` (number of retries after the first attempt), \`baseDelay\` (ms), \`sleep\` (an async function \`(ms) => Promise\`, injected so tests do not wait), and optional \`shouldRetry(error)\` (defaults to always \`true\`).

- Before retry number *n* (0-based), await \`sleep(baseDelay * 2 ** n)\`.
- Resolve with the first successful result.
- If attempts are exhausted or \`shouldRetry\` returns false, reject with the **last** error.`,
      requirements: ["At most `retries + 1` calls to fn", "Delays double: baseDelay, 2×, 4× …", "shouldRetry(error) === false stops immediately", "Rejects with the last error"],
      starter: `async function retryWithBackoff(fn, { retries, baseDelay, sleep, shouldRetry = () => true }) {
  return fn();
}
`,
      hints: ["Loop `for (let attempt = 0; ; attempt++)` and `return await fn()` inside a try block.", "In the catch: if `attempt >= retries || !shouldRetry(error)`, rethrow.", "Otherwise `await sleep(baseDelay * 2 ** attempt)` and loop again."],
      tests: [
        { description: "succeeds on the third attempt with doubling delays", call: "(async () => { let n = 0; const delays = []; const r = await retryWithBackoff(async () => { n++; if (n < 3) throw new Error('fail ' + n); return 'ok'; }, { retries: 3, baseDelay: 100, sleep: async (ms) => { delays.push(ms); } }); return [r, n, delays]; })()", expected: ["ok", 3, [100, 200]] },
        { description: "gives up after retries and rejects with the last error", call: "(async () => { let n = 0; const delays = []; try { await retryWithBackoff(async () => { n++; throw new Error('fail ' + n); }, { retries: 2, baseDelay: 50, sleep: async (ms) => { delays.push(ms); } }); return 'no error'; } catch (e) { return [e.message, n, delays]; } })()", expected: ["fail 3", 3, [50, 100]] },
        { description: "shouldRetry false stops immediately", call: "(async () => { let n = 0; const delays = []; try { await retryWithBackoff(async () => { n++; throw Object.assign(new Error('422'), { status: 422 }); }, { retries: 5, baseDelay: 10, sleep: async (ms) => { delays.push(ms); }, shouldRetry: (e) => e.status >= 500 }); return 'no error'; } catch (e) { return [e.message, n, delays]; } })()", expected: ["422", 1, []] },
        { description: "first-try success never sleeps", call: "(async () => { const delays = []; const r = await retryWithBackoff(async () => 42, { retries: 3, baseDelay: 10, sleep: async (ms) => { delays.push(ms); } }); return [r, delays]; })()", expected: [42, []], hidden: true },
      ],
      solution: `async function retryWithBackoff(fn, { retries, baseDelay, sleep, shouldRetry = () => true }) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (error) {
      if (attempt >= retries || !shouldRetry(error)) throw error;
      await sleep(baseDelay * 2 ** attempt);
    }
  }
}`,
      explanation: "`return await` is essential: without `await`, a rejected promise would escape the try block and never be retried. The delay grows as `baseDelay * 2^attempt`, and the predicate lets callers exclude errors that will never succeed (4xx). Injecting `sleep` keeps the function testable; in production you would also add jitter and a maximum delay.",
    },
  ],

  quiz: [
    {
      id: "q-api-fetch-404",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "The server returns 404 with a JSON body `{ \"message\": \"Not found\" }`. What does this log?",
      code: { language: "javascript", code: `fetch("/api/users/999")\n  .then((r) => r.json())\n  .then((data) => console.log("data", data))\n  .catch(() => console.log("error"));` },
      options: ["error", "data { message: 'Not found' }", "Nothing; the promise never settles", "data undefined"],
      answer: 1,
      explanation: "`fetch` resolves for HTTP error statuses. `.json()` parses the error body, and the success handler logs it as if it were data. Check `r.ok` before parsing.",
    },
    {
      id: "q-api-async-effect",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "What is wrong with this effect?",
      code: { language: "tsx", code: `useEffect(async () => {\n  const res = await api.search(query);\n  setResults(res);\n}, [query]);` },
      options: ["Nothing; React awaits async effects", "It returns a promise instead of a cleanup function, so stale responses cannot be ignored", "`query` must not be a dependency", "setResults cannot be called inside effects"],
      answer: 1,
      explanation: "An async function always returns a promise. React expects a cleanup function (or nothing) and warns. There is no place to cancel or ignore an outdated search, so a slow earlier response can overwrite a newer one.",
    },
    {
      id: "q-api-retry",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which failures should an API client retry automatically with backoff? (Select all that apply)",
      options: ["503 Service Unavailable on a GET", "Network error (offline blip) on a GET", "422 Unprocessable Entity on a POST", "429 Too Many Requests honouring Retry-After", "401 Unauthorized"],
      answers: [0, 1, 3],
      explanation: "Transient server and network failures and rate limits are worth retrying. A 422 will fail identically every time, and a 401 needs a token refresh or re-login, not a retry.",
    },
    {
      id: "q-api-env",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "It is safe to store a payment provider's secret key in `VITE_STRIPE_SECRET` because environment variables are private.",
      answer: false,
      explanation: "Client-exposed variables (`VITE_*`, `NEXT_PUBLIC_*`) are inlined into the JavaScript bundle at build time and are visible to every user. Secrets must stay on a server.",
    },
    {
      id: "q-api-abort-name",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "When a fetch is cancelled via its AbortSignal, the rejected error's `name` is ____.",
      accepted: ["AbortError"],
      explanation: "Aborted fetches reject with a `DOMException` named `AbortError`; code should treat it as expected and not render an error state.",
    },
  ],

  recap: [
    "Centralise base URL, headers, credentials, parsing and error normalisation in one typed client.",
    "`fetch` resolves on 4xx/5xx: check `response.ok` and throw a typed `ApiError`.",
    "In effects, cancel or ignore stale requests in the cleanup (ignore flag or AbortController).",
    "Retry only transient failures, with exponential backoff and jitter; never blindly retry non-idempotent writes.",
    "Client env vars are public and baked in at build time.",
    "React 19 actions (`useActionState`, `useOptimistic`, `useFormStatus`) handle pending, error and optimistic state for form mutations.",
  ],

  flashcards: [
    { id: "fc-api-fetch", kind: "mistake", front: "Does `fetch` reject on HTTP 500?", back: "No. It resolves with `ok: false`. It rejects only on network failure, CORS errors and aborts." },
    { id: "fc-api-race", kind: "concept", front: "How does an effect cleanup prevent fetch race conditions?", back: "React runs the previous effect's cleanup before the next effect; the cleanup sets that request's `ignore` flag or aborts its controller, so only the latest response updates state." },
    { id: "fc-api-backoff", kind: "definition", front: "Exponential backoff", back: "Waiting `base * 2^attempt` (with jitter and a cap) between retries to reduce load and avoid synchronised retries." },
    { id: "fc-api-action", kind: "syntax", front: "Signature of `useActionState`?", back: "`const [state, formAction, isPending] = useActionState(async (prevState, formData) => nextState, initialState)`" },
  ],

  references: [
    { label: "react.dev: Fetching data with effects", url: "https://react.dev/reference/react/useEffect#fetching-data-with-effects" },
    { label: "react.dev: useActionState", url: "https://react.dev/reference/react/useActionState" },
    { label: "react.dev: useOptimistic", url: "https://react.dev/reference/react/useOptimistic" },
    { label: "MDN: Using the Fetch API", url: "https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch" },
    { label: "MDN: AbortController", url: "https://developer.mozilla.org/en-US/docs/Web/API/AbortController" },
    { label: "Vite: Env variables and modes", url: "https://vite.dev/guide/env-and-mode" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson: Authentication and protected routes (curriculum items 39, 40)      */
/* -------------------------------------------------------------------------- */

const authenticationAndProtectedRoutes: Lesson = {
  slug: "authentication-and-protected-routes",
  title: "Authentication and Protected Routes in React",
  level: "advanced",
  minutes: 45,
  summary: "Implement login state in a React SPA safely: sessions vs JWTs, where tokens live, an auth context, token refresh, and protected and role-based routes with React Router, remembering that only the server can actually enforce access.",
  objectives: ["Compare cookie sessions and JWT access/refresh tokens and their storage trade-offs", "Explain why httpOnly cookies limit the damage of XSS and what CSRF protections they need", "Build an auth provider that exposes the current user and login/logout actions", "Implement a single-flight token refresh on 401 responses", "Protect routes and actions by authentication and role, while enforcing on the server"],
  keyConcepts: ["Authentication vs authorization", "Session cookie", "JWT", "Access and refresh tokens", "httpOnly / Secure / SameSite", "XSS and CSRF", "Auth context", "Protected route", "Role-based access control"],

  what: `**Authentication** answers *who are you?* (login); **authorization** answers *what may you do?* (permissions). In a React single-page app, the browser holds some proof of identity (a **session cookie** or a **token**), sends it with API requests, and the UI adapts to the current user.

A **protected route** is a route the UI only renders for signed-in users (or users with a certain role), redirecting everyone else to login or a "forbidden" page. In React Router this is either a wrapper component that renders \`<Navigate>\` or \`<Outlet />\`, or a **loader** that throws a \`redirect\` before the route renders.

> [!WARNING]
> Client-side route protection is a **user-experience** feature, not security. Anyone can edit the JavaScript in their browser. Every API endpoint must check authentication and authorization on the server.`,

  why: `Authentication touches every screen and every request, and mistakes are expensive:

- Tokens stored in \`localStorage\` can be stolen by **any** injected script (XSS), giving attackers long-lived access.
- Without a refresh strategy, users are logged out mid-task when a short-lived access token expires, or, worse, tokens are made long-lived to avoid that.
- Ten parallel requests that all hit a 401 can trigger ten refresh calls, and refresh-token rotation then invalidates nine of them.
- Protected pages that render before the auth check completes **flash private UI** or redirect logged-in users to the login page on every reload.

Getting the model right once (where credentials live, how they refresh, how routes react) makes the rest of the app straightforward.`,

  how: `A typical SPA flow:

1. **Login.** The user submits credentials to \`POST /auth/login\`. The server verifies them and either creates a **server-side session** and sets a \`Set-Cookie: sid=…; HttpOnly; Secure; SameSite=Lax\` header, or issues a short-lived **access token** (often a JWT, minutes) and a long-lived **refresh token** (days, ideally in an httpOnly cookie).
2. **Bootstrap.** On app start, the client asks \`GET /auth/me\`. Until it answers, auth status is \`'loading'\`, and protected routes render a splash instead of redirecting.
3. **Requests.** Cookies are attached automatically by the browser (\`credentials: 'include'\` for cross-origin); an in-memory access token is attached as \`Authorization: Bearer …\` by the API client.
4. **Expiry.** When the API returns **401**, the client calls \`POST /auth/refresh\` once, stores the new access token in memory, and replays the failed requests. If refresh fails, it clears the user and redirects to login.
5. **Routing.** Route guards read the auth state: anonymous users are redirected to \`/login?next=<path>\`; signed-in users without the required role see a 403 page; login pages redirect already-signed-in users away.
6. **Logout.** The server destroys the session or revokes the refresh token; the client clears in-memory state and caches (for example \`queryClient.clear()\`).`,

  subtopics: [
    {
      title: "Session cookies vs JWTs",
      body: `| | Server session + cookie | JWT access token |
|---|---|---|
| What the client holds | Opaque random id | Signed, readable JSON claims |
| Where state lives | Server (DB/Redis) | In the token itself |
| Revocation | Delete the session: immediate | Hard until expiry; needs short lifetimes or a denylist |
| Scaling | Shared session store needed | Stateless verification with a key |
| Best fit | Same-site web apps, BFF | Service-to-service, mobile, third-party APIs |

A JWT is **signed, not encrypted**: anyone can base64-decode its payload. Never put secrets in it, and never trust a decoded payload on the client for security decisions; the client may only use it for display hints such as the expiry time.`,
    },
    {
      title: "Where to store credentials: XSS and CSRF",
      body: `- **localStorage/sessionStorage**: readable by any JavaScript on the page. One XSS bug (a vulnerable dependency, unsanitised HTML) exfiltrates the token.
- **In-memory variable**: not persisted, harder to steal, lost on reload (recover with a refresh call).
- **httpOnly cookie**: JavaScript cannot read it at all; the browser attaches it automatically. XSS can still *make requests* while the user is on the page, but cannot steal the credential for later use.

Cookies bring **CSRF** risk (another site making the browser send your cookie). Mitigate with \`SameSite=Lax\` or \`Strict\`, CSRF tokens for state-changing requests, and checking \`Origin\`. The common recommendation for SPAs is: session or refresh token in an \`HttpOnly; Secure; SameSite\` cookie, short-lived access token in memory, or a **backend-for-frontend** (BFF) that keeps tokens entirely server-side.`,
    },
    {
      title: "An auth context provider",
      body: `Auth state is needed everywhere, changes rarely, and is a perfect fit for **Context** (see the Context lesson in the Composition module). The provider owns \`status\` (\`'loading' | 'authenticated' | 'anonymous'\`), \`user\`, and \`login\`/\`logout\` functions. Expose it through a custom hook that throws when used outside the provider. If you use TanStack Query, the current user can simply be a \`useQuery({ queryKey: ['me'] })\` and login/logout are mutations that set or clear that key.`,
      code: {
        language: "tsx",
        filename: "auth.tsx",
        code: `type AuthState =
  | { status: "loading" }
  | { status: "anonymous" }
  | { status: "authenticated"; user: User };

const AuthContext = createContext<(AuthState & { login(c: Credentials): Promise<void>; logout(): Promise<void> }) | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: "loading" });

  useEffect(() => {
    api.me().then(
      (user) => setState({ status: "authenticated", user }),
      () => setState({ status: "anonymous" })
    );
  }, []);

  const value = useMemo(() => ({
    ...state,
    login: async (c: Credentials) => setState({ status: "authenticated", user: await api.login(c) }),
    logout: async () => { await api.logout(); setState({ status: "anonymous" }); },
  }), [state]);

  return <AuthContext value={value}>{children}</AuthContext>; // React 19: context as provider
}

export function useAuth() {
  const ctx = use(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}`,
      },
    },
    {
      title: "Protected routes with React Router",
      body: `**Component guard (declarative mode).** A layout route renders \`<Outlet />\` when allowed and \`<Navigate to="/login" replace state={{ from: location }} />\` otherwise. \`replace\` keeps the protected URL out of history so the back button does not bounce. While \`status === 'loading'\`, render a splash instead of redirecting, or every reload of a protected page would kick the user to login.

**Loader guard (data mode, React Router v7).** A route's \`loader\` runs **before** rendering and before child loaders' data is shown; throwing \`redirect('/login?next=…')\` from it prevents the page (and its data requests) from rendering at all. This avoids the flash of protected UI and the fetch waterfall of component guards.`,
      code: {
        language: "tsx",
        code: `// Component guard
function RequireAuth({ roles }: { roles?: Role[] }) {
  const auth = useAuth();
  const location = useLocation();
  if (auth.status === "loading") return <FullPageSpinner />;
  if (auth.status === "anonymous") return <Navigate to="/login" replace state={{ from: location }} />;
  if (roles && !roles.includes(auth.user.role)) return <Forbidden />;
  return <Outlet />;
}

// Route config
<Route element={<RequireAuth />}>
  <Route path="/dashboard" element={<Dashboard />} />
  <Route element={<RequireAuth roles={["admin"]} />}>
    <Route path="/admin" element={<AdminPanel />} />
  </Route>
</Route>

// Loader guard (createBrowserRouter / framework mode)
export async function loader({ request }: LoaderFunctionArgs) {
  const user = await getCurrentUser(request);
  if (!user) {
    const next = new URL(request.url).pathname;
    throw redirect("/login?next=" + encodeURIComponent(next));
  }
  return { user };
}`,
      },
    },
    {
      title: "Role- and permission-based UI",
      body: `Check **permissions**, not role names, in components: \`can(user, 'invoice:delete')\` is easier to evolve than \`user.role === 'admin' || user.role === 'owner'\`. Keep the role → permission map in one module (ideally shared with or fetched from the server). Hide or disable controls the user cannot use, but still handle the server's **403** gracefully, because the UI's view of permissions can be stale. After a login redirect, validate the \`next\` parameter: only accept same-site relative paths starting with a single \`/\`, or attackers can craft open redirects (\`/login?next=https://evil.example\`).`,
    },
  ],

  syntax: {
    body: "The pieces you wire together: provider at the root, guard layout routes, and an API client that attaches credentials.",
    code: {
      language: "tsx",
      filename: "main.tsx",
      code: `const router = createBrowserRouter([
  { path: "/login", element: <GuestOnly><LoginPage /></GuestOnly> },
  {
    element: <RequireAuth />,           // everything below requires a session
    children: [
      { path: "/", element: <Home /> },
      { path: "/settings", element: <Settings /> },
      { element: <RequireAuth roles={["admin"]} />, children: [{ path: "/admin", element: <Admin /> }] },
    ],
  },
]);

createRoot(document.getElementById("root")!).render(
  <AuthProvider>
    <RouterProvider router={router} />
  </AuthProvider>
);

// After login, return to where the user was going
function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: Location } | null)?.from?.pathname ?? "/";
  return <LoginForm onSubmit={async (c) => { await login(c); navigate(from, { replace: true }); }} />;
}`,
    },
  },

  examples: [
    {
      id: "jwt-decode",
      title: "A JWT payload is readable by anyone",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Build a demo token: base64url(header).base64url(payload).signature
const b64url = (obj) => btoa(JSON.stringify(obj)).replace(/=+$/, "").replace(/\\+/g, "-").replace(/\\//g, "_");
const token = [
  b64url({ alg: "HS256", typ: "JWT" }),
  b64url({ sub: "42", role: "editor", exp: 1700000900 }),
  "signature-only-the-server-can-verify",
].join(".");

function decodePayload(jwt) {
  const part = jwt.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
  return JSON.parse(atob(part));
}

const payload = decodePayload(token);
console.log(payload);

const nowSeconds = 1700000000; // fixed "now" for a deterministic example
console.log("expires in", payload.exp - nowSeconds, "seconds");

// Tampering is trivial, which is why only signature verification on the server counts.
const forged = [token.split(".")[0], b64url({ ...payload, role: "admin" }), token.split(".")[2]].join(".");
console.log("forged role:", decodePayload(forged).role);`,
      expectedOutput: `{ sub: '42', role: 'editor', exp: 1700000900 }
expires in 900 seconds
forged role: admin`,
      explanation: "The payload is base64url-encoded JSON, not encrypted. The client may read `exp` to schedule a refresh, but a forged token decodes just as happily. Security rests entirely on the server verifying the **signature** with its key; so never let client-side role checks be the only gate.",
    },
    {
      id: "route-guard",
      title: "A pure route guard function",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const routes = {
  "/login": { access: "guest" },
  "/dashboard": { access: "user" },
  "/admin": { access: "user", roles: ["admin"] },
};

function guard(path, auth) {
  const route = routes[path];
  if (!route) return { action: "not-found" };
  if (auth.status === "loading") return { action: "wait" }; // never redirect before we know
  const signedIn = auth.status === "authenticated";
  if (route.access === "guest" && signedIn) return { action: "redirect", to: "/dashboard" };
  if (route.access === "user" && !signedIn) return { action: "redirect", to: "/login?next=" + encodeURIComponent(path) };
  if (route.roles && !route.roles.includes(auth.user.role)) return { action: "forbidden" };
  return { action: "render" };
}

const anonymous = { status: "anonymous" };
const editor = { status: "authenticated", user: { role: "editor" } };

console.log(guard("/dashboard", { status: "loading" }));
console.log(guard("/dashboard", anonymous));
console.log(guard("/login", editor));
console.log(guard("/admin", editor));
console.log(guard("/dashboard", editor));`,
      expectedOutput: `{ action: 'wait' }
{ action: 'redirect', to: '/login?next=%2Fdashboard' }
{ action: 'redirect', to: '/dashboard' }
{ action: 'forbidden' }
{ action: 'render' }`,
      explanation: "Keeping the decision in a pure function makes it trivial to unit-test and to reuse in both a component guard and a loader. The `loading` branch prevents the classic bug where reloading `/dashboard` redirects a signed-in user to login because `/auth/me` has not answered yet.",
    },
    {
      id: "single-flight-refresh",
      title: "Single-flight token refresh for parallel 401s",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `let accessToken = "expired-token";
let refreshCalls = 0;

// Fake server: only "fresh-token" is accepted
const send = async (path, token) => (token === "fresh-token" ? { status: 200, body: path + " ok" } : { status: 401 });
const refresh = async () => {
  refreshCalls++;
  await new Promise((r) => setTimeout(r, 20)); // network round-trip
  return "fresh-token";
};

let refreshing = null; // the shared in-flight refresh promise

async function authFetch(path) {
  const usedToken = accessToken;
  let res = await send(path, usedToken);
  if (res.status !== 401) return res.body;

  if (accessToken === usedToken) {
    // Only the first caller starts a refresh; the rest join it.
    refreshing ??= refresh().then((t) => { accessToken = t; }).finally(() => { refreshing = null; });
    await refreshing;
  }
  res = await send(path, accessToken); // replay once with the new token
  if (res.status === 401) throw new Error("Session expired");
  return res.body;
}

const results = await Promise.all(["/me", "/projects", "/notifications"].map(authFetch));
console.log(results);
console.log("refresh calls:", refreshCalls);`,
      expectedOutput: `[ '/me ok', '/projects ok', '/notifications ok' ]
refresh calls: 1`,
      explanation: "Three requests fail with 401 at almost the same time. Without the shared `refreshing` promise there would be three refresh calls, and with **refresh-token rotation** (each refresh token valid once) two of them would fail and log the user out. Comparing `accessToken === usedToken` also handles a 401 that arrives *after* another request already refreshed: it simply replays with the current token.",
    },
    {
      id: "permissions",
      title: "Real-world: permission checks instead of role checks",
      level: "real-world",
      language: "typescript",
      runnable: true,
      code: `type Permission = "invoice:read" | "invoice:create" | "invoice:delete" | "user:manage";
type Role = "viewer" | "accountant" | "admin";

const rolePermissions: Record<Role, Permission[]> = {
  viewer: ["invoice:read"],
  accountant: ["invoice:read", "invoice:create"],
  admin: ["invoice:read", "invoice:create", "invoice:delete", "user:manage"],
};

interface User { name: string; roles: Role[] }

function can(user: User | null, permission: Permission): boolean {
  return !!user && user.roles.some((role) => rolePermissions[role].includes(permission));
}

// Validate the post-login redirect target to avoid open redirects
function safeNext(next: string | null): string {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

const sam: User = { name: "Sam", roles: ["viewer", "accountant"] };
console.log("create:", can(sam, "invoice:create"), "delete:", can(sam, "invoice:delete"));
console.log("anonymous read:", can(null, "invoice:read"));
console.log(safeNext("/invoices/7"), safeNext("https://evil.example"), safeNext("//evil.example"));`,
      expectedOutput: `create: true delete: false
anonymous read: false
/invoices/7 / /`,
      explanation: "Components ask `can(user, 'invoice:delete')` to decide whether to render a Delete button, so adding a new role is a one-line change in the map. The server runs the same check (ideally from the same source of truth) and returns 403 regardless of what the UI shows. `safeNext` blocks absolute and protocol-relative URLs in the `next` parameter.",
    },
  ],

  visualization: {
    id: "react-context",
    caption: "Auth state is typically provided via Context. Change the provider's value and watch which consumers re-render: every component calling `useAuth()` updates when the user logs in or out, while components between provider and consumers do not need to pass props.",
  },

  internals: `### How the browser handles auth cookies

When a response includes \`Set-Cookie: sid=abc; HttpOnly; Secure; SameSite=Lax; Path=/\`, the browser stores it in its cookie jar, outside JavaScript's reach (\`document.cookie\` does not show httpOnly cookies). On every subsequent request to that site the browser attaches \`Cookie: sid=abc\` itself. \`SameSite=Lax\` withholds the cookie on cross-site subrequests (images, fetches, form POSTs from other sites) but sends it on top-level GET navigations, which blocks most CSRF. \`fetch\` sends cookies for same-origin requests by default; cross-origin APIs need \`credentials: 'include'\` and \`Access-Control-Allow-Credentials: true\` with an explicit allowed origin.

### How JWT verification works

A JWT is \`base64url(header).base64url(payload).base64url(signature)\`, where the signature is an HMAC or RSA/ECDSA signature over the first two parts. The server recomputes or verifies the signature with its key and checks \`exp\`, \`iss\` and \`aud\`. Changing a single character of the payload invalidates the signature, which is why the client can read but not usefully modify claims. Verification needs no database lookup, which is why revoking a JWT before expiry needs extra machinery.

### Rendering and redirects in React Router

\`<Navigate>\` performs navigation in an effect after render, so a component guard has already rendered once (usually a spinner) before redirecting. In data mode, loaders run during navigation *before* the matched route components render; a thrown \`Response\` from \`redirect()\` aborts the navigation and starts a new one, so protected components and their data requests never start. Loaders for parent and child routes run **in parallel**, so each protected loader must check auth itself, or child data may load before the parent's check fails.

> [!NOTE]
> React Router v7 merged the Remix framework into React Router ("framework mode"); in that mode loaders can run on the server, where the session cookie can be validated before any HTML is sent.`,

  mistakes: [
    {
      title: "Relying on hidden routes for security",
      explanation: "Hiding the admin route does not protect the admin API. An attacker can call the endpoint directly with curl. Every endpoint must authenticate the request and authorise the specific action on the server.",
    },
    {
      title: "Storing long-lived tokens in localStorage",
      explanation: "Any script running on your origin, including a compromised npm dependency, can read localStorage and send the token elsewhere, where it keeps working until it expires.",
      wrong: { language: "typescript", code: `localStorage.setItem("token", response.refreshToken); // readable by any XSS payload` },
      right: { language: "typescript", code: `// Server: Set-Cookie: refresh=...; HttpOnly; Secure; SameSite=Strict; Path=/auth/refresh\n// Client: keep only the short-lived access token in memory\nlet accessToken: string | null = response.accessToken;` },
    },
    {
      title: "Redirecting before the auth check finishes",
      explanation: "On reload, auth state starts unknown. Treating 'unknown' as 'anonymous' sends every signed-in user to the login page, which then bounces them back, losing the original URL.",
      wrong: { language: "tsx", code: `if (!auth.user) return <Navigate to="/login" />; // user is null while /auth/me is loading` },
      right: { language: "tsx", code: `if (auth.status === "loading") return <FullPageSpinner />;\nif (auth.status === "anonymous") return <Navigate to="/login" replace state={{ from: location }} />;` },
    },
    {
      title: "Refreshing once per failed request",
      explanation: "Parallel 401s each starting their own refresh waste requests and, with rotating refresh tokens, invalidate each other. Share one in-flight refresh promise and replay requests after it resolves.",
    },
    {
      title: "Leaking data across users after logout",
      explanation: "Query caches, Zustand stores and in-memory tokens survive a client-side logout unless you clear them. The next user on a shared computer could see the previous user's cached data. Clear caches (`queryClient.clear()`) and reset stores on logout.",
    },
  ],

  bestPractices: [
    "Enforce authentication and authorization on the server for every request; treat client guards as UX only.",
    "Prefer httpOnly, Secure, SameSite cookies (or a backend-for-frontend) over JavaScript-readable token storage.",
    "Model auth status as `loading | authenticated | anonymous` and never redirect while loading.",
    "Use one single-flight refresh promise and replay failed requests once; log out if refresh fails.",
    "Check permissions (`can(user, action)`) rather than role names, and keep the mapping in one module.",
    "Validate `next`/`returnTo` redirect parameters to prevent open redirects.",
    "Clear every client cache and store on logout, and invalidate the server session or refresh token.",
  ],

  interview: [
    {
      question: "Where should a SPA store its auth tokens, and why?",
      answer: "Ideally the long-lived credential (session id or refresh token) goes in an `HttpOnly; Secure; SameSite` cookie, which JavaScript cannot read, so XSS cannot exfiltrate it. A short-lived access token, if needed, lives in memory and is re-obtained via the refresh endpoint after reload. localStorage is convenient but readable by any injected script. Cookies require CSRF defences: SameSite, CSRF tokens on state-changing requests, and Origin checks. A backend-for-frontend can keep tokens entirely off the client.",
      level: "advanced",
    },
    {
      question: "Are client-side protected routes secure?",
      answer: "No. They prevent rendering pages a user should not see and give a good redirect experience, but the JavaScript and its API calls are fully controllable by the user. The server must authenticate each request and authorise each action; the client only mirrors those rules for UX.",
      level: "beginner",
    },
    {
      question: "How would you implement token refresh so parallel requests don't trigger multiple refreshes?",
      answer: "Wrap requests in an `authFetch`. On a 401, if the token used is still the current one, start a refresh only if none is in flight, storing its promise in a shared variable; other callers await the same promise. After it resolves, replay the original request once with the new token. If the refresh fails, clear auth state and redirect to login. Libraries implement this as an Axios interceptor or a custom fetch wrapper.",
      level: "advanced",
    },
    {
      question: "Session cookies vs JWTs: which would you choose for a first-party web app?",
      answer: "Usually server sessions with an httpOnly cookie: immediate revocation, small cookie, no token handling in JavaScript, and the session store is rarely a scaling problem. JWTs shine for stateless verification across services or for clients that cannot use cookies (mobile, third-party). Either way, the credential should not be readable by page scripts.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "resolve-route",
      title: "Implement a route guard resolver",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`resolveRoute(path, auth, routes)\`.

- \`routes\` is an array of \`{ path, access, roles? }\` where \`access\` is \`'public'\`, \`'guest'\` (login/register pages) or \`'user'\`. A route \`path\` ending in \`/*\` matches that prefix and anything below it (\`'/admin/*'\` matches \`'/admin'\` and \`'/admin/users'\`). Otherwise matching is exact. Use the **first** matching route.
- \`auth\` is \`{ status: 'loading' }\`, \`{ status: 'anonymous' }\` or \`{ status: 'authenticated', user: { role } }\`.

Return, in this order of precedence:
1. \`{ type: 'not-found' }\` if no route matches.
2. \`{ type: 'render' }\` for \`public\` routes, whatever the auth status.
3. \`{ type: 'wait' }\` if auth is still loading.
4. \`{ type: 'redirect', to: '/' }\` for a \`guest\` route when authenticated.
5. \`{ type: 'redirect', to: '/login?next=' + encodeURIComponent(path) }\` for a \`user\` route when anonymous.
6. \`{ type: 'forbidden' }\` if the route has \`roles\` and the user's role is not in it.
7. Otherwise \`{ type: 'render' }\`.`,
      requirements: ["Exact and `/*` prefix matching; first match wins", "Public routes always render", "Never redirect while loading", "Guest, user and role rules as specified"],
      input: "resolveRoute('/admin/users', { status: 'anonymous' }, routes)",
      expectedOutput: "{ type: 'redirect', to: '/login?next=%2Fadmin%2Fusers' }",
      starter: `function resolveRoute(path, auth, routes) {
  const route = routes.find((r) => r.path === path);
  if (!route) return { type: "not-found" };
  if (auth.status === "anonymous") return { type: "redirect", to: "/login" };
  return { type: "render" };
}
`,
      hints: ["Write a `matches(routePath, path)` helper: if `routePath.endsWith('/*')`, take the base (`routePath.slice(0, -2)`) and accept `path === base || path.startsWith(base + '/')`.", "Follow the precedence list literally with early returns; the `public` check comes before the `loading` check.", "For roles: `if (route.roles && !route.roles.includes(auth.user.role)) return { type: 'forbidden' }`."],
      tests: [
        { description: "anonymous user is sent to login with next", call: "resolveRoute('/admin/users', { status: 'anonymous' }, [{ path: '/', access: 'public' }, { path: '/admin/*', access: 'user', roles: ['admin'] }])", expected: { type: "redirect", to: "/login?next=%2Fadmin%2Fusers" } },
        { description: "wrong role is forbidden", call: "resolveRoute('/admin', { status: 'authenticated', user: { role: 'editor' } }, [{ path: '/admin/*', access: 'user', roles: ['admin'] }])", expected: { type: "forbidden" } },
        { description: "loading waits on user routes", call: "resolveRoute('/settings', { status: 'loading' }, [{ path: '/settings', access: 'user' }])", expected: { type: "wait" } },
        { description: "public route renders even while loading", call: "resolveRoute('/', { status: 'loading' }, [{ path: '/', access: 'public' }])", expected: { type: "render" } },
        { description: "guest route redirects authenticated users home", call: "resolveRoute('/login', { status: 'authenticated', user: { role: 'editor' } }, [{ path: '/login', access: 'guest' }])", expected: { type: "redirect", to: "/" } },
        { description: "prefix route does not match a lookalike path", call: "resolveRoute('/administrator', { status: 'authenticated', user: { role: 'admin' } }, [{ path: '/admin/*', access: 'user', roles: ['admin'] }])", expected: { type: "not-found" }, hidden: true },
        { description: "admin renders a nested admin page", call: "resolveRoute('/admin/users/7', { status: 'authenticated', user: { role: 'admin' } }, [{ path: '/admin/*', access: 'user', roles: ['admin'] }])", expected: { type: "render" }, hidden: true },
      ],
      solution: `function resolveRoute(path, auth, routes) {
  const matches = (routePath) => {
    if (routePath.endsWith("/*")) {
      const base = routePath.slice(0, -2);
      return path === base || path.startsWith(base + "/");
    }
    return routePath === path;
  };

  const route = routes.find((r) => matches(r.path));
  if (!route) return { type: "not-found" };
  if (route.access === "public") return { type: "render" };
  if (auth.status === "loading") return { type: "wait" };

  const signedIn = auth.status === "authenticated";
  if (route.access === "guest") return signedIn ? { type: "redirect", to: "/" } : { type: "render" };
  if (!signedIn) return { type: "redirect", to: "/login?next=" + encodeURIComponent(path) };
  if (route.roles && !route.roles.includes(auth.user.role)) return { type: "forbidden" };
  return { type: "render" };
}`,
      explanation: "The precedence order encodes real UX rules: public pages never wait for auth, nothing redirects while auth is unknown, signed-in users skip the login page, and the `next` parameter brings users back after login. The prefix check uses `base + '/'` so `/administrator` does not accidentally match `/admin/*`. A pure function like this can back both a `<RequireAuth>` component and a loader.",
    },
    {
      kind: "code",
      id: "auth-fetch-refresh",
      title: "Single-flight refresh on 401",
      difficulty: "hard",
      language: "javascript",
      prompt: `Implement \`createAuthFetch(initialToken, send, refresh)\` returning an async function \`authFetch(path)\`:

- \`send(path, token)\` resolves to \`{ status, body }\`.
- \`refresh()\` resolves to a new token, or rejects if the session is over.

\`authFetch\` sends the request with the current token. On a **401** it obtains a new token and replays the request **once**. Requirements:

- Concurrent 401s must share **one** \`refresh()\` call.
- If the request failed with a token that has *already been replaced*, do not refresh again: just replay with the current token.
- If \`refresh()\` rejects, \`authFetch\` rejects with that error.
- If the replay is still 401, reject with \`new Error('Unauthorized')\`.
- Otherwise resolve with \`body\`.`,
      requirements: ["Successful requests do not refresh", "Parallel 401s share one refresh call", "Replay at most once", "Refresh failures propagate"],
      starter: `function createAuthFetch(initialToken, send, refresh) {
  let token = initialToken;
  return async function authFetch(path) {
    const res = await send(path, token);
    return res.body;
  };
}
`,
      hints: ["Keep `token` and a `refreshing` promise (or null) in the closure shared by all calls.", "Remember the token each request was sent with. On 401, refresh only if `token === usedToken`.", "`refreshing ??= refresh().then((t) => { token = t; }).finally(() => { refreshing = null; })`, then `await refreshing` and send again."],
      tests: [
        { description: "valid token: no refresh", call: "(async () => { let refreshes = 0; const f = createAuthFetch('good', async (p, t) => t === 'good' ? { status: 200, body: p } : { status: 401 }, async () => { refreshes++; return 'good'; }); return [await f('/me'), refreshes]; })()", expected: ["/me", 0] },
        { description: "expired token is refreshed and the request replayed", call: "(async () => { let refreshes = 0; const f = createAuthFetch('old', async (p, t) => t === 'new' ? { status: 200, body: p } : { status: 401 }, async () => { refreshes++; return 'new'; }); return [await f('/me'), refreshes]; })()", expected: ["/me", 1] },
        { description: "parallel 401s share one refresh", call: "(async () => { let refreshes = 0; const f = createAuthFetch('old', async (p, t) => t === 'new' ? { status: 200, body: p } : { status: 401 }, async () => { refreshes++; await new Promise((r) => setTimeout(r, 10)); return 'new'; }); const r = await Promise.all([f('/a'), f('/b'), f('/c')]); return [r, refreshes]; })()", expected: [["/a", "/b", "/c"], 1] },
        { description: "refresh failure propagates", call: "(async () => { const f = createAuthFetch('old', async () => ({ status: 401 }), async () => { throw new Error('Session expired'); }); try { await f('/me'); return 'no error'; } catch (e) { return e.message; } })()", expected: "Session expired" },
        { description: "replay still 401 rejects with Unauthorized", call: "(async () => { let refreshes = 0; const f = createAuthFetch('old', async () => ({ status: 401 }), async () => { refreshes++; return 'new'; }); try { await f('/me'); return 'no error'; } catch (e) { return [e.message, refreshes]; } })()", expected: ["Unauthorized", 1], hidden: true },
        { description: "a late 401 after a refresh replays without refreshing again", call: "(async () => { let refreshes = 0; const f = createAuthFetch('old', async (p, t) => { if (p === '/slow') await new Promise((r) => setTimeout(r, 30)); return t === 'new' ? { status: 200, body: p } : { status: 401 }; }, async () => { refreshes++; return 'new'; }); const r = await Promise.all([f('/fast'), f('/slow')]); return [r, refreshes]; })()", expected: [["/fast", "/slow"], 1], hidden: true },
      ],
      solution: `function createAuthFetch(initialToken, send, refresh) {
  let token = initialToken;
  let refreshing = null;

  return async function authFetch(path) {
    const usedToken = token;
    let res = await send(path, usedToken);
    if (res.status !== 401) return res.body;

    if (token === usedToken) {
      refreshing ??= refresh()
        .then((newToken) => { token = newToken; })
        .finally(() => { refreshing = null; });
    }
    if (refreshing) await refreshing;

    res = await send(path, token);
    if (res.status === 401) throw new Error("Unauthorized");
    return res.body;
  };
}`,
      explanation: "The shared `refreshing` promise is the single-flight mechanism: the first 401 creates it, later ones await it. Comparing the token a request used with the current token handles stragglers whose 401 arrives after the refresh finished; they replay immediately instead of starting a second refresh (which, with rotating refresh tokens, could revoke the session). If `refresh()` rejects, `await refreshing` rethrows to every waiting caller, which is where the app would clear auth state and redirect to login.",
    },
  ],

  quiz: [
    {
      id: "q-auth-httponly",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What does the `HttpOnly` cookie attribute protect against?",
      options: ["CSRF: other sites can no longer trigger requests with the cookie", "JavaScript on the page reading the cookie value (e.g. an XSS payload stealing it)", "The cookie being sent over plain HTTP", "The cookie expiring when the browser closes"],
      answer: 1,
      optionNotes: ["CSRF is mitigated by `SameSite` and CSRF tokens, not HttpOnly.", null, "That is the `Secure` attribute.", "Lifetime is controlled by `Expires`/`Max-Age`."],
      explanation: "`HttpOnly` hides the cookie from `document.cookie` and other script APIs. The browser still sends it with requests, so XSS can act during the session but cannot steal the credential for later use.",
    },
    {
      id: "q-auth-client-guard",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "If every admin route in React is wrapped in `<RequireAuth roles={['admin']}>`, the admin API endpoints do not need their own authorization checks.",
      answer: false,
      explanation: "Client code can be bypassed by calling the API directly. Route guards are UX; the server must authorise every request.",
    },
    {
      id: "q-auth-loading-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Signed-in users who reload `/dashboard` are sent to `/login` and then back to `/`. What is the most likely cause?",
      code: { language: "tsx", code: `function RequireAuth() {\n  const { user } = useAuth(); // null until /auth/me resolves\n  return user ? <Outlet /> : <Navigate to="/login" />;\n}` },
      options: ["`<Outlet />` must be replaced with `children`", "The guard treats 'auth not yet loaded' as 'anonymous' and redirects immediately", "Navigate needs the `replace` prop to work", "The login page should use a loader"],
      answer: 1,
      explanation: "On reload `user` is null while the bootstrap request is pending. Track a `loading` status and render a spinner until it resolves; also pass `state={{ from: location }}` so login can return the user to `/dashboard`.",
    },
    {
      id: "q-auth-jwt",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which statements about JWTs are true? (Select all that apply)",
      options: ["The payload can be read by anyone who has the token", "Changing the payload invalidates the signature", "JWTs are encrypted by default", "A JWT can be revoked instantly without any server-side state"],
      answers: [0, 1],
      explanation: "A standard (JWS) JWT is base64url-encoded and signed, not encrypted. Tampering breaks signature verification. Because verification is stateless, revoking before `exp` needs server-side state such as a denylist or short lifetimes plus refresh tokens.",
    },
    {
      id: "q-auth-refresh",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "Five requests fail with 401 at once and the server rotates refresh tokens (each can be used once). What should the client do?",
      options: ["Call /refresh five times in parallel", "Start one refresh, have all five requests await it, then replay each once", "Log the user out immediately", "Retry each request with exponential backoff"],
      answer: 1,
      explanation: "A single shared refresh promise avoids racing refreshes; with rotation, parallel refreshes would invalidate each other and log the user out.",
    },
  ],

  recap: [
    "Authentication = who you are; authorization = what you may do. Only the server can enforce either.",
    "Sessions in httpOnly cookies resist token theft by XSS; cookies need SameSite and CSRF protections.",
    "JWTs are signed, not encrypted: readable by anyone, tamper-evident, hard to revoke early.",
    "Model auth as loading | authenticated | anonymous in a context provider; never redirect while loading.",
    "Refresh on 401 with one shared in-flight promise, replay once, log out if refresh fails.",
    "Protect routes with guard layouts (`<Navigate replace>` + `<Outlet>`) or loaders that `throw redirect()`; check permissions, validate `next`, clear caches on logout.",
  ],

  flashcards: [
    { id: "fc-auth-authn-authz", kind: "definition", front: "Authentication vs authorization?", back: "Authentication verifies identity (login). Authorization decides whether that identity may perform an action (permissions)." },
    { id: "fc-auth-cookie-flags", kind: "syntax", front: "Recommended flags for a session cookie?", back: "`HttpOnly; Secure; SameSite=Lax` (or `Strict`), with a sensible `Path` and `Max-Age`." },
    { id: "fc-auth-guard", kind: "concept", front: "Why must a route guard handle a 'loading' auth status?", back: "On reload the user is unknown until `/auth/me` answers; treating unknown as anonymous wrongly redirects signed-in users to login." },
    { id: "fc-auth-refresh", kind: "interview", front: "How do you avoid multiple refresh calls for parallel 401s?", back: "Store the in-flight refresh promise in a shared variable; every 401 awaits the same promise, then replays once." },
    { id: "fc-auth-ux", kind: "mistake", front: "Is a client-side protected route a security boundary?", back: "No. It is UX. The server must authenticate and authorise every request." },
  ],

  references: [
    { label: "React Router: Navigate", url: "https://reactrouter.com/api/components/Navigate" },
    { label: "React Router: redirect", url: "https://reactrouter.com/api/utils/redirect" },
    { label: "OWASP: Session Management Cheat Sheet", url: "https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html" },
    { label: "OWASP: CSRF Prevention Cheat Sheet", url: "https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html" },
    { label: "MDN: Set-Cookie", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Set-Cookie" },
    { label: "RFC 7519: JSON Web Token", url: "https://datatracker.ietf.org/doc/html/rfc7519" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                     */
/* -------------------------------------------------------------------------- */

const dataFetchingAndAuthentication: Module = {
  slug: "data-fetching-and-authentication",
  title: "Data Fetching, API Integration and Authentication",
  level: "advanced",
  introduction: `Real applications spend most of their complexity talking to servers. This module treats remote data as a **cache** with TanStack Query, builds a robust **API client layer** (typed errors, cancellation, retries, React 19 actions), and implements **authentication and protected routes** the way production apps do: credentials out of JavaScript's reach, a single-flight token refresh, route guards that respect a loading state, and the server as the only real enforcer.`,
  objectives: ["Manage server state with TanStack Query v5: keys, freshness, deduplication, invalidation and optimistic updates", "Write effect-based fetching without race conditions and build a typed API client", "Retry transient failures safely with exponential backoff", "Choose a secure credential storage strategy and implement token refresh", "Protect routes by authentication and permission with React Router"],
  lessons: [tanstackQuery, apiIntegration, authenticationAndProtectedRoutes],
  quiz: [
    {
      id: "m16-server-state",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these is **server state** best handled by a query library?",
      options: ["Whether the sidebar is collapsed", "The current user's list of orders", "The text typed into a search box", "Which modal is open"],
      answer: 1,
      explanation: "Orders live on the server, can change without the client knowing, and must be fetched, cached and invalidated. The others are client-owned UI state.",
    },
    {
      id: "m16-stale-gc",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A dashboard refetches a rarely-changing `['countries']` list every time a component mounts. What is the right fix?",
      options: ["Increase gcTime", "Set staleTime to a large value (e.g. Infinity)", "Disable the query", "Store the list in useState"],
      answer: 1,
      explanation: "Refetches on mount happen because data is stale (default staleTime 0). A long staleTime keeps it fresh; gcTime only controls how long unused data stays in memory.",
    },
    {
      id: "m16-race",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A profile page sometimes shows the previous user's data after quickly switching users. The effect fetches by `userId` with no cleanup. Best fix?",
      options: ["Add `userId` to the dependency array twice", "Return a cleanup that aborts the request (or sets an ignore flag) so stale responses cannot set state", "Debounce setState with setTimeout", "Use useLayoutEffect instead"],
      answer: 1,
      explanation: "Responses can arrive out of order. The cleanup for the previous `userId` must cancel or ignore its request.",
    },
    {
      id: "m16-fetch-ok",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`fetch()` rejects its promise when the server responds with 401 Unauthorized.",
      answer: false,
      explanation: "Any HTTP response, including 401 and 500, resolves the fetch promise. Only network-level failures and aborts reject.",
    },
    {
      id: "m16-storage",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "You are designing auth for a first-party SPA. Which choices are sound? (Select all that apply)",
      options: ["Refresh token in an HttpOnly, Secure, SameSite cookie", "Access token in localStorage so it survives reloads", "Server re-checks the user's permission on every admin endpoint", "Route guards render a spinner while the session check is pending"],
      answers: [0, 2, 3],
      explanation: "HttpOnly cookies keep credentials away from scripts, the server is the real enforcement point, and guards must not redirect during the loading state. localStorage tokens are exposed to XSS.",
    },
    {
      id: "m16-invalidate-text",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "After creating an item, call `queryClient.____({ queryKey: ['todos'] })` to mark all of those queries stale and refetch the active ones.",
      accepted: ["invalidateQueries"],
      explanation: "`invalidateQueries` marks matching queries (by key prefix) stale and refetches those with observers.",
    },
  ],
  assignment: {
    title: "Authenticated task board with cached server state",
    brief: "Build a small task board SPA against a mock API (MSW or a local JSON server) with login, protected routes, and TanStack Query for all server data. Focus on correctness under slow networks, expired sessions and failures, not on styling.",
    requirements: ["A typed API client with base URL from `import.meta.env`, `ApiError` with status, and `credentials: 'include'`", "An `AuthProvider` exposing `loading | authenticated | anonymous`, bootstrapped from `GET /auth/me`", "`RequireAuth` layout route with optional roles, redirecting to `/login` with the original location, and a `GuestOnly` login route", "Task list and detail via `useQuery` with a key factory; create and toggle via `useMutation` (create invalidates, toggle is optimistic with rollback)", "A single-flight refresh on 401 in the API client; logout clears the query cache", "Explicit loading, empty, error (with retry button) and success states for the task list"],
    acceptanceCriteria: ["Reloading a protected page while signed in never shows the login page", "With the mock API returning 401 for three parallel requests, exactly one refresh call is made", "Toggling a task updates instantly and rolls back when the mock API returns 500", "Navigating away and back within staleTime shows cached data with no request (verified in Devtools)", "Calling an admin endpoint as a non-admin returns 403 from the mock server even if the UI is bypassed"],
    stretchGoals: ["Move the auth check to React Router loaders with `throw redirect()`", "Add infinite scrolling with `useInfiniteQuery`", "Convert the create-task form to `useActionState` + `useOptimistic`"],
  },
  summary: [
    "TanStack Query turns server state into a shared cache: keys identify data, staleTime governs freshness, gcTime governs memory, and identical requests are deduplicated.",
    "Mutations change the server; invalidation, setQueryData or optimistic updates keep the cache in sync.",
    "A typed client layer centralises URLs, headers and errors; effects must cancel or ignore stale requests; retries are for transient failures only.",
    "Keep credentials out of JavaScript where possible, refresh tokens single-flight, and model auth with an explicit loading state.",
    "Protected routes improve UX; the server is the only real security boundary.",
  ],
};

export default dataFetchingAndAuthentication;
