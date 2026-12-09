import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Case study 1: URL shortener                                                */
/* -------------------------------------------------------------------------- */

const urlShortener: Lesson = {
  slug: "design-url-shortener",
  title: "Case Study: Design a URL Shortener",
  level: "intermediate",
  minutes: 50,
  summary: "Design a TinyURL/bit.ly-style service end to end: requirements, estimates, API, data model, ID generation with base62, redirect caching, analytics and failure modes.",
  objectives: [
    "Run a full interview-style design: requirements, estimates, API, data model, architecture, deep dives",
    "Compare ID-generation strategies: counter ranges, Snowflake IDs and hashing with collision handling",
    "Encode and decode IDs with base62 and size the key space",
    "Choose between 301 and 302 redirects and design the redirect cache and analytics pipeline",
  ],
  keyConcepts: ["Base62 encoding", "Key space sizing", "Counter range allocation", "Snowflake IDs", "Hash collisions", "301 vs 302", "Cache-aside for redirects", "Async click analytics"],

  what: `A **URL shortener** turns a long URL such as \`https://shop.example.com/campaigns/2026/spring?utm_source=newsletter&utm_medium=email\` into a short link like \`https://sho.rt/4c92xQ\`. Visiting the short link redirects the browser to the original URL.

It is the classic first system design problem because the feature set is tiny but it touches every core concept: a **read-heavy** workload (often 100 reads per write), **unique ID generation** across many servers, a compact **encoding** (base62), aggressive **caching**, a **key-value** access pattern, and an **analytics** side-pipeline that must not slow down redirects.`,

  why: `Short links are used in SMS and print (where characters cost money or space), social posts, QR codes and marketing campaigns where click analytics matter. Real services (bit.ly, TinyURL, t.co, internal \`go/\` links) handle billions of redirects.

In an interview, the problem tests whether you can:

- turn vague requirements into numbers and let the numbers drive the design;
- reason about uniqueness without a single bottleneck (how do 50 servers hand out IDs without colliding?);
- design for a 100:1 read:write ratio with caching and replicas;
- keep the hot path (redirect) fast while moving secondary work (analytics) off it.`,

  how: `### 1. Requirements

**Functional**
- Create a short link for a long URL (optionally with a custom alias and an expiry).
- Redirect \`GET /{code}\` to the long URL.
- Show click statistics per link to its owner.

**Non-functional**
- Redirect p99 < 50 ms server-side; 99.99% availability for redirects (broken links are very visible).
- Codes must be short (≤ 7 chars), unique, and not trivially enumerable for private links.
- Created links are durable; analytics may be eventually consistent (minutes).

**Out of scope:** link editing, user management details, malware scanning internals.

### 2. Estimates

| Quantity | Calculation | Result |
|---|---|---|
| New links | 100M per month ÷ (30 × 86,400 s) | ≈ 40 writes/s (peak ×5 ≈ 200/s) |
| Redirects | 100 : 1 read ratio | ≈ 4,000 reads/s (peak ≈ 20,000/s) |
| Records over 5 years | 100M × 12 × 5 | 6 billion links |
| Storage | 6B × ~500 bytes (URL + metadata) | ≈ 3 TB (≈ 9 TB with 3 replicas) |
| Key space for 7 base62 chars | 62⁷ | ≈ 3.5 trillion codes (≈ 580× what we need) |
| Hot cache | 20% of links get 80% of traffic; cache ~100M hot entries × 500 B | ≈ 50 GB of Redis |

### 3. API

\`\`\`text
POST /api/v1/links          { longUrl, customAlias?, expiresAt? }  -> 201 { code, shortUrl }
GET  /{code}                -> 302 Location: <longUrl>  (404 unknown, 410 expired)
GET  /api/v1/links/{code}/stats?from=&to=  -> { clicks, byDay[], byCountry[] }
DELETE /api/v1/links/{code}
\`\`\`

### 4. Data model

\`links(code PK, long_url, owner_id, created_at, expires_at)\`: a pure key-value lookup by \`code\`, so a key-value or wide-column store (DynamoDB, Cassandra) or a sharded PostgreSQL table all work. Click events go to a separate analytics store (Kafka → ClickHouse/BigQuery), never to the links table.

### 5. High-level architecture

| Path | Flow |
|---|---|
| Create | Client → LB → **Link service** → ID generator → **Links DB** → (optional) warm cache |
| Redirect | Client → CDN/edge (optional) → LB → **Redirect service** → **Redis cache** → (miss) Links DB → 302 |
| Analytics | Redirect service → **Kafka** (click events) → stream aggregator → **analytics DB** → Stats API |`,

  subtopics: [
    {
      title: "Deep dive: base62 encoding and code length",
      body: `Base62 uses \`0-9\`, \`a-z\`, \`A-Z\`: URL-safe characters without needing escaping. A numeric ID is converted to base62 by repeated division by 62, exactly like converting to hexadecimal.

| Length | Codes available |
|---|---|
| 6 | 62⁶ ≈ 56.8 billion |
| 7 | 62⁷ ≈ 3.52 trillion |
| 8 | 62⁸ ≈ 218 trillion |

Base64 adds \`+\` and \`/\` (or \`-\` and \`_\` in the URL-safe variant), which are awkward in URLs and easy to mistype; base58 additionally drops look-alike characters (\`0 O I l\`) for codes humans read aloud.`,
    },
    {
      title: "Deep dive: generating unique IDs",
      body: `| Strategy | How | Pros | Cons |
|---|---|---|---|
| **Single DB sequence** | \`nextval()\` on one database | Simple, compact codes | Single point of contention and failure |
| **Counter ranges** | A coordinator (ZooKeeper/etcd/DB row) hands each server a block (e.g. 1M IDs); the server allocates locally | No per-request coordination; compact | Gaps when a server dies with an unused block; sequential codes are enumerable |
| **Snowflake-style IDs** | 64-bit: 41 bits ms timestamp + 10 bits machine + 12 bits sequence | Fully decentralised, time-ordered | 11 base62 chars (longer codes); needs machine-ID assignment and sane clocks |
| **Hash of URL** | e.g. first 7 base62 chars of a hash of the URL | Same URL → same code (natural dedup) | Collisions must be detected and resolved with a salt + retry |
| **Random code** | 7 random base62 chars + insert-if-absent | Unguessable | Collision checks; probability grows as the space fills |

A common answer: counter ranges for compact codes, then **shuffle** the integer (multiply by a large constant modulo 62⁷, or a small block cipher) before encoding, so consecutive IDs do not produce guessable consecutive codes.`,
    },
    {
      title: "Deep dive: 301 vs 302 and caching redirects",
      body: `- **301 Moved Permanently**: browsers and proxies may cache the redirect indefinitely. Repeat clicks never reach your servers: cheap, but you lose analytics and cannot change or expire the link for that user.
- **302 Found** (or **307**): not cached by default, so every click hits your service: accurate analytics and the ability to disable a link.

Most commercial shorteners use 302 for analytics. To keep it fast, the redirect service uses **cache-aside** with Redis: the mapping never changes after creation, so a long TTL is safe and hit ratios of 90%+ are typical. Cache **negative** lookups (unknown codes) briefly too, otherwise bots scanning random codes hammer the database. A CDN can also serve redirects at the edge with a short TTL (e.g. 60 s), which retains most analytics while absorbing viral spikes.`,
    },
    {
      title: "Deep dive: analytics without slowing redirects",
      body: `Writing a row to the database on every click would turn a 4k reads/s workload into 4k writes/s plus contention on hot links. Instead the redirect service emits a click event (\`code, timestamp, country, referrer, user-agent class\`) to Kafka **asynchronously** (fire-and-forget with a local buffer), and returns the redirect immediately. A stream processor aggregates counts per link per minute and writes them to a column store. Analytics become eventually consistent, which the requirements allow. If Kafka is down, the service buffers or drops events, but redirects keep working.`,
    },
    {
      title: "Bottlenecks, trade-offs and failure modes",
      body: `| Risk | Mitigation |
|---|---|
| Viral link: one code gets 50k req/s | Redis + local in-process cache with short TTL; CDN edge caching |
| Cache cluster down | DB read replicas sized to absorb a cold-cache surge; request coalescing |
| ID coordinator down | Servers hold a pre-fetched block (and fetch the next block early) |
| Datacenter loss | Links DB replicated across regions; redirects are read-only so any region can serve them |
| Enumeration / abuse | Shuffled IDs or random codes for private links; rate-limit creation per user/IP; malware URL checks |
| Hot partitions | Partition by code (hash), which spreads uniformly |

The core trade-off: compact sequential codes (cheap, short) versus unguessable codes (private links) and global uniqueness without coordination (Snowflake, longer codes).`,
    },
  ],

  syntax: {
    body: "Base62 encoding is repeated division by 62, collecting remainders as digits from least to most significant:",
    code: {
      language: "javascript",
      code: `const ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

function encode(n) {
  if (n === 0) return ALPHABET[0];
  let out = "";
  while (n > 0) {
    out = ALPHABET[n % 62] + out;
    n = Math.floor(n / 62);
  }
  return out;
}`,
    },
  },

  examples: [
    {
      id: "base62-roundtrip",
      title: "Base62 encode, decode and key space",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

function encode(n) {
  if (n === 0) return "0";
  let out = "";
  while (n > 0) {
    out = ALPHABET[n % 62] + out;
    n = Math.floor(n / 62);
  }
  return out;
}

function decode(code) {
  let n = 0;
  for (const ch of code) n = n * 62 + ALPHABET.indexOf(ch);
  return n;
}

console.log(encode(125));            // 2*62 + 1
console.log(encode(1000000));
console.log(decode("4c92"));
console.log(encode(62 ** 7 - 1));    // largest 7-char code
console.log("7-char codes:", 62 ** 7);
console.log("years at 40 links/s:", Math.floor(62 ** 7 / (40 * 86400 * 365)));`,
      expectedOutput: `21
4c92
1000000
ZZZZZZZ
7-char codes: 3521614606208
years at 40 links/s: 2791`,
      explanation: "Each base62 digit carries ~5.95 bits, so 7 characters cover 3.5 trillion IDs. At 40 new links per second that space lasts thousands of years, which is why 7 characters is the standard answer. `decode` is the inverse: multiply-and-add per character, the same way you parse a decimal string.",
    },
    {
      id: "counter-ranges",
      title: "Counter-range allocation across app servers",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// The coordinator would be ZooKeeper, etcd or a single DB row updated atomically.
function createCoordinator(blockSize, startAt) {
  let next = startAt;
  return {
    allocate() {
      const block = { start: next, end: next + blockSize };
      next += blockSize;
      return block;
    },
  };
}

function createServer(name, coordinator) {
  let block = coordinator.allocate();
  let current = block.start;
  return {
    nextId() {
      if (current >= block.end) {        // block exhausted: one coordinator call
        block = coordinator.allocate();
        current = block.start;
      }
      return current++;
    },
    name,
  };
}

const coordinator = createCoordinator(1000, 1000000);
const a = createServer("A", coordinator);
const b = createServer("B", coordinator);

console.log("A", a.nextId(), a.nextId());
console.log("B", b.nextId(), b.nextId());
for (let i = 0; i < 998; i++) a.nextId();  // A uses up its block
console.log("A next block starts at", a.nextId());`,
      expectedOutput: `A 1000000 1000001
B 1001000 1001001
A next block starts at 1002000`,
      explanation: "Each server talks to the coordinator once per 1,000 IDs instead of once per link, so the coordinator handles a few requests per second even at peak. IDs are unique but not globally ordered (A's IDs interleave with B's in time) and blocks abandoned by crashed servers leave gaps, both harmless for a shortener. Starting at 1,000,000 ensures codes are at least 4 characters.",
    },
    {
      id: "hash-collisions",
      title: "Hash-based codes and collision handling",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
const encode = (n) => { let s = ""; do { s = ALPHABET[n % 62] + s; n = Math.floor(n / 62); } while (n > 0); return s; };

// FNV-1a 32-bit: a fast non-cryptographic hash (real systems often use MD5/SHA-256/murmur)
function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

function createStore(codeLength) {
  const byCode = new Map();
  let collisions = 0;
  return {
    shorten(url) {
      for (let salt = 0; ; salt++) {
        const input = salt === 0 ? url : url + "#" + salt;
        const code = encode(fnv1a(input)).padStart(codeLength, "0").slice(-codeLength);
        const existing = byCode.get(code);
        if (existing === undefined) { byCode.set(code, url); return code; }
        if (existing === url) return code;   // same URL: reuse its code
        collisions++;                          // different URL: retry with a salt
      }
    },
    get collisions() { return collisions; },
  };
}

// A deliberately tiny 2-character space (3,844 codes) to make collisions visible
const store = createStore(2);
for (let i = 0; i < 500; i++) store.shorten("https://example.com/item/" + i);
console.log("collisions resolved:", store.collisions);
console.log("same URL, same code:", store.shorten("https://example.com/item/7") === store.shorten("https://example.com/item/7"));`,
      expectedOutput: `collisions resolved: 43
same URL, same code: true`,
      explanation: "With only 3,844 possible codes, inserting 500 URLs causes dozens of collisions: the birthday paradox makes collisions likely long before the space is full. Each collision costs an extra lookup and a retry with a salt. In production the check-and-insert must be **atomic** (a conditional put such as DynamoDB `attribute_not_exists(code)` or a unique constraint), otherwise two servers can claim the same code concurrently. Same-URL deduplication is a nice property, but it leaks whether a URL was already shortened, so per-user codes often skip it.",
    },
    {
      id: "redirect-handler",
      title: "Real-world: redirect path with cache-aside, expiry and click events",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const db = new Map([["4c92", { longUrl: "https://example.com/spring-sale", expiresAt: 2000 }]]);
const cache = new Map();         // stands in for Redis
const clickQueue = [];           // stands in for a Kafka producer buffer
let dbReads = 0;

function redirect(code, now) {
  let entry = cache.get(code);
  if (entry === undefined) {
    dbReads++;
    entry = db.get(code) ?? null;
    cache.set(code, entry);      // also cache misses (negative caching)
  }
  if (entry === null) return { status: 404 };
  if (now >= entry.expiresAt) return { status: 410 };
  clickQueue.push({ code, at: now }); // async, never blocks the redirect
  return { status: 302, location: entry.longUrl };
}

console.log(redirect("4c92", 1000));
console.log(redirect("4c92", 1001));
console.log(redirect("zzzz", 1002));
console.log(redirect("zzzz", 1003));
console.log(redirect("4c92", 2500));
console.log("db reads:", dbReads, "| click events:", clickQueue.length);`,
      expectedOutput: `{ status: 302, location: 'https://example.com/spring-sale' }
{ status: 302, location: 'https://example.com/spring-sale' }
{ status: 404 }
{ status: 404 }
{ status: 410 }
db reads: 2 | click events: 2`,
      explanation: "Five redirects cost only two database reads: one for the real code and one for the unknown code, whose negative result is cached so a bot hammering `zzzz` does not reach the database. Expiry is checked on read (a background job can delete expired rows later). Using 302 means every click reaches the service and is recorded; a 301 would let browsers skip the service entirely after the first visit.",
    },
  ],

  visualization: {
    id: "sd-caching",
    caption: "Treat each short code as a cache key. Watch how a high hit ratio keeps almost all redirect traffic off the database, and what happens to database load when the cache is cold or a viral code appears.",
  },

  internals: `### What happens during one redirect

1. DNS resolves \`sho.rt\` to an anycast CDN or regional load balancer.
2. TLS terminates at the edge (TLS 1.3: one round trip, or zero with resumption).
3. The redirect service checks an in-process LRU cache (microseconds), then Redis (~0.5 ms in-region), then the database (a few ms).
4. It responds \`302\` with \`Location\` and \`Cache-Control: private, max-age=0\` (or a short max-age if CDN caching is allowed).
5. A click event is appended to an in-memory buffer and flushed to Kafka in batches every ~100 ms.

Total server time is typically 1–5 ms; most of the user-visible latency is network round trips, which is why edge caching helps so much.

### Storage layout

With a key-value store partitioned by \`hash(code)\`, every lookup is a single-partition read and load spreads evenly. With PostgreSQL, a B-tree primary key on \`code\` gives O(log n) lookups; 6 billion rows is too much for one comfortable node, so you would shard by code (e.g. Citus or application-level sharding) or choose DynamoDB/Cassandra from the start.

### Snowflake ID layout

\`\`\`text
| 1 bit unused | 41 bits ms since custom epoch | 10 bits machine id | 12 bits sequence |
\`\`\`

41 bits of milliseconds last ~69 years; 12 bits allow 4,096 IDs per millisecond per machine. If the clock moves backwards, the generator must wait or refuse, otherwise it may issue duplicates.

> [!NOTE]
> JavaScript numbers are exact only up to 2⁵³ − 1. 64-bit Snowflake IDs must be handled as \`BigInt\` or strings in JavaScript, never as plain numbers (a frequent bug when JSON APIs return them as numbers).`,

  mistakes: [
    {
      title: "Writing analytics synchronously on the redirect path",
      explanation: "Incrementing a click counter row on every redirect adds write latency, creates hot-row lock contention on viral links and couples redirect availability to the analytics store. Emit events asynchronously and aggregate in a stream processor.",
      wrong: { language: "sql", code: `-- on every redirect\nUPDATE links SET clicks = clicks + 1 WHERE code = $1;` },
      right: { language: "javascript", code: `clickBuffer.push({ code, at: Date.now(), country });\n// flushed to Kafka in batches; a consumer aggregates per minute\nreturn res.redirect(302, entry.longUrl);` },
    },
    {
      title: "Check-then-insert without atomicity",
      explanation: "Reading \"is this code free?\" and then inserting is a race: two servers can both see it free. Use a unique constraint or conditional write and retry on conflict.",
      wrong: { language: "javascript", code: `if (!(await db.get(code))) await db.put(code, url); // race` },
      right: { language: "javascript", code: `await db.put(code, url, { condition: "attribute_not_exists(code)" }); // retry on ConditionalCheckFailed` },
    },
    {
      title: "Using 301 when you need analytics or expiry",
      explanation: "Browsers cache permanent redirects, often without expiry. After the first click you never see that user again, so click counts are wrong and disabling a malicious link does not help users who already visited it. Use 302/307 unless the link is truly permanent and analytics are irrelevant.",
    },
    {
      title: "Sequential, guessable codes for private links",
      explanation: "If codes come straight from a counter, anyone can enumerate `…4c92`, `…4c93` and discover private documents. Shuffle IDs (bijective scrambling) or use random codes for anything not meant to be public.",
    },
  ],

  bestPractices: [
    "Let the numbers drive the design: ~40 writes/s and ~4k reads/s means the challenge is the read path, not the write path.",
    "Use base62 codes of 7 characters; scramble sequential IDs if codes must not be guessable.",
    "Allocate IDs in ranges (or Snowflake) so no single component is on every write's critical path.",
    "Serve redirects from cache (Redis + small in-process LRU) with negative caching; mappings are immutable so TTLs can be long.",
    "Use 302/307 redirects when analytics or link disabling matter; emit click events asynchronously.",
    "Rate-limit link creation and scan destination URLs to stop spam and phishing abuse.",
  ],

  interview: [
    {
      question: "How many characters should a short code have? Show your reasoning.",
      answer: "Estimate the total links over the system's lifetime: 100M/month × 12 × 5 years = 6 billion. Base62 with 6 characters gives 56.8 billion, with 7 gives 3.5 trillion. Six would work, but seven gives ~580× headroom so random or scrambled codes stay sparse (fewer collisions, harder to guess). So 7 characters.",
      level: "beginner",
    },
    {
      question: "How do you generate unique IDs across many servers without a bottleneck?",
      answer: "Options: counter ranges (a coordinator hands each server a block of, say, a million IDs; servers allocate locally), Snowflake-style IDs (timestamp + machine ID + sequence, no coordination per ID), or hashing/random codes with an atomic insert-if-absent. I would pick counter ranges for short codes, add ID scrambling for unguessability, and keep a pre-fetched next block so a coordinator outage does not stop writes.",
      level: "intermediate",
    },
    {
      question: "301 or 302? What does each mean for caching and analytics?",
      answer: "301 is permanent: browsers and intermediaries cache it, so repeat clicks skip your servers. That reduces load but breaks analytics and prevents disabling links. 302/307 are temporary and are not cached by default, so every click is observable and links can be changed or expired. Analytics-driven shorteners use 302 and handle load with caching.",
      level: "intermediate",
    },
    {
      question: "A link goes viral and receives 100k requests per second. What breaks and how do you handle it?",
      answer: "One code means one cache key on one Redis shard, a hot key. Mitigations: an in-process LRU cache on every redirect server (the mapping is immutable), CDN edge caching with a short TTL, replicating hot keys across Redis replicas or reading from replicas, and making the analytics pipeline batch events so it is not overwhelmed. The database is protected because it is only hit on cache misses, with request coalescing so a cold key triggers only one DB read.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "base62-codec",
      title: "Base62 encoder and decoder",
      difficulty: "easy",
      language: "javascript",
      prompt: "Implement `encode(n)` and `decode(code)` for base62 using the alphabet `0-9a-zA-Z` (digits, then lowercase, then uppercase). `encode(0)` is `\"0\"`. `decode` must invert `encode`. Also implement `encodePadded(n, length)` that left-pads the code with `\"0\"` to `length` characters.",
      requirements: ["Alphabet order: 0-9, a-z, A-Z", "`decode(encode(n)) === n` for safe integers", "`encodePadded` pads with the zero digit"],
      input: "encode(125)",
      expectedOutput: "\"21\"",
      starter: `const ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

function encode(n) {
  return "";
}

function decode(code) {
  return 0;
}

function encodePadded(n, length) {
  return encode(n);
}
`,
      hints: [
        "In `encode`, loop while `n > 0`: prepend `ALPHABET[n % 62]` and set `n = Math.floor(n / 62)`.",
        "In `decode`, start at 0 and for each character do `n = n * 62 + ALPHABET.indexOf(ch)`.",
        "`encodePadded` is `encode(n).padStart(length, \"0\")`.",
      ],
      tests: [
        { description: "encode(0)", call: "encode(0)", expected: "0" },
        { description: "encode(61) is the last digit", call: "encode(61)", expected: "Z" },
        { description: "encode(62) rolls over", call: "encode(62)", expected: "10" },
        { description: "encode(125)", call: "encode(125)", expected: "21" },
        { description: "decode inverts encode", call: "decode(\"4c92\")", expected: 1000000 },
        { description: "largest 7-char code", call: "encode(62 ** 7 - 1)", expected: "ZZZZZZZ" },
        { description: "padding to 7 chars", call: "encodePadded(125, 7)", expected: "0000021" },
        { description: "round trip of a large id", call: "decode(encode(3521614606207))", expected: 3521614606207, hidden: true },
      ],
      solution: `const ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

function encode(n) {
  if (n === 0) return ALPHABET[0];
  let out = "";
  while (n > 0) {
    out = ALPHABET[n % 62] + out;
    n = Math.floor(n / 62);
  }
  return out;
}

function decode(code) {
  let n = 0;
  for (const ch of code) n = n * 62 + ALPHABET.indexOf(ch);
  return n;
}

function encodePadded(n, length) {
  return encode(n).padStart(length, ALPHABET[0]);
}`,
      explanation: "Encoding repeatedly takes the remainder (the least significant digit) and divides; decoding multiplies and adds from the most significant digit. Both are O(length). Values stay exact up to `Number.MAX_SAFE_INTEGER` (2⁵³ − 1), which comfortably covers 7–8 character codes; for 64-bit Snowflake IDs use `BigInt`.",
    },
    {
      kind: "code",
      id: "snowflake-ids",
      title: "Compose and parse Snowflake IDs",
      difficulty: "medium",
      language: "javascript",
      prompt: "Implement Snowflake-style 64-bit IDs using `BigInt`, returned as **decimal strings** (so they survive JSON):\n\n- `makeId({ timestampMs, epochMs, machineId, sequence })` → string. Layout: `(timestampMs - epochMs) << 22 | machineId << 12 | sequence` (10-bit machine, 12-bit sequence).\n- `parseId(id, epochMs)` → `{ timestampMs, machineId, sequence }` with plain numbers.\n\nThrow an `Error` if `machineId` is outside 0–1023 or `sequence` outside 0–4095.",
      requirements: ["Use BigInt for shifts and ORs", "Return IDs as decimal strings", "Validate machine and sequence ranges", "parseId inverts makeId"],
      input: "makeId({ timestampMs: 1001, epochMs: 1000, machineId: 1, sequence: 1 })",
      expectedOutput: "\"4198401\"",
      starter: `function makeId({ timestampMs, epochMs, machineId, sequence }) {
  return "0";
}

function parseId(id, epochMs) {
  return { timestampMs: 0, machineId: 0, sequence: 0 };
}
`,
      hints: [
        "Convert each part with `BigInt(x)`, then `(BigInt(ts - epoch) << 22n) | (BigInt(machineId) << 12n) | BigInt(sequence)`.",
        "To parse: `const v = BigInt(id)`; sequence = `v & 4095n`, machine = `(v >> 12n) & 1023n`, time = `v >> 22n`.",
        "Convert back with `Number(...)` and add `epochMs` to the time part.",
      ],
      tests: [
        { description: "small example", call: "makeId({ timestampMs: 1001, epochMs: 1000, machineId: 1, sequence: 1 })", expected: "4198401" },
        { description: "parse inverts make", call: "parseId(makeId({ timestampMs: 1767225600123, epochMs: 1704067200000, machineId: 517, sequence: 4095 }), 1704067200000)", expected: { timestampMs: 1767225600123, machineId: 517, sequence: 4095 } },
        { description: "ids increase with time", call: "BigInt(makeId({ timestampMs: 2000, epochMs: 0, machineId: 1023, sequence: 4095 })) < BigInt(makeId({ timestampMs: 2001, epochMs: 0, machineId: 0, sequence: 0 }))", expected: true },
        { description: "rejects machine id 1024", call: "(() => { try { makeId({ timestampMs: 1, epochMs: 0, machineId: 1024, sequence: 0 }); return 'no error'; } catch (e) { return 'error'; } })()", expected: "error", hidden: true },
        { description: "rejects sequence 4096", call: "(() => { try { makeId({ timestampMs: 1, epochMs: 0, machineId: 0, sequence: 4096 }); return 'no error'; } catch (e) { return 'error'; } })()", expected: "error", hidden: true },
      ],
      solution: `function makeId({ timestampMs, epochMs, machineId, sequence }) {
  if (machineId < 0 || machineId > 1023) throw new Error("machineId out of range");
  if (sequence < 0 || sequence > 4095) throw new Error("sequence out of range");
  const value =
    (BigInt(timestampMs - epochMs) << 22n) |
    (BigInt(machineId) << 12n) |
    BigInt(sequence);
  return value.toString();
}

function parseId(id, epochMs) {
  const v = BigInt(id);
  return {
    timestampMs: Number(v >> 22n) + epochMs,
    machineId: Number((v >> 12n) & 1023n),
    sequence: Number(v & 4095n),
  };
}`,
      explanation: "Putting the timestamp in the high bits makes IDs roughly time-sortable, which is great for databases (append-mostly B-tree inserts) and for paging by ID. The machine ID guarantees uniqueness across generators without coordination, and the sequence allows 4,096 IDs per millisecond per machine. BigInt is required because JavaScript numbers lose precision above 2⁵³; returning strings avoids the same precision loss in JSON clients.",
    },
    {
      kind: "self-check",
      id: "design-shortener-rubric",
      title: "Whiteboard the full URL shortener",
      difficulty: "hard",
      language: "text",
      prompt: "Without looking back at the lesson, write a complete design for a URL shortener handling 200M new links/month and a 50:1 read ratio, with per-link analytics and optional expiry. Cover requirements, estimates, API, data model, architecture, two deep dives, bottlenecks and failure modes.",
      requirements: ["All seven sections present", "Numbers derived from the stated load", "At least two deep dives with trade-offs"],
      hints: [
        "200M/month ≈ 77 writes/s; × 50 ≈ 3,860 reads/s average.",
        "Deep-dive candidates: ID generation, hot keys, 301 vs 302, analytics pipeline.",
        "For failure modes, ask what happens when the cache, the ID coordinator, Kafka or a region goes down.",
      ],
      checklist: [
        "Functional and non-functional requirements are listed, with redirect latency and availability targets as numbers",
        "Estimates: ~77 writes/s, ~3,900 reads/s average, a peak factor, ~12B links over 5 years and storage of a few TB",
        "Code length justified from key space (62⁷ ≈ 3.5T)",
        "API includes create, redirect (with status codes 302/404/410) and stats",
        "Data model is keyed by code; analytics stored separately",
        "ID generation strategy chosen with its trade-off (ranges/Snowflake/hash) and atomic uniqueness",
        "Redirect path uses cache-aside with negative caching; viral hot-key handling described",
        "Click analytics are asynchronous via a queue/stream",
        "At least three failure modes with mitigations (cache loss, coordinator loss, queue outage, region loss)",
      ],
      solution: `Requirements: create (custom alias, expiry), redirect, stats. NFR: redirect p99 < 50 ms server-side, 99.99% redirect availability, durable links, analytics within 5 min.
Estimates: 200M/(30*86,400) ≈ 77 writes/s (peak x5 ≈ 400); reads 3,860/s (peak ≈ 19k/s). 5 years: 12B links x 500 B = 6 TB (18 TB with RF=3). 62^7 = 3.5T codes -> 7 chars.
API: POST /api/v1/links -> 201 {code}; GET /{code} -> 302 | 404 | 410; GET /api/v1/links/{code}/stats.
Data: links(code PK, long_url, owner_id, created_at, expires_at) in DynamoDB/Cassandra partitioned by code; clicks in Kafka -> ClickHouse (per-minute rollups).
Architecture: LB -> link service (ID ranges from etcd, block of 1M, prefetch next) -> links DB; LB/CDN -> redirect service -> in-process LRU -> Redis -> DB; redirect emits click events to Kafka in batches.
Deep dive 1 (IDs): counter ranges + multiplicative scrambling mod 62^7 for unguessable 7-char codes; custom aliases use conditional put.
Deep dive 2 (hot links): local LRU + CDN 60 s TTL + Redis replicas; request coalescing on misses.
Failure modes: Redis down -> replicas absorb reads, local caches cut load; etcd down -> prefetched blocks keep writes going for hours; Kafka down -> buffer then drop events, redirects unaffected; region down -> DNS failover, links replicated cross-region (reads only need any replica).
Trade-offs: 302 costs more traffic but keeps analytics; eventual consistency in stats accepted.`,
      explanation: "The rubric mirrors what interviewers score: structured requirements, numbers that justify decisions, a clear hot path, and honest discussion of trade-offs and failures. If you missed negative caching, atomic uniqueness or async analytics, revisit the deep dives.",
    },
  ],

  quiz: [
    {
      id: "q-keyspace",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Roughly how many unique codes do 7 base62 characters provide?",
      options: ["~800 million", "~56 billion", "~3.5 trillion", "~218 trillion"],
      answer: 2,
      explanation: "62⁷ ≈ 3.52 × 10¹². 56 billion is 62⁶ and 218 trillion is 62⁸.",
    },
    {
      id: "q-301",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Marketing needs accurate per-click analytics and the ability to disable abusive links. Which redirect status should the shortener return?",
      options: ["301 Moved Permanently", "302 Found", "200 with an HTML meta refresh only", "404"],
      answer: 1,
      explanation: "302 (or 307) is not cached by browsers by default, so every click reaches the service, where it is counted and can be blocked.",
      optionNotes: ["Browsers cache 301s, so later clicks never reach the service.", null, "Works, but is slower and less reliable than an HTTP redirect.", "That reports a missing link."],
    },
    {
      id: "q-encode-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Using the alphabet `0-9a-zA-Z`, what does base62 `encode(63)` return?",
      options: ["\"Z\"", "\"10\"", "\"11\"", "\"01\""],
      answer: 2,
      explanation: "63 = 1 × 62 + 1, so the digits are 1 and 1: \"11\".",
    },
    {
      id: "q-race",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Two servers occasionally assign the same custom alias to different URLs. What is the bug?",
      code: { language: "javascript", code: `const taken = await db.get(alias);\nif (!taken) {\n  await db.put(alias, longUrl);\n}` },
      options: ["Aliases should be lowercase", "Check-then-write is not atomic; both servers can see the alias as free", "db.get is too slow", "The alias needs base62 encoding"],
      answer: 1,
      explanation: "Between the read and the write, another server can do the same read. Use a conditional write or unique constraint and handle the conflict.",
    },
    {
      id: "q-analytics",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Click analytics should be written synchronously to the links table so that statistics are always exact before the redirect is returned.",
      answer: false,
      explanation: "That puts writes and hot-row contention on the hot read path. Emit events asynchronously; analytics can be eventually consistent.",
    },
  ],

  recap: [
    "Requirements: create, redirect, stats; NFRs: low redirect latency, very high redirect availability, durable links.",
    "Numbers: ~40 writes/s vs ~4k reads/s at 100M links/month; 6B links ≈ 3 TB; 7 base62 chars ≈ 3.5T codes.",
    "IDs: counter ranges, Snowflake, or hash/random with atomic insert-if-absent; scramble for unguessability.",
    "Redirect path: in-process LRU → Redis → DB, negative caching, CDN for viral links.",
    "302 keeps analytics and control; 301 is cached by browsers.",
    "Click analytics go asynchronously through Kafka into a column store.",
  ],

  flashcards: [
    { id: "fc-base62", kind: "definition", front: "Base62 alphabet?", back: "`0-9`, `a-z`, `A-Z`: 62 URL-safe characters. 7 chars ≈ 3.5 trillion codes." },
    { id: "fc-301-302", kind: "concept", front: "301 vs 302 for a shortener?", back: "301 is cached by browsers (less load, no analytics, cannot revoke). 302 hits the server every time (analytics, revocable)." },
    { id: "fc-ranges", kind: "interview", front: "How do counter ranges avoid a bottleneck?", back: "Each server fetches a block of IDs (e.g. 1M) from a coordinator and allocates locally; the coordinator is hit once per block." },
    { id: "fc-snowflake", kind: "definition", front: "Snowflake ID layout?", back: "41-bit ms timestamp | 10-bit machine ID | 12-bit sequence (4,096 IDs/ms/machine)." },
    { id: "fc-negative", kind: "mistake", front: "Why cache unknown codes?", back: "Without negative caching, bots requesting random codes always miss the cache and hit the database." },
  ],

  references: [
    { label: "MDN: HTTP redirections", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Redirections" },
    { label: "RFC 9110: HTTP Semantics (3xx status codes)", url: "https://www.rfc-editor.org/rfc/rfc9110#name-redirection-3xx" },
    { label: "X (Twitter) Engineering: Announcing Snowflake", url: "https://blog.x.com/engineering/en_us/a/2010/announcing-snowflake" },
    { label: "Amazon DynamoDB: Condition expressions", url: "https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Expressions.ConditionExpressions.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Case study 2: Chat application                                             */
/* -------------------------------------------------------------------------- */

const chatApplication: Lesson = {
  slug: "design-chat-application",
  title: "Case Study: Design a Chat Application",
  level: "advanced",
  minutes: 55,
  summary: "Design a WhatsApp/Slack-style chat system: persistent WebSocket gateways, presence, per-conversation ordering with sequence numbers, receipts, offline delivery, group fan-out and partitioned message storage.",
  objectives: [
    "Size a real-time messaging system: messages per second, concurrent connections and storage",
    "Design the connection layer: WebSocket gateways, a session registry and presence",
    "Guarantee per-conversation ordering and exactly-once display with sequence numbers and client IDs",
    "Handle offline users, delivery/read receipts and group fan-out",
    "Choose a storage model partitioned by conversation",
  ],
  keyConcepts: ["WebSocket gateway", "Session registry", "Presence and heartbeats", "Per-conversation sequence numbers", "Client message IDs (dedup)", "Delivery and read receipts", "Offline sync", "Group fan-out", "Wide-column storage", "End-to-end encryption"],

  what: `A **chat application** lets users exchange messages in real time in one-to-one and group conversations, with history, delivery and read indicators, presence ("online", "last seen") and push notifications when the app is closed. WhatsApp, Messenger, Slack, Discord and Teams are all variations.

What makes it a distinct design problem is that the server must **push** data to clients the moment it arrives. Instead of short request/response calls, each online client holds a **long-lived connection** (usually a WebSocket) to a gateway server, and the backend must know which gateway each user is connected to in order to deliver a message.`,

  why: `Chat combines several hard distributed-systems requirements in one product:

- **Low latency**: users notice delays above a few hundred milliseconds in a conversation.
- **Ordering**: messages must appear in the same order for every participant.
- **Reliability**: an acknowledged message must never be lost, and retries must not show duplicates.
- **Massive concurrency**: tens of millions of simultaneously open connections, each mostly idle.
- **Offline users**: messages must wait and sync when a phone reconnects hours later.

Patterns from this design (connection gateways, presence, sequence numbers, fan-out) reappear in multiplayer games, live dashboards, collaborative editors and notification systems.`,

  how: `### 1. Requirements

**Functional:** 1:1 and group chats (up to 500 members); send text and media; message history synced across devices; sent/delivered/read receipts; online presence; push notification when offline.

**Non-functional:** p99 delivery < 500 ms for online recipients; no acknowledged message lost (durable before ack); per-conversation ordering identical for all members; 99.99% availability for sending; history retained indefinitely.

**Out of scope:** voice/video calls, search, bots.

### 2. Estimates

| Quantity | Calculation | Result |
|---|---|---|
| Messages | 50M DAU × 40 msgs/day = 2B/day ÷ 86,400 | ≈ 23,000 msgs/s (peak ×3 ≈ 70,000/s) |
| Deliveries | avg 3 recipients per message (mostly 1:1, some groups) | ≈ 70,000 deliveries/s average |
| Concurrent connections | 20% of DAU online at peak | 10M WebSockets |
| Gateways | ~100k connections per gateway (memory/file descriptors) | 100 gateways, provision ~150 |
| Storage | 2B × 200 B (text + metadata) = 400 GB/day | ≈ 146 TB/year, ≈ 440 TB with RF=3 |
| Media | stored separately in object storage behind a CDN | messages hold only a media URL |

### 3. API

\`\`\`text
WebSocket wss://chat.example.com/ws  (after auth)
  client -> server: { type: "send", clientMsgId, conversationId, body }
  server -> client: { type: "ack", clientMsgId, seq, serverTs }
  server -> client: { type: "message", conversationId, seq, from, body, serverTs }
  client -> server: { type: "receipt", conversationId, upToSeq, kind: "delivered" | "read" }
HTTP
  GET  /api/v1/conversations/{id}/messages?afterSeq=&limit=50   (history / sync)
  POST /api/v1/media  -> pre-signed upload URL
\`\`\`

### 4. Data model

\`messages\` partitioned by \`(conversation_id, bucket)\` and clustered by \`seq\` ascending, in a wide-column store (Cassandra/ScyllaDB, as Discord does) or DynamoDB. \`conversations\` and \`members\` live in a relational or key-value store. A per-user **inbox cursor** \`(user_id, conversation_id) → last_delivered_seq, last_read_seq\` drives sync and receipts.

### 5. High-level architecture

| Component | Responsibility |
|---|---|
| **Gateway (WebSocket) servers** | Terminate TLS/WebSockets, authenticate, heartbeat, forward frames; stateless apart from open sockets |
| **Session registry** (Redis) | \`userId → [gatewayId, deviceId]\` with TTL, refreshed by heartbeats; also presence |
| **Chat service** | Validates membership, assigns the per-conversation \`seq\`, persists, then fans out |
| **Message store** | Durable history partitioned by conversation |
| **Fan-out / routing** | Looks up recipients' gateways; sends via a pub/sub channel per gateway; offline → push queue |
| **Push service** | APNs/FCM notifications for offline devices |
| **Media service** | Pre-signed uploads to object storage, CDN delivery |`,

  subtopics: [
    {
      title: "Deep dive: the connection layer and presence",
      body: `A WebSocket starts as an HTTP request with \`Upgrade: websocket\` and then stays open as a full-duplex TCP connection. Each open socket costs a file descriptor and some kilobytes of memory, so a well-tuned gateway (Go, Erlang/Elixir, Node.js, Rust) holds 100k–1M mostly idle connections.

- Load balancers must support long-lived connections (L4 or WebSocket-aware L7) and distribute **new** connections; existing ones stay put until they reconnect.
- On connect, the gateway writes \`session:{userId} → gatewayId\` in Redis with a TTL (e.g. 60 s) and refreshes it on each heartbeat (every ~25 s). If the gateway dies, entries expire automatically.
- **Presence** ("online", "last seen at") is derived from the same heartbeats. Broadcasting every presence change to every contact is expensive; fetch presence lazily when a conversation is opened, and batch/throttle updates for large groups.
- Gateway deploys disconnect clients; clients must reconnect with backoff and jitter, and gateways should drain gradually to avoid a reconnect storm.`,
    },
    {
      title: "Deep dive: ordering, acknowledgements and duplicates",
      body: `Timestamps from different devices are unreliable (clock skew), and network paths reorder packets. The standard approach:

1. The client generates a **\`clientMsgId\`** (UUID) and sends the message; it shows it locally as "sending".
2. The chat service assigns the next **sequence number for that conversation** (\`seq\`), atomically, e.g. with a per-conversation counter in Redis (\`INCR\`), a conditional write, or by routing each conversation to a single owner partition.
3. It persists the message **before** acknowledging. The ack contains \`clientMsgId → seq\`.
4. If the client times out and resends, the service sees the same \`clientMsgId\` (dedup table with TTL) and returns the original \`seq\` instead of creating a duplicate.
5. Recipients display messages ordered by \`seq\`. If they receive seq 7 before 6, they buffer 7 and fetch or wait for 6 (a reorder buffer).

Ordering is guaranteed **within** a conversation only. Global ordering across all conversations is unnecessary and would require a global bottleneck.`,
    },
    {
      title: "Deep dive: receipts, offline delivery and multi-device sync",
      body: `- **Sent** = server acked (persisted). **Delivered** = a recipient device received it. **Read** = the user viewed the conversation.
- Receipts are sent as **cursors**, not per message: "delivered up to seq 120" covers 50 messages in one update. For groups, show "read by 12 of 40" by aggregating cursors; for very large groups, receipts are often disabled.
- **Offline delivery**: if the recipient has no session, the message is already in the store; the fan-out service enqueues a push notification (APNs/FCM). When the app reconnects it calls \`GET messages?afterSeq={lastSeq}\` for each conversation with new activity, so no separate "offline queue" of message copies is needed.
- **Multi-device**: each device keeps its own cursor; all devices with sessions get the real-time event.`,
    },
    {
      title: "Deep dive: group fan-out",
      body: `For a message to a group of *N* members, the service must notify up to *N* devices.

- **Fan-out on write** (typical for chat): look up each member's session and push to their gateways. Cost scales with group size, fine for groups up to a few hundred or thousand.
- Group recipients by gateway so each gateway gets **one** internal message with a list of recipients, instead of *N* separate messages.
- For huge channels (Discord servers, Slack workspaces with 100k members), deliver only to members **currently viewing** the channel and let others fetch on open (closer to fan-out on read), plus throttled unread badges.

Storage is never fanned out: there is one copy of each message per conversation, not one per recipient (unlike email). End-to-end encrypted systems are an exception: with the Signal protocol, the sender encrypts per recipient device (or uses sender keys for groups), and the server stores only ciphertext it cannot read.`,
    },
    {
      title: "Bottlenecks, trade-offs and failure modes",
      body: `| Risk | Mitigation |
|---|---|
| Gateway crash drops 100k connections | Clients reconnect with jittered backoff to other gateways; registry entries expire via TTL |
| Reconnect storm after a deploy or outage | Gradual draining, jitter, connection rate limiting at the LB, admission control |
| Hot group (thousands of messages/s) | Single owner partition for ordering; batch fan-out; rate-limit senders; view-based delivery |
| Message store partition grows forever | Bucket partitions by time (e.g. 10 days per partition) so no partition becomes huge |
| Registry (Redis) outage | Replicated Redis; fall back to broadcasting via gateway pub/sub; clients sync via HTTP on reconnect |
| Lost ack (message stored, ack lost) | Client resends with the same \`clientMsgId\`; dedup returns the original seq |

Key trade-offs: per-conversation ordering instead of global ordering; at-least-once delivery plus idempotent clients instead of exactly-once transport; storing one copy per conversation instead of per-recipient mailboxes.`,
    },
  ],

  syntax: {
    body: "A minimal WebSocket gateway in Node.js using the `ws` package: authenticate, register the session, heartbeat, and forward frames to the chat service.",
    code: {
      language: "typescript",
      code: `import { WebSocketServer } from "ws";

const wss = new WebSocketServer({ port: 8080 });
const GATEWAY_ID = process.env.GATEWAY_ID!;

wss.on("connection", async (socket, req) => {
  const userId = await authenticate(req);            // e.g. JWT from a cookie or query param
  await redis.set("session:" + userId, GATEWAY_ID, { EX: 60 });
  localSockets.set(userId, socket);

  const heartbeat = setInterval(() => {
    socket.ping();
    redis.expire("session:" + userId, 60);             // refresh presence
  }, 25_000);

  socket.on("message", (raw) => chatService.handle(userId, JSON.parse(raw.toString())));
  socket.on("close", () => {
    clearInterval(heartbeat);
    localSockets.delete(userId);
  });
});

// Deliveries for users on this gateway arrive on its own pub/sub channel
subscriber.subscribe("gateway:" + GATEWAY_ID, (payload) => {
  const { recipients, event } = JSON.parse(payload);
  for (const userId of recipients) localSockets.get(userId)?.send(JSON.stringify(event));
});`,
    },
  },

  examples: [
    {
      id: "conversation-seq",
      title: "Per-conversation sequence numbers with client-ID dedup",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const counters = new Map();   // conversationId -> last seq (Redis INCR in production)
const seen = new Map();       // clientMsgId -> seq (dedup table with TTL)
const store = [];

function send(conversationId, from, clientMsgId, body) {
  if (seen.has(clientMsgId)) {
    return { ack: clientMsgId, seq: seen.get(clientMsgId), duplicate: true };
  }
  const seq = (counters.get(conversationId) ?? 0) + 1;
  counters.set(conversationId, seq);
  store.push({ conversationId, seq, from, body });   // persist BEFORE acking
  seen.set(clientMsgId, seq);
  return { ack: clientMsgId, seq, duplicate: false };
}

console.log(send("c1", "ada", "m-1", "hi"));
console.log(send("c1", "bob", "m-2", "hello!"));
console.log(send("c2", "ada", "m-3", "other chat"));
console.log(send("c1", "ada", "m-1", "hi"));      // retry after a lost ack
console.log("stored:", store.length);`,
      expectedOutput: `{ ack: 'm-1', seq: 1, duplicate: false }
{ ack: 'm-2', seq: 2, duplicate: false }
{ ack: 'm-3', seq: 1, duplicate: false }
{ ack: 'm-1', seq: 1, duplicate: true }
stored: 3`,
      explanation: "Each conversation has its own counter, so ordering is defined per conversation and there is no global bottleneck (`c2` starts again at 1). The retry of `m-1` is recognised by its client-generated ID and gets the original sequence number, so the message is stored and displayed once even though it was sent twice.",
    },
    {
      id: "reorder-buffer",
      title: "Client reorder buffer: display messages strictly in seq order",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function createReorderBuffer(lastDisplayed) {
  const pending = new Map();
  return {
    receive(msg) {
      if (msg.seq <= lastDisplayed || pending.has(msg.seq)) return []; // duplicate
      pending.set(msg.seq, msg);
      const ready = [];
      while (pending.has(lastDisplayed + 1)) {
        lastDisplayed++;
        ready.push(pending.get(lastDisplayed).text);
        pending.delete(lastDisplayed);
      }
      return ready;
    },
    get gaps() { return [...pending.keys()]; },
  };
}

const buffer = createReorderBuffer(0);
const arrivals = [
  { seq: 1, text: "a" }, { seq: 3, text: "c" }, { seq: 4, text: "d" },
  { seq: 2, text: "b" }, { seq: 2, text: "b" }, { seq: 5, text: "e" },
];
for (const msg of arrivals) {
  console.log("got " + msg.seq + " -> display", buffer.receive(msg), "waiting", buffer.gaps);
}`,
      expectedOutput: `got 1 -> display [ 'a' ] waiting []
got 3 -> display [] waiting [ 3 ]
got 4 -> display [] waiting [ 3, 4 ]
got 2 -> display [ 'b', 'c', 'd' ] waiting []
got 2 -> display [] waiting []
got 5 -> display [ 'e' ] waiting []`,
      explanation: "Messages 3 and 4 arrive before 2 (different network paths, or a retry). The client holds them until the gap is filled, then releases 2, 3, 4 together. The duplicate 2 is ignored. In a real client, a gap that persists for more than a second or two triggers a `GET messages?afterSeq=1` fetch to repair it.",
    },
    {
      id: "group-routing",
      title: "Routing a group message to gateways and push",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Session registry: userId -> gateway (Redis in production)
const sessions = new Map([
  ["ada", "gw-1"], ["bob", "gw-2"], ["cy", "gw-1"], ["dee", "gw-3"],
]);

function route(members, senderId) {
  const byGateway = {};
  const push = [];
  for (const userId of members) {
    if (userId === senderId) continue;
    const gateway = sessions.get(userId);
    if (gateway === undefined) {
      push.push(userId);                           // offline: APNs/FCM notification
    } else {
      (byGateway[gateway] ??= []).push(userId);   // one internal message per gateway
    }
  }
  return { byGateway, push };
}

const group = ["ada", "bob", "cy", "dee", "eve", "fay"];
const plan = route(group, "ada");
console.log(plan);
console.log("internal messages:", Object.keys(plan.byGateway).length, "instead of", group.length - 1);`,
      expectedOutput: `{ byGateway: { 'gw-2': [ 'bob' ], 'gw-1': [ 'cy' ], 'gw-3': [ 'dee' ] }, push: [ 'eve', 'fay' ] }
internal messages: 3 instead of 5`,
      explanation: "The fan-out service groups online recipients by the gateway holding their socket and publishes one message per gateway; offline members get a push notification and will sync history on reconnect. With large groups spread over 150 gateways, batching turns thousands of internal sends into at most 150.",
    },
    {
      id: "time-buckets",
      title: "Real-world: time-bucketed partitions for message history",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Partition key: (conversation_id, bucket). Clustering key: seq.
// A bucket covers 10 days, so a busy conversation never creates a giant partition.
const BUCKET_MS = 10 * 24 * 60 * 60 * 1000;
const bucketOf = (timestampMs) => Math.floor(timestampMs / BUCKET_MS);

function partitionKey(conversationId, timestampMs) {
  return conversationId + ":" + bucketOf(timestampMs);
}

const day = 24 * 60 * 60 * 1000;
const createdAt = 1767225600000;            // 2026-01-01T00:00:00Z
for (const offsetDays of [0, 3, 12, 25]) {
  console.log("day +" + offsetDays + " -> " + partitionKey("c42", createdAt + offsetDays * day));
}

// Loading recent history walks buckets backwards until it has enough messages
function bucketsToScan(nowMs, count) {
  const current = bucketOf(nowMs);
  return Array.from({ length: count }, (_, i) => current - i);
}
console.log(bucketsToScan(createdAt + 25 * day, 3));`,
      expectedOutput: `day +0 -> c42:2045
day +3 -> c42:2045
day +12 -> c42:2046
day +25 -> c42:2047
[ 2047, 2046, 2045 ]`,
      explanation: "Wide-column stores (Cassandra, ScyllaDB) work best when a partition stays below roughly 100 MB. Partitioning only by conversation lets a busy group grow one partition without bound; adding a time bucket caps partition size, while queries for recent history still touch only one or two partitions. Discord described this exact scheme (channel ID + time bucket) for its message store.",
    },
  ],

  internals: `### Life of a message

1. Ada's app sends \`{type: "send", clientMsgId, conversationId, body}\` over her WebSocket to gateway gw-1.
2. gw-1 forwards it to the chat service (gRPC or a queue partitioned by \`conversationId\`, which also serialises writes per conversation).
3. The chat service checks membership, dedups \`clientMsgId\`, assigns \`seq\`, and writes to the message store with a quorum write (e.g. Cassandra \`LOCAL_QUORUM\`).
4. It acks Ada (\`seq\`, \`serverTs\`): her client shows one tick.
5. The fan-out step reads group membership (cached), looks up sessions, publishes one event per gateway and enqueues pushes for offline members.
6. Bob's gateway writes the frame to his socket; his client acks receipt with a delivered cursor, which flows back to Ada as two ticks.

### Why route by conversation

If all writes for a conversation go to the same partition of a log (Kafka partition keyed by conversation ID) or the same owner process, sequence assignment needs no distributed lock: one consumer assigns seqs in order. This is the same idea as per-key ordering in Kafka. The price: a very hot conversation is limited by one partition's throughput.

### Connection math

A Linux host can hold over a million TCP connections if file-descriptor limits and kernel buffers are tuned (\`ulimit -n\`, \`net.ipv4.tcp_rmem\`). The practical limit is memory per connection (TLS state + application buffers, often 10–50 KB) and the CPU cost of heartbeats and TLS. WhatsApp famously served ~2 million connections per server on Erlang/FreeBSD.

### End-to-end encryption

With E2EE (the Signal protocol used by WhatsApp and Signal), clients exchange keys via a key directory, and messages are encrypted per device. The server only routes and stores ciphertext, so server-side features such as search, link previews and content moderation must move to clients. The architecture above stays the same; only payloads become opaque.`,

  mistakes: [
    {
      title: "Ordering messages by client timestamps",
      explanation: "Device clocks drift and can be set arbitrarily, so ordering by client time produces different orders on different devices. Use a server-assigned, per-conversation sequence number (client time can be shown as metadata).",
      wrong: { language: "javascript", code: `messages.sort((a, b) => a.clientSentAt - b.clientSentAt);` },
      right: { language: "javascript", code: `messages.sort((a, b) => a.seq - b.seq); // server-assigned per conversation` },
    },
    {
      title: "Acknowledging before persisting",
      explanation: "If the server acks and then crashes before writing to durable storage, the sender believes the message was sent but it is lost. Persist (with the replication level your durability NFR requires) first, then ack.",
    },
    {
      title: "Polling for new messages",
      explanation: "Clients polling every second create millions of mostly empty requests per second and still add up to a second of latency. Use WebSockets (or HTTP/2 server-sent events) for push, and HTTP only for history sync.",
    },
    {
      title: "Storing one copy per recipient",
      explanation: "Writing a copy of each group message into every member's mailbox multiplies storage and write load by group size. Store once per conversation and keep a small per-user cursor.",
    },
  ],

  bestPractices: [
    "Hold real-time connections on dedicated gateway servers, keeping business logic in stateless services behind them.",
    "Track sessions in a TTL-based registry refreshed by heartbeats so dead gateways clean themselves up.",
    "Assign per-conversation sequence numbers on the server and dedup sends with client-generated message IDs.",
    "Persist before acknowledging; deliver at least once and make clients idempotent by seq.",
    "Sync offline devices by cursor (`afterSeq`) instead of maintaining per-device message queues.",
    "Batch fan-out per gateway and switch to view-based delivery for very large channels.",
    "Partition message history by conversation plus a time bucket.",
  ],

  interview: [
    {
      question: "How does the server know where to deliver a message to an online user?",
      answer: "Each gateway registers `userId → gatewayId` (per device) in a session registry like Redis when the WebSocket connects, refreshed by heartbeats with a TTL. The fan-out service looks up the recipient's gateways and publishes the event to each gateway's channel (Redis pub/sub, NATS, or direct gRPC); the gateway writes it to the local socket. If no session exists, the user is offline and gets a push notification.",
      level: "intermediate",
    },
    {
      question: "How do you guarantee message ordering and avoid duplicates?",
      answer: "Order per conversation, not globally: the server assigns monotonically increasing sequence numbers per conversation, e.g. by routing each conversation to a single partition owner or using an atomic counter. Clients display by seq and buffer out-of-order arrivals. Duplicates come from retries, so the client attaches a unique clientMsgId; the server dedups on it and returns the original seq. Delivery is at-least-once; display is effectively exactly-once.",
      level: "advanced",
    },
    {
      question: "Estimate the number of gateway servers for 50M DAU.",
      answer: "Assume 20% of DAU are connected at peak: 10M concurrent WebSockets. A tuned gateway holds roughly 100k connections comfortably (memory per connection, heartbeat CPU), so about 100 servers; add headroom for zone failure and deploy draining, around 150 across three zones.",
      level: "intermediate",
    },
    {
      question: "How do read receipts work in a 200-person group without overwhelming the system?",
      answer: "Clients send cursors (`read up to seq N`) rather than per-message receipts, and only when the user actually views the conversation, debounced. The server stores one cursor per member per conversation and aggregates counts ('read by 37') on demand. Updates to the sender are throttled or fetched lazily; very large channels often disable read receipts entirely.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "chat-reorder",
      title: "Reorder buffer with gap detection",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `createReorderBuffer(lastSeq)` returning `{ receive(msg), missing() }`.\n\n- `receive({ seq, text })` returns an array of the `text`s that can now be displayed **in seq order** (consecutive from `lastSeq + 1`). Ignore duplicates (seq already displayed or already buffered) by returning `[]`.\n- `missing()` returns the sorted list of seqs that are **missing** between the last displayed seq and the highest buffered seq (the gaps the client should fetch). Return `[]` when nothing is buffered.",
      requirements: ["Display strictly in sequence order", "Ignore duplicate deliveries", "Report gaps in ascending order"],
      input: "b = createReorderBuffer(0); b.receive({ seq: 3, text: 'c' }); b.missing()",
      expectedOutput: "[ 1, 2 ]",
      starter: `function createReorderBuffer(lastSeq) {
  return {
    receive(msg) {
      return [msg.text];
    },
    missing() {
      return [];
    },
  };
}
`,
      hints: [
        "Keep a `Map` of buffered messages keyed by seq.",
        "After buffering, loop while the map has `lastSeq + 1`: advance `lastSeq` and collect the text.",
        "For `missing`, take the max buffered seq and list every seq between `lastSeq + 1` and it that is not in the map.",
      ],
      tests: [
        { description: "in-order messages display immediately", call: "(() => { const b = createReorderBuffer(0); return [b.receive({ seq: 1, text: 'a' }), b.receive({ seq: 2, text: 'b' })]; })()", expected: [["a"], ["b"]] },
        { description: "out-of-order messages wait for the gap", call: "(() => { const b = createReorderBuffer(0); return [b.receive({ seq: 2, text: 'b' }), b.receive({ seq: 3, text: 'c' }), b.receive({ seq: 1, text: 'a' })]; })()", expected: [[], [], ["a", "b", "c"]] },
        { description: "missing lists the gaps", call: "(() => { const b = createReorderBuffer(10); b.receive({ seq: 13, text: 'x' }); b.receive({ seq: 15, text: 'y' }); return b.missing(); })()", expected: [11, 12, 14] },
        { description: "duplicates are ignored", call: "(() => { const b = createReorderBuffer(0); b.receive({ seq: 1, text: 'a' }); return [b.receive({ seq: 1, text: 'a' }), b.receive({ seq: 3, text: 'c' }), b.receive({ seq: 3, text: 'c' })]; })()", expected: [[], [], []] },
        { description: "no gaps when nothing is buffered", call: "(() => { const b = createReorderBuffer(5); b.receive({ seq: 6, text: 'f' }); return b.missing(); })()", expected: [], hidden: true },
      ],
      solution: `function createReorderBuffer(lastSeq) {
  const pending = new Map();
  return {
    receive(msg) {
      if (msg.seq <= lastSeq || pending.has(msg.seq)) return [];
      pending.set(msg.seq, msg.text);
      const ready = [];
      while (pending.has(lastSeq + 1)) {
        lastSeq++;
        ready.push(pending.get(lastSeq));
        pending.delete(lastSeq);
      }
      return ready;
    },
    missing() {
      if (pending.size === 0) return [];
      const max = Math.max(...pending.keys());
      const gaps = [];
      for (let s = lastSeq + 1; s < max; s++) {
        if (!pending.has(s)) gaps.push(s);
      }
      return gaps;
    },
  };
}`,
      explanation: "Because the server assigns dense, per-conversation sequence numbers, the client can detect both duplicates (seq already seen) and losses (gaps). Buffering preserves order without blocking on network timing, and the `missing()` list becomes a targeted history request such as `GET /messages?afterSeq=10` instead of a full resync.",
    },
    {
      kind: "code",
      id: "chat-routing",
      title: "Plan a group message fan-out",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `planFanout(members, senderId, sessions)` where `sessions` is an object mapping userId → **array** of gateway IDs (one per connected device; missing or empty means offline). Return `{ gateways, push }`:\n\n- `gateways`: an object mapping each gateway ID to the **sorted** list of distinct recipient userIds connected there.\n- `push`: the sorted list of recipients with no connected device.\n\nExclude the sender from recipients. Each gateway should appear once, even when several recipients or devices are on it.",
      requirements: ["Exclude the sender", "Group recipients by gateway, no duplicates", "Offline members go to push", "Sort user lists alphabetically"],
      input: `planFanout(["ada", "bob", "cy"], "ada", { bob: ["gw-1"], cy: [] })`,
      expectedOutput: "{ gateways: { 'gw-1': [ 'bob' ] }, push: [ 'cy' ] }",
      starter: `function planFanout(members, senderId, sessions) {
  return { gateways: {}, push: [] };
}
`,
      hints: [
        "Loop over members, skipping the sender; read `sessions[userId] ?? []`.",
        "Use a `Set` per gateway to avoid listing a user twice when they have two devices on the same gateway.",
        "Convert sets to sorted arrays at the end.",
      ],
      tests: [
        { description: "one online, one offline", call: `planFanout(["ada", "bob", "cy"], "ada", { bob: ["gw-1"], cy: [] })`, expected: { gateways: { "gw-1": ["bob"] }, push: ["cy"] } },
        { description: "multiple devices and shared gateways", call: `planFanout(["ada", "bob", "cy", "dee"], "dee", { ada: ["gw-2", "gw-1"], bob: ["gw-1"], cy: ["gw-2"], dee: ["gw-1"] })`, expected: { gateways: { "gw-1": ["ada", "bob"], "gw-2": ["ada", "cy"] }, push: [] } },
        { description: "everyone offline", call: `planFanout(["ada", "zed", "bob"], "ada", {})`, expected: { gateways: {}, push: ["bob", "zed"] } },
        { description: "two devices on the same gateway count once", call: `planFanout(["ada", "bob"], "ada", { bob: ["gw-3", "gw-3"] })`, expected: { gateways: { "gw-3": ["bob"] }, push: [] }, hidden: true },
      ],
      solution: `function planFanout(members, senderId, sessions) {
  const byGateway = new Map();
  const push = [];
  for (const userId of members) {
    if (userId === senderId) continue;
    const gateways = sessions[userId] ?? [];
    if (gateways.length === 0) {
      push.push(userId);
      continue;
    }
    for (const gw of gateways) {
      if (!byGateway.has(gw)) byGateway.set(gw, new Set());
      byGateway.get(gw).add(userId);
    }
  }
  const result = {};
  for (const [gw, users] of byGateway) result[gw] = [...users].sort();
  return { gateways: result, push: push.sort() };
}`,
      explanation: "Grouping by gateway is what keeps group fan-out cheap: the cost is proportional to the number of gateways involved, not the number of devices. Multi-device users appear under every gateway holding one of their devices, so all their devices update in real time. In production the same plan would also check per-user mute settings before adding someone to the push list.",
    },
    {
      kind: "self-check",
      id: "design-chat-rubric",
      title: "Design a team chat (Slack-like) system",
      difficulty: "expert",
      language: "text",
      prompt: "Design a Slack-like team chat for 20M DAU across 500k workspaces, with channels of up to 50k members, threads, unread counts and mobile push. Produce requirements, estimates, API, data model, architecture, deep dives on large-channel fan-out and unread counts, and failure modes.",
      requirements: ["Quantified estimates including concurrent connections", "A clear strategy for 50k-member channels", "Failure modes with mitigations"],
      hints: [
        "20M DAU × 60 messages/day ≈ 14k msgs/s average.",
        "For large channels, consider who is actually looking at the channel right now.",
        "Unread counts can be derived from per-user cursors and the channel's latest seq.",
      ],
      checklist: [
        "Requirements separate functional (channels, DMs, threads, unread, push) from NFRs (latency, durability, ordering, availability)",
        "Estimates: messages/s, concurrent connections (e.g. 4–6M), gateway count, storage per year",
        "WebSocket gateways + session registry + chat service + message store + push service are all present",
        "Per-channel sequence numbers and clientMsgId dedup are used",
        "Large channels: deliver in real time only to active viewers; others get badge updates or fetch on open",
        "Unread counts computed as `latestSeq − lastReadSeq` per channel, not by counting rows",
        "Storage partitioned by (channel, time bucket) with a justification",
        "At least three failure modes: gateway loss/reconnect storm, registry outage, hot channel, store partition overload",
      ],
      solution: `Requirements: channels/DMs/threads, history, unread counts, mentions, push. NFR: p99 delivery < 300 ms to active viewers, no lost acked messages, per-channel order, 99.99% send availability.
Estimates: 20M DAU x 60 = 1.2B msgs/day ≈ 14k/s (peak ≈ 40k/s). ~25% concurrently connected = 5M sockets -> ~50 gateways at 100k each, provision 80. Storage 1.2B x 300 B ≈ 360 GB/day ≈ 130 TB/yr.
API: WS send/ack/message/receipt frames; GET /channels/{id}/messages?afterSeq; POST /channels/{id}/read {seq}.
Data: messages(channel_id, bucket, seq, thread_root_seq, author, body) in Cassandra/Scylla; members(channel_id, user_id) and cursors(user_id, channel_id, last_read_seq) in a KV store; channel_meta(channel_id, latest_seq).
Architecture: LB -> gateways (session registry in Redis, TTL heartbeats) -> chat service (Kafka partitioned by channel_id; one consumer assigns seq) -> store -> fan-out -> gateway pub/sub; push service (APNs/FCM) for mentions/DMs.
Large channels: track 'viewing' subscriptions per gateway; publish full events only to gateways with viewers; everyone else gets a throttled 'channel has new activity' badge event; fetch on open.
Unread: unread = channel.latest_seq - cursor.last_read_seq (minus own messages approximations); mentions counted separately.
Failures: gateway crash -> jittered reconnect, TTL cleanup; registry outage -> broadcast to all gateways temporarily; hot channel -> rate-limit posting, batch fan-out; partition hot spot -> time buckets; Kafka partition lag -> autoscale consumers, alert on lag.`,
      explanation: "Large-channel fan-out and unread counts are where Slack-like systems differ from WhatsApp-like ones. Real-time delivery to everyone does not scale for 50k-member channels, so delivery is driven by who is viewing. Cursor arithmetic turns unread counts into O(1) lookups.",
    },
  ],

  quiz: [
    {
      id: "q-ws",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Why do chat apps use WebSockets rather than regular HTTP requests to receive messages?",
      options: ["WebSockets are encrypted and HTTP is not", "The server can push messages over an open connection immediately, without polling", "WebSockets do not need TCP", "HTTP cannot carry JSON"],
      answer: 1,
      explanation: "A WebSocket is a persistent full-duplex connection, so the server can send a message the instant it arrives. Polling wastes requests and adds latency.",
    },
    {
      id: "q-order",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Two users in the same group send messages at the same moment. How should the system decide the display order so every member sees the same sequence?",
      options: ["Each client's local timestamp", "Alphabetical order of usernames", "A server-assigned per-conversation sequence number", "Whichever message each recipient receives first"],
      answer: 2,
      explanation: "A single authority per conversation assigns increasing sequence numbers, so all clients sort identically. Client clocks are skewed, and arrival order differs per recipient.",
    },
    {
      id: "q-dup",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Users sometimes see their own message twice after a flaky network. The client retries a send when no ack arrives within 3 s. What is the fix?",
      options: ["Increase the timeout to 30 s", "Disable retries", "Send a client-generated message ID and dedup on the server", "Use UDP"],
      answer: 2,
      explanation: "The first send was stored but its ack was lost. With a client message ID, the server recognises the retry and returns the original seq instead of storing a duplicate.",
    },
    {
      id: "q-offline",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "To support offline users, the server must keep a separate queue holding a full copy of every message for each offline device.",
      answer: false,
      explanation: "Messages are already stored per conversation. Offline devices sync with `afterSeq` cursors when they reconnect; only a push notification needs to be queued.",
    },
    {
      id: "q-gateways",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "8 million users are connected at peak and each gateway can hold 100,000 connections. What is the minimum number of gateways (ignoring headroom)?",
      accepted: ["80"],
      explanation: "8,000,000 ÷ 100,000 = 80. Real deployments add headroom for zone loss and draining during deploys.",
    },
  ],

  recap: [
    "Estimates: ~23k msgs/s for 50M DAU × 40 msgs; ~10M concurrent sockets → ~100–150 gateways; ~146 TB/year of text.",
    "Gateways hold WebSockets; a TTL session registry maps users to gateways and drives presence.",
    "Server-assigned per-conversation seq numbers give consistent ordering; clientMsgId dedups retries.",
    "Persist before ack; deliver at least once; clients reorder and dedup by seq.",
    "Offline devices sync by cursor; push notifications wake them.",
    "Fan-out is batched per gateway; huge channels deliver to active viewers only.",
    "History is stored once per conversation, partitioned by (conversation, time bucket).",
  ],

  flashcards: [
    { id: "fc-registry", kind: "concept", front: "What is the session registry in a chat system?", back: "A TTL map `userId → gateway(s)` (e.g. Redis) refreshed by heartbeats; used to route messages and derive presence." },
    { id: "fc-seq", kind: "interview", front: "How is message ordering guaranteed?", back: "Per conversation: a single authority assigns increasing `seq`; clients display by seq and buffer gaps." },
    { id: "fc-clientid", kind: "definition", front: "Purpose of clientMsgId?", back: "Idempotency: a retried send carries the same ID, so the server returns the original seq instead of storing a duplicate." },
    { id: "fc-receipts", kind: "concept", front: "How are delivery/read receipts stored efficiently?", back: "As per-user cursors (`delivered up to seq N`, `read up to seq M`) per conversation." },
    { id: "fc-polling", kind: "mistake", front: "Why not poll for new messages?", back: "Millions of empty requests per second and up to one polling interval of added latency. Use a push connection." },
  ],

  references: [
    { label: "MDN: The WebSocket API", url: "https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API" },
    { label: "RFC 6455: The WebSocket Protocol", url: "https://www.rfc-editor.org/rfc/rfc6455" },
    { label: "Discord: How Discord stores trillions of messages", url: "https://discord.com/blog/how-discord-stores-trillions-of-messages" },
    { label: "Signal Protocol documentation", url: "https://signal.org/docs/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Case study 3: Notification system                                          */
/* -------------------------------------------------------------------------- */

const notificationSystem: Lesson = {
  slug: "design-notification-system",
  title: "Case Study: Design a Notification System",
  level: "advanced",
  minutes: 50,
  summary: "Design a multi-channel notification platform (push, SMS, email, in-app): preferences, templates, priority queues, provider integration, retries with DLQs, deduplication, per-user rate limits and quiet hours.",
  objectives: [
    "Gather requirements and estimate load, including campaign bursts",
    "Design an API and pipeline that decouple producers from delivery providers with queues",
    "Apply idempotency keys, deduplication, retries with backoff and dead-letter queues",
    "Respect user preferences, per-user rate limits and quiet hours across time zones",
    "Identify failure modes for third-party providers (APNs, FCM, SMS, email) and mitigate them",
  ],
  keyConcepts: ["Multi-channel delivery", "APNs and FCM", "Preference service", "Template service", "Priority queues", "Idempotency key", "Deduplication", "Retries and DLQ", "Per-user rate limiting", "Quiet hours", "Delivery tracking"],

  what: `A **notification system** is a shared platform that other services call to tell users something: "your order shipped", "your one-time password is 482913", "Ada mentioned you", "50% off this weekend". It delivers through several **channels**:

- **Mobile push** via Apple Push Notification service (**APNs**) and Firebase Cloud Messaging (**FCM**).
- **SMS** via providers such as Twilio or Amazon SNS/End User Messaging.
- **Email** via providers such as Amazon SES, SendGrid or Mailgun.
- **In-app** notifications (a bell icon feed) stored in your own database and pushed over WebSockets.

The platform owns everything between "service X wants to notify user Y" and "the provider accepted the message": preferences, templates, routing, rate limiting, retries and tracking.`,

  why: `Without a central platform, every team integrates providers directly, and the problems multiply:

- Users get **duplicates** (two services both send "order shipped"), messages at 3 a.m., or marketing after unsubscribing (a legal problem under CAN-SPAM, GDPR and TCPA rules).
- A provider outage or rate limit breaks each team in a different way.
- Nobody can answer "did this user receive the password-reset email?"

A notification system centralises compliance (opt-outs), user experience (frequency caps, quiet hours), reliability (queues, retries, failover between providers) and observability (delivery status). It is also a classic **asynchronous, queue-based** design, which makes it a common interview problem.`,

  how: `### 1. Requirements

**Functional:** send notifications to users over push, SMS, email and in-app; templates with localisation; user preferences per category and channel (opt-out); scheduled sends and bulk campaigns; delivery status tracking.

**Non-functional:** transactional notifications (OTP, security alerts) delivered within seconds (p99 < 5 s to provider); at-least-once delivery with **no user-visible duplicates**; marketing must never violate opt-outs or quiet hours; the platform scales to campaign bursts; one provider's outage must not block other channels.

**Out of scope:** the content of campaigns, A/B testing, the rendering engine of email clients.

### 2. Estimates

| Quantity | Calculation | Result |
|---|---|---|
| Daily volume | 10M push + 5M email + 1M SMS + 20M in-app | ≈ 36M/day ≈ 420/s average |
| Campaign burst | 20M marketing pushes sent within 10 minutes | ≈ 33,000/s |
| Peak design target | transactional + campaign | ≈ 40,000/s into queues |
| Log storage | 36M × 1 KB status record per day | ≈ 36 GB/day, ≈ 3.3 TB for 90 days |
| SMS cost | 1M/day at roughly one US cent each | ≈ $10k/day: a reason for strict dedup and rate limits |

### 3. API

\`\`\`text
POST /api/v1/notifications
  Idempotency-Key: order-1042-shipped
  { userId, category: "order_update", templateId: "order_shipped",
    data: { orderId: 1042, eta: "2026-12-10" }, channels?: ["push","email"],
    priority: "high" | "normal" | "low", sendAt? }
  -> 202 { notificationId }
GET  /api/v1/notifications/{id}             -> per-channel status
PUT  /api/v1/users/{id}/preferences          { category, channel, enabled, quietHours, timezone }
\`\`\`

The API returns **202 Accepted**: sending is asynchronous.

### 4. Data model

- \`notifications(id, user_id, category, template_id, data, priority, idempotency_key UNIQUE, created_at)\`
- \`deliveries(notification_id, channel, status [queued|sent|delivered|failed|suppressed], provider, provider_msg_id, attempts, updated_at)\`
- \`preferences(user_id, category, channel, enabled)\`, \`users(user_id, timezone, quiet_start, quiet_end)\`
- \`devices(user_id, device_token, platform, last_seen)\` for APNs/FCM tokens
- \`templates(template_id, locale, channel, subject, body)\`

### 5. High-level architecture

| Stage | Component |
|---|---|
| Ingest | **Notification API** validates, dedups by idempotency key, stores, publishes to a queue |
| Plan | **Router workers** load preferences, apply opt-outs, quiet hours and per-user rate limits, render templates, choose channels |
| Queue | One queue (topic) **per channel and priority**: push-high, push-low, sms, email… |
| Deliver | **Channel workers** call providers with timeouts, retries with backoff, and provider failover |
| Feedback | Provider callbacks/webhooks (delivered, bounced, invalid token) update \`deliveries\` and clean up tokens |
| Failure | Exhausted retries go to a **dead-letter queue** for inspection and replay |`,

  subtopics: [
    {
      title: "Deep dive: queues per channel and priority",
      body: `Separate queues act as **bulkheads**: when the SMS provider throttles, SMS messages back up in their own queue while push and email keep flowing. Separate priorities prevent a 20M-message marketing campaign from delaying a one-time password:

- **High** (OTP, security, payments): small queue, dedicated workers, aggressive SLO.
- **Normal** (social, order updates).
- **Low / bulk** (marketing, digests): throttled to protect providers and spread over time.

Kafka (topics/partitions keyed by user ID, preserving per-user order) or SQS (one queue per channel/priority, with visibility timeouts and redrive to a DLQ) are common choices. Consumers scale independently per queue based on lag.`,
    },
    {
      title: "Deep dive: idempotency and deduplication",
      body: `Duplicates come from three places:

1. **Producers retrying** the API call (timeout after the request was accepted). Fix: the \`Idempotency-Key\` header stored under a unique constraint; a repeat returns the original \`notificationId\`.
2. **At-least-once queues** redelivering a message after a worker crashed mid-send. Fix: before calling the provider, the worker checks/sets a delivery record \`(notificationId, channel)\` with a conditional write; providers that accept an idempotency key (many email/SMS APIs) get one too.
3. **Different services sending the same logical event** ("order shipped" from both the warehouse and the order service). Fix: a content-based **dedup key** (e.g. \`userId + category + entityId\`) remembered for a window (e.g. 24 h) in Redis with \`SET key NX EX 86400\`.

Exactly-once delivery to a phone is impossible to guarantee end to end (the provider itself is at-least-once), but these layers make user-visible duplicates rare.`,
    },
    {
      title: "Deep dive: preferences, rate limits and quiet hours",
      body: `The router applies rules in a fixed order, recording why anything was suppressed:

1. **Opt-out / preference**: category + channel enabled? Transactional security messages may bypass marketing opt-outs but never legal opt-outs (e.g. SMS STOP).
2. **Per-user rate limit / frequency cap**: e.g. at most 3 marketing pushes per user per day and 10 notifications per hour overall, implemented as a sliding-window counter per user in Redis.
3. **Quiet hours**: convert the current UTC time to the user's time zone; if inside their quiet window (e.g. 22:00–07:00 local), **delay** non-urgent notifications until the window ends (do not drop them), via a scheduled/delayed queue.
4. **Channel selection**: prefer push if the user has an active device token, fall back to email; SMS only for high-priority categories (cost).`,
    },
    {
      title: "Deep dive: provider integration, retries and DLQ",
      body: `- **APNs** uses HTTP/2 with token-based (JWT) auth; **FCM** uses the HTTP v1 API with OAuth 2.0. Both are at-least-once and can return "unregistered/invalid token" (delete the token) or throttling responses (back off).
- Retry **transient** failures (timeouts, 429, 5xx) with exponential backoff and jitter, up to a limit (e.g. 5 attempts over ~30 minutes); never retry permanent failures (invalid token, hard email bounce, invalid phone number).
- After the final attempt the message goes to a **dead-letter queue** with the error; dashboards alert on DLQ growth, and operators can replay after a fix.
- **Provider failover**: keep two SMS/email providers; a circuit breaker per provider switches traffic when error rates rise.
- **Feedback loops**: email bounces and complaints and SMS delivery receipts come back via webhooks; repeated hard bounces suppress the address to protect sender reputation.`,
    },
    {
      title: "Bottlenecks, trade-offs and failure modes",
      body: `| Failure | Effect | Mitigation |
|---|---|---|
| APNs/FCM throttling during a campaign | Push queue lag grows | Rate-limit low-priority sending; separate high-priority workers; backoff on 429 |
| SMS provider outage | SMS undelivered | Circuit breaker + failover to second provider; OTP falls back to email/voice |
| Worker crash after provider accepted | Redelivery → duplicate | Delivery record checked before send; provider idempotency key |
| Preference service down | Cannot check opt-outs | Fail **closed** for marketing (do not send), cached preferences for transactional |
| Template rendering bug | Broken messages to millions | Template versioning, preview/test sends, staged campaign rollout |
| Redis (rate limits/dedup) down | Possible duplicates/over-sending | Degrade: pause low-priority sending, allow high-priority with DB-level dedup |

Trade-off highlights: at-least-once plus dedup instead of exactly-once; delaying (not dropping) during quiet hours; failing closed for marketing but open for security alerts.`,
    },
  ],

  syntax: {
    body: "The core of a channel worker: idempotent claim, provider call with timeout, classify the error, retry or dead-letter.",
    code: {
      language: "typescript",
      code: `async function handlePush(job: PushJob) {
  // 1. Idempotent claim: only one worker may send this (notification, channel)
  const claimed = await db.deliveries.claim(job.notificationId, "push"); // conditional update queued -> sending
  if (!claimed) return; // already sent or in progress

  try {
    const res = await fcm.send(job.message, { signal: AbortSignal.timeout(3000) });
    await db.deliveries.markSent(job.notificationId, "push", res.messageId);
  } catch (err) {
    if (isPermanent(err)) {                       // e.g. UNREGISTERED token
      await db.devices.removeToken(job.deviceToken);
      return db.deliveries.markFailed(job.notificationId, "push", err.code);
    }
    if (job.attempt + 1 >= 5) return deadLetter.publish({ ...job, error: String(err) });
    const delay = Math.random() * Math.min(60_000, 1000 * 2 ** job.attempt); // full jitter
    await db.deliveries.release(job.notificationId, "push");
    await pushQueue.publish({ ...job, attempt: job.attempt + 1 }, { delayMs: delay });
  }
}`,
    },
  },

  examples: [
    {
      id: "channel-selection",
      title: "Choosing channels from preferences",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const preferences = {
  ada: { order_update: ["push", "email"], marketing: [] },
  bob: { order_update: ["email"], marketing: ["email"] },
};
const devices = { ada: ["fcm-token-1"], bob: [] };

function channelsFor(userId, category, requested) {
  const allowed = preferences[userId]?.[category] ?? [];
  return requested.filter((channel) => {
    if (!allowed.includes(channel)) return false;          // opted out
    if (channel === "push") return devices[userId].length > 0; // no device token
    return true;
  });
}

console.log("ada order:", channelsFor("ada", "order_update", ["push", "email", "sms"]));
console.log("ada marketing:", channelsFor("ada", "marketing", ["push", "email"]));
console.log("bob order:", channelsFor("bob", "order_update", ["push", "email"]));`,
      expectedOutput: `ada order: [ 'push', 'email' ]
ada marketing: []
bob order: [ 'email' ]`,
      explanation: "The producer asks for channels; the platform decides what is actually allowed. Ada opted out of all marketing, so nothing is sent; SMS was requested but never enabled. Bob has no registered device, so push is skipped even if he had allowed it. Every suppression should be recorded with its reason so support can answer \"why didn't I get it?\"",
    },
    {
      id: "dedup-window",
      title: "Deduplication with a time-windowed key",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Redis equivalent: SET dedup:{key} 1 NX EX 86400
function createDeduper(windowMs) {
  const seenAt = new Map();
  return (key, now) => {
    const last = seenAt.get(key);
    if (last !== undefined && now - last < windowMs) return false; // duplicate
    seenAt.set(key, now);
    return true;
  };
}

const HOUR = 3600000;
const shouldSend = createDeduper(24 * HOUR);
const events = [
  { source: "order-service", key: "ada:order_shipped:1042", at: 0 },
  { source: "warehouse", key: "ada:order_shipped:1042", at: 5 * 60000 },
  { source: "order-service", key: "ada:order_shipped:1043", at: 10 * 60000 },
  { source: "order-service", key: "ada:order_shipped:1042", at: 25 * HOUR },
];

for (const e of events) {
  console.log(e.source + " " + e.key + " -> " + (shouldSend(e.key, e.at) ? "send" : "drop duplicate"));
}`,
      expectedOutput: `order-service ada:order_shipped:1042 -> send
warehouse ada:order_shipped:1042 -> drop duplicate
order-service ada:order_shipped:1043 -> send
order-service ada:order_shipped:1042 -> send`,
      explanation: "The dedup key describes the *logical* event (user + type + entity), so two different services emitting the same event collapse into one notification. The window bounds memory: after 24 hours the key expires, so a genuinely new event with the same key (rare) is allowed again. In Redis, `SET key value NX EX seconds` does the check-and-set atomically.",
    },
    {
      id: "priority-queues",
      title: "Priority queues: OTPs are not stuck behind a campaign",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const queues = { high: [], normal: [], low: [] };
const order = ["high", "normal", "low"];

function enqueue(job) { queues[job.priority].push(job); }

// Each tick, a worker pool with fixed capacity drains higher priorities first.
function tick(capacity) {
  const sent = [];
  for (const priority of order) {
    while (sent.length < capacity && queues[priority].length > 0) {
      sent.push(queues[priority].shift().id);
    }
  }
  return sent;
}

for (let i = 1; i <= 6; i++) enqueue({ id: "promo-" + i, priority: "low" });
enqueue({ id: "otp-1", priority: "high" });
enqueue({ id: "mention-1", priority: "normal" });
enqueue({ id: "otp-2", priority: "high" });

console.log("tick 1:", tick(3));
console.log("tick 2:", tick(3));
console.log("tick 3:", tick(3));`,
      expectedOutput: `tick 1: [ 'otp-1', 'otp-2', 'mention-1' ]
tick 2: [ 'promo-1', 'promo-2', 'promo-3' ]
tick 3: [ 'promo-4', 'promo-5', 'promo-6' ]`,
      explanation: "Even though six promotional messages were queued first, the one-time passwords and the mention go out in the first tick. Strict priority can starve low-priority work forever under sustained load, so production systems usually combine dedicated worker pools per priority with weighted sharing (e.g. 70/20/10) instead of a single strict order.",
    },
    {
      id: "retry-dlq",
      title: "Real-world: retries with backoff and a dead-letter queue",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Provider responses per attempt, scripted for a deterministic simulation
const responses = {
  "n-1": ["ok"],
  "n-2": ["503", "503", "ok"],
  "n-3": ["invalid_token"],
  "n-4": ["timeout", "503", "timeout", "503"],
};
const PERMANENT = new Set(["invalid_token", "hard_bounce"]);
const MAX_ATTEMPTS = 4;
const deadLetters = [];

function deliver(id) {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const result = responses[id][attempt];
    if (result === "ok") return id + ": sent after " + (attempt + 1) + " attempt(s)";
    if (PERMANENT.has(result)) return id + ": failed permanently (" + result + "), no retry";
    const backoffCeiling = Math.min(60000, 1000 * 2 ** attempt); // jitter would randomise below this
    if (attempt + 1 < MAX_ATTEMPTS) continue; // wait up to backoffCeiling ms, then retry
  }
  deadLetters.push(id);
  return id + ": moved to DLQ after " + MAX_ATTEMPTS + " attempts";
}

for (const id of Object.keys(responses)) console.log(deliver(id));
console.log("DLQ:", deadLetters);`,
      expectedOutput: `n-1: sent after 1 attempt(s)
n-2: sent after 3 attempt(s)
n-3: failed permanently (invalid_token), no retry
n-4: moved to DLQ after 4 attempts
DLQ: [ 'n-4' ]`,
      explanation: "Transient errors (503, timeouts) are retried with growing backoff; permanent ones (an unregistered device token) are not, because retrying can never succeed and only wastes provider quota. A message that exhausts its attempts goes to a dead-letter queue instead of being silently dropped or retried forever, so operators can alert on it, fix the cause and replay. SQS implements this with a redrive policy (`maxReceiveCount`).",
    },
  ],

  visualization: {
    id: "sd-message-queue",
    caption: "Producers publish notification jobs; consumers acknowledge only after the provider accepts. Crash a consumer mid-send to see redelivery, and notice why the consumer must be idempotent to avoid a duplicate push.",
  },

  internals: `### How mobile push actually reaches a phone

1. The app registers with APNs (iOS) or FCM (Android) and receives a **device token**, which it sends to your backend (\`devices\` table).
2. Your channel worker sends the payload and token to APNs (HTTP/2, JWT auth per team key) or FCM (HTTP v1 API, OAuth 2.0 service account).
3. The provider holds a persistent connection to the device and delivers when it is online. If offline, APNs stores only the **most recent** notification per app (older ones are discarded) for a limited time; FCM stores messages subject to TTL and collapse keys.
4. Responses tell you about **invalid tokens** (app uninstalled): delete them, or you keep paying latency for dead sends.

Payload limits are small (4 KB for APNs and FCM data), so notifications carry IDs and short text; the app fetches details over the API when opened.

### Email and SMS specifics

- Email deliverability depends on SPF, DKIM and DMARC records and sender reputation; bulk senders must offer one-click unsubscribe (RFC 8058, required by Gmail and Yahoo for bulk senders since 2024).
- SMS is expensive and regulated: register sender IDs/10DLC campaigns in the US, honour STOP keywords, and respect country-specific quiet-hour rules.

### Scheduling and quiet hours at scale

Delayed delivery uses a **delay queue** (SQS supports up to 15 minutes per message) or a scheduler table indexed by \`send_at\` and polled in small time slices (with \`SELECT … FOR UPDATE SKIP LOCKED\` so multiple schedulers do not grab the same rows). Campaigns to millions are split into batches and released at a controlled rate, often by user time zone so "9 a.m. local" works worldwide.

> [!TIP]
> Track every notification's journey (accepted → suppressed/queued → sent → delivered/opened, with reasons). It turns the most common support ticket, "I never got the code", into a 10-second lookup.`,

  mistakes: [
    {
      title: "Calling providers synchronously from business services",
      explanation: "If the order service calls the SMS API inline, a slow provider slows checkout and a provider outage loses notifications. Publish to the notification platform (202 Accepted) and let queues absorb provider latency and outages.",
      wrong: { language: "javascript", code: `await placeOrder(order);\nawait twilio.messages.create({ to: user.phone, body: "Order placed" }); // checkout blocked on SMS` },
      right: { language: "javascript", code: `await placeOrder(order);\nawait notifications.send({ userId, templateId: "order_placed", data: { orderId },\n  idempotencyKey: "order-placed-" + order.id }); // returns 202, delivered async` },
    },
    {
      title: "Retrying permanent failures",
      explanation: "Retrying an invalid device token or a hard-bounced email address wastes quota, hurts sender reputation, and fills queues. Classify errors: retry transient ones with backoff; record and stop on permanent ones.",
    },
    {
      title: "Dropping notifications during quiet hours",
      explanation: "Quiet hours should defer non-urgent notifications to the end of the window, not discard them, and must be evaluated in the user's time zone, not the server's.",
      wrong: { language: "javascript", code: `if (new Date().getHours() >= 22) return; // server time zone, and the message is lost` },
      right: { language: "javascript", code: `if (inQuietHours(nowUtc, user.timezone, user.quiet)) {\n  return scheduleAt(quietEndUtc(nowUtc, user), job); // deliver when the window ends\n}` },
    },
    {
      title: "One shared queue for everything",
      explanation: "A single queue lets a 20M-message campaign delay OTPs by minutes, and a throttled SMS provider block push. Separate queues by channel and priority with independent workers.",
    },
  ],

  bestPractices: [
    "Expose an asynchronous API (202 Accepted) with a required idempotency key.",
    "Separate queues per channel and priority so failures and bursts stay contained.",
    "Apply preferences, opt-outs, frequency caps and quiet hours centrally, in the user's time zone, and log the reason for every suppression.",
    "Retry transient provider errors with exponential backoff and jitter; never retry permanent errors; dead-letter after a limit.",
    "Make channel workers idempotent with a delivery record and provider idempotency keys.",
    "Run at least two providers for SMS and email behind circuit breakers.",
    "Process provider feedback (invalid tokens, bounces, complaints) to keep lists clean.",
  ],

  interview: [
    {
      question: "How do you prevent a marketing campaign from delaying password-reset codes?",
      answer: "Separate queues (or topics) per priority and channel, each with its own consumers and capacity. OTPs go to a high-priority queue with dedicated workers and a tight latency SLO; campaigns go to a low-priority queue released at a controlled rate. Provider rate limits are budgeted so bulk traffic cannot consume the capacity reserved for transactional messages.",
      level: "intermediate",
    },
    {
      question: "How do you avoid sending duplicate notifications?",
      answer: "At three levels: an Idempotency-Key on the API (unique constraint) so producer retries return the same notification; a delivery record per (notification, channel) claimed with a conditional write before calling the provider, plus provider idempotency keys where supported, so queue redeliveries do not resend; and a time-windowed logical dedup key (user + event type + entity) in Redis with SET NX EX to collapse the same event from different producers.",
      level: "advanced",
    },
    {
      question: "How would you implement quiet hours for a global user base?",
      answer: "Store each user's IANA time zone and quiet window. In the router, convert the current UTC instant to the user's local time; if it falls inside the window (handling windows that cross midnight) and the notification is not urgent, compute the UTC instant when the window ends and schedule the job on a delay queue or scheduler table. Urgent categories (security, OTP) bypass quiet hours.",
      level: "intermediate",
    },
    {
      question: "An SMS provider starts returning 500s for 30% of requests. What happens in your design?",
      answer: "Workers retry failed sends with backoff and jitter. A per-provider circuit breaker trips when the error rate crosses its threshold, routing SMS traffic to the secondary provider. High-priority OTPs can additionally fall back to another channel (email or voice). Metrics on error rate, queue lag and DLQ size alert the on-call engineer; once the provider recovers, the breaker's half-open trials restore traffic gradually.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "dedup-rate-cap",
      title: "Deduplicate and rate-cap notifications per user",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `selectToSend(events, { dedupWindowMs, maxPerUser, rateWindowMs })`. `events` are `{ id, userId, dedupKey, at }`, sorted by `at` (ms). Process them in order and return the ids that should be **sent**:\n\n1. Drop an event if an event with the same `dedupKey` was **sent** less than `dedupWindowMs` before it (`at - lastSentAt < dedupWindowMs`).\n2. Otherwise drop it if the user already had `maxPerUser` events **sent** within the rolling window `(at - rateWindowMs, at]`, i.e. sent at time `t` with `at - t < rateWindowMs`.\n3. Otherwise send it and record it.\n\nDropped events are not recorded and do not count toward either rule.",
      requirements: ["Dedup by key within a window", "Rolling per-user cap counting only sent events", "Process events in order and return sent ids"],
      input: `selectToSend([{ id: "a", userId: "u1", dedupKey: "k1", at: 0 }, { id: "b", userId: "u1", dedupKey: "k1", at: 10 }], { dedupWindowMs: 100, maxPerUser: 5, rateWindowMs: 1000 })`,
      expectedOutput: "[ 'a' ]",
      starter: `function selectToSend(events, { dedupWindowMs, maxPerUser, rateWindowMs }) {
  return events.map((e) => e.id);
}
`,
      hints: [
        "Keep `lastSentByKey` (Map dedupKey → time) and `sentTimesByUser` (Map userId → array of times).",
        "For the rate rule, count the user's sent times `t` with `e.at - t < rateWindowMs`.",
        "Only update both maps when you decide to send.",
      ],
      tests: [
        { description: "duplicate key inside the window is dropped", call: `selectToSend([{ id: "a", userId: "u1", dedupKey: "k1", at: 0 }, { id: "b", userId: "u1", dedupKey: "k1", at: 10 }], { dedupWindowMs: 100, maxPerUser: 5, rateWindowMs: 1000 })`, expected: ["a"] },
        { description: "same key after the window is sent", call: `selectToSend([{ id: "a", userId: "u1", dedupKey: "k1", at: 0 }, { id: "b", userId: "u1", dedupKey: "k1", at: 100 }], { dedupWindowMs: 100, maxPerUser: 5, rateWindowMs: 1000 })`, expected: ["a", "b"] },
        { description: "per-user cap within a rolling window", call: `selectToSend([{ id: "a", userId: "u1", dedupKey: "k1", at: 0 }, { id: "b", userId: "u1", dedupKey: "k2", at: 10 }, { id: "c", userId: "u1", dedupKey: "k3", at: 20 }, { id: "d", userId: "u2", dedupKey: "k4", at: 30 }, { id: "e", userId: "u1", dedupKey: "k5", at: 1000 }], { dedupWindowMs: 100, maxPerUser: 2, rateWindowMs: 1000 })`, expected: ["a", "b", "d", "e"] },
        { description: "dropped events do not count toward the cap", call: `selectToSend([{ id: "a", userId: "u1", dedupKey: "k1", at: 0 }, { id: "b", userId: "u1", dedupKey: "k1", at: 1 }, { id: "c", userId: "u1", dedupKey: "k2", at: 2 }], { dedupWindowMs: 100, maxPerUser: 2, rateWindowMs: 1000 })`, expected: ["a", "c"], hidden: true },
        { description: "empty input", call: `selectToSend([], { dedupWindowMs: 100, maxPerUser: 2, rateWindowMs: 1000 })`, expected: [], hidden: true },
      ],
      solution: `function selectToSend(events, { dedupWindowMs, maxPerUser, rateWindowMs }) {
  const lastSentByKey = new Map();
  const sentTimesByUser = new Map();
  const sent = [];
  for (const e of events) {
    const last = lastSentByKey.get(e.dedupKey);
    if (last !== undefined && e.at - last < dedupWindowMs) continue;
    const times = sentTimesByUser.get(e.userId) ?? [];
    const recent = times.filter((t) => e.at - t < rateWindowMs);
    if (recent.length >= maxPerUser) continue;
    recent.push(e.at);
    sentTimesByUser.set(e.userId, recent);
    lastSentByKey.set(e.dedupKey, e.at);
    sent.push(e.id);
  }
  return sent;
}`,
      explanation: "Dedup runs before rate limiting so a duplicate never consumes the user's budget. The cap is a sliding-window log per user; pruning old timestamps while filtering keeps memory bounded. In production these are Redis operations (`SET NX EX` for dedup, a sorted set or counter per user for the window), which must be atomic across many router workers.",
    },
    {
      kind: "code",
      id: "quiet-hours",
      title: "Quiet hours across time zones",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `deliveryMinute({ nowUtc, tzOffset, quietStart, quietEnd, urgent })`. All times are **minutes of the day** (0–1439). `tzOffset` is the user's offset from UTC in minutes (e.g. +330 for India, −300 for New York in winter). The quiet window `[quietStart, quietEnd)` is in the user's **local** time and may cross midnight (e.g. 1320 → 420 means 22:00–07:00).\n\nReturn the UTC minute of day at which to deliver: `nowUtc` if `urgent` or if local time is outside the window; otherwise the UTC minute corresponding to local `quietEnd`. Normalise results to 0–1439.",
      requirements: ["Convert UTC to local with the offset, modulo 1440", "Handle windows that cross midnight", "Urgent notifications bypass quiet hours"],
      input: "deliveryMinute({ nowUtc: 60, tzOffset: 0, quietStart: 1320, quietEnd: 420, urgent: false })",
      expectedOutput: "420",
      starter: `function deliveryMinute({ nowUtc, tzOffset, quietStart, quietEnd, urgent }) {
  return nowUtc;
}
`,
      hints: [
        "Local minute: `((nowUtc + tzOffset) % 1440 + 1440) % 1440`.",
        "Inside the window: if `quietStart < quietEnd` then `start <= local && local < end`, otherwise `local >= start || local < end`.",
        "UTC minute for local quietEnd: `((quietEnd - tzOffset) % 1440 + 1440) % 1440`.",
      ],
      tests: [
        { description: "UTC user at 01:00 in a 22:00–07:00 window waits until 07:00", call: "deliveryMinute({ nowUtc: 60, tzOffset: 0, quietStart: 1320, quietEnd: 420, urgent: false })", expected: 420 },
        { description: "outside the window sends now", call: "deliveryMinute({ nowUtc: 720, tzOffset: 0, quietStart: 1320, quietEnd: 420, urgent: false })", expected: 720 },
        { description: "urgent bypasses quiet hours", call: "deliveryMinute({ nowUtc: 60, tzOffset: 0, quietStart: 1320, quietEnd: 420, urgent: true })", expected: 60 },
        { description: "New York (UTC-5): 04:00 UTC is 23:00 local, deliver at 12:00 UTC", call: "deliveryMinute({ nowUtc: 240, tzOffset: -300, quietStart: 1320, quietEnd: 420, urgent: false })", expected: 720 },
        { description: "India (UTC+5:30): 18:00 UTC is 23:30 local, deliver at 01:30 UTC", call: "deliveryMinute({ nowUtc: 1080, tzOffset: 330, quietStart: 1320, quietEnd: 420, urgent: false })", expected: 90 },
        { description: "same-day window 13:00–15:00 local", call: "deliveryMinute({ nowUtc: 840, tzOffset: 0, quietStart: 780, quietEnd: 900, urgent: false })", expected: 900, hidden: true },
        { description: "window end is exclusive", call: "deliveryMinute({ nowUtc: 420, tzOffset: 0, quietStart: 1320, quietEnd: 420, urgent: false })", expected: 420, hidden: true },
      ],
      solution: `function deliveryMinute({ nowUtc, tzOffset, quietStart, quietEnd, urgent }) {
  if (urgent) return nowUtc;
  const mod = (x) => ((x % 1440) + 1440) % 1440;
  const local = mod(nowUtc + tzOffset);
  const inQuiet = quietStart < quietEnd
    ? local >= quietStart && local < quietEnd
    : local >= quietStart || local < quietEnd;
  if (!inQuiet) return nowUtc;
  return mod(quietEnd - tzOffset);
}`,
      explanation: "The two classic bugs are using the server's time zone and forgetting that quiet windows usually cross midnight. The double-modulo normalises negative values (JavaScript's `%` keeps the sign of the dividend). Real systems use full timestamps and IANA time zones (offsets change with daylight saving time) via `Intl` or a date library, but the window logic is the same.",
    },
    {
      kind: "self-check",
      id: "design-notifications-rubric",
      title: "Design the notification platform for a food-delivery app",
      difficulty: "hard",
      language: "text",
      prompt: "A food-delivery app with 15M DAU needs order-status updates (push, in-app, SMS fallback), courier alerts (must arrive within seconds), and weekly marketing emails to 40M users. Design the notification platform: requirements, estimates, API, data model, architecture, deep dives (priorities and dedup), and failure modes.",
      requirements: ["Separate transactional and marketing paths", "Estimates including a burst scenario", "Concrete dedup, retry and DLQ strategy"],
      hints: [
        "15M DAU × ~6 order-status updates ≈ 90M/day ≈ 1,000/s average, with lunch/dinner peaks.",
        "40M marketing emails sent over 4 hours ≈ 2,800/s.",
        "Courier alerts need their own high-priority queue and SMS fallback.",
      ],
      checklist: [
        "Functional requirements cover channels, templates, preferences, scheduling and status tracking",
        "NFRs give a latency target for courier/order alerts and state at-least-once with no user-visible duplicates",
        "Estimates include average QPS, meal-time peak, and the marketing burst rate",
        "API is asynchronous (202) and requires an idempotency key",
        "Queues are separated by channel and priority; marketing is rate-controlled",
        "Router applies opt-outs, frequency caps and quiet hours in the user's time zone",
        "Workers classify transient vs permanent errors, back off with jitter, and dead-letter after N attempts",
        "Failure modes include provider outage (failover/circuit breaker), APNs/FCM throttling, and Redis/preference-service outage with fail-closed marketing",
      ],
      solution: `Requirements: order status (push + in-app, SMS fallback if push undelivered in 60 s), courier alerts (push + SMS), marketing email; templates (i18n), preferences, quiet hours, status API.
NFR: courier alert p99 < 3 s to provider; order updates p99 < 10 s; no marketing to opted-out users; 99.95% availability.
Estimates: 15M x 6 = 90M/day ≈ 1,040/s avg, dinner peak x4 ≈ 4,200/s; marketing 40M over 4 h ≈ 2,800/s; status logs 130M/day x 1 KB ≈ 130 GB/day, 90-day retention ≈ 12 TB.
API: POST /notifications (Idempotency-Key, userId, category, template, data, priority) -> 202; GET /notifications/{id}; PUT /preferences.
Data: notifications (idempotency_key unique), deliveries(notification_id, channel, status, attempts), preferences, devices, templates.
Architecture: API -> Kafka 'ingest' (key userId) -> router (prefs, caps, quiet hours, render) -> topics push.high, push.normal, sms.high, email.bulk, inapp -> channel workers -> APNs/FCM/Twilio+backup/SES; webhooks -> status updater; DLQ per channel.
Deep dives: priority isolation with dedicated worker pools and provider quotas reserved for high priority; dedup = API idempotency key + delivery claim + Redis SET NX EX on userId:event:orderId.
Failures: SMS provider down -> breaker to backup provider; FCM 429 -> backoff, throttle normal/low; Redis down -> pause marketing, high priority uses DB claim; template bug -> versioned templates and canary campaign; DLQ growth alert + replay tool.`,
      explanation: "A strong answer makes priority isolation and duplicate prevention explicit and treats third-party providers as unreliable dependencies. The SMS fallback with a time-based trigger and fail-closed marketing are the details that distinguish senior-level answers.",
    },
  ],

  quiz: [
    {
      id: "q-202",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Why does the notification API return `202 Accepted` instead of `200 OK` after the message is delivered?",
      options: ["202 is faster to compute", "Delivery happens asynchronously through queues and providers, so the API only confirms acceptance", "Browsers cache 200 responses", "Providers require it"],
      answer: 1,
      explanation: "The API stores and enqueues the request; actual delivery can take seconds or minutes (retries, quiet hours). 202 communicates exactly that.",
    },
    {
      id: "q-permanent",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which provider errors should be retried with backoff? (Select all that apply)",
      options: ["HTTP 503 from the SMS provider", "APNs reports the device token is unregistered", "Connection timeout to FCM", "HTTP 429 Too Many Requests"],
      answers: [0, 2, 3],
      explanation: "Timeouts, 5xx and 429 are transient. An unregistered token is permanent: delete the token instead of retrying.",
    },
    {
      id: "q-quiet-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Users in Tokyo complain about marketing pushes at 2 a.m. What is wrong?",
      code: { language: "javascript", code: `const hour = new Date().getHours();      // server runs in UTC\nif (hour >= 22 || hour < 7) delay(job);\nelse send(job);` },
      options: ["getHours returns minutes", "Quiet hours are evaluated in the server's time zone instead of the user's", "The window should be 21–8", "Pushes cannot be delayed"],
      answer: 1,
      explanation: "2 a.m. in Tokyo is 17:00 UTC, outside the server-time window, so the push is sent. Convert to the user's time zone first.",
    },
    {
      id: "q-dlq",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A dead-letter queue holds messages that failed all retry attempts so they can be inspected and replayed rather than lost.",
      answer: true,
      explanation: "DLQs prevent poison messages from blocking the main queue and from silently disappearing; alerts on DLQ depth signal systematic failures.",
    },
    {
      id: "q-campaign",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A 20M-user push campaign must not affect OTP delivery. Which design is best?",
      options: ["Send the campaign as fast as possible so it finishes sooner", "One shared queue sorted by creation time", "Separate high- and low-priority queues with dedicated workers and a reserved share of provider throughput for high priority", "Send OTPs by email only during campaigns"],
      answer: 2,
      explanation: "Isolation by priority (queues, workers and provider quota) guarantees OTP latency regardless of campaign size; the campaign is paced to stay within the remaining capacity.",
    },
  ],

  recap: [
    "A notification platform centralises channels, preferences, templates, rate limits, retries and tracking.",
    "Estimates: hundreds/s on average, tens of thousands/s during campaigns; design for the burst.",
    "API is async (202) with idempotency keys; queues are split by channel and priority.",
    "Router applies opt-outs, frequency caps and quiet hours (user's time zone, defer, don't drop).",
    "Workers retry transient errors with jittered backoff, stop on permanent ones and dead-letter after N attempts.",
    "Dedup at the API (idempotency key), worker (delivery claim) and logical-event level (SET NX EX).",
    "Treat providers as unreliable: circuit breakers, secondary providers, feedback processing.",
  ],

  flashcards: [
    { id: "fc-apns-fcm", kind: "definition", front: "APNs and FCM?", back: "Apple Push Notification service and Firebase Cloud Messaging: the gateways that deliver push notifications to iOS and Android devices using device tokens." },
    { id: "fc-dedup-layers", kind: "interview", front: "Three layers of notification dedup?", back: "API idempotency key; per-(notification, channel) delivery claim before sending; logical event key with a TTL window." },
    { id: "fc-priority", kind: "concept", front: "Why separate queues per priority and channel?", back: "Bulkheads: campaigns cannot delay OTPs, and one provider's throttling cannot block other channels." },
    { id: "fc-quiet", kind: "mistake", front: "Quiet-hours mistakes?", back: "Using server time instead of user time zone, mishandling windows that cross midnight, and dropping instead of deferring." },
    { id: "fc-dlq", kind: "definition", front: "Dead-letter queue?", back: "Where messages go after exhausting retries, for alerting, inspection and replay." },
  ],

  references: [
    { label: "Apple: Sending notification requests to APNs", url: "https://developer.apple.com/documentation/usernotifications/sending-notification-requests-to-apns" },
    { label: "Firebase Cloud Messaging documentation", url: "https://firebase.google.com/docs/cloud-messaging" },
    { label: "Amazon SQS: Dead-letter queues", url: "https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html" },
    { label: "Redis: SET command (NX, EX options)", url: "https://redis.io/docs/latest/commands/set/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                     */
/* -------------------------------------------------------------------------- */

const caseStudiesCore: Module = {
  slug: "case-studies-core",
  title: "Case Studies I: URL Shortener, Chat and Notifications",
  level: "advanced",
  introduction: `Time to put the building blocks together. Each lesson in this module is a complete design walkthrough in the structure used in real system design interviews and design reviews: requirements, back-of-the-envelope estimates, API, data model, high-level architecture, deep dives, bottlenecks, trade-offs and failure modes. You will implement the core algorithm of each design in JavaScript and grade your own whiteboard designs against a rubric.`,
  objectives: [
    "Run a structured design from requirements to failure modes in under an hour",
    "Design ID generation and read-heavy caching for a URL shortener",
    "Design real-time delivery, ordering and fan-out for chat",
    "Design an asynchronous, multi-channel, duplicate-safe notification pipeline",
  ],
  lessons: [urlShortener, chatApplication, notificationSystem],
  quiz: [
    {
      id: "m9-ratio",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A URL shortener has 40 writes/s and 4,000 reads/s. Where should most of the design effort go?",
      options: ["Sharding the write path", "The read path: caching, replicas, CDN", "A distributed transaction protocol", "Batching writes"],
      answer: 1,
      explanation: "40 writes/s fits on one database; 4,000 reads/s (with viral spikes far higher) is the real load, so caching and read scaling dominate.",
    },
    {
      id: "m9-seq",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What do chat sequence numbers and notification idempotency keys have in common?",
      options: ["Both are generated by clients", "Both let the system detect and collapse retries/duplicates in an at-least-once pipeline", "Both are timestamps", "Both require global ordering"],
      answer: 1,
      explanation: "At-least-once delivery produces duplicates; stable identifiers (clientMsgId/seq, idempotency keys) let consumers recognise and drop them.",
    },
    {
      id: "m9-async",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which work is correctly moved off the synchronous request path in these designs? (Select all that apply)",
      options: ["Click analytics for redirects", "Assigning the chat message sequence number", "Sending push notifications to offline chat users", "Provider calls for notifications"],
      answers: [0, 2, 3],
      explanation: "Analytics, offline pushes and provider calls can happen asynchronously. The sequence number must be assigned (and the message persisted) before the sender is acknowledged.",
    },
    {
      id: "m9-fanout",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "In a chat system, each group message should be stored once per recipient so offline users can fetch their own copy.",
      answer: false,
      explanation: "Store once per conversation; each user keeps a cursor. Offline devices sync with `afterSeq`.",
    },
    {
      id: "m9-failure",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "The preferences service is down. What should the notification router do?",
      options: ["Send everything, preferences are optional", "Drop all notifications", "Fail closed for marketing (defer), and send transactional/security notifications using cached preferences", "Retry the preferences service in a tight loop"],
      answer: 2,
      explanation: "Sending marketing to opted-out users can be a legal violation, so it waits; critical transactional messages still go out with cached data.",
    },
  ],
  assignment: {
    title: "Build a mini URL shortener with analytics",
    brief: "Implement a small but production-shaped URL shortener in Node.js (Express or NestJS) with PostgreSQL and Redis, and write the design document that justifies it.",
    requirements: [
      "POST /api/v1/links creates a 7-character base62 code using counter-range allocation from PostgreSQL (blocks of 1,000)",
      "GET /:code returns 302 using Redis cache-aside with negative caching; expired links return 410",
      "Click events are buffered in memory and written in batches to a separate `clicks` table (or a queue)",
      "Creating links is rate-limited per IP",
      "A design document with requirements, estimates, API, data model, architecture diagram and failure modes",
    ],
    acceptanceCriteria: [
      "Two app instances never issue the same code (verified with a concurrent load test)",
      "With a warm cache, redirects do not touch PostgreSQL (verified via query logs or metrics)",
      "Stopping Redis degrades latency but redirects still work",
      "The stats endpoint returns correct per-day click counts within one minute",
    ],
    stretchGoals: ["Scramble IDs so consecutive links do not produce consecutive codes", "Add a WebSocket endpoint that streams live click counts for a link"],
  },
  summary: [
    "Every case study follows the same skeleton: requirements → estimates → API → data model → architecture → deep dives → trade-offs and failures.",
    "URL shortener: base62 codes, range/Snowflake IDs, cache-aside redirects with negative caching, async analytics.",
    "Chat: WebSocket gateways, a session registry, per-conversation sequence numbers, cursor-based sync, gateway-batched fan-out.",
    "Notifications: async API with idempotency keys, per-channel/priority queues, preferences and quiet hours, retries with DLQ, provider failover.",
  ],
};

export default caseStudiesCore;
