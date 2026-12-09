import type { Lesson } from "@/types/content";

const HELPERS_SRC = `// ---- Provided helpers (keep these) ----
class HttpError extends Error {
  constructor(status, body) {
    super("HTTP " + status);
    this.name = "HttpError";
    this.status = status;
    this.body = body;
  }
}

// A fake fetch(): each call consumes the next step of the script.
// Steps: { status, body, headers } | { error: true } (network failure) | { hang: true } (never answers until aborted)
function makeTransport(steps) {
  const transport = (url, init = {}) => {
    const step = steps[Math.min(transport.calls, steps.length - 1)];
    transport.calls++;
    if (step.error) return Promise.reject(new TypeError("Failed to fetch"));
    if (step.hang) {
      return new Promise((_, reject) => {
        init.signal?.addEventListener("abort", () => {
          transport.aborted++;
          reject(init.signal.reason);
        });
      });
    }
    const status = step.status ?? 200;
    const body = status === 204 ? null : JSON.stringify(step.body ?? null);
    return Promise.resolve(new Response(body, { status, headers: { "content-type": "application/json", ...step.headers } }));
  };
  transport.calls = 0;
  transport.aborted = 0;
  return transport;
}`;

const apiClient: Lesson = {
  slug: "project-promise-api-client",
  title: "Project: Promise-Based API Client with Timeouts and Retries",
  level: "advanced",
  minutes: 90,
  summary: "Build a reusable fetch-style API client: URL building, JSON handling, a typed HTTP error, timeouts and cancellation with AbortController, and retries with exponential backoff and jitter, tested against a fake transport.",
  objectives: [
    "Build URLs and query strings safely with URL and URLSearchParams",
    "Wrap fetch-style responses: JSON parsing, 204 handling and an HttpError class",
    "Implement per-attempt timeouts and caller cancellation with AbortController",
    "Retry only retryable failures using exponential backoff with full jitter and Retry-After",
    "Inject the transport, clock and randomness so asynchronous code is deterministic in tests",
  ],
  keyConcepts: ["Transport injection", "Response.ok", "HttpError", "AbortController", "AbortSignal.reason", "TimeoutError", "Idempotency", "Exponential backoff", "Full jitter", "Retry-After"],

  what: `Every frontend ends up with a small module that all network calls go through. In this project you build that module: \`createClient({ baseUrl, transport })\` returning \`get\`, \`post\` and friends.

Requirements:

- Build request URLs from a base URL, a path and query parameters (arrays become repeated keys; \`undefined\` values are skipped).
- Send and receive JSON; return \`null\` for \`204 No Content\`.
- Reject with an \`HttpError\` carrying \`status\` and the parsed error body for non-2xx responses. (\`fetch\` itself only rejects on network failure.)
- Abort an attempt that takes longer than \`timeoutMs\` with a \`TimeoutError\`, and support caller cancellation via an \`AbortSignal\`.
- Retry network errors, timeouts, \`5xx\` and \`429\` with **exponential backoff and jitter**, honouring \`Retry-After\`; never retry other \`4xx\` errors.
- Be fully testable without a network: the transport (normally \`fetch\`), \`sleep\` and \`random\` are injected.`,

  why: `Scattered \`fetch\` calls each reimplement (or forget) the same concerns: checking \`response.ok\`, parsing JSON, handling timeouts, retrying flaky requests. The forgotten cases become production incidents:

- \`fetch\` resolves for 404 and 500. Code that only has a \`.catch\` treats an error page as data.
- \`fetch\` has **no default timeout**; a hung connection leaves a spinner forever.
- Naive retries (immediately, in a tight loop, from every client at once) turn a brief backend hiccup into a self-inflicted outage, the *thundering herd*. Exponential backoff with jitter is the industry-standard fix (described in AWS's architecture guidance on backoff and jitter).
- Retrying a non-idempotent \`POST\` can charge a card twice.

A central client fixes these once, and dependency injection makes the subtle timing logic testable.`,

  how: `Layers, from the outside in:

\`\`\`text
api.get("/users", { query, signal })
  └─ buildUrl(baseUrl, path, query)
  └─ fetchWithRetry ──► attempt 1 ──► withTimeout(AbortController) ──► transport(url, { signal, ...init })
         │                │                                            (fetch in production, a fake in tests)
         │                └─ ok? → parse JSON (204 → null)
         │                   4xx (not 429)? → throw HttpError (no retry)
         │                   5xx / 429 / network error / timeout? → remember error
         └─ sleep(backoff) ─► attempt 2 … up to retries, then throw the last error
\`\`\`

- **Transport injection**: the client receives a function with \`fetch\`'s signature. Production passes \`fetch\`; tests pass a scripted fake that returns real \`Response\` objects.
- **Timeouts**: each attempt gets its own \`AbortController\`; a timer calls \`abort(new DOMException(msg, "TimeoutError"))\`. The transport rejects with \`signal.reason\`.
- **Backoff**: delay before retry *n* is \`random() × min(maxDelay, base × 2^(n-1))\` (full jitter), or the server's \`Retry-After\`.
- **Errors** are values with structure (\`HttpError.status\`, \`.body\`) so callers can branch on them.`,

  subtopics: [
    {
      title: "Step 1: Building URLs",
      body: `Use \`URLSearchParams\` for queries: it percent-encodes \`&\`, \`=\`, spaces and Unicode correctly. Be careful with \`new URL(path, base)\`: a path starting with \`/\` **replaces** the base path, so \`new URL("/users", "https://api.example.com/v1/")\` is \`https://api.example.com/users\`, silently dropping \`/v1\`. Join base and path yourself after trimming slashes, then append the query string only when it is non-empty.`,
    },
    {
      title: "Step 2: Responses, JSON and HttpError",
      body: `\`fetch\` resolves for any HTTP response, so check \`response.ok\` (status 200–299). Parse the body according to \`content-type\`; \`204\` has no body, and \`response.json()\` on an empty body throws. For errors, throw a subclass of \`Error\` with \`status\` and the parsed body, and set \`this.name\` so logs and \`instanceof\` checks are meaningful. A body can be read only once; clone the response first if you need it twice.`,
      code: {
        language: "javascript",
        code: `class HttpError extends Error {
  constructor(status, body) {
    super("HTTP " + status);
    this.name = "HttpError";
    this.status = status;
    this.body = body;
  }
}`,
      },
    },
    {
      title: "Step 3: Timeouts and cancellation",
      body: `An \`AbortController\` produces a \`signal\`; passing it to \`fetch\` lets you cancel the request: \`fetch\` rejects with \`signal.reason\` (an \`AbortError\` \`DOMException\` by default). For timeouts, abort with a \`TimeoutError\` reason so callers can tell a timeout from a user cancellation.

Modern runtimes provide shortcuts: \`AbortSignal.timeout(ms)\` creates a signal that aborts itself, and \`AbortSignal.any([a, b])\` combines a caller's signal with a timeout. Always clear your timer when the attempt settles, or it keeps the event loop (and in Node.js, the process) alive.`,
    },
    {
      title: "Step 4: What to retry",
      body: `Retry only failures that might succeed next time:

| Failure | Retry? |
|---|---|
| Network error (\`TypeError\` from \`fetch\`) | Yes |
| Timeout | Yes |
| \`500\`, \`502\`, \`503\`, \`504\` | Yes |
| \`429 Too Many Requests\` | Yes, after \`Retry-After\` |
| \`400\`, \`401\`, \`403\`, \`404\`, \`422\` | No: the same request will fail again |
| Caller cancelled | No |

Only retry **idempotent** requests (GET, PUT, DELETE) automatically. For POST, send an \`Idempotency-Key\` header so the server can deduplicate, or do not retry.`,
    },
    {
      title: "Step 5: Exponential backoff with jitter",
      body: `Waiting \`base × 2^n\` between attempts gives a struggling server exponentially more room; capping at \`maxDelay\` bounds the wait. Without randomness, thousands of clients that failed at the same moment retry at the same moments too. **Full jitter** picks a uniformly random delay in \`[0, cappedDelay)\`, spreading retries out. Injecting \`random\` and \`sleep\` makes this deterministic in tests: pass \`() => 0.5\` and a \`sleep\` that records delays instead of waiting.`,
    },
  ],

  syntax: {
    body: "Client API:",
    code: {
      language: "javascript",
      code: `const api = createClient({
  baseUrl: "https://api.example.com/v1",
  transport: fetch,                 // or a fake in tests
  timeoutMs: 8000,
  retries: 3, baseDelayMs: 200, maxDelayMs: 5000,
});

const users = await api.get("/users", { query: { page: 2 }, signal: controller.signal });
const created = await api.post("/users", { name: "Grace" }, { headers: { "Idempotency-Key": crypto.randomUUID() } });

try { await api.get("/users/999"); }
catch (err) { if (err instanceof HttpError && err.status === 404) showNotFound(); else throw err; }`,
    },
  },

  examples: [
    {
      id: "api-url-error",
      title: "Safe URL building and a structured error class",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `class HttpError extends Error {
  constructor(status, body) {
    super("HTTP " + status);
    this.name = "HttpError";
    this.status = status;
    this.body = body;
  }
}

function buildUrl(base, path, query = {}) {
  const url = base.replace(/\\/+$/, "") + "/" + path.replace(/^\\/+/, "");
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    for (const v of Array.isArray(value) ? value : [value]) params.append(key, String(v));
  }
  const qs = params.toString();
  return qs ? url + "?" + qs : url;
}

console.log(buildUrl("https://api.example.com/v1/", "/users", { page: 2, q: "ada lovelace", tag: ["a", "b"], skip: undefined }));
console.log(new URL("/users", "https://api.example.com/v1/").href); // the trap: /v1 is gone

const err = new HttpError(404, { error: "Not found" });
console.log(err instanceof Error, err.name, err.status, err.message, err.body);`,
      expectedOutput: `https://api.example.com/v1/users?page=2&q=ada+lovelace&tag=a&tag=b
https://api.example.com/users
true HttpError 404 HTTP 404 { error: 'Not found' }`,
      explanation: "Joining after trimming slashes keeps the `/v1` prefix whether or not the path starts with a slash. `URLSearchParams` handles encoding and repeated keys. The error subclass keeps `instanceof Error` (so stack traces and generic handlers work) while adding structured fields that UI code can branch on.",
    },
    {
      id: "api-json",
      title: "A minimal client: JSON in, JSON out, errors as HttpError",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `class HttpError extends Error {
  constructor(status, body) { super("HTTP " + status); this.name = "HttpError"; this.status = status; this.body = body; }
}

const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });

// Fake transport with fetch's signature, returning real Response objects
async function fakeTransport(url, init) {
  console.log("→", init.method, url, init.body ?? "(no body)");
  if (url.endsWith("/users/1")) return json({ id: 1, name: "Ada" });
  if (init.method === "POST") return json({ id: 2, ...JSON.parse(init.body) }, 201);
  if (init.method === "DELETE") return new Response(null, { status: 204 });
  return new Response("Not here", { status: 404, headers: { "content-type": "text/plain" } });
}

function createClient({ baseUrl, transport }) {
  async function request(method, path, body) {
    const init = { method, headers: { accept: "application/json" } };
    if (body !== undefined) {
      init.body = JSON.stringify(body);
      init.headers["content-type"] = "application/json";
    }
    const res = await transport(baseUrl + path, init);
    const isJson = (res.headers.get("content-type") ?? "").includes("application/json");
    const data = res.status === 204 ? null : isJson ? await res.json() : await res.text();
    if (!res.ok) throw new HttpError(res.status, data);
    return data;
  }
  return {
    get: (p) => request("GET", p),
    post: (p, b) => request("POST", p, b),
    delete: (p) => request("DELETE", p),
  };
}

const api = createClient({ baseUrl: "https://api.example.com", transport: fakeTransport });
console.log(await api.get("/users/1"));
console.log(await api.post("/users", { name: "Grace" }));
console.log(await api.delete("/users/2"));
try {
  await api.get("/nope");
} catch (e) {
  console.log(e.name, e.status, e.body);
}`,
      expectedOutput: `→ GET https://api.example.com/users/1 (no body)
{ id: 1, name: 'Ada' }
→ POST https://api.example.com/users {"name":"Grace"}
{ id: 2, name: 'Grace' }
→ DELETE https://api.example.com/users/2 (no body)
null
→ GET https://api.example.com/nope (no body)
HttpError 404 Not here`,
      explanation: "`Response` is available in browsers, workers and Node.js, so a fake transport can return genuine responses and the client code is exactly what runs against `fetch`. The client checks `ok` itself (fetch would resolve for the 404), parses by content type, treats 204 as `null` and turns failures into a structured `HttpError`.",
    },
    {
      id: "api-timeout",
      title: "Timeouts and caller cancellation with AbortController",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// A transport that answers after 100 ms unless aborted, like fetch does
function slowTransport(url, { signal } = {}) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve(new Response('"done"')), 100);
    signal?.addEventListener("abort", () => { clearTimeout(timer); reject(signal.reason); }, { once: true });
  });
}

async function withTimeout(transport, url, ms, outerSignal) {
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(new DOMException("Request timed out after " + ms + " ms", "TimeoutError")),
    ms,
  );
  const forward = () => controller.abort(outerSignal.reason);
  outerSignal?.addEventListener("abort", forward, { once: true });
  try {
    return await transport(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);                                   // always clean up
    outerSignal?.removeEventListener("abort", forward);
  }
}

try {
  await withTimeout(slowTransport, "/slow", 20);
} catch (e) {
  console.log(e.name + ": " + e.message);
}

const res = await withTimeout(slowTransport, "/slow", 500);
console.log("ok:", await res.json());

const user = new AbortController();
const pending = withTimeout(slowTransport, "/slow", 500, user.signal);
user.abort(new DOMException("User navigated away", "AbortError"));
try {
  await pending;
} catch (e) {
  console.log(e.name + ": " + e.message);
}`,
      expectedOutput: `TimeoutError: Request timed out after 20 ms
ok: done
AbortError: User navigated away
`,
      explanation: "Each call owns an `AbortController`. The timeout aborts it with a `TimeoutError` reason, and a caller's signal is forwarded with its own reason, so callers can distinguish *too slow* from *no longer needed* by `error.name`. The `finally` block clears the timer and removes the listener whether the attempt succeeded, failed or was aborted. In modern runtimes `AbortSignal.any([outerSignal, AbortSignal.timeout(ms)])` does the same in one line.",
    },
    {
      id: "api-backoff",
      title: "Exponential backoff with injected sleep and randomness",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `let call = 0;
async function flakyTransport() {
  call++;
  const status = call < 3 ? 503 : 200;
  console.log("attempt", call, "→", status);
  return new Response(JSON.stringify({ call }), { status, headers: { "content-type": "application/json" } });
}

async function retry(fn, { retries, baseDelayMs, maxDelayMs, random, sleep }) {
  for (let attempt = 0; ; attempt++) {
    const res = await fn();
    const retryable = res.status >= 500 || res.status === 429;
    if (res.ok || !retryable || attempt === retries) return res;
    const ceiling = Math.min(maxDelayMs, baseDelayMs * 2 ** attempt);
    await sleep(Math.round(ceiling * random()));          // full jitter
  }
}

const res = await retry(flakyTransport, {
  retries: 4,
  baseDelayMs: 100,
  maxDelayMs: 1000,
  random: () => 0.5,                                      // deterministic for the demo/tests
  sleep: async (ms) => console.log("  sleep", ms, "ms"),  // record instead of waiting
});
console.log("final:", res.status, await res.json());`,
      expectedOutput: `attempt 1 → 503
  sleep 50 ms
attempt 2 → 503
  sleep 100 ms
attempt 3 → 200
final: 200 { call: 3 }`,
      explanation: "The ceilings grow 100, 200, 400 … capped at 1000 ms, and full jitter picks a random point below the ceiling (here fixed at 50 % for readability). Because `sleep` and `random` are parameters, the test runs instantly and deterministically, yet production passes a real `setTimeout`-based sleep and `Math.random`.",
    },
    {
      id: "api-dom",
      title: "Real-world: cancelling superseded requests in a UI",
      level: "real-world",
      language: "javascript",
      code: `import { createClient, HttpError } from "./api-client.js";

const api = createClient({ baseUrl: "/api/v1", transport: fetch, timeoutMs: 8000, retries: 2 });
const results = document.querySelector("#results");
let current = null;

document.querySelector("#search").addEventListener("input", async (e) => {
  current?.abort();                                   // cancel the previous search
  const controller = (current = new AbortController());
  results.setAttribute("aria-busy", "true");
  try {
    const users = await api.get("/users", { query: { q: e.target.value }, signal: controller.signal });
    renderUsers(results, users);
  } catch (err) {
    if (err.name === "AbortError") return;           // superseded: ignore silently
    if (err.name === "TimeoutError") showToast("The server is slow, please try again.");
    else if (err instanceof HttpError && err.status === 401) location.assign("/login");
    else showToast("Something went wrong.");
  } finally {
    if (current === controller) results.removeAttribute("aria-busy");
  }
});`,
      explanation: "Browser-only code. Observable behaviour in DevTools' Network panel: typing quickly shows earlier requests as *(canceled)*, only the latest search renders, a 401 redirects to login, and a hung backend produces the timeout toast after 8 s instead of an endless spinner. Error handling branches on `name` and `HttpError.status` thanks to the structured errors.",
    },
  ],

  internals: `### How fetch abortion works

\`AbortController\` is a tiny object with a \`signal\` (an \`EventTarget\`). Calling \`abort(reason)\` sets \`signal.aborted = true\`, stores \`signal.reason\` and dispatches an \`abort\` event synchronously. \`fetch\` listens for that event: it tears down the underlying network request (closing the connection or HTTP/2 stream) and rejects its promise with \`signal.reason\`. If the signal is already aborted when \`fetch\` is called, it rejects immediately. Response body streams are also cancelled, so aborting during \`response.json()\` rejects that too.

### Timers and the event loop

A pending \`setTimeout\` is a registered task. In Node.js an active timer keeps the process alive; in browsers an uncleared timeout still fires later and may abort an unrelated reused controller if you share controllers. Clearing the timer in \`finally\` is part of correctness, not just tidiness.

### Why jitter works

If N clients fail at time *t* and all retry at \`t + 100ms\`, \`t + 300ms\`, \`t + 700ms\`, the server sees N simultaneous requests at each of those instants (synchronised spikes). Full jitter spreads each wave uniformly across the interval, so load per millisecond drops by roughly the interval length and the server can recover. Capping the delay and limiting attempts bound the user-visible latency.

### Retry-After

\`429\` and \`503\` responses may include \`Retry-After\` as seconds (\`"2"\`) or an HTTP date. The server knows its own recovery time better than your backoff formula, so honour it when present.`,

  mistakes: [
    {
      title: "Assuming fetch rejects on HTTP errors",
      explanation: "`fetch` resolves for 404 and 500; only network failures reject. Without an `ok` check, an error page or error JSON is treated as successful data.",
      wrong: { language: "javascript", code: `const user = await fetch("/api/users/9").then((r) => r.json()); // 404 body used as a user` },
      right: { language: "javascript", code: `const res = await fetch("/api/users/9");
if (!res.ok) throw new HttpError(res.status, await res.json().catch(() => null));
const user = await res.json();` },
    },
    {
      title: "Retrying everything immediately",
      explanation: "Retrying 4xx errors wastes requests that cannot succeed, and retrying instantly in a loop amplifies outages. Retry only retryable failures, with capped exponential backoff and jitter.",
      wrong: { language: "javascript", code: `for (let i = 0; i < 5; i++) { try { return await api.get(url); } catch {} }` },
      right: { language: "javascript", code: `return fetchWithRetry(transport, url, { retries: 3, baseDelayMs: 200, maxDelayMs: 5000 });` },
    },
    {
      title: "No timeout at all",
      explanation: "`fetch` waits as long as the TCP connection stays open, which can be minutes. Always bound each attempt with an abort signal.",
    },
    {
      title: "Automatically retrying non-idempotent requests",
      explanation: "If a POST times out after the server processed it, retrying creates a duplicate order or payment. Retry POST only with an `Idempotency-Key` the server honours.",
    },
    {
      title: "Leaking timers and listeners",
      explanation: "Forgetting `clearTimeout` and `removeEventListener` after each attempt leaks memory in long-lived apps and can abort the wrong request later. Use `finally`.",
    },
  ],

  bestPractices: [
    "Route every request through one client so `ok` checks, parsing, timeouts and retries are consistent.",
    "Inject the transport, `sleep` and `random` so asynchronous behaviour is deterministic in tests.",
    "Throw structured errors (`HttpError` with `status` and `body`) and distinguish `TimeoutError` from `AbortError`.",
    "Retry only network errors, timeouts, 5xx and 429; honour `Retry-After`; never auto-retry non-idempotent requests without an idempotency key.",
    "Use capped exponential backoff with full jitter and a small attempt limit.",
    "Clean up timers and abort listeners in `finally`.",
  ],

  interview: [
    {
      question: "Does `fetch` reject on a 500 response? How do you handle HTTP errors?",
      answer: "No. `fetch` resolves for any response that arrives, including 4xx and 5xx; it rejects only on network failures or abort. Check `response.ok` (or `status`) and throw a structured error yourself, typically after parsing the error body.",
      level: "intermediate",
    },
    {
      question: "How do you implement a timeout for fetch?",
      answer: "Pass an `AbortSignal` and abort it after the deadline: either an `AbortController` with `setTimeout(() => controller.abort(new DOMException(msg, \"TimeoutError\")), ms)` (clearing the timer afterwards) or `AbortSignal.timeout(ms)`. Combine it with a caller-provided signal using `AbortSignal.any`. fetch then rejects with the signal's reason and cancels the underlying request.",
      level: "intermediate",
    },
    {
      question: "Explain exponential backoff with jitter and why jitter matters.",
      answer: "After each failure, wait `base × 2^attempt` (capped) before retrying so a struggling service gets progressively more breathing room. Jitter randomises the wait (full jitter: uniform in `[0, cap)`), so many clients that failed together do not retry in synchronised waves, which would recreate the overload. Combine with a maximum number of attempts and respect `Retry-After`.",
      level: "advanced",
    },
    {
      question: "Which requests are safe to retry automatically?",
      answer: "Idempotent ones (GET, HEAD, PUT, DELETE, OPTIONS), where repeating the request has the same effect as sending it once, and only for transient failures (network errors, timeouts, 5xx, 429). POST and PATCH are retried only when the API supports idempotency keys.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "api-ex-url",
      title: "Build request URLs",
      difficulty: "easy",
      language: "javascript",
      prompt: "Implement `buildUrl(base, path, query)` that joins `base` and `path` with exactly one `/` (keeping any path prefix in `base`, such as `/v1`) and appends a query string built with `URLSearchParams`. Skip `undefined` and `null` values; arrays become repeated keys. Omit the `?` when there are no parameters. `query` is optional.",
      requirements: ["Exactly one slash between base and path", "URLSearchParams encoding", "Repeated keys for arrays", "No trailing ? when empty"],
      input: `buildUrl("https://api.example.com/v1/", "users", { page: 2, q: "ada lovelace" })`,
      expectedOutput: `"https://api.example.com/v1/users?page=2&q=ada+lovelace"`,
      starter: `function buildUrl(base, path, query) {
  return new URL(path, base).href + "?" + new URLSearchParams(query);
}
`,
      hints: [
        "Trim with `base.replace(/\\/+$/, \"\")` and `path.replace(/^\\/+/, \"\")`, then join with `/`.",
        "Loop over `Object.entries(query ?? {})` and call `params.append` for each (array) value.",
      ],
      tests: [
        { description: "basic query", call: `buildUrl("https://api.example.com/v1/", "users", { page: 2, q: "ada lovelace" })`, expected: "https://api.example.com/v1/users?page=2&q=ada+lovelace" },
        { description: "leading slash keeps /v1", call: `buildUrl("https://api.example.com/v1", "/users/42")`, expected: "https://api.example.com/v1/users/42" },
        { description: "arrays and skipped values", call: `buildUrl("https://x.dev", "items", { tag: ["a", "b"], skip: undefined, none: null })`, expected: "https://x.dev/items?tag=a&tag=b" },
        { description: "special characters are encoded", call: `buildUrl("https://x.dev/", "/s", { q: "a&b=c" })`, expected: "https://x.dev/s?q=a%26b%3Dc", hidden: true },
        { description: "empty query object", call: `buildUrl("https://x.dev", "s", {})`, expected: "https://x.dev/s", hidden: true },
      ],
      solution: `function buildUrl(base, path, query = {}) {
  const url = base.replace(/\\/+$/, "") + "/" + path.replace(/^\\/+/, "");
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null) continue;
    for (const v of Array.isArray(value) ? value : [value]) params.append(key, String(v));
  }
  const qs = params.toString();
  return qs ? url + "?" + qs : url;
}`,
      explanation: "Manual joining avoids the `new URL(\"/path\", base)` trap that discards the base path. `URLSearchParams` handles percent-encoding (including `&` and `=` inside values), and `append` creates repeated keys for arrays. Building the query separately makes it easy to omit `?` when empty.",
    },
    {
      kind: "code",
      id: "api-ex-json",
      title: "requestJson: parse responses and raise HttpError",
      difficulty: "medium",
      language: "javascript",
      prompt: `Using the provided \`HttpError\` and \`makeTransport\`, implement \`async requestJson(transport, url, options = {})\`:

- Call \`transport(url, init)\` where \`init\` has \`method\` (default \`"GET"\`) and, if \`options.body\` is defined, \`body: JSON.stringify(options.body)\` and a \`content-type: application/json\` header.
- \`204\` → resolve \`null\`. Other 2xx → resolve the parsed JSON body.
- Non-2xx → reject with \`new HttpError(status, parsedBody)\` (use \`null\` if the body cannot be parsed).
- Transport rejections (network errors) propagate unchanged.`,
      requirements: ["Check response.ok", "204 resolves null", "HttpError with status and body", "JSON request bodies"],
      input: `requestJson(makeTransport([{ status: 200, body: { id: 1 } }]), "/u/1")`,
      expectedOutput: "{ id: 1 }",
      starter: `${HELPERS_SRC}

async function requestJson(transport, url, options = {}) {
  const res = await transport(url, options);
  return res.json();
}
`,
      hints: [
        "After `await transport(...)`, branch on `res.status === 204` and `res.ok`.",
        "For errors, parse with `await res.json().catch(() => null)` so a broken body still produces an HttpError.",
        "Build `init.headers` only when there is a body.",
      ],
      tests: [
        { description: "200 resolves parsed JSON", call: `requestJson(makeTransport([{ status: 200, body: { id: 1 } }]), "/u/1")`, expected: { id: 1 } },
        { description: "204 resolves null", call: `requestJson(makeTransport([{ status: 204 }]), "/u/1", { method: "DELETE" })`, expected: null },
        { description: "404 rejects with HttpError", call: `requestJson(makeTransport([{ status: 404, body: { error: "nope" } }]), "/u/9").then((v) => ["resolved", v], (e) => [e.name, e instanceof HttpError, e.status, e.body])`, expected: ["HttpError", true, 404, { error: "nope" }] },
        { description: "sends a JSON body with method and header", call: `(async () => { let seen; const t = (url, init) => { seen = init; return Promise.resolve(new Response('{"ok":true}', { status: 201 })); }; const out = await requestJson(t, "/u", { method: "POST", body: { name: "Ada" } }); return [out, seen.method, seen.body, seen.headers["content-type"]]; })()`, expected: [{ ok: true }, "POST", "{\"name\":\"Ada\"}", "application/json"] },
        { description: "network errors propagate", call: `requestJson(makeTransport([{ error: true }]), "/u").then(() => "resolved", (e) => e.name + ": " + e.message)`, expected: "TypeError: Failed to fetch", hidden: true },
        { description: "unparseable error body becomes null", call: `requestJson(() => Promise.resolve(new Response("<html>oops</html>", { status: 502 })), "/u").then(() => "resolved", (e) => [e.status, e.body])`, expected: [502, null], hidden: true },
        { description: "default method is GET", call: `(async () => { let m; await requestJson((u, init) => { m = init.method; return Promise.resolve(new Response("1")); }, "/x"); return m; })()`, expected: "GET", hidden: true },
      ],
      solution: `${HELPERS_SRC}

async function requestJson(transport, url, options = {}) {
  const init = { method: options.method ?? "GET" };
  if (options.body !== undefined) {
    init.body = JSON.stringify(options.body);
    init.headers = { "content-type": "application/json" };
  }
  const res = await transport(url, init);
  if (res.status === 204) return null;
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new HttpError(res.status, body);
  }
  return res.json();
}`,
      explanation: "The function turns fetch's \"resolve for every response\" behaviour into \"resolve with data or reject with a structured error\". Parsing the error body defensively matters because proxies and load balancers often return HTML error pages. Network errors are not caught, so callers still see the original `TypeError` and the retry layer can classify it.",
    },
    {
      kind: "code",
      id: "api-ex-retry",
      title: "fetchWithRetry: timeouts, backoff, jitter and Retry-After",
      difficulty: "expert",
      language: "javascript",
      prompt: `Using the provided helpers, implement \`async fetchWithRetry(transport, url, options)\` with options \`{ retries = 3, baseDelayMs = 200, maxDelayMs = 5000, timeoutMs = 10000, sleep, random }\` (defaults for \`sleep\`: a \`setTimeout\` promise; for \`random\`: \`Math.random\`).

- Make up to \`retries + 1\` attempts. Each attempt gets its own \`AbortController\`, passed as \`init.signal\`; after \`timeoutMs\` abort it with \`new DOMException("Request timed out", "TimeoutError")\`. Clear the timer when the attempt settles.
- \`res.ok\` → resolve \`await res.json()\`.
- Status \`429\` or \`>= 500\`, transport rejections and timeouts are **retryable**. Any other status → reject immediately with \`new HttpError(status, parsedBodyOrNull)\`.
- Before retry *n* (n = 1, 2, …) call \`await sleep(delay)\` with \`delay = Math.min(maxDelayMs, baseDelayMs * 2 ** (n - 1)) * random()\`, **except** when the previous failure was a 429 with a \`retry-after\` header (seconds): then \`delay = seconds * 1000\`.
- When attempts are exhausted, reject with the last error (an \`HttpError\` for HTTP failures, otherwise the original error).`,
      requirements: ["Per-attempt AbortController timeout", "Correct retry classification", "Capped exponential backoff with injected random/sleep", "Retry-After for 429", "Rejects with the last error"],
      input: "see tests",
      expectedOutput: "[{ ok: true }, [50, 100], 3]",
      starter: `${HELPERS_SRC}

async function fetchWithRetry(transport, url, options = {}) {
  const res = await transport(url);
  return res.json();
}
`,
      hints: [
        "Loop `for (let attempt = 0; attempt <= retries; attempt++)`, sleeping at the top when `attempt > 0`.",
        "Inside the loop: create the controller and timer, `try { … } catch (err) { … } finally { clearTimeout(timer) }`.",
        "Throw a non-retryable `HttpError` from the `try`, and rethrow it from the `catch` when `!(status === 429 || status >= 500)`; otherwise store it as `lastError`.",
        "Store the Retry-After delay on the error object (e.g. `error.retryAfterMs`) so the next iteration can use it.",
      ],
      tests: [
        { description: "retries 503s with backoff, then succeeds", call: `(async () => { const t = makeTransport([{ status: 503 }, { status: 503 }, { status: 200, body: { ok: true } }]); const delays = []; const data = await fetchWithRetry(t, "https://x/api", { retries: 3, baseDelayMs: 100, maxDelayMs: 1000, timeoutMs: 50, sleep: async (ms) => { delays.push(ms); }, random: () => 0.5 }); return [data, delays, t.calls]; })()`, expected: [{ ok: true }, [50, 100], 3] },
        { description: "404 is not retried", call: `(async () => { const t = makeTransport([{ status: 404, body: { error: "nope" } }, { status: 200 }]); try { await fetchWithRetry(t, "/x", { retries: 3, sleep: async () => {}, random: () => 0 }); return "resolved"; } catch (e) { return [e.name, e.status, e.body, t.calls]; } })()`, expected: ["HttpError", 404, { error: "nope" }, 1] },
        { description: "gives up after retries with the last HttpError", call: `(async () => { const t = makeTransport([{ status: 500 }]); try { await fetchWithRetry(t, "/x", { retries: 2, sleep: async () => {}, random: () => 0 }); return "resolved"; } catch (e) { return [e.name, e.status, t.calls]; } })()`, expected: ["HttpError", 500, 3] },
        { description: "network error is retried", call: `(async () => { const t = makeTransport([{ error: true }, { status: 200, body: [1] }]); const data = await fetchWithRetry(t, "/x", { sleep: async () => {}, random: () => 0 }); return [data, t.calls]; })()`, expected: [[1], 2] },
        { description: "a hung attempt times out and is retried", call: `(async () => { const t = makeTransport([{ hang: true }, { status: 200, body: "late ok" }]); const data = await fetchWithRetry(t, "/x", { timeoutMs: 20, sleep: async () => {}, random: () => 0 }); return [data, t.calls, t.aborted]; })()`, expected: ["late ok", 2, 1] },
        { description: "429 honours Retry-After", call: `(async () => { const t = makeTransport([{ status: 429, headers: { "retry-after": "2" } }, { status: 200, body: 1 }]); const delays = []; await fetchWithRetry(t, "/x", { sleep: async (ms) => { delays.push(ms); }, random: () => 0.5 }); return delays; })()`, expected: [2000], hidden: true },
        { description: "delay is capped at maxDelayMs", call: `(async () => { const t = makeTransport([{ status: 503 }, { status: 503 }, { status: 503 }, { status: 503 }, { status: 503 }, { status: 200, body: 1 }]); const delays = []; await fetchWithRetry(t, "/x", { retries: 5, baseDelayMs: 100, maxDelayMs: 300, sleep: async (ms) => { delays.push(ms); }, random: () => 1 }); return delays; })()`, expected: [100, 200, 300, 300, 300], hidden: true },
        { description: "repeated timeouts reject with TimeoutError", call: `(async () => { const t = makeTransport([{ hang: true }]); try { await fetchWithRetry(t, "/x", { retries: 1, timeoutMs: 10, sleep: async () => {}, random: () => 0 }); return "resolved"; } catch (e) { return [e.name, t.calls]; } })()`, expected: ["TimeoutError", 2], hidden: true },
      ],
      solution: `${HELPERS_SRC}

const isRetryableStatus = (status) => status === 429 || status >= 500;

async function fetchWithRetry(transport, url, options = {}) {
  const {
    retries = 3,
    baseDelayMs = 200,
    maxDelayMs = 5000,
    timeoutMs = 10000,
    sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    random = Math.random,
  } = options;

  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt > 0) {
      const backoff = Math.min(maxDelayMs, baseDelayMs * 2 ** (attempt - 1)) * random();
      await sleep(lastError?.retryAfterMs ?? backoff);
    }

    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(new DOMException("Request timed out", "TimeoutError")),
      timeoutMs,
    );
    try {
      const res = await transport(url, { signal: controller.signal });
      if (res.ok) return await res.json();
      const error = new HttpError(res.status, await res.json().catch(() => null));
      if (res.status === 429 && res.headers.has("retry-after")) {
        const seconds = Number(res.headers.get("retry-after"));
        if (Number.isFinite(seconds)) error.retryAfterMs = seconds * 1000;
      }
      throw error;
    } catch (err) {
      if (err instanceof HttpError && !isRetryableStatus(err.status)) throw err;
      lastError = err;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError;
}`,
      explanation: "Each attempt is isolated: its own controller, its own timer, cleaned up in `finally`, so a late timer can never abort a later attempt. All failures funnel into one `catch`, where the only non-retryable case (an `HttpError` with a 4xx other than 429) is rethrown immediately; everything else becomes `lastError`. The backoff uses `attempt - 1` so the first retry waits up to `baseDelayMs`, and `Retry-After` overrides the formula because the server knows best. With `sleep` and `random` injected, the tests verify exact delays without waiting.",
    },
  ],

  quiz: [
    {
      id: "api-q-fetch404",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "The server responds 404 with a JSON body. What does this log?",
      code: { language: "javascript", code: `fetch("/api/users/9")
  .then(() => console.log("then"))
  .catch(() => console.log("catch"));` },
      options: ["then", "catch", "then, then catch", "Nothing"],
      answer: 0,
      optionNotes: [null, "fetch only rejects on network failure or abort, not on HTTP error statuses.", "Only one handler runs.", "The promise does settle."],
      explanation: "A 404 is a successful HTTP exchange, so `fetch` resolves. You must check `response.ok`.",
    },
    {
      id: "api-q-retryable",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which failures should a GET request retry automatically? (Select all that apply)",
      options: ["503 Service Unavailable", "401 Unauthorized", "Network error (TypeError)", "429 Too Many Requests", "422 Unprocessable Content"],
      answers: [0, 2, 3],
      explanation: "Transient failures (5xx, network errors, rate limiting) may succeed later. 401 and 422 describe a problem with the request itself and will fail identically.",
    },
    {
      id: "api-q-jitter",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What problem does adding jitter to exponential backoff solve?",
      options: ["It makes each retry faster", "It prevents many clients from retrying in synchronised waves", "It guarantees the request eventually succeeds", "It makes retries idempotent"],
      answer: 1,
      explanation: "Clients that failed together would otherwise retry at identical times, re-creating the spike that caused the failure. Randomising delays spreads the load.",
    },
    {
      id: "api-q-abort",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "When an `AbortController` is aborted with a reason, `fetch` rejects with that reason.",
      answer: true,
      explanation: "`fetch` rejects with `signal.reason`. Without an explicit reason it is a `DOMException` named `AbortError`; `AbortSignal.timeout` uses a `TimeoutError`.",
    },
    {
      id: "api-q-url",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "Requests unexpectedly hit `https://api.example.com/users` instead of `/v1/users`. Which line is responsible?",
      code: { language: "javascript", code: `const base = "https://api.example.com/v1/";
const url = new URL("/users", base);
url.searchParams.set("page", "2");` },
      options: ["`base` should not end with a slash", "`new URL(\"/users\", base)` resolves an absolute path, replacing `/v1/`", "`searchParams.set` resets the path", "URL objects cannot have query strings"],
      answer: 1,
      explanation: "URL resolution follows browser link rules: a path starting with `/` is root-relative. Use `new URL(\"users\", base)` (relative, with base ending in `/`) or join strings explicitly.",
    },
  ],

  recap: [
    "Inject the transport (fetch in production, a fake returning real `Response` objects in tests).",
    "Check `response.ok`; treat 204 as null; throw a structured `HttpError` with status and body.",
    "Bound every attempt with an `AbortController` timeout and clean up timers and listeners in `finally`.",
    "Retry only network errors, timeouts, 5xx and 429; never other 4xx; be careful with non-idempotent methods.",
    "Use capped exponential backoff with full jitter and honour `Retry-After`.",
    "Injecting `sleep` and `random` makes retry logic deterministic and fast to test.",
  ],

  flashcards: [
    { id: "api-fc-ok", kind: "mistake", front: "Does `fetch` reject on HTTP 500?", back: "No. It resolves; check `response.ok`. It rejects only on network failure or abort." },
    { id: "api-fc-abort", kind: "syntax", front: "Abort a request with a timeout reason?", back: "`controller.abort(new DOMException(\"Request timed out\", \"TimeoutError\"))`, or `AbortSignal.timeout(ms)`." },
    { id: "api-fc-backoff", kind: "definition", front: "Full-jitter backoff formula?", back: "`delay = random() * min(maxDelay, base * 2 ** attempt)`" },
    { id: "api-fc-idem", kind: "concept", front: "Idempotent request?", back: "Repeating it has the same effect as sending it once (GET, PUT, DELETE). Safe to retry automatically." },
  ],

  references: [
    { label: "MDN: Using the Fetch API", url: "https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch" },
    { label: "MDN: AbortController", url: "https://developer.mozilla.org/en-US/docs/Web/API/AbortController" },
    { label: "MDN: AbortSignal.timeout()", url: "https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/timeout_static" },
    { label: "MDN: Retry-After header", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Retry-After" },
    { label: "AWS Architecture Blog: Exponential Backoff and Jitter", url: "https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/" },
  ],
};

export default apiClient;
