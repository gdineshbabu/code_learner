import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Authentication with sessions and JWT                            */
/* -------------------------------------------------------------------------- */

const authenticationSessionsAndJwt: Lesson = {
  slug: "authentication-sessions-and-jwt",
  title: "Authentication: Password Hashing, Sessions and JWTs",
  level: "advanced",
  minutes: 40,
  summary: "Store passwords safely, authenticate users with server-side sessions or signed JWTs, and choose between them based on revocation, scaling and client needs.",
  objectives: [
    "Hash and verify passwords with a slow, salted algorithm",
    "Implement cookie-based sessions with express-session and secure cookie flags",
    "Issue and verify JWT access tokens correctly (algorithm, expiry, issuer, audience)",
    "Compare sessions and JWTs and design refresh-token rotation",
    "Write authentication and role-based authorization middleware",
  ],
  keyConcepts: ["Authentication vs authorization", "Password hashing (argon2id/bcrypt)", "Session ID cookie", "HttpOnly / Secure / SameSite", "Session fixation", "JWT (header.payload.signature)", "Access and refresh tokens", "Revocation"],

  what: `**Authentication** answers *who is making this request?* **Authorization** answers *are they allowed to do this?* In Express, both are implemented as middleware that runs before your route handlers.

After a user proves their identity (usually with a password), the server must recognise them on later requests, because HTTP is stateless. Two mainstream approaches:

- **Server-side sessions**: the server stores session data (in Redis or a database) and gives the browser an opaque, random **session ID** in a cookie.
- **Tokens (JWT)**: the server gives the client a **signed** JSON Web Token containing claims (\`sub\`, \`exp\`, roles). The server verifies the signature on each request without a lookup.`,

  why: `Getting authentication wrong is one of the most damaging mistakes an API can make (OWASP API Top 10: *Broken Authentication*). Common failures:

- Passwords stored with fast hashes (MD5, SHA-256) are cracked in bulk after a breach.
- Cookies without \`HttpOnly\`/\`Secure\`/\`SameSite\` are stolen by XSS or sent cross-site (CSRF).
- JWTs verified without pinning the algorithm, or never expiring, let attackers forge or replay tokens indefinitely.
- Long-lived tokens cannot be revoked when a user logs out or an account is compromised.

Understanding the mechanics lets you choose the right approach and configure it safely.`,

  how: `**Password storage.** On signup, hash the password with a deliberately slow, memory-hard function (**argon2id** preferred, **bcrypt** acceptable) with a random per-user salt (included in the hash string). On login, recompute and compare; the library does a constant-time comparison.

**Sessions.** On login, \`express-session\` creates a random session ID, stores \`{ userId }\` in the session store, and sets \`Set-Cookie: sid=<id>; HttpOnly; Secure; SameSite=Lax\`. On each request the middleware reads the cookie, verifies its signature (HMAC with your secret), loads the session from the store, and exposes \`req.session\`. Logout destroys the store entry, which immediately invalidates the session.

**JWT.** A JWT is \`base64url(header).base64url(payload).base64url(signature)\`. The server signs \`header.payload\` with HMAC (HS256) or a private key (RS256/ES256/EdDSA). On each request, middleware reads \`Authorization: Bearer <token>\`, verifies the signature using an **expected algorithm**, then checks \`exp\`, \`nbf\`, \`iss\` and \`aud\`. Valid claims become \`res.locals.user\`. The payload is **encoded, not encrypted**: anyone can read it.`,

  subtopics: [
    {
      title: "Hashing passwords",
      body: `Use a password hashing function designed to be slow: **argon2id** (\`argon2\` package; OWASP recommends at least 19 MiB memory, 2 iterations) or **bcrypt** (cost ≥ 10; note bcrypt only uses the first 72 bytes). Never use plain SHA/MD5, never encrypt passwords reversibly, and never log them. Enforce a maximum length (e.g. 128) to bound hashing cost.

To avoid revealing which emails exist, return the same error for "unknown email" and "wrong password", and consider hashing against a dummy hash when the user is missing so response times match.`,
      code: {
        language: "javascript",
        code: `import argon2 from "argon2";

export async function hashPassword(plain) {
  return argon2.hash(plain, { type: argon2.argon2id }); // "$argon2id$v=19$m=65536,t=3,p=4$<salt>$<hash>"
}

export async function verifyPassword(hash, plain) {
  return argon2.verify(hash, plain); // constant-time comparison inside
}`,
      },
    },
    {
      title: "Sessions with express-session",
      body: `The default \`MemoryStore\` leaks memory and doesn't work across multiple instances; use a store such as \`connect-redis\` in production. Important options: \`secret\` (array for rotation), \`resave: false\`, \`saveUninitialized: false\` (don't create sessions for anonymous visitors), \`rolling\`, and \`cookie: { httpOnly: true, secure: true, sameSite: "lax", maxAge }\`.

Call \`req.session.regenerate()\` **at login** to issue a new session ID. Otherwise an attacker who planted a known session ID in the victim's browser (**session fixation**) would share the authenticated session.`,
      code: {
        language: "javascript",
        code: `import session from "express-session";
import { RedisStore } from "connect-redis";

app.set("trust proxy", 1); // needed for secure cookies behind TLS-terminating proxy
app.use(session({
  store: new RedisStore({ client: redis }),
  name: "sid",
  secret: [config.SESSION_SECRET, config.SESSION_SECRET_OLD],
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, secure: true, sameSite: "lax", maxAge: 1000 * 60 * 60 * 8 },
}));

app.post("/login", validate({ body: Login }), async (req, res, next) => {
  const user = await auth.verifyCredentials(res.locals.valid.body);
  if (!user) return res.status(401).json({ error: "Invalid email or password" });
  req.session.regenerate((err) => {
    if (err) return next(err);
    req.session.userId = user.id;
    res.json({ id: user.id });
  });
});

app.post("/logout", (req, res, next) => {
  req.session.destroy((err) => (err ? next(err) : res.clearCookie("sid").sendStatus(204)));
});`,
      },
    },
    {
      title: "Cookie flags",
      body: `| Flag | Protects against |
|---|---|
| \`HttpOnly\` | JavaScript (and therefore XSS) reading the cookie |
| \`Secure\` | Sending the cookie over plain HTTP |
| \`SameSite=Lax\` | Cookie sent on cross-site subrequests and POSTs (CSRF); still sent on top-level GET navigations |
| \`SameSite=Strict\` | Any cross-site sending, at the cost of UX when following links |
| \`SameSite=None; Secure\` | Required for legitimate cross-site cookies (embedded apps) |
| \`__Host-\` prefix | Cookie must be Secure, path \`/\`, no Domain: prevents subdomain overwrites |

\`SameSite=Lax\` is a strong CSRF mitigation for modern browsers, but if you accept state-changing requests with cookies from forms, add CSRF tokens too (see *Security hardening*).`,
    },
    {
      title: "Verifying JWTs correctly",
      body: `Use a maintained library (\`jose\` or \`jsonwebtoken\`) and always:

- **Pin the algorithm(s)**: \`algorithms: ["RS256"]\`. Historic attacks used \`alg: "none"\` or switched RS256 to HS256 using the public key as the HMAC secret.
- Require and check \`exp\` (short, e.g. 5–15 minutes for access tokens), \`iss\` and \`aud\`.
- Fetch public keys from the issuer's **JWKS** endpoint (with caching) when tokens come from an identity provider.
- Keep payloads small and non-sensitive: the payload is only base64url-encoded.`,
      code: {
        language: "javascript",
        code: `import { createRemoteJWKSet, jwtVerify } from "jose";

const JWKS = createRemoteJWKSet(new URL("https://auth.example.com/.well-known/jwks.json"));

export async function authenticate(req, res, next) {
  const header = req.get("authorization") ?? "";
  const [scheme, token] = header.split(" ");
  if (scheme !== "Bearer" || !token) return res.status(401).set("WWW-Authenticate", "Bearer").json({ error: "Missing token" });
  try {
    const { payload } = await jwtVerify(token, JWKS, {
      algorithms: ["RS256"],
      issuer: "https://auth.example.com/",
      audience: "orders-api",
    });
    res.locals.user = { id: payload.sub, roles: payload.roles ?? [] };
    next();
  } catch {
    res.status(401).set("WWW-Authenticate", 'Bearer error="invalid_token"').json({ error: "Invalid token" });
  }
}`,
      },
    },
    {
      title: "Sessions vs JWTs, refresh tokens and revocation",
      body: `| | Server-side sessions | Stateless JWT access tokens |
|---|---|---|
| State | Store lookup per request | Signature check, no lookup |
| Revocation | Delete the session: immediate | Hard until \`exp\`; needs a denylist or short expiry |
| Size | Small cookie | Larger header (claims + signature) |
| Best for | Browser apps on your own domain | Service-to-service, mobile clients, third-party APIs, many services trusting one issuer |
| CSRF | Must consider (cookies sent automatically) | Not applicable for \`Authorization\` headers |
| XSS exposure | HttpOnly cookie unreadable by JS | Token in \`localStorage\` is readable by injected scripts |

The common hybrid: **short-lived access tokens** (minutes) plus a **refresh token** stored in an HttpOnly cookie or secure storage. Refresh tokens are **opaque and stored server-side** so they can be revoked, and are **rotated** on every use: if an old refresh token is presented again, treat it as theft and revoke the whole token family.

For browser-only apps served from your domain, plain sessions are usually simpler and safer than JWTs.`,
    },
  ],

  syntax: {
    body: "Authentication middleware establishes identity; authorization middleware checks permissions. Both run before handlers.",
    code: {
      language: "javascript",
      code: `// identity (session or JWT) -> res.locals.user
app.use(authenticate);

// authorization guards
const requireAuth = (req, res, next) =>
  res.locals.user ? next() : res.status(401).json({ error: "Authentication required" });

const requireRole = (...roles) => (req, res, next) =>
  roles.some((r) => res.locals.user?.roles.includes(r)) ? next() : res.status(403).json({ error: "Forbidden" });

app.get("/admin/reports", requireAuth, requireRole("admin"), listReports);`,
    },
  },

  examples: [
    {
      id: "jwt-decode",
      title: "A JWT is just base64url JSON plus a signature",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const b64url = (obj) => btoa(JSON.stringify(obj)).replace(/=+$/, "").replace(/\\+/g, "-").replace(/\\//g, "_");
const decodePart = (part) => JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/")));

const header = { alg: "HS256", typ: "JWT" };
const payload = { sub: "user_42", roles: ["editor"], iat: 1767225600, exp: 1767226500 };
const token = b64url(header) + "." + b64url(payload) + ".signature-goes-here";

console.log(token.split(".").length, "parts");
const [h, p] = token.split(".");
console.log(decodePart(h));
console.log(decodePart(p));
console.log("lifetime (s):", payload.exp - payload.iat);`,
      expectedOutput: `3 parts
{ alg: 'HS256', typ: 'JWT' }
{ sub: 'user_42', roles: [ 'editor' ], iat: 1767225600, exp: 1767226500 }
lifetime (s): 900`,
      explanation: "Anyone holding the token can decode the header and payload; no key is needed. Security comes **only** from verifying the signature with the expected algorithm and key. Never put secrets or personal data you wouldn't show the user into a JWT payload.",
    },
    {
      id: "claims-check",
      title: "Validating claims after the signature check",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function checkClaims(payload, { now, issuer, audience, clockToleranceSec = 30 }) {
  if (typeof payload.exp !== "number") return "missing exp";
  if (now >= payload.exp + clockToleranceSec) return "token expired";
  if (payload.nbf !== undefined && now < payload.nbf - clockToleranceSec) return "token not yet valid";
  if (payload.iss !== issuer) return "wrong issuer";
  const aud = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!aud.includes(audience)) return "wrong audience";
  return "ok";
}

const opts = { now: 1_000, issuer: "https://auth.example.com/", audience: "orders-api" };
const base = { sub: "u1", iss: "https://auth.example.com/", aud: "orders-api", exp: 1_600 };

console.log(checkClaims(base, opts));
console.log(checkClaims({ ...base, exp: 900 }, opts));
console.log(checkClaims({ ...base, exp: 980 }, opts));
console.log(checkClaims({ ...base, aud: ["billing-api"] }, opts));
console.log(checkClaims({ ...base, exp: undefined }, opts));`,
      expectedOutput: `ok
token expired
ok
wrong audience
missing exp`,
      explanation: "Libraries like `jose` perform these checks after verifying the signature. The audience check stops a token issued for *another* API (signed by the same identity provider) from being replayed against yours. A small clock tolerance absorbs clock skew between servers: here a token that expired 20 seconds ago is still accepted.",
    },
    {
      id: "session-store",
      title: "How a session store works",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function createSessionStore() {
  const sessions = new Map();
  let counter = 0;
  const newId = () => "sid_" + (++counter); // real stores use 128+ bits of crypto randomness
  return {
    create(data) { const id = newId(); sessions.set(id, { ...data }); return id; },
    get(id) { return sessions.get(id) ?? null; },
    regenerate(oldId) {
      const data = sessions.get(oldId) ?? {};
      sessions.delete(oldId);
      return this.create(data);
    },
    destroy(id) { sessions.delete(id); },
  };
}

const store = createSessionStore();
// Attacker obtains an anonymous session id and plants it in the victim's browser
const planted = store.create({ cart: [] });

// Victim logs in. Without regenerate, the planted id becomes authenticated:
store.get(planted).userId = "victim";
console.log("fixation without regenerate:", store.get(planted));

// With regenerate at login, the planted id dies:
const store2 = createSessionStore();
const planted2 = store2.create({ cart: [] });
const fresh = store2.regenerate(planted2);
store2.get(fresh).userId = "victim";
console.log("attacker's id after regenerate:", store2.get(planted2));
console.log("victim's new session:", store2.get(fresh));

store2.destroy(fresh);
console.log("after logout:", store2.get(fresh));`,
      expectedOutput: `fixation without regenerate: { cart: [], userId: 'victim' }
attacker's id after regenerate: null
victim's new session: { cart: [], userId: 'victim' }
after logout: null`,
      explanation: "Server-side sessions make logout and revocation trivial: delete the record. Regenerating the ID at login (and on privilege changes) defeats session fixation, because any ID known before authentication stops working.",
    },
    {
      id: "refresh-rotation",
      title: "Real-world: refresh-token rotation with reuse detection (server code)",
      level: "real-world",
      language: "javascript",
      code: `app.post("/auth/refresh", async (req, res) => {
  const presented = req.cookies.refresh_token;
  if (!presented) return res.sendStatus(401);

  const record = await refreshTokens.findByHash(sha256(presented));
  if (!record) return res.sendStatus(401);

  if (record.usedAt) {
    // A rotated token was replayed: assume theft, revoke the whole family
    await refreshTokens.revokeFamily(record.familyId);
    return res.sendStatus(401);
  }
  if (record.expiresAt < Date.now()) return res.sendStatus(401);

  await refreshTokens.markUsed(record.id);
  const next = randomToken(); // 256-bit opaque value
  await refreshTokens.insert({ hash: sha256(next), userId: record.userId, familyId: record.familyId, expiresAt: Date.now() + 30 * DAY });

  res.cookie("refresh_token", next, { httpOnly: true, secure: true, sameSite: "strict", path: "/auth/refresh", maxAge: 30 * DAY });
  res.json({ accessToken: await signAccessToken({ sub: record.userId }, { expiresIn: "10m" }) });
});`,
      explanation: "Access tokens are short-lived JWTs; refresh tokens are opaque, stored **hashed** server-side, scoped to one path, and rotated on every use. Reuse of an already-used refresh token signals theft and revokes every token descended from the same login.",
    },
  ],

  internals: `### Cookie signing in express-session

The cookie value is \`s:<sessionId>.<hmac>\`, where the HMAC-SHA256 is computed over the ID with your \`secret\` (via \`cookie-signature\`). Signing does not hide the ID; it prevents clients from inventing IDs that the store would accept. When \`secret\` is an array, the first element signs new cookies and all elements are tried for verification, enabling secret rotation.

### JWT verification steps

1. Split into three parts; base64url-decode header and payload.
2. Reject if \`header.alg\` is not in the allowed list (prevents \`none\` and algorithm confusion).
3. Select the key (by \`kid\` from JWKS for asymmetric keys).
4. Recompute/verify the signature over the exact bytes \`base64url(header) + "." + base64url(payload)\` (HMAC compare in constant time, or RSA/ECDSA/EdDSA verify).
5. Validate registered claims: \`exp\`, \`nbf\`, \`iat\`, \`iss\`, \`aud\`, with small clock tolerance.

### Why password hashes are slow

An attacker who steals the users table can try billions of SHA-256 guesses per second on GPUs. argon2id and bcrypt are tunable to take tens to hundreds of milliseconds and (for argon2) significant memory per guess, which makes GPU and ASIC cracking far more expensive. Unique salts defeat precomputed rainbow tables and ensure identical passwords hash differently.`,

  mistakes: [
    {
      title: "Not pinning the JWT algorithm",
      explanation: "Accepting whatever `alg` the token header claims enables `none` tokens or RS256→HS256 confusion attacks.",
      wrong: { language: "javascript", code: `const payload = jwt.verify(token, publicKey); // algorithm taken from the token` },
      right: { language: "javascript", code: `const payload = jwt.verify(token, publicKey, { algorithms: ["RS256"], issuer, audience });` },
    },
    {
      title: "Storing tokens in localStorage",
      explanation: "Any XSS can read localStorage and exfiltrate long-lived tokens. Prefer HttpOnly cookies for browser apps (with CSRF protection), or keep access tokens in memory only.",
      wrong: { language: "javascript", code: `localStorage.setItem("token", refreshToken);` },
      right: { language: "javascript", code: `res.cookie("refresh_token", token, { httpOnly: true, secure: true, sameSite: "strict", path: "/auth/refresh" });` },
    },
    {
      title: "Fast hashes for passwords",
      explanation: "SHA-256 or MD5 (even salted) can be brute-forced at enormous rates.",
      wrong: { language: "javascript", code: `const hash = createHash("sha256").update(password).digest("hex");` },
      right: { language: "javascript", code: `const hash = await argon2.hash(password, { type: argon2.argon2id });` },
    },
    {
      title: "Forgetting session regeneration at login",
      explanation: "Keeping the pre-login session ID enables session fixation. Call `req.session.regenerate()` when authentication state changes.",
    },
    {
      title: "Confusing 401 and 403",
      explanation: "401 means *not authenticated* (send `WWW-Authenticate`); 403 means *authenticated but not allowed*. Returning 403 for a missing token confuses clients that would otherwise refresh and retry.",
    },
  ],

  bestPractices: [
    "Hash passwords with argon2id (or bcrypt) and enforce a maximum password length.",
    "Prefer server-side sessions with HttpOnly, Secure, SameSite cookies for first-party browser apps.",
    "For JWTs: short expiry, pinned algorithms, validated iss/aud, keys from JWKS, no sensitive data in payloads.",
    "Use opaque, rotated, server-stored refresh tokens with reuse detection.",
    "Keep authentication (who) and authorization (what) as separate middleware; enforce authorization on every resource access, including ownership checks.",
    "Rate-limit login and refresh endpoints and return identical errors for unknown user and wrong password.",
  ],

  interview: [
    {
      question: "Sessions or JWT: how do you choose?",
      answer: "Sessions store state server-side and give the client an opaque cookie: easy revocation, small cookies, ideal for first-party browser apps. JWTs carry signed claims verifiable without a lookup: good for distributed services, mobile and third-party clients, but revocation requires short expiry plus refresh tokens or denylists. Many systems combine short-lived JWT access tokens with revocable server-side refresh tokens.",
      level: "intermediate",
    },
    {
      question: "How do you revoke a JWT before it expires?",
      answer: "You can't make the token itself invalid; you either keep access tokens very short-lived and revoke the refresh token, maintain a denylist of `jti` values checked on each request (reintroducing state), or bump a per-user token version claim checked against the database. Choosing short expiry is the most common.",
      level: "advanced",
    },
    {
      question: "What is session fixation and how do you prevent it?",
      answer: "An attacker makes the victim use a session ID the attacker knows; after the victim logs in, the attacker shares the authenticated session. Prevent it by regenerating the session ID at login and privilege changes, and by not accepting session IDs from URLs.",
      level: "intermediate",
    },
    {
      question: "Why is bcrypt/argon2 preferred over SHA-256 for passwords?",
      answer: "They are intentionally slow and salted (argon2 is also memory-hard), with a tunable cost. That turns an offline cracking attack from billions of guesses per second into thousands, while a single login stays fast enough.",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "bearer-auth",
      title: "Bearer token middleware with claim checks",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`authenticate(headers, now)\` that returns a result object (no Express needed).

- Read \`headers.authorization\`. It must be \`"Bearer <token>"\` (scheme case-insensitive). Otherwise return \`{ status: 401, error: "missing_token" }\`.
- The token has three dot-separated parts. Decode the **payload** (second part, base64url JSON; use \`atob\` after replacing \`-\`→\`+\` and \`_\`→\`/\`). If decoding fails, return \`{ status: 401, error: "invalid_token" }\`.
- Assume the signature was already verified. Check claims: \`iss === "https://id.example.com"\`, \`aud === "api"\`, and \`now < exp\`. Any failure → \`{ status: 401, error: "invalid_token" }\`.
- On success return \`{ status: 200, user: { id: sub, roles } }\` (\`roles\` defaults to \`[]\`).`,
      requirements: ["Parse the Authorization header", "Decode base64url payload", "Validate iss/aud/exp"],
      input: `authenticate({ authorization: "Bearer " + makeToken({ sub: "u1", iss: "https://id.example.com", aud: "api", exp: 200 }) }, 100)`,
      expectedOutput: `{ status: 200, user: { id: "u1", roles: [] } }`,
      starter: `// Helper used by the tests (you may use it too)
function makeToken(payload) {
  const enc = (o) => btoa(JSON.stringify(o)).replace(/=+$/, "").replace(/\\+/g, "-").replace(/\\//g, "_");
  return enc({ alg: "RS256", typ: "JWT" }) + "." + enc(payload) + ".sig";
}

function authenticate(headers, now) {
  return { status: 401, error: "missing_token" };
}
`,
      hints: [
        "`const [scheme, token] = (headers.authorization ?? \"\").split(\" \")` and compare `scheme.toLowerCase()` with `\"bearer\"`.",
        "Wrap decoding in try/catch: `JSON.parse(atob(part.replace(/-/g, \"+\").replace(/_/g, \"/\")))`.",
        "Check `token.split(\".\").length === 3` before decoding.",
      ],
      tests: [
        { description: "valid token", call: `authenticate({ authorization: "Bearer " + makeToken({ sub: "u1", iss: "https://id.example.com", aud: "api", exp: 200 }) }, 100)`, expected: { status: 200, user: { id: "u1", roles: [] } } },
        { description: "roles are passed through", call: `authenticate({ authorization: "bearer " + makeToken({ sub: "u2", roles: ["admin"], iss: "https://id.example.com", aud: "api", exp: 200 }) }, 100)`, expected: { status: 200, user: { id: "u2", roles: ["admin"] } } },
        { description: "missing header", call: `authenticate({}, 100)`, expected: { status: 401, error: "missing_token" } },
        { description: "expired", call: `authenticate({ authorization: "Bearer " + makeToken({ sub: "u1", iss: "https://id.example.com", aud: "api", exp: 100 }) }, 100)`, expected: { status: 401, error: "invalid_token" } },
        { description: "wrong audience", call: `authenticate({ authorization: "Bearer " + makeToken({ sub: "u1", iss: "https://id.example.com", aud: "billing", exp: 200 }) }, 100)`, expected: { status: 401, error: "invalid_token" }, hidden: true },
        { description: "garbage token", call: `authenticate({ authorization: "Bearer not.a-token!!.x" }, 100)`, expected: { status: 401, error: "invalid_token" }, hidden: true },
      ],
      solution: `function makeToken(payload) {
  const enc = (o) => btoa(JSON.stringify(o)).replace(/=+$/, "").replace(/\\+/g, "-").replace(/\\//g, "_");
  return enc({ alg: "RS256", typ: "JWT" }) + "." + enc(payload) + ".sig";
}

function authenticate(headers, now) {
  const [scheme, token] = (headers.authorization ?? "").split(" ");
  if (!scheme || scheme.toLowerCase() !== "bearer" || !token) return { status: 401, error: "missing_token" };
  const invalid = { status: 401, error: "invalid_token" };
  const parts = token.split(".");
  if (parts.length !== 3) return invalid;
  let payload;
  try {
    payload = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
  } catch {
    return invalid;
  }
  if (payload.iss !== "https://id.example.com") return invalid;
  if (payload.aud !== "api") return invalid;
  if (typeof payload.exp !== "number" || now >= payload.exp) return invalid;
  return { status: 200, user: { id: payload.sub, roles: payload.roles ?? [] } };
}`,
      explanation: "Real middleware would call `jwtVerify` (signature + claims) instead of decoding by hand, but the flow is identical: parse the header, reject malformed tokens with a uniform 401, validate issuer/audience/expiry, and expose a minimal user object to handlers.",
    },
    {
      kind: "code",
      id: "authorize-owner",
      title: "Role and ownership authorization",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`canEditDocument(user, doc)\` returning \`200\`, \`401\` or \`403\`:

- \`user\` is \`null\` → 401.
- Users with role \`"admin"\` can edit anything → 200.
- Users with role \`"editor"\` can edit documents where \`doc.ownerId === user.id\` → 200.
- Everyone else → 403.`,
      requirements: ["401 for anonymous", "Admins bypass ownership", "Editors only for their own documents"],
      input: `canEditDocument({ id: "u1", roles: ["editor"] }, { ownerId: "u2" })`,
      expectedOutput: `403`,
      starter: `function canEditDocument(user, doc) {
  return 200;
}
`,
      hints: ["Check authentication first.", "`user.roles.includes(\"admin\")`, then the editor + owner condition."],
      tests: [
        { description: "anonymous", call: `canEditDocument(null, { ownerId: "u1" })`, expected: 401 },
        { description: "admin edits anything", call: `canEditDocument({ id: "a", roles: ["admin"] }, { ownerId: "u2" })`, expected: 200 },
        { description: "editor edits own", call: `canEditDocument({ id: "u1", roles: ["editor"] }, { ownerId: "u1" })`, expected: 200 },
        { description: "editor cannot edit others", call: `canEditDocument({ id: "u1", roles: ["editor"] }, { ownerId: "u2" })`, expected: 403 },
        { description: "owner without editor role", call: `canEditDocument({ id: "u1", roles: ["viewer"] }, { ownerId: "u1" })`, expected: 403, hidden: true },
      ],
      solution: `function canEditDocument(user, doc) {
  if (!user) return 401;
  if (user.roles.includes("admin")) return 200;
  if (user.roles.includes("editor") && doc.ownerId === user.id) return 200;
  return 403;
}`,
      explanation: "Role checks alone are not enough: an editor must not edit someone else's document (Broken Object Level Authorization, OWASP API1). Combine role checks with ownership checks against the loaded resource.",
    },
  ],

  quiz: [
    {
      id: "q-jwt-encrypted",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "The payload of a standard signed JWT (JWS) is encrypted and cannot be read without the key.",
      answer: false,
      explanation: "It is base64url-encoded. The signature only guarantees integrity. Encrypted JWTs (JWE) exist but are a different format.",
    },
    {
      id: "q-cookie-flags",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which cookie attributes should a session cookie in production have? (Select all that apply)",
      options: ["HttpOnly", "Secure", "SameSite=Lax (or Strict)", "Domain set to the parent domain for sharing"],
      answers: [0, 1, 2],
      explanation: "HttpOnly blocks JS access, Secure requires HTTPS, SameSite mitigates CSRF. Widening Domain unnecessarily exposes the cookie to every subdomain.",
    },
    {
      id: "q-regenerate",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which call prevents session fixation in express-session?",
      options: ["`req.session.save()` before login", "`req.session.regenerate()` at login", "`req.session.touch()`", "Setting `resave: true`"],
      answer: 1,
      explanation: "Regenerating issues a new session ID after authentication, invalidating any ID the attacker knew.",
    },
    {
      id: "q-revocation",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A user reports a stolen laptop. With 24-hour JWT access tokens and no server-side state, what can you do immediately?",
      options: ["Delete the token from the server", "Nothing that invalidates the token until it expires, unless you add a denylist or rotate signing keys", "Change the user's password, which invalidates the JWT automatically", "Send a 401 to the laptop"],
      answer: 1,
      explanation: "Stateless tokens remain valid until `exp`. This is why access tokens should be short-lived and refresh tokens revocable.",
    },
    {
      id: "q-401-403",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "A logged-in user without the admin role calls `DELETE /admin/users/7`. Which status is correct?",
      options: ["400", "401", "403", "404"],
      answer: 2,
      optionNotes: ["The request is well-formed.", "The user *is* authenticated.", null, "Acceptable only if you deliberately hide the resource's existence."],
      explanation: "403 Forbidden: identity is known but lacks permission.",
    },
    {
      id: "q-alg",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which `jsonwebtoken.verify` option should always be set to prevent algorithm confusion attacks?",
      accepted: ["algorithms"],
      explanation: "`{ algorithms: [\"RS256\"] }` pins the accepted algorithm(s).",
    },
  ],

  recap: [
    "Authentication establishes identity; authorization decides access. Both are middleware before handlers.",
    "Hash passwords with argon2id/bcrypt; never fast hashes.",
    "Sessions: opaque ID in an HttpOnly, Secure, SameSite cookie; state in Redis; regenerate at login; destroy at logout.",
    "JWTs: signed, not encrypted; pin algorithms; check exp/iss/aud; keep them short-lived.",
    "Refresh tokens should be opaque, stored hashed server-side, rotated, with reuse detection.",
  ],

  flashcards: [
    { id: "fc-authn-authz", kind: "definition", front: "Authentication vs authorization?", back: "AuthN: who are you? AuthZ: what may you do?" },
    { id: "fc-jwt-parts", kind: "concept", front: "Three parts of a JWT?", back: "base64url(header) . base64url(payload) . signature" },
    { id: "fc-fixation", kind: "mistake", front: "Fix for session fixation?", back: "Regenerate the session ID at login (`req.session.regenerate`)." },
    { id: "fc-pwd", kind: "interview", front: "Recommended password hash?", back: "argon2id (or bcrypt with cost ≥ 10), with per-user salts and a max length." },
    { id: "fc-refresh", kind: "concept", front: "Refresh token rotation?", back: "Each refresh issues a new refresh token and invalidates the old one; reuse of an old token revokes the family." },
  ],

  references: [
    { label: "OWASP: Password Storage Cheat Sheet", url: "https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html" },
    { label: "OWASP: Session Management Cheat Sheet", url: "https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html" },
    { label: "RFC 7519: JSON Web Token", url: "https://www.rfc-editor.org/rfc/rfc7519" },
    { label: "RFC 8725: JWT Best Current Practices", url: "https://www.rfc-editor.org/rfc/rfc8725" },
    { label: "express-session", url: "https://expressjs.com/en/resources/middleware/session.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Security hardening                                               */
/* -------------------------------------------------------------------------- */

const securityHardening: Lesson = {
  slug: "security-hardening",
  title: "Security Hardening: Helmet, CORS, Rate Limiting and Input Sanitisation",
  level: "advanced",
  minutes: 40,
  summary: "Harden an Express app with security headers, a correct CORS policy, rate limiting, body limits, CSRF defences and injection-safe input handling.",
  objectives: [
    "Add security headers with helmet and configure a Content Security Policy",
    "Configure CORS with an origin allowlist and understand preflight requests",
    "Rate-limit endpoints correctly behind a proxy",
    "Prevent injection, prototype pollution and resource exhaustion from untrusted input",
  ],
  keyConcepts: ["Security headers", "Content-Security-Policy", "Same-origin policy", "CORS preflight", "Rate limiting", "trust proxy", "Injection", "Prototype pollution", "CSRF"],

  what: `**Hardening** is a set of defensive configurations that reduce what an attacker can do even when other bugs exist. For an Express app the core layers are:

- **Security headers** (via \`helmet\`) that instruct browsers to block framing, MIME sniffing, mixed content and unauthorised scripts.
- **CORS** (via \`cors\`) that tells browsers which *other origins* may read your API's responses.
- **Rate limiting** (via \`express-rate-limit\`) that caps how many requests a client can make.
- **Input hardening**: body size limits, schema validation, parameterised queries, and defences against prototype pollution and NoSQL operator injection.

These map directly onto the OWASP Top 10 and OWASP API Security Top 10.`,

  why: `An unhardened Express app is exposed to:

- **Clickjacking and XSS amplification**: no CSP or frame protection lets injected scripts run and your pages be framed.
- **Credential stuffing and brute force** against login endpoints with no rate limits.
- **Data theft via misconfigured CORS**: reflecting any \`Origin\` with \`Access-Control-Allow-Credentials: true\` lets any website read authenticated responses.
- **Denial of service**: huge JSON bodies, deeply nested objects or expensive regexes tie up the single event-loop thread.
- **Injection**: string-concatenated SQL, \`{ "$gt": "" }\` in MongoDB filters, and \`__proto__\` keys merged into objects.

Each takes a few lines of configuration to prevent, but only if you know they exist.`,

  how: `- **helmet()** is a bundle of small middleware that set response headers: \`Content-Security-Policy\`, \`Strict-Transport-Security\`, \`X-Content-Type-Options: nosniff\`, \`X-Frame-Options: SAMEORIGIN\` (plus CSP \`frame-ancestors\`), \`Referrer-Policy: no-referrer\`, \`Cross-Origin-Opener-Policy\`, and removes \`X-Powered-By\`.
- **CORS**: browsers enforce the same-origin policy. For cross-origin requests they send \`Origin\`; for "non-simple" requests (e.g. \`PUT\`, JSON content type, custom headers) they first send an **OPTIONS preflight**. The server answers with \`Access-Control-Allow-Origin\`, \`-Methods\`, \`-Headers\`, \`-Credentials\` and \`-Max-Age\`; the browser then allows or blocks the response. CORS is enforced **by browsers only**: it does not protect against curl or servers.
- **Rate limiting** counts requests per key (IP, user ID, API key) in a window, stored in memory or Redis. Over the limit, it responds **429 Too Many Requests** with \`Retry-After\`/\`RateLimit\` headers. Behind a proxy, \`req.ip\` must come from \`X-Forwarded-For\` via \`trust proxy\`, or every client shares the proxy's IP.
- **Input hardening** bounds and types every input before it reaches queries, merges or regexes.`,

  subtopics: [
    {
      title: "helmet and Content Security Policy",
      body: `\`app.use(helmet())\` provides good defaults. The most valuable and most app-specific header is **CSP**: it lists where scripts, styles, images and connections may come from. A strict policy with per-request **nonces** blocks injected inline scripts even if an XSS bug exists. Start with \`Content-Security-Policy-Report-Only\` to find violations before enforcing.

For pure JSON APIs, a minimal \`default-src 'none'; frame-ancestors 'none'\` is appropriate because nothing should execute in a browser context. \`Strict-Transport-Security\` should only be enabled when the whole domain (and subdomains, if included) is served over HTTPS.`,
      code: {
        language: "javascript",
        code: `app.use((req, res, next) => { res.locals.nonce = crypto.randomUUID(); next(); });
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", (req, res) => \`'nonce-\${res.locals.nonce}'\`],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
      upgradeInsecureRequests: [],
    },
  },
  strictTransportSecurity: { maxAge: 63072000, includeSubDomains: true, preload: true },
}));`,
      },
    },
    {
      title: "CORS done right",
      body: `Configure an explicit **allowlist** of origins. Never combine \`credentials: true\` with a reflected or wildcard origin. Add \`Vary: Origin\` when the response differs by origin (the \`cors\` package does this) so caches don't serve one origin's CORS headers to another. Cache preflights with \`maxAge\` to reduce OPTIONS traffic.

CORS is about letting *browsers* read responses; it is **not** authentication or CSRF protection. A form POST from another site can still reach your server (it is a "simple" request); CORS only stops the attacker's page from reading the response.`,
      code: {
        language: "javascript",
        code: `import cors from "cors";

const allowlist = new Set(["https://app.example.com", "https://admin.example.com"]);
app.use("/api", cors({
  origin: (origin, cb) => cb(null, !origin || allowlist.has(origin)), // !origin: same-origin or non-browser
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
  allowedHeaders: ["Content-Type", "Authorization", "Idempotency-Key"],
  maxAge: 600,
}));`,
      },
    },
    {
      title: "Rate limiting behind a proxy",
      body: `\`express-rate-limit\` keys by \`req.ip\` by default. Set \`app.set("trust proxy", N)\` to the **exact number** of proxies in front of the app (or their subnets). \`trust proxy: true\` trusts every \`X-Forwarded-For\` entry, so a client can spoof their IP and bypass limits; the library warns about this configuration.

Use a shared store (\`rate-limit-redis\`) when running multiple instances; in-memory counters are per process. Apply tighter limits to sensitive endpoints (login, password reset, OTP) and key them by account as well as IP to stop distributed attacks on one account. Algorithms and headers are covered in depth in the REST APIs course.`,
      code: {
        language: "javascript",
        code: `import { rateLimit } from "express-rate-limit";

app.set("trust proxy", 1); // exactly one load balancer in front

app.use("/api", rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: "draft-8", legacyHeaders: false }));

app.post("/auth/login", rateLimit({
  windowMs: 15 * 60_000,
  limit: 10,
  keyGenerator: (req) => \`\${req.ip}:\${String(req.body?.email ?? "").toLowerCase()}\`,
  skipSuccessfulRequests: true,
}), login);`,
      },
    },
    {
      title: "Input sanitisation and injection",
      body: `- **SQL injection**: always use parameterised queries (\`$1\` placeholders) or a query builder/ORM; never concatenate input into SQL.
- **NoSQL operator injection**: \`{ email: req.body.email }\` where \`email\` is \`{ "$ne": null }\` matches any user. Validate that fields are strings with a schema; strip keys beginning with \`$\` or containing \`.\`.
- **Prototype pollution**: recursively merging user JSON into objects can set \`__proto__\`, \`constructor\` or \`prototype\`, changing behaviour app-wide. Use schemas, \`Object.create(null)\`/\`Map\` for dictionaries, and reject these keys.
- **ReDoS**: user-controlled input against backtracking regexes can block the event loop. Bound input length and avoid nested quantifiers.
- **Resource limits**: set \`express.json({ limit })\`, \`parameterLimit\` for urlencoded, upload size limits (multer), and server timeouts.
- **Output encoding** for HTML (see *Static files and templating*) and \`Content-Type\` on every response so browsers don't sniff.`,
    },
    {
      title: "CSRF for cookie-authenticated apps",
      body: `If browsers authenticate with cookies, another site can make the browser send state-changing requests. Defences, in layers: \`SameSite=Lax/Strict\` cookies; only perform state changes on non-GET methods; verify the \`Origin\` (or \`Sec-Fetch-Site\`) header on state-changing requests; and use **CSRF tokens** (synchronizer token or signed double-submit cookie, e.g. the \`csrf-csrf\` package) for forms. Token-authenticated APIs (\`Authorization: Bearer\`) are not vulnerable to CSRF because browsers don't attach that header automatically.`,
    },
  ],

  syntax: {
    body: "A typical hardened middleware prelude for an API that also serves a browser frontend.",
    code: {
      language: "javascript",
      code: `app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(helmet());
app.use("/api", cors({ origin: ["https://app.example.com"], credentials: true }));
app.use("/api", rateLimit({ windowMs: 60_000, limit: 300 }));
app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: false, limit: "100kb", parameterLimit: 100 }));`,
    },
  },

  examples: [
    {
      id: "cors-decision",
      title: "How a CORS middleware decides headers",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const allowlist = new Set(["https://app.example.com"]);

function corsHeaders(method, origin, requestHeaders = "") {
  const h = { Vary: "Origin" };
  if (!origin || !allowlist.has(origin)) return h; // no ACAO: browser blocks reading
  h["Access-Control-Allow-Origin"] = origin;
  h["Access-Control-Allow-Credentials"] = "true";
  if (method === "OPTIONS") {
    h["Access-Control-Allow-Methods"] = "GET,POST,PUT,DELETE";
    h["Access-Control-Allow-Headers"] = requestHeaders || "Content-Type";
    h["Access-Control-Max-Age"] = "600";
  }
  return h;
}

console.log(corsHeaders("GET", "https://app.example.com"));
console.log(corsHeaders("GET", "https://evil.example"));
console.log(corsHeaders("OPTIONS", "https://app.example.com", "content-type,authorization"));`,
      expectedOutput: `{ Vary: 'Origin', 'Access-Control-Allow-Origin': 'https://app.example.com', 'Access-Control-Allow-Credentials': 'true' }
{ Vary: 'Origin' }
{ Vary: 'Origin', 'Access-Control-Allow-Origin': 'https://app.example.com', 'Access-Control-Allow-Credentials': 'true', 'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE', 'Access-Control-Allow-Headers': 'content-type,authorization', 'Access-Control-Max-Age': '600' }`,
      explanation: "For a disallowed origin the server simply omits `Access-Control-Allow-Origin`; the request may still execute, but the browser refuses to expose the response to the page. `Vary: Origin` is always sent so shared caches key responses by origin.",
    },
    {
      id: "rate-limiter",
      title: "A fixed-window rate limiter keyed by client",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function createLimiter({ windowMs, limit, now }) {
  const hits = new Map(); // key -> { count, resetAt }
  return (key) => {
    const t = now();
    let entry = hits.get(key);
    if (!entry || t >= entry.resetAt) {
      entry = { count: 0, resetAt: t + windowMs };
      hits.set(key, entry);
    }
    entry.count++;
    const remaining = Math.max(0, limit - entry.count);
    const resetSec = Math.ceil((entry.resetAt - t) / 1000);
    if (entry.count > limit) return { status: 429, headers: { "Retry-After": String(resetSec) } };
    return { status: 200, headers: { RateLimit: \`limit=\${limit}, remaining=\${remaining}, reset=\${resetSec}\` } };
  };
}

let clock = 0;
const check = createLimiter({ windowMs: 10_000, limit: 3, now: () => clock });
for (let i = 1; i <= 4; i++) console.log("A", i, JSON.stringify(check("1.2.3.4")));
console.log("B", 1, JSON.stringify(check("5.6.7.8")));
clock = 10_000;
console.log("A after window", JSON.stringify(check("1.2.3.4")));`,
      expectedOutput: `A 1 {"status":200,"headers":{"RateLimit":"limit=3, remaining=2, reset=10"}}
A 2 {"status":200,"headers":{"RateLimit":"limit=3, remaining=1, reset=10"}}
A 3 {"status":200,"headers":{"RateLimit":"limit=3, remaining=0, reset=10"}}
A 4 {"status":429,"headers":{"Retry-After":"10"}}
B 1 {"status":200,"headers":{"RateLimit":"limit=3, remaining=2, reset=10"}}
A after window {"status":200,"headers":{"RateLimit":"limit=3, remaining=2, reset=10"}}`,
      explanation: "Each key has its own counter. This is why the key matters so much: if `trust proxy` is misconfigured, every client has the load balancer's IP and they all share one bucket; if it is too permissive, attackers rotate fake `X-Forwarded-For` values to get fresh buckets. Fixed windows allow bursts at window edges; sliding windows and token buckets smooth this.",
    },
    {
      id: "sanitise",
      title: "Stripping operator and prototype-polluting keys",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const FORBIDDEN = new Set(["__proto__", "constructor", "prototype"]);

function sanitize(value, depth = 0) {
  if (depth > 10) throw new Error("Input too deeply nested");
  if (Array.isArray(value)) return value.map((v) => sanitize(v, depth + 1));
  if (value === null || typeof value !== "object") return value;
  const out = {};
  for (const key of Object.keys(value)) {
    if (FORBIDDEN.has(key) || key.startsWith("$") || key.includes(".")) continue;
    out[key] = sanitize(value[key], depth + 1);
  }
  return out;
}

// JSON.parse creates an own property literally named "__proto__"
const body = JSON.parse('{"email":{"$ne":null},"profile":{"__proto__":{"isAdmin":true},"name":"x"},"a.b":1}');
const clean = sanitize(body);
console.log(JSON.stringify(clean));
console.log("polluted?", ({}).isAdmin === true);`,
      expectedOutput: `{"email":{},"profile":{"name":"x"}}
polluted? false`,
      explanation: "Sanitising removes MongoDB operators (`$ne`), dotted paths and prototype keys, and bounds nesting depth. It is a safety net: the primary defence is a schema that says `email` must be a string, which would reject `{ \"$ne\": null }` outright instead of silently turning it into `{}`.",
    },
    {
      id: "real-world-hardening",
      title: "Real-world: a hardened app prelude (server code)",
      level: "real-world",
      language: "javascript",
      code: `export function applySecurity(app, config) {
  app.disable("x-powered-by");
  app.set("trust proxy", config.TRUSTED_PROXIES);   // e.g. 1 or "10.0.0.0/8"

  app.use(helmet({
    contentSecurityPolicy: config.SERVES_HTML ? undefined : { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
  }));

  app.use("/api", cors({ origin: config.CORS_ORIGINS, credentials: true, maxAge: 600 }));
  app.use("/api", rateLimit({ windowMs: 60_000, limit: 300, store: new RedisStore({ sendCommand: (...a) => redis.sendCommand(a) }) }));

  app.use(express.json({ limit: "100kb" }));

  // CSRF defence for cookie-authenticated, state-changing requests
  app.use((req, res, next) => {
    if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
    if (!req.cookies?.sid) return next();          // bearer-token clients aren't CSRF-prone
    const origin = req.get("origin");
    if (origin && config.CORS_ORIGINS.includes(origin)) return next();
    res.status(403).json({ error: "Cross-site request blocked" });
  });
}

// Also: npm audit / Dependabot in CI, Node.js LTS kept patched,
// server.requestTimeout and headersTimeout set (see Production readiness).`,
      explanation: "Security configuration lives in one function so it is reviewed and tested as a unit. The Origin check complements SameSite cookies for cookie-based sessions; dependency auditing and patching cover vulnerable components (OWASP A06).",
    },
  ],

  visualization: {
    id: "sd-rate-limiter",
    caption: "Send bursts of requests from different clients and compare fixed-window and token-bucket limiting. Watch how a shared key (all clients behind one proxy IP) exhausts the limit for everyone.",
  },

  internals: `### How the browser enforces CORS

1. A script calls \`fetch("https://api.example.com/orders", { method: "PUT", credentials: "include" })\` from \`https://app.example.com\`.
2. Because PUT is not a "simple" method, the browser sends \`OPTIONS /orders\` with \`Origin\`, \`Access-Control-Request-Method: PUT\` and \`Access-Control-Request-Headers\`. No cookies or body.
3. If the preflight response allows the origin, method and headers (and credentials), the browser caches it for \`Max-Age\` and sends the real request with cookies.
4. The browser checks \`Access-Control-Allow-Origin\` on the actual response before exposing it to the script.

Simple requests (GET/HEAD/POST with form-like content types and no custom headers) skip step 2, which is why CORS doesn't stop CSRF.

### How express-rate-limit counts

The default \`MemoryStore\` keeps a Map of key → hit count and a shared reset time per window, cleared by a timer. With Redis stores, each hit is an atomic \`INCR\` plus \`PEXPIRE\` on the key, so multiple instances share counts. The \`trust proxy\` setting makes \`req.ip\` the rightmost untrusted address in \`X-Forwarded-For\`, which is the only value a client cannot forge.

### Prototype pollution

\`obj["__proto__"] = x\` on a normal object **sets the prototype**, and a naive deep merge then writes into \`Object.prototype\`, making every object in the process inherit the injected property (\`isAdmin\`). \`JSON.parse\` creates an *own* \`__proto__\` property (harmless by itself); the danger appears when code copies it with assignment.`,

  mistakes: [
    {
      title: "Reflecting any Origin with credentials",
      explanation: "Echoing `req.headers.origin` back with `Allow-Credentials: true` lets any website read authenticated API responses.",
      wrong: { language: "javascript", code: `app.use(cors({ origin: true, credentials: true }));` },
      right: { language: "javascript", code: `app.use(cors({ origin: ["https://app.example.com"], credentials: true }));` },
    },
    {
      title: "trust proxy set to true",
      explanation: "Trusting every hop lets clients spoof `X-Forwarded-For`, bypassing IP rate limits and polluting logs.",
      wrong: { language: "javascript", code: `app.set("trust proxy", true);` },
      right: { language: "javascript", code: `app.set("trust proxy", 1); // number of proxies you actually run` },
    },
    {
      title: "Concatenating input into queries",
      explanation: "String-built SQL is injectable regardless of escaping attempts.",
      wrong: { language: "javascript", code: "await pool.query(`SELECT * FROM users WHERE email = '${email}'`);" },
      right: { language: "javascript", code: `await pool.query("SELECT * FROM users WHERE email = $1", [email]);` },
    },
    {
      title: "Treating CORS as access control",
      explanation: "CORS only governs browsers reading responses. Scripts, servers and curl ignore it. Every endpoint still needs authentication and authorization.",
    },
    {
      title: "No limits on body size or nesting",
      explanation: "Unbounded bodies or deeply nested JSON consume memory and CPU on the single event-loop thread. Set parser limits and validate structure.",
    },
  ],

  bestPractices: [
    "Use `helmet()` everywhere and a strict, nonce-based CSP for HTML; `default-src 'none'` for JSON-only APIs.",
    "Configure CORS with an explicit origin allowlist; never wildcard with credentials.",
    "Set `trust proxy` to your real topology, use a shared store for rate limits, and add stricter limits on auth endpoints.",
    "Validate all input with schemas, use parameterised queries, and reject `__proto__`/`constructor`/`$`-prefixed keys.",
    "Bound resources: body limits, upload limits, pagination caps, server timeouts.",
    "Automate dependency auditing (`npm audit`, Dependabot) and keep Node.js on a patched LTS.",
  ],

  interview: [
    {
      question: "Does CORS protect your API from unauthorised access?",
      answer: "No. CORS is a browser mechanism that relaxes the same-origin policy, controlling which origins' scripts can read responses. Non-browser clients ignore it, and simple cross-site requests are still sent. Access control requires authentication and authorization on the server.",
      level: "intermediate",
    },
    {
      question: "What does trust proxy do and why does it matter for rate limiting?",
      answer: "It tells Express which proxy hops to trust when deriving `req.ip`, `req.protocol` and `req.hostname` from `X-Forwarded-*` headers. Too little trust and all users share the proxy's IP (one rate-limit bucket); too much and clients can forge IPs to evade limits.",
      level: "intermediate",
    },
    {
      question: "Explain prototype pollution and how to prevent it.",
      answer: "Attacker-controlled keys like `__proto__` or `constructor.prototype`, when merged into objects with naive assignment, modify `Object.prototype`, affecting every object (e.g. adding `isAdmin`). Prevent with schema validation, rejecting those keys, using `Map`/`Object.create(null)` for dictionaries, safe merge utilities, and `--disable-proto=delete` where feasible.",
      level: "advanced",
    },
    {
      question: "What does a Content Security Policy protect against?",
      answer: "It restricts where scripts, styles, frames and connections can come from, so injected inline scripts or scripts from attacker domains don't execute even if an XSS bug exists. Nonce- or hash-based policies are the strongest; `frame-ancestors` also prevents clickjacking.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "cors-policy",
      title: "Implement a CORS policy function",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`cors(req, allowlist)\` returning \`{ status, headers }\`.

- \`req\` is \`{ method, headers }\` with lowercase header names.
- Always include \`"Vary": "Origin"\`.
- If \`origin\` is in \`allowlist\`, add \`"Access-Control-Allow-Origin": origin\` and \`"Access-Control-Allow-Credentials": "true"\`.
- For \`OPTIONS\` with an \`access-control-request-method\` header (a preflight): if the origin is allowed **and** the requested method is one of \`GET, POST, PUT, DELETE\`, return status \`204\` with additional \`"Access-Control-Allow-Methods": "GET,POST,PUT,DELETE"\`; otherwise return \`403\` with only the Vary header.
- Non-preflight requests return status \`200\`.`,
      requirements: ["Allowlist matching", "Preflight handling", "Vary: Origin always"],
      input: `cors({ method: "GET", headers: { origin: "https://app.example.com" } }, ["https://app.example.com"])`,
      expectedOutput: `{ status: 200, headers: { Vary: "Origin", "Access-Control-Allow-Origin": "https://app.example.com", "Access-Control-Allow-Credentials": "true" } }`,
      starter: `function cors(req, allowlist) {
  return { status: 200, headers: { "Access-Control-Allow-Origin": "*" } };
}
`,
      hints: [
        "Compute `allowed = allowlist.includes(req.headers.origin)` once.",
        "A preflight is `req.method === \"OPTIONS\" && req.headers[\"access-control-request-method\"]`.",
        "Build headers incrementally starting from `{ Vary: \"Origin\" }`.",
      ],
      tests: [
        { description: "allowed simple request", call: `cors({ method: "GET", headers: { origin: "https://app.example.com" } }, ["https://app.example.com"])`, expected: { status: 200, headers: { Vary: "Origin", "Access-Control-Allow-Origin": "https://app.example.com", "Access-Control-Allow-Credentials": "true" } } },
        { description: "disallowed origin gets no ACAO", call: `cors({ method: "GET", headers: { origin: "https://evil.example" } }, ["https://app.example.com"])`, expected: { status: 200, headers: { Vary: "Origin" } } },
        { description: "allowed preflight", call: `cors({ method: "OPTIONS", headers: { origin: "https://app.example.com", "access-control-request-method": "PUT" } }, ["https://app.example.com"])`, expected: { status: 204, headers: { Vary: "Origin", "Access-Control-Allow-Origin": "https://app.example.com", "Access-Control-Allow-Credentials": "true", "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE" } } },
        { description: "preflight with disallowed method", call: `cors({ method: "OPTIONS", headers: { origin: "https://app.example.com", "access-control-request-method": "PATCH" } }, ["https://app.example.com"])`, expected: { status: 403, headers: { Vary: "Origin" } } },
        { description: "preflight from disallowed origin", call: `cors({ method: "OPTIONS", headers: { origin: "https://evil.example", "access-control-request-method": "GET" } }, ["https://app.example.com"])`, expected: { status: 403, headers: { Vary: "Origin" } }, hidden: true },
      ],
      solution: `function cors(req, allowlist) {
  const origin = req.headers.origin;
  const allowed = Boolean(origin) && allowlist.includes(origin);
  const requestedMethod = req.headers["access-control-request-method"];
  const isPreflight = req.method === "OPTIONS" && Boolean(requestedMethod);
  const methods = ["GET", "POST", "PUT", "DELETE"];

  if (isPreflight && !(allowed && methods.includes(requestedMethod))) {
    return { status: 403, headers: { Vary: "Origin" } };
  }
  const headers = { Vary: "Origin" };
  if (allowed) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Credentials"] = "true";
  }
  if (isPreflight) {
    headers["Access-Control-Allow-Methods"] = methods.join(",");
    return { status: 204, headers };
  }
  return { status: 200, headers };
}`,
      explanation: "Preflights are answered without reaching route handlers; disallowed preflights fail closed so the browser never sends the real request. For allowed origins the specific origin is echoed (never `*` with credentials).",
    },
    {
      kind: "code",
      id: "safe-merge",
      title: "Prototype-pollution-safe deep merge",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`safeMerge(target, source)\` that deep-merges plain objects from \`source\` into \`target\` and returns \`target\`.

- Skip keys \`__proto__\`, \`constructor\` and \`prototype\` at any depth.
- If both values are plain objects (not arrays, not null), merge recursively; otherwise overwrite.
- Only iterate **own** enumerable keys of \`source\` (\`Object.keys\`).`,
      requirements: ["Recursive merge of plain objects", "Skip dangerous keys", "Arrays overwrite"],
      input: `safeMerge({ a: { b: 1 } }, { a: { c: 2 } })`,
      expectedOutput: `{ a: { b: 1, c: 2 } }`,
      starter: `function safeMerge(target, source) {
  // Shallow copy for now: make it deep, and make it safe.
  for (const key of Object.keys(source)) {
    target[key] = source[key];
  }
  return target;
}
`,
      hints: [
        "Use a Set of forbidden keys and `continue` when you see one.",
        "Write `isPlain(v)` as `v !== null && typeof v === \"object\" && !Array.isArray(v)`.",
        "Only recurse when both `target[key]` and `source[key]` are plain; otherwise assign.",
      ],
      tests: [
        { description: "deep merge", call: `safeMerge({ a: { b: 1 } }, { a: { c: 2 } })`, expected: { a: { b: 1, c: 2 } } },
        { description: "arrays overwrite", call: `safeMerge({ tags: ["x"] }, { tags: ["y", "z"] })`, expected: { tags: ["y", "z"] } },
        { description: "__proto__ from JSON does not pollute", call: `(() => { safeMerge({}, JSON.parse('{"__proto__":{"polluted":true}}')); return ({}).polluted === undefined; })()`, expected: true },
        { description: "constructor.prototype skipped", call: `(() => { const t = {}; safeMerge(t, JSON.parse('{"constructor":{"prototype":{"evil":1}}}')); return [Object.keys(t).length, ({}).evil === undefined]; })()`, expected: [0, true] },
        { description: "nested dangerous key skipped, siblings kept", call: `safeMerge({ p: { x: 1 } }, JSON.parse('{"p":{"__proto__":{"y":1},"z":2}}'))`, expected: { p: { x: 1, z: 2 } }, hidden: true },
      ],
      solution: `const FORBIDDEN = new Set(["__proto__", "constructor", "prototype"]);
const isPlain = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

function safeMerge(target, source) {
  for (const key of Object.keys(source)) {
    if (FORBIDDEN.has(key)) continue;
    const value = source[key];
    if (isPlain(value) && isPlain(target[key])) {
      safeMerge(target[key], value);
    } else {
      target[key] = value;
    }
  }
  return target;
}`,
      explanation: "A naive recursive merge reads `target[\"__proto__\"]`, which returns `Object.prototype`, and merging into it pollutes every object in the process. Skipping dangerous keys and only recursing into own plain-object values closes that hole.",
    },
  ],

  quiz: [
    {
      id: "q-cors-curl",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A strict CORS policy prevents a Python script from calling your API.",
      answer: false,
      explanation: "CORS is enforced by browsers only.",
    },
    {
      id: "q-preflight",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which request triggers a CORS preflight from a browser?",
      options: ["GET with no custom headers", "POST with `Content-Type: application/x-www-form-urlencoded`", "PUT with `Content-Type: application/json`", "HEAD request"],
      answer: 2,
      explanation: "PUT is not a CORS-safelisted method and `application/json` is not a safelisted content type, so a preflight OPTIONS is sent first.",
    },
    {
      id: "q-trust-proxy",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "After deploying behind a load balancer, every user gets 429s at the same time. What is the most likely cause?",
      options: ["The limit is too high", "`trust proxy` is not set, so `req.ip` is the load balancer's IP for everyone", "helmet blocks the requests", "CORS preflights count twice"],
      answer: 1,
      explanation: "All requests share one key. Set `trust proxy` to the number of proxies.",
    },
    {
      id: "q-helmet",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which headers does `helmet()` set or remove by default? (Select all that apply)",
      options: ["Content-Security-Policy", "Strict-Transport-Security", "X-Content-Type-Options: nosniff", "Access-Control-Allow-Origin"],
      answers: [0, 1, 2],
      explanation: "CORS headers are the `cors` middleware's job. helmet also removes X-Powered-By.",
    },
    {
      id: "q-nosql",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A login handler runs `users.findOne({ email: req.body.email, password: req.body.password })` (MongoDB). What input logs in without a password?",
      options: ["`{\"email\":\"a@b.c\",\"password\":\"\"}`", "`{\"email\":\"a@b.c\",\"password\":{\"$ne\":null}}`", "`{\"email\":\"a@b.c\"}`", "`{\"email\":\"' OR 1=1 --\"}`"],
      answer: 1,
      explanation: "`$ne: null` matches any stored password. Validate that both fields are strings, and of course compare password hashes rather than plaintext.",
    },
    {
      id: "q-csrf",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which API is inherently not vulnerable to CSRF?",
      options: ["One authenticated by a session cookie with SameSite=None", "One authenticated by `Authorization: Bearer` tokens kept in JS memory", "One using HTTP Basic auth cached by the browser", "One using cookies with SameSite=Lax that changes state on GET"],
      answer: 1,
      explanation: "Browsers don't attach Authorization headers automatically; cookies and cached Basic credentials are attached automatically.",
    },
  ],

  recap: [
    "helmet sets security headers; CSP is the most valuable and needs app-specific tuning.",
    "CORS lets browsers read cross-origin responses; use an allowlist and never wildcard with credentials. It is not access control.",
    "Rate limit by a correct key: configure `trust proxy` precisely and use a shared store across instances.",
    "Prevent injection with schemas and parameterised queries; reject `$`-prefixed and prototype keys; bound sizes and depth.",
    "Cookie-authenticated apps need CSRF defences: SameSite, Origin checks, tokens.",
  ],

  flashcards: [
    { id: "fc-csp", kind: "definition", front: "Content-Security-Policy", back: "Response header restricting script/style/frame/connect sources; mitigates XSS and clickjacking." },
    { id: "fc-preflight", kind: "concept", front: "CORS preflight", back: "OPTIONS request a browser sends before non-simple cross-origin requests to ask permission." },
    { id: "fc-trust", kind: "mistake", front: "Danger of `trust proxy: true`?", back: "Clients can spoof X-Forwarded-For, faking IPs to evade rate limits." },
    { id: "fc-proto", kind: "interview", front: "Keys to reject to prevent prototype pollution?", back: "`__proto__`, `constructor`, `prototype` (at any depth)." },
  ],

  references: [
    { label: "Express: Security best practices", url: "https://expressjs.com/en/advanced/best-practice-security.html" },
    { label: "helmet", url: "https://helmetjs.github.io/" },
    { label: "MDN: CORS", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS" },
    { label: "express-rate-limit", url: "https://express-rate-limit.mintlify.app/" },
    { label: "OWASP API Security Top 10", url: "https://owasp.org/API-Security/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                     */
/* -------------------------------------------------------------------------- */

const authAndSecurity: Module = {
  slug: "auth-and-security",
  title: "Authentication and Security",
  level: "advanced",
  introduction: "This module covers how Express apps know who is calling them and how they defend themselves. You will store passwords safely, build session and JWT authentication with authorization guards, and harden the app with security headers, CORS, rate limiting and injection-safe input handling.",
  objectives: [
    "Implement password hashing, sessions and JWT verification correctly",
    "Choose between sessions and tokens and design revocable refresh flows",
    "Configure helmet, CORS and rate limiting for a real deployment",
    "Prevent injection, prototype pollution, CSRF and resource exhaustion",
  ],
  lessons: [authenticationSessionsAndJwt, securityHardening],
  quiz: [
    {
      id: "m4-hash",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which is appropriate for storing user passwords?",
      options: ["AES encryption", "SHA-256 with a salt", "argon2id", "Base64"],
      answer: 2,
      explanation: "Use slow, salted, memory-hard password hashing. Encryption is reversible; SHA-256 is too fast; Base64 is an encoding.",
    },
    {
      id: "m4-session-scale",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Users get logged out randomly after scaling from 1 to 3 instances. Sessions use express-session defaults. Why?",
      options: ["Cookies are too large", "The default MemoryStore is per process; use a shared store like Redis", "JWTs expired", "CORS blocks the cookie"],
      answer: 1,
      explanation: "Each instance has its own memory; requests hitting another instance find no session.",
    },
    {
      id: "m4-cors-cred",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`Access-Control-Allow-Origin: *` can be combined with `Access-Control-Allow-Credentials: true`.",
      answer: false,
      explanation: "Browsers reject that combination; with credentials the exact origin must be echoed, and it should come from an allowlist.",
    },
    {
      id: "m4-jwt-checks",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "Your API accepts JWTs from a shared identity provider used by several APIs. Which checks are required? (Select all that apply)",
      options: ["Signature with a pinned algorithm", "`aud` equals your API's identifier", "`exp` not passed", "The token is shorter than 1 KB"],
      answers: [0, 1, 2],
      explanation: "Without the audience check, tokens minted for another API would be accepted by yours.",
    },
    {
      id: "m4-ratelimit-login",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Attackers try one password against one account from thousands of IPs. Which limiter key helps most?",
      options: ["IP only", "Account identifier (optionally combined with IP)", "User-Agent", "No key; use a global limit"],
      answer: 1,
      explanation: "Per-account limits stop distributed attacks on a single account, which per-IP limits miss.",
    },
  ],
  assignment: {
    title: "Secure the notes API",
    brief: "Add authentication, authorization and hardening to your layered notes API.",
    requirements: [
      "Signup/login with argon2id password hashing and Zod-validated input",
      "Session-based auth (Redis or a documented store) with regenerate on login and destroy on logout, or JWT access tokens plus rotating refresh tokens",
      "Notes are owned by users; only owners (or admins) can read, edit or delete them",
      "helmet, an origin-allowlisted CORS policy, global and login-specific rate limits, and `trust proxy` configured",
    ],
    acceptanceCriteria: [
      "Unauthenticated requests receive 401; accessing another user's note receives 403 or 404",
      "Session/refresh cookies have HttpOnly, Secure and SameSite set",
      "The 11th failed login for an account within 15 minutes receives 429 with Retry-After",
      "A request body containing `__proto__` or `$`-operators is rejected or neutralised",
    ],
    stretchGoals: ["Add CSRF tokens for cookie-authenticated form posts", "Enforce a nonce-based CSP on the admin page"],
  },
  summary: [
    "Hash passwords with argon2id; authenticate with sessions or verified JWTs.",
    "Sessions revoke easily; JWTs scale statelessly but need short lifetimes and refresh rotation.",
    "Authorization must check roles and ownership on every resource.",
    "helmet, precise CORS, correctly keyed rate limits and validated input form the baseline defence.",
  ],
};

export default authAndSecurity;
