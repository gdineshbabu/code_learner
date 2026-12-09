import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 8: Rate limiting                                                    */
/* -------------------------------------------------------------------------- */

const rateLimiting: Lesson = {
  slug: "rate-limiting",
  title: "Rate Limiting: Fixed Window, Sliding Log, Sliding Counter and Token Bucket",
  level: "intermediate",
  minutes: 45,
  summary: "Implement the main rate-limiting algorithms on Redis, understand their accuracy and memory trade-offs, and make them atomic with Lua.",
  objectives: [
    "Implement fixed-window and sliding-window limiters with INCR and sorted sets",
    "Implement a token bucket and explain bursts vs sustained rate",
    "Make limiter logic atomic with a Lua script",
    "Return correct HTTP 429 responses with Retry-After and rate-limit headers",
  ],
  keyConcepts: ["Fixed window counter", "Boundary burst", "Sliding log (sorted set)", "Sliding window counter (weighted)", "Token bucket", "Leaky bucket", "Atomicity with Lua", "429 Too Many Requests", "Retry-After"],

  what: `A **rate limiter** caps how many operations a client (user, API key, IP address, tenant) may perform per unit of time, such as "100 requests per minute" or "5 login attempts per 15 minutes". Requests over the limit are rejected (HTTP **429 Too Many Requests**) or delayed.

Redis is the standard backing store for distributed limiters because every app instance shares the same counters and Redis can update them atomically in well under a millisecond. The common algorithms are **fixed window**, **sliding log**, **sliding window counter** and **token bucket** (with its sibling, the **leaky bucket**).`,

  why: `Without limits, one misbehaving client can exhaust capacity for everyone: a scraper hammering search, a retry loop gone wrong, credential-stuffing on the login endpoint, or a tenant whose batch job saturates a shared database. Rate limits provide:

- **Protection** of downstream resources (databases, paid third-party APIs).
- **Fairness** between tenants or users.
- **Security** against brute force and enumeration.
- **Commercial tiers** ("free plan: 1,000 calls/day").

The algorithm matters: a naive fixed window lets a client send **twice** the limit in a short burst around a window boundary, and a non-atomic implementation lets concurrent requests slip past the limit.`,

  how: `- **Fixed window:** key per client per window (\`rl:{user}:{floor(now/60s)}\`). \`INCR\` it, set \`EXPIRE\` on first use, reject when the count exceeds the limit. 1 key per client, O(1). Weakness: bursts at window edges.
- **Sliding log:** a sorted set per client whose members are request IDs scored by timestamp. On each request: \`ZREMRANGEBYSCORE\` entries older than the window, \`ZCARD\` to count, \`ZADD\` if allowed. Exact, but memory grows with the limit (one entry per request).
- **Sliding window counter:** keep the current and previous fixed-window counts and estimate \`count = current + previous × (remaining fraction of previous window)\`. O(1) memory and very close to exact.
- **Token bucket:** a bucket holds up to \`capacity\` tokens and refills at \`rate\` tokens/second; each request takes a token. Store \`tokens\` and \`last_refill\` in a hash; on each request compute the refill since last time, cap at capacity, then take. Allows controlled bursts up to the capacity while enforcing the long-term average.

Any algorithm that reads state, decides and writes must run **atomically**, which in Redis means a single command, \`MULTI\`, or (for anything with logic) a **Lua script**.`,

  subtopics: [
    {
      title: "Fixed window with INCR and EXPIRE",
      body: `The simplest production limiter. Atomicity detail: \`INCR\` and \`EXPIRE\` must not be separated by a crash, so either use a script or set the TTL unconditionally in the same \`MULTI\` (re-setting the expiry each time to the window end with \`EXPIREAT\` is harmless). Windows aligned to the clock (\`floor(now / window)\`) make all clients reset at the same moment, which itself causes synchronized bursts; per-client offsets or the sliding algorithms avoid that.`,
      code: {
        language: "bash",
        code: `# 100 requests per minute for user 42, window starting at minute 29061712
127.0.0.1:6379> MULTI
OK
127.0.0.1:6379(TX)> INCR rl:42:29061712
QUEUED
127.0.0.1:6379(TX)> EXPIRE rl:42:29061712 60 NX
QUEUED
127.0.0.1:6379(TX)> EXEC
1) (integer) 1
2) (integer) 1`,
      },
    },
    {
      title: "Sliding log with a sorted set",
      body: `Each request adds a member scored by its timestamp; the count of members within the window is exact. Use a unique member (timestamp plus a random suffix or request ID), otherwise two requests in the same millisecond collapse into one member. Memory is O(limit) per client, fine for "10 per minute" on login, expensive for "10,000 per hour" on a public API.`,
      code: {
        language: "bash",
        code: `# window 60 s, limit 10, now = 1733650000123 ms
ZREMRANGEBYSCORE rl:log:42 -inf 1733649940123   # drop entries older than 60 s
ZCARD rl:log:42                                 # -> (integer) 7, under the limit
ZADD rl:log:42 1733650000123 1733650000123-a9f2
PEXPIRE rl:log:42 60000`,
      },
    },
    {
      title: "Token bucket in Lua",
      body: `The token bucket is the most flexible algorithm: \`capacity\` sets the allowed burst, \`rate\` the sustained throughput, and a request may cost more than one token (e.g. weighted by payload size). The state is two numbers, so memory is constant. Implement it as a script so computing the refill and taking a token happen atomically. Pass the current time from the script with \`redis.call('TIME')\` (allowed in scripts since Redis 5 with effects replication) or from the client; using the server clock avoids skew between app instances.`,
      code: {
        language: "text",
        code: `-- KEYS[1] = bucket key, ARGV = capacity, refill_per_sec, cost
local capacity = tonumber(ARGV[1])
local rate     = tonumber(ARGV[2])
local cost     = tonumber(ARGV[3])
local t        = redis.call('TIME')
local now      = tonumber(t[1]) * 1000 + math.floor(tonumber(t[2]) / 1000)

local state  = redis.call('HMGET', KEYS[1], 'tokens', 'ts')
local tokens = tonumber(state[1]) or capacity
local ts     = tonumber(state[2]) or now

tokens = math.min(capacity, tokens + (now - ts) / 1000 * rate)
local allowed = tokens >= cost
if allowed then tokens = tokens - cost end

redis.call('HSET', KEYS[1], 'tokens', tokens, 'ts', now)
redis.call('PEXPIRE', KEYS[1], math.ceil(capacity / rate * 1000))
return { allowed and 1 or 0, tostring(tokens) }`,
      },
    },
    {
      title: "Choosing keys, limits and responses",
      body: `- **Identity:** limit by API key or user ID when authenticated; by IP (careful with NAT and proxies: use the right \`X-Forwarded-For\` hop) when not. Layer limits: per-IP on login *and* per-account.
- **Responses:** return \`429\` with \`Retry-After\` and informative headers (\`RateLimit-Limit\`, \`RateLimit-Remaining\`, \`RateLimit-Reset\` from the IETF draft, or the common \`X-RateLimit-*\`).
- **Failure policy:** decide whether to **fail open** (allow requests when Redis is down, typical for general APIs) or **fail closed** (deny, typical for login brute-force protection).
- **Cluster:** keep all keys of one limiter in one slot with hash tags (\`rl:{user42}:...\`) so scripts work.`,
    },
  ],

  syntax: {
    body: "Building blocks used by the limiters:",
    code: {
      language: "bash",
      code: `INCR key                          # fixed window counter
EXPIRE key seconds NX             # TTL only if none yet (7.0+)
ZADD key score member             # sliding log entry
ZREMRANGEBYSCORE key -inf (cutoff # drop old entries
ZCARD key                         # count in window
HMGET key tokens ts | HSET key tokens t ts n   # token bucket state
EVALSHA sha 1 key arg...          # run the limiter atomically
TIME                              # server time: seconds, microseconds`,
    },
  },

  examples: [
    {
      id: "boundary-burst",
      title: "Fixed window boundary burst vs sliding log",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Limit: 5 requests per 60 s. A client sends 5 requests at t=59.000 s
// and 5 more at t=60.000 s, ten requests within about one second.
function fixedWindow(limit, windowMs) {
  const counts = new Map();
  return (now) => {
    const w = Math.floor(now / windowMs);
    const n = (counts.get(w) ?? 0) + 1;
    counts.set(w, n);
    return n <= limit;
  };
}
function slidingLog(limit, windowMs) {
  const log = [];
  return (now) => {
    while (log.length && log[0] <= now - windowMs) log.shift();
    if (log.length >= limit) return false;
    log.push(now);
    return true;
  };
}

for (const [name, limiter] of [["fixed window", fixedWindow(5, 60000)], ["sliding log", slidingLog(5, 60000)]]) {
  let allowed = 0;
  for (let i = 0; i < 5; i++) if (limiter(59000 + i)) allowed++;
  for (let i = 0; i < 5; i++) if (limiter(60000 + i)) allowed++;
  console.log(name + " allowed in 1.005 s:", allowed);
}`,
      expectedOutput: `fixed window allowed in 1.005 s: 10
sliding log allowed in 1.005 s: 5`,
      explanation: "The fixed window resets at t=60 s, so the second burst lands in a fresh window: the client gets 2× the limit in about a second. The sliding log always looks back exactly 60 s from now and correctly refuses the second burst. The sliding window counter approximates the log with two counters, removing most of this burst at O(1) memory.",
    },
    {
      id: "sliding-counter",
      title: "Sliding window counter estimate",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Previous window (60 s) had 80 requests; current window has 30 so far.
// We are 15 s into the current window, so 45 s of the previous window still overlaps.
function estimate(prevCount, currCount, elapsedInWindowMs, windowMs) {
  const overlap = (windowMs - elapsedInWindowMs) / windowMs;
  return currCount + prevCount * overlap;
}

const limit = 100;
const est = estimate(80, 30, 15000, 60000);
console.log("estimated requests in last 60 s:", est);
console.log("allow next request?", est + 1 <= limit);

const later = estimate(80, 30, 45000, 60000);
console.log("45 s into the window:", later, "allow?", later + 1 <= limit);`,
      expectedOutput: `estimated requests in last 60 s: 90
allow next request? true
45 s into the window: 50 allow? true`,
      explanation: "The algorithm assumes the previous window's requests were evenly spread, weighting them by how much of that window still falls inside the sliding 60 s. Cloudflare reported this approximation within a fraction of a percent of exact in production while using two counters per client. In Redis: `INCR` the current window key and `GET` the previous one in one script.",
    },
    {
      id: "token-bucket-trace",
      title: "Token bucket: bursts then steady rate",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// capacity 3 (max burst), refill 1 token/second
function bucket(capacity, ratePerSec) {
  let tokens = capacity, last = 0;
  return (now) => {
    tokens = Math.min(capacity, tokens + ((now - last) / 1000) * ratePerSec);
    last = now;
    if (tokens >= 1) { tokens -= 1; return "ok"; }
    return "429 retry in " + Math.ceil(((1 - tokens) / ratePerSec) * 1000) + " ms";
  };
}

const take = bucket(3, 1);
const times = [0, 0, 0, 0, 500, 1000, 1000, 4000, 4000, 4000, 4000];
for (const t of times) console.log("t=" + t, take(t));`,
      expectedOutput: `t=0 ok
t=0 ok
t=0 ok
t=0 429 retry in 1000 ms
t=500 429 retry in 500 ms
t=1000 ok
t=1000 429 retry in 1000 ms
t=4000 ok
t=4000 ok
t=4000 ok
t=4000 429 retry in 1000 ms`,
      explanation: "The full bucket absorbs a burst of 3, then requests succeed at the refill rate of 1/s. After an idle period the bucket refills to capacity (not beyond), allowing another burst of 3. Computing refill lazily on each request means no background timers: the state is just `tokens` and `last`, exactly what the Lua version stores in a hash. The `Retry-After` value falls out of the maths.",
    },
    {
      id: "express-middleware",
      title: "Real-world: Express middleware with a Lua fixed window",
      level: "real-world",
      language: "javascript",
      code: `// node-redis v4+, Express 5
const SCRIPT = \`
local n = redis.call('INCR', KEYS[1])
if n == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end
return { n, redis.call('PTTL', KEYS[1]) }\`;

export function rateLimit(redis, { limit, windowMs, keyFn }) {
  return async (req, res, next) => {
    const id = keyFn(req);
    const window = Math.floor(Date.now() / windowMs);
    const key = \`rl:{\${id}}:\${window}\`;
    let count, pttl;
    try {
      [count, pttl] = await redis.eval(SCRIPT, { keys: [key], arguments: [String(windowMs)] });
    } catch {
      return next(); // fail open if Redis is unavailable
    }
    res.set("RateLimit-Limit", String(limit));
    res.set("RateLimit-Remaining", String(Math.max(0, limit - count)));
    res.set("RateLimit-Reset", String(Math.ceil(pttl / 1000)));
    if (count > limit) {
      res.set("Retry-After", String(Math.ceil(pttl / 1000)));
      return res.status(429).json({ error: "rate_limited" });
    }
    next();
  };
}

// app.use("/api", rateLimit(redis, { limit: 100, windowMs: 60_000, keyFn: (r) => r.get("x-api-key") ?? r.ip }));`,
      explanation: "The script makes INCR + PEXPIRE atomic and returns the remaining TTL for headers in one round trip. The hash tag `{id}` keeps it Cluster-safe. Failing open keeps the API available if Redis is down; for login protection you would fail closed instead. Libraries such as `rate-limiter-flexible` implement all these algorithms with the same ideas.",
    },
  ],

  visualization: {
    id: "sd-rate-limiter",
    caption: "Fire requests at different rates and switch between fixed window, sliding window and token bucket. Watch the burst at window boundaries and how the bucket refills between bursts.",
  },

  internals: `### Why atomicity matters

A limiter that does \`GET\`, compares in the app, then \`INCR\` lets N concurrent requests all read "99" and all pass a limit of 100. Inside Redis, a script or single command runs with nothing interleaved, so the check and the update are one step. This also applies across app instances: correctness depends only on Redis's serial execution, not on any coordination between your servers.

### Clock sources

Fixed windows computed from the app's clock make each instance's window boundaries depend on its NTP state; skew of a few hundred ms is usually harmless. Token buckets are more sensitive because refill is computed from time differences: if instance A's clock is ahead, it refills more. Using \`redis.call('TIME')\` inside the script gives every request the same clock. (Before Redis 5, non-deterministic commands like TIME followed by writes were rejected in scripts because scripts were replicated verbatim; since effects replication became the default, it is allowed.)

### Memory per algorithm

| Algorithm | Keys per client | Memory per client |
|---|---|---|
| Fixed window | 1 (rotating) | ~ 60–80 bytes |
| Sliding window counter | 2 | ~ 2 × fixed |
| Token bucket | 1 hash | ~ 100 bytes |
| Sliding log | 1 zset | O(limit) entries, ~ 50–100 bytes each |

At 10 million clients, a sliding log with a limit of 1,000 would need hundreds of GB; the counter-based algorithms need about 1 GB.

> [!TIP]
> Rate limiting at the edge (API gateway, CDN, load balancer) and in Redis are complementary: the edge stops floods cheaply, Redis enforces precise per-user or per-tenant quotas.`,

  mistakes: [
    {
      title: "Non-atomic read-check-increment",
      explanation: "Concurrent requests read the same count and all pass.",
      wrong: { language: "javascript", code: `const n = Number(await redis.get(key) ?? 0);\nif (n >= limit) return reject();\nawait redis.incr(key);` },
      right: { language: "javascript", code: `const n = await redis.incr(key); // atomic; compare the returned value\nif (n === 1) await redis.pExpire(key, windowMs); // better: do both in one Lua script\nif (n > limit) return reject();` },
    },
    {
      title: "Using the same member for sliding-log entries in one millisecond",
      explanation: "ZADD with member = timestamp merges concurrent requests into one entry, undercounting. Append a unique suffix or request ID.",
      wrong: { language: "bash", code: `ZADD rl:log:42 1733650000123 1733650000123` },
      right: { language: "bash", code: `ZADD rl:log:42 1733650000123 1733650000123-7f3a9c` },
    },
    {
      title: "Forgetting TTLs on limiter keys",
      explanation: "Every distinct client creates keys; without TTLs they accumulate forever. Expire window keys at window end and buckets after they would be full again.",
    },
    {
      title: "Limiting by IP behind a proxy using the wrong address",
      explanation: "Behind a load balancer every request may appear to come from the proxy IP, so one limit applies to all users. Configure trusted proxies (e.g. Express `trust proxy`) to read the client address from `X-Forwarded-For` correctly.",
    },
  ],

  bestPractices: [
    "Run limiter logic in a Lua script or single atomic command; never read-then-write from the app.",
    "Prefer token bucket or sliding window counter for public APIs; sliding log for low-limit, high-precision cases like login.",
    "Return 429 with Retry-After and RateLimit headers so well-behaved clients back off.",
    "Decide fail-open vs fail-closed per endpoint and test it.",
    "Use hash tags so all keys of one limiter live in one Cluster slot, and set TTLs on everything.",
  ],

  interview: [
    {
      question: "Compare fixed window, sliding log, sliding window counter and token bucket.",
      answer: "Fixed window: one counter per window, O(1), but allows up to 2× the limit around boundaries. Sliding log: exact, stores each request timestamp in a sorted set, O(limit) memory. Sliding window counter: weights the previous window's count by its overlap, near-exact with two counters. Token bucket: tokens refill at a steady rate up to a capacity, allowing controlled bursts with constant memory; it is the most flexible and supports weighted costs.",
      level: "intermediate",
    },
    {
      question: "How do you make a Redis rate limiter correct with many app instances?",
      answer: "Keep all state in Redis and make each decision atomic: a single INCR whose return value is compared, or a Lua script that refills/counts and updates in one step. Use the server's TIME inside the script to avoid clock skew between instances, set TTLs so state cleans itself up, and use hash tags for Cluster.",
      level: "intermediate",
    },
    {
      question: "Redis is down. Should your rate limiter allow or deny requests?",
      answer: "It depends on what the limit protects. For general API quotas, fail open (allow) with alerts, because availability matters more than perfect enforcement. For security limits such as login attempts or OTP verification, fail closed (deny) or fall back to a conservative in-process limiter, because failing open would enable brute force during the outage.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "fixed-window-limiter",
      title: "Fixed-window limiter with remaining and reset",
      difficulty: "easy",
      language: "javascript",
      prompt: "Implement `createFixedWindow({ limit, windowMs, clock })` returning `hit(id)` → `{ allowed, remaining, resetMs }`. Windows are aligned to `Math.floor(clock() / windowMs)`. `remaining` is `max(0, limit - count)`; `resetMs` is milliseconds until the current window ends. Count every hit (including rejected ones), just like `INCR`. Delete counters of old windows so memory does not grow.",
      requirements: ["Separate counters per id and window", "Rejected hits still increment", "resetMs = windowEnd - now", "Old windows are cleaned up"],
      input: `const rl = createFixedWindow({ limit: 2, windowMs: 1000, clock: () => 250 }); rl.hit("a"); rl.hit("a"); rl.hit("a")`,
      expectedOutput: `{ allowed: false, remaining: 0, resetMs: 750 }`,
      starter: `function createFixedWindow({ limit, windowMs, clock }) {
  return {
    hit(id) { return { allowed: true, remaining: limit, resetMs: windowMs }; },
  };
}
`,
      hints: [
        "Use a Map keyed by id storing `{ window, count }`; if the stored window differs from the current one, reset count to 0.",
        "`const window = Math.floor(clock() / windowMs)`; window end is `(window + 1) * windowMs`.",
        "Storing only the latest window per id is the cleanup (like a key that expires at window end).",
      ],
      tests: [
        { description: "allows up to the limit", call: `(() => { const rl = createFixedWindow({ limit: 2, windowMs: 1000, clock: () => 250 }); return [rl.hit("a"), rl.hit("a"), rl.hit("a")]; })()`, expected: [{ allowed: true, remaining: 1, resetMs: 750 }, { allowed: true, remaining: 0, resetMs: 750 }, { allowed: false, remaining: 0, resetMs: 750 }] },
        { description: "ids are independent", call: `(() => { const rl = createFixedWindow({ limit: 1, windowMs: 1000, clock: () => 0 }); return [rl.hit("a").allowed, rl.hit("b").allowed, rl.hit("a").allowed]; })()`, expected: [true, true, false] },
        { description: "new window resets", call: `(() => { let t = 900; const rl = createFixedWindow({ limit: 1, windowMs: 1000, clock: () => t }); const a = rl.hit("a").allowed; const b = rl.hit("a").allowed; t = 1000; const c = rl.hit("a"); return [a, b, c]; })()`, expected: [true, false, { allowed: true, remaining: 0, resetMs: 1000 }] },
      ],
      solution: `function createFixedWindow({ limit, windowMs, clock }) {
  const counters = new Map(); // id -> { window, count }
  return {
    hit(id) {
      const now = clock();
      const window = Math.floor(now / windowMs);
      let c = counters.get(id);
      if (!c || c.window !== window) {
        c = { window, count: 0 };
        counters.set(id, c); // replaces the old window: cleanup
      }
      c.count++;
      return {
        allowed: c.count <= limit,
        remaining: Math.max(0, limit - c.count),
        resetMs: (window + 1) * windowMs - now,
      };
    },
  };
}`,
      explanation: "This mirrors `INCR rl:{id}:{window}` with a TTL of the window length: each window has its own counter that disappears after the window. Counting rejected hits matches Redis's INCR-first approach and also penalises clients that keep hammering.",
    },
    {
      kind: "code",
      id: "token-bucket",
      title: "Token bucket with weighted costs and Retry-After",
      difficulty: "hard",
      language: "javascript",
      prompt: `Implement \`createTokenBucket({ capacity, refillPerSec, clock })\` returning \`take(id, cost = 1)\` → \`{ allowed, tokens, retryAfterMs }\`.

- A new id starts with a full bucket.
- Before each decision, refill: \`tokens = min(capacity, tokens + elapsedMs / 1000 * refillPerSec)\`.
- If \`tokens >= cost\`, subtract and return \`allowed: true, retryAfterMs: 0\`.
- Otherwise do not subtract and return \`allowed: false\` with \`retryAfterMs = ceil((cost - tokens) / refillPerSec * 1000)\`.
- If \`cost > capacity\` it can never succeed: return \`allowed: false, retryAfterMs: -1\`.
- Return \`tokens\` rounded to 3 decimals.`,
      requirements: ["Lazy refill from elapsed time", "Never exceed capacity", "Rejected requests do not consume tokens", "Impossible costs return retryAfterMs -1"],
      input: `const tb = createTokenBucket({ capacity: 2, refillPerSec: 1, clock: () => 0 }); tb.take("a"); tb.take("a"); tb.take("a")`,
      expectedOutput: `{ allowed: false, tokens: 0, retryAfterMs: 1000 }`,
      starter: `function createTokenBucket({ capacity, refillPerSec, clock }) {
  return {
    take(id, cost = 1) { return { allowed: true, tokens: capacity, retryAfterMs: 0 }; },
  };
}
`,
      hints: [
        "Store `{ tokens, last }` per id; initialise with `{ tokens: capacity, last: clock() }`.",
        "Refill using `(now - last) / 1000 * refillPerSec`, then set `last = now`.",
        "Round with `Math.round(x * 1000) / 1000` only in the returned object, not in the stored state.",
      ],
      tests: [
        { description: "burst up to capacity then reject", call: `(() => { const tb = createTokenBucket({ capacity: 2, refillPerSec: 1, clock: () => 0 }); return [tb.take("a").allowed, tb.take("a").allowed, tb.take("a")]; })()`, expected: [true, true, { allowed: false, tokens: 0, retryAfterMs: 1000 }] },
        { description: "refills over time", call: `(() => { let t = 0; const tb = createTokenBucket({ capacity: 2, refillPerSec: 2, clock: () => t }); tb.take("a"); tb.take("a"); t = 250; const r1 = tb.take("a"); t = 500; const r2 = tb.take("a"); return [r1, r2]; })()`, expected: [{ allowed: false, tokens: 0.5, retryAfterMs: 250 }, { allowed: true, tokens: 0, retryAfterMs: 0 }] },
        { description: "never exceeds capacity", call: `(() => { let t = 0; const tb = createTokenBucket({ capacity: 3, refillPerSec: 10, clock: () => t }); tb.take("a"); t = 100000; return tb.take("a").tokens; })()`, expected: 2 },
        { description: "weighted cost", call: `(() => { const tb = createTokenBucket({ capacity: 10, refillPerSec: 1, clock: () => 0 }); return [tb.take("a", 7), tb.take("a", 7)]; })()`, expected: [{ allowed: true, tokens: 3, retryAfterMs: 0 }, { allowed: false, tokens: 3, retryAfterMs: 4000 }] },
        { description: "impossible cost", call: `(() => { const tb = createTokenBucket({ capacity: 5, refillPerSec: 1, clock: () => 0 }); return tb.take("a", 6); })()`, expected: { allowed: false, tokens: 5, retryAfterMs: -1 }, hidden: true },
      ],
      solution: `function createTokenBucket({ capacity, refillPerSec, clock }) {
  const buckets = new Map();
  const round = (x) => Math.round(x * 1000) / 1000;

  return {
    take(id, cost = 1) {
      const now = clock();
      let b = buckets.get(id);
      if (!b) {
        b = { tokens: capacity, last: now };
        buckets.set(id, b);
      }
      b.tokens = Math.min(capacity, b.tokens + ((now - b.last) / 1000) * refillPerSec);
      b.last = now;

      if (cost > capacity) return { allowed: false, tokens: round(b.tokens), retryAfterMs: -1 };
      if (b.tokens >= cost) {
        b.tokens -= cost;
        return { allowed: true, tokens: round(b.tokens), retryAfterMs: 0 };
      }
      const retryAfterMs = Math.ceil(((cost - b.tokens) / refillPerSec) * 1000);
      return { allowed: false, tokens: round(b.tokens), retryAfterMs };
    },
  };
}`,
      explanation: "The bucket state is two numbers, refilled lazily from elapsed time, which is exactly what the Lua script stores in a hash and why the algorithm needs no background job. Capacity bounds bursts; the refill rate bounds the average. `retryAfterMs` is the time needed to accumulate the missing tokens, which you send back as `Retry-After`.",
    },
  ],

  quiz: [
    {
      id: "q-fixed-burst",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "With a fixed-window limit of 100/minute, what is the maximum a client can send within any ~1 second span?",
      options: ["100", "200", "101", "Unlimited"],
      answer: 1,
      explanation: "100 at the end of one window and 100 at the start of the next.",
    },
    {
      id: "q-sliding-memory",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which algorithm's memory grows with the limit size?",
      options: ["Fixed window", "Sliding window counter", "Sliding log", "Token bucket"],
      answer: 2,
      explanation: "The sliding log stores one sorted-set entry per request in the window.",
    },
    {
      id: "q-token-burst",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A token bucket has capacity 10 and refills 2 tokens/s. It has been idle for a minute. How many requests can succeed immediately?",
      options: ["2", "10", "120", "130"],
      answer: 1,
      explanation: "Refill is capped at the capacity, so the bucket holds 10 tokens.",
    },
    {
      id: "q-atomic-limiter",
      format: "boolean",
      category: "bug",
      difficulty: "easy",
      prompt: "`GET` the counter, compare in the app, then `INCR` is a correct limiter when many app instances run concurrently.",
      answer: false,
      explanation: "Concurrent requests read the same value and all pass. Compare INCR's return value or use a Lua script.",
    },
    {
      id: "q-429",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which HTTP response header tells a rate-limited client how long to wait before retrying?",
      accepted: ["Retry-After"],
      explanation: "`Retry-After` (seconds or an HTTP date) accompanies 429 responses.",
    },
  ],

  recap: [
    "Fixed window: INCR + TTL, cheap, but up to 2× bursts at boundaries.",
    "Sliding log: exact via sorted set timestamps, O(limit) memory.",
    "Sliding window counter: weighted previous + current counts, near-exact in O(1).",
    "Token bucket: capacity = burst, refill rate = average; state is two numbers refilled lazily.",
    "Make limiter decisions atomic with Lua, use server TIME, set TTLs and return 429 + Retry-After.",
  ],

  flashcards: [
    { id: "fc-tb", kind: "definition", front: "Token bucket", back: "Tokens refill at a fixed rate up to a capacity; each request consumes tokens. Capacity = burst size, rate = sustained throughput." },
    { id: "fc-boundary", kind: "concept", front: "Fixed window weakness", back: "Requests at the end of one window plus the start of the next can reach 2× the limit." },
    { id: "fc-slog", kind: "syntax", front: "Sliding log commands", back: "`ZREMRANGEBYSCORE key -inf cutoff`, `ZCARD key`, `ZADD key now uniqueId`, `PEXPIRE key window` in one script." },
    { id: "fc-failopen", kind: "interview", front: "Fail open or closed?", back: "Open for general quotas (availability), closed for security limits like login attempts." },
  ],

  references: [
    { label: "Redis tutorial: Rate limiting", url: "https://redis.io/learn/howtos/ratelimiting" },
    { label: "Cloudflare blog: How we built rate limiting capable of scaling to millions of domains", url: "https://blog.cloudflare.com/counting-things-a-lot-of-different-things/" },
    { label: "IETF draft: RateLimit header fields for HTTP", url: "https://datatracker.ietf.org/doc/draft-ietf-httpapi-ratelimit-headers/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 9: Distributed locks                                                */
/* -------------------------------------------------------------------------- */

const distributedLocks: Lesson = {
  slug: "distributed-locks",
  title: "Distributed Locks: SET NX PX, Safe Release, Redlock and Fencing Tokens",
  level: "advanced",
  minutes: 45,
  summary: "Build a correct single-instance Redis lock, release and extend it safely, understand Redlock and its criticisms, and protect resources with fencing tokens.",
  objectives: [
    "Acquire a lock with SET key token NX PX ttl and release it with an atomic compare-and-delete",
    "Explain why every lock needs a TTL and why the TTL makes locks unsafe without fencing",
    "Describe the Redlock algorithm and the main criticisms of it",
    "Decide between efficiency locks and correctness locks, and use fencing tokens for the latter",
  ],
  keyConcepts: ["Mutual exclusion", "SET NX PX", "Random owner token", "Compare-and-delete release", "Lock extension (watchdog)", "Redlock quorum", "Clock drift / process pauses", "Fencing tokens", "Efficiency vs correctness locks"],

  what: `A **distributed lock** ensures that only one process among many (across machines) performs some action at a time: run the nightly billing job once, rebuild a cache entry once, process a given order once.

With Redis, a lock is simply a key: whoever creates \`lock:<resource>\` first owns the lock. Creation must be atomic and conditional (\`SET ... NX\`), the key must expire (\`PX\`) so a crashed owner does not hold it forever, and release must only delete the key if it still belongs to you. **Redlock** is an algorithm that extends this across several independent Redis primaries. **Fencing tokens** make locks safe even when timing assumptions break.`,

  why: `Locks look simple and fail in subtle ways:

- Forget the TTL and a worker crash leaves the lock held forever: the job never runs again until someone deletes the key by hand.
- Use a plain \`DEL\` to release, and a slow worker whose lock already expired deletes **someone else's** lock, letting a third worker in: now two hold it.
- Assume the TTL guarantees exclusivity, and a long garbage-collection pause, VM migration or network delay lets the lock expire while the old owner still believes it holds it, and two writers corrupt data.

Knowing exactly which guarantees a Redis lock provides is the difference between "duplicate email sent occasionally" (often acceptable) and "two payments captured" (not acceptable).`,

  how: `**Acquire:** \`SET lock:invoice:981 <random token> NX PX 30000\`. \`OK\` means you own it for 30 s; nil means someone else does. The token (a UUID) identifies the owner.

**Release:** a Lua script deletes the key only if its value equals your token:
\`if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) else return 0 end\`.
Because the script is atomic, the check and the delete cannot be separated.

**Extend:** for work that may exceed the TTL, a background "watchdog" periodically extends the TTL with a similar compare-and-\`PEXPIRE\` script while the work is still running (Redisson popularised this).

**Redlock** (N independent primaries, typically 5): get the current time; try to acquire the same key with the same token on each instance with a short per-instance timeout; the lock is acquired if a **majority** (N/2 + 1) succeeded and the elapsed time is less than the TTL; the remaining validity is \`TTL − elapsed − clock drift allowance\`. On failure, release on all instances.

**Fencing:** each successful acquisition also obtains a monotonically increasing number (e.g. \`INCR lock:invoice:981:fence\`). The protected resource (database, storage service) remembers the highest token it has seen and **rejects writes carrying an older token**, so a paused former owner cannot do damage after its lock expired.`,

  subtopics: [
    {
      title: "Single-instance lock done right",
      body: `Requirements: atomic conditional create (\`NX\`), automatic expiry (\`PX\`), unique owner token, and owner-checked release. TTL choice: longer than the 99.9th-percentile duration of the critical section, but short enough that recovery after a crash is acceptable. If a replica is promoted after the primary crashed before replicating the lock key, two clients can hold the "same" lock: a single Redis primary with async replication is **not** a perfectly safe lock service. For most efficiency-oriented locks that risk is acceptable.`,
      code: {
        language: "bash",
        code: `127.0.0.1:6379> SET lock:report:daily 4f1c-9a NX PX 30000
OK
127.0.0.1:6379> SET lock:report:daily 77aa-01 NX PX 30000
(nil)
127.0.0.1:6379> EVAL "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) else return 0 end" 1 lock:report:daily 77aa-01
(integer) 0
127.0.0.1:6379> EVAL "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) else return 0 end" 1 lock:report:daily 4f1c-9a
(integer) 1`,
      },
    },
    {
      title: "Efficiency locks vs correctness locks",
      body: `Martin Kleppmann's distinction is the most useful decision tool:

- **Efficiency lock:** prevents doing the same work twice (recomputing a cache entry, sending a digest email). If it occasionally fails and work runs twice, the cost is small. A single Redis instance with \`SET NX PX\` is fine.
- **Correctness lock:** two concurrent holders would corrupt data or violate business rules (double charge, overwritten file). Here **no** lease-based lock is enough on its own, because a process can pause for longer than the lease. Use fencing tokens checked by the resource, or move the invariant into the database (unique constraints, \`SELECT … FOR UPDATE\`, optimistic version columns, idempotency keys).`,
    },
    {
      title: "Redlock and its critics",
      body: `Redlock aims to tolerate the failure of a minority of Redis nodes without the replication-failover issue. Criticisms (Kleppmann, 2016): it depends on bounded network delay, bounded process pauses and bounded clock drift; a GC pause after acquiring, or a clock jump on one node (e.g. NTP step) can let two clients believe they hold the lock; and it generates no fencing token, so the resource cannot reject stale holders. Antirez's response argued that with monotonic clocks and careful configuration the assumptions are reasonable, and that a random token can serve for check-and-set at the resource.

Practical stance: Redlock costs 5 independent primaries and adds latency, but does not deliver the guarantees needed for correctness locks; for efficiency locks a single instance is enough. For correctness, use a consensus system (etcd, ZooKeeper, Consul) **with fencing**, or put the invariant in your database.`,
    },
    {
      title: "Fencing tokens",
      body: `A fencing token is a number that increases with each lock grant. The client sends it with every write; the storage layer stores the highest token seen per resource and rejects writes with a lower one. Even if client 1 pauses for a minute, its lock expires, client 2 acquires with token 34 and writes, client 1 wakes up and writes with token 33: the write is rejected. In SQL this is simply \`UPDATE ... SET fence = $token WHERE id = $id AND fence < $token\`.`,
      code: {
        language: "sql",
        code: `-- The resource enforces ordering, not the lock service.
UPDATE invoices
SET status = 'sent', fence = 34
WHERE id = 981 AND fence < 34;   -- 1 row: accepted

UPDATE invoices
SET status = 'draft', fence = 33
WHERE id = 981 AND fence < 33;   -- 0 rows: stale holder rejected`,
      },
    },
  ],

  syntax: {
    body: "Lock commands and scripts:",
    code: {
      language: "bash",
      code: `# acquire (OK or nil)
SET lock:<resource> <token> NX PX <ttl_ms>

# release (1 if released, 0 if not ours)
EVAL "if redis.call('GET',KEYS[1])==ARGV[1] then return redis.call('DEL',KEYS[1]) else return 0 end" 1 lock:<resource> <token>

# extend (1 if extended, 0 if not ours)
EVAL "if redis.call('GET',KEYS[1])==ARGV[1] then return redis.call('PEXPIRE',KEYS[1],ARGV[2]) else return 0 end" 1 lock:<resource> <token> <ttl_ms>

# fencing token
INCR lock:<resource>:fence`,
    },
  },

  examples: [
    {
      id: "wrong-release",
      title: "Why release must check the owner token",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `let now = 0;
const store = new Map(); // key -> { value, expiresAt }
const alive = (k) => { const e = store.get(k); if (e && e.expiresAt <= now) store.delete(k); return store.get(k); };
const setNxPx = (k, v, ttl) => (alive(k) ? null : (store.set(k, { value: v, expiresAt: now + ttl }), "OK"));
const del = (k) => (alive(k) ? (store.delete(k), 1) : 0);
const safeRelease = (k, token) => (alive(k)?.value === token ? del(k) : 0);

for (const mode of ["DEL", "compare-and-delete"]) {
  store.clear(); now = 0;
  setNxPx("lock", "A", 1000);          // A acquires
  now = 1500;                           // A pauses longer than the TTL; lock expires
  setNxPx("lock", "B", 1000);          // B acquires
  if (mode === "DEL") del("lock"); else safeRelease("lock", "A"); // A finishes and releases
  const c = setNxPx("lock", "C", 1000); // C tries
  console.log(mode + ": C acquired?", c === "OK", "| holder:", alive("lock").value);
}`,
      expectedOutput: `DEL: C acquired? true | holder: C
compare-and-delete: C acquired? false | holder: B`,
      explanation: "With a plain DEL, A deletes B's lock and C gets in while B is still working: two holders. The compare-and-delete release sees the lock no longer has A's token and does nothing. Note it does not fix the deeper problem (A worked past its lease while B also worked); only fencing at the resource fixes that.",
    },
    {
      id: "redlock-math",
      title: "Redlock quorum and validity time",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function redlockResult({ instances, acquired, ttlMs, elapsedMs, driftFactor = 0.01 }) {
  const quorum = Math.floor(instances / 2) + 1;
  const drift = Math.round(ttlMs * driftFactor) + 2; // allowance for clock drift
  const validity = ttlMs - elapsedMs - drift;
  const ok = acquired >= quorum && validity > 0;
  return { quorum, validity, ok };
}

console.log(redlockResult({ instances: 5, acquired: 3, ttlMs: 10000, elapsedMs: 37 }));
console.log(redlockResult({ instances: 5, acquired: 2, ttlMs: 10000, elapsedMs: 37 }));
console.log(redlockResult({ instances: 5, acquired: 5, ttlMs: 10000, elapsedMs: 9950 }));`,
      expectedOutput: `{ quorum: 3, validity: 9861, ok: true }
{ quorum: 3, validity: 9861, ok: false }
{ quorum: 3, validity: -52, ok: false }`,
      explanation: "A majority is required so that two clients cannot both get a quorum at once. The validity time subtracts how long acquisition took plus a drift allowance; if acquisition was so slow that little or no validity remains (third case), the client must release everywhere and retry. The whole calculation assumes clocks and pauses behave, which is exactly what critics question.",
    },
    {
      id: "fencing-sim",
      title: "Fencing tokens stop a paused former owner",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `let fenceCounter = 32;                 // INCR lock:invoice:981:fence
const acquire = () => ++fenceCounter;

const storage = { value: "draft", highestToken: 0 };
function write(value, token) {
  if (token <= storage.highestToken) return "rejected (token " + token + " <= " + storage.highestToken + ")";
  storage.highestToken = token;
  storage.value = value;
  return "accepted (token " + token + ")";
}

const t1 = acquire();                  // client 1 gets token 33, then a long GC pause...
const t2 = acquire();                  // ...its lease expires; client 2 gets token 34
console.log("client 2:", write("sent", t2));
console.log("client 1 wakes up:", write("draft", t1));
console.log("final value:", storage.value);`,
      expectedOutput: `client 2: accepted (token 34)
client 1 wakes up: rejected (token 33 <= 34)
final value: sent`,
      explanation: "The lock service can only grant leases; it cannot stop a process that does not know its lease expired. Fencing moves the final check into the resource, which sees writes in order and rejects stale ones. This is why correctness-critical coordination should use a resource that can enforce fencing (a database row version, a storage API with conditional writes).",
    },
    {
      id: "lock-helper",
      title: "Real-world: a lock helper with auto-extension",
      level: "real-world",
      language: "typescript",
      code: `import { randomUUID } from "node:crypto";
import type { RedisClientType } from "redis";

const RELEASE = "if redis.call('GET',KEYS[1])==ARGV[1] then return redis.call('DEL',KEYS[1]) else return 0 end";
const EXTEND = "if redis.call('GET',KEYS[1])==ARGV[1] then return redis.call('PEXPIRE',KEYS[1],ARGV[2]) else return 0 end";

export async function withLock<T>(
  redis: RedisClientType,
  resource: string,
  ttlMs: number,
  fn: (signal: AbortSignal) => Promise<T>,
): Promise<T | null> {
  const key = \`lock:\${resource}\`;
  const token = randomUUID();
  if (!(await redis.set(key, token, { NX: true, PX: ttlMs }))) return null; // someone else has it

  const controller = new AbortController();
  const timer = setInterval(async () => {
    const ok = await redis.eval(EXTEND, { keys: [key], arguments: [token, String(ttlMs)] });
    if (ok === 0) controller.abort(); // lost the lock: tell the work to stop
  }, ttlMs / 3);

  try {
    return await fn(controller.signal);
  } finally {
    clearInterval(timer);
    await redis.eval(RELEASE, { keys: [key], arguments: [token] });
  }
}`,
      explanation: "The helper acquires with a random token, extends the lease every third of the TTL while work continues, aborts the work if extension fails (the lock was lost), and always releases with compare-and-delete. It is a solid efficiency lock. It still cannot protect against a pause longer than the TTL between the last check and a write, so pair it with fencing or database constraints for correctness.",
    },
  ],

  internals: `### Why SET NX PX is atomic

\`SET\` with \`NX\` and \`PX\` is one command: existence check, write and TTL assignment happen together on the main thread. The older \`SETNX\` + \`EXPIRE\` pair could leave a lock without TTL if the client died between them, which is why \`SET\` gained these options in 2.6.12.

### Replication and failover

Replication is asynchronous. A client acquires the lock on the primary; the primary crashes before the write reaches the replica; Sentinel promotes the replica; another client acquires the same lock. \`WAIT 1 100\` after acquiring reduces but does not eliminate the window (WAIT does not make replication strongly consistent and a promoted replica may still be one that did not acknowledge). This is the problem Redlock tries to solve with independent primaries and majorities.

### Timing assumptions

Every lease-based lock relies on: the holder noticing expiry before doing harm (impossible to guarantee across GC pauses, swapping or VM freezes), and the server's notion of TTL roughly matching the client's. Redis expires keys using its own clock; a wall-clock jump on the server can expire a lock early. Redis 7+ uses a monotonic clock for some internal timing, but key TTLs are absolute Unix timestamps.

> [!WARNING]
> No amount of Redis configuration turns a lease into a guarantee of mutual exclusion. If two concurrent holders would be a correctness bug, enforce the invariant in the resource (fencing, unique constraints, conditional writes).`,

  mistakes: [
    {
      title: "Lock without TTL",
      explanation: "A crash leaves the lock held forever.",
      wrong: { language: "bash", code: `SETNX lock:job 1` },
      right: { language: "bash", code: `SET lock:job <uuid> NX PX 30000` },
    },
    {
      title: "Releasing with plain DEL",
      explanation: "If your lock already expired and someone else acquired it, DEL removes their lock.",
      wrong: { language: "javascript", code: `await redis.del("lock:job");` },
      right: { language: "javascript", code: `await redis.eval(RELEASE, { keys: ["lock:job"], arguments: [token] });` },
    },
    {
      title: "Using a constant value instead of a unique token",
      explanation: "`SET lock 1 NX` makes every client's value identical, so compare-and-delete cannot tell owners apart. Use a random UUID per acquisition.",
    },
    {
      title: "Relying on a Redis lock for financial correctness",
      explanation: "Process pauses and failovers can yield two holders. Use database constraints, idempotency keys or fencing tokens for invariants that must never be violated.",
    },
    {
      title: "Spinning in a tight retry loop",
      explanation: "Clients that retry SET NX without delay hammer Redis. Retry with exponential backoff and jitter, and give up after a deadline.",
    },
  ],

  bestPractices: [
    "Acquire with `SET key <uuid> NX PX ttl`; release and extend only with token-checked Lua scripts.",
    "Choose TTLs from measured critical-section durations and extend long work with a watchdog.",
    "Classify each lock as efficiency or correctness; use fencing or DB constraints for the latter.",
    "Retry acquisition with backoff and jitter and a bounded deadline.",
    "Prefer idempotent operations so that occasional double execution is harmless.",
  ],

  interview: [
    {
      question: "How do you implement a distributed lock with Redis correctly?",
      answer: "Acquire with SET lock:<res> <random token> NX PX <ttl>: atomic create-if-absent with expiry. Release with a Lua script that deletes the key only if its value equals your token, so you never delete someone else's lock. Extend long work with a similar token-checked PEXPIRE script. Retry with backoff. Recognise that it is a lease: pauses longer than the TTL can produce two holders, so use fencing for correctness-critical work.",
      level: "intermediate",
    },
    {
      question: "What is Redlock and why is it controversial?",
      answer: "Redlock acquires the same lock on a majority of N independent Redis primaries within a time bound and computes a validity window minus clock drift. It avoids single-primary failover issues. Critics (notably Martin Kleppmann) argue it depends on timing assumptions (bounded pauses, network delay, clock drift) that real systems violate, and that it lacks fencing tokens, so it is not safe for correctness; for efficiency, a single instance suffices.",
      level: "advanced",
    },
    {
      question: "What is a fencing token?",
      answer: "A monotonically increasing number issued with each lock grant and attached to every write. The protected resource remembers the highest token it has accepted and rejects lower ones, so a former lock holder that paused past its lease cannot overwrite newer data.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "lock-service",
      title: "Lock service with safe release and extend",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`createLocks(clock)\` returning:

- \`acquire(resource, token, ttlMs)\` → \`true\` if the lock was free (or expired) and is now held by \`token\`, else \`false\`.
- \`release(resource, token)\` → \`true\` only if the lock is currently held by \`token\` (then it is deleted).
- \`extend(resource, token, ttlMs)\` → \`true\` only if held by \`token\`; sets the expiry to \`clock() + ttlMs\`.
- \`holder(resource)\` → current token or \`null\`.

Expired locks behave as free.`,
      requirements: ["Absolute expiry times", "Owner-checked release and extend", "Expired locks are free"],
      input: `const l = createLocks(() => 0); l.acquire("job", "A", 100); l.release("job", "B")`,
      expectedOutput: "false",
      starter: `function createLocks(clock) {
  const locks = new Map();
  return {
    acquire(resource, token, ttlMs) { locks.set(resource, token); return true; },
    release(resource, token) { locks.delete(resource); return true; },
    extend(resource, token, ttlMs) { return true; },
    holder(resource) { return locks.get(resource) ?? null; },
  };
}
`,
      hints: [
        "Store `{ token, expiresAt }` and write a `current(resource)` helper that removes expired entries.",
        "acquire: if `current(resource)` exists return false; otherwise store and return true.",
        "release/extend: compare `current(resource)?.token === token` before acting.",
      ],
      tests: [
        { description: "mutual exclusion", call: `(() => { const l = createLocks(() => 0); return [l.acquire("r", "A", 100), l.acquire("r", "B", 100), l.holder("r")]; })()`, expected: [true, false, "A"] },
        { description: "expired lock can be taken", call: `(() => { let t = 0; const l = createLocks(() => t); l.acquire("r", "A", 100); t = 100; return [l.acquire("r", "B", 100), l.holder("r")]; })()`, expected: [true, "B"] },
        { description: "release checks owner", call: `(() => { let t = 0; const l = createLocks(() => t); l.acquire("r", "A", 100); t = 150; l.acquire("r", "B", 100); return [l.release("r", "A"), l.holder("r"), l.release("r", "B"), l.holder("r")]; })()`, expected: [false, "B", true, null] },
        { description: "extend keeps the lock alive", call: `(() => { let t = 0; const l = createLocks(() => t); l.acquire("r", "A", 100); t = 90; const e = l.extend("r", "A", 100); t = 150; return [e, l.holder("r"), l.extend("r", "X", 100)]; })()`, expected: [true, "A", false] },
        { description: "cannot extend an expired lock", call: `(() => { let t = 0; const l = createLocks(() => t); l.acquire("r", "A", 100); t = 100; return [l.extend("r", "A", 100), l.holder("r")]; })()`, expected: [false, null], hidden: true },
      ],
      solution: `function createLocks(clock) {
  const locks = new Map(); // resource -> { token, expiresAt }

  function current(resource) {
    const l = locks.get(resource);
    if (l && l.expiresAt <= clock()) {
      locks.delete(resource);
      return null;
    }
    return l ?? null;
  }

  return {
    acquire(resource, token, ttlMs) {
      if (current(resource)) return false;                  // SET ... NX
      locks.set(resource, { token, expiresAt: clock() + ttlMs }); // ... PX ttl
      return true;
    },
    release(resource, token) {
      if (current(resource)?.token !== token) return false; // compare...
      locks.delete(resource);                               // ...and delete
      return true;
    },
    extend(resource, token, ttlMs) {
      const l = current(resource);
      if (l?.token !== token) return false;
      l.expiresAt = clock() + ttlMs;                        // PEXPIRE
      return true;
    },
    holder(resource) {
      return current(resource)?.token ?? null;
    },
  };
}`,
      explanation: "Each method mirrors one Redis primitive: acquire is SET NX PX, release and extend are the token-checked Lua scripts. Because the model runs single-threaded like Redis, each method is atomic. The tests show the key property: an expired owner can neither release nor extend a lock someone else now holds.",
    },
    {
      kind: "code",
      id: "fenced-storage",
      title: "Fenced storage",
      difficulty: "medium",
      language: "javascript",
      prompt: "Implement `createFencedStore()` returning `{ write(key, value, token), read(key) }`. `write` accepts the write only if `token` is strictly greater than the highest token previously accepted **for that key**, returning `true`/`false`. `read` returns the current value or `undefined`. Also implement `createFenceIssuer()` returning `next(resource)` that hands out 1, 2, 3 … per resource.",
      requirements: ["Tokens tracked per key", "Strictly increasing tokens required", "Issuer counters are per resource"],
      input: `const s = createFencedStore(); s.write("x", "a", 2); s.write("x", "b", 1)`,
      expectedOutput: "false",
      starter: `function createFencedStore() {
  const data = new Map();
  return {
    write(key, value, token) { data.set(key, value); return true; },
    read(key) { return data.get(key); },
  };
}
function createFenceIssuer() {
  return { next(resource) { return 1; } };
}
`,
      hints: [
        "Store `{ value, token }` per key; compare against `entry?.token ?? 0`.",
        "The issuer is a Map of counters, like `INCR lock:<resource>:fence`.",
      ],
      tests: [
        { description: "rejects older token", call: `(() => { const s = createFencedStore(); return [s.write("x", "a", 2), s.write("x", "b", 1), s.read("x")]; })()`, expected: [true, false, "a"] },
        { description: "rejects equal token", call: `(() => { const s = createFencedStore(); s.write("x", "a", 5); return s.write("x", "b", 5); })()`, expected: false },
        { description: "per-key tokens", call: `(() => { const s = createFencedStore(); s.write("x", "a", 9); return [s.write("y", "b", 1), s.read("y")]; })()`, expected: [true, "b"] },
        { description: "issuer per resource", call: `(() => { const f = createFenceIssuer(); return [f.next("a"), f.next("a"), f.next("b"), f.next("a")]; })()`, expected: [1, 2, 1, 3] },
      ],
      solution: `function createFencedStore() {
  const data = new Map(); // key -> { value, token }
  return {
    write(key, value, token) {
      const current = data.get(key);
      if (token <= (current?.token ?? 0)) return false;
      data.set(key, { value, token });
      return true;
    },
    read(key) {
      return data.get(key)?.value;
    },
  };
}

function createFenceIssuer() {
  const counters = new Map();
  return {
    next(resource) {
      const n = (counters.get(resource) ?? 0) + 1;
      counters.set(resource, n);
      return n;
    },
  };
}`,
      explanation: "The issuer is `INCR` on a per-resource counter in Redis; the store is whatever system you are protecting, e.g. a SQL row with a `fence` column updated conditionally. Correctness now relies on the store's own atomic check, not on timing.",
    },
  ],

  quiz: [
    {
      id: "q-lock-cmd",
      format: "single",
      category: "completion",
      difficulty: "easy",
      prompt: "Which command correctly acquires a 10-second lock?",
      options: ["SETNX lock:x 1", "SET lock:x <uuid> NX PX 10000", "SET lock:x <uuid> XX PX 10000", "INCR lock:x"],
      answer: 1,
      explanation: "NX creates only if absent; PX sets the lease; the UUID identifies the owner.",
    },
    {
      id: "q-release-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "What can go wrong with this release?",
      code: { language: "javascript", code: `if ((await redis.get(key)) === token) {\n  await redis.del(key);\n}` },
      options: [
        "Nothing; it checks the token",
        "The lock can expire and be acquired by another client between GET and DEL, which then deletes their lock",
        "GET returns a number",
        "DEL cannot delete lock keys",
      ],
      answer: 1,
      explanation: "The check and delete are two commands. Do both atomically in a Lua script.",
    },
    {
      id: "q-redlock-quorum",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "With Redlock over 5 instances, how many must grant the lock?",
      options: ["1", "2", "3", "5"],
      answer: 2,
      explanation: "A majority: floor(5/2) + 1 = 3.",
    },
    {
      id: "q-fencing",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Fencing tokens are checked by the lock service to prevent two clients from holding the lock.",
      answer: false,
      explanation: "They are checked by the protected resource, which rejects writes with stale tokens. The lock service merely issues them.",
    },
    {
      id: "q-efficiency",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "For which of these is a single-instance Redis lock usually sufficient? (Select all that apply)",
      options: [
        "Avoiding duplicate recomputation of a cache entry",
        "Ensuring a card is never charged twice",
        "Making a nightly report job usually run once across 3 servers",
        "Preventing two writers from corrupting a shared file without any other safeguard",
      ],
      answers: [0, 2],
      explanation: "Efficiency locks tolerate rare double execution. Charges and file integrity need correctness guarantees (idempotency keys, fencing, constraints).",
    },
  ],

  recap: [
    "Acquire with SET key uuid NX PX ttl; release/extend with token-checked Lua scripts.",
    "Every lock needs a TTL, which makes it a lease that can expire while the holder still works.",
    "Async replication failover can grant the same lock twice; Redlock uses majorities of independent primaries.",
    "Redlock relies on timing assumptions and lacks fencing; use it (or anything lease-based) only for efficiency.",
    "For correctness, the resource must enforce ordering: fencing tokens, constraints or conditional writes.",
  ],

  flashcards: [
    { id: "fc-acquire", kind: "syntax", front: "Acquire a Redis lock", back: "`SET lock:<res> <uuid> NX PX <ttl>`: OK means acquired." },
    { id: "fc-release", kind: "concept", front: "Safe release", back: "Lua: delete only if `GET` equals your token, atomically." },
    { id: "fc-redlock", kind: "interview", front: "Main criticism of Redlock", back: "Depends on bounded pauses/delays/clock drift and issues no fencing token, so it is unsafe for correctness." },
    { id: "fc-fence", kind: "definition", front: "Fencing token", back: "Increasing number per lock grant; the resource rejects writes with tokens lower than the highest seen." },
  ],

  references: [
    { label: "Redis docs: Distributed locks with Redis (Redlock)", url: "https://redis.io/docs/latest/develop/use/patterns/distributed-locks/" },
    { label: "Martin Kleppmann: How to do distributed locking", url: "https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html" },
    { label: "antirez: Is Redlock safe?", url: "http://antirez.com/news/101" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 10: Pub/Sub, Streams and queues                                     */
/* -------------------------------------------------------------------------- */

const messaging: Lesson = {
  slug: "pubsub-streams-and-queues",
  title: "Messaging: Pub/Sub, Streams with Consumer Groups, and BullMQ Queues",
  level: "advanced",
  minutes: 55,
  summary: "Compare fire-and-forget pub/sub with durable streams, process streams with consumer groups, pending entries and claiming, and run background jobs with BullMQ.",
  objectives: [
    "Use PUBLISH/SUBSCRIBE (and sharded pub/sub) and explain its at-most-once delivery",
    "Append to and read from streams, and process them with consumer groups and acknowledgements",
    "Recover from crashed consumers with XPENDING and XAUTOCLAIM",
    "Run reliable background jobs with BullMQ: retries, backoff, delays, concurrency and stalled jobs",
  ],
  keyConcepts: ["Pub/Sub", "At-most-once delivery", "Sharded pub/sub (SPUBLISH)", "Keyspace notifications", "Stream entry IDs", "XADD / XRANGE / XREAD", "Consumer group", "Pending Entries List (PEL)", "XACK / XAUTOCLAIM", "At-least-once delivery", "BullMQ Queue / Worker", "Retries with backoff"],

  what: `Redis offers three messaging building blocks:

- **Pub/Sub:** publishers send messages to a **channel**; every client currently subscribed receives them. Nothing is stored: offline subscribers miss messages.
- **Streams** (Redis 5+): an **append-only log** stored in a key. Each entry has a unique, time-based ID and a set of field-value pairs. Readers can replay from any ID, and **consumer groups** distribute entries across workers with acknowledgements and redelivery.
- **Queues:** lists (lesson 4) or, much more commonly in Node.js, **BullMQ**, a library that builds a full job queue (retries, delays, priorities, rate limits, concurrency) on Redis lists, sorted sets, hashes, streams and Lua scripts.`,

  why: `Systems need different delivery guarantees:

- **Live fan-out** (chat typing indicators, cache invalidation broadcasts, websocket notifications across app instances): losing a message when a node is restarting is acceptable; latency matters most. Pub/Sub fits.
- **Event processing** (order placed → update inventory, send email, analytics): every event must be processed at least once, even if a consumer crashes, and you may need to replay history. Streams with consumer groups fit.
- **Background jobs** (resize an image, send a newsletter in 10 minutes, retry a webhook 5 times with backoff): you need scheduling, retries, visibility into failures and concurrency control. BullMQ fits.

Choosing pub/sub for work that must not be lost is one of the most common Redis design mistakes.`,

  how: `**Pub/Sub:** a subscribed connection enters a special mode (RESP2) where it only receives messages and can only (un)subscribe or ping. \`PUBLISH channel msg\` looks up subscribers in a dictionary channel → clients and writes the message into each client's output buffer, returning the number of receivers. \`PSUBSCRIBE news.*\` matches patterns. **Sharded pub/sub** (\`SSUBSCRIBE\`/\`SPUBLISH\`, Redis 7.0+) routes a channel to the shard owning its hash slot instead of broadcasting to every node in a Cluster.

**Streams:** \`XADD orders * item 42 qty 1\` appends an entry with ID \`<ms timestamp>-<sequence>\`, IDs strictly increasing. \`XRANGE\` reads by ID range; \`XREAD BLOCK 5000 STREAMS orders $\` waits for new entries.

**Consumer groups:** \`XGROUP CREATE orders billing $ MKSTREAM\` creates a group with a *last delivered ID*. \`XREADGROUP GROUP billing worker-1 COUNT 10 BLOCK 5000 STREAMS orders >\` delivers entries never delivered to this group, each to exactly one consumer, and records them in the group's **Pending Entries List (PEL)** with the consumer name, delivery time and delivery count. The worker processes and calls \`XACK orders billing <id>\` to remove the entry from the PEL. If a worker dies, its entries stay pending; another worker uses \`XAUTOCLAIM\` (6.2+) to take over entries idle longer than a threshold. This gives **at-least-once** delivery.`,

  subtopics: [
    {
      title: "Pub/Sub details and limits",
      body: `- Delivery is **at most once**: no persistence, no acknowledgements, no replay. A subscriber that disconnects (deploy, network blip) misses everything published meanwhile.
- Slow subscribers accumulate messages in their output buffer; \`client-output-buffer-limit pubsub 32mb 8mb 60\` disconnects them when exceeded, protecting server memory.
- In Cluster, classic \`PUBLISH\` is broadcast over the cluster bus to all nodes, which limits scalability; use \`SPUBLISH\` for high-volume channels.
- **Keyspace notifications** (\`notify-keyspace-events\`) publish events such as \`__keyevent@0__:expired\` on key changes. They use pub/sub, so they are lossy too: never build critical workflows (e.g. "charge when the reservation expires") on expired events alone.`,
      code: {
        language: "bash",
        code: `# terminal 1
127.0.0.1:6379> SUBSCRIBE chat:room:7
1) "subscribe"
2) "chat:room:7"
3) (integer) 1
1) "message"
2) "chat:room:7"
3) "hello"

# terminal 2
127.0.0.1:6379> PUBLISH chat:room:7 hello
(integer) 1
127.0.0.1:6379> PUBLISH chat:room:8 nobody-listening
(integer) 0`,
      },
    },
    {
      title: "Streams: IDs, trimming and reading",
      body: `IDs are \`<milliseconds>-<sequence>\`. If the server clock goes backwards, Redis keeps using the last ID's time and increments the sequence, so IDs never decrease. You can also pass explicit IDs (must be greater than the last).

Streams grow forever unless trimmed: \`XADD orders MAXLEN ~ 100000 * ...\` keeps roughly the newest 100,000 entries (\`~\` lets Redis trim whole internal nodes efficiently), or \`MINID ~ <id>\` trims by age. \`XLEN\`, \`XINFO STREAM\` and \`XINFO GROUPS\` inspect state.

Readers without groups use \`XREAD\` and track their own last ID (each reader sees every entry, like a log). Consumer groups split entries across consumers (each entry to one consumer per group), and different groups each get every entry, so "billing" and "analytics" can independently consume the same stream.`,
      code: {
        language: "bash",
        code: `127.0.0.1:6379> XADD orders MAXLEN ~ 100000 * order 981 total 4999
"1733650000123-0"
127.0.0.1:6379> XGROUP CREATE orders billing 0
OK
127.0.0.1:6379> XREADGROUP GROUP billing w1 COUNT 10 STREAMS orders >
1) 1) "orders"
   2) 1) 1) "1733650000123-0"
         2) 1) "order"
            2) "981"
            3) "total"
            4) "4999"
127.0.0.1:6379> XPENDING orders billing
1) (integer) 1
2) "1733650000123-0"
3) "1733650000123-0"
4) 1) 1) "w1"
      2) "1"
127.0.0.1:6379> XACK orders billing 1733650000123-0
(integer) 1`,
      },
    },
    {
      title: "Recovering pending entries",
      body: `Entries delivered but never acknowledged stay in the PEL. Recovery loop for each worker:

1. On startup, read its *own* pending entries first with \`XREADGROUP ... STREAMS orders 0\` (ID \`0\` instead of \`>\` returns this consumer's pending history).
2. Periodically run \`XAUTOCLAIM orders billing w2 60000 0-0 COUNT 50\` to take over entries idle for more than 60 s from dead consumers. Each claim increments the delivery count.
3. Entries whose delivery count exceeds a threshold are **poison messages**: move them to a dead-letter stream and \`XACK\` them so they stop blocking.

Since delivery is at-least-once, handlers must be **idempotent** (e.g. record processed IDs or use database constraints).`,
      code: {
        language: "bash",
        code: `127.0.0.1:6379> XAUTOCLAIM orders billing w2 60000 0-0 COUNT 10
1) "0-0"
2) 1) 1) "1733650000456-0"
      2) 1) "order"
         2) "982"
3) (empty array)
# reply: next cursor, claimed entries, IDs that no longer exist (7.0+)`,
      },
    },
    {
      title: "BullMQ: job queues on Redis",
      body: `BullMQ (successor of Bull) is the de-facto Node.js job queue. A \`Queue\` adds jobs; a \`Worker\` processes them with a given \`concurrency\`; \`QueueEvents\` streams lifecycle events. Each job is a hash; job IDs move between Redis structures (\`wait\` list, \`active\` list, \`delayed\` and \`prioritized\` sorted sets, \`completed\`/\`failed\` sorted sets) via Lua scripts, so transitions are atomic. Workers hold a lock per active job and renew it; if a worker dies the lock expires and the job is detected as **stalled** and moved back to waiting (or failed after \`maxStalledCount\`).

Features: \`attempts\` + \`backoff\` (fixed/exponential), \`delay\`, \`priority\`, rate limiting per queue, repeatable jobs / job schedulers (cron), parent-child **flows**, deduplication, and \`removeOnComplete\`/\`removeOnFail\` retention.

Operational requirements: \`maxmemory-policy noeviction\`; for ioredis connections used by workers set \`maxRetriesPerRequest: null\`; enable persistence (AOF) if jobs must survive a Redis restart. Python, PHP and Elixir ports exist; Celery, Sidekiq (Ruby) and RQ are equivalents in other ecosystems.`,
    },
  ],

  syntax: {
    body: "Messaging command reference:",
    code: {
      language: "bash",
      code: `# Pub/Sub
SUBSCRIBE ch ... | PSUBSCRIBE pattern ... | UNSUBSCRIBE | PUNSUBSCRIBE
PUBLISH ch message                 # -> number of receiving clients
SSUBSCRIBE ch | SPUBLISH ch msg    # sharded pub/sub (7.0+)
PUBSUB CHANNELS [pattern] | PUBSUB NUMSUB ch

# Streams
XADD key [NOMKSTREAM] [MAXLEN|MINID [=|~] n] *|id field value ...
XLEN key | XRANGE key - + [COUNT n] | XREVRANGE key + - [COUNT n]
XREAD [COUNT n] [BLOCK ms] STREAMS key ... id ...      # $ = only new entries
XTRIM key MAXLEN ~ n | XDEL key id

# Consumer groups
XGROUP CREATE key group id|$ [MKSTREAM]
XREADGROUP GROUP group consumer [COUNT n] [BLOCK ms] [NOACK] STREAMS key >|id
XACK key group id ...
XPENDING key group [[IDLE ms] start end count [consumer]]
XCLAIM key group consumer min-idle-ms id ...
XAUTOCLAIM key group consumer min-idle-ms start [COUNT n]
XINFO STREAM key | XINFO GROUPS key | XINFO CONSUMERS key group`,
    },
  },

  examples: [
    {
      id: "pubsub-lossy",
      title: "Pub/Sub is fire-and-forget",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Minimal broker: channel -> set of subscriber callbacks. Nothing is stored.
const channels = new Map();
const subscribe = (ch, fn) => { if (!channels.has(ch)) channels.set(ch, new Set()); channels.get(ch).add(fn); return () => channels.get(ch).delete(fn); };
const publish = (ch, msg) => { const subs = channels.get(ch) ?? new Set(); for (const fn of subs) fn(msg); return subs.size; };

const inboxA = [], inboxB = [];
subscribe("prices", (m) => inboxA.push(m));
const unsubB = subscribe("prices", (m) => inboxB.push(m));

console.log("receivers:", publish("prices", "AAPL 190"));
unsubB();                                    // B restarts (deploy, network blip)
console.log("receivers:", publish("prices", "AAPL 191"));
subscribe("prices", (m) => inboxB.push(m));  // B is back
console.log("receivers:", publish("prices", "AAPL 192"));

console.log("A got:", inboxA);
console.log("B got:", inboxB);`,
      expectedOutput: `receivers: 2
receivers: 1
receivers: 2
A got: [ 'AAPL 190', 'AAPL 191', 'AAPL 192' ]
B got: [ 'AAPL 190', 'AAPL 192' ]`,
      explanation: "`PUBLISH` returns how many subscribers received the message, and messages published while B was disconnected are gone forever. Fine for live price tickers or cache-invalidation hints where the next message supersedes the last; wrong for orders or payments.",
    },
    {
      id: "stream-ids",
      title: "Stream IDs stay monotonic even if the clock goes back",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function nextId(lastId, nowMs) {
  const [lastMs, lastSeq] = lastId.split("-").map(Number);
  if (nowMs > lastMs) return nowMs + "-0";
  return lastMs + "-" + (lastSeq + 1); // same ms, or clock went backwards
}

let last = "0-0";
for (const now of [1000, 1000, 1001, 999, 1005]) {
  last = nextId(last, now);
  console.log("clock", now, "-> id", last);
}`,
      expectedOutput: `clock 1000 -> id 1000-0
clock 1000 -> id 1000-1
clock 1001 -> id 1001-0
clock 999 -> id 1001-1
clock 1005 -> id 1005-0`,
      explanation: "This is how `XADD *` generates IDs: the millisecond time when it moves forward, otherwise the last time with an incremented sequence. Strictly increasing IDs make XRANGE by time cheap and give consumers a reliable cursor, even with NTP adjustments.",
    },
    {
      id: "consumer-group-flow",
      title: "Consumer group with a crashed worker",
      level: "advanced",
      language: "bash",
      code: `XGROUP CREATE emails senders $ MKSTREAM
XADD emails * to ada@example.com tpl welcome      # "1733650000000-0"
XADD emails * to bob@example.com tpl welcome      # "1733650000001-0"

# w1 and w2 each receive one entry
XREADGROUP GROUP senders w1 COUNT 1 STREAMS emails >   # gets ...000-0
XREADGROUP GROUP senders w2 COUNT 1 STREAMS emails >   # gets ...001-0

XACK emails senders 1733650000001-0                    # w2 done -> (integer) 1
# w1 crashes before XACK

# 2 minutes later, w2's maintenance loop
XAUTOCLAIM emails senders w2 60000 0-0 COUNT 10
# 1) "0-0"
# 2) 1) 1) "1733650000000-0"   <- now owned by w2, delivery count 2
#       2) 1) "to" 2) "ada@example.com" 3) "tpl" 4) "welcome"
# 3) (empty array)
XACK emails senders 1733650000000-0`,
      explanation: "The PEL remembers who has what. The crashed worker's entry is not lost: after it has been idle for the threshold, another consumer claims it and processes it. The delivery count lets you detect poison messages. Since ada's email might actually have been sent just before w1 crashed, the handler must be idempotent (e.g. store a sent marker keyed by entry ID).",
    },
    {
      id: "bullmq",
      title: "Real-world: BullMQ queue with retries and a worker",
      level: "real-world",
      language: "typescript",
      code: `import { Queue, Worker, QueueEvents } from "bullmq";
import IORedis from "ioredis";

const connection = new IORedis(process.env.REDIS_URL!, { maxRetriesPerRequest: null });

export const emailQueue = new Queue("email", {
  connection,
  defaultJobOptions: {
    attempts: 5,
    backoff: { type: "exponential", delay: 1_000 }, // 1s, 2s, 4s, 8s
    removeOnComplete: { count: 1_000 },
    removeOnFail: { age: 7 * 24 * 3600 },
  },
});

// Producer (e.g. in an HTTP handler)
await emailQueue.add("welcome", { userId: 42 }, { jobId: "welcome:42" }); // jobId dedupes
await emailQueue.add("reminder", { userId: 42 }, { delay: 24 * 3600 * 1000 });

// Consumer (separate process)
const worker = new Worker(
  "email",
  async (job) => {
    const user = await loadUser(job.data.userId);
    await sendEmail(user.email, job.name);
    return { sentAt: new Date().toISOString() };
  },
  { connection, concurrency: 10 },
);
worker.on("failed", (job, err) => console.error(job?.id, err.message));

new QueueEvents("email", { connection }).on("completed", ({ jobId }) => console.log("done", jobId));`,
      explanation: "BullMQ turns Redis into a job system: exponential backoff retries, delayed jobs (stored in a sorted set scored by run time), deduplication via custom job IDs, retention limits so completed jobs do not fill memory, and concurrency per worker. Workers run in separate processes and scale horizontally. Remember the Redis requirements: `noeviction`, `maxRetriesPerRequest: null` and persistence if jobs matter.",
    },
  ],

  internals: `### Pub/Sub

The server keeps \`pubsub_channels\` (channel → clients) and \`pubsub_patterns\`. \`PUBLISH\` is O(N + M) for N subscribers and M patterns. Messages go straight into output buffers, so memory usage is proportional to how far behind subscribers are, which is why output buffer limits disconnect slow ones. In RESP3, pub/sub messages are push frames and the connection can still run normal commands.

### Stream storage

A stream is a **radix tree** keyed by entry ID whose leaves are **listpacks** holding many entries (\`stream-node-max-entries\` 100, \`stream-node-max-bytes\` 4 KB). Entries in one node share a "master entry" with the field names, so repeated field names are stored once: streams are very memory-efficient for uniform events. \`MAXLEN ~\` trims whole nodes only, avoiding expensive partial-node rewrites.

### Consumer groups

Each group stores its \`last_delivered_id\`, a PEL (a radix tree of ID → {consumer, delivery time, delivery count}) and per-consumer PELs. \`XREADGROUP >\` advances \`last_delivered_id\` and adds to the PEL in one atomic step. \`XACK\` removes from both PELs. Groups are persisted and replicated with the stream.

### BullMQ

BullMQ stores each job in a hash (\`bull:<queue>:<id>\`) and moves IDs between structures with ~40 Lua scripts, so each state transition is atomic even with many workers. Waiting workers block on a marker key (BZPOPMIN) rather than polling. Job lifecycle events are written to a stream (\`bull:<queue>:events\`) that \`QueueEvents\` reads, so events are not lost the way pub/sub events would be.`,

  mistakes: [
    {
      title: "Using pub/sub for work that must not be lost",
      explanation: "Subscribers that are offline or slow lose messages. Use streams with consumer groups or a job queue for anything that must be processed.",
      wrong: { language: "javascript", code: `await redis.publish("orders", JSON.stringify(order)); // lost if billing is restarting` },
      right: { language: "javascript", code: `await redis.xAdd("orders", "*", { order: JSON.stringify(order) }, { TRIM: { strategy: "MAXLEN", strategyModifier: "~", threshold: 100000 } });` },
    },
    {
      title: "Never acknowledging or never claiming",
      explanation: "Without XACK the PEL grows forever; without XAUTOCLAIM a crashed consumer's entries are stuck. Every consumer-group design needs both, plus a dead-letter path for poison messages.",
    },
    {
      title: "Unbounded streams",
      explanation: "Streams keep every entry until trimmed. Use MAXLEN ~ or MINID ~ on XADD or a periodic XTRIM sized to your replay needs.",
    },
    {
      title: "Running BullMQ on an evicting or non-persistent Redis",
      explanation: "allkeys-* eviction deletes job data and corrupts queues; a restart without persistence loses every job. Use noeviction and AOF (everysec) on the queue instance.",
    },
    {
      title: "Non-idempotent consumers with at-least-once delivery",
      explanation: "Redelivery after a crash runs the handler again. Make handlers idempotent with processed-ID records, upserts or unique constraints.",
    },
  ],

  bestPractices: [
    "Use pub/sub only for ephemeral, loss-tolerant fan-out; prefer sharded pub/sub in Cluster.",
    "Use streams + consumer groups for durable events; trim with MAXLEN/MINID ~.",
    "Run a claim loop (XAUTOCLAIM) and a dead-letter stream for entries exceeding a delivery count.",
    "Make every consumer idempotent; delivery is at-least-once.",
    "For background jobs in Node.js use BullMQ with noeviction, persistence, retries with backoff and retention limits.",
  ],

  interview: [
    {
      question: "Pub/Sub vs Streams: when do you use each?",
      answer: "Pub/Sub is fire-and-forget fan-out with at-most-once delivery: no storage, no replay, no acks. Good for live notifications and invalidation hints. Streams are an append-only log with IDs, persistence, replay and consumer groups that provide at-least-once delivery with acknowledgements and claiming. Use streams for events that must be processed.",
      level: "intermediate",
    },
    {
      question: "How do consumer groups handle a consumer that crashes?",
      answer: "Delivered entries are recorded in the group's Pending Entries List with the consumer, delivery time and count. Unacknowledged entries remain pending after a crash. Another consumer calls XAUTOCLAIM (or XPENDING + XCLAIM) for entries idle longer than a threshold, taking ownership and reprocessing them. Delivery counts identify poison messages for dead-lettering.",
      level: "advanced",
    },
    {
      question: "What does BullMQ add on top of Redis lists?",
      answer: "Atomic job state transitions via Lua, retries with backoff, delayed and prioritised jobs (sorted sets), job locks with stalled-job recovery, concurrency control, rate limiting, repeatable/cron jobs, parent-child flows, events via streams, and retention. It requires noeviction and ideally AOF persistence.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "stream-consumer-group",
      title: "Stream with a consumer group and pending entries",
      difficulty: "hard",
      language: "javascript",
      prompt: `Implement \`createStream(clock)\` with:

- \`xadd(fields)\` → new ID string \`"<ms>-<seq>"\` using \`clock()\` and the monotonic rule (if \`clock()\` ≤ last ms, reuse last ms and increment seq).
- \`createGroup(name)\`: starts delivering from entries added **after** creation (like \`$\`).
- \`readGroup(group, consumer, count)\` → array of \`[id, fields]\` for entries never delivered to this group, in order, up to \`count\`. Each is added to the PEL as \`{ consumer, deliveredAt: clock(), count: 1 }\`.
- \`ack(group, ...ids)\` → number of IDs removed from the PEL.
- \`pending(group)\` → array of \`[id, consumer, count]\` sorted by ID.
- \`autoclaim(group, consumer, minIdleMs)\` → IDs (sorted) whose idle time \`clock() - deliveredAt\` ≥ \`minIdleMs\`; they become owned by \`consumer\`, \`deliveredAt\` resets and \`count\` increments.`,
      requirements: ["Monotonic IDs", "Groups start at the end of the stream", "Each entry delivered to one consumer per group", "PEL tracks owner, time and count", "autoclaim transfers idle entries"],
      input: "see tests",
      expectedOutput: `[ [ '1000-0', 'w2', 2 ] ]`,
      starter: `function createStream(clock) {
  const entries = [];
  return {
    xadd(fields) { const id = clock() + "-0"; entries.push([id, fields]); return id; },
    createGroup(name) {},
    readGroup(group, consumer, count) { return entries.slice(0, count); },
    ack(group, ...ids) { return 0; },
    pending(group) { return []; },
    autoclaim(group, consumer, minIdleMs) { return []; },
  };
}
`,
      hints: [
        "Keep `entries` in order and per group `{ nextIndex, pel: Map(id -> {consumer, deliveredAt, count}) }`; `createGroup` sets `nextIndex = entries.length`.",
        "readGroup slices from `nextIndex`, advances it, and adds each delivered ID to the PEL.",
        "Compare IDs numerically by splitting on '-' when sorting the PEL (or rely on insertion order since IDs only grow).",
      ],
      tests: [
        { description: "monotonic IDs", call: `(() => { let t = 1000; const s = createStream(() => t); const a = s.xadd({ n: 1 }); const b = s.xadd({ n: 2 }); t = 900; const c = s.xadd({ n: 3 }); t = 2000; const d = s.xadd({ n: 4 }); return [a, b, c, d]; })()`, expected: ["1000-0", "1000-1", "1000-2", "2000-0"] },
        { description: "group starts at end and splits work", call: `(() => { let t = 1; const s = createStream(() => t); s.xadd({ old: 1 }); s.createGroup("g"); t = 10; s.xadd({ a: 1 }); s.xadd({ b: 1 }); const r1 = s.readGroup("g", "w1", 1); const r2 = s.readGroup("g", "w2", 10); const r3 = s.readGroup("g", "w1", 10); return [r1, r2, r3]; })()`, expected: [[["10-0", { a: 1 }]], [["10-1", { b: 1 }]], []] },
        { description: "ack removes from pending", call: `(() => { const s = createStream(() => 5); s.createGroup("g"); s.xadd({ a: 1 }); s.xadd({ b: 1 }); s.readGroup("g", "w1", 10); const n = s.ack("g", "5-0", "9-9"); return [n, s.pending("g")]; })()`, expected: [1, [["5-1", "w1", 1]]] },
        { description: "autoclaim takes idle entries", call: `(() => { let t = 1000; const s = createStream(() => t); s.createGroup("g"); s.xadd({ a: 1 }); s.readGroup("g", "w1", 1); t = 1500; const early = s.autoclaim("g", "w2", 1000); t = 2000; const claimed = s.autoclaim("g", "w2", 1000); return [early, claimed, s.pending("g")]; })()`, expected: [[], ["1000-0"], [["1000-0", "w2", 2]]] },
        { description: "two groups each get every entry", call: `(() => { const s = createStream(() => 7); s.createGroup("billing"); s.createGroup("analytics"); s.xadd({ x: 1 }); return [s.readGroup("billing", "b1", 5).length, s.readGroup("analytics", "a1", 5).length]; })()`, expected: [1, 1], hidden: true },
      ],
      solution: `function createStream(clock) {
  const entries = []; // [id, fields]
  const groups = new Map(); // name -> { nextIndex, pel: Map }
  let lastMs = 0;
  let lastSeq = -1;

  const cmpId = (a, b) => {
    const [am, as] = a.split("-").map(Number);
    const [bm, bs] = b.split("-").map(Number);
    return am - bm || as - bs;
  };

  return {
    xadd(fields) {
      const now = clock();
      if (now > lastMs) { lastMs = now; lastSeq = 0; }
      else lastSeq++;
      const id = lastMs + "-" + lastSeq;
      entries.push([id, fields]);
      return id;
    },
    createGroup(name) {
      groups.set(name, { nextIndex: entries.length, pel: new Map() });
    },
    readGroup(group, consumer, count) {
      const g = groups.get(group);
      const batch = entries.slice(g.nextIndex, g.nextIndex + count);
      g.nextIndex += batch.length;
      for (const [id] of batch) g.pel.set(id, { consumer, deliveredAt: clock(), count: 1 });
      return batch;
    },
    ack(group, ...ids) {
      const g = groups.get(group);
      let n = 0;
      for (const id of ids) if (g.pel.delete(id)) n++;
      return n;
    },
    pending(group) {
      return [...groups.get(group).pel]
        .sort((a, b) => cmpId(a[0], b[0]))
        .map(([id, p]) => [id, p.consumer, p.count]);
    },
    autoclaim(group, consumer, minIdleMs) {
      const g = groups.get(group);
      const claimed = [];
      for (const [id, p] of g.pel) {
        if (clock() - p.deliveredAt >= minIdleMs) {
          p.consumer = consumer;
          p.deliveredAt = clock();
          p.count++;
          claimed.push(id);
        }
      }
      return claimed.sort(cmpId);
    },
  };
}`,
      explanation: "This captures the core of Redis consumer groups: a per-group cursor (`last_delivered_id`) so each entry goes to one consumer per group, a PEL that records ownership and delivery counts until XACK, and claiming of idle entries for crash recovery. Different groups have independent cursors, which is how several services consume the same event stream.",
    },
    {
      kind: "self-check",
      id: "messaging-choice",
      title: "Choose the right messaging primitive",
      difficulty: "medium",
      language: "text",
      prompt: `For each requirement, choose Pub/Sub, Streams + consumer groups, or BullMQ, and justify in one sentence:

1. Broadcast "user is typing" indicators to all websocket servers.
2. "Order placed" events consumed independently by billing, inventory and analytics; analytics must be able to replay the last 7 days.
3. Send a reminder email 24 hours after sign-up, retrying up to 5 times with backoff.
4. Tell every app instance to drop its in-process cache entry for product 42.
5. Process uploaded videos with at most 4 concurrent transcodes per worker machine and a dashboard of failed jobs.`,
      requirements: ["Pick one primitive per item", "Mention the delivery guarantee that drives the choice", "Call out idempotency where delivery is at-least-once"],
      hints: ["Ask: is losing a message acceptable? Do several independent consumers need every message? Do you need delays, retries and concurrency control?", "Replay and multiple independent consumers point to streams; scheduling and retries point to a job queue."],
      checklist: [
        "1 → Pub/Sub: ephemeral, loss-tolerant, low latency",
        "2 → Streams with one consumer group per service, trimmed by MINID to ~7 days for replay",
        "3 → BullMQ delayed job with attempts and exponential backoff",
        "4 → Pub/Sub (or client-side caching invalidation): a missed message only costs staleness until TTL",
        "5 → BullMQ worker with concurrency 4 and failed-job retention/dashboard (e.g. Bull Board)",
        "At-least-once consumers (2, 3, 5) are described as idempotent",
      ],
      solution: `1. Pub/Sub. Typing indicators are worthless seconds later; at-most-once delivery is fine and latency is lowest.
2. Streams. XADD to "orders" (MINID ~ now-7d); groups "billing", "inventory", "analytics" each get every event with at-least-once delivery, PEL + XAUTOCLAIM for crashes; analytics can XRANGE to replay. Handlers are idempotent by order ID.
3. BullMQ. queue.add("reminder", {userId}, { delay: 86_400_000, attempts: 5, backoff: { type: "exponential", delay: 60_000 } }); jobId = "reminder:<userId>" prevents duplicates.
4. Pub/Sub. PUBLISH invalidate product:42; a missed message leaves a stale L1 entry only until its short TTL. (Redis client-side caching with CLIENT TRACKING is an alternative.)
5. BullMQ. Worker with { concurrency: 4 } per machine; failed jobs retained with removeOnFail and visible in a dashboard; retries with backoff; transcode is idempotent by output path.`,
      explanation: "The deciding questions are: can a message be lost (pub/sub only if yes), do multiple independent consumers need every message with replay (streams), and do you need scheduling, retries and concurrency control per job (job queue).",
    },
  ],

  quiz: [
    {
      id: "q-publish-return",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "No client is subscribed to `alerts`. What does `PUBLISH alerts hi` return, and what happens to the message?",
      options: ["(integer) 0; the message is discarded", "(integer) 1; it is stored until someone subscribes", "OK; it is queued", "An error"],
      answer: 0,
      explanation: "PUBLISH returns the number of receivers. With none, the message is simply dropped.",
    },
    {
      id: "q-xreadgroup-gt",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "In `XREADGROUP GROUP g c STREAMS s >`, what does `>` mean?",
      options: [
        "Read entries greater than the consumer's last ack",
        "Read entries never delivered to any consumer of this group",
        "Read all entries from the beginning",
        "Read only entries pending for this consumer",
      ],
      answer: 1,
      explanation: "`>` requests new entries beyond the group's last delivered ID. An explicit ID like `0` returns this consumer's pending entries instead.",
    },
    {
      id: "q-pel",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "If a consumer crashes after XREADGROUP but before XACK, the entry is lost.",
      answer: false,
      explanation: "It remains in the Pending Entries List and can be claimed by another consumer.",
    },
    {
      id: "q-bullmq-policy",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "BullMQ jobs occasionally vanish under memory pressure. Most likely cause?",
      options: ["Workers are too fast", "maxmemory-policy evicts keys (e.g. allkeys-lru)", "Streams are trimmed", "Too many queues"],
      answer: 1,
      explanation: "Eviction deletes job hashes and queue structures. BullMQ requires noeviction.",
    },
    {
      id: "q-delivery",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which statements are true? (Select all that apply)",
      options: [
        "Pub/Sub provides at-most-once delivery",
        "Consumer groups provide at-least-once delivery",
        "Each entry is delivered to every consumer within one group",
        "Different groups on the same stream each receive every entry",
      ],
      answers: [0, 1, 3],
      explanation: "Within a group each entry goes to one consumer; across groups every group sees every entry.",
    },
  ],

  recap: [
    "Pub/Sub: live fan-out, at-most-once, nothing stored; sharded pub/sub scales in Cluster.",
    "Streams: append-only log with monotonic IDs, replay, trimming with MAXLEN/MINID ~.",
    "Consumer groups: one consumer per entry per group, PEL + XACK, XAUTOCLAIM for crash recovery: at-least-once.",
    "Consumers must be idempotent and poison messages need a dead-letter path.",
    "BullMQ provides retries, delays, priorities, concurrency and stalled-job recovery; run it on noeviction + AOF.",
  ],

  flashcards: [
    { id: "fc-pubsub", kind: "definition", front: "Redis Pub/Sub delivery guarantee", back: "At most once: no storage, no ack, offline subscribers miss messages." },
    { id: "fc-pel", kind: "concept", front: "Pending Entries List", back: "Per-group record of delivered-but-unacked entries with owner, delivery time and count." },
    { id: "fc-xautoclaim", kind: "syntax", front: "Take over entries idle > 60 s", back: "`XAUTOCLAIM stream group me 60000 0-0 COUNT 50`" },
    { id: "fc-bullmq", kind: "mistake", front: "Redis config required by BullMQ", back: "`maxmemory-policy noeviction` (and `maxRetriesPerRequest: null` on worker connections)." },
  ],

  references: [
    { label: "Redis docs: Pub/Sub", url: "https://redis.io/docs/latest/develop/interact/pubsub/" },
    { label: "Redis docs: Streams", url: "https://redis.io/docs/latest/develop/data-types/streams/" },
    { label: "BullMQ documentation", url: "https://docs.bullmq.io/" },
  ],
};

const coordinationAndMessaging: Module = {
  slug: "redis-coordination-and-messaging",
  title: "Coordination and Messaging: Rate Limiters, Locks, Pub/Sub, Streams and Queues",
  level: "advanced",
  introduction: `Redis's atomic commands and scripts make it the default coordination service for many systems. This module builds rate limiters (fixed window to token bucket, made atomic with Lua), distributed locks (and the limits of lease-based locking, Redlock and fencing tokens), and messaging with pub/sub, streams with consumer groups, and BullMQ job queues.`,
  objectives: [
    "Implement atomic rate limiters and choose an algorithm per use case",
    "Build safe locks and know when a lock cannot guarantee correctness",
    "Choose between pub/sub, streams and job queues from delivery requirements",
    "Recover from consumer failures with pending entries and claiming",
  ],
  lessons: [rateLimiting, distributedLocks, messaging],
  quiz: [
    {
      id: "m4-limiter",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A public API must allow short bursts of up to 20 requests but an average of 5/s per key. Which algorithm fits best?",
      options: ["Fixed window of 5/s", "Token bucket with capacity 20 and refill 5/s", "Sliding log with limit 20/s", "Pub/Sub"],
      answer: 1,
      explanation: "Capacity controls burst size; the refill rate controls the average.",
    },
    {
      id: "m4-lock",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Which lock implementation is unsafe?",
      options: [
        "SET k uuid NX PX 30000, release via token-checked Lua",
        "SETNX k 1 followed by EXPIRE k 30",
        "SET k uuid NX PX 30000 with a watchdog extending via token-checked Lua",
        "Fencing tokens checked by the database",
      ],
      answer: 1,
      explanation: "A crash between SETNX and EXPIRE leaves a lock with no TTL; the value is also not unique.",
    },
    {
      id: "m4-stream",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Streams let a new consumer read historical events that were added before it started.",
      answer: true,
      explanation: "Entries persist until trimmed and can be read by ID range with XRANGE or XREAD from an old ID.",
    },
    {
      id: "m4-idempotent",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Why must stream consumer-group handlers be idempotent?",
      options: [
        "Because XADD may duplicate entries",
        "Because entries may be redelivered after a crash or claim (at-least-once)",
        "Because Redis has no transactions",
        "Because pub/sub is used internally",
      ],
      answer: 1,
      explanation: "An entry processed but not acked before a crash will be claimed and processed again.",
    },
    {
      id: "m4-fencing",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "What do you call the monotonically increasing number issued with each lock grant that the resource uses to reject stale writers?",
      accepted: ["fencing token", "fencing tokens", "fence token"],
      explanation: "Fencing tokens move the final safety check into the protected resource.",
    },
  ],
  assignment: {
    title: "Coordination toolkit for a multi-instance API",
    brief: "Add Redis-backed coordination to a Node.js API running as several instances: per-key token-bucket rate limiting, a lock-protected scheduled job, an order-events stream consumed by two services, and a BullMQ email queue.",
    requirements: [
      "Token bucket implemented as a Lua script using server TIME, with 429 + Retry-After + RateLimit headers",
      "Nightly job guarded by SET NX PX with watchdog extension and compare-and-delete release, plus fencing on the database write",
      "orders stream with groups billing and analytics, XAUTOCLAIM recovery and a dead-letter stream after 5 deliveries",
      "BullMQ email queue with exponential backoff, delayed reminders and retention limits on a noeviction instance",
    ],
    acceptanceCriteria: [
      "A load test shows the limiter never exceeds the configured rate across 3 instances",
      "Killing a consumer mid-processing results in its entries being processed by another consumer",
      "Killing the lock holder lets another instance run the job after the TTL, and a stale holder's write is rejected by the fence check",
    ],
    stretchGoals: ["Add a sliding-window-counter limiter and compare its accuracy and memory with the token bucket"],
  },
  summary: [
    "Rate limiters must be atomic: INCR or Lua; token buckets balance bursts and averages.",
    "Redis locks are leases: safe release needs tokens, correctness needs fencing or DB constraints.",
    "Pub/Sub is at-most-once; streams with consumer groups give at-least-once with replay.",
    "BullMQ provides production job queues on Redis but needs noeviction and persistence.",
  ],
};

export default coordinationAndMessaging;
