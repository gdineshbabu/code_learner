import type { Project } from "@/types/content";

const promiseApiClient: Project = {
  slug: "promise-api-client",
  title: "Resilient Typed API Client",
  difficulty: "medium",
  tier: "intermediate",
  summary:
    "Build a small, dependency-free TypeScript HTTP client library with timeouts, retries with exponential backoff, cancellation, request de-duplication, concurrency limits and typed responses.",
  description: `Most apps wrap \`fetch\` in a helper — and most of those helpers are buggy: no timeout, retries that hammer a failing server, races between stale and fresh responses. In this project you build a **reusable client library** that gets these details right, and you test it deterministically against a local mock server.

The library is framework-agnostic TypeScript published as a local package. It exposes \`createClient({ baseUrl, timeoutMs, retry, maxConcurrent })\` and typed methods validated with Zod schemas. You will practise promises in depth: \`Promise.race\`, \`AbortController\`, \`AbortSignal.any\`, backoff with jitter, and a semaphore for concurrency.

> [!NOTE]
> The target API is a local Express mock server that you also write, with endpoints that can be told to be slow, flaky or rate-limited. No external API is used.`,
  technologies: ["TypeScript", "Node.js 20+", "fetch / AbortController", "Zod", "Express (mock server)", "Vitest (fake timers)", "tsup"],
  courses: ["javascript", "typescript", "nodejs", "rest-apis", "express"],
  objectives: [
    "Master promise composition: race, all/allSettled, cancellation and cleanup",
    "Implement timeouts and retries with exponential backoff and full jitter",
    "Decide what is safe to retry (idempotent methods, 429/503, network errors) and what is not",
    "Limit concurrency with a promise-based semaphore",
    "Validate responses at runtime and infer types from schemas",
    "Test time-dependent async code deterministically with fake timers",
  ],
  features: [
    "`client.get/post/put/delete` with typed JSON bodies and Zod-validated responses",
    "Per-request and default timeouts that abort the underlying request",
    "Retry policy: idempotent methods only by default; retries on network errors, 408, 429, 5xx; honours `Retry-After`",
    "Exponential backoff with full jitter and a max attempt count",
    "External cancellation via an `AbortSignal` passed by the caller",
    "In-flight de-duplication of identical GET requests",
    "Global concurrency limit (e.g. max 4 requests at once) with a FIFO queue",
    "Typed error hierarchy: `HttpError`, `TimeoutError`, `ValidationError`, `NetworkError`",
  ],
  steps: [
    {
      title: "Write the mock server",
      detail: `An Express app with controllable behaviour via query params:

\`\`\`ts
app.get("/items/:id", async (req, res) => {
  const delay = Number(req.query.delay ?? 0);
  const failTimes = Number(req.query.fail ?? 0);
  const key = req.originalUrl;
  attempts.set(key, (attempts.get(key) ?? 0) + 1);
  await new Promise((r) => setTimeout(r, delay));
  if (attempts.get(key)! <= failTimes) return res.status(503).json({ error: "unavailable" });
  res.json({ id: req.params.id, name: "Widget", price: 999 });
});
\`\`\`

Add \`/limited\` that returns \`429\` with \`Retry-After: 1\`. Integration tests start this server on a random port.`,
    },
    {
      title: "Design the public API and errors",
      detail: `\`\`\`ts
export interface ClientOptions { baseUrl: string; timeoutMs?: number; retry?: RetryOptions; maxConcurrent?: number }
export interface RequestOptions<T> { schema: z.ZodType<T>; signal?: AbortSignal; timeoutMs?: number; retry?: Partial<RetryOptions> | false }

export class HttpError extends Error { constructor(public status: number, public body: unknown) { super(\`HTTP \${status}\`); } }
export class TimeoutError extends Error {}
export class ValidationError extends Error { constructor(public issues: z.ZodIssue[]) { super("Invalid response"); } }
\`\`\`

Callers should be able to \`if (err instanceof HttpError && err.status === 404)\`. Remember to set \`this.name\` in each error class.`,
    },
    {
      title: "Timeouts and cancellation",
      detail: `Combine the caller's signal with a timeout signal so either one aborts the fetch:

\`\`\`ts
const timeout = AbortSignal.timeout(opts.timeoutMs ?? defaults.timeoutMs);
const signal = opts.signal ? AbortSignal.any([opts.signal, timeout]) : timeout;
try { return await fetch(url, { ...init, signal }); }
catch (e) {
  if (timeout.aborted) throw new TimeoutError(\`Timed out after \${ms}ms\`);
  throw e; // caller abort → AbortError, or network error
}
\`\`\`

> [!WARNING]
> A \`Promise.race\` with a timer does *not* cancel the request — it only stops waiting. Always abort the real request, or you leak sockets and work.`,
    },
    {
      title: "Retries with backoff and jitter",
      detail: `\`\`\`ts
const delayFor = (attempt: number, base = 200, cap = 5000) =>
  Math.random() * Math.min(cap, base * 2 ** attempt); // full jitter
\`\`\`

Rules: retry only if the method is idempotent (GET, PUT, DELETE, HEAD) unless the caller opts in; retry on network errors, 408, 429, 500, 502, 503, 504; if \`Retry-After\` is present use it; never retry a caller abort; stop at \`maxAttempts\`. The sleep between attempts must itself be abortable.

Jitter matters: without it, every client that failed at the same moment retries at the same moment (the thundering herd).`,
    },
    {
      title: "Concurrency limit with a semaphore",
      detail: `\`\`\`ts
export function createSemaphore(max: number) {
  let active = 0; const queue: (() => void)[] = [];
  const release = () => { active--; queue.shift()?.(); };
  return async function run<T>(task: () => Promise<T>): Promise<T> {
    if (active >= max) await new Promise<void>((r) => queue.push(r));
    active++;
    try { return await task(); } finally { release(); }
  };
}
\`\`\`

Decide whether a retry re-enters the queue (fairer) or keeps its slot (faster). Document the choice.`,
    },
    {
      title: "De-duplicate in-flight GETs",
      detail: `Keep a \`Map<string, Promise<unknown>>\` keyed by method + URL. If an identical GET is already in flight, return the same promise; delete the entry in \`finally\`. Edge case: if the *first* caller aborts, other callers must not be cancelled — only share requests made without a caller signal, or reference-count the waiters.`,
    },
    {
      title: "Validate responses with Zod",
      detail: `Parse JSON then \`schema.safeParse(data)\`; on failure throw \`ValidationError\` with the issues. The method signature infers types from the schema:

\`\`\`ts
const Item = z.object({ id: z.string(), name: z.string(), price: z.number().int() });
const item = await client.get("/items/1", { schema: Item }); // item: { id: string; name: string; price: number }
\`\`\``,
    },
    {
      title: "Test deterministically and package",
      detail: `Unit-test backoff, retry decisions and the semaphore with \`vi.useFakeTimers()\` and a fake \`fetch\` — advance time with \`vi.advanceTimersByTimeAsync\` and assert call counts. Run a smaller set of integration tests against the real mock server. Build with \`tsup\` to ESM + \`.d.ts\` and consume it from a tiny example app via a workspace dependency.`,
    },
  ],
  starter: `### Folder structure

\`\`\`text
api-client/
├── packages/
│   └── client/
│       ├── src/
│       │   ├── index.ts        # createClient
│       │   ├── errors.ts
│       │   ├── retry.ts
│       │   ├── semaphore.ts
│       │   └── dedupe.ts
│       ├── test/
│       └── package.json
├── mock-server/src/server.ts
├── examples/node-demo/
└── package.json               # npm workspaces
\`\`\`

### Commands

\`\`\`bash
mkdir api-client && cd api-client && npm init -y
npm pkg set workspaces='["packages/*","mock-server","examples/*"]'
npm install -w packages/client zod
npm install -D -w packages/client typescript tsup vitest
npm install -w mock-server express && npm install -D -w mock-server tsx @types/express
\`\`\`

### Libraries

- **Native \`fetch\` + \`AbortSignal.timeout/any\`** (Node 20+) — no axios; you build the features yourself.
- **Zod** — runtime validation and type inference.
- **Vitest fake timers** — test seconds of backoff in milliseconds.
- **tsup** — bundle the library with type declarations.`,
  acceptanceCriteria: [
    "A request exceeding its timeout rejects with `TimeoutError` and the server observes the connection closing",
    "`GET /items/1?fail=2` succeeds on the third attempt; `POST` with the same failure is not retried by default",
    "A 429 with `Retry-After: 1` waits at least 1 second before retrying",
    "Aborting via the caller's signal rejects immediately with an `AbortError` and is never retried",
    "With `maxConcurrent: 2`, firing 10 requests never has more than 2 in flight (verified by the mock server)",
    "Two identical concurrent GETs result in one server hit and both callers receive the data",
    "A response that does not match the schema rejects with `ValidationError` containing Zod issues",
    "The package builds to ESM with `.d.ts` files and is consumed by the example app with full types",
  ],
  testing: [
    "Unit tests with fake timers for backoff bounds, `Retry-After` handling and max attempts",
    "Unit tests for the semaphore: FIFO order, release on rejection, max concurrency",
    "Unit tests for de-duplication including the first-caller-aborts edge case",
    "Integration tests against the Express mock server on an ephemeral port (start/stop in `beforeAll/afterAll`)",
    "Type tests (`expectTypeOf`) that inferred response types match the schema",
  ],
  architecture: `Each request flows through a pipeline of small, composable stages.

\`\`\`text
 client.get(path, { schema, signal })
        │
        ▼
  dedupe (GET only) ──hit──▶ shared promise
        │ miss
        ▼
  semaphore.run( ──────────────────────────────┐
     retry loop:                               │
       signal = any(callerSignal, timeout)     │
       fetch ──▶ classify(response | error)    │
          retryable? ─yes─▶ sleep(backoff) ─┘  │
          no ─▶ parse JSON ─▶ schema.safeParse │
  )────────────────────────────────────────────┘
        │
        ▼
  typed result  |  HttpError / TimeoutError / ValidationError
\`\`\`

| Module | Responsibility |
|---|---|
| \`retry.ts\` | classify errors, compute delays, abortable sleep |
| \`semaphore.ts\` | bounded concurrency, FIFO queue |
| \`dedupe.ts\` | share in-flight identical GETs |
| \`errors.ts\` | typed error hierarchy |`,
  challenges: [
    "Add a circuit breaker (closed → open → half-open) per host",
    "Add request/response interceptors (auth token refresh on 401 with a single in-flight refresh)",
    "Add a stale-while-revalidate cache with ETag / If-None-Match support",
    "Write a React hook `useQuery` on top of the client with cancellation on unmount",
    "Publish the package to a local Verdaccio registry and consume it from another repo",
  ],
  estimatedHours: 14,
};

export default promiseApiClient;
