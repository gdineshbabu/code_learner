import type { Lesson } from "@/types/content";

const rateLimiting: Lesson = {
  slug: "rate-limiting",
  title: "Rate Limiting and Quotas",
  level: "advanced",
  minutes: 45,
  summary: "Protect APIs from overload and abuse with fixed-window, sliding-window, token-bucket and leaky-bucket limiters, communicate limits with 429, Retry-After and RateLimit headers, and enforce them across many servers with Redis.",
  objectives: [
    "Explain why APIs need rate limits and quotas and choose the right key (API key, user, IP, tenant)",
    "Implement and compare fixed window, sliding window and token bucket algorithms",
    "Return 429 with Retry-After and the IETF RateLimit / RateLimit-Policy headers",
    "Design a distributed limiter with Redis using atomic operations",
  ],
  keyConcepts: ["Rate limit vs quota", "Fixed window", "Sliding window log", "Sliding window counter", "Token bucket", "Leaky bucket", "429 Too Many Requests", "Retry-After", "RateLimit headers", "Distributed rate limiting"],

  what: `A **rate limiter** caps how many requests a client may make in a period, for example *100 requests per minute per API key*. Requests over the limit are rejected (usually with **429 Too Many Requests**) or delayed. A **quota** is the same idea over a long billing period (*1 million calls per month*), usually tied to a pricing plan.

Limits are applied per **key**: the thing you count against, such as the API key, user id, tenant, client IP, or a combination with the route (\`POST /login\` gets a much stricter limit than \`GET /products\`).

Different **algorithms** trade accuracy, memory and burst behaviour: fixed window, sliding window (log or counter), token bucket and leaky bucket.`,

  why: `Without limits, a single buggy client in a retry loop, a scraper or a credential-stuffing botnet can exhaust your CPU, database connections or third-party budgets and take the API down for everyone. OWASP lists this as **API4:2023 Unrestricted Resource Consumption**.

Rate limits provide:

- **Fairness**: one tenant cannot starve others.
- **Protection** of expensive or sensitive endpoints (login, password reset, search, exports, SMS sending).
- **Cost control** for operations that cost real money (LLM calls, SMS, emails).
- **Predictable capacity planning** and a clear, documented contract for clients, who can back off correctly instead of hammering you.`,

  how: `On every request the limiter:

1. Builds a **key**, e.g. \`rl:apikey:sk_live_ab12:/v1/search\`.
2. Atomically reads and updates the counter or bucket state for that key in a shared store (memory for one instance, **Redis** for many).
3. If allowed, forwards the request and adds headers describing the remaining allowance.
4. If not, short-circuits with **429**, a \`Retry-After\` header saying how many seconds to wait, and a problem-details body.

Limiters run as early as possible: at the API gateway or CDN (AWS API Gateway usage plans, Cloudflare, Kong, NGINX \`limit_req\`) for coarse protection, and in the application for limits that need business context (per tenant plan, per user per endpoint).`,

  subtopics: [
    {
      title: "Fixed window and sliding window",
      body: `**Fixed window counter**: count requests in calendar-aligned windows (\`12:00:00-12:00:59\`). One integer per key with an expiry: very cheap (\`INCR\` + \`EXPIRE\` in Redis). The flaw: **boundary bursts**. A client can send 100 requests at 12:00:59 and 100 more at 12:01:00, 200 requests in two seconds while respecting a "100 per minute" limit.

**Sliding window log**: store the timestamp of every request (a Redis sorted set) and count those within the last 60 seconds. Exact, but memory grows with the limit.

**Sliding window counter**: keep the current and previous fixed-window counts and weight the previous one by how much of it still overlaps the sliding window:

\`\`\`text
estimate = current + previous * (1 - elapsedInCurrentWindow / windowSize)
\`\`\`

Two integers per key, smooths boundary bursts, and is accurate enough for almost every API. Cloudflare and many gateways use this approach.`,
    },
    {
      title: "Token bucket and leaky bucket",
      body: `**Token bucket**: each key has a bucket holding up to \`capacity\` tokens, refilled continuously at \`rate\` tokens per second. Each request takes a token; an empty bucket means reject. It allows **bursts up to the capacity** while enforcing the long-term average rate. State: \`tokens\` and \`lastRefill\` timestamp, refilled lazily when a request arrives (no background timer). Used by AWS API Gateway (rate + burst) and Stripe.

**Leaky bucket**: requests enter a queue that drains at a constant rate; when the queue is full, new requests are rejected. It **smooths** traffic to a steady output rate, which suits protecting a fragile downstream (NGINX \`limit_req\` behaves like this, with \`burst\` as the queue size). As a pure limiter without a queue ("leaky bucket as a meter") it is equivalent to a token bucket.

| Algorithm | Memory per key | Bursts | Accuracy |
|---|---|---|---|
| Fixed window | 1 counter | Up to 2x at boundaries | Low |
| Sliding log | N timestamps | None | Exact |
| Sliding counter | 2 counters | Smoothed | Approximate |
| Token bucket | tokens + timestamp | Up to capacity, by design | Exact for its model |
| Leaky bucket | queue | Absorbed, output smoothed | Exact, adds latency |`,
    },
    {
      title: "Choosing the key and the limits",
      body: `- **Authenticated traffic**: limit per API key, client id or user, and per **tenant** for fairness between customers. Tie limits to plans (free: 60/min, pro: 1,000/min).
- **Unauthenticated traffic** (login, signup, password reset): per IP *and* per target account (\`login:email=ada@example.com\`), because botnets rotate IPs while credential stuffing targets many accounts. Behind proxies use the client IP from a **trusted** \`X-Forwarded-For\`/\`Forwarded\` hop, never the raw header (clients can spoof it). IPv6 users should be limited per /64 prefix.
- **Cost-weighted limits**: an export may cost 50 units while a GET costs 1; GraphQL-style APIs limit by query cost.
- **Concurrency limits**: cap in-flight requests per client for slow endpoints, independent of rate.

Document the limits, and give generous limits to well-behaved clients: the goal is protection, not friction.`,
    },
    {
      title: "Communicating limits: 429, Retry-After and RateLimit headers",
      body: `**429 Too Many Requests** (RFC 6585) is the standard rejection. Include:

- \`Retry-After\` (RFC 9110): seconds to wait (\`Retry-After: 30\`) or an HTTP date. Well-behaved clients and SDKs honour it.
- A problem details body (\`application/problem+json\`) with a \`type\` URI such as \`https://api.example.com/problems/rate-limited\`.

To let clients pace themselves *before* hitting the limit, the IETF HTTPAPI working group's **RateLimit header fields** draft defines:

\`\`\`text
RateLimit-Policy: "default";q=100;w=60
RateLimit: "default";r=42;t=18
\`\`\`

meaning a policy named *default* with quota 100 per 60-second window, of which 42 remain, resetting in 18 seconds. Earlier drafts used separate \`RateLimit-Limit\`, \`RateLimit-Remaining\` and \`RateLimit-Reset\` headers, and many APIs (GitHub, Twitter/X) still send the legacy non-standard \`X-RateLimit-Limit\`, \`X-RateLimit-Remaining\` and \`X-RateLimit-Reset\` (often a Unix timestamp). Since the draft is not yet an RFC, document exactly which format you send. For server overload (not a per-client limit), **503 Service Unavailable** with \`Retry-After\` is the appropriate status.`,
    },
    {
      title: "Distributed rate limiting with Redis",
      body: `With several API instances behind a load balancer, in-memory counters let a client get N times the limit. Use a shared store, typically **Redis** (or Valkey), and make each check **atomic**:

- Fixed window: \`INCR key\` then \`EXPIRE key 60 NX\` in a \`MULTI\`/pipeline; compare the returned count with the limit.
- Sliding log: \`ZREMRANGEBYSCORE\`, \`ZADD\`, \`ZCARD\` in a Lua script.
- Token bucket: a Lua script (or Redis 7 function) that reads tokens and timestamp, refills, decrements and writes back in one step, so two instances cannot both spend the last token.

Use the Redis server's clock (\`TIME\`) inside the script, or tolerate small skew between app servers. Decide the **failure mode**: if Redis is down, most APIs *fail open* (allow traffic, with a local in-memory fallback limiter) for availability, while login and payment endpoints may *fail closed*. Libraries: \`rate-limiter-flexible\`, \`express-rate-limit\` with a Redis store, \`@nestjs/throttler\` with a Redis storage.`,
      code: {
        language: "text",
        filename: "fixed-window.redis",
        code: `MULTI
INCR rl:key_ab12:1733650800        # window start in the key
EXPIRE rl:key_ab12:1733650800 60 NX
EXEC
# -> 1) (integer) 43   compare with the limit (100) in the app`,
      },
    },
  ],

  syntax: {
    body: "A complete 429 response:",
    code: {
      language: "text",
      code: `HTTP/1.1 429 Too Many Requests
Content-Type: application/problem+json
Retry-After: 18
RateLimit-Policy: "per-key";q=100;w=60
RateLimit: "per-key";r=0;t=18

{
  "type": "https://api.example.com/problems/rate-limited",
  "title": "Too many requests",
  "status": 429,
  "detail": "Limit of 100 requests per 60 seconds exceeded for this API key."
}`,
    },
  },

  examples: [
    {
      id: "fixed-window-burst",
      title: "Fixed window and the boundary burst",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function fixedWindow(limit, windowMs) {
  const counts = new Map();
  return (key, now) => {
    const windowStart = Math.floor(now / windowMs) * windowMs;
    const k = key + ":" + windowStart;
    const n = (counts.get(k) ?? 0) + 1;
    counts.set(k, n);
    return n <= limit;
  };
}

const allow = fixedWindow(5, 60_000);
let accepted = 0;
for (let i = 0; i < 5; i++) if (allow("client", 59_000)) accepted++;  // end of window 1
for (let i = 0; i < 5; i++) if (allow("client", 60_500)) accepted++;  // start of window 2
console.log("accepted in 1.5 s:", accepted);
console.log("6th in window 2:", allow("client", 61_000));`,
      expectedOutput: `accepted in 1.5 s: 10
6th in window 2: false`,
      explanation: `The limit is "5 per minute", yet 10 requests were accepted within 1.5 seconds because they straddle a window boundary. That is acceptable for coarse abuse protection, but sliding windows or token buckets are better when the limit protects real capacity.`,
    },
    {
      id: "token-bucket",
      title: "Token bucket with an injected clock",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `class TokenBucket {
  constructor(capacity, refillPerSec, now) {
    this.capacity = capacity;
    this.refillPerSec = refillPerSec;
    this.tokens = capacity;
    this.last = now;
  }
  take(now, cost = 1) {
    const elapsed = (now - this.last) / 1000;
    this.tokens = Math.min(this.capacity, this.tokens + elapsed * this.refillPerSec);
    this.last = now;
    if (this.tokens >= cost) {
      this.tokens -= cost;
      return { allowed: true, remaining: Math.floor(this.tokens) };
    }
    const retryAfter = Math.ceil((cost - this.tokens) / this.refillPerSec);
    return { allowed: false, retryAfter };
  }
}

const bucket = new TokenBucket(3, 1, 0); // burst of 3, then 1 request/second
console.log([0, 0, 0, 0].map((t) => bucket.take(t).allowed));
console.log(bucket.take(100));
console.log(bucket.take(1500));
console.log(bucket.take(10_000));`,
      expectedOutput: `[ true, true, true, false ]
{ allowed: false, retryAfter: 1 }
{ allowed: true, remaining: 0 }
{ allowed: true, remaining: 2 }`,
      explanation: `The bucket starts full, so a burst of 3 passes instantly and the 4th is rejected. Tokens refill **lazily**: when a request arrives we add \`elapsed * rate\` tokens, capped at capacity, so no timers are needed and the state is just two numbers. At t=100 ms only 0.1 tokens exist, so we compute \`Retry-After\` from the deficit. After a long idle period the bucket is full again, but never above capacity.`,
    },
    {
      id: "sliding-counter",
      title: "Sliding window counter with 429 and headers",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function slidingWindow(limit, windowSec) {
  const store = new Map(); // key -> { window, current, previous }
  return (key, nowSec) => {
    const window = Math.floor(nowSec / windowSec);
    let s = store.get(key) ?? { window, current: 0, previous: 0 };
    if (window !== s.window) {
      s = { window, current: 0, previous: window === s.window + 1 ? s.current : 0 };
    }
    const elapsed = nowSec - window * windowSec;
    const weight = 1 - elapsed / windowSec;
    const estimate = s.current + s.previous * weight;
    const reset = windowSec - elapsed;
    if (estimate + 1 > limit) {
      store.set(key, s);
      return { status: 429, headers: { "Retry-After": String(Math.ceil(reset)), RateLimit: '"default";r=0;t=' + Math.ceil(reset) } };
    }
    s.current++;
    store.set(key, s);
    const remaining = Math.max(0, Math.floor(limit - (estimate + 1)));
    return { status: 200, headers: { RateLimit: '"default";r=' + remaining + ";t=" + Math.ceil(reset) } };
  };
}

const hit = slidingWindow(10, 60);
for (let i = 0; i < 10; i++) hit("k", 50);              // 10 requests late in window 0
console.log(hit("k", 50).status);                      // over the limit
console.log(hit("k", 61).status, hit("k", 61).headers); // 1 s into window 1: previous weighs 59/60
console.log(hit("k", 90).headers);                      // half way: previous weighs 50%`,
      expectedOutput: `429
429 { 'Retry-After': '59', RateLimit: '"default";r=0;t=59' }
{ RateLimit: '"default";r=4;t=30' }`,
      explanation: `At t=61 the previous window's 10 requests still count with weight 59/60, so the estimate is about 9.8 and another request would exceed 10: the fixed-window boundary burst is gone. By t=90 the previous window weighs 0.5 (estimate 5), so the request is allowed and the \`RateLimit\` header reports the remaining allowance and seconds until the current window resets.`,
    },
    {
      id: "nest-throttler",
      title: "Real world: @nestjs/throttler and Express middleware",
      level: "real-world",
      language: "typescript",
      filename: "app.module.ts",
      code: `import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule, Throttle } from "@nestjs/throttler";

@Module({
  imports: [
    ThrottlerModule.forRoot({
      throttlers: [
        { name: "short", ttl: 1_000, limit: 10 },   // 10 per second burst
        { name: "long", ttl: 60_000, limit: 300 },  // 300 per minute sustained
      ],
      // storage: new ThrottlerStorageRedisService(redis)  // shared across instances
    }),
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}

// Stricter limit on a sensitive route:
// @Throttle({ short: { limit: 3, ttl: 60_000 } })
// @Post("auth/login") login(...) {}

// Express 5 equivalent:
// app.use(rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: "draft-8", legacyHeaders: false }));`,
      explanation: `\`@nestjs/throttler\` applies multiple named limits globally through a guard and lets you override them per route with \`@Throttle\`, which is how you give login a stricter budget. Switch the storage to Redis when running more than one instance. In Express, \`express-rate-limit\` can emit the IETF draft headers via its \`standardHeaders\` option and disable the legacy \`X-RateLimit-*\` ones.`,
    },
  ],

  visualization: {
    id: "sd-rate-limiter",
    caption: "Send bursts of requests and compare how the algorithms respond: watch the token bucket allow a burst then settle to its refill rate, while a fixed window lets traffic spike at the boundary.",
  },

  internals: `**Lazy refill**: token buckets never run timers. State is \`(tokens, lastRefillTime)\`; on each request the limiter computes how many tokens accrued since \`lastRefillTime\`. This is O(1) time and memory per key and works identically in a Redis Lua script.

**Atomicity**: a naive read-then-write (\`GET\`, compare, \`SET\`) across instances races: two servers both read "1 token left" and both allow. Redis executes a Lua script or \`MULTI\` block atomically on its single command thread, so the check-and-decrement is serialised per key. For very high traffic, keys are sharded across a Redis Cluster by hash slot; a key's state lives on one shard, so each limit stays consistent.

**Memory**: set an expiry on every limiter key (window length, or time to refill a full bucket) so idle clients' state disappears automatically.

**GCRA** (generic cell rate algorithm) stores a single "theoretical arrival time" per key and is equivalent to a token bucket with less state; libraries such as \`redis-cell\` and \`throttled\` use it.`,

  mistakes: [
    {
      title: "Trusting X-Forwarded-For blindly",
      explanation: "Clients can send any `X-Forwarded-For`. Keying the limit on its first value lets attackers pick a fresh 'IP' per request. Configure the number of trusted proxy hops (Express `app.set(\"trust proxy\", 1)`) and use the address your own proxy appended.",
      wrong: { language: "typescript", code: `const ip = req.headers["x-forwarded-for"]?.split(",")[0];` },
      right: { language: "typescript", code: `app.set("trust proxy", 1);   // exactly one load balancer in front
const ip = req.ip;           // derived from the trusted hop only` },
    },
    {
      title: "Per-instance in-memory counters behind a load balancer",
      explanation: "With 6 instances and round-robin routing, a 100/min limit becomes about 600/min. Use a shared store for limits that matter.",
    },
    {
      title: "Returning 429 without Retry-After",
      explanation: "Clients cannot know when to come back and typically retry immediately in a tight loop, making the overload worse.",
      wrong: { language: "text", code: `HTTP/1.1 429 Too Many Requests` },
      right: { language: "text", code: `HTTP/1.1 429 Too Many Requests
Retry-After: 12
Content-Type: application/problem+json` },
    },
    {
      title: "One global limit for every endpoint",
      explanation: "A limit loose enough for product listing is far too loose for `POST /login` or `POST /sms`. Apply stricter, separately keyed limits to sensitive and expensive routes.",
    },
    {
      title: "Non-atomic check-and-increment in Redis",
      explanation: "`GET` then `SET` from the app races between instances. Use `INCR` (atomic) or a Lua script for multi-step algorithms.",
    },
  ],

  bestPractices: [
    "Layer limits: coarse per-IP limits at the edge, per-key/tenant/plan limits in the app, strict limits on auth and costly endpoints.",
    "Reject with 429, `Retry-After` and a problem details body; send RateLimit headers so clients can pace themselves.",
    "Use a token bucket or sliding window counter for capacity protection; fixed windows only for coarse abuse limits.",
    "Make distributed checks atomic (INCR, Lua scripts) and give every limiter key a TTL.",
    "Decide fail-open vs fail-closed per endpoint when the limiter store is unavailable.",
    "Derive client IPs only from trusted proxy hops; limit unauthenticated auth flows per IP and per account.",
    "Document limits per plan and monitor 429 rates per client to detect bugs and abuse.",
  ],

  interview: [
    {
      question: "Compare token bucket and fixed window rate limiting.",
      answer: "A fixed window counts requests in aligned intervals: one counter, trivial in Redis with INCR/EXPIRE, but it allows up to twice the limit around window boundaries and resets abruptly. A token bucket refills continuously at a steady rate up to a capacity: it permits controlled bursts (capacity) while enforcing the average rate, has no boundary effect, and needs two values per key (tokens, last refill) updated atomically. Token buckets are preferred when protecting real capacity; fixed windows are fine for coarse abuse limits.",
      level: "intermediate",
    },
    {
      question: "How would you implement rate limiting across 20 API instances?",
      answer: "Keep limiter state in a shared, fast store such as Redis. Implement each check as an atomic operation (INCR+EXPIRE for fixed windows, a Lua script for token bucket or sliding window) keyed by client and route, with TTLs. Put coarse per-IP limits at the gateway/CDN so abusive traffic never reaches the app. Handle Redis failures with a local fallback limiter (fail open) for most routes and fail closed for sensitive ones. Monitor latency added by the limiter and shard keys with Redis Cluster at high volume.",
      level: "advanced",
    },
    {
      question: "Which status code and headers should a rate-limited response use?",
      answer: "429 Too Many Requests with `Retry-After` (seconds or HTTP date) and an `application/problem+json` body. Optionally the IETF draft `RateLimit` and `RateLimit-Policy` headers (or the legacy `X-RateLimit-*` set) on all responses so clients can see remaining quota. For whole-service overload rather than a per-client limit, 503 with Retry-After is more accurate.",
      level: "beginner",
    },
    {
      question: "How do you rate limit login attempts against credential stuffing?",
      answer: "Combine keys: per source IP (or IPv6 /64), per target account (username/email), and globally for the endpoint. Botnets spread across thousands of IPs, so the per-account limit (with exponential lockout or step-up challenges such as CAPTCHA or MFA) matters most. Respond identically for unknown and known accounts, log and alert on spikes, and check passwords against breached-password lists.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      id: "token-bucket-exercise",
      kind: "code",
      language: "javascript",
      title: "Implement a token bucket limiter",
      difficulty: "medium",
      prompt: "Write `createLimiter(capacity, refillPerSec)` returning a function `take(key, nowMs)` that returns `true` if a request for `key` is allowed. Each key has its own bucket that starts full, refills lazily at `refillPerSec` tokens per second up to `capacity`, and each request costs one token.",
      requirements: ["Separate buckets per key", "New keys start with a full bucket", "Never exceed capacity after idle time", "No timers: refill on each call"],
      starter: `function createLimiter(capacity, refillPerSec) {
  let count = 0;
  return function take(key, nowMs) {
    count++;
    return count <= capacity;
  };
}`,
      solution: `function createLimiter(capacity, refillPerSec) {
  const buckets = new Map();
  return function take(key, nowMs) {
    const b = buckets.get(key) ?? { tokens: capacity, last: nowMs };
    b.tokens = Math.min(capacity, b.tokens + ((nowMs - b.last) / 1000) * refillPerSec);
    b.last = nowMs;
    buckets.set(key, b);
    if (b.tokens >= 1) {
      b.tokens -= 1;
      return true;
    }
    return false;
  };
}`,
      tests: [
        { description: "burst up to capacity", call: `(() => { const t = createLimiter(2, 1); return [t("a", 0), t("a", 0), t("a", 0)]; })()`, expected: [true, true, false] },
        { description: "refills over time", call: `(() => { const t = createLimiter(1, 2); return [t("a", 0), t("a", 100), t("a", 500)]; })()`, expected: [true, false, true] },
        { description: "keys are independent", call: `(() => { const t = createLimiter(1, 1); return [t("a", 0), t("b", 0), t("a", 0)]; })()`, expected: [true, true, false] },
        { description: "capacity cap after idle", call: `(() => { const t = createLimiter(2, 10); t("a", 0); t("a", 0); const r = []; for (let i = 0; i < 3; i++) r.push(t("a", 60000)); return r; })()`, expected: [true, true, false], hidden: true },
      ],
      hints: ["Store `{ tokens, last }` per key in a Map.", "On each call: tokens = min(capacity, tokens + elapsedSeconds * rate), then try to subtract 1."],
      explanation: "Lazy refill makes the limiter O(1) per request with no background work. Capping at capacity is what bounds the burst size; the refill rate bounds the long-term average.",
    },
    {
      id: "rate-limit-response",
      kind: "code",
      language: "javascript",
      title: "Build the 429 response",
      difficulty: "easy",
      prompt: "Write `rateLimitedResponse({ limit, windowSec, resetInSec, policy })` that returns `{ status: 429, headers, body }` where headers contain `Retry-After` (string seconds, rounded up), `RateLimit-Policy` as `\"<policy>\";q=<limit>;w=<windowSec>`, `RateLimit` as `\"<policy>\";r=0;t=<rounded reset>`, and `Content-Type: application/problem+json`. The body is `{ type: \"https://api.example.com/problems/rate-limited\", title: \"Too many requests\", status: 429 }`.",
      requirements: ["Round reset up with Math.ceil", "Policy names are quoted", "Body follows problem details"],
      starter: `function rateLimitedResponse(opts) {
  return { status: 429, headers: {}, body: {} };
}`,
      solution: `function rateLimitedResponse({ limit, windowSec, resetInSec, policy }) {
  const t = Math.ceil(resetInSec);
  return {
    status: 429,
    headers: {
      "Content-Type": "application/problem+json",
      "Retry-After": String(t),
      "RateLimit-Policy": '"' + policy + '";q=' + limit + ";w=" + windowSec,
      RateLimit: '"' + policy + '";r=0;t=' + t,
    },
    body: { type: "https://api.example.com/problems/rate-limited", title: "Too many requests", status: 429 },
  };
}`,
      tests: [
        { description: "Retry-After rounds up", call: `rateLimitedResponse({ limit: 100, windowSec: 60, resetInSec: 12.2, policy: "default" }).headers["Retry-After"]`, expected: "13" },
        { description: "policy header", call: `rateLimitedResponse({ limit: 100, windowSec: 60, resetInSec: 5, policy: "default" }).headers["RateLimit-Policy"]`, expected: "\"default\";q=100;w=60" },
        { description: "RateLimit header", call: `rateLimitedResponse({ limit: 5, windowSec: 1, resetInSec: 0.4, policy: "burst" }).headers.RateLimit`, expected: "\"burst\";r=0;t=1" },
        { description: "body", call: `rateLimitedResponse({ limit: 5, windowSec: 1, resetInSec: 1, policy: "p" }).body.status`, expected: 429, hidden: true },
      ],
      hints: ["Compute `Math.ceil(resetInSec)` once and reuse it.", "Concatenate with the double quotes around the policy name, e.g. `'\"' + policy + '\";q='`."],
      explanation: "A machine-readable 429 lets SDKs back off for exactly the right time instead of guessing, which reduces wasted load on both sides.",
    },
    {
      id: "rate-limit-design",
      kind: "self-check",
      language: "text",
      title: "Design limits for a public API",
      difficulty: "hard",
      prompt: "Design the rate-limiting strategy for a multi-tenant public API with free and pro plans, endpoints `GET /products`, `POST /orders`, `POST /auth/login`, `POST /exports`, running on 12 instances behind a load balancer and a CDN.",
      requirements: ["Keys and limits per endpoint and plan", "Algorithm choice", "Where each limit is enforced", "Headers and failure mode"],
      checklist: [
        "Edge/CDN per-IP limit for coarse protection before traffic reaches the app",
        "Per API key/tenant limits that differ by plan, stored in Redis with atomic operations",
        "`POST /auth/login` limited per IP and per account, independent of API key limits",
        "`POST /exports` has a cost weight or concurrency limit",
        "429 with Retry-After and RateLimit headers; documented limits",
        "Explicit fail-open/fail-closed decision when Redis is unavailable",
      ],
      solution: `Edge (CDN/WAF): 1,000 req/min per IP, fixed window; blocks floods early.
App (Redis, token bucket via Lua, key = tenant:apikey):
  free: capacity 20, refill 1/s (60/min);  pro: capacity 100, refill 20/s (1,200/min)
  GET /products cost 1; POST /orders cost 2; POST /exports cost 50 + max 2 concurrent exports per tenant.
Login: sliding window, 5/min per account and 20/min per IP (/64 for IPv6), plus CAPTCHA after 5 failures. Fail closed.
Other routes: fail open with a per-instance in-memory bucket (limit / 12) if Redis is unreachable.
Responses: RateLimit-Policy and RateLimit on every response; 429 + Retry-After + problem+json when exceeded.
Monitoring: 429 rate per tenant dashboard; alert on spikes; limits documented per plan.`,
      hints: ["Separate protection of infrastructure (edge, per IP) from fairness between customers (per key/tenant).", "Think about which endpoints are expensive or attractive to attackers."],
      explanation: "Good designs layer limits by purpose, key each limit on what it protects, use atomic shared state across instances, and make the contract visible to clients through headers and docs.",
    },
  ],

  quiz: [
    {
      id: "q-boundary",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which algorithm can let a client send nearly twice its limit within a short period around a boundary?",
      options: ["Token bucket", "Fixed window counter", "Sliding window log", "Leaky bucket"],
      answer: 1,
      explanation: "Requests at the end of one window and the start of the next are counted in different windows.",
    },
    {
      id: "q-bucket-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A token bucket has capacity 5 and refills 1 token per second. It is full at t=0. The client sends 5 requests at t=0, then 3 at t=2. How many of the 3 are allowed?",
      options: ["0", "2", "3", "5"],
      answer: 1,
      explanation: "After the burst the bucket is empty; two seconds later it holds 2 tokens, so 2 of the 3 requests pass.",
    },
    {
      id: "q-429-headers",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which belong in a good rate-limit rejection?",
      options: ["Status 429", "`Retry-After`", "A problem details body", "Status 401", "`WWW-Authenticate`"],
      answers: [0, 1, 2],
      explanation: "429 + Retry-After + problem details. 401/WWW-Authenticate are for authentication failures.",
    },
    {
      id: "q-redis-race",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "What is wrong with this distributed limiter?",
      code: { language: "javascript", code: `const n = Number(await redis.get(key) ?? 0);
if (n >= limit) return reject();
await redis.set(key, n + 1, { EX: 60 });
return allow();` },
      options: ["Nothing", "Race: concurrent instances can read the same n and all allow", "SET cannot take an expiry", "GET returns a number so Number() fails"],
      answer: 1,
      explanation: "Read-modify-write across processes is not atomic. Use INCR (and EXPIRE NX) or a Lua script.",
    },
    {
      id: "q-xff",
      format: "boolean",
      category: "scenario",
      difficulty: "medium",
      prompt: "Using the first value of the client-supplied `X-Forwarded-For` header as the rate-limit key is safe because proxies always overwrite it.",
      answer: false,
      explanation: "Proxies usually append to it, so the first value is attacker-controlled. Use only the hop added by your trusted proxy.",
    },
  ],

  recap: [
    "Rate limits and quotas protect capacity, fairness and costs (OWASP API4).",
    "Fixed window is cheap but bursty at boundaries; sliding window counter smooths it with two counters.",
    "Token bucket allows bursts up to capacity and enforces an average rate with lazy refill; leaky bucket smooths output.",
    "Key limits on what they protect: API key, tenant, user, IP, account, route; weight expensive operations.",
    "Reject with 429 + Retry-After + problem details; expose RateLimit/RateLimit-Policy (IETF draft) or document legacy X-RateLimit-*.",
    "Across instances use Redis with atomic INCR or Lua scripts, TTLs on keys and a deliberate failure mode.",
  ],

  flashcards: [
    { id: "fc-429", kind: "definition", front: "429 Too Many Requests", back: "Status for rate-limited requests (RFC 6585); include `Retry-After` and a problem details body." },
    { id: "fc-token", kind: "concept", front: "Token bucket in one sentence", back: "Tokens refill at a steady rate up to a capacity; each request spends a token, allowing bursts up to capacity." },
    { id: "fc-sliding", kind: "syntax", front: "Sliding window counter estimate", back: "`current + previous * (1 - elapsed / window)`" },
    { id: "fc-redis", kind: "interview", front: "How to make a Redis limiter race-free?", back: "Use atomic commands (INCR + EXPIRE NX in MULTI) or a Lua script for multi-step algorithms." },
    { id: "fc-headers", kind: "concept", front: "IETF RateLimit header example", back: "`RateLimit-Policy: \"default\";q=100;w=60` and `RateLimit: \"default\";r=42;t=18`" },
  ],

  references: [
    { label: "RFC 6585: 429 Too Many Requests", url: "https://www.rfc-editor.org/rfc/rfc6585#section-4" },
    { label: "IETF draft: RateLimit header fields for HTTP", url: "https://datatracker.ietf.org/doc/draft-ietf-httpapi-ratelimit-headers/" },
    { label: "MDN: Retry-After", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Retry-After" },
    { label: "NestJS: Rate limiting", url: "https://docs.nestjs.com/security/rate-limiting" },
    { label: "OWASP API4:2023 Unrestricted Resource Consumption", url: "https://owasp.org/API-Security/editions/2023/en/0xa4-unrestricted-resource-consumption/" },
  ],
};

export default rateLimiting;
