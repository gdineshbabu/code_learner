import type { Lesson } from "@/types/content";

const webSecurityEssentials: Lesson = {
  slug: "web-security-essentials",
  title: "Web Security Essentials: Headers, CORS, Rate Limiting, Input Validation and File Uploads",
  level: "intermediate",
  minutes: 50,
  summary: "Harden a Node API against the attacks it will actually see: security headers with helmet, CORS done correctly, rate limiting with shared stores, schema validation and prototype-pollution defence, safe file uploads, and how these map to the OWASP Top 10.",
  objectives: [
    "Explain what each important security header does and apply them with helmet",
    "Configure CORS with an explicit origin allow-list and understand preflight requests",
    "Implement and reason about fixed-window and token-bucket rate limiting, and share limits across processes",
    "Validate all untrusted input with schemas, prevent mass assignment and prototype pollution",
    "Accept file uploads with size, count and type limits without trusting client-supplied names or MIME types",
  ],
  keyConcepts: ["Defence in depth", "helmet", "Content-Security-Policy", "Same-origin policy", "CORS preflight", "Token bucket", "429 + Retry-After", "trust proxy", "Schema validation", "Mass assignment", "Prototype pollution", "multipart/form-data", "Magic bytes", "OWASP Top 10"],

  what: `Web security essentials are the **baseline controls every HTTP service needs** regardless of its business logic. Authentication and JWTs (the previous lessons) decide *who* the caller is; this lesson covers everything around them:

| Control | Protects against |
|---|---|
| **Security headers** (helmet) | Clickjacking, MIME sniffing, XSS impact, protocol downgrade, leaking referrers |
| **CORS** | Untrusted websites reading your API's responses with a user's credentials |
| **Rate limiting** | Brute force, credential stuffing, scraping, accidental and deliberate overload |
| **Input validation** | Injection, mass assignment, prototype pollution, type confusion, oversized payloads |
| **Safe file uploads** | Disk exhaustion, path traversal, stored XSS, executing uploaded content |

The [OWASP Top 10](https://owasp.org/www-project-top-ten/) lists the most common classes of web vulnerabilities (broken access control, injection, security misconfiguration, cryptographic failures, vulnerable dependencies and others). Almost every item maps to one of the controls above or to the authentication lessons.`,

  why: `A Node API on the public internet is scanned by bots within minutes of going live. Real incidents rarely need clever exploits: an endpoint without a rate limit lets attackers test millions of leaked passwords, \`cors({ origin: true, credentials: true })\` lets any website read a logged-in user's data, a \`PATCH /users/me\` that spreads \`req.body\` into the database lets a user set \`role: "admin"\`, and an upload endpoint without a size limit fills the disk. Each of these is a one-line mistake with a one-line fix, which is why they belong in every service from day one rather than in a later "security sprint".`,

  how: `Each control is middleware placed early in the pipeline (see the *Middleware and Error Handling* lesson), so it runs before any expensive or sensitive work:

1. **helmet** sets response headers on every response; browsers enforce them.
2. **CORS** middleware answers \`OPTIONS\` preflight requests and adds \`Access-Control-Allow-*\` headers only for allowed origins. The **browser** enforces the result; servers and curl ignore CORS entirely.
3. **Rate limiting** looks up a counter keyed by IP, user or API key in a store (memory for one process, Redis for many), and rejects with \`429 Too Many Requests\` and \`Retry-After\` when the budget is spent.
4. **Body parsing with limits** (\`express.json({ limit: "100kb" })\`, multipart parsers with \`limits\`) stops oversized payloads before they are buffered.
5. **Schema validation** (zod, ajv, valibot) turns untrusted JSON into a typed object containing only allowed fields, or a 400 response.
6. Handlers then work only with validated data, use parameterised queries, and encode output for its context.`,

  subtopics: [
    {
      title: "Security headers with helmet",
      body: `\`helmet()\` (v8) sets a sensible default set of headers and removes \`X-Powered-By\`:

| Header | Default from helmet | Effect |
|---|---|---|
| \`Content-Security-Policy\` | restrictive policy (\`default-src 'self'\` …) | Limits where scripts, styles, frames can load from; the main defence-in-depth against XSS |
| \`Strict-Transport-Security\` | \`max-age=31536000; includeSubDomains\` | Browser uses HTTPS only for a year (HSTS) |
| \`X-Content-Type-Options\` | \`nosniff\` | Browser must respect \`Content-Type\`; stops "image" uploads executing as scripts |
| \`X-Frame-Options\` | \`SAMEORIGIN\` | Clickjacking protection (CSP \`frame-ancestors\` is the modern equivalent) |
| \`Referrer-Policy\` | \`no-referrer\` | URLs with tokens do not leak to other sites |
| \`Cross-Origin-Opener-Policy\` / \`-Resource-Policy\` | \`same-origin\` | Isolates your pages and resources from other origins |
| \`X-XSS-Protection\` | \`0\` | Disables the old buggy browser XSS filter |

For a pure JSON API, CSP matters less (no HTML is rendered), but HSTS, \`nosniff\` and removing \`X-Powered-By\` still apply. For apps that serve HTML, tune CSP per app (nonces for inline scripts) rather than disabling it.`,
      code: {
        language: "javascript",
        code: `import helmet from "helmet";
app.use(helmet({
  contentSecurityPolicy: {
    directives: { "script-src": ["'self'", "https://cdn.example.com"] }, // merged with defaults
  },
}));`,
      },
    },
    {
      title: "CORS: what it is and what it is not",
      body: `Browsers apply the **same-origin policy**: a page from \`https://evil.example\` may *send* requests to your API, but its JavaScript cannot *read* the response unless your server opts in with CORS headers. CORS therefore **relaxes** protection; it never adds any. It does not stop curl, server-to-server calls or CSRF form posts.

- **Simple requests** (GET/HEAD/POST with only safelisted headers and a \`Content-Type\` of \`text/plain\`, \`multipart/form-data\` or \`application/x-www-form-urlencoded\`) are sent directly; the browser checks \`Access-Control-Allow-Origin\` on the response.
- **Other requests** (PUT/PATCH/DELETE, \`Content-Type: application/json\`, an \`Authorization\` header) trigger a **preflight**: \`OPTIONS\` with \`Origin\`, \`Access-Control-Request-Method\` and \`Access-Control-Request-Headers\`. Only if the reply allows them does the browser send the real request. \`Access-Control-Max-Age\` lets the browser cache the preflight.
- With cookies (\`credentials: "include"\`), the server must echo the **exact origin** (never \`*\`) and send \`Access-Control-Allow-Credentials: true\`. Echoing back any origin with credentials is equivalent to having no same-origin policy.
- Always send \`Vary: Origin\` when the response depends on the origin, so caches do not serve one origin's headers to another (the \`cors\` package does this).`,
      code: {
        language: "javascript",
        code: `import cors from "cors";
const allowed = new Set(config.corsOrigins); // e.g. ["https://app.example.com"]
app.use(cors({
  origin: (origin, cb) => cb(null, !origin || allowed.has(origin)), // !origin: same-origin or non-browser
  credentials: true,
  methods: ["GET", "POST", "PATCH", "DELETE"],
  allowedHeaders: ["Content-Type", "Authorization"],
  maxAge: 600,
}));`,
      },
    },
    {
      title: "Rate limiting algorithms and where counters live",
      body: `| Algorithm | How it works | Trade-off |
|---|---|---|
| **Fixed window** | Count requests per key per minute; reset at the boundary | Simple, but allows 2x bursts around the boundary |
| **Sliding window** | Weighted count of current + previous window, or a log of timestamps | Smoother; slightly more state |
| **Token bucket** | Bucket holds up to *capacity* tokens, refilled at *rate*; each request takes one | Allows controlled bursts, steady average rate |

**Keys**: per IP for anonymous endpoints, per user or API key once authenticated, and per account *and* per IP on login. Behind a load balancer every request appears to come from the proxy's IP unless you configure \`app.set("trust proxy", 1)\` (the number of proxy hops you trust), so Express derives \`req.ip\` from \`X-Forwarded-For\`. Trusting it blindly (\`true\`) lets clients spoof their IP.

**Stores**: an in-memory counter is per process. With clustering or several replicas the effective limit multiplies (see the *Clustering* lesson), so production limits use Redis (atomic \`INCR\` + \`EXPIRE\`, or a Lua script for token buckets). Respond with \`429\`, a \`Retry-After\` header and \`RateLimit\` headers so well-behaved clients can back off. Coarse limits at the edge (CDN, API gateway, NGINX) protect against floods; application limits enforce business rules such as "5 login attempts per account per 15 minutes".`,
    },
    {
      title: "Input validation, mass assignment and prototype pollution",
      body: `Treat everything from the client as untrusted: body, query, params, headers, cookies, file names. Validate with a **schema at the boundary** and use only the parsed result:

- **Allow-list, not deny-list**: define what is valid (types, lengths, formats, enums) rather than trying to strip "bad" characters.
- **Mass assignment**: \`db.users.update(id, req.body)\` lets a client set \`role\`, \`isVerified\` or \`balance\`. Schemas that strip unknown keys (zod's default \`z.object\`) or an explicit \`pick\` prevent it.
- **Injection**: validation is not escaping. Still use parameterised SQL (\`WHERE id = $1\`), never build shell commands from input (see the *Child Processes* lesson), and encode output for HTML.
- **Prototype pollution**: \`JSON.parse\` creates an own property named \`__proto__\`; a naive recursive merge then writes into \`Object.prototype\`, adding properties to *every* object in the process (for example \`isAdmin\`). Defences: validate with schemas, skip \`__proto__\`/\`constructor\`/\`prototype\` keys in merges, use \`Object.create(null)\` or \`Map\` for dictionaries, and optionally run Node with \`--disable-proto=delete\`.
- **Size and complexity**: set body size limits, cap array lengths and string lengths in schemas, and avoid regular expressions with catastrophic backtracking on user input (ReDoS blocks the event loop).`,
    },
    {
      title: "Handling file uploads safely",
      body: `Browsers upload files as \`multipart/form-data\`. \`express.json()\` does not parse it; use a streaming parser such as **multer** (2.x, built on busboy) or busboy directly. Rules:

1. **Limits first**: \`fileSize\`, \`files\`, \`fields\`, \`fieldSize\`. Without them, one request can fill memory or disk.
2. **Never trust \`originalname\` or the client's \`mimetype\`**. Generate your own name (\`crypto.randomUUID()\`), and check the real type from the file's **magic bytes** (e.g. PNG starts with \`89 50 4E 47\`), for instance with the \`file-type\` package.
3. **Store outside the web root**, ideally in object storage (S3, GCS) streamed directly, not on the container's ephemeral disk. Serve downloads with \`Content-Disposition: attachment\` and the verified \`Content-Type\` plus \`nosniff\`, or from a separate domain, so an uploaded HTML/SVG file cannot run script on your origin.
4. Prefer **memory storage only for small files**; for large files stream to disk/object storage. For very large files, have clients upload directly to object storage with a short-lived **presigned URL** so bytes never pass through Node.
5. Scan for malware when files are shared with other users, and re-encode images if you can (strips embedded payloads and metadata).`,
      code: {
        language: "javascript",
        code: `import multer from "multer";
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1, fields: 5 },
});
app.post("/avatar", requireUser, upload.single("avatar"), async (req, res) => {
  // validate req.file.buffer by magic bytes, then stream to object storage under a random key
});`,
      },
    },
    {
      title: "OWASP Top 10 mapped to Node controls",
      body: `| OWASP category | Typical Node bug | Control |
|---|---|---|
| Broken access control | Checking login but not ownership (\`GET /orders/:id\` for any id) | Authorization in every handler/query (\`WHERE user_id = $2\`) |
| Injection | String-built SQL, \`exec\` with user input, \`eval\` | Parameterised queries, \`execFile\` with arrays, schema validation |
| Security misconfiguration | Stack traces in responses, permissive CORS, default credentials | helmet, strict CORS, generic 500 bodies, config validation |
| Cryptographic failures | Fast hashes for passwords, secrets in Git | scrypt/Argon2id, secret managers (see *Environment Variables*) |
| Vulnerable / supply-chain components | Outdated packages, typosquats, install scripts | \`npm audit\`, lockfiles + \`npm ci\`, Dependabot/Renovate, minimal dependencies |
| Authentication failures | No rate limit on login, long-lived tokens | Rate limiting, short-lived tokens, rotation (see *JWT*) |
| Logging and monitoring failures | No record of failed logins; secrets in logs | Structured, redacted logs with alerts (see *Logging*) |
| SSRF | Server fetches a user-supplied URL (including \`169.254.169.254\`) | Allow-list hosts, block private IP ranges, no redirects to internal hosts |`,
    },
  ],

  syntax: {
    body: "A typical Express 5 security baseline, in the order the middleware should run:",
    code: {
      language: "javascript",
      filename: "src/app.js",
      code: `import express from "express";
import helmet from "helmet";
import cors from "cors";
import { rateLimit } from "express-rate-limit";
import { RedisStore } from "rate-limit-redis";
import { z } from "zod";

const app = express();
app.set("trust proxy", 1);                       // exactly one proxy hop (the load balancer)
app.disable("x-powered-by");                     // helmet also removes it
app.use(helmet());
app.use(cors({ origin: config.corsOrigins, credentials: true, maxAge: 600 }));
app.use(rateLimit({
  windowMs: 60_000,
  limit: 300,                                     // per IP per minute
  standardHeaders: "draft-8",                     // RateLimit headers
  legacyHeaders: false,                           // no X-RateLimit-*
  store: new RedisStore({ sendCommand: (...args) => redis.sendCommand(args) }),
}));
app.use(express.json({ limit: "100kb" }));

const UpdateProfile = z.object({                  // unknown keys (role, isAdmin) are stripped
  displayName: z.string().trim().min(1).max(50),
  bio: z.string().max(500).optional(),
});

app.patch("/users/me", requireUser, async (req, res) => {
  const result = UpdateProfile.safeParse(req.body);
  if (!result.success) return res.status(400).json({ title: "Invalid body", errors: result.error.issues });
  await users.update(req.user.id, result.data);  // only validated fields reach the database
  res.status(204).end();
});`,
    },
  },

  examples: [
    {
      id: "cors-preflight-model",
      title: "How a CORS preflight is decided (modelled)",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const policy = {
  origins: new Set(["https://app.example.com"]),
  methods: ["GET", "POST", "PATCH"],
  headers: ["content-type", "authorization"],
};

function preflight(req) {
  const origin = req.headers.origin;
  const method = req.headers["access-control-request-method"];
  const wanted = (req.headers["access-control-request-headers"] ?? "")
    .split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);

  if (!policy.origins.has(origin)) return { status: 204, allowOrigin: null };
  const ok = policy.methods.includes(method) && wanted.every((h) => policy.headers.includes(h));
  return { status: 204, allowOrigin: ok ? origin : null };
}

console.log(preflight({ headers: { origin: "https://app.example.com", "access-control-request-method": "PATCH", "access-control-request-headers": "Content-Type, Authorization" } }));
console.log(preflight({ headers: { origin: "https://evil.example", "access-control-request-method": "GET" } }));
console.log(preflight({ headers: { origin: "https://app.example.com", "access-control-request-method": "DELETE" } }));`,
      expectedOutput: `{ status: 204, allowOrigin: 'https://app.example.com' }
{ status: 204, allowOrigin: null }
{ status: 204, allowOrigin: null }`,
      explanation: "The server does not \"block\" a disallowed origin; it simply omits `Access-Control-Allow-Origin`, and the **browser** then refuses to send the real request (or to expose the response). That is why CORS cannot protect an API from curl or other servers, and why authorization must still happen on every request.",
    },
    {
      id: "token-bucket",
      title: "Token-bucket rate limiter with an injectable clock",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function tokenBucket({ capacity, refillPerSec }) {
  const buckets = new Map(); // key -> { tokens, last }
  return function take(key, now) {
    const b = buckets.get(key) ?? { tokens: capacity, last: now };
    b.tokens = Math.min(capacity, b.tokens + ((now - b.last) / 1000) * refillPerSec);
    b.last = now;
    buckets.set(key, b);
    if (b.tokens >= 1) {
      b.tokens -= 1;
      return { allowed: true };
    }
    const retryAfter = Math.ceil((1 - b.tokens) / refillPerSec);
    return { allowed: false, retryAfter };
  };
}

const take = tokenBucket({ capacity: 3, refillPerSec: 1 });
const burst = [0, 0, 0, 0].map((t) => take("1.2.3.4", t).allowed);
console.log(burst);
console.log(take("1.2.3.4", 0));
console.log(take("1.2.3.4", 1000));
console.log(take("5.6.7.8", 0)); // another client has its own bucket`,
      expectedOutput: `[ true, true, true, false ]
{ allowed: false, retryAfter: 1 }
{ allowed: true }
{ allowed: true }`,
      explanation: "The bucket allows a burst of `capacity` requests, then a steady `refillPerSec`. Tokens are computed lazily from the elapsed time, so no timers are needed. Passing `now` in makes the limiter testable. In production the same arithmetic runs atomically inside Redis (a Lua script) so all processes share one bucket per key, and `retryAfter` becomes the `Retry-After` header on the 429.",
    },
    {
      id: "prototype-pollution",
      title: "Prototype pollution through a naive deep merge, and the fix",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function naiveMerge(target, source) {
  for (const key in source) {
    if (typeof source[key] === "object" && source[key] !== null) {
      target[key] ??= {};
      naiveMerge(target[key], source[key]);
    } else {
      target[key] = source[key];
    }
  }
  return target;
}

const body = JSON.parse('{"theme": "dark", "__proto__": {"isAdmin": true}}');
console.log(Object.keys(body));          // JSON.parse makes "__proto__" an own key

naiveMerge({}, body);
const someUser = { name: "Ada" };
console.log(someUser.isAdmin);           // every object is now "admin"
delete Object.prototype.isAdmin;         // clean up

const FORBIDDEN = new Set(["__proto__", "constructor", "prototype"]);
function safeMerge(target, source) {
  for (const key of Object.keys(source)) {
    if (FORBIDDEN.has(key)) continue;
    const value = source[key];
    if (typeof value === "object" && value !== null) {
      if (!Object.hasOwn(target, key)) target[key] = {};
      safeMerge(target[key], value);
    } else {
      target[key] = value;
    }
  }
  return target;
}

console.log(safeMerge({}, body));
console.log({}.isAdmin);`,
      expectedOutput: `[ 'theme', '__proto__' ]
true
{ theme: 'dark' }
undefined`,
      explanation: "In `naiveMerge`, `target[\"__proto__\"]` resolves to `Object.prototype` (not nullish), so the recursion writes `isAdmin` onto the prototype shared by all objects. In a real server that could bypass `if (user.isAdmin)` checks for every request until the process restarts. The fix skips dangerous keys and only recurses into own properties; schema validation in front of any merge removes the problem entirely.",
    },
    {
      id: "upload-endpoint",
      title: "A hardened avatar upload endpoint (Node only)",
      level: "real-world",
      language: "javascript",
      filename: "src/routes/avatar.js",
      code: `import { randomUUID } from "node:crypto";
import multer from "multer";
import { fileTypeFromBuffer } from "file-type";
import { PutObjectCommand } from "@aws-sdk/client-s3";

const ALLOWED = new Map([["image/png", "png"], ["image/jpeg", "jpg"], ["image/webp", "webp"]]);

const upload = multer({
  storage: multer.memoryStorage(),                  // fine for a 2 MB cap
  limits: { fileSize: 2 * 1024 * 1024, files: 1, fields: 0 },
});

router.post("/users/me/avatar", requireUser, upload.single("avatar"), async (req, res) => {
  if (!req.file) return res.status(400).json({ title: "avatar file is required" });

  const detected = await fileTypeFromBuffer(req.file.buffer);   // magic bytes, not the client's claim
  const ext = detected && ALLOWED.get(detected.mime);
  if (!ext) return res.status(415).json({ title: "Only PNG, JPEG or WebP images are allowed" });

  const key = \`avatars/\${req.user.id}/\${randomUUID()}.\${ext}\`;  // our name, never originalname
  await s3.send(new PutObjectCommand({
    Bucket: config.uploadBucket, Key: key, Body: req.file.buffer,
    ContentType: detected.mime, ContentDisposition: "inline",
  }));
  await users.update(req.user.id, { avatarKey: key });
  res.status(201).json({ key });
});

// Multer limit errors become 413 instead of 500
router.use((err, req, res, next) => {
  if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({ title: "File too large (max 2 MB)" });
  }
  next(err);
});`,
      explanation: "Every rule from the subtopic appears here: limits on size, count and fields; a server-generated key; type detection from content; an allow-list of types; storage outside the application server; and limit errors mapped to `413 Content Too Large` rather than a generic 500. A request with `avatar.png` that is really an HTML file is rejected with 415 because its magic bytes do not match an image.",
    },
  ],

  internals: `### Why CORS is enforced by the browser
The same-origin policy exists because browsers automatically attach cookies to requests. Without it, any page you visit could call \`https://bank.example/api/accounts\` with your session cookie and read the reply. CORS headers are the server's statement "these other origins may read my responses". Because the policy protects *the user's ambient credentials in the browser*, non-browser clients are unaffected; they have no victim's cookies to abuse. CSRF is the related attack where the request's *side effect* (not the response) is the goal; it is mitigated with \`SameSite\` cookies and CSRF tokens, not CORS.

### Where rate limit counters break
An in-memory \`Map\` lives in one V8 heap. Under \`node:cluster\` or multiple pods each process has its own, and they also reset on every deploy. Redis-backed counters are atomic across processes because Redis executes each command (or Lua script) single-threaded. Counting by \`req.ip\` relies on \`trust proxy\`: Express walks \`X-Forwarded-For\` from right to left, skipping as many hops as you trust, so setting the exact hop count prevents clients from injecting a fake left-most IP.

### How body limits protect the event loop
\`express.json()\` reads the stream and aborts with \`413\` as soon as the byte count exceeds \`limit\`, before calling \`JSON.parse\`. Without a limit, a 500 MB JSON body would be buffered and then parsed synchronously, blocking the event loop for seconds. Multipart parsers (busboy) are streaming: they emit each file as a stream and stop with a limit error when \`fileSize\` is exceeded, which is why upload limits must be configured on the parser rather than checked afterwards.`,

  mistakes: [
    {
      title: "Reflecting any origin with credentials",
      explanation: "`origin: true` (or echoing `req.headers.origin`) with `credentials: true` lets every website read authenticated responses on behalf of your logged-in users. Use an explicit allow-list from configuration.",
      wrong: { language: "javascript", code: `app.use(cors({ origin: true, credentials: true }));` },
      right: { language: "javascript", code: `app.use(cors({ origin: ["https://app.example.com"], credentials: true }));` },
    },
    {
      title: "Passing req.body straight to the database (mass assignment)",
      explanation: "Any extra field the client sends (role, isVerified, tenantId) is written. Validate with a schema and use only the parsed output.",
      wrong: { language: "javascript", code: `await users.update(req.user.id, req.body);` },
      right: { language: "javascript", code: `const data = UpdateProfile.parse(req.body); // strips unknown keys
await users.update(req.user.id, data);` },
    },
    {
      title: "Rate limiting by IP without configuring trust proxy",
      explanation: "Behind a load balancer, `req.ip` is the balancer's IP, so all users share one bucket and the API rate-limits everyone at once. Setting `trust proxy` to `true` instead lets clients spoof `X-Forwarded-For`. Set the exact number of trusted hops.",
      wrong: { language: "javascript", code: `app.set("trust proxy", true); // trusts any X-Forwarded-For value` },
      right: { language: "javascript", code: `app.set("trust proxy", 1); // one load balancer in front of the app` },
    },
    {
      title: "Trusting the uploaded file's name and MIME type",
      explanation: "`originalname` can contain `../` or `.html`, and `mimetype` is whatever the client claims. Saving `uploads/${originalname}` enables path traversal and stored XSS.",
      wrong: { language: "javascript", code: `await fs.writeFile(\`public/uploads/\${req.file.originalname}\`, req.file.buffer);` },
      right: { language: "javascript", code: `const type = await fileTypeFromBuffer(req.file.buffer);
if (!type || !ALLOWED.has(type.mime)) return res.status(415).end();
await storage.put(\`uploads/\${randomUUID()}.\${type.ext}\`, req.file.buffer);` },
    },
    {
      title: "Thinking CORS protects the API",
      explanation: "CORS only controls what browser JavaScript on other origins may read. Attackers using curl, scripts or servers are unaffected, so every endpoint still needs authentication, authorization and rate limiting.",
    },
  ],

  bestPractices: [
    "Apply `helmet()` globally and tune Content-Security-Policy for apps that serve HTML instead of disabling it.",
    "Use an explicit CORS origin allow-list from configuration; never combine a wildcard or reflected origin with credentials.",
    "Rate limit globally per IP and specifically per account on login, password reset and other sensitive endpoints, using a shared store when running more than one process.",
    "Set `trust proxy` to the exact number of proxies in front of the app.",
    "Validate body, query and params with schemas at the boundary; use only the parsed output and set body size limits.",
    "For uploads: limits on the parser, server-generated names, magic-byte type checks, storage outside the app, and safe `Content-Type`/`Content-Disposition` when serving.",
    "Keep dependencies patched (`npm audit`, Renovate/Dependabot) and install from lockfiles with `npm ci`.",
  ],

  interview: [
    {
      question: "What is CORS and does it protect your API?",
      answer: "CORS is a browser mechanism that lets a server relax the same-origin policy, telling the browser which other origins may read its responses (and whether credentials may be included). It does not protect the API from non-browser clients; it protects users' browser credentials from being used by other websites. API protection comes from authentication, authorization, CSRF defences and rate limiting.",
      level: "intermediate",
    },
    {
      question: "When does a browser send a preflight request?",
      answer: "For any request that is not \"simple\": methods other than GET/HEAD/POST, custom headers such as `Authorization`, or a `Content-Type` other than `text/plain`, `multipart/form-data` or `application/x-www-form-urlencoded` (so JSON APIs usually preflight). The browser sends `OPTIONS` with `Access-Control-Request-Method`/`-Headers` and only proceeds if the response allows them. `Access-Control-Max-Age` caches the result.",
      level: "intermediate",
    },
    {
      question: "How would you implement rate limiting for an API running on 10 pods?",
      answer: "Use a shared store such as Redis with an atomic algorithm (fixed window with INCR+EXPIRE, or a token bucket/sliding window in a Lua script), keyed per IP for anonymous traffic and per user/API key when authenticated, with stricter per-account limits on login. Configure trust proxy correctly so IPs are real, return 429 with Retry-After and RateLimit headers, and put coarse flood protection at the edge (gateway/CDN).",
      level: "advanced",
    },
    {
      question: "What is prototype pollution and how do you prevent it in Node?",
      answer: "An attacker supplies keys like `__proto__` or `constructor.prototype` that a merge, clone or path-setter writes into `Object.prototype`, adding properties to every object (e.g. `isAdmin: true`) or changing library behaviour. Prevent it with schema validation, merge functions that skip those keys and only touch own properties, `Object.create(null)`/`Map` for user-keyed data, patched dependencies, and optionally `--disable-proto=delete`.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "origin-allow-list",
      title: "Origin allow-list with wildcard subdomains",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `isAllowedOrigin(origin, allowList)` for a CORS policy. Entries are either exact origins (`https://app.example.com`) or a wildcard subdomain pattern (`https://*.example.com`), which matches any **single or multi-level subdomain** over the same scheme, but **not** the bare domain itself and not look-alike domains such as `https://evil-example.com` or `https://example.com.evil.io`. Return `false` for a missing origin.",
      requirements: ["Exact entries match only identical strings", "`https://*.example.com` matches `https://a.example.com` and `https://a.b.example.com`", "Wildcards never match `https://example.com`, `http://` origins or look-alike hosts", "Return false for undefined/empty origin"],
      input: `isAllowedOrigin("https://shop.example.com", ["https://*.example.com"])`,
      expectedOutput: "true",
      starter: `function isAllowedOrigin(origin, allowList) {
  return allowList.some((entry) => origin.includes(entry.replace("*.", "")));
}
`,
      hints: [
        "Handle the falsy origin first, then loop over the entries.",
        "For a wildcard entry, split it into the scheme part before `*` and the suffix after `*` (e.g. `.example.com`); the origin must start with the scheme, end with the suffix, and have at least one character between them.",
      ],
      tests: [
        { description: "exact match", call: `isAllowedOrigin("https://app.example.com", ["https://app.example.com"])`, expected: true },
        { description: "subdomain wildcard", call: `isAllowedOrigin("https://shop.example.com", ["https://*.example.com"])`, expected: true },
        { description: "multi-level subdomain", call: `isAllowedOrigin("https://a.b.example.com", ["https://*.example.com"])`, expected: true },
        { description: "bare domain not matched by wildcard", call: `isAllowedOrigin("https://example.com", ["https://*.example.com"])`, expected: false },
        { description: "look-alike suffix", call: `isAllowedOrigin("https://example.com.evil.io", ["https://*.example.com"])`, expected: false },
        { description: "look-alike prefix", call: `isAllowedOrigin("https://evil-example.com", ["https://*.example.com"])`, expected: false, hidden: true },
        { description: "scheme must match", call: `isAllowedOrigin("http://shop.example.com", ["https://*.example.com"])`, expected: false, hidden: true },
        { description: "missing origin", call: `isAllowedOrigin(undefined, ["https://app.example.com"])`, expected: false, hidden: true },
      ],
      solution: `function isAllowedOrigin(origin, allowList) {
  if (!origin) return false;
  return allowList.some((entry) => {
    const star = entry.indexOf("*");
    if (star === -1) return origin === entry;
    const prefix = entry.slice(0, star);       // "https://"
    const suffix = entry.slice(star + 1);      // ".example.com"
    return (
      origin.startsWith(prefix) &&
      origin.endsWith(suffix) &&
      origin.length > prefix.length + suffix.length
    );
  });
}`,
      explanation: "Matching on the full prefix and a suffix that starts with a dot is what prevents both `evil-example.com` and `example.com.evil.io` from passing; `includes` or a regex without anchors and an escaped dot are the classic bugs. The length check rejects the bare domain. Exact entries use string equality because origins are already normalised by the browser (scheme, host and non-default port).",
    },
    {
      kind: "code",
      id: "token-bucket-limiter",
      title: "Token-bucket limiter",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`createLimiter({ capacity, refillPerSec })\` returning \`take(key, now)\`, where \`now\` is a timestamp in ms.

- Each key starts with a full bucket of \`capacity\` tokens.
- Tokens refill continuously at \`refillPerSec\`, never above \`capacity\`.
- If at least one token is available, consume it and return \`{ allowed: true, remaining }\` where \`remaining\` is \`Math.floor\` of the tokens left.
- Otherwise return \`{ allowed: false, retryAfterSec }\` where \`retryAfterSec\` is the whole seconds (rounded up) until one token is available.`,
      requirements: ["Separate buckets per key", "Lazy refill based on elapsed time", "Cap tokens at capacity", "Correct remaining and retryAfterSec values"],
      starter: `function createLimiter({ capacity, refillPerSec }) {
  return function take(key, now) {
    return { allowed: true, remaining: capacity };
  };
}
`,
      hints: [
        "Store `{ tokens, last }` per key in a Map; on each call add `(now - last) / 1000 * refillPerSec` tokens and cap with `Math.min`.",
        "When tokens < 1, the wait is `(1 - tokens) / refillPerSec` seconds; round up with `Math.ceil`.",
      ],
      tests: [
        { description: "burst up to capacity then reject", call: `(() => { const take = createLimiter({ capacity: 2, refillPerSec: 1 }); return [take("a", 0), take("a", 0), take("a", 0)]; })()`, expected: [{ allowed: true, remaining: 1 }, { allowed: true, remaining: 0 }, { allowed: false, retryAfterSec: 1 }] },
        { description: "refills over time", call: `(() => { const take = createLimiter({ capacity: 2, refillPerSec: 1 }); take("a", 0); take("a", 0); return take("a", 1000); })()`, expected: { allowed: true, remaining: 0 } },
        { description: "keys are independent", call: `(() => { const take = createLimiter({ capacity: 1, refillPerSec: 1 }); take("a", 0); return [take("a", 0).allowed, take("b", 0).allowed]; })()`, expected: [false, true] },
        { description: "never exceeds capacity", call: `(() => { const take = createLimiter({ capacity: 3, refillPerSec: 10 }); take("a", 0); return take("a", 60000); })()`, expected: { allowed: true, remaining: 2 } },
        { description: "slow refill retry time", call: `(() => { const take = createLimiter({ capacity: 1, refillPerSec: 0.2 }); take("a", 0); return take("a", 1000); })()`, expected: { allowed: false, retryAfterSec: 4 }, hidden: true },
      ],
      solution: `function createLimiter({ capacity, refillPerSec }) {
  const buckets = new Map();
  return function take(key, now) {
    const bucket = buckets.get(key) ?? { tokens: capacity, last: now };
    bucket.tokens = Math.min(capacity, bucket.tokens + ((now - bucket.last) / 1000) * refillPerSec);
    bucket.last = now;
    buckets.set(key, bucket);
    if (bucket.tokens >= 1) {
      bucket.tokens -= 1;
      return { allowed: true, remaining: Math.floor(bucket.tokens) };
    }
    return { allowed: false, retryAfterSec: Math.ceil((1 - bucket.tokens) / refillPerSec) };
  };
}`,
      explanation: "Lazy refill means no timers and O(1) work per request. Capping at capacity limits bursts after idle periods. The returned values map directly to the `RateLimit-Remaining` and `Retry-After` headers. In production the bucket state lives in Redis and the arithmetic runs in a Lua script so it is atomic across processes; also evict idle keys (a TTL in Redis) so the store does not grow forever.",
    },
    {
      kind: "self-check",
      id: "harden-api",
      title: "Harden an Express API",
      difficulty: "hard",
      language: "javascript",
      prompt: "You inherit an Express 5 API with `app.use(cors())`, no rate limits, `express.json()` with no options, a `PATCH /users/me` that does `users.update(id, req.body)`, and an upload route that saves `req.file.originalname` into `public/uploads`. Write the hardened `app.js` and upload route.",
      requirements: [
        "Security headers and correct proxy trust",
        "Allow-listed CORS with credentials",
        "Global and login-specific rate limits backed by a shared store",
        "Schema validation for the profile update",
        "Safe upload handling",
      ],
      hints: [
        "Middleware order: trust proxy → helmet → cors → rate limit → body parsers → routes → error handler.",
        "For the login limiter, key by normalised email plus IP and use a small limit such as 5 per 15 minutes; for uploads, think limits, names, magic bytes and storage location.",
      ],
      checklist: [
        "`helmet()` is applied globally and `trust proxy` is a specific hop count, not `true`",
        "CORS uses an explicit origin list from config together with `credentials: true`; no reflected origin",
        "A global limiter and a stricter login limiter use a Redis store; 429 responses include Retry-After/RateLimit headers",
        "`express.json({ limit })` is set and the profile update uses a schema whose parsed output is the only data written",
        "Uploads use multer limits (fileSize, files), a random server-side name, a magic-byte type check against an allow-list, and storage outside `public/`",
        "Multer limit errors are mapped to 413 and validation errors to 400 without leaking stack traces",
      ],
      solution: `import express from "express";
import helmet from "helmet";
import cors from "cors";
import multer from "multer";
import { randomUUID } from "node:crypto";
import { rateLimit } from "express-rate-limit";
import { RedisStore } from "rate-limit-redis";
import { fileTypeFromBuffer } from "file-type";
import { z } from "zod";

const app = express();
app.set("trust proxy", 1);
app.use(helmet());
app.use(cors({ origin: config.corsOrigins, credentials: true, maxAge: 600 }));

const store = (prefix) => new RedisStore({ prefix, sendCommand: (...a) => redis.sendCommand(a) });
app.use(rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: "draft-8", legacyHeaders: false, store: store("rl:global:") }));
const loginLimiter = rateLimit({
  windowMs: 15 * 60_000, limit: 5, standardHeaders: "draft-8", legacyHeaders: false,
  keyGenerator: (req) => \`\${String(req.body?.email ?? "").toLowerCase()}|\${req.ip}\`,
  store: store("rl:login:"),
});

app.use(express.json({ limit: "100kb" }));
app.post("/login", loginLimiter, login);

const UpdateProfile = z.object({ displayName: z.string().trim().min(1).max(50), bio: z.string().max(500).optional() });
app.patch("/users/me", requireUser, async (req, res) => {
  const parsed = UpdateProfile.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ title: "Invalid body", errors: parsed.error.issues });
  await users.update(req.user.id, parsed.data);
  res.status(204).end();
});

const ALLOWED = new Set(["image/png", "image/jpeg", "image/webp"]);
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, files: 1, fields: 0 } });
app.post("/uploads", requireUser, upload.single("file"), async (req, res) => {
  if (!req.file) return res.status(400).json({ title: "file is required" });
  const type = await fileTypeFromBuffer(req.file.buffer);
  if (!type || !ALLOWED.has(type.mime)) return res.status(415).json({ title: "Unsupported file type" });
  const key = \`uploads/\${req.user.id}/\${randomUUID()}.\${type.ext}\`;
  await objectStore.put(key, req.file.buffer, { contentType: type.mime });
  res.status(201).json({ key });
});

app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) return res.status(err.code === "LIMIT_FILE_SIZE" ? 413 : 400).json({ title: err.message });
  if (err.type === "entity.too.large") return res.status(413).json({ title: "Body too large" });
  req.log?.error({ err }, "unhandled error");
  res.status(500).json({ title: "Internal Server Error" });
});`,
      explanation: "Each control addresses one of the original holes: helmet and trust proxy fix misconfiguration, the CORS allow-list stops other sites reading users' data, Redis-backed limiters make brute force expensive across all processes, the schema prevents mass assignment, and the upload route no longer trusts any client-supplied metadata or writes into a publicly served folder.",
    },
  ],

  quiz: [
    {
      id: "q-ws-cors-curl",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A strict CORS configuration prevents attackers from calling your API with curl.",
      answer: false,
      explanation: "CORS is enforced by browsers only. curl and servers ignore it, so authentication, authorization and rate limiting are still required.",
    },
    {
      id: "q-ws-preflight",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which cross-origin requests from browser JavaScript trigger a preflight? (Select all that apply)",
      options: [
        "`fetch(url, { method: \"DELETE\" })`",
        "`fetch(url, { method: \"POST\", headers: { \"Content-Type\": \"application/json\" }, body })`",
        "`fetch(url)` (a plain GET)",
        "`fetch(url, { headers: { Authorization: \"Bearer ...\" } })`",
      ],
      answers: [0, 1, 3],
      explanation: "Non-simple methods, JSON content type and non-safelisted headers such as Authorization all require a preflight. A plain GET with no custom headers is a simple request.",
      optionNotes: [null, null, "A GET without custom headers is a simple request and is sent directly.", null],
    },
    {
      id: "q-ws-credentials",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "The frontend at `https://app.example.com` calls the API with `credentials: \"include\"`. The API responds with `Access-Control-Allow-Origin: *` and `Access-Control-Allow-Credentials: true`. What happens?",
      options: [
        "It works because * includes every origin",
        "The browser rejects the response: with credentials the allowed origin must be the exact requesting origin",
        "The cookie is sent but ignored by the server",
        "The browser downgrades the request to no credentials and succeeds",
      ],
      answer: 1,
      explanation: "The wildcard is not allowed for credentialed requests. The server must echo the specific allowed origin (and send `Vary: Origin`).",
    },
    {
      id: "q-ws-trust-proxy",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "After deploying behind a load balancer, the per-IP rate limiter starts returning 429 to all users at once. What is the most likely cause?",
      options: [
        "Redis is too slow",
        "`trust proxy` is not configured, so every request's `req.ip` is the load balancer's address",
        "Helmet blocks the X-Forwarded-For header",
        "The token bucket capacity is too large",
      ],
      answer: 1,
      explanation: "Without trust proxy, Express uses the socket's remote address (the balancer), so all users share one key. Set `trust proxy` to the number of hops.",
    },
    {
      id: "q-ws-pollution",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "What does this print?",
      code: {
        language: "javascript",
        code: `const target = {};
const src = JSON.parse('{"__proto__": {"polluted": "yes"}}');
for (const k in src) {
  target[k] ??= {};
  Object.assign(target[k], src[k]);
}
console.log({}.polluted);`,
      },
      options: ["undefined", "yes", "It throws a TypeError", "{}"],
      answer: 1,
      explanation: "`target[\"__proto__\"]` is `Object.prototype`, so `Object.assign` copies `polluted` onto the prototype of every plain object.",
    },
    {
      id: "q-ws-upload",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What is the reliable way to determine an uploaded file's type?",
      options: [
        "The file extension in `originalname`",
        "The `Content-Type` of the multipart part sent by the client",
        "Inspecting the file's leading bytes (magic numbers) on the server",
        "The `Accept` header of the request",
      ],
      answer: 2,
      explanation: "Names and declared MIME types are client-controlled. Magic bytes reflect the actual content; combine them with an allow-list and safe serving headers.",
    },
  ],

  recap: [
    "helmet sets security headers (CSP, HSTS, nosniff, frame and referrer policies); tune CSP rather than disabling it.",
    "CORS relaxes the browser's same-origin policy; use an explicit allow-list, never reflect origins with credentials, and remember it does not stop non-browser clients.",
    "Rate limit per IP, per user and per account on login, in a shared store when running multiple processes, with `trust proxy` set to the right hop count.",
    "Validate every input with schemas and use only the parsed output to prevent mass assignment, injection and prototype pollution.",
    "Uploads need parser limits, server-generated names, magic-byte checks and storage outside the app server.",
  ],

  flashcards: [
    { id: "fc-ws-cors", kind: "concept", front: "What does CORS actually control?", back: "Which other origins' browser JavaScript may read your responses (and send credentials). It is enforced by browsers, not servers." },
    { id: "fc-ws-preflight", kind: "definition", front: "What is a preflight request?", back: "An `OPTIONS` request the browser sends before a non-simple cross-origin request, asking whether the method and headers are allowed." },
    { id: "fc-ws-bucket", kind: "definition", front: "Token bucket in one sentence?", back: "A bucket of up to N tokens refilled at a fixed rate; each request takes one token, allowing bursts up to N and a steady average rate." },
    { id: "fc-ws-trust", kind: "syntax", front: "Express setting for one load balancer in front of the app?", back: "`app.set(\"trust proxy\", 1)` so `req.ip` comes from X-Forwarded-For without trusting spoofed hops." },
    { id: "fc-ws-mass", kind: "mistake", front: "Why is `users.update(id, req.body)` dangerous?", back: "Mass assignment: the client can set any column (role, isVerified). Validate and pick allowed fields." },
    { id: "fc-ws-upload", kind: "interview", front: "Four rules for file uploads?", back: "Limits on the parser, random server-side names, type checks by magic bytes against an allow-list, and storage/serving outside the app origin." },
  ],

  references: [
    { label: "OWASP Top 10", url: "https://owasp.org/www-project-top-ten/" },
    { label: "MDN: Cross-Origin Resource Sharing (CORS)", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS" },
    { label: "helmet", url: "https://helmetjs.github.io/" },
    { label: "Express: Behind proxies", url: "https://expressjs.com/en/guide/behind-proxies.html" },
    { label: "express-rate-limit", url: "https://express-rate-limit.mintlify.app/" },
    { label: "OWASP File Upload Cheat Sheet", url: "https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html" },
    { label: "OWASP Prototype Pollution Prevention Cheat Sheet", url: "https://cheatsheetseries.owasp.org/cheatsheets/Prototype_Pollution_Prevention_Cheat_Sheet.html" },
    { label: "Express: Production best practices (security)", url: "https://expressjs.com/en/advanced/best-practice-security.html" },
  ],
};

export default webSecurityEssentials;
