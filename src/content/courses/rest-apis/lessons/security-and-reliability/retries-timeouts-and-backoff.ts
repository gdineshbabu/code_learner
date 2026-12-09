import type { Lesson } from "@/types/content";

const retriesTimeoutsAndBackoff: Lesson = {
  slug: "retries-timeouts-and-backoff",
  title: "Timeouts, Retries, Backoff and Circuit Breakers",
  level: "advanced",
  minutes: 50,
  summary: "Make API clients and service-to-service calls resilient: set timeouts and deadlines, retry only what is safe, space retries with exponential backoff and jitter, respect Retry-After, cap retries with budgets and stop calling failing dependencies with circuit breakers.",
  objectives: [
    "Set connect, request and overall timeouts and propagate a deadline across service hops",
    "Decide whether a failure is retryable from the method, status code, error type and idempotency key",
    "Implement exponential backoff with full jitter and honour Retry-After",
    "Prevent retry storms with retry limits, retry budgets and circuit breakers",
  ],
  keyConcepts: ["Timeouts and deadlines", "AbortSignal.timeout", "Retryable vs non-retryable failures", "Exponential backoff", "Jitter (full, equal, decorrelated)", "Retry-After", "Retry amplification", "Retry budget", "Circuit breaker", "Thundering herd"],

  what: `Every remote call can be slow, fail or hang forever. Four client-side techniques turn those failures into predictable behaviour:

- **Timeouts** bound how long you wait; a **deadline** is an absolute time by which the whole operation, across all hops, must finish.
- **Retries** repeat a failed call when the failure is *transient* and repeating is *safe*.
- **Backoff with jitter** spaces retries out exponentially and randomly, so many clients do not retry in lock-step.
- **Circuit breakers** stop calling a dependency that is clearly failing, fail fast for a while, then probe whether it has recovered.

They are the client-side half of the contract whose server side you have already seen: status codes such as 429 and 503 with \`Retry-After\`, rate limits, and idempotency keys.`,

  why: `Without a timeout, a single hung dependency ties up a request handler, a socket and a database connection per request until the process runs out of them: one slow service takes down its callers (**cascading failure**). Without retries, users see errors for every brief network blip or rolling deployment. With *naive* retries (immediate, unlimited, at every layer) a short outage becomes a **retry storm**: the recovering service receives several times its normal traffic exactly when it is weakest, and never recovers.

Well-tuned timeouts, bounded jittered retries and circuit breakers are what let large systems (AWS SDKs, Google's gRPC, Envoy and Istio service meshes, the Stripe and GitHub SDKs) absorb partial failures without turning them into outages.`,

  how: `A resilient call wraps the request in layers:

1. Compute the **remaining time budget** from the caller's deadline; give the attempt a timeout no longer than that (\`AbortSignal.timeout(ms)\` in Node and browsers).
2. If the circuit breaker for the dependency is **open**, fail immediately with a fallback or a 503.
3. Send the request. On failure, **classify** it: network error before the request was sent, timeout, 408, 429, 502, 503 and 504 are typically transient; 400, 401, 403, 404, 409 and 422 are not.
4. Retry only if the operation is **idempotent** (GET, PUT, DELETE) or carries an **Idempotency-Key**, attempts and the retry budget remain, and the deadline allows it.
5. Wait \`Retry-After\` if the server sent one; otherwise wait a **jittered exponential** delay: \`random(0, min(cap, base * 2^attempt))\`.
6. Record success or failure in the circuit breaker and metrics.`,

  subtopics: [
    {
      title: "Timeouts and deadlines",
      body: `Distinguish the phases you can bound:

| Timeout | Bounds | Typical value |
|---|---|---|
| Connect | TCP + TLS handshake | 1-3 s |
| Response headers / first byte | Server processing time | p99 latency x 2-3 |
| Body / idle | Gaps while streaming the body | Depends on payload |
| Overall (per attempt) | Everything for one attempt | Less than the remaining deadline |

Node 24's global \`fetch\` (undici) has **no overall timeout by default**; undici's defaults are a 10-second connect timeout and 300-second headers and body timeouts, far too long for a service-to-service call. Set one explicitly with \`AbortSignal.timeout(ms)\`, and combine it with a cancellation signal using \`AbortSignal.any([...])\`. A timed-out fetch rejects with a \`DOMException\` named \`TimeoutError\`; a manual abort gives \`AbortError\`.

A **deadline** is better than independent timeouts at each hop. If the edge gives a request 2 seconds and service A has already used 1.5 s, service B should get at most the remaining 0.5 s, not its own default of 5 s. gRPC propagates deadlines automatically (\`grpc-timeout\`); over REST you can pass the remaining budget in a header of your own (for example \`X-Request-Deadline\`) and stop work when it is exceeded.

Servers need timeouts too: Node's \`http.Server\` has \`requestTimeout\` (300 s by default) and \`headersTimeout\` (60 s), PostgreSQL has \`statement_timeout\`, and load balancers have idle timeouts (60 s on an AWS ALB). Keep the layers consistent: an inner timeout longer than the outer one only wastes work nobody will receive.`,
      code: {
        language: "typescript",
        filename: "timeout.ts",
        code: `const controller = new AbortController();            // e.g. aborted when the user navigates away
const res = await fetch("https://api.example.com/v1/orders/42", {
  signal: AbortSignal.any([controller.signal, AbortSignal.timeout(2_000)]),
});
// On timeout: rejects with DOMException name "TimeoutError"`,
      },
    },
    {
      title: "What is safe and useful to retry",
      body: `A retry must be **safe** (it cannot duplicate a side effect) and **useful** (it has a chance of succeeding).

**Safe**:
- Idempotent methods: \`GET\`, \`HEAD\`, \`OPTIONS\`, \`PUT\`, \`DELETE\`.
- \`POST\`/\`PATCH\` only with an \`Idempotency-Key\` (previous lesson).
- Any method when the connection failed **before** the request was sent (DNS failure, connection refused), since the server never saw it.

**Useful** (transient):
- Network errors and timeouts.
- **408** Request Timeout, **429** Too Many Requests (after \`Retry-After\`), **502** Bad Gateway, **503** Service Unavailable, **504** Gateway Timeout.
- **500** sometimes: often a bug that will fail again, so retry at most once or not at all.

**Never retry** 400, 401 (refresh the token first, then retry once), 403, 404, 405, 409, 412, 415 and 422: the same request will produce the same answer.

Retry in **one layer** only, ideally the one closest to the user or the one that owns the idempotency key. If the browser, the BFF, service A and service B each try 3 times, a single failing call deep in the stack becomes 3^4 = 81 attempts (**retry amplification**).`,
    },
    {
      title: "Exponential backoff and jitter",
      body: `Immediate retries hit the server while it is still failing. **Exponential backoff** waits \`base * 2^attempt\` (100 ms, 200 ms, 400 ms, ...), capped at a maximum. But if 10,000 clients failed at the same moment, plain exponential backoff makes them all retry at the same moments too: synchronised spikes known as the **thundering herd**.

**Jitter** randomises the wait. The variants analysed in the AWS Architecture Blog's *Exponential Backoff and Jitter*:

| Strategy | Delay for attempt n |
|---|---|
| Full jitter | \`random(0, min(cap, base * 2^n))\` |
| Equal jitter | \`t = min(cap, base * 2^n); t/2 + random(0, t/2)\` |
| Decorrelated jitter | \`min(cap, random(base, previous * 3))\` |

Full jitter spreads load the most evenly and finishes the total work fastest in their simulations; it is the default in the AWS SDKs. Always **prefer the server's \`Retry-After\`** over your own computed delay for 429 and 503: the server knows when capacity returns. Cap the total time spent retrying to the caller's deadline.`,
    },
    {
      title: "Retry budgets and circuit breakers",
      body: `A per-request limit (for example 3 attempts) is not enough during a large outage: every request still makes 3 attempts and load triples. Add a **retry budget** per client: retries may be at most a fixed fraction (for example 10%) of recent requests. When the budget is spent, fail immediately. Google's SRE book recommends exactly this pair (3 attempts per request, 10% retry ratio per client), and Envoy implements retry budgets natively.

A **circuit breaker** wraps calls to one dependency and has three states:

- **Closed**: calls flow; failures are counted over a rolling window.
- **Open**: after the failure rate crosses a threshold (for example 50% of the last 20 calls, or 5 consecutive failures), calls fail **immediately** for a cool-down period. The caller serves a fallback (cached data, a degraded response) or returns 503 with \`Retry-After\`.
- **Half-open**: after the cool-down, a few trial calls are allowed. Success closes the circuit; failure opens it again.

The breaker protects both sides: the dependency gets room to recover, and the caller stops spending threads and latency on calls that will fail. Libraries: \`opossum\` and \`cockatiel\` for Node.js (cockatiel also provides retry, timeout and bulkhead policies); service meshes provide outlier detection with the same effect at the network level.`,
    },
  ],

  syntax: {
    body: "The decision a retrying client makes after each failed attempt:",
    code: {
      language: "text",
      code: `attempt failed
 ├─ not retryable (4xx except 408/429, or POST without Idempotency-Key)  → give up
 ├─ attempts exhausted or retry budget empty                              → give up
 ├─ circuit open                                                          → fail fast / fallback
 └─ otherwise
      delay = Retry-After present ? Retry-After
                                  : random(0, min(cap, base * 2^attempt))   # full jitter
      if now + delay > deadline → give up
      sleep(delay) and retry with the same Idempotency-Key`,
    },
  },

  examples: [
    {
      id: "rtb-jitter",
      title: "Exponential backoff with and without jitter",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const base = 100, cap = 2_000;

function exponential(attempt) {
  return Math.min(cap, base * 2 ** attempt);
}
function fullJitter(attempt, random) {
  return Math.floor(random() * exponential(attempt));
}

console.log("plain:", [0, 1, 2, 3, 4, 5].map(exponential));

// A deterministic "random" source so the output is reproducible.
function seeded(values) {
  let i = 0;
  return () => values[i++ % values.length];
}
const clients = ["A", "B", "C"].map((name, i) => {
  const random = seeded([[0.9, 0.2, 0.5], [0.1, 0.7, 0.3], [0.5, 0.5, 0.95]][i]);
  return name + ": " + [0, 1, 2].map((a) => fullJitter(a, random)).join(", ");
});
console.log(clients.join(" | "));`,
      expectedOutput: `plain: [ 100, 200, 400, 800, 1600, 2000 ]
A: 90, 40, 200 | B: 10, 140, 120 | C: 50, 100, 380`,
      explanation: `Plain exponential backoff doubles the wait up to the cap, but every client that failed together waits **exactly** 100, 200, 400 ms and retries together. With full jitter each client picks a random point in \`[0, ceiling)\`, so three clients' retries no longer line up. In production \`random\` is \`Math.random\`; it is injected here only to make the output reproducible.`,
    },
    {
      id: "rtb-retry-loop",
      title: "A retry loop that classifies failures and honours Retry-After",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const RETRYABLE = new Set([408, 429, 502, 503, 504]);
const IDEMPOTENT = new Set(["GET", "HEAD", "OPTIONS", "PUT", "DELETE"]);

async function withRetry(send, req, { maxAttempts = 4, base = 100, cap = 2_000, sleep, random = Math.random }) {
  const safe = IDEMPOTENT.has(req.method) || Boolean(req.headers["Idempotency-Key"]);
  for (let attempt = 0; ; attempt++) {
    const res = await send(req);
    if (!RETRYABLE.has(res.status) || !safe || attempt + 1 >= maxAttempts) return res;
    const retryAfter = Number(res.headers["Retry-After"]);
    const delay = retryAfter > 0
      ? retryAfter * 1000
      : Math.floor(random() * Math.min(cap, base * 2 ** attempt));
    await sleep(delay);
  }
}

// A fake upstream: two failures, then success.
function flakyServer(responses) {
  let i = 0;
  return async () => responses[Math.min(i++, responses.length - 1)];
}

const waits = [];
const sleep = async (ms) => { waits.push(ms); };
const opts = { sleep, random: () => 0.5 };

let send = flakyServer([{ status: 503, headers: {} }, { status: 429, headers: { "Retry-After": "2" } }, { status: 200, headers: {} }]);
console.log((await withRetry(send, { method: "GET", headers: {} }, opts)).status, waits);

waits.length = 0;
send = flakyServer([{ status: 503, headers: {} }, { status: 201, headers: {} }]);
console.log((await withRetry(send, { method: "POST", headers: {} }, opts)).status, waits);

send = flakyServer([{ status: 503, headers: {} }, { status: 201, headers: {} }]);
console.log((await withRetry(send, { method: "POST", headers: { "Idempotency-Key": "k-1" } }, opts)).status, waits);

waits.length = 0;
send = flakyServer([{ status: 404, headers: {} }]);
console.log((await withRetry(send, { method: "GET", headers: {} }, opts)).status, waits);`,
      expectedOutput: `200 [ 50, 2000 ]
503 []
201 [ 50 ]
404 []`,
      explanation: `The first call retries a 503 after a jittered 50 ms, then waits exactly the **2 seconds** the server asked for with \`Retry-After\`, then succeeds. A plain POST is returned as-is after the 503 because retrying it could create a duplicate; the same POST **with an Idempotency-Key** is retried. A 404 is never retried: the answer will not change. The \`sleep\` function is injected so tests run instantly; real code uses \`setTimeout\` or \`timers/promises\`.`,
    },
    {
      id: "rtb-deadline",
      title: "Timeouts with AbortSignal and a shared deadline",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Simulates a downstream call that honours an AbortSignal, like fetch does.
function callService(latencyMs, signal) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve("ok after " + latencyMs + " ms"), latencyMs);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(signal.reason);
    }, { once: true });
  });
}

async function attempt(latencyMs, timeoutMs) {
  try {
    return await callService(latencyMs, AbortSignal.timeout(timeoutMs));
  } catch (err) {
    return "failed: " + err.name;
  }
}

console.log(await attempt(20, 200));
console.log(await attempt(300, 50));

// Deadline propagation: each hop gets only what is left of the budget.
const deadline = Date.now() + 120;
async function hop(name, latencyMs) {
  const remaining = deadline - Date.now();
  if (remaining < 10) return name + ": skipped, budget exhausted"; // too little time to be useful
  return name + ": " + (await attempt(latencyMs, remaining));
}
console.log(await hop("inventory", 60));
console.log(await hop("pricing", 200));
console.log(await hop("shipping", 10));`,
      expectedOutput: `ok after 20 ms
failed: TimeoutError
inventory: ok after 60 ms
pricing: failed: TimeoutError
shipping: skipped, budget exhausted`,
      explanation: `\`AbortSignal.timeout(ms)\` aborts with a \`DOMException\` named \`TimeoutError\`, exactly what Node 24's \`fetch\` rejects with. In the second half all three hops share one **deadline**: \`pricing\` is cut off when the overall budget runs out instead of using a generous timeout of its own, and \`shipping\` is not even attempted because the caller has already given up. Without the deadline, the server would keep doing work whose result nobody will read.`,
    },
    {
      id: "rtb-breaker",
      title: "A circuit breaker with closed, open and half-open states",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `class CircuitBreaker {
  constructor({ failureThreshold, coolDownMs, now }) {
    Object.assign(this, { failureThreshold, coolDownMs, now });
    this.state = "closed";
    this.failures = 0;
    this.openedAt = 0;
  }
  async call(fn) {
    if (this.state === "open") {
      if (this.now() - this.openedAt < this.coolDownMs) return { ok: false, reason: "circuit open (fail fast)" };
      this.state = "half-open";
    }
    try {
      const value = await fn();
      this.state = "closed";
      this.failures = 0;
      return { ok: true, value };
    } catch (err) {
      this.failures++;
      if (this.state === "half-open" || this.failures >= this.failureThreshold) {
        this.state = "open";
        this.openedAt = this.now();
      }
      return { ok: false, reason: err.message };
    }
  }
}

let clock = 0;
let healthy = false;
const upstream = async () => { if (!healthy) throw new Error("503 from upstream"); return "data"; };
const breaker = new CircuitBreaker({ failureThreshold: 3, coolDownMs: 10_000, now: () => clock });

for (let i = 0; i < 4; i++) console.log(breaker.state, (await breaker.call(upstream)).reason);
clock = 11_000;                                  // cool-down over, upstream still down
console.log("probe:", (await breaker.call(upstream)).reason, "->", breaker.state);
clock = 22_000; healthy = true;                  // upstream recovered
console.log("probe:", await breaker.call(upstream), "->", breaker.state);`,
      expectedOutput: `closed 503 from upstream
closed 503 from upstream
closed 503 from upstream
open circuit open (fail fast)
probe: 503 from upstream -> open
probe: { ok: true, value: 'data' } -> closed`,
      explanation: `After three consecutive failures the breaker **opens** and the fourth call fails in microseconds without touching the upstream. After the cool-down one **half-open** probe is allowed: it fails, so the breaker opens again for another cool-down. Once the upstream recovers, the next probe succeeds and the breaker **closes**. Production breakers (opossum, cockatiel) use a failure *rate* over a rolling window and limit how many probes run concurrently in half-open.`,
    },
    {
      id: "rtb-fetch-client",
      title: "Real world: a resilient fetch wrapper for Node 24",
      level: "real-world",
      language: "typescript",
      filename: "http-client.ts",
      code: `import { setTimeout as sleep } from "node:timers/promises";

const RETRYABLE = new Set([408, 429, 502, 503, 504]);
const IDEMPOTENT = new Set(["GET", "HEAD", "OPTIONS", "PUT", "DELETE"]);

interface Options { attempts?: number; perAttemptMs?: number; deadline?: number; baseMs?: number; capMs?: number }

export async function resilientFetch(url: string, init: RequestInit = {}, opts: Options = {}) {
  const { attempts = 3, perAttemptMs = 2_000, baseMs = 100, capMs = 5_000 } = opts;
  const deadline = opts.deadline ?? Date.now() + 10_000;
  const method = (init.method ?? "GET").toUpperCase();
  const headers = new Headers(init.headers);
  if (!IDEMPOTENT.has(method) && !headers.has("Idempotency-Key")) {
    headers.set("Idempotency-Key", crypto.randomUUID()); // once per logical operation
  }

  for (let attempt = 0; ; attempt++) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw new Error("deadline exceeded");
    const signal = AbortSignal.any([
      AbortSignal.timeout(Math.min(perAttemptMs, remaining)),
      ...(init.signal ? [init.signal] : []),
    ]);

    let res: Response | undefined;
    try {
      res = await fetch(url, { ...init, method, headers, signal });
      if (!RETRYABLE.has(res.status)) return res;
    } catch (err) {
      if (init.signal?.aborted) throw err;           // the caller cancelled: do not retry
      if (attempt + 1 >= attempts) throw err;
    }
    if (attempt + 1 >= attempts) return res!;

    const retryAfter = Number(res?.headers.get("retry-after"));
    const delay = retryAfter > 0
      ? retryAfter * 1000
      : Math.random() * Math.min(capMs, baseMs * 2 ** attempt);
    if (Date.now() + delay >= deadline) return res ?? Promise.reject(new Error("deadline exceeded"));
    await res?.body?.cancel();                       // release the connection before sleeping
    await sleep(delay);
  }
}`,
      explanation: `This wrapper combines everything in the lesson: a per-attempt timeout bounded by an overall deadline, the caller's own cancellation signal via \`AbortSignal.any\`, retries only for transient statuses and errors, an \`Idempotency-Key\` generated **once** for non-idempotent methods so their retries are safe, \`Retry-After\` preferred over full-jitter backoff, and draining the response body so undici can reuse the connection. In larger systems, use a policy library such as cockatiel to add a circuit breaker and retry budget around it.`,
    },
  ],

  visualization: {
    id: "http-request-lifecycle",
    caption: "Step through a request and mark where each resilience control acts: the timeout and deadline wrap the whole round trip, the retry decision happens after the response (or error) returns to the client, and a circuit breaker sits in front of the network call so an open circuit never sends the request at all.",
  },

  internals: `**How a timeout actually stops work**: \`AbortSignal.timeout\` schedules a timer; when it fires, the signal aborts and undici destroys the socket (or returns it to the pool if possible) and rejects the \`fetch\` promise. The *server* is not told: it keeps processing until it notices the closed connection or finishes. That is why deadlines should be propagated, and why a request that timed out on the client may still have succeeded on the server (hence idempotency keys).

**Why jitter works**: retries from synchronised clients arrive as spikes at \`base * 2^n\`. Full jitter turns each spike into a uniform distribution over \`[0, base * 2^n)\`, so the server sees a roughly flat arrival rate whose total area (work) is the same but whose peak is far lower. Lower peaks mean fewer rejections and fewer further retries, which is why total completion time drops.

**Retry amplification maths**: with \`r\` attempts per layer and \`d\` layers that all retry, one user request can produce \`r^d\` calls to the deepest service. Retry budgets cap the *extra* load at a fixed percentage regardless of depth; retrying at a single layer keeps it linear.

**Circuit breaker state** is usually kept per process and per dependency (sometimes per endpoint). It is deliberately not shared across instances: each instance learns independently and quickly, and no shared store becomes a new single point of failure.`,

  mistakes: [
    {
      title: "No timeout on outbound calls",
      explanation: "Node 24's fetch waits up to 300 s for response headers by default. A slow dependency then holds sockets, memory and upstream connections for minutes and exhausts the service.",
      wrong: { language: "typescript", code: `const res = await fetch(inventoryUrl);` },
      right: { language: "typescript", code: `const res = await fetch(inventoryUrl, { signal: AbortSignal.timeout(1_500) });` },
    },
    {
      title: "Retrying non-idempotent requests without a key",
      explanation: "A POST that timed out may have succeeded. Retrying it blindly creates duplicate orders or payments. Add an Idempotency-Key generated once per operation, or do not retry.",
    },
    {
      title: "Fixed or immediate retries without jitter",
      explanation: "Retrying immediately, or on a fixed schedule, synchronises clients and hammers a recovering service. Use exponential backoff with full jitter and respect Retry-After.",
      wrong: { language: "javascript", code: `for (let i = 0; i < 5; i++) {
  const res = await fetch(url);
  if (res.ok) return res;
  await sleep(1000);              // every client retries at the same instants
}` },
      right: { language: "javascript", code: `for (let i = 0; i < 3; i++) {
  const res = await fetch(url, { signal: AbortSignal.timeout(2000) });
  if (!RETRYABLE.has(res.status)) return res;
  const ra = Number(res.headers.get("retry-after"));
  await sleep(ra > 0 ? ra * 1000 : Math.random() * Math.min(5000, 100 * 2 ** i));
}` },
    },
    {
      title: "Retrying at every layer",
      explanation: "Client SDK, gateway, service A and service B each retrying 3 times turns one failure into dozens of calls on the failing service. Pick one layer to retry, and give inner layers zero or one retry.",
    },
    {
      title: "Retrying 4xx errors",
      explanation: "400, 403, 404 and 422 will return the same answer every time; retrying them only adds load and latency. 401 deserves a token refresh, then at most one retry.",
    },
  ],

  bestPractices: [
    "Put an explicit timeout on every outbound call and derive it from a propagated deadline.",
    "Retry only transient failures (network errors, timeouts, 408, 429, 502, 503, 504) and only safe operations (idempotent methods or an Idempotency-Key).",
    "Use exponential backoff with full jitter, a cap on the delay and a small attempt limit (typically 3 attempts).",
    "Always honour `Retry-After` on 429 and 503 and never retry past the caller's deadline.",
    "Retry in one layer only and protect dependencies with a retry budget (for example 10% extra load).",
    "Wrap critical dependencies in circuit breakers with a fallback, and alert when a circuit opens.",
    "Emit metrics for attempts, retries, timeouts and breaker state so retry storms are visible.",
  ],

  interview: [
    {
      question: "Why add jitter to exponential backoff?",
      answer: "Clients that fail together (for example during a deploy or a brief outage) would otherwise retry at exactly the same moments: base, 2*base, 4*base. Those synchronised spikes overload the recovering service and cause more failures. Jitter randomises each client's delay (full jitter: random between 0 and the exponential ceiling), spreading retries evenly over time so the peak load and the total number of failed attempts drop.",
      level: "intermediate",
    },
    {
      question: "Your service calls three downstreams and has a 1-second SLA. How do you set timeouts?",
      answer: "Start from a deadline of about 1 s for the whole request and pass the remaining budget down. Each call gets a timeout of min(remaining budget, a per-call limit based on that dependency's p99 latency), and independent calls run in parallel to share the budget. Retries are only allowed if enough budget remains for another attempt; otherwise fail fast or use a fallback. Inner timeouts must be shorter than outer ones, and downstreams should receive the deadline so they can stop work when it passes.",
      level: "advanced",
    },
    {
      question: "Explain the states of a circuit breaker and why it helps.",
      answer: "Closed: requests flow and failures are counted. Open: after a failure threshold, requests fail immediately for a cool-down period, usually with a fallback. Half-open: after the cool-down a few probe requests are allowed; success closes the circuit, failure re-opens it. It stops callers from wasting threads, sockets and latency on a dependency that is down, and gives that dependency room to recover instead of being hammered by retries.",
      level: "intermediate",
    },
    {
      question: "What is retry amplification and how do you prevent it?",
      answer: "When several layers each retry, attempts multiply: 3 attempts at each of 4 layers means up to 81 calls to the deepest service for one user request, during exactly the moment it is failing. Prevent it by retrying at one layer only, limiting attempts, using retry budgets that cap retries to a percentage of traffic, propagating deadlines, and respecting 429/503 Retry-After signals.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      id: "rtb-should-retry",
      kind: "code",
      language: "javascript",
      title: "Decide whether to retry",
      difficulty: "easy",
      prompt: "Write `shouldRetry({ method, status, hasIdempotencyKey, attempt, maxAttempts })` returning `true` only if: `attempt + 1 < maxAttempts`; the status is transient (`408`, `429`, `502`, `503`, `504`, or `0` meaning a network error/timeout); and the request is safe to repeat (method is GET, HEAD, OPTIONS, PUT or DELETE, or `hasIdempotencyKey` is true).",
      requirements: ["Treat status 0 as a network error", "POST and PATCH need an idempotency key", "Respect the attempt limit"],
      starter: `function shouldRetry({ method, status, hasIdempotencyKey, attempt, maxAttempts }) {
  return status >= 500;
}`,
      solution: `const TRANSIENT = new Set([0, 408, 429, 502, 503, 504]);
const IDEMPOTENT = new Set(["GET", "HEAD", "OPTIONS", "PUT", "DELETE"]);

function shouldRetry({ method, status, hasIdempotencyKey, attempt, maxAttempts }) {
  if (attempt + 1 >= maxAttempts) return false;
  if (!TRANSIENT.has(status)) return false;
  return IDEMPOTENT.has(method) || Boolean(hasIdempotencyKey);
}`,
      tests: [
        { description: "GET 503 is retried", call: `shouldRetry({ method: "GET", status: 503, hasIdempotencyKey: false, attempt: 0, maxAttempts: 3 })`, expected: true },
        { description: "POST 503 without a key is not", call: `shouldRetry({ method: "POST", status: 503, hasIdempotencyKey: false, attempt: 0, maxAttempts: 3 })`, expected: false },
        { description: "POST network error with a key is", call: `shouldRetry({ method: "POST", status: 0, hasIdempotencyKey: true, attempt: 1, maxAttempts: 3 })`, expected: true },
        { description: "404 and 500 are not retried", call: `[404, 500, 422].map((status) => shouldRetry({ method: "GET", status, hasIdempotencyKey: false, attempt: 0, maxAttempts: 3 }))`, expected: [false, false, false] },
        { description: "attempt limit", call: `shouldRetry({ method: "PUT", status: 429, hasIdempotencyKey: false, attempt: 2, maxAttempts: 3 })`, expected: false, hidden: true },
      ],
      hints: ["Check the three conditions separately and return false as soon as one fails.", "Use two Sets: transient statuses (including 0) and idempotent methods."],
      explanation: "Retry decisions combine usefulness (is the failure transient?), safety (can the request be repeated?) and a limit. 500 is excluded here because it usually signals a bug that will reproduce.",
    },
    {
      id: "rtb-retry-fn",
      kind: "code",
      language: "javascript",
      title: "Implement retry with backoff and Retry-After",
      difficulty: "medium",
      prompt: "Write `async function retry(send, { maxAttempts, base, cap, sleep })`. Call `await send(attempt)` (attempt starts at 0); it resolves to `{ status, retryAfter }` where `retryAfter` is seconds or `undefined`. Return the response as soon as its status is not one of `429`, `502`, `503`, `504`, or when `maxAttempts` attempts have been made. Between attempts call `await sleep(ms)` with `retryAfter * 1000` if `retryAfter` is set, otherwise `Math.min(cap, base * 2 ** attempt)` (no jitter, for testability).",
      requirements: ["At most maxAttempts calls to send", "Retry-After takes precedence", "Delays are capped", "No sleep after the final attempt"],
      starter: `async function retry(send, { maxAttempts, base, cap, sleep }) {
  return send(0);
}`,
      solution: `async function retry(send, { maxAttempts, base, cap, sleep }) {
  const RETRYABLE = new Set([429, 502, 503, 504]);
  for (let attempt = 0; ; attempt++) {
    const res = await send(attempt);
    if (!RETRYABLE.has(res.status) || attempt + 1 >= maxAttempts) return res;
    const delay = res.retryAfter !== undefined ? res.retryAfter * 1000 : Math.min(cap, base * 2 ** attempt);
    await sleep(delay);
  }
}`,
      tests: [
        { description: "retries until success and records delays", call: `(async () => { const waits = []; const statuses = [503, 503, 200]; const res = await retry(async (a) => ({ status: statuses[a] }), { maxAttempts: 5, base: 100, cap: 1000, sleep: async (ms) => { waits.push(ms); } }); return [res.status, waits]; })()`, expected: [200, [100, 200]] },
        { description: "uses Retry-After", call: `(async () => { const waits = []; const r = [{ status: 429, retryAfter: 3 }, { status: 200 }]; await retry(async (a) => r[a], { maxAttempts: 3, base: 100, cap: 1000, sleep: async (ms) => { waits.push(ms); } }); return waits; })()`, expected: [3000] },
        { description: "stops at maxAttempts without a final sleep", call: `(async () => { const waits = []; let calls = 0; const res = await retry(async () => { calls++; return { status: 503 }; }, { maxAttempts: 3, base: 100, cap: 1000, sleep: async (ms) => { waits.push(ms); } }); return [res.status, calls, waits]; })()`, expected: [503, 3, [100, 200]] },
        { description: "caps the delay", call: `(async () => { const waits = []; await retry(async () => ({ status: 502 }), { maxAttempts: 5, base: 400, cap: 1000, sleep: async (ms) => { waits.push(ms); } }); return waits; })()`, expected: [400, 800, 1000, 1000], hidden: true },
        { description: "does not retry 400", call: `(async () => { let calls = 0; await retry(async () => { calls++; return { status: 400 }; }, { maxAttempts: 3, base: 1, cap: 1, sleep: async () => {} }); return calls; })()`, expected: 1, hidden: true },
      ],
      hints: ["Use an infinite `for` loop with an attempt counter and return from inside it.", "Check `attempt + 1 >= maxAttempts` before sleeping, so the last failed response is returned immediately."],
      explanation: "Injecting `sleep` keeps the function testable without real waiting. Returning the final failed response (instead of throwing) lets the caller map it to its own error, and honouring Retry-After lets the server control the pace.",
    },
    {
      id: "rtb-budget-design",
      kind: "self-check",
      language: "text",
      title: "Design a resilience policy for a checkout flow",
      difficulty: "hard",
      prompt: "A checkout BFF must answer within 2 seconds. It calls `GET /inventory` (p99 150 ms), `GET /pricing` (p99 300 ms, occasionally down for minutes), and `POST /payments` (p99 800 ms, external provider). Write the timeout, retry, backoff, idempotency and circuit-breaker policy for each call and explain the overall budget.",
      requirements: ["Overall deadline and per-call timeouts", "Retry rules per call", "Fallbacks and breakers", "Idempotency for payments"],
      checklist: [
        "A 2 s deadline is created at the BFF and the remaining budget bounds every call",
        "Inventory and pricing run in parallel with timeouts derived from their p99 latency",
        "GET calls get at most 1-2 retries with full jitter; payments are retried only with an Idempotency-Key",
        "Pricing has a circuit breaker with a fallback (for example the last cached price list) or a clear 503",
        "Retry-After is honoured and no retry is attempted if it would exceed the deadline",
        "Only the BFF retries; downstream services do not add their own retries for these calls",
      ],
      solution: `Deadline: 2,000 ms created at the BFF; every call gets min(own timeout, remaining).
Phase 1 (parallel): GET /inventory timeout 400 ms, 1 retry, full jitter base 50 ms cap 200 ms.
                    GET /pricing timeout 600 ms, 1 retry; circuit breaker (50% failures over 20 calls -> open 30 s, 1 half-open probe); fallback: cached price list < 5 min old, else 503 + Retry-After.
Phase 2: POST /payments timeout min(1,200 ms, remaining); Idempotency-Key generated when the user clicks Pay, persisted with the cart and passed to the provider; up to 2 retries on network error/502/503/504 only if remaining > 900 ms; otherwise return 202 with a status URL and reconcile asynchronously.
General: retry only 408/429/502/503/504 and network errors; honour Retry-After; downstreams do not retry; metrics for attempts, timeouts, breaker state; alert when a breaker opens.`,
      hints: ["Add up the worst-case time of each phase including retries and compare it with 2 s.", "What should the user see if the payment outcome is still unknown when the deadline arrives?"],
      explanation: "A good policy is budget-driven: timeouts come from latency percentiles and the remaining deadline, retries are limited and safe, flaky dependencies are isolated by breakers with fallbacks, and an uncertain payment is resolved asynchronously rather than retried blindly.",
    },
  ],

  quiz: [
    {
      id: "q-rtb-full-jitter",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "With full jitter, base 100 ms and cap 10 s, what is the possible delay before the 4th retry (attempt index 3)?",
      options: ["Exactly 800 ms", "A random value between 0 and 800 ms", "A random value between 800 and 1,600 ms", "Exactly 10 s"],
      answer: 1,
      explanation: "Full jitter picks `random(0, min(cap, base * 2^3))` = random(0, 800 ms).",
    },
    {
      id: "q-rtb-retryable",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "A client sends `GET /reports/7`. Which responses are reasonable to retry with backoff?",
      options: ["503 with Retry-After: 5", "404 Not Found", "429 Too Many Requests", "422 Unprocessable Content", "504 Gateway Timeout"],
      answers: [0, 2, 4],
      explanation: "503, 429 and 504 are transient. 404 and 422 will produce the same answer on every retry.",
    },
    {
      id: "q-rtb-amplification",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "Four layers (SDK, gateway, service A, service B) each make up to 3 attempts. Service C, called by B, is down. How many calls can one user action send to C?",
      options: ["3", "12", "81", "27"],
      answer: 2,
      explanation: "Attempts multiply per layer: 3^4 = 81. Retry at one layer and use retry budgets to avoid this.",
    },
    {
      id: "q-rtb-fetch-default",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Node 24's global `fetch` aborts a request after 10 seconds by default, so no explicit timeout is needed.",
      answer: false,
      explanation: "Only the connect phase has a 10 s default in undici; headers and body each wait up to 300 s and there is no overall timeout. Use `AbortSignal.timeout(ms)`.",
    },
    {
      id: "q-rtb-breaker-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A circuit breaker opens after 3 consecutive failures with a 10 s cool-down. Calls at t=0, 1, 2 s fail. What happens to a call at t=5 s?",
      options: ["It is sent to the dependency", "It fails immediately without calling the dependency", "It is queued until t=12 s", "The breaker closes"],
      answer: 1,
      explanation: "The breaker opened at t=2 s and stays open until t=12 s; calls during that period fail fast.",
    },
  ],

  recap: [
    "Every outbound call needs a timeout; propagate one deadline so inner hops never outlive the caller.",
    "Retry only transient failures (network errors, timeouts, 408, 429, 502, 503, 504) and only safe requests (idempotent methods or an Idempotency-Key).",
    "Space retries with exponential backoff plus full jitter, cap the delay and the attempts, and prefer the server's Retry-After.",
    "Retry at a single layer and use retry budgets to avoid amplification and retry storms.",
    "Circuit breakers (closed, open, half-open) fail fast on a broken dependency and probe for recovery.",
  ],

  flashcards: [
    { id: "fc-rtb-jitter", kind: "syntax", front: "Full jitter formula", back: "`delay = random(0, min(cap, base * 2^attempt))`" },
    { id: "fc-rtb-timeout", kind: "syntax", front: "Timeout for fetch in Node 24", back: "`fetch(url, { signal: AbortSignal.timeout(2000) })`; rejects with a `TimeoutError` DOMException." },
    { id: "fc-rtb-breaker", kind: "concept", front: "Circuit breaker states", back: "Closed (normal), open (fail fast during cool-down), half-open (allow probes; success closes, failure reopens)." },
    { id: "fc-rtb-amp", kind: "mistake", front: "Retrying at every layer", back: "Attempts multiply (3 per layer, 4 layers = 81 calls). Retry in one layer and use retry budgets." },
    { id: "fc-rtb-retryable", kind: "interview", front: "Which statuses are retryable?", back: "408, 429, 502, 503, 504 and network errors/timeouts, for idempotent requests or ones with an Idempotency-Key. Not 400/403/404/409/422." },
  ],

  references: [
    { label: "AWS Architecture Blog: Exponential Backoff and Jitter", url: "https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/" },
    { label: "Google SRE Book: Handling Overload (retry budgets)", url: "https://sre.google/sre-book/handling-overload/" },
    { label: "MDN: AbortSignal.timeout()", url: "https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/timeout_static" },
    { label: "Node.js: Fetch API", url: "https://nodejs.org/docs/latest-v24.x/api/globals.html#fetch" },
    { label: "RFC 9110: Retry-After", url: "https://www.rfc-editor.org/rfc/rfc9110#section-10.2.3" },
    { label: "Martin Fowler: CircuitBreaker", url: "https://martinfowler.com/bliki/CircuitBreaker.html" },
  ],
};

export default retriesTimeoutsAndBackoff;
