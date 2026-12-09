import type { Lesson } from "@/types/content";

const fetchAndAbortController: Lesson = {
  slug: "fetch-and-abortcontroller",
  title: "The Fetch API and AbortController: Requests, Errors, Timeouts and Cancellation",
  level: "intermediate",
  minutes: 40,
  summary: "Make HTTP requests with fetch, handle HTTP and network errors correctly, and cancel requests with AbortController, timeouts and combined signals.",
  objectives: [
    "Make GET and POST requests with fetch and read JSON, text and headers",
    "Distinguish network failures (rejections) from HTTP error statuses (resolved responses)",
    "Cancel requests with AbortController and add timeouts with AbortSignal.timeout",
    "Prevent race conditions in search-as-you-type by aborting stale requests",
  ],
  keyConcepts: ["fetch()", "Response.ok", "response.json()", "Request options", "AbortController", "AbortSignal", "AbortSignal.timeout", "AbortSignal.any", "Race conditions", "CORS"],

  what: `**\`fetch(url, options)\`** is the browser's (and Node.js 18+'s) promise-based API for HTTP requests. It returns a **promise of a \`Response\`** object as soon as the response **headers** arrive. Reading the body is a second asynchronous step: \`await response.json()\`, \`.text()\`, \`.blob()\` or streaming via \`response.body\`.

**\`AbortController\`** is a general cancellation mechanism. A controller owns an **\`AbortSignal\`**; you pass the signal to an API (\`fetch\`, \`addEventListener\`, many Node.js APIs), and calling \`controller.abort()\` tells that API to stop. \`AbortSignal.timeout(ms)\` creates a signal that aborts itself after a delay, and \`AbortSignal.any([...])\` combines several signals.`,

  why: `Almost every web app talks to an API, and the failure modes are where bugs hide:

- \`fetch\` **does not reject on 404 or 500**. Code that only uses \`try/catch\` treats an error page as success and then crashes on \`undefined\` data.
- A request with no timeout can hang for minutes on a bad mobile network, leaving a spinner forever.
- In search-as-you-type, responses can arrive **out of order**: the results for "re" can overwrite those for "react". Aborting the previous request fixes this and saves bandwidth.
- When a user navigates away from a view, in-flight requests should be cancelled so they do not update unmounted UI or waste server capacity.`,

  how: `1. \`fetch\` builds a \`Request\` (method, headers, body, credentials mode, signal) and hands it to the browser's network stack, which runs **outside** the JavaScript thread.
2. The returned promise **resolves** when the response status line and headers arrive, **whatever the status code**. It **rejects** with a \`TypeError\` only when no response is received: DNS failure, offline, connection reset, or a CORS failure.
3. The body is a stream. \`response.json()\` reads it to the end and parses it, returning another promise that rejects if the JSON is invalid. A body can be read **once** (\`response.clone()\` if you need it twice).
4. If the request's \`signal\` aborts at any point (before headers or while streaming the body), the network request is cancelled and the pending promise rejects with the signal's \`reason\`: a \`DOMException\` named \`"AbortError"\` for \`abort()\`, or \`"TimeoutError"\` for \`AbortSignal.timeout\`.`,

  subtopics: [
    {
      title: "Fetch API basics",
      body: `A GET is just \`fetch(url)\`. For other methods pass an options object: \`method\`, \`headers\`, \`body\` (string, \`FormData\`, \`URLSearchParams\`, \`Blob\`), \`credentials\` (\`"same-origin"\` default, \`"include"\` to send cookies cross-origin), \`cache\`, \`signal\`.

When sending JSON, stringify the body **and** set \`Content-Type: application/json\`. When sending \`FormData\`, do **not** set \`Content-Type\` yourself: the browser adds the multipart boundary. Build query strings with \`URL\`/\`URLSearchParams\` so values are encoded correctly.`,
      code: {
        language: "javascript",
        code: `const url = new URL("/api/products", location.origin);
url.searchParams.set("q", "coffee & tea");   // encoded as q=coffee+%26+tea
url.searchParams.set("page", "2");

const res = await fetch(url);
const created = await fetch("/api/orders", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ productId: 7, quantity: 2 }),
});`,
      },
    },
    {
      title: "HTTP errors vs network errors",
      body: `Check \`response.ok\` (true for status 200–299) or \`response.status\` explicitly. A robust helper throws a custom error carrying the status and parsed body, so callers can tell "not found" from "server down" from "offline".

Also handle: \`204 No Content\` (calling \`.json()\` throws because the body is empty), non-JSON error pages from proxies (check \`content-type\`), and \`TypeError\` rejections (network/CORS). CORS failures are deliberately opaque: JavaScript only sees a generic \`TypeError\`; the details are in the DevTools console.`,
    },
    {
      title: "AbortController and AbortSignal",
      body: `\`const controller = new AbortController()\` creates a controller and \`controller.signal\`. Pass the signal to as many operations as you like; \`controller.abort(reason?)\` cancels them all. A signal can only abort once; create a new controller for each new operation.

On a signal: \`signal.aborted\` (boolean), \`signal.reason\` (why), \`signal.throwIfAborted()\` (throws the reason if aborted; useful between steps of your own async functions), and an \`abort\` event. Your own async APIs should accept a \`signal\` option and honour it the same way \`fetch\` does.`,
      code: {
        language: "javascript",
        code: `const controller = new AbortController();
cancelButton.addEventListener("click", () => controller.abort());

try {
  const res = await fetch("/api/report", { signal: controller.signal });
  render(await res.json());
} catch (err) {
  if (err.name === "AbortError") return; // user cancelled: not an error to report
  throw err;
}`,
      },
    },
    {
      title: "Timeouts and combining signals",
      body: `\`fetch\` has no \`timeout\` option. Use \`AbortSignal.timeout(ms)\`, which aborts with a \`TimeoutError\` \`DOMException\` (so you can tell a timeout from a user cancel). To support both a timeout and a user cancel, combine them with \`AbortSignal.any([userSignal, AbortSignal.timeout(5000)])\` (Baseline since 2024; Node.js 20.3+). Before \`AbortSignal.any\` existed, you had to forward one signal's \`abort\` event to a second controller manually.

A timeout covers the **whole** operation including reading the body, as long as the same signal is used for the request.`,
    },
  ],

  syntax: {
    body: "A typical JSON request with status checking and a timeout:",
    code: {
      language: "javascript",
      code: `async function getJson(url, { signal } = {}) {
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.any([signal ?? new AbortController().signal, AbortSignal.timeout(8000)]),
  });
  if (!res.ok) throw new Error(\`HTTP \${res.status} for \${url}\`);
  return res.status === 204 ? null : res.json();
}`,
    },
  },

  examples: [
    {
      id: "ok-check",
      title: "fetch resolves on 404: always check response.ok",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// The sandbox has no network, so this fake behaves like fetch:
// it RESOLVES with a response for any HTTP status.
const routes = {
  "/api/users/1": { status: 200, body: { id: 1, name: "Ada" } },
  "/api/users/99": { status: 404, body: { error: "Not found" } },
};
async function fakeFetch(url) {
  await new Promise((r) => setTimeout(r, 5));
  const route = routes[url];
  if (!route) throw new TypeError("Failed to fetch"); // network-level failure
  return {
    status: route.status,
    ok: route.status >= 200 && route.status < 300,
    json: async () => route.body,
  };
}

async function naive(url) {
  const res = await fakeFetch(url);
  const user = await res.json();
  return user.name;
}

async function robust(url) {
  const res = await fakeFetch(url);
  if (!res.ok) throw new Error("HTTP " + res.status);
  return (await res.json()).name;
}

console.log(await naive("/api/users/1"));
console.log(await naive("/api/users/99"));                 // no error, just undefined
console.log(await robust("/api/users/99").catch((e) => e.message));
console.log(await robust("/offline").catch((e) => e.name + ": " + e.message));`,
      expectedOutput: `Ada
undefined
HTTP 404
TypeError: Failed to fetch`,
      explanation: "The naive version never notices the 404: the promise resolved, so `try/catch` would not help either. The robust version turns non-2xx statuses into errors. A true network failure is the only case where `fetch` itself rejects, and it does so with a `TypeError`.",
    },
    {
      id: "abort-basic",
      title: "Aborting an in-flight request",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// A fake fetch that honours AbortSignal exactly like the real one.
function fakeFetch(url, { signal } = {}) {
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted();
    const timer = setTimeout(() => resolve({ ok: true, json: async () => ({ url }) }), 30);
    signal?.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(signal.reason);
    }, { once: true });
  });
}

const controller = new AbortController();
const pending = fakeFetch("/api/slow", { signal: controller.signal });
setTimeout(() => controller.abort(), 10);

try {
  await pending;
  console.log("finished");
} catch (err) {
  console.log(err.name, err instanceof DOMException);
  console.log("signal.aborted:", controller.signal.aborted);
}

// Aborting with a custom reason
const c2 = new AbortController();
c2.abort(new Error("user navigated away"));
await fakeFetch("/api/x", { signal: c2.signal }).catch((e) => console.log(e.message));`,
      expectedOutput: `AbortError true
signal.aborted: true
user navigated away`,
      explanation: "`abort()` without arguments sets `signal.reason` to a `DOMException` named `AbortError`, and APIs reject with that reason. If the signal is already aborted, a well-behaved API rejects immediately (`throwIfAborted`). Passing a reason to `abort(reason)` makes that value the rejection, which is useful for logging why something was cancelled.",
    },
    {
      id: "latest-only",
      title: "Out-of-order responses and the abort-previous pattern",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Shorter queries are slower here, so responses arrive out of order.
function search(query, { signal } = {}) {
  const delay = { r: 40, re: 30, rea: 20, react: 5 }[query];
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => resolve("results for " + query), delay);
    signal?.addEventListener("abort", () => { clearTimeout(t); reject(signal.reason); });
  });
}

// Naive: every response updates the UI when it lands
let naiveUi = "";
await Promise.all(["r", "re", "rea", "react"].map((q) => search(q).then((r) => (naiveUi = r))));
console.log("naive shows:", naiveUi);

// Abort the previous request on each keystroke
let controller = null;
let ui = "";
const typed = [];
for (const q of ["r", "re", "rea", "react"]) {
  controller?.abort();
  controller = new AbortController();
  typed.push(
    search(q, { signal: controller.signal })
      .then((r) => (ui = r))
      .catch((e) => { if (e.name !== "AbortError") throw e; }),
  );
}
await Promise.all(typed);
console.log("with abort shows:", ui);`,
      expectedOutput: `naive shows: results for r
with abort shows: results for react`,
      explanation: "Without cancellation, the slowest response (for `r`) arrives last and overwrites the correct results for `react`. Aborting the previous request each time guarantees only the latest query can update the UI, and stale requests stop consuming bandwidth. In a real app the queries come from `input` events, usually also debounced.",
    },
    {
      id: "api-client",
      title: "Real-world: a small API client with timeout, cancel and typed errors",
      level: "real-world",
      language: "javascript",
      code: `export class HttpError extends Error {
  constructor(response, body) {
    super(\`HTTP \${response.status} \${response.statusText}\`);
    this.name = "HttpError";
    this.status = response.status;
    this.body = body;
  }
}

export async function api(path, { method = "GET", body, signal, timeoutMs = 10_000 } = {}) {
  const signals = [AbortSignal.timeout(timeoutMs)];
  if (signal) signals.push(signal);

  const res = await fetch(new URL(path, "https://api.example.com"), {
    method,
    headers: {
      Accept: "application/json",
      ...(body !== undefined && { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: "include",
    signal: AbortSignal.any(signals),
  });

  const isJson = res.headers.get("content-type")?.includes("application/json");
  const data = res.status === 204 ? null : isJson ? await res.json() : await res.text();
  if (!res.ok) throw new HttpError(res, data);
  return data;
}

// Usage
try {
  const order = await api("/orders", { method: "POST", body: { sku: "A1" }, timeoutMs: 5000 });
} catch (err) {
  if (err.name === "TimeoutError") showToast("The server is taking too long.");
  else if (err.name === "AbortError") { /* user cancelled: ignore */ }
  else if (err instanceof HttpError && err.status === 422) showErrors(err.body.errors);
  else if (err instanceof TypeError) showToast("You appear to be offline.");
  else throw err;
}`,
      explanation: "One wrapper encodes all the rules: JSON headers only when there is a body, a default timeout combined with an optional caller signal, safe handling of 204 and non-JSON error pages, and an `HttpError` carrying the status and body. Callers can then branch on error type: timeout, user cancel, validation error, offline.",
    },
  ],

  internals: `### Where the request actually runs
\`fetch\` is a host API. In Chrome the request is sent to the **network service** (a separate process). Your JavaScript thread is free while it waits; when headers arrive, a task is queued to resolve the promise, and the promise reactions run as **microtasks** afterwards.

### The Fetch Standard's response types
Responses have a *type*: \`basic\` (same-origin), \`cors\` (cross-origin, CORS-allowed headers only), \`opaque\` (from \`mode: "no-cors"\`: status 0, no readable body) and \`error\`. A failed CORS check produces a network error, which is why it surfaces only as \`TypeError: Failed to fetch\`.

### How abort propagates
An \`AbortSignal\` is an \`EventTarget\`. \`fetch\` registers an abort algorithm on it: when the signal fires, the fetch is terminated, the network connection for that request is cancelled, and every pending promise (the \`fetch\` promise or an in-progress \`.json()\` read) rejects with \`signal.reason\`. \`AbortSignal.any\` returns a *dependent signal* that aborts as soon as any source does and takes that source's reason.

> [!NOTE]
> Aborting does not guarantee the server did not process the request. A POST may have been fully received before you cancelled. Use idempotency keys for operations that must not run twice.`,

  mistakes: [
    {
      title: "Assuming fetch rejects on HTTP errors",
      explanation: "A 404 or 500 resolves normally. Without an `ok` check, error responses are treated as data.",
      wrong: { language: "javascript", code: `try {\n  const user = await (await fetch("/api/me")).json();\n  render(user.name);\n} catch {\n  showError(); // never runs for 401/500\n}` },
      right: { language: "javascript", code: `const res = await fetch("/api/me");\nif (!res.ok) throw new Error("HTTP " + res.status);\nrender((await res.json()).name);` },
    },
    {
      title: "Reporting AbortError as a failure",
      explanation: "A user cancel or a superseded search is expected. Logging it as an error floods monitoring and shows users bogus error toasts. Check `err.name === \"AbortError\"` and ignore it.",
    },
    {
      title: "Reusing an aborted controller",
      explanation: "A signal aborts once and stays aborted. Passing an already-aborted signal to a new request rejects immediately. Create a new `AbortController` per operation.",
      wrong: { language: "javascript", code: `const controller = new AbortController();\nfunction load() {\n  controller.abort();\n  return fetch(url, { signal: controller.signal }); // always aborted\n}` },
      right: { language: "javascript", code: `let controller;\nfunction load() {\n  controller?.abort();\n  controller = new AbortController();\n  return fetch(url, { signal: controller.signal });\n}` },
    },
    {
      title: "Setting Content-Type manually for FormData",
      explanation: "Multipart bodies need a `boundary` parameter that only the browser knows. Setting `Content-Type: multipart/form-data` yourself omits it, and the server cannot parse the body. Let fetch set the header.",
    },
  ],

  bestPractices: [
    "Centralise fetch in one client function that checks `res.ok`, parses safely and throws typed errors.",
    "Give every request a timeout with `AbortSignal.timeout`, combined with caller signals via `AbortSignal.any`.",
    "Abort stale requests (search, navigation, unmounting components) and ignore `AbortError` in handlers.",
    "Build URLs with `URL` and `URLSearchParams`, never by string concatenation of user input.",
    "Accept a `signal` option in your own async functions and call `signal.throwIfAborted()` between steps.",
    "Use idempotency keys for retried or cancellable mutations.",
  ],

  interview: [
    {
      question: "When does the promise returned by fetch reject?",
      answer: "Only when there is no HTTP response: network failure, DNS error, CORS rejection, an invalid request, or an abort via its signal. Any HTTP status, including 404 and 500, resolves the promise; you must check `response.ok` or `response.status`.",
      level: "beginner",
    },
    {
      question: "How do you implement a timeout for fetch?",
      answer: "Pass `signal: AbortSignal.timeout(ms)`; the request is aborted with a `TimeoutError` DOMException when the time elapses. To also allow manual cancellation, combine signals with `AbortSignal.any([controller.signal, AbortSignal.timeout(ms)])`. Historically this was done with `setTimeout(() => controller.abort(), ms)` and clearing the timer on completion.",
      level: "intermediate",
    },
    {
      question: "How would you prevent stale results in a search-as-you-type input?",
      answer: "Keep a reference to the current request's AbortController; on each new query abort the previous one and create a new controller. Ignore AbortError in the catch. Optionally debounce input and track a request id so only the latest response updates state, which also protects against APIs that cannot be aborted.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "fetch-json-timeout",
      title: "fetchJson with status checks and a timeout",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `async function fetchJson(fetchFn, url, timeoutMs)`. Call `fetchFn(url, { signal })` with a signal that aborts after `timeoutMs` using reason `new Error(\"Timeout after <timeoutMs>ms\")` (build the controller and timer yourself so it works with any fetch-like function). If the response is not `ok`, throw an `Error` with message `\"HTTP <status>\"`. Otherwise return `await response.json()`. Always clear the timer.",
      requirements: ["Pass an AbortSignal to fetchFn", "Abort with an Error whose message is `Timeout after <ms>ms`", "Throw `HTTP <status>` for non-ok responses", "Clear the timer in a finally block"],
      input: "fetchJson(slowFetch, '/x', 10)",
      expectedOutput: "rejects with 'Timeout after 10ms'",
      starter: `async function fetchJson(fetchFn, url, timeoutMs) {
  const response = await fetchFn(url);
  return response.json();
}
`,
      hints: [
        "Create `const controller = new AbortController()` and `setTimeout(() => controller.abort(new Error(...)), timeoutMs)`.",
        "Put the await and checks inside `try { ... } finally { clearTimeout(timer); }`.",
      ],
      tests: [
        {
          description: "returns parsed JSON for ok responses",
          call: `fetchJson(async () => ({ ok: true, status: 200, json: async () => ({ id: 1 }) }), "/a", 50)`,
          expected: { id: 1 },
        },
        {
          description: "throws HTTP status for non-ok",
          call: `fetchJson(async () => ({ ok: false, status: 503, json: async () => ({}) }), "/a", 50).catch((e) => e.message)`,
          expected: "HTTP 503",
        },
        {
          description: "times out slow requests",
          call: `fetchJson((url, { signal }) => new Promise((resolve, reject) => { const t = setTimeout(() => resolve({ ok: true, status: 200, json: async () => 1 }), 200); signal.addEventListener("abort", () => { clearTimeout(t); reject(signal.reason); }); }), "/slow", 10).catch((e) => e.message)`,
          expected: "Timeout after 10ms",
        },
        {
          description: "passes the url and a signal",
          call: `(async () => { let seen; await fetchJson(async (url, opts) => { seen = [url, opts.signal instanceof AbortSignal]; return { ok: true, status: 200, json: async () => null }; }, "/check", 50); return seen; })()`,
          expected: ["/check", true],
          hidden: true,
        },
      ],
      solution: `async function fetchJson(fetchFn, url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(new Error("Timeout after " + timeoutMs + "ms")),
    timeoutMs,
  );
  try {
    const response = await fetchFn(url, { signal: controller.signal });
    if (!response.ok) throw new Error("HTTP " + response.status);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}`,
      explanation: "The controller's signal is handed to the fetch function, which rejects with `signal.reason` when the timer fires. `return await` inside `try` matters: it keeps the body read inside the timeout window and makes `finally` run after parsing. Clearing the timer prevents a stray abort (and keeps Node processes from staying alive). In browsers, `AbortSignal.timeout(ms)` does the controller-and-timer part for you.",
    },
    {
      kind: "code",
      id: "latest-search",
      title: "Cancel-previous search client",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write `createSearch(searchFn)` returning a function `search(query)`. Each call must abort the previous in-flight call's signal, then call `searchFn(query, { signal })`. `search` resolves to the results, or to `null` if that call was **superseded** (aborted). Other errors must still reject.",
      requirements: ["One AbortController per call", "Abort the previous call before starting a new one", "Superseded calls resolve to null", "Non-abort errors propagate"],
      input: "const s = createSearch(api); s('r'); s('re');",
      expectedOutput: "first resolves null, second resolves 'results:re'",
      starter: `function createSearch(searchFn) {
  return function search(query) {
    return searchFn(query, {});
  };
}
`,
      hints: [
        "Keep `let current = null;` in the closure; on each call do `current?.abort(); current = new AbortController();`.",
        "Catch errors and check `controller.signal.aborted` (more reliable than the error name) to return null.",
      ],
      tests: [
        {
          description: "only the latest query resolves with results",
          call: `(async () => { const api = (q, { signal }) => new Promise((res, rej) => { const t = setTimeout(() => res("results:" + q), 20); signal.addEventListener("abort", () => { clearTimeout(t); rej(signal.reason); }); }); const search = createSearch(api); return Promise.all([search("r"), search("re")]); })()`,
          expected: [null, "results:re"],
        },
        {
          description: "sequential calls both resolve",
          call: `(async () => { const api = async (q) => q.toUpperCase(); const search = createSearch(api); const a = await search("a"); const b = await search("b"); return [a, b]; })()`,
          expected: ["A", "B"],
        },
        {
          description: "real errors still reject",
          call: `(async () => { const search = createSearch(async () => { throw new Error("500"); }); return search("x").then(() => "resolved", (e) => e.message); })()`,
          expected: "500",
        },
        {
          description: "three rapid calls: only the last wins",
          call: `(async () => { const api = (q, { signal }) => new Promise((res, rej) => { const t = setTimeout(() => res(q), 10); signal.addEventListener("abort", () => { clearTimeout(t); rej(new DOMException("aborted", "AbortError")); }); }); const s = createSearch(api); return Promise.all([s(1), s(2), s(3)]); })()`,
          expected: [null, null, 3],
          hidden: true,
        },
      ],
      solution: `function createSearch(searchFn) {
  let current = null;
  return async function search(query) {
    current?.abort();
    const controller = new AbortController();
    current = controller;
    try {
      return await searchFn(query, { signal: controller.signal });
    } catch (err) {
      if (controller.signal.aborted) return null; // superseded by a newer search
      throw err;
    } finally {
      if (current === controller) current = null;
    }
  };
}`,
      explanation: "The closure remembers the in-flight controller. Starting a new search aborts it, so the old `searchFn` rejects, and the wrapper converts that rejection into `null` because its own signal is aborted. Checking `signal.aborted` instead of the error name works even when the underlying API rejects with a custom reason. Clearing `current` in `finally` avoids aborting an already finished request.",
    },
  ],

  quiz: [
    {
      id: "q-fetch-404",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`await fetch(url)` throws when the server responds with status 404.",
      answer: false,
      explanation: "fetch resolves for any HTTP response. Check `response.ok` (200–299) yourself.",
    },
    {
      id: "q-abort-name",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is logged?",
      code: { language: "javascript", code: `const c = new AbortController();\nc.abort();\ntry {\n  await fetch("/api", { signal: c.signal });\n} catch (e) {\n  console.log(e.name);\n}` },
      options: ["TypeError", "AbortError", "TimeoutError", "Nothing: the request completes"],
      answer: 1,
      explanation: "An already-aborted signal makes fetch reject immediately with the signal's reason, a DOMException named AbortError.",
    },
    {
      id: "q-timeout-name",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "`AbortSignal.timeout(100)` aborts with a DOMException of which `name`?",
      accepted: ["TimeoutError"],
      explanation: "Timeout signals use `TimeoutError`, letting you distinguish timeouts from user cancellation (`AbortError`).",
    },
    {
      id: "q-fetch-reject",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which situations make the `fetch()` promise itself reject? (Select all that apply)",
      options: ["The server returns 500", "The device is offline", "The cross-origin response lacks CORS headers", "The request's signal is aborted", "The response body is invalid JSON"],
      answers: [1, 2, 3],
      optionNotes: ["HTTP errors resolve.", null, null, null, "Only `response.json()` rejects in that case, not `fetch()`."],
      explanation: "Network failures, CORS failures and aborts reject fetch. HTTP error statuses resolve, and JSON parse errors happen later in `response.json()`.",
    },
    {
      id: "q-race-scenario",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "In a search box, results for an older query sometimes replace newer results. What is the most direct fix?",
      options: ["Increase the server's speed", "Abort the previous request when a new query starts", "Use `await` instead of `.then`", "Store results in localStorage"],
      answer: 1,
      explanation: "Responses can arrive out of order. Aborting (or ignoring) stale requests ensures only the latest query updates the UI.",
    },
  ],

  recap: [
    "`fetch` resolves on any HTTP response; check `response.ok`. It rejects only for network/CORS failures and aborts.",
    "Reading the body (`json()`, `text()`) is a second async step and can fail separately.",
    "`AbortController` cancels any API that accepts a signal; aborted promises reject with `signal.reason`.",
    "Use `AbortSignal.timeout` for timeouts and `AbortSignal.any` to combine timeout and user cancellation.",
    "Abort stale requests to avoid out-of-order UI updates, and ignore AbortError in handlers.",
  ],

  flashcards: [
    { id: "fc-ok", kind: "concept", front: "What does `response.ok` mean?", back: "Status is in the 200–299 range." },
    { id: "fc-abort", kind: "syntax", front: "How do you cancel a fetch?", back: "`const c = new AbortController(); fetch(url, { signal: c.signal }); c.abort();`" },
    { id: "fc-timeout", kind: "syntax", front: "How do you add a 5 s timeout to fetch?", back: "`fetch(url, { signal: AbortSignal.timeout(5000) })` (rejects with TimeoutError)." },
    { id: "fc-reuse", kind: "mistake", front: "Can you reuse an AbortController after abort()?", back: "No. Its signal stays aborted; create a new controller per operation." },
    { id: "fc-cors", kind: "interview", front: "How does a CORS failure appear to JavaScript?", back: "As a generic `TypeError` rejection from fetch; details only in DevTools." },
  ],

  references: [
    { label: "MDN: Using the Fetch API", url: "https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch" },
    { label: "MDN: AbortController", url: "https://developer.mozilla.org/en-US/docs/Web/API/AbortController" },
    { label: "MDN: AbortSignal.timeout()", url: "https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/timeout_static" },
    { label: "MDN: AbortSignal.any()", url: "https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/any_static" },
    { label: "Fetch Standard", url: "https://fetch.spec.whatwg.org/" },
  ],
};

export default fetchAndAbortController;
