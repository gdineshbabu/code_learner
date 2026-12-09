import type { Lesson } from "@/types/content";

const apiKeysAndJwt: Lesson = {
  slug: "api-keys-and-jwt",
  title: "Authenticating API Clients: API Keys, Bearer Tokens and JWT",
  level: "advanced",
  minutes: 45,
  summary: "Identify API callers with API keys and bearer tokens, understand exactly what a JWT contains, and verify one safely: pinned algorithms, issuer, audience, expiry and clock skew.",
  objectives: [
    "Distinguish authentication (who is calling) from authorization (what they may do)",
    "Design an API key scheme that is hashed at rest, prefixed, scoped and rotatable",
    "Read a JWT's header, payload and signature and explain each registered claim",
    "List the checks a server must perform before trusting a JWT and the attacks each one prevents",
    "Choose between HS256 and RS256/ES256 and explain how JWKS enables key rotation",
  ],
  keyConcepts: ["Authentication vs authorization", "API key", "Bearer token (RFC 6750)", "JWT (RFC 7519)", "Registered claims", "Algorithm pinning", "JWKS", "Access and refresh tokens", "Revocation"],

  what: `**Authentication** answers *who is calling this API?* **Authorization** answers *is that caller allowed to do this?* This lesson is about the first question for machine-to-machine and app-to-API traffic, where there is no login form on every request.

Two credential styles dominate REST APIs:

- An **API key** is a long random secret issued to a client (a developer, a service, an integration). The client sends it on every request, typically in a header, and the server looks it up.
- A **bearer token** is any token where *possession is proof*: whoever bears it may use it (RFC 6750). It is sent as \`Authorization: Bearer <token>\`. The most common bearer token format is the **JSON Web Token (JWT)**, defined in RFC 7519: three base64url-encoded parts, \`header.payload.signature\`, where the payload carries **claims** about the caller and the signature proves who issued them.`,

  why: `Every non-public endpoint needs to know who is calling to enforce permissions, attribute usage, bill customers, apply per-client rate limits and write audit logs. Because REST is **stateless**, each request must carry enough information to be authenticated on its own, without a server-side session tied to one machine.

Getting this wrong is one of the most common causes of API breaches: keys committed to Git or logged in URLs, JWTs accepted without checking the audience, libraries that trusted \`alg: none\`, or tokens that live for months and cannot be revoked. Knowing what each credential proves, and what it does not, lets you pick the right one and verify it correctly.`,

  how: `**API key flow.** The server generates a high-entropy random key (for example 32 bytes, encoded), shows it to the client **once**, and stores only a hash of it. On each request the client sends the key in a header such as \`Authorization: Bearer sk_live_...\` or \`X-API-Key\`. The server hashes the presented key, looks up the hash, and loads the owning account, scopes and status.

**JWT flow.** An authorization server (your auth service, Auth0, Entra ID, Keycloak, Cognito...) authenticates the user or client and **signs** a JWT containing claims such as \`sub\` (subject), \`aud\` (intended API), \`exp\` (expiry) and \`scope\`. The client sends it as a bearer token. The API (the *resource server*) verifies the signature with a key it trusts, then validates the claims. No database lookup is required, which is why JWTs scale well, and also why they are hard to revoke before they expire.`,

  subtopics: [
    {
      title: "Authentication vs authorization",
      body: `Keep the two steps separate in code and in status codes:

| | Authentication | Authorization |
|---|---|---|
| Question | Who are you? | May you do this? |
| Input | Credential (key, token, certificate) | Identity + resource + action + policy |
| Failure status | **401 Unauthorized** with \`WWW-Authenticate\` | **403 Forbidden** (or 404 to hide existence) |
| Typical place | Middleware / guard that runs first | Per route, per resource |

The name "401 Unauthorized" is a historical misnomer: it means *unauthenticated*. RFC 9110 requires a 401 response to include a \`WWW-Authenticate\` header describing the scheme, for example \`WWW-Authenticate: Bearer realm="api", error="invalid_token"\`. The *Authorization and API security* lesson covers the second column.`,
    },
    {
      title: "Designing API keys",
      body: `A good API key scheme looks like what Stripe, GitHub and OpenAI do:

- **High entropy, random**: at least 128 bits from a CSPRNG (\`crypto.randomBytes(32)\` in Node). Never derive keys from user data or timestamps.
- **Recognisable prefix**: \`sk_live_\`, \`ghp_\`. Prefixes tell humans what the key is, let secret scanners (GitHub push protection) detect leaks, and let you store a short non-secret *key id* for lookup and display.
- **Hashed at rest**: store \`SHA-256(key)\` (a fast hash is fine here because the key is random and long; slow hashes like bcrypt/argon2 are for low-entropy *passwords*). A database leak then does not leak usable keys.
- **Shown once**: display the full key at creation only; afterwards show the prefix and last four characters.
- **Scoped and expiring**: attach scopes (\`orders:read\`), an owner, an optional expiry and a \`last_used_at\` timestamp.
- **Rotatable**: allow two active keys per client so they can deploy the new key before revoking the old one.
- **Sent in a header, never in the query string**: URLs end up in access logs, browser history, proxies and \`Referer\` headers.

API keys identify an *application or account*, not an end user, and they do not expire on their own. They suit server-to-server integrations; for user-delegated access use OAuth 2.0 (next lesson).`,
      code: {
        language: "typescript",
        filename: "api-keys.ts (Node 24)",
        code: `import { randomBytes, createHash, timingSafeEqual } from "node:crypto";

export function issueKey() {
  const secret = randomBytes(32).toString("base64url");
  const key = "sk_live_" + secret;                  // shown to the client once
  const hash = createHash("sha256").update(key).digest("hex");
  return { key, prefix: key.slice(0, 12), hash };   // store prefix + hash only
}

export function matches(presented: string, storedHex: string) {
  const a = createHash("sha256").update(presented).digest();
  const b = Buffer.from(storedHex, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}`,
      },
    },
    {
      title: "Bearer tokens and the Authorization header",
      body: `RFC 6750 defines how to send OAuth-style bearer tokens: \`Authorization: Bearer <token>\`. The scheme name is case-insensitive, the token is opaque to the client, and the request **must** travel over TLS because anyone who sees the token can replay it.

Bearer tokens can be **opaque** (a random string the API must look up or *introspect*) or **self-contained** (a JWT the API can verify locally). On failure the server answers 401 with \`WWW-Authenticate: Bearer error="invalid_token", error_description="The access token expired"\`, or 403 with \`error="insufficient_scope"\` when the token is valid but lacks a required scope.

Sender-constrained tokens (mTLS-bound tokens, RFC 8705, and DPoP, RFC 9449) bind a token to a key the client holds, so a stolen token alone is useless. They are increasingly required in high-security profiles such as open banking.`,
    },
    {
      title: "Anatomy of a JWT",
      body: `A JWT in compact form is three base64url strings joined by dots:

\`\`\`text
eyJhbGciOiJSUzI1NiIsImtpZCI6ImsxIn0 . eyJzdWIiOiJ1XzQyIiwiYXVkIjoi... . Sx8f...
        header (JSON)                         payload (claims JSON)          signature
\`\`\`

- **Header**: \`alg\` (signing algorithm, e.g. \`RS256\`), \`typ\` (\`JWT\` or \`at+jwt\` for access tokens per RFC 9068) and \`kid\` (which key signed it).
- **Payload** (claims). Registered claims from RFC 7519:

| Claim | Meaning |
|---|---|
| \`iss\` | Issuer: who created and signed the token |
| \`sub\` | Subject: the user or client it is about |
| \`aud\` | Audience: which API(s) it is meant for |
| \`exp\` | Expiration time (seconds since epoch) |
| \`nbf\` | Not before: invalid until this time |
| \`iat\` | Issued at |
| \`jti\` | Unique token id (useful for deny-lists and replay detection) |

Plus private claims such as \`scope\`, \`roles\` or \`tenant_id\`.
- **Signature**: computed over \`base64url(header) + "." + base64url(payload)\`.

**A signed JWT is not encrypted.** Anyone can decode the payload, so never put secrets or sensitive personal data in it. (Encrypted JWTs, JWE, exist but are rare for access tokens.)`,
    },
    {
      title: "Verifying a JWT safely",
      body: `Decoding is not verifying. Before trusting any claim the resource server must:

1. **Pin the algorithm.** Accept only the algorithm(s) you expect (e.g. \`["RS256"]\`). Never let the token's own \`alg\` choose. This blocks \`alg: none\` tokens and the classic *algorithm confusion* attack where an RS256 public key is used as an HS256 HMAC secret.
2. **Select the key** by \`kid\` from a trusted key set (JWKS) fetched from the issuer, not from a URL inside the token (\`jku\`/\`x5u\` headers must be ignored unless allow-listed).
3. **Verify the signature.**
4. **Check \`iss\`** equals your trusted issuer exactly.
5. **Check \`aud\`** contains *this* API's identifier. Without this, a token minted for another service of the same issuer is accepted.
6. **Check time claims**: \`exp\` in the future, \`nbf\` (if present) in the past, allowing a small clock skew (30 to 60 seconds).
7. **Then authorize** using \`sub\`, \`scope\` and roles.

Use a maintained library (\`jose\` for Node/edge runtimes, \`@nestjs/jwt\`/\`passport-jwt\` in NestJS) and pass these options explicitly instead of hand-rolling cryptography.`,
      code: {
        language: "typescript",
        filename: "verify.ts (jose)",
        code: `import { createRemoteJWKSet, jwtVerify } from "jose";

const JWKS = createRemoteJWKSet(new URL("https://auth.example.com/.well-known/jwks.json"));

export async function authenticate(authHeader: string | undefined) {
  const token = authHeader?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) throw new Error("missing_token");
  const { payload } = await jwtVerify(token, JWKS, {
    algorithms: ["RS256"],                 // pin
    issuer: "https://auth.example.com/",   // iss
    audience: "https://api.example.com",   // aud
    clockTolerance: 30,                    // seconds of skew for exp/nbf
  });
  return payload; // { sub, scope, exp, ... }
}`,
      },
    },
    {
      title: "HS256 vs RS256/ES256, JWKS and token lifetimes",
      body: `- **HS256** (HMAC-SHA256) uses one shared secret to sign *and* verify. Every verifier can also mint tokens, so it only fits when issuer and verifier are the same service.
- **RS256** (RSA) and **ES256** (ECDSA P-256) use a private key to sign and a public key to verify. APIs only need the public keys, published as a **JWKS** (JSON Web Key Set) at a well-known URL. Rotation works by publishing the new key, signing new tokens with the new \`kid\`, and removing the old key after the longest token lifetime has passed. **EdDSA** (Ed25519) is also widely supported.

**Lifetimes and revocation.** A self-contained JWT stays valid until \`exp\` even if the user logs out or is banned, because the API never asks anyone. The usual compromise:

- Short-lived **access tokens** (5 to 15 minutes).
- Longer-lived **refresh tokens**, stored server-side (or at least revocable), exchanged for new access tokens and **rotated** on each use so reuse of an old refresh token reveals theft.
- For immediate revocation of high-risk tokens, a small deny-list keyed by \`jti\` (or a per-user "tokens issued before" timestamp) checked in a fast store such as Redis, or opaque tokens with introspection.`,
    },
  ],

  syntax: {
    body: "Typical request and failure responses for bearer authentication:",
    code: {
      language: "text",
      code: `GET /v1/orders/ord_123 HTTP/1.1
Host: api.example.com
Authorization: Bearer eyJhbGciOiJSUzI1NiIsImtpZCI6ImsxIn0.eyJzdWIiOi...

HTTP/1.1 401 Unauthorized
WWW-Authenticate: Bearer realm="api", error="invalid_token", error_description="expired"
Content-Type: application/problem+json

HTTP/1.1 403 Forbidden
WWW-Authenticate: Bearer error="insufficient_scope", scope="orders:write"`,
    },
  },

  examples: [
    {
      id: "decode-jwt",
      title: "Decoding a JWT is just base64url + JSON",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function b64urlEncode(obj) {
  return btoa(JSON.stringify(obj)).replace(/\\+/g, "-").replace(/\\//g, "_").replace(/=+$/, "");
}
function b64urlDecode(part) {
  const b64 = part.replace(/-/g, "+").replace(/_/g, "/");
  const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
  return JSON.parse(atob(padded));
}

// Build a token-shaped string (the signature here is fake: we are NOT verifying anything)
const token = [
  b64urlEncode({ alg: "RS256", typ: "JWT", kid: "k1" }),
  b64urlEncode({ iss: "https://auth.example.com/", sub: "u_42", aud: "orders-api", exp: 1700000900 }),
  "fake-signature",
].join(".");

const [h, p] = token.split(".");
console.log(b64urlDecode(h));
console.log(b64urlDecode(p).sub, b64urlDecode(p).aud);
console.log(token.split(".").length);`,
      expectedOutput: `{ alg: 'RS256', typ: 'JWT', kid: 'k1' }
u_42 orders-api
3`,
      explanation: `The header and payload are plain JSON encoded with **base64url** (base64 with \`-\` and \`_\` instead of \`+\` and \`/\`, and no padding). Anyone holding a token can read its claims, which is why JWT payloads must never contain secrets. Only the signature, checked with the issuer's key, makes the claims trustworthy.`,
    },
    {
      id: "validate-claims",
      title: "Validating claims after the signature check",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Assume the signature was already verified by a library. These are the claim checks.
function validateClaims(header, claims, opts) {
  if (!opts.algorithms.includes(header.alg)) return "unexpected alg " + header.alg;
  if (claims.iss !== opts.issuer) return "bad issuer";
  const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!aud.includes(opts.audience)) return "wrong audience";
  if (typeof claims.exp !== "number" || opts.now - opts.skew >= claims.exp) return "expired";
  if (claims.nbf !== undefined && opts.now + opts.skew < claims.nbf) return "not yet valid";
  return "ok";
}

const opts = { algorithms: ["RS256"], issuer: "https://auth.example.com/", audience: "orders-api", now: 1000, skew: 30 };
const good = { iss: "https://auth.example.com/", aud: ["orders-api", "billing-api"], exp: 1300, nbf: 990 };

console.log(validateClaims({ alg: "RS256" }, good, opts));
console.log(validateClaims({ alg: "none" }, good, opts));
console.log(validateClaims({ alg: "RS256" }, { ...good, aud: "billing-api" }, opts));
console.log(validateClaims({ alg: "RS256" }, { ...good, exp: 980 }, opts));
console.log(validateClaims({ alg: "RS256" }, { ...good, exp: 960 }, opts));
console.log(validateClaims({ alg: "RS256" }, { ...good, nbf: 1100 }, opts));`,
      expectedOutput: `ok
unexpected alg none
wrong audience
ok
expired
not yet valid`,
      explanation: `Each check blocks a specific attack: the algorithm allow-list stops \`alg: none\` and algorithm confusion, the audience check stops tokens minted for another API, and the time checks stop replay of old tokens. Note the skew: a token that expired 20 seconds "ago" by this server's clock (\`exp: 980\` while \`now - skew\` is 970) is accepted, because clocks across machines drift slightly. Real libraries such as \`jose\` implement exactly these checks when you pass the options.`,
    },
    {
      id: "api-key-lookup",
      title: "API key middleware with hashed storage",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// A toy hash for the sandbox. In Node use crypto.createHash("sha256").
function toyHash(s) {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h.toString(16);
}

const keyStore = new Map([
  [toyHash("sk_live_abc123"), { client: "acme", scopes: ["orders:read"], revoked: false }],
  [toyHash("sk_live_old999"), { client: "acme", scopes: ["orders:read"], revoked: true }],
]);

function authenticate(req) {
  if (req.query.api_key) return { status: 400, error: "send the key in the Authorization header" };
  const m = /^Bearer (sk_live_\\w+)$/.exec(req.headers.authorization ?? "");
  if (!m) return { status: 401, error: "missing credentials" };
  const record = keyStore.get(toyHash(m[1]));
  if (!record || record.revoked) return { status: 401, error: "invalid key" };
  return { status: 200, client: record.client, scopes: record.scopes };
}

console.log(authenticate({ headers: { authorization: "Bearer sk_live_abc123" }, query: {} }));
console.log(authenticate({ headers: { authorization: "Bearer sk_live_old999" }, query: {} }));
console.log(authenticate({ headers: {}, query: {} }).status);
console.log(authenticate({ headers: {}, query: { api_key: "sk_live_abc123" } }).status);`,
      expectedOutput: `{ status: 200, client: 'acme', scopes: [ 'orders:read' ] }
{ status: 401, error: 'invalid key' }
401
400`,
      explanation: `The store is keyed by the **hash** of the key, so the plaintext never needs to be persisted. Revoked keys and unknown keys get the same generic 401 so attackers learn nothing. Rejecting keys in the query string (rather than silently accepting them) pushes integrators towards the safe pattern before keys leak into logs.`,
    },
    {
      id: "nest-guard",
      title: "Real world: JWT guard in NestJS 11",
      level: "real-world",
      language: "typescript",
      filename: "auth.guard.ts",
      code: `import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest();
    const [scheme, token] = (req.headers.authorization ?? "").split(" ");
    if (scheme?.toLowerCase() !== "bearer" || !token) throw new UnauthorizedException();
    try {
      req.user = await this.jwt.verifyAsync(token, {
        algorithms: ["RS256"],
        issuer: process.env.JWT_ISSUER,
        audience: "orders-api",
        publicKey: process.env.JWT_PUBLIC_KEY,
      });
      return true;
    } catch {
      throw new UnauthorizedException("invalid_token");
    }
  }
}`,
      explanation: `A guard runs before the route handler in NestJS's request pipeline. It extracts the bearer token, verifies it with pinned algorithm, issuer and audience, and attaches the claims to \`req.user\` for later authorization checks. Any failure becomes a 401. In larger systems the public key comes from the issuer's JWKS endpoint (for example via \`passport-jwt\` with \`jwks-rsa\`) so rotation needs no redeploy.`,
    },
  ],

  internals: `**What a JWT library does in \`jwtVerify\`:** it splits the token on dots, base64url-decodes the header, rejects it if \`alg\` is not in your allow-list, looks up the key (by \`kid\` in a cached JWKS, refetching on unknown \`kid\` with rate limiting), recomputes or verifies the signature over the exact bytes \`header.payload\` (not over re-serialised JSON, because JSON key order and whitespace are not canonical), and only then parses and validates the claims. For RS256 the signature check is RSA PKCS#1 v1.5 verification of a SHA-256 digest; for ES256 it is an ECDSA check whose signature is the raw 64-byte \`r||s\` value, not DER.

**API key lookups** usually hit a cache (in-memory LRU or Redis) keyed by the key hash, with a short TTL so revocation propagates within seconds. Comparing secrets should use constant-time comparison (\`crypto.timingSafeEqual\`) when you compare the secret itself; when you look up by hash, the hash lookup already prevents byte-by-byte timing leaks of the secret.`,

  mistakes: [
    {
      title: "Decoding instead of verifying",
      explanation: "`jwt.decode()` (or splitting and base64-decoding) only reads the claims. An attacker can craft any payload; without signature verification it proves nothing.",
      wrong: { language: "typescript", code: `const claims = jwt.decode(token);   // no signature check
if (claims.role === "admin") grantAccess();` },
      right: { language: "typescript", code: `const { payload } = await jwtVerify(token, JWKS, {
  algorithms: ["RS256"], issuer: ISSUER, audience: "orders-api",
});
if (payload.role === "admin") grantAccess();` },
    },
    {
      title: "Not checking the audience",
      explanation: "Many services trust the same identity provider. If your API ignores `aud`, any token the provider issued for any other app (including a low-privilege one an attacker controls) is accepted by your API.",
      wrong: { language: "typescript", code: `await jwtVerify(token, JWKS, { issuer: ISSUER });` },
      right: { language: "typescript", code: `await jwtVerify(token, JWKS, { issuer: ISSUER, audience: "https://api.example.com", algorithms: ["RS256"] });` },
    },
    {
      title: "Putting API keys in URLs",
      explanation: "Query strings are logged by load balancers, CDNs and servers, stored in browser history and leaked through `Referer`. Use a header.",
      wrong: { language: "text", code: `GET /v1/reports?api_key=sk_live_8f3a...` },
      right: { language: "text", code: `GET /v1/reports
Authorization: Bearer sk_live_8f3a...` },
    },
    {
      title: "Long-lived JWTs with no revocation story",
      explanation: "A 30-day access token stolen from a log or a device stays usable for 30 days. Keep access tokens short-lived and put the long-lived, revocable state in refresh tokens.",
    },
    {
      title: "Storing plaintext API keys",
      explanation: "If the keys table leaks (backup, SQL injection, insider), every client is compromised. Store a SHA-256 hash plus a display prefix and show the full key only once.",
    },
  ],

  bestPractices: [
    "Return **401** with `WWW-Authenticate` for missing or invalid credentials and **403** for valid credentials without permission.",
    "Use a maintained JOSE library and always pass `algorithms`, `issuer` and `audience` explicitly.",
    "Prefer asymmetric signing (RS256, ES256, EdDSA) with a JWKS endpoint when more than one service verifies tokens; rotate keys using `kid`.",
    "Keep access tokens short-lived (minutes) and make refresh tokens rotating and revocable.",
    "Generate API keys with a CSPRNG, prefix them, hash them at rest, scope them and support overlapping rotation.",
    "Never log full tokens or keys; log the key prefix or token `jti` instead.",
    "Require TLS for every request that carries a credential.",
  ],

  interview: [
    {
      question: "What is the difference between 401 and 403?",
      answer: "**401 Unauthorized** means the request lacks valid authentication: no credentials, or expired/invalid ones. It must include a `WWW-Authenticate` header telling the client how to authenticate. **403 Forbidden** means the server knows who you are (or does not need to) but refuses the action; re-authenticating will not help. Some APIs return 404 instead of 403 to avoid revealing that a resource exists.",
      level: "beginner",
    },
    {
      question: "Why can a JWT not be revoked easily, and how do teams deal with it?",
      answer: "A JWT is self-contained: the API validates it with a public key and the claims, without contacting the issuer, so there is no central place where 'revoked' is checked. Mitigations: short access-token lifetimes (5-15 minutes) plus revocable, rotating refresh tokens; a deny-list of `jti` values or a per-user 'not before' timestamp in a fast store for emergencies; or opaque tokens with introspection for high-risk APIs, trading latency for immediate revocation.",
      level: "intermediate",
    },
    {
      question: "Explain the JWT algorithm confusion attack.",
      answer: "If a verifier lets the token header choose the algorithm and uses the same key material for every algorithm, an attacker can take the server's RSA **public** key (which is public), sign a forged token with HMAC-SHA256 using that public key as the secret, and set `alg: HS256`. A naive verifier then runs HMAC verification with the 'key' it has (the public key) and the signature matches. The fix is to pin accepted algorithms per key and use libraries that bind key type to algorithm. The related `alg: none` attack is blocked the same way.",
      level: "advanced",
    },
    {
      question: "When would you choose API keys over OAuth 2.0 access tokens?",
      answer: "API keys suit server-to-server integrations where a developer or company account is the caller, there is no end user delegating access, and simplicity matters (for example a payment or email API). OAuth is needed when a third-party application acts **on behalf of a user** with limited scopes and the user must be able to consent and revoke, or when you want short-lived tokens issued by a central authorization server. Many platforms offer both.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      id: "parse-bearer",
      kind: "code",
      language: "javascript",
      title: "Parse the Authorization header",
      difficulty: "easy",
      prompt: "Write `parseBearer(header)` that returns the token from an `Authorization` header value using the Bearer scheme, or `null` if the header is missing, uses another scheme, or has no token. The scheme name is case-insensitive, and there must be exactly one space-separated token.",
      requirements: ["Return the token string for valid Bearer headers", "Accept `bearer`, `Bearer`, `BEARER`", "Return null for undefined, empty, Basic auth or a missing token"],
      starter: `function parseBearer(header) {
  // your code
}`,
      solution: `function parseBearer(header) {
  if (typeof header !== "string") return null;
  const parts = header.trim().split(" ");
  if (parts.length !== 2) return null;
  const [scheme, token] = parts;
  if (scheme.toLowerCase() !== "bearer" || !token) return null;
  return token;
}`,
      tests: [
        { description: "valid header", call: `parseBearer("Bearer abc.def.ghi")`, expected: "abc.def.ghi" },
        { description: "case-insensitive scheme", call: `parseBearer("bearer xyz")`, expected: "xyz" },
        { description: "basic auth rejected", call: `parseBearer("Basic dXNlcjpwYXNz")`, expected: null },
        { description: "missing header", call: `parseBearer(undefined)`, expected: null },
        { description: "no token", call: `parseBearer("Bearer")`, expected: null, hidden: true },
        { description: "extra parts", call: `parseBearer("Bearer a b")`, expected: null, hidden: true },
      ],
      hints: ["Split the header on a single space and check how many parts you get.", "Compare `scheme.toLowerCase()` with `\"bearer\"` and make sure the token part is non-empty."],
      explanation: "RFC 9110 makes authentication scheme names case-insensitive, while the token itself is case-sensitive. Rejecting anything malformed early means later code can assume a well-formed token.",
    },
    {
      id: "check-claims",
      kind: "code",
      language: "javascript",
      title: "Validate JWT claims",
      difficulty: "medium",
      prompt: "Write `checkClaims(claims, { issuer, audience, now, skew })` for a token whose signature has already been verified. Return the first failing reason as a string, in this order: `\"issuer\"` if `iss` differs, `\"audience\"` if `aud` (a string or an array) does not include `audience`, `\"expired\"` if `exp` is missing or `now - skew >= exp`, `\"nbf\"` if `nbf` is present and `now + skew < nbf`. Otherwise return `\"ok\"`.",
      requirements: ["Support `aud` as string or array", "Treat a missing `exp` as expired", "Apply `skew` in the lenient direction for both exp and nbf"],
      starter: `function checkClaims(claims, opts) {
  if (claims.iss !== opts.issuer) return "issuer";
  return "ok";
}`,
      solution: `function checkClaims(claims, { issuer, audience, now, skew }) {
  if (claims.iss !== issuer) return "issuer";
  const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!aud.includes(audience)) return "audience";
  if (typeof claims.exp !== "number" || now - skew >= claims.exp) return "expired";
  if (claims.nbf !== undefined && now + skew < claims.nbf) return "nbf";
  return "ok";
}`,
      tests: [
        { description: "valid token", call: `checkClaims({ iss: "A", aud: "api", exp: 200 }, { issuer: "A", audience: "api", now: 100, skew: 0 })`, expected: "ok" },
        { description: "audience array", call: `checkClaims({ iss: "A", aud: ["x", "api"], exp: 200 }, { issuer: "A", audience: "api", now: 100, skew: 0 })`, expected: "ok" },
        { description: "wrong audience", call: `checkClaims({ iss: "A", aud: "other", exp: 200 }, { issuer: "A", audience: "api", now: 100, skew: 0 })`, expected: "audience" },
        { description: "expired", call: `checkClaims({ iss: "A", aud: "api", exp: 50 }, { issuer: "A", audience: "api", now: 100, skew: 10 })`, expected: "expired" },
        { description: "skew tolerates small expiry", call: `checkClaims({ iss: "A", aud: "api", exp: 95 }, { issuer: "A", audience: "api", now: 100, skew: 10 })`, expected: "ok", hidden: true },
        { description: "missing exp", call: `checkClaims({ iss: "A", aud: "api" }, { issuer: "A", audience: "api", now: 100, skew: 10 })`, expected: "expired", hidden: true },
        { description: "nbf in future", call: `checkClaims({ iss: "A", aud: "api", exp: 500, nbf: 200 }, { issuer: "A", audience: "api", now: 100, skew: 10 })`, expected: "nbf", hidden: true },
      ],
      hints: ["Normalise `aud` to an array first.", "Expired means `now - skew >= exp`; not-yet-valid means `now + skew < nbf`."],
      explanation: "These are the checks `jose`'s `jwtVerify` runs after the signature. The order matters only for error reporting; all must pass. Skew is applied in the lenient direction so small clock differences between issuer and API do not reject fresh tokens.",
    },
    {
      id: "design-key-scheme",
      kind: "self-check",
      language: "text",
      title: "Design an API key scheme",
      difficulty: "medium",
      prompt: "You run a public SMS API. Design the API key lifecycle: format, storage schema, how clients send it, rotation and revocation, and what you log. Write it as a short design note with a table schema.",
      requirements: ["Key format with prefix and entropy", "Storage schema", "Rotation and revocation flow", "Logging policy"],
      checklist: [
        "Keys have at least 128 bits of CSPRNG entropy and a recognisable prefix (for example `sms_live_`)",
        "Only a hash (SHA-256) and a short display prefix are stored; the full key is shown once",
        "Keys are sent in the Authorization header over TLS, never in the URL",
        "Each client can have two active keys so rotation has no downtime; revocation takes effect within a bounded cache TTL",
        "Keys carry scopes, an owner, created/last-used timestamps and optional expiry",
        "Logs contain the key prefix/id, never the full key",
      ],
      solution: `Format: sms_live_<43 chars base64url of 32 random bytes>  (sms_test_ for sandbox)

Table api_keys:
  id            uuid primary key
  account_id    uuid not null references accounts
  prefix        text not null           -- "sms_live_Ab3d" for display/search
  key_hash      bytea not null unique   -- sha256(full key)
  scopes        text[] not null         -- {"messages:send","messages:read"}
  created_at    timestamptz not null
  last_used_at  timestamptz
  expires_at    timestamptz
  revoked_at    timestamptz

Usage: Authorization: Bearer sms_live_...  (HTTPS only; query-string keys rejected with 400)
Lookup: sha256(presented) -> cache (60 s TTL) -> table; reject if revoked/expired.
Rotation: create key #2, client deploys it, client revokes key #1 (max 2 active per account).
Leak response: GitHub secret scanning partner program matches the prefix and calls our revoke webhook.
Logging: account_id + prefix only.`,
      hints: ["Think about what an attacker gets from a database dump, and from your access logs.", "Rotation without downtime needs two valid keys at once."],
      explanation: "Hashing protects against storage leaks, prefixes enable leak detection and safe display, headers keep keys out of logs, and overlapping keys make rotation routine instead of an outage.",
    },
  ],

  quiz: [
    {
      id: "q-401-403",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "A request carries a valid, unexpired token for user `u_7`, who tries to delete another tenant's invoice. What status fits best?",
      options: ["400", "401", "403 (or 404 to hide existence)", "409"],
      answer: 2,
      optionNotes: ["The request is well-formed.", "Authentication succeeded; 401 would make the client retry login pointlessly.", null, "There is no state conflict."],
      explanation: "The caller is authenticated but not allowed. 403 is correct; 404 is acceptable when you do not want to confirm the resource exists.",
    },
    {
      id: "q-jwt-encrypted",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A signed JWT (JWS) hides its payload from anyone who intercepts it.",
      answer: false,
      explanation: "The payload is only base64url-encoded. Signing provides integrity and authenticity, not confidentiality. Do not put secrets or sensitive personal data in a JWT.",
    },
    {
      id: "q-verify-checks",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which checks must a resource server perform before trusting a JWT access token?",
      options: ["Signature with a trusted key", "`alg` is in a pinned allow-list", "`aud` includes this API", "`exp` is in the future", "`iat` equals the current second"],
      answers: [0, 1, 2, 3],
      optionNotes: [null, null, null, null, "`iat` is informational; it will always be in the past."],
      explanation: "Signature, algorithm, issuer, audience and time-window checks are mandatory. `iat` can be used for policies (e.g. max age) but never equals 'now'.",
    },
    {
      id: "q-hs256",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Ten microservices need to verify tokens issued by a central auth service. Which signing approach fits best?",
      options: ["HS256 with the secret copied to all ten services", "RS256/ES256 with public keys published as a JWKS", "No signature, rely on TLS", "Encrypt the token with AES and share the key"],
      answer: 1,
      optionNotes: ["Every service could then mint tokens; one compromise compromises all.", null, "TLS protects transport, not token authenticity.", "Shared symmetric keys have the same problem as HS256."],
      explanation: "Asymmetric signatures let verifiers hold only public keys, and JWKS with `kid` makes rotation seamless.",
    },
    {
      id: "q-key-storage",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "API keys should be stored in the database as a ____ of the key, not the key itself (one word).",
      accepted: ["hash", "digest"],
      explanation: "Storing SHA-256(key) means a database leak does not reveal usable keys, while lookups remain fast.",
    },
  ],

  recap: [
    "Authentication proves who is calling (401 on failure); authorization decides what they may do (403).",
    "API keys: random, prefixed, hashed at rest, scoped, sent in a header, rotatable with overlap.",
    "Bearer tokens (RFC 6750) are usable by whoever holds them, so always use TLS and short lifetimes.",
    "A JWT is `header.payload.signature`; decoding is not verifying, and the payload is readable by anyone.",
    "Verify with pinned algorithms, trusted keys (JWKS by `kid`), and check `iss`, `aud`, `exp`/`nbf` with small skew.",
    "Revocation is the JWT trade-off: short access tokens plus rotating refresh tokens or deny-lists.",
  ],

  flashcards: [
    { id: "fc-claims", kind: "definition", front: "What do `iss`, `sub`, `aud`, `exp` mean in a JWT?", back: "Issuer, subject (who it is about), audience (intended API), expiry time in seconds since the epoch." },
    { id: "fc-401", kind: "concept", front: "Which header must accompany a 401 response?", back: "`WWW-Authenticate`, describing the auth scheme and optionally `error=\"invalid_token\"`." },
    { id: "fc-alg", kind: "mistake", front: "Why pin JWT algorithms?", back: "To block `alg: none` and algorithm-confusion attacks where an RSA public key is used as an HMAC secret." },
    { id: "fc-jwks", kind: "concept", front: "What is a JWKS?", back: "A JSON Web Key Set: the issuer's public keys published at a URL; verifiers pick a key by the token's `kid`, enabling rotation." },
    { id: "fc-apikey", kind: "interview", front: "Three rules for storing API keys?", back: "Hash at rest (SHA-256), keep a display prefix, show the full key only once." },
  ],

  references: [
    { label: "RFC 7519: JSON Web Token", url: "https://www.rfc-editor.org/rfc/rfc7519" },
    { label: "RFC 6750: Bearer Token Usage", url: "https://www.rfc-editor.org/rfc/rfc6750" },
    { label: "RFC 8725: JWT Best Current Practices", url: "https://www.rfc-editor.org/rfc/rfc8725" },
    { label: "RFC 9068: JWT Profile for OAuth 2.0 Access Tokens", url: "https://www.rfc-editor.org/rfc/rfc9068" },
    { label: "jose library", url: "https://github.com/panva/jose" },
    { label: "NestJS: Authentication", url: "https://docs.nestjs.com/security/authentication" },
  ],
};

export default apiKeysAndJwt;
