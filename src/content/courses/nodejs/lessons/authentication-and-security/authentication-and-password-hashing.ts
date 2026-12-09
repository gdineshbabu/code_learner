import type { Lesson } from "@/types/content";

const authenticationAndPasswordHashing: Lesson = {
  slug: "authentication-and-password-hashing",
  title: "Authentication, Sessions and Password Hashing",
  level: "intermediate",
  minutes: 45,
  summary: "Prove who a user is and decide what they may do: authentication vs authorization, cookie sessions vs tokens, storing passwords with scrypt/Argon2id, constant-time comparison, safe login flows and role-based authorization middleware.",
  objectives: [
    "Distinguish authentication (who are you?) from authorization (what may you do?)",
    "Choose between server-side sessions and stateless tokens, and configure session cookies securely",
    "Hash passwords with a slow, salted, memory-hard function (scrypt or Argon2id) and verify them in constant time",
    "Build a login flow that resists account enumeration, brute force and session fixation",
    "Implement role- and ownership-based authorization as middleware",
  ],
  keyConcepts: ["Authentication vs authorization", "Session cookie", "HttpOnly / Secure / SameSite", "Salt", "Key-derivation function", "scrypt / Argon2id / bcrypt", "timingSafeEqual", "Account enumeration", "Session fixation", "RBAC"],

  what: `**Authentication** (AuthN) answers *"who is making this request?"*: the user proves their identity with something they know (a password), have (a passkey, an authenticator app) or are (biometrics). **Authorization** (AuthZ) answers *"is this identity allowed to do this?"*: can user 42 delete post 7?

After a successful login the server must remember the user across requests, because HTTP is stateless. There are two families of solutions:

| | Server-side session | Self-contained token (e.g. JWT) |
|---|---|---|
| What the client holds | A random, opaque session id in a cookie | A signed token containing claims |
| Where state lives | Session store (Redis, PostgreSQL) | In the token itself |
| Logout / revoke | Delete the session row: immediate | Hard: token is valid until it expires |
| Per-request cost | One store lookup | Signature verification only |

Passwords are never stored. The server stores a **password hash**: the output of a deliberately slow, salted key-derivation function such as **scrypt**, **Argon2id** or **bcrypt**, and verifies a login by re-deriving the hash and comparing.`,

  why: `Authentication bugs are among the most damaging incidents a backend can have:

- Databases leak (SQL injection, stolen backups, misconfigured buckets). If passwords were stored with a fast hash like SHA-256, attackers crack most of them in hours on GPUs, then reuse them on email and banking sites (credential stuffing).
- A login form that says "unknown email" vs "wrong password" lets attackers enumerate which emails have accounts.
- Session cookies without \`HttpOnly\` can be stolen by any XSS bug; without \`Secure\` they leak over plain HTTP; without \`SameSite\` they ride along on cross-site forged requests (CSRF).
- Authorization mistakes ("Broken Access Control") are the **#1 risk in the OWASP Top 10**: an endpoint that checks *that* you are logged in but not *whether the record is yours* exposes every user's data.

Getting these fundamentals right is cheap; fixing a breach is not.`,

  how: `A typical password-based flow in a Node service:

1. **Registration**: generate a random 16-byte salt, derive a 32–64 byte key from the password with scrypt/Argon2id, store \`algorithm$params$salt$hash\` in the users table.
2. **Login**: look up the user by email. Re-derive the hash from the submitted password using the **stored** salt and parameters, then compare with \`crypto.timingSafeEqual\`. If the user does not exist, still run the hash against a dummy value so the response time does not reveal it.
3. **Establish a session**: create a new random session id (\`crypto.randomBytes(32)\`), store \`{ userId, createdAt }\` in Redis with a TTL, and send it as a cookie: \`Set-Cookie: sid=…; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=…\`.
4. **Every request**: a middleware reads the cookie, loads the session, attaches \`req.user\`, or responds 401.
5. **Authorization**: route-level middleware checks roles/permissions (403 if not allowed), and handlers check **ownership** of the specific record.
6. **Logout**: delete the session in the store and clear the cookie.

The key-derivation function is slow *on purpose*: ~50–250 ms per hash is invisible to a user logging in once but makes guessing billions of passwords impractical.`,

  subtopics: [
    {
      title: "Authentication vs authorization (401 vs 403)",
      body: `Keep the two concerns separate in code and in status codes:

- **401 Unauthorized** really means *unauthenticated*: no valid credentials were supplied. The client should log in.
- **403 Forbidden** means the identity is known but lacks permission. Logging in again will not help.

Authentication usually runs once, early in the middleware chain (see *Middleware* in the previous module). Authorization runs per route (role/permission checks) **and** per record (ownership checks inside the handler or data layer). For resources a user must not even know exist, return **404** instead of 403 to avoid leaking existence.`,
    },
    {
      title: "Session cookies done right",
      body: `A session id is a bearer credential: whoever holds it *is* the user. Protect it with cookie attributes:

| Attribute | Effect |
|---|---|
| \`HttpOnly\` | JavaScript cannot read it (\`document.cookie\`), so XSS cannot exfiltrate it |
| \`Secure\` | Only sent over HTTPS |
| \`SameSite=Lax\` | Not sent on cross-site subrequests (images, fetch, POST forms); sent on top-level GET navigations. \`Strict\` never sends cross-site; \`None\` requires \`Secure\` |
| \`Path=/\`, no \`Domain\` | Host-only cookie, not shared with subdomains |
| \`Max-Age\` / \`Expires\` | Lifetime; omit for a browser-session cookie |
| \`__Host-\` name prefix | Browser enforces \`Secure\`, \`Path=/\` and no \`Domain\` |

Generate ids with \`crypto.randomBytes(32).toString("base64url")\` (256 bits of entropy). **Regenerate the id on login** and on privilege changes to prevent *session fixation*, where an attacker plants a known id before the victim logs in. Enforce both an idle timeout and an absolute lifetime in the store.`,
      code: {
        language: "javascript",
        code: `import { randomBytes } from "node:crypto";

const sid = randomBytes(32).toString("base64url");
await redis.set(\`sess:\${sid}\`, JSON.stringify({ userId: user.id, createdAt: Date.now() }), { EX: 60 * 60 * 8 });

res.cookie("__Host-sid", sid, {
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  path: "/",
  maxAge: 8 * 60 * 60 * 1000, // ms in Express
});`,
      },
    },
    {
      title: "Why passwords need a slow, salted hash",
      body: `- **Encryption is wrong**: anything encrypted can be decrypted by whoever steals the key along with the database.
- **Fast hashes are wrong**: MD5, SHA-1 and SHA-256 are designed to be fast. A single modern GPU computes billions of SHA-256 hashes per second, so most human-chosen passwords fall quickly.
- **Unsalted hashes are wrong**: identical passwords produce identical hashes, and precomputed *rainbow tables* crack them instantly. A unique random **salt** per user forces the attacker to attack each hash separately.

A password hashing function (a *key-derivation function*, KDF) adds a configurable **work factor**; memory-hard KDFs (scrypt, Argon2id) also require lots of RAM per guess, which neutralises GPU and ASIC parallelism. A **pepper** (a secret key kept outside the database, e.g. in a KMS, used via HMAC) adds defence in depth if only the database leaks.`,
    },
    {
      title: "Choosing an algorithm and parameters (OWASP guidance)",
      body: `The OWASP Password Storage Cheat Sheet currently recommends, in order of preference:

| Algorithm | Minimum parameters | In Node |
|---|---|---|
| **Argon2id** | m = 19 MiB, t = 2, p = 1 | \`argon2\` npm package (native); recent Node 24 releases also add an experimental \`crypto.argon2()\` |
| **scrypt** | N = 2^17, r = 8, p = 1 | built-in \`crypto.scrypt\` (needs \`maxmem\` raised above 128 MiB) |
| **bcrypt** | cost ≥ 10 | \`bcrypt\` / \`bcryptjs\`; inputs are **truncated at 72 bytes** |
| PBKDF2 | 600,000 iterations of HMAC-SHA-256 | \`crypto.pbkdf2\`; use only when FIPS compliance requires it |

Tune parameters so one hash takes roughly 100–250 ms on your production hardware, store the parameters **with** each hash, and **rehash on next login** when you raise them.`,
    },
    {
      title: "Constant-time comparison",
      body: `Comparing secrets with \`===\` or \`Buffer.equals\` can return as soon as the first differing byte is found, so response timing leaks how many leading bytes matched. Over many requests an attacker can recover a secret byte by byte. \`crypto.timingSafeEqual(a, b)\` always examines every byte. It throws if the buffers have different lengths, so compare fixed-length values (hashes, HMACs), not raw user input. Use it for password hashes, API keys (compare their HMAC/SHA-256 digests), webhook signatures and CSRF tokens.`,
    },
    {
      title: "Login flows that do not leak",
      body: `- Return the **same message and status** for "unknown email" and "wrong password": \`401 { error: "Invalid email or password" }\`.
- Equalise timing: when the user does not exist, verify against a precomputed dummy hash anyway.
- Rate limit by account *and* by IP, with exponential backoff or temporary lockouts (see the rate limiting lesson); alert on credential-stuffing patterns.
- Registration and "forgot password" endpoints leak too: respond "If that address exists, we sent an email" in both cases.
- Offer MFA (TOTP, WebAuthn/passkeys). Passkeys remove passwords from the server entirely: the server stores only a public key.
- Never log passwords, hashes, session ids or tokens.`,
    },
    {
      title: "Authorization models: RBAC, permissions and ownership",
      body: `**Role-based access control (RBAC)** maps users to roles (\`viewer\`, \`editor\`, \`admin\`) and roles to **permissions** (\`post:read\`, \`post:write\`). Check permissions in code, not role names: adding a role then only changes the mapping. Role checks are not enough on their own; most real rules involve the **resource** too ("authors may edit their own posts"), which is attribute-based (ABAC) or relationship-based (ReBAC) access control. Put these checks in one policy module (\`can(user, action, resource)\`) so every route uses the same logic and it can be unit-tested exhaustively. Deny by default.`,
    },
  ],

  syntax: {
    body: "Built-in scrypt hashing and constant-time verification (Node 24, display-only):",
    code: {
      language: "javascript",
      filename: "password.mjs",
      code: `import { scrypt, randomBytes, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt);
const PARAMS = { N: 2 ** 17, r: 8, p: 1, maxmem: 256 * 1024 * 1024 }; // 128 MiB needed, default limit is 32 MiB
const KEYLEN = 64;

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password.normalize("NFKC"), salt, KEYLEN, PARAMS);
  return \`scrypt$\${PARAMS.N}$\${PARAMS.r}$\${PARAMS.p}$\${salt.toString("base64")}$\${hash.toString("base64")}\`;
}

export async function verifyPassword(password, stored) {
  const [, N, r, p, saltB64, hashB64] = stored.split("$");
  const expected = Buffer.from(hashB64, "base64");
  const actual = await scryptAsync(password.normalize("NFKC"), Buffer.from(saltB64, "base64"), expected.length, {
    N: Number(N), r: Number(r), p: Number(p), maxmem: 256 * 1024 * 1024,
  });
  return timingSafeEqual(actual, expected);
}

const stored = await hashPassword("correct horse battery staple");
console.log(stored.startsWith("scrypt$131072$8$1$"));             // true
console.log(await verifyPassword("correct horse battery staple", stored)); // true
console.log(await verifyPassword("Tr0ub4dor&3", stored));          // false`,
    },
  },

  examples: [
    {
      id: "pbkdf2-web-crypto",
      title: "Salted, slow hashing with Web Crypto (runnable)",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Web Crypto (crypto.subtle) exists in browsers, workers and Node.
// PBKDF2 stands in for scrypt/Argon2id here because it is what Web Crypto offers.
const enc = new TextEncoder();
const toHex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");

async function derive(password, salt, iterations) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256);
  return toHex(bits);
}

// Constant-time comparison of two equal-length hex strings.
function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const ITERATIONS = 100_000; // production PBKDF2-SHA256 guidance is 600,000
const salt = crypto.getRandomValues(new Uint8Array(16));
const stored = await derive("hunter2-but-longer", salt, ITERATIONS);

console.log("hash length:", stored.length);
console.log("right password:", safeEqual(await derive("hunter2-but-longer", salt, ITERATIONS), stored));
console.log("wrong password:", safeEqual(await derive("hunter3-but-longer", salt, ITERATIONS), stored));

const otherSalt = crypto.getRandomValues(new Uint8Array(16));
console.log("same password, new salt, same hash?", (await derive("hunter2-but-longer", otherSalt, ITERATIONS)) === stored);`,
      expectedOutput: `hash length: 64
right password: true
wrong password: false
same password, new salt, same hash? false`,
      explanation: "The salt is random, so the hash itself differs every run, but the *results* are deterministic: re-deriving with the stored salt reproduces the hash, a different password does not, and the same password with a new salt gives an unrelated hash (which is what defeats rainbow tables). `safeEqual` XORs every character and only checks the accumulated difference at the end, so it does not exit early; in Node use `crypto.timingSafeEqual` on Buffers.",
    },
    {
      id: "rbac-middleware",
      title: "Permission-based authorization middleware (modelled Express)",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const ROLE_PERMISSIONS = {
  viewer: ["post:read"],
  editor: ["post:read", "post:write"],
  admin: ["post:read", "post:write", "user:manage"],
};

function requirePermission(permission) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: "unauthenticated" });
    const granted = ROLE_PERMISSIONS[req.user.role] ?? []; // unknown role: no permissions
    if (!granted.includes(permission)) return res.status(403).json({ error: "forbidden" });
    next();
  };
}

// A tiny stand-in for Express's req/res/next.
function run(middleware, user) {
  const res = {
    code: 200,
    status(c) { this.code = c; return this; },
    json(body) { console.log(this.code, JSON.stringify(body)); },
  };
  middleware({ user }, res, () => console.log(200, "handler ran for", user.name));
}

const canManageUsers = requirePermission("user:manage");
run(canManageUsers, null);
run(canManageUsers, { name: "Ada", role: "editor" });
run(canManageUsers, { name: "Grace", role: "admin" });
run(canManageUsers, { name: "Eve", role: "superuser" });`,
      expectedOutput: `401 {"error":"unauthenticated"}
403 {"error":"forbidden"}
200 handler ran for Grace
403 {"error":"forbidden"}`,
      explanation: "The middleware factory checks a **permission**, not a role name, so routes stay stable when roles change. Missing identity gives 401, insufficient rights gives 403, and an unknown role falls back to an empty permission list: deny by default. In Express 5 you mount it per route: `app.delete(\"/users/:id\", requirePermission(\"user:manage\"), handler)`.",
    },
    {
      id: "scrypt-rehash",
      title: "Advanced: verify, then transparently upgrade old hashes",
      level: "advanced",
      language: "javascript",
      filename: "auth-service.mjs",
      code: `import { hashPassword, verifyPassword } from "./password.mjs";

const CURRENT = { N: 2 ** 17, r: 8, p: 1 };

function needsRehash(stored) {
  const [algo, N, r, p] = stored.split("$");
  return algo !== "scrypt" || Number(N) < CURRENT.N || Number(r) < CURRENT.r || Number(p) < CURRENT.p;
}

// A hash of a random value, computed once at startup, used when the email is unknown.
const DUMMY_HASH = await hashPassword(crypto.randomUUID());

export async function authenticate(db, email, password) {
  const user = await db.users.findByEmail(email.toLowerCase());
  const ok = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH); // same work either way
  if (!user || !ok) return null;

  if (needsRehash(user.passwordHash)) {
    // We hold the plaintext only now, so this is the one moment we can upgrade.
    await db.users.update(user.id, { passwordHash: await hashPassword(password) });
  }
  return { id: user.id, role: user.role };
}

// Legacy user stored with N=16384:
// await authenticate(db, "ada@example.com", "s3cret-pass") -> { id: 1, role: 'editor' }
// and the row now starts with "scrypt$131072$8$1$"`,
      explanation: "Because the algorithm and parameters are stored alongside each hash, you can raise the work factor at any time: existing users keep logging in with their old parameters and are silently upgraded on their next successful login. The dummy-hash branch keeps the response time the same for unknown emails, preventing timing-based account enumeration.",
    },
    {
      id: "express-session-login",
      title: "Real-world: login, session regeneration and logout in Express 5",
      level: "real-world",
      language: "javascript",
      filename: "routes/auth.mjs",
      code: `import express from "express";
import session from "express-session";
import { RedisStore } from "connect-redis";
import { createClient } from "redis";
import { authenticate } from "../auth-service.mjs";

const redis = createClient({ url: process.env.REDIS_URL });
await redis.connect();

export const router = express.Router();

router.use(session({
  store: new RedisStore({ client: redis, prefix: "sess:" }),
  name: "__Host-sid",
  secret: process.env.SESSION_SECRET,       // signs the cookie; rotate via an array of secrets
  resave: false,
  saveUninitialized: false,                 // no cookie until something is stored
  rolling: true,                            // idle timeout resets on activity
  cookie: { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 8 * 60 * 60 * 1000 },
}));

router.post("/login", async (req, res) => {
  const { email, password } = req.body ?? {};
  const user = typeof email === "string" && typeof password === "string"
    ? await authenticate(db, email, password)
    : null;
  if (!user) return res.status(401).json({ error: "Invalid email or password" });

  // New session id after login: defeats session fixation.
  await new Promise((resolve, reject) => req.session.regenerate((err) => (err ? reject(err) : resolve())));
  req.session.user = user;
  res.json({ id: user.id });
});

router.post("/logout", (req, res, next) => {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie("__Host-sid", { path: "/" }).status(204).end();
  });
});

export function requireUser(req, res, next) {
  if (!req.session.user) return res.status(401).json({ error: "unauthenticated" });
  req.user = req.session.user;
  next();
}

// POST /login with wrong password   -> 401 {"error":"Invalid email or password"}
// POST /login with right password   -> 200 {"id":1} and Set-Cookie: __Host-sid=s%3A...; Path=/; HttpOnly; Secure; SameSite=Lax
// POST /logout                      -> 204, session row deleted from Redis`,
      explanation: "`express-session` stores session data in Redis and sends only a signed, random id. `regenerate()` issues a fresh id after login, `saveUninitialized: false` avoids creating sessions (and cookies) for anonymous visitors, and `destroy()` makes logout immediate, which is the main operational advantage of sessions over long-lived tokens.",
    },
  ],

  internals: `### What scrypt actually does

scrypt first runs PBKDF2-HMAC-SHA256 once to expand the password and salt, then runs **ROMix**: it fills a large array of \`N\` blocks (each \`128 × r\` bytes) sequentially, then reads it back in a data-dependent, pseudo-random order. With N = 2^17 and r = 8 that is 128 MiB per hash. An attacker who tries to skip storing the array must recompute blocks, which costs far more time, so each guess needs real memory. GPUs have thousands of cores but limited memory per core, which kills their advantage. Argon2id (winner of the 2015 Password Hashing Competition) refines the same idea with independent tuning of memory (m), passes (t) and parallelism (p), plus side-channel resistance.

### Where the work runs in Node

\`crypto.scrypt\`, \`crypto.pbkdf2\` and the \`argon2\` package all run on **libuv's thread pool**, not the main thread, so the event loop stays responsive. But the pool has only 4 threads by default: four concurrent logins at 200 ms each saturate it, and file system and DNS work queues behind them. Size \`UV_THREADPOOL_SIZE\` for login bursts, and never use \`scryptSync\` in a request handler.

### timingSafeEqual

\`crypto.timingSafeEqual\` is implemented in C++ with a loop that ORs the XOR of every byte pair, with no early exit and no data-dependent branches, so its running time depends only on the length. That is why it requires equal-length inputs: the length is not considered secret.

### Session stores

A session store is just a key-value map from a random id to user data with a TTL. Redis is common because \`GET\` + \`EXPIRE\` are O(1) and every app instance shares it. Storing sessions in process memory (the express-session default \`MemoryStore\`) leaks memory and breaks as soon as you run more than one instance.`,

  mistakes: [
    {
      title: "Hashing passwords with a fast hash",
      explanation: "SHA-256 (even salted) is designed to be fast, so offline cracking runs at billions of guesses per second. Use a password KDF with a work factor.",
      wrong: { language: "javascript", code: `const hash = createHash("sha256").update(salt + password).digest("hex");` },
      right: { language: "javascript", code: `const hash = await scryptAsync(password, salt, 64, { N: 2 ** 17, r: 8, p: 1, maxmem: 256 * 1024 * 1024 });\n// or: await argon2.hash(password, { type: argon2.argon2id })` },
    },
    {
      title: "Comparing hashes or tokens with ===",
      explanation: "String comparison stops at the first differing character, leaking timing information. Compare fixed-length digests with `crypto.timingSafeEqual`.",
      wrong: { language: "javascript", code: `if (computed.toString("hex") === user.hash) login(user);` },
      right: { language: "javascript", code: `if (timingSafeEqual(computed, Buffer.from(user.hash, "hex"))) login(user);` },
    },
    {
      title: "Revealing whether an account exists",
      explanation: "Different messages (or noticeably different response times) for unknown users and wrong passwords let attackers build a list of valid accounts for phishing and credential stuffing.",
      wrong: { language: "javascript", code: `if (!user) return res.status(404).json({ error: "No account with that email" });\nif (!(await verify(pw, user.hash))) return res.status(401).json({ error: "Wrong password" });` },
      right: { language: "javascript", code: `const ok = await verify(pw, user?.hash ?? DUMMY_HASH);\nif (!user || !ok) return res.status(401).json({ error: "Invalid email or password" });` },
    },
    {
      title: "Checking login but not ownership (IDOR)",
      explanation: "Insecure Direct Object Reference: the route requires a logged-in user but loads any record by id. Scope queries to the current user or check ownership.",
      wrong: { language: "javascript", code: `app.get("/invoices/:id", requireUser, async (req, res) => {\n  res.json(await db.invoices.find(req.params.id));\n});` },
      right: { language: "javascript", code: `app.get("/invoices/:id", requireUser, async (req, res) => {\n  const invoice = await db.invoices.findOne({ id: req.params.id, ownerId: req.user.id });\n  if (!invoice) return res.status(404).json({ error: "Not found" });\n  res.json(invoice);\n});` },
    },
    {
      title: "Keeping the same session id after login",
      explanation: "If an attacker can set a victim's session id before login (session fixation), reusing it after login hands them an authenticated session. Always regenerate.",
    },
  ],

  bestPractices: [
    "Hash passwords with Argon2id or scrypt (bcrypt is acceptable); store algorithm, parameters and salt with each hash.",
    "Tune the work factor to ~100–250 ms on production hardware and rehash on login when you raise it.",
    "Compare secrets with `crypto.timingSafeEqual` on equal-length buffers.",
    "Use `HttpOnly`, `Secure`, `SameSite=Lax` (or `Strict`) cookies, ideally with the `__Host-` prefix; regenerate the session id on login.",
    "Return identical responses for unknown users and wrong passwords; rate limit login attempts per account and per IP.",
    "Centralise authorization in a deny-by-default policy function and check ownership on every record access.",
    "Never log passwords, hashes, session ids or tokens; redact them in your logger configuration.",
  ],

  interview: [
    {
      question: "Why should you not store passwords with SHA-256, even with a salt?",
      answer: "SHA-256 is a fast general-purpose hash; GPUs compute billions per second, so an attacker with the database can test huge dictionaries per user. A salt only prevents precomputed tables and forces per-user work. Password hashing needs a deliberately slow, tunable KDF (Argon2id, scrypt, bcrypt, or PBKDF2 with very high iterations), ideally memory-hard so GPUs and ASICs gain little.",
      level: "beginner",
    },
    {
      question: "Sessions or JWTs for a typical web app with its own backend?",
      answer: "For a first-party browser app, server-side sessions in an HttpOnly cookie are usually simpler and safer: logout and revocation are immediate, the cookie is not readable by JavaScript, and the payload cannot go stale. JWTs shine when many independent services must verify identity without a shared store, or for third-party API access; they bring revocation and storage problems you then need to solve (short expiry, refresh rotation, deny lists).",
      level: "intermediate",
    },
    {
      question: "What is session fixation and how do you prevent it?",
      answer: "The attacker gets the victim to use a session id the attacker knows (for example via a crafted link or a subdomain-set cookie). When the victim logs in, the server upgrades that same session, and the attacker now shares an authenticated session. Prevent it by issuing a new session id on login and on any privilege change (`req.session.regenerate()`), and by using host-only `__Host-` cookies.",
      level: "intermediate",
    },
    {
      question: "Where does crypto.scrypt run, and what does that mean for a login-heavy service?",
      answer: "On libuv's thread pool (4 threads by default). The main thread stays free, but concurrent hashes queue behind each other and delay fs, DNS and other crypto work. Under a login burst the pool becomes the bottleneck; you can raise UV_THREADPOOL_SIZE, scale horizontally, and rate limit logins. Never use scryptSync in request paths because it blocks the event loop.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "can-policy",
      title: "Write a deny-by-default authorization policy",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`can(user, action, post)\` for a blog. \`user\` is \`null\` (anonymous) or \`{ id, role }\` with role \`"admin" | "editor" | "author"\`. \`post\` is \`{ ownerId, published }\`. \`action\` is \`"read" | "update" | "delete"\`.

Rules:
1. Anonymous users may only \`read\` **published** posts.
2. Admins may do anything.
3. Any logged-in user may \`read\` any post.
4. Editors may \`update\` any post but not \`delete\` posts they do not own.
5. Owners may \`update\` and \`delete\` their own posts.
6. Everything else, including unknown actions, is denied.`,
      requirements: ["Return a boolean", "Deny by default", "Handle anonymous users without throwing"],
      starter: `function can(user, action, post) {
  return user?.role === "admin";
}
`,
      hints: [
        "Handle the anonymous case first, then admins, then reads.",
        "For update/delete, compute `const isOwner = post.ownerId === user.id` and combine it with the editor rule; end with `return false`.",
      ],
      tests: [
        { description: "anonymous can read published", call: `can(null, "read", { ownerId: 1, published: true })`, expected: true },
        { description: "anonymous cannot read drafts", call: `can(null, "read", { ownerId: 1, published: false })`, expected: false },
        { description: "admin can delete anything", call: `can({ id: 9, role: "admin" }, "delete", { ownerId: 1, published: true })`, expected: true },
        { description: "author can read others' drafts when logged in", call: `can({ id: 2, role: "author" }, "read", { ownerId: 1, published: false })`, expected: true },
        { description: "author can update own post", call: `can({ id: 1, role: "author" }, "update", { ownerId: 1, published: true })`, expected: true },
        { description: "author cannot update others' post", call: `can({ id: 2, role: "author" }, "update", { ownerId: 1, published: true })`, expected: false },
        { description: "editor can update others' post", call: `can({ id: 3, role: "editor" }, "update", { ownerId: 1, published: true })`, expected: true },
        { description: "editor cannot delete others' post", call: `can({ id: 3, role: "editor" }, "delete", { ownerId: 1, published: true })`, expected: false, hidden: true },
        { description: "unknown action denied", call: `can({ id: 1, role: "author" }, "publish", { ownerId: 1, published: false })`, expected: false, hidden: true },
        { description: "anonymous cannot update", call: `can(null, "update", { ownerId: 1, published: true })`, expected: false, hidden: true },
      ],
      solution: `function can(user, action, post) {
  if (!user) return action === "read" && post.published === true;
  if (user.role === "admin") return true;
  if (action === "read") return true;

  const isOwner = post.ownerId === user.id;
  if (action === "update") return isOwner || user.role === "editor";
  if (action === "delete") return isOwner;
  return false; // unknown action
}`,
      explanation: "Each rule becomes one early return, ordered from most to least general, and the function ends with an explicit deny. Because the policy is a pure function, every combination of role, ownership and action can be unit-tested, and every route calls the same logic: `if (!can(req.user, \"delete\", post)) return res.status(403)...`.",
    },
    {
      kind: "code",
      id: "needs-rehash",
      title: "Detect hashes that need upgrading",
      difficulty: "medium",
      language: "javascript",
      prompt: `Stored hashes look like \`scrypt$N$r$p$saltBase64$hashBase64\`. Write \`needsRehash(stored, policy)\` where \`policy\` is \`{ algorithm: "scrypt", N, r, p }\`.

Return \`true\` when the hash should be recomputed on the next successful login:
- the algorithm differs from \`policy.algorithm\` (e.g. a legacy \`bcrypt$...\` or \`sha256$...\` value), or
- any of N, r, p is **lower** than the policy, or
- the string is malformed (not exactly 6 \`$\`-separated parts, or N/r/p are not positive integers).

Otherwise return \`false\`.`,
      requirements: ["Parse with split(\"$\")", "Treat malformed input as needing a rehash", "Higher-than-policy parameters do not need a rehash"],
      starter: `function needsRehash(stored, policy) {
  return false;
}
`,
      hints: [
        "Split on `$`; check the part count and the algorithm first.",
        "Convert N, r and p with `Number()` and validate them with `Number.isInteger(x) && x > 0` before comparing with the policy.",
      ],
      tests: [
        { description: "current parameters", call: `needsRehash("scrypt$131072$8$1$c2FsdA==$aGFzaA==", { algorithm: "scrypt", N: 131072, r: 8, p: 1 })`, expected: false },
        { description: "weaker N", call: `needsRehash("scrypt$16384$8$1$c2FsdA==$aGFzaA==", { algorithm: "scrypt", N: 131072, r: 8, p: 1 })`, expected: true },
        { description: "legacy algorithm", call: `needsRehash("sha256$1$1$1$c2FsdA==$aGFzaA==", { algorithm: "scrypt", N: 131072, r: 8, p: 1 })`, expected: true },
        { description: "stronger than policy", call: `needsRehash("scrypt$262144$8$2$c2FsdA==$aGFzaA==", { algorithm: "scrypt", N: 131072, r: 8, p: 1 })`, expected: false, hidden: true },
        { description: "malformed", call: `needsRehash("scrypt$abc$8$1$c2FsdA==", { algorithm: "scrypt", N: 131072, r: 8, p: 1 })`, expected: true, hidden: true },
      ],
      solution: `function needsRehash(stored, policy) {
  const parts = String(stored).split("$");
  if (parts.length !== 6) return true;
  const [algorithm, ...rest] = parts;
  if (algorithm !== policy.algorithm) return true;

  const [N, r, p] = rest.slice(0, 3).map(Number);
  if (![N, r, p].every((x) => Number.isInteger(x) && x > 0)) return true;
  return N < policy.N || r < policy.r || p < policy.p;
}`,
      explanation: "Self-describing hash strings (the same idea as bcrypt's `$2b$12$...` and Argon2's PHC format `$argon2id$v=19$m=19456,t=2,p=1$...`) let a service evolve its parameters without a mass migration. Anything unparseable is treated as weak, so the safe path is the default.",
    },
  ],

  quiz: [
    {
      id: "q-401-403",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "A logged-in viewer calls `DELETE /users/7`, which requires the `user:manage` permission. Which status should the API return?",
      options: ["401", "403", "400", "500"],
      answer: 1,
      explanation: "The identity is known (authenticated) but lacks permission, so 403 Forbidden. 401 means no valid credentials were supplied.",
      optionNotes: ["401 tells the client to authenticate, which would not help here.", null, "The request is well-formed.", "Nothing failed on the server."],
    },
    {
      id: "q-httponly",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which cookie attribute stops an XSS payload from reading the session id via `document.cookie`?",
      options: ["Secure", "HttpOnly", "SameSite=Lax", "Max-Age"],
      answer: 1,
      explanation: "`HttpOnly` hides the cookie from JavaScript. `Secure` restricts it to HTTPS, `SameSite` controls cross-site sending.",
    },
    {
      id: "q-kdf",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are acceptable ways to store user passwords in 2026? (Select all that apply)",
      options: ["Argon2id with a per-user salt", "AES-256-GCM encryption with a key in an env var", "scrypt with N=2^17, r=8, p=1", "SHA-256 with a per-user salt", "bcrypt with cost 12"],
      answers: [0, 2, 4],
      explanation: "Argon2id, scrypt and bcrypt are purpose-built password hashing functions. Encryption is reversible by anyone who steals the key; salted SHA-256 is far too fast.",
    },
    {
      id: "q-timing",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`crypto.timingSafeEqual(a, b)` returns `false` when the two buffers have different lengths.",
      answer: false,
      explanation: "It **throws** a RangeError for different lengths. Compare fixed-length values such as digests, or check lengths first.",
    },
    {
      id: "q-scrypt-bug",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "`scrypt(pw, salt, 64, { N: 2 ** 17, r: 8, p: 1 }, cb)` fails with `ERR_CRYPTO_INVALID_SCRYPT_PARAMS` / memory limit exceeded. Why?",
      options: ["N must be a multiple of 10", "The salt must be a string", "N=2^17, r=8 needs 128 MiB, above the default maxmem of 32 MiB", "scrypt only supports 32-byte keys"],
      answer: 2,
      explanation: "Memory use is about 128 × N × r bytes. Pass `maxmem` larger than that (e.g. 256 MiB).",
    },
    {
      id: "q-login-msg",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Security review flags your login endpoint. It returns 404 \"no such user\" or 401 \"wrong password\". What is the fix?",
      options: ["Return 200 in both cases", "Return the same 401 message for both and do equal work (dummy hash) for unknown users", "Add a CAPTCHA only", "Hash emails before lookup"],
      answer: 1,
      explanation: "Identical responses and equal timing prevent account enumeration. CAPTCHAs and rate limits help against brute force but not against the leak itself.",
    },
  ],

  recap: [
    "Authentication proves identity (401 when missing); authorization checks permissions and ownership (403/404).",
    "Sessions keep state server-side behind a random id in an HttpOnly, Secure, SameSite cookie; regenerate it on login.",
    "Store passwords only as slow, salted, memory-hard hashes (Argon2id, scrypt, bcrypt) with parameters stored per hash.",
    "Compare secrets with `crypto.timingSafeEqual`; respond identically for unknown users and wrong passwords.",
    "Centralise authorization in a deny-by-default policy and always check record ownership.",
  ],

  flashcards: [
    { id: "fc-authn-authz", kind: "definition", front: "Authentication vs authorization?", back: "Authentication: who are you (401 if missing). Authorization: are you allowed to do this (403)." },
    { id: "fc-salt", kind: "concept", front: "What does a per-user salt prevent?", back: "Precomputed (rainbow table) attacks and cracking identical passwords at once; each hash must be attacked separately." },
    { id: "fc-owasp-params", kind: "syntax", front: "OWASP minimum for Argon2id and scrypt?", back: "Argon2id m=19 MiB, t=2, p=1. scrypt N=2^17, r=8, p=1." },
    { id: "fc-cookie-flags", kind: "concept", front: "Three essential session cookie attributes?", back: "`HttpOnly` (no JS access), `Secure` (HTTPS only), `SameSite=Lax/Strict` (not sent on cross-site subrequests)." },
    { id: "fc-idor", kind: "mistake", front: "What is IDOR?", back: "Insecure Direct Object Reference: loading a record by id without checking that the current user may access it." },
  ],

  references: [
    { label: "Node.js API: crypto.scrypt", url: "https://nodejs.org/api/crypto.html#cryptoscryptpassword-salt-keylen-options-callback" },
    { label: "Node.js API: crypto.timingSafeEqual", url: "https://nodejs.org/api/crypto.html#cryptotimingsafeequala-b" },
    { label: "OWASP Password Storage Cheat Sheet", url: "https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html" },
    { label: "OWASP Session Management Cheat Sheet", url: "https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html" },
    { label: "MDN: Set-Cookie", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie" },
  ],
};

export default authenticationAndPasswordHashing;
