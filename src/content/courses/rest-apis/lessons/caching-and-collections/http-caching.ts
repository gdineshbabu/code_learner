import type { Lesson } from "@/types/content";

const httpCaching: Lesson = {
  slug: "http-caching",
  title: "HTTP Caching: Cache-Control, Freshness and Vary",
  level: "intermediate",
  minutes: 40,
  summary: "Control how browsers, CDNs and reverse proxies store and reuse API responses with Cache-Control directives, freshness rules from RFC 9111 and the Vary header.",
  objectives: [
    "Explain the difference between private (browser) caches and shared caches (CDNs, reverse proxies)",
    "Choose Cache-Control directives such as max-age, s-maxage, no-cache, no-store, private, must-revalidate, stale-while-revalidate and immutable",
    "Compute a response's freshness lifetime and current age the way RFC 9111 describes",
    "Use Vary correctly and avoid leaking personalised or authenticated responses through shared caches",
  ],
  keyConcepts: ["Cache-Control", "Freshness lifetime", "Age", "Private vs shared cache", "no-cache vs no-store", "s-maxage", "stale-while-revalidate", "Vary", "Cache key"],

  what: `**HTTP caching** is the ability of any component between your server and the end user (the browser, a corporate proxy, a CDN edge, a reverse proxy such as nginx or Varnish) to **store a response and reuse it** for later requests instead of asking the origin server again.

Caching is not something you bolt onto a REST API: it is one of REST's original constraints. The server labels every response as cacheable or not, and for how long, using response headers, mainly **\`Cache-Control\`**. The rules are defined in **RFC 9111 (HTTP Caching)**, published in 2022 together with RFC 9110 (HTTP Semantics), and they are what every browser and CDN implements.

This lesson covers **freshness** (when a stored response may be reused without contacting the server). The next lesson covers **validation** (asking the server "has it changed?" with ETags and conditional requests).`,

  why: `Without caching, every client request travels all the way to your application and database. A product catalogue read a million times a day but changed twice a day does a million identical database queries.

Correct caching headers let you:

- **Cut latency**: a response served from the browser's memory or a nearby CDN edge arrives in milliseconds.
- **Cut load and cost**: the origin handles a fraction of the traffic, which also absorbs traffic spikes.
- **Stay correct**: explicit directives stop intermediaries from guessing. Missing headers allow *heuristic* caching, and wrong headers can leak one user's private data to another user through a shared cache, a real and recurring class of production incident.`,

  how: `When a cache receives a response it decides whether it may **store** it (it must not if \`no-store\` is present, and a shared cache must not if \`private\` is present). For each later request it computes a **cache key** (at minimum the method and the full URL, plus the request headers named in \`Vary\`).

If a stored response matches, the cache checks **freshness**:

1. **Freshness lifetime**: for a shared cache \`s-maxage\` wins, then \`max-age\`, then \`Expires - Date\`; otherwise the cache may apply a heuristic (commonly 10% of the time since \`Last-Modified\`).
2. **Current age**: how long ago the origin generated the response, including the \`Age\` header added by upstream caches and the time it has spent in this cache.
3. If \`age < lifetime\` the response is **fresh** and is served directly. Otherwise it is **stale**: the cache must **revalidate** with the origin (conditional request) unless a directive such as \`stale-while-revalidate\` allows serving it while refreshing in the background.

\`no-cache\` means "you may store it, but revalidate before every reuse".`,

  subtopics: [
    {
      title: "Private caches vs shared caches",
      body: `RFC 9111 distinguishes two kinds of cache:

| | Private cache | Shared cache |
|---|---|---|
| Examples | Browser HTTP cache, mobile HTTP client cache | CDN edge (Cloudflare, CloudFront, Fastly), reverse proxy (nginx, Varnish), corporate proxy |
| Serves | One user | Many users |
| Obeys | \`max-age\` | \`s-maxage\` first, then \`max-age\` |
| May store \`private\` responses | Yes | **No** |
| May store responses to requests with \`Authorization\` | Yes | Only if the response has \`public\`, \`s-maxage\` or \`must-revalidate\` |

The last row is a safety net: a request that carries credentials usually gets a user-specific answer, so shared caches refuse to store it unless the server explicitly opts in. Still, never rely on the safety net; say \`private\` (or \`no-store\`) for personalised data.`,
    },
    {
      title: "The Cache-Control response directives you will actually use",
      body: `| Directive | Meaning |
|---|---|
| \`max-age=N\` | Fresh for N seconds after it was generated (all caches). |
| \`s-maxage=N\` | Like max-age but only for shared caches; overrides max-age there and implies the response may be stored by shared caches. |
| \`no-cache\` | May be stored, but must be **revalidated** with the origin before each reuse. |
| \`no-store\` | Must **not be stored** anywhere. Use for secrets and highly sensitive data. |
| \`private\` | Only a private (browser) cache may store it. |
| \`public\` | Any cache may store it, even if the request had \`Authorization\`. |
| \`must-revalidate\` | Once stale, it must not be served without successful revalidation (no serving stale on error). |
| \`stale-while-revalidate=N\` | (RFC 5861) After becoming stale, may be served for N more seconds while the cache revalidates in the background. |
| \`stale-if-error=N\` | (RFC 5861) May be served stale for N seconds if the origin errors. |
| \`immutable\` | (RFC 8246) The body will never change during its freshness lifetime; browsers skip revalidation even on reload. Use for fingerprinted assets. |

> [!WARNING]
> \`no-cache\` does **not** mean "do not cache". It means "always check first". To forbid storage use \`no-store\`.`,
      code: {
        language: "text",
        code: `Cache-Control: public, max-age=60, s-maxage=300, stale-while-revalidate=30
Cache-Control: private, max-age=0, must-revalidate
Cache-Control: no-store
Cache-Control: public, max-age=31536000, immutable`,
      },
    },
    {
      title: "Freshness and age (RFC 9111)",
      body: `A cache keeps three numbers per stored response:

- \`freshness_lifetime\`: from \`s-maxage\` (shared only), \`max-age\`, or \`Expires - Date\`, in that order.
- \`corrected_initial_age\`: the larger of the \`Age\` header it received and the apparent age (\`response_time - Date\`), plus the request's round-trip delay.
- \`resident_time\`: how long it has been stored here.

\`current_age = corrected_initial_age + resident_time\`, and the response is **fresh** while \`freshness_lifetime > current_age\`. When a cache serves a stored response it sends an \`Age\` header so downstream caches do not restart the clock. That is why a CDN response with \`max-age=60\` and \`Age: 45\` will only stay fresh in your browser for 15 more seconds.`,
    },
    {
      title: "Vary and the cache key",
      body: `By default a cache treats two requests for the same URL as identical. If your response depends on a **request header** (content negotiation on \`Accept\`, compression on \`Accept-Encoding\`, language on \`Accept-Language\`), you must tell caches with \`Vary\`:

\`\`\`text
Vary: Accept, Accept-Encoding
\`\`\`

The cache then stores one variant per combination of those header values. Two rules of thumb:

- **Vary on as little as possible.** \`Vary: User-Agent\` or \`Vary: Cookie\` fragments the cache into thousands of variants and destroys the hit ratio.
- **\`Vary: Authorization\` is not a privacy mechanism.** It keys on the token value, but still lets a shared cache store user data. Use \`private\` for per-user responses.

\`Vary: *\` means "this response cannot be reused for any other request", which is equivalent to not caching it.`,
    },
    {
      title: "Choosing a policy per endpoint",
      body: `A practical starting point for a JSON API:

| Endpoint | Suggested header | Reason |
|---|---|---|
| \`GET /products\` (public catalogue) | \`public, max-age=60, s-maxage=300, stale-while-revalidate=60\` | Shared by everyone, small staleness acceptable. |
| \`GET /me\`, \`GET /orders\` | \`private, no-cache\` (plus ETag) | Per user; browser may keep it but must revalidate. |
| \`GET /account/api-keys\`, payment data | \`no-store\` | Must never touch a disk. |
| \`POST\`, \`PUT\`, \`PATCH\`, \`DELETE\` | none needed | Responses to unsafe methods are effectively not reused; a successful unsafe request also **invalidates** cached entries for the target URL. |
| \`/assets/app.3f9a1c.js\` | \`public, max-age=31536000, immutable\` | File name changes when content changes. |`,
    },
  ],

  syntax: {
    body: "Setting caching headers in an Express 5 handler (display only; the runnable examples below simulate the same logic with plain objects).",
    code: {
      language: "javascript",
      filename: "routes/products.js",
      code: `app.get("/products", async (req, res) => {
  const products = await db.listPublicProducts();
  res.set("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=60");
  res.set("Vary", "Accept-Encoding");
  res.json(products);
});

app.get("/me", requireAuth, async (req, res) => {
  res.set("Cache-Control", "private, no-cache");
  res.json(await db.getUser(req.user.id));
});

app.get("/account/api-keys", requireAuth, async (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json(await db.listKeys(req.user.id));
});`,
    },
  },

  examples: [
    {
      id: "parse-cache-control",
      title: "Parsing a Cache-Control header",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function parseCacheControl(header) {
  const directives = {};
  for (const part of header.split(",")) {
    const [rawName, rawValue] = part.trim().split("=");
    if (!rawName) continue;
    const name = rawName.toLowerCase();
    directives[name] = rawValue === undefined ? true : Number(rawValue.replace(/"/g, ""));
  }
  return directives;
}

console.log(parseCacheControl("public, max-age=60, s-maxage=300"));
console.log(parseCacheControl("private, no-cache"));
console.log(parseCacheControl("No-Store"));`,
      expectedOutput: `{ public: true, 'max-age': 60, 's-maxage': 300 }
{ private: true, 'no-cache': true }
{ 'no-store': true }`,
      explanation: "Directives are a comma-separated, case-insensitive list. Some are flags (`private`), some carry a number of seconds (`max-age=60`). Every cache implements a parser like this before it can apply any rule.",
    },
    {
      id: "freshness-calculation",
      title: "Is this stored response still fresh?",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// All times in seconds since an arbitrary epoch so the output is deterministic.
function freshnessLifetime(cc, { shared }) {
  if (shared && cc["s-maxage"] !== undefined) return cc["s-maxage"];
  if (cc["max-age"] !== undefined) return cc["max-age"];
  return 0;
}

function currentAge({ ageHeader, date, responseTime, now }) {
  const apparentAge = Math.max(0, responseTime - date);
  const correctedInitialAge = Math.max(apparentAge, ageHeader);
  const residentTime = now - responseTime;
  return correctedInitialAge + residentTime;
}

const stored = {
  cc: { public: true, "max-age": 60, "s-maxage": 300 },
  ageHeader: 45, // the CDN already held it for 45 s
  date: 1000,
  responseTime: 1000,
};

for (const now of [1010, 1020]) {
  const age = currentAge({ ...stored, now });
  const browserLifetime = freshnessLifetime(stored.cc, { shared: false });
  console.log("t=" + now, "age=" + age, "browser fresh:", browserLifetime > age);
}
console.log("CDN lifetime:", freshnessLifetime(stored.cc, { shared: true }));`,
      expectedOutput: `t=1010 age=55 browser fresh: true
t=1020 age=65 browser fresh: false
CDN lifetime: 300`,
      explanation: "The browser received a response that was already 45 seconds old (the `Age` header). With `max-age=60` it is fresh for only 15 more seconds. The CDN uses `s-maxage=300` instead, so the same response lives 5 minutes at the edge but at most 60 seconds in browsers.",
    },
    {
      id: "shared-cache-simulation",
      title: "A tiny shared cache that honours private, no-store and Vary",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function parse(header = "") {
  const d = {};
  for (const p of header.split(",")) {
    const [n, v] = p.trim().split("=");
    if (n) d[n.toLowerCase()] = v === undefined ? true : Number(v);
  }
  return d;
}

function createSharedCache(origin) {
  const store = new Map();
  let originCalls = 0;
  const keyFor = (req, vary) =>
    req.url + "|" + vary.map((h) => h + "=" + (req.headers[h] ?? "")).join("&");

  return {
    get originCalls() { return originCalls; },
    handle(req, now) {
      const entry = store.get(req.url);
      if (entry) {
        const variant = entry.variants.get(keyFor(req, entry.vary));
        if (variant && now - variant.storedAt < variant.lifetime) {
          return { ...variant.res, headers: { ...variant.res.headers, age: String(now - variant.storedAt) }, from: "cache" };
        }
      }
      originCalls++;
      const res = origin(req);
      const cc = parse(res.headers["cache-control"]);
      const storable = !cc["no-store"] && !cc.private && (cc["s-maxage"] ?? cc["max-age"]) > 0;
      if (storable) {
        const vary = (res.headers.vary ?? "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);
        const e = store.get(req.url) ?? { vary, variants: new Map() };
        e.variants.set(keyFor(req, vary), { res, storedAt: now, lifetime: cc["s-maxage"] ?? cc["max-age"] });
        store.set(req.url, e);
      }
      return { ...res, from: "origin" };
    },
  };
}

const origin = (req) => {
  if (req.url === "/me") {
    return { status: 200, headers: { "cache-control": "private, max-age=60" }, body: { user: req.headers.authorization } };
  }
  const lang = req.headers["accept-language"] ?? "en";
  return { status: 200, headers: { "cache-control": "public, s-maxage=120", vary: "Accept-Language" }, body: lang === "fr" ? "Produits" : "Products" };
};

const cdn = createSharedCache(origin);
const en = { url: "/products", headers: { "accept-language": "en" } };
const fr = { url: "/products", headers: { "accept-language": "fr" } };

console.log(cdn.handle(en, 0).from, cdn.handle(en, 10).from, cdn.handle(fr, 20).from, cdn.handle(fr, 30).from);
console.log(cdn.handle(en, 130).from); // stale after 120 s
console.log(cdn.handle({ url: "/me", headers: { authorization: "alice" } }, 0).body);
console.log(cdn.handle({ url: "/me", headers: { authorization: "bob" } }, 1).body);
console.log("origin calls:", cdn.originCalls);`,
      expectedOutput: `origin cache origin cache
origin
{ user: 'alice' }
{ user: 'bob' }
origin calls: 5`,
      explanation: "The cache stores one variant per `Accept-Language` value because the origin said `Vary: Accept-Language`. After 120 seconds (`s-maxage`) the English variant is stale and goes back to the origin. The `/me` response is `private`, so the shared cache never stores it: Bob can never receive Alice's data. Real CDNs add revalidation, `stale-while-revalidate` and size limits on top of this core loop.",
    },
    {
      id: "nest-cache-headers",
      title: "Real world: per-route cache policy in NestJS 11",
      level: "real-world",
      language: "typescript",
      filename: "products.controller.ts",
      code: `import { Controller, Get, Header, Param, UseGuards } from "@nestjs/common";

@Controller()
export class CatalogController {
  constructor(private readonly products: ProductsService) {}

  @Get("products")
  @Header("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=60")
  list() {
    return this.products.listPublic();
  }

  @Get("products/:id")
  @Header("Cache-Control", "public, max-age=30, s-maxage=120")
  get(@Param("id") id: string) {
    return this.products.get(id);
  }

  @Get("me/orders")
  @UseGuards(JwtAuthGuard)
  @Header("Cache-Control", "private, no-cache")
  myOrders(@CurrentUser() user: User) {
    return this.products.ordersFor(user.id);
  }
}`,
      explanation: "The `@Header()` decorator sets a static response header per route, which keeps the cache policy next to the handler where reviewers can see it. Public catalogue routes get a short browser lifetime and a longer CDN lifetime (purge the CDN when products change); per-user routes are `private` so no shared cache can mix users up.",
    },
  ],

  visualization: {
    id: "sd-caching",
    caption: "Step through cache hits and misses. Notice that a hit never reaches the origin, and that a stale entry forces a trip back to the source: that is exactly what `max-age`/`s-maxage` control for HTTP caches.",
  },

  internals: `Browsers keep a disk and memory HTTP cache keyed (since Chrome 86 and Firefox 85) by **network partition**: the top-level site is part of the key, so a response cached while visiting \`a.com\` is not reused for the same URL under \`b.com\`. This blocks cross-site tracking via cache timing.

CDNs build a cache key from the method, host, path and usually the query string, plus configured headers. Many CDNs do not fully implement \`Vary\` (some only honour \`Accept-Encoding\`) and instead offer configurable cache keys, so check your provider's documentation. CDNs also support **purging** (invalidating by URL or surrogate key/tag), which is how you combine long \`s-maxage\` with fast updates.

When an unsafe request (\`POST\`, \`PUT\`, \`PATCH\`, \`DELETE\`) succeeds through a cache, RFC 9111 section 4.4 requires the cache to invalidate the stored responses for the target URI (and the \`Location\`/\`Content-Location\` URIs). This only affects caches the write passes through; other CDNs or browsers keep their copies until they expire.

If a response has no explicit freshness information but has \`Last-Modified\`, caches may apply **heuristic freshness**, typically 10% of the time since last modification, which is why APIs should always send explicit \`Cache-Control\`.`,

  mistakes: [
    {
      title: "Using no-cache when you meant no-store",
      explanation: "`no-cache` allows storage and only forces revalidation. A token or card number sent with `no-cache` can still end up on disk in a browser or proxy cache.",
      wrong: { language: "text", code: `GET /account/api-keys
Cache-Control: no-cache` },
      right: { language: "text", code: `GET /account/api-keys
Cache-Control: no-store` },
    },
    {
      title: "Marking per-user responses public",
      explanation: "`public` tells shared caches they may store a response even if the request carried `Authorization`. The first user's data is then served to everyone who requests the same URL through that CDN.",
      wrong: { language: "text", code: `GET /me
Cache-Control: public, max-age=300` },
      right: { language: "text", code: `GET /me
Cache-Control: private, no-cache
ETag: "u42-v7"` },
    },
    {
      title: "Content negotiation without Vary",
      explanation: "If `/report` returns JSON or CSV depending on `Accept` but omits `Vary: Accept`, a cache will serve whichever variant it stored first to every client.",
      wrong: { language: "text", code: `Content-Type: text/csv
Cache-Control: public, max-age=600` },
      right: { language: "text", code: `Content-Type: text/csv
Cache-Control: public, max-age=600
Vary: Accept` },
    },
    {
      title: "Long max-age on mutable URLs",
      explanation: "Browsers cannot be purged. `max-age=86400` on `/products/42` means users may see the old price for a day. Keep browser lifetimes short and use `s-maxage` plus CDN purging for longer edge caching; reserve long `max-age` and `immutable` for fingerprinted URLs.",
    },
  ],

  bestPractices: [
    "Send an explicit `Cache-Control` header on every GET response so no cache falls back to heuristic freshness.",
    "Use `private` (or `no-store` for secrets) for anything that depends on who is asking; never rely on `Vary: Authorization` for privacy.",
    "Give browsers short `max-age` values and CDNs longer `s-maxage` values, and purge the CDN when data changes.",
    "Add `stale-while-revalidate` to popular public endpoints so users never wait for a revalidation round-trip.",
    "Keep `Vary` minimal (`Accept`, `Accept-Encoding`); avoid `Vary: Cookie` and `Vary: User-Agent`.",
    "Combine freshness with validators (`ETag`) so stale responses can be revalidated cheaply with a 304 (next lesson).",
  ],

  interview: [
    {
      question: "What is the difference between `no-cache` and `no-store`?",
      answer: "`no-store` forbids any cache from storing the response at all. `no-cache` allows storing it but requires the cache to revalidate with the origin (a conditional request) before every reuse. `no-cache` with an `ETag` is ideal for data that must always be current but is large: unchanged data costs a small 304 instead of a full body.",
      level: "intermediate",
    },
    {
      question: "How would you cache a public product list at the CDN for 5 minutes but in browsers for only 1 minute?",
      answer: "`Cache-Control: public, max-age=60, s-maxage=300`. Shared caches use `s-maxage` and ignore `max-age`; browsers ignore `s-maxage`. Add `stale-while-revalidate` for smoother refreshes and purge the CDN by URL or surrogate key when a product changes.",
      level: "intermediate",
    },
    {
      question: "A user reports seeing another user's profile. What caching causes do you investigate?",
      answer: "A shared cache (CDN, reverse proxy) storing a personalised response. Check whether the endpoint sends `public` or only `max-age` without `private`, whether the CDN is configured to ignore origin headers or strip `Authorization`/cookies from the cache key, and whether the identity is carried in a cookie that the CDN does not key on. Fix with `private` or `no-store`, then purge the CDN.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      id: "freshness-lifetime-exercise",
      kind: "code",
      language: "javascript",
      title: "Compute the freshness lifetime",
      difficulty: "medium",
      prompt: `Implement \`freshnessLifetime(cacheControl, options)\` following RFC 9111 section 4.2.1.

- \`cacheControl\` is a header string such as \`"public, max-age=60, s-maxage=300"\`.
- \`options\` is \`{ shared: boolean, date?: number, expires?: number }\` (times in seconds).

Rules, in order:
1. If \`no-store\` is present return \`0\`.
2. If the cache is shared and \`s-maxage\` is present, use it.
3. Else if \`max-age\` is present, use it.
4. Else if both \`expires\` and \`date\` are given, use \`max(0, expires - date)\`.
5. Otherwise return \`0\`.

Directive names are case-insensitive.`,
      requirements: [
        "Parse the comma-separated directives case-insensitively",
        "Shared caches prefer s-maxage; private caches ignore it",
        "Fall back to Expires - Date, never returning a negative number",
      ],
      starter: `function freshnessLifetime(cacheControl, options) {
  // parse cacheControl and apply the rules
  return 0;
}`,
      solution: `function freshnessLifetime(cacheControl, options) {
  const d = {};
  for (const part of (cacheControl || "").split(",")) {
    const [name, value] = part.trim().split("=");
    if (name) d[name.toLowerCase()] = value === undefined ? true : Number(value);
  }
  if (d["no-store"]) return 0;
  if (options.shared && typeof d["s-maxage"] === "number") return d["s-maxage"];
  if (typeof d["max-age"] === "number") return d["max-age"];
  if (options.expires !== undefined && options.date !== undefined) {
    return Math.max(0, options.expires - options.date);
  }
  return 0;
}`,
      tests: [
        { description: "browser uses max-age", call: `freshnessLifetime("public, max-age=60, s-maxage=300", { shared: false })`, expected: 60 },
        { description: "CDN uses s-maxage", call: `freshnessLifetime("public, max-age=60, s-maxage=300", { shared: true })`, expected: 300 },
        { description: "falls back to Expires - Date", call: `freshnessLifetime("public", { shared: true, date: 100, expires: 400 })`, expected: 300 },
        { description: "no-store wins", call: `freshnessLifetime("no-store, max-age=60", { shared: false })`, expected: 0, hidden: true },
        { description: "case-insensitive names", call: `freshnessLifetime("Max-Age=15", { shared: true })`, expected: 15, hidden: true },
        { description: "past Expires is 0", call: `freshnessLifetime("", { shared: false, date: 500, expires: 100 })`, expected: 0, hidden: true },
      ],
      hints: [
        "Start by turning the header into an object of directive -> value (true for flags, a number for name=value).",
        "Lowercase the directive name before storing it, and check `options.shared` before looking at `s-maxage`.",
        "Use `Math.max(0, expires - date)` for the fallback so an Expires in the past gives 0.",
      ],
      explanation: "The order of precedence is the whole point: shared caches give `s-maxage` priority, everyone uses `max-age` next, and `Expires` is a legacy absolute date used only when neither is present. `no-store` means nothing is stored, so its lifetime is effectively zero.",
    },
    {
      id: "cache-policy-design",
      kind: "self-check",
      language: "text",
      title: "Design a cache policy for a shop API",
      difficulty: "medium",
      prompt: `Write the \`Cache-Control\` (and \`Vary\` if needed) response header for each endpoint of a shop API, with a one-line justification:

1. \`GET /products?category=shoes\` (public, changes a few times an hour, served via CDN)
2. \`GET /products/42/image.8c1f2a.webp\` (fingerprinted)
3. \`GET /cart\` (per user, must always be current)
4. \`GET /account/payment-methods\` (card tokens)
5. \`GET /reports/sales\` (admin only, returns JSON or CSV based on \`Accept\`)`,
      requirements: [
        "Every endpoint has an explicit Cache-Control header",
        "Personal data never becomes storable by shared caches",
        "Content-negotiated responses declare Vary",
      ],
      hints: [
        "Ask for each endpoint: is it the same for every user, and can it be slightly stale?",
        "Fingerprinted file names never change content; per-user data needs `private`; secrets need `no-store`.",
      ],
      solution: `1. Cache-Control: public, max-age=60, s-maxage=600, stale-while-revalidate=120
   Shared by all users; CDN holds it 10 minutes and is purged on product updates.
2. Cache-Control: public, max-age=31536000, immutable
   The file name changes whenever the bytes change.
3. Cache-Control: private, no-cache  (plus an ETag)
   Per user and must be current; revalidation with If-None-Match keeps it cheap.
4. Cache-Control: no-store
   Sensitive tokens must never be written to any cache.
5. Cache-Control: private, no-cache
   Vary: Accept
   Admin-only (private) and two representations share one URL.`,
      checklist: [
        "Endpoint 1 uses s-maxage (or a CDN-specific header) longer than max-age",
        "Endpoint 2 uses a one-year max-age with immutable",
        "Endpoints 3 and 5 are private; endpoint 4 is no-store",
        "Endpoint 5 includes Vary: Accept",
      ],
      explanation: "Classify each response by audience (everyone vs one user), sensitivity (secret or not) and volatility. Audience decides public/private, sensitivity decides no-store, volatility decides the lifetimes, and negotiation decides Vary.",
    },
  ],

  quiz: [
    {
      id: "hc-no-cache",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What does `Cache-Control: no-cache` instruct a cache to do?",
      options: ["Never store the response", "Store it, but revalidate with the origin before each reuse", "Store it for the default 5 minutes", "Only browsers may store it"],
      answer: 1,
      optionNotes: ["That is `no-store`.", null, "There is no default lifetime in HTTP.", "That is `private`."],
      explanation: "`no-cache` forces revalidation on every reuse; it does not forbid storage.",
    },
    {
      id: "hc-age-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A browser receives `Cache-Control: max-age=120` with `Age: 100` from a CDN. For how many more seconds can the browser reuse it without revalidating?",
      options: ["120", "100", "20", "220"],
      answer: 2,
      explanation: "The response is already 100 seconds old, so it remains fresh for 120 - 100 = 20 seconds.",
    },
    {
      id: "hc-shared-directives",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which directives prevent a CDN from storing a response?",
      options: ["`private`", "`no-store`", "`no-cache`", "`must-revalidate`", "`s-maxage=0`"],
      answers: [0, 1],
      optionNotes: [null, null, "`no-cache` allows storage with revalidation.", "Only affects what happens after it becomes stale.", "The CDN may store it; it is just immediately stale."],
      explanation: "`private` excludes shared caches, `no-store` excludes all caches.",
    },
    {
      id: "hc-vary-scenario",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "`GET /report` returns CSV when `Accept: text/csv` and JSON otherwise. CSV users sometimes receive JSON. What is missing?",
      options: ["`Vary: Accept`", "`Cache-Control: immutable`", "`Content-Location`", "`Age`"],
      answer: 0,
      explanation: "Without `Vary: Accept` the cache key ignores `Accept`, so whichever representation was stored first is served to everyone.",
    },
    {
      id: "hc-auth-boolean",
      format: "boolean",
      category: "concept",
      difficulty: "hard",
      prompt: "By default, a shared cache may store a response to a request that had an `Authorization` header as long as the response has `max-age`.",
      answer: false,
      explanation: "RFC 9111 section 3.5: a shared cache must not store it unless the response contains `public`, `s-maxage` or `must-revalidate`. `max-age` alone is not enough.",
    },
    {
      id: "hc-completion",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the header for a fingerprinted JS bundle so browsers never revalidate it: `Cache-Control: public, max-age=31536000, ______`",
      accepted: ["immutable"],
      explanation: "`immutable` (RFC 8246) tells browsers the body never changes during its lifetime, so even a reload does not revalidate.",
    },
  ],

  recap: [
    "`Cache-Control` labels each response with who may store it (`public`, `private`, `no-store`) and for how long (`max-age`, `s-maxage`).",
    "`no-cache` means store but always revalidate; `no-store` means never store.",
    "A response is fresh while its current age (including the `Age` header) is below its freshness lifetime.",
    "Shared caches prefer `s-maxage`; browsers ignore it. Use short browser lifetimes plus CDN purging.",
    "`Vary` adds request headers to the cache key; keep it minimal and never use it as a privacy control.",
  ],

  flashcards: [
    { id: "fc-hc-1", kind: "definition", front: "`no-cache` vs `no-store`", back: "`no-cache`: may store, must revalidate before reuse. `no-store`: must not store at all." },
    { id: "fc-hc-2", kind: "concept", front: "Which caches obey `s-maxage`?", back: "Only shared caches (CDNs, reverse proxies). It overrides `max-age` there." },
    { id: "fc-hc-3", kind: "concept", front: "What does the `Age` response header mean?", back: "Seconds since the origin generated the response, as estimated by caches it passed through. Downstream caches subtract it from the remaining lifetime." },
    { id: "fc-hc-4", kind: "syntax", front: "Header for a per-user response that must always be current", back: "`Cache-Control: private, no-cache` together with an `ETag`." },
    { id: "fc-hc-5", kind: "mistake", front: "Why is `Vary: Authorization` not enough for per-user data?", back: "It still lets shared caches store personal data (keyed by token). Use `private` or `no-store`." },
  ],

  references: [
    { label: "RFC 9111: HTTP Caching", url: "https://www.rfc-editor.org/rfc/rfc9111" },
    { label: "MDN: HTTP caching", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Caching" },
    { label: "MDN: Cache-Control", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control" },
    { label: "RFC 5861: stale-while-revalidate and stale-if-error", url: "https://www.rfc-editor.org/rfc/rfc5861" },
    { label: "RFC 8246: immutable", url: "https://www.rfc-editor.org/rfc/rfc8246" },
  ],
};

export default httpCaching;
