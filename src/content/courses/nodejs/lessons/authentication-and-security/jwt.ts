import type { Lesson } from "@/types/content";

const jwt: Lesson = {
  slug: "jwt",
  title: "JSON Web Tokens (JWT): Structure, Verification and Refresh Rotation",
  level: "intermediate",
  minutes: 45,
  summary: "How JWTs are built and verified, which algorithms and claims to enforce, how the `alg: none` and algorithm-confusion attacks work, and how to run short-lived access tokens with rotating refresh tokens in Node.",
  objectives: [
    "Decode a JWT and explain its three base64url-encoded parts",
    "Sign and verify tokens with HS256 and asymmetric algorithms (RS256, ES256, EdDSA) using `jose`",
    "Validate the registered claims (exp, nbf, iat, iss, aud, sub) and pin accepted algorithms",
    "Design an access + refresh token scheme with rotation, reuse detection and revocation",
    "Decide where a browser client should keep tokens",
  ],
  keyConcepts: ["header.payload.signature", "base64url", "HMAC vs digital signature", "Registered claims", "Algorithm pinning", "alg: none", "JWKS", "Access token", "Refresh token rotation", "Revocation"],

  what: `A **JSON Web Token** (RFC 7519) is a compact, URL-safe string carrying a set of **claims** (facts such as "subject is user 42, expires at 10:15") plus a **signature** that proves the claims were issued by someone holding the key and were not modified.

A signed JWT (technically a JWS) has three parts separated by dots:

\`\`\`text
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9 . eyJzdWIiOiJ1c2VyXzQyIiwiZXhwIjoxNzY3MjI2NTAwfQ . 3q2-7w…
└──────── header (JSON) ───────────┘   └──────────── payload (JSON claims) ─────────┘   └ signature ┘
\`\`\`

Each part is **base64url** encoded (base64 with \`-\` and \`_\` instead of \`+\` and \`/\`, no \`=\` padding). The header names the algorithm (\`alg\`) and optionally a key id (\`kid\`). The payload is **encoded, not encrypted**: anyone holding the token can read it. The signature covers \`base64url(header) + "." + base64url(payload)\`.`,

  why: `Session ids (previous lesson) require a lookup in a shared store on every request. JWTs let a service **verify identity locally** with just a key:

- An API gateway and a dozen microservices can all verify the same token without calling the auth service.
- Identity providers (Auth0, Entra ID, Cognito, Keycloak, Google) issue JWTs (OIDC ID tokens, OAuth access tokens) that your Node API must verify.
- Mobile apps and third-party API clients cannot always use cookies.

The trade-off is that a JWT is valid until it expires: you cannot "delete" it the way you delete a session. Misconfigured verification (accepting \`alg: none\`, not checking \`aud\`, trusting a decoded but unverified payload) has caused many real authentication bypasses. Knowing the mechanics is what keeps you out of those incidents.`,

  how: `**Signing (issuer):**

1. Build the header \`{ "alg": "HS256", "typ": "JWT" }\` and the payload of claims.
2. Compute \`signingInput = b64url(header) + "." + b64url(payload)\`.
3. Sign it: with **HS256**, \`HMAC-SHA256(secret, signingInput)\`; with **RS256/ES256/EdDSA**, a digital signature with the issuer's **private** key.
4. Token = \`signingInput + "." + b64url(signature)\`.

**Verifying (API):**

1. Split into three parts; decode the header.
2. Check that \`alg\` is one you **explicitly allow** for this key (never take the algorithm from the token on trust).
3. Recompute/verify the signature over the first two parts with the expected key (selected by \`kid\` from a JWKS for asymmetric keys).
4. Only then parse the payload and validate claims: \`exp\` in the future, \`nbf\` in the past, \`iss\` equals your issuer, \`aud\` contains your API, allowing a small clock skew.
5. Use \`sub\` as the user id and attach it to \`req.user\`.

Symmetric HS256 means **every verifier can also mint tokens**, so use it only when issuer and verifier are the same service. With asymmetric algorithms, only the auth service holds the private key; everyone else verifies with the public key, typically fetched from a \`/.well-known/jwks.json\` endpoint.`,

  subtopics: [
    {
      title: "base64url and why the payload is public",
      body: `base64url maps every 3 bytes to 4 URL-safe characters, so tokens can travel in headers, query strings and cookies without escaping. It is an **encoding**, trivially reversible: paste any JWT into a decoder and you will see its claims. Therefore:

- Never put secrets, passwords or personal data you would not show the user into a JWT payload.
- Keep payloads small (every request carries the token; large tokens can exceed header size limits, typically 8–16 KB at proxies).
- If you need confidentiality, use an encrypted token (JWE) or an opaque reference token instead.`,
    },
    {
      title: "Registered claims you must validate",
      body: `| Claim | Meaning | Check |
|---|---|---|
| \`exp\` | Expiration time (seconds since epoch) | \`now < exp\` (+ small tolerance) |
| \`nbf\` | Not before | \`now >= nbf\` (− tolerance) |
| \`iat\` | Issued at | Optional max-age checks |
| \`iss\` | Issuer | Exact match with your trusted issuer |
| \`aud\` | Audience (string or array) | Must contain **your** API's identifier |
| \`sub\` | Subject (user id) | Use as the identity |
| \`jti\` | Unique token id | For deny lists / replay detection |

Times are **seconds**, not milliseconds: \`Math.floor(Date.now() / 1000)\`. Skipping the \`aud\` check lets a token issued for a different API (by the same identity provider) be replayed against yours.`,
    },
    {
      title: "Algorithms: HS256 vs RS256 / ES256 / EdDSA",
      body: `- **HS256** (HMAC + SHA-256): one shared secret signs and verifies. Fast and simple; the secret must be long and random (≥ 256 bits, e.g. \`openssl rand -base64 32\`), never a human password.
- **RS256** (RSA-PKCS1 v1.5 + SHA-256): widely supported by identity providers; large keys and signatures.
- **ES256** (ECDSA P-256) and **EdDSA** (Ed25519): small keys and signatures, fast; Ed25519 is the modern choice where supported.

Asymmetric algorithms enable **key rotation via JWKS**: the issuer publishes several public keys, each with a \`kid\`; tokens name the \`kid\` they were signed with, and verifiers cache the key set and refetch when they see an unknown \`kid\`.`,
    },
    {
      title: "Algorithm attacks: alg none and key confusion",
      body: `Two classic bypasses come from trusting the token's own header:

1. **\`alg: none\`**: an unsecured JWT has an empty signature. A naive verifier that reads \`alg\` from the header and dispatches on it accepts a forged token like \`eyJhbGciOiJub25lIn0.eyJzdWIiOiJhZG1pbiJ9.\`.
2. **RS256 → HS256 confusion**: the attacker changes \`alg\` to HS256 and signs with the server's **public** key as the HMAC secret. A verifier that passes "the key" to whatever algorithm the header asks for will validate it.

Defence: always pass an explicit allow list (\`algorithms: ["ES256"]\` in \`jose\`, \`algorithms: ["HS256"]\` in \`jsonwebtoken\`) and use key objects typed to one algorithm. Modern libraries reject \`none\` by default, but pinning is still required.`,
    },
    {
      title: "Access tokens, refresh tokens and rotation",
      body: `Because JWTs cannot be revoked easily, keep **access tokens short-lived** (5–15 minutes) and pair them with a **refresh token**:

- The refresh token is long-lived (days), **opaque and random**, stored hashed in the database, and only sent to \`POST /auth/refresh\`.
- **Rotation**: each refresh returns a *new* refresh token and invalidates the old one.
- **Reuse detection**: if an already-used refresh token is presented again, assume theft and revoke the whole token *family* (all descendants), forcing re-login.
- Logout deletes the refresh token; the access token dies within minutes.

For instant revocation of access tokens (compromised account, role change) keep a small **deny list** of \`jti\` values (or a per-user "tokens valid after" timestamp) in Redis until their \`exp\`.`,
    },
    {
      title: "Where browsers should keep tokens",
      body: `- **localStorage / sessionStorage**: readable by any script on the page, so one XSS bug steals the token. Avoid for anything long-lived.
- **In-memory (a JS variable)**: survives no reload; still exposed to XSS while the page runs, but not persistently.
- **HttpOnly, Secure, SameSite cookie**: not readable by JavaScript; needs CSRF protection if \`SameSite=None\`.

A common pattern for SPAs: refresh token in an \`HttpOnly; Secure; SameSite=Strict; Path=/auth/refresh\` cookie, short access token in memory. Often the simplest secure choice for a first-party web app is the **backend-for-frontend (BFF)** pattern: the browser holds only a session cookie and the server holds the tokens.`,
    },
  ],

  syntax: {
    body: "Signing and verifying with `jose` (Node 24, ESM, display-only):",
    code: {
      language: "javascript",
      filename: "tokens.mjs",
      code: `import { SignJWT, jwtVerify } from "jose";

const secret = new TextEncoder().encode(process.env.JWT_SECRET); // >= 32 random bytes
const ISSUER = "https://auth.example.com";
const AUDIENCE = "https://api.example.com";

export function signAccessToken(user) {
  return new SignJWT({ role: user.role })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(String(user.id))
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime("15m")
    .setJti(crypto.randomUUID())
    .sign(secret);
}

export async function verifyAccessToken(token) {
  const { payload } = await jwtVerify(token, secret, {
    algorithms: ["HS256"],     // pin the algorithm
    issuer: ISSUER,
    audience: AUDIENCE,
    clockTolerance: "30s",
  });
  return payload;              // { role, sub, iss, aud, iat, exp, jti }
}`,
    },
  },

  examples: [
    {
      id: "decode-jwt",
      title: "Encode and decode JWT segments with base64url",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function base64UrlEncode(text) {
  const bytes = new TextEncoder().encode(text);   // UTF-8 first, so "ë" works
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\\+/g, "-").replace(/\\//g, "_").replace(/=+$/, "");
}

function base64UrlDecode(segment) {
  const b64 = segment.replace(/-/g, "+").replace(/_/g, "/");
  const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
  const binary = atob(padded);
  return new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
}

const header = { alg: "HS256", typ: "JWT" };
const payload = { sub: "user_42", name: "Zoë", iat: 1767225600, exp: 1767226500 };
const token = [base64UrlEncode(JSON.stringify(header)), base64UrlEncode(JSON.stringify(payload)), "c2lnbmF0dXJl"].join(".");

const [h, p] = token.split(".");
console.log(h);
console.log(JSON.parse(base64UrlDecode(h)));
console.log(JSON.parse(base64UrlDecode(p)));`,
      expectedOutput: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9
{ alg: 'HS256', typ: 'JWT' }
{ sub: 'user_42', name: 'Zoë', iat: 1767225600, exp: 1767226500 }`,
      explanation: "Every JWT you have seen starts with `eyJ` because that is base64 for `{\"`. Decoding needs no key at all, which demonstrates that a JWT payload is public. Decoding is useful for debugging and for reading the `kid` before verification, but **never** make authorization decisions from a decoded-but-unverified payload.",
    },
    {
      id: "claims-validation",
      title: "Validating claims with an injected clock",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function checkClaims(claims, { now, issuer, audience, tolerance = 30 }) {
  if (typeof claims.exp !== "number") return "missing exp";
  if (now - tolerance >= claims.exp) return "expired";
  if (typeof claims.nbf === "number" && claims.nbf > now + tolerance) return "not yet valid";
  if (claims.iss !== issuer) return "wrong issuer";
  const auds = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!auds.includes(audience)) return "wrong audience";
  return "ok";
}

const opts = { now: 1767226000, issuer: "https://auth.example.com", audience: "orders-api" };
const base = { iss: "https://auth.example.com", aud: "orders-api", sub: "42" };

console.log(checkClaims({ ...base, exp: 1767226500 }, opts));
console.log(checkClaims({ ...base, exp: 1767225900 }, opts));                 // 100 s ago
console.log(checkClaims({ ...base, exp: 1767225990 }, opts));                 // 10 s ago, within tolerance
console.log(checkClaims({ ...base, exp: 1767226500, aud: ["billing-api"] }, opts));
console.log(checkClaims({ ...base, exp: 1767226500, nbf: 1767226600 }, opts));
console.log(checkClaims({ ...base }, opts));`,
      expectedOutput: `ok
expired
ok
wrong audience
not yet valid
missing exp`,
      explanation: "Passing `now` in makes time-dependent logic deterministic and testable. Claims are in **seconds**; the tolerance absorbs small clock differences between the issuer and your servers. A token for `billing-api` is correctly rejected by `orders-api` even though the signature would be valid, which is exactly why the `aud` check matters. Libraries like `jose` do all of this when you pass `issuer`, `audience` and `clockTolerance`.",
    },
    {
      id: "hs256-web-crypto",
      title: "Advanced: sign and verify HS256 with Web Crypto, and reject forgeries",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const enc = new TextEncoder();
const b64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\\+/g, "-").replace(/\\//g, "_").replace(/=+$/, "");
const b64urlJson = (obj) => b64url(enc.encode(JSON.stringify(obj)));
const fromB64url = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));

const key = await crypto.subtle.importKey(
  "raw", enc.encode("a-32-byte-or-longer-random-secret!!"), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"],
);

async function sign(payload) {
  const input = b64urlJson({ alg: "HS256", typ: "JWT" }) + "." + b64urlJson(payload);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(input)));
  return input + "." + b64url(sig);
}

async function verify(token) {
  const [h, p, s] = token.split(".");
  if (!s) return "rejected: no signature";
  const header = JSON.parse(new TextDecoder().decode(fromB64url(h)));
  if (header.alg !== "HS256") return "rejected: alg " + header.alg;   // pinned algorithm
  const ok = await crypto.subtle.verify("HMAC", key, fromB64url(s), enc.encode(h + "." + p)); // constant-time
  return ok ? "valid for " + JSON.parse(new TextDecoder().decode(fromB64url(p))).sub : "rejected: bad signature";
}

const token = await sign({ sub: "user_42", role: "viewer", exp: 1767226500 });
console.log("signature length:", token.split(".")[2].length);
console.log(await verify(token));

// Attacker edits the payload to become admin, keeping the old signature.
const [h, , s] = token.split(".");
console.log(await verify(h + "." + b64urlJson({ sub: "user_42", role: "admin", exp: 1767226500 }) + "." + s));

// Attacker switches to an unsecured token.
console.log(await verify(b64urlJson({ alg: "none" }) + "." + b64urlJson({ sub: "admin" }) + "."));
console.log(await verify(b64urlJson({ alg: "none" }) + "." + b64urlJson({ sub: "admin" }) + ".AAAA"));`,
      expectedOutput: `signature length: 43
valid for user_42
rejected: bad signature
rejected: no signature
rejected: alg none`,
      explanation: "An HMAC-SHA256 signature is 32 bytes, which is 43 base64url characters. Changing a single payload character invalidates it, so a client cannot promote itself to admin. The verifier never lets the token choose its own algorithm: anything other than the pinned `HS256` is rejected before signature checking. `crypto.subtle.verify` compares in constant time. In production use `jose`, which implements the same steps plus claim validation.",
    },
    {
      id: "refresh-rotation",
      title: "Real-world: access + rotating refresh tokens with reuse detection",
      level: "real-world",
      language: "javascript",
      filename: "routes/refresh.mjs",
      code: `import { randomBytes, createHash } from "node:crypto";
import { signAccessToken } from "../tokens.mjs";

const sha256 = (s) => createHash("sha256").update(s).digest("hex"); // refresh tokens are random, so a fast hash is fine
const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;

async function issueRefreshToken(db, userId, familyId = crypto.randomUUID()) {
  const token = randomBytes(32).toString("base64url");
  await db.refreshTokens.insert({ hash: sha256(token), userId, familyId, usedAt: null, expiresAt: Date.now() + REFRESH_TTL_MS });
  return token;
}

const cookieOpts = { httpOnly: true, secure: true, sameSite: "strict", path: "/auth/refresh", maxAge: REFRESH_TTL_MS };

router.post("/auth/refresh", async (req, res) => {
  const presented = req.cookies.refresh_token;
  const row = presented && await db.refreshTokens.findByHash(sha256(presented));
  if (!row || row.expiresAt < Date.now()) return res.status(401).json({ error: "invalid_refresh_token" });

  if (row.usedAt) {
    // A rotated token came back: someone has a stolen copy. Kill the whole family.
    await db.refreshTokens.revokeFamily(row.familyId);
    return res.status(401).json({ error: "refresh_token_reused" });
  }

  await db.refreshTokens.markUsed(row.hash);
  const user = await db.users.find(row.userId);
  const refresh = await issueRefreshToken(db, user.id, row.familyId);
  res.cookie("refresh_token", refresh, cookieOpts);
  res.json({ accessToken: await signAccessToken(user), expiresIn: 900 });
});

// 1st POST /auth/refresh                 -> 200 { accessToken: "eyJhbGciOiJIUzI1NiIs...", expiresIn: 900 }
// replay of the old cookie afterwards    -> 401 { error: "refresh_token_reused" } and the family is revoked`,
      explanation: "Refresh tokens are opaque random values, stored only as hashes (a database leak does not reveal usable tokens). Each use marks the old token used and issues a new one in the same family. If an old token is replayed, either the legitimate client or a thief is using a stale copy; revoking the family limits the damage to one access-token lifetime. The cookie is scoped to `/auth/refresh`, so it is not sent with ordinary API calls.",
    },
  ],

  internals: `### HMAC under the hood

HS256 computes \`SHA256((K ⊕ opad) ‖ SHA256((K ⊕ ipad) ‖ message))\`. The nested construction prevents length-extension attacks that would affect a naive \`SHA256(secret + message)\`. Verification recomputes the HMAC and compares in constant time; there is no "decryption".

### Asymmetric verification and JWKS caching

With RS256/ES256/EdDSA the verifier holds only public keys. \`jose\`'s \`createRemoteJWKSet(new URL(".../jwks.json"))\` fetches the key set, caches it, picks the key whose \`kid\` matches the token header, and refetches (with a cooldown) when an unknown \`kid\` appears, which is how issuers rotate keys without coordinated deploys. Each key in the JWKS declares its \`kty\`/\`alg\`, and \`jose\` refuses to use an RSA key with an HMAC algorithm, which blocks key-confusion attacks at the type level.

### Cost profile

HMAC verification takes microseconds; RSA-2048 verification is tens of microseconds; Ed25519 is similarly cheap. These run synchronously on the main thread in \`jose\` (via Node's \`crypto\` / Web Crypto), which is fine at these costs. Signing RSA keys is far more expensive (around a millisecond), which matters only for the issuer.

### Why revocation is hard

Statelessness is the point of a JWT: the verifier does not consult a database. Any revocation mechanism (deny list, per-user "valid after" timestamp, token introspection) re-introduces a lookup. That is why the standard compromise is short access-token lifetimes plus stateful, revocable refresh tokens.`,

  mistakes: [
    {
      title: "Using jwt.decode() instead of verify()",
      explanation: "`decode` only base64url-decodes; it performs no signature or claim checks. Anyone can craft a payload saying `role: \"admin\"`.",
      wrong: { language: "javascript", code: `const claims = decodeJwt(req.headers.authorization.slice(7));\nif (claims.role === "admin") grantAccess();` },
      right: { language: "javascript", code: `const { payload } = await jwtVerify(token, key, { algorithms: ["ES256"], issuer, audience });\nif (payload.role === "admin") grantAccess();` },
    },
    {
      title: "Not pinning the algorithm",
      explanation: "Letting the token header pick the algorithm enables `alg: none` and RS256→HS256 key-confusion forgeries. Always pass an explicit `algorithms` list.",
      wrong: { language: "javascript", code: `jsonwebtoken.verify(token, publicKeyPem); // older versions trusted the header's alg` },
      right: { language: "javascript", code: `jsonwebtoken.verify(token, publicKeyPem, { algorithms: ["RS256"], audience: "orders-api", issuer: ISSUER });` },
    },
    {
      title: "Skipping the audience check",
      explanation: "Your identity provider issues tokens for many APIs. Without `aud` validation, a token obtained for a low-privilege API can be replayed against yours.",
    },
    {
      title: "Long-lived access tokens in localStorage",
      explanation: "A 30-day JWT in localStorage is stolen by the first XSS bug and stays valid for a month with no way to revoke it. Use short access tokens and an HttpOnly refresh cookie, or a BFF with server-side sessions.",
    },
    {
      title: "Milliseconds in exp",
      explanation: "`exp: Date.now() + 900000` produces a timestamp ~1000 times too large: the token effectively never expires. JWT times are seconds: `Math.floor(Date.now() / 1000) + 900`, or let the library set it (`setExpirationTime(\"15m\")`).",
    },
  ],

  bestPractices: [
    "Verify with a maintained library (`jose`) and pass explicit `algorithms`, `issuer`, `audience` and a small `clockTolerance`.",
    "Prefer asymmetric algorithms (EdDSA/ES256/RS256) when more than one service verifies tokens; publish keys via JWKS with `kid`s for rotation.",
    "Keep access tokens short-lived (5–15 min) and rotate opaque refresh tokens with reuse detection.",
    "Keep payloads minimal and non-sensitive: the payload is readable by anyone.",
    "Use a random secret of at least 256 bits for HS256 and load it from the secret manager, never from source code.",
    "For first-party browser apps consider cookies + sessions or a BFF instead of exposing tokens to JavaScript.",
  ],

  interview: [
    {
      question: "Is a JWT encrypted? What does the signature guarantee?",
      answer: "A standard signed JWT (JWS) is only base64url-encoded, so anyone can read the claims. The signature guarantees integrity and authenticity: the header and payload were produced by a holder of the signing key and were not altered. For confidentiality you would use JWE (encrypted JWT) or avoid putting sensitive data in the token.",
      level: "beginner",
    },
    {
      question: "Explain the alg:none and RS256-to-HS256 attacks and how to prevent them.",
      answer: "Both exploit verifiers that trust the token's `alg` header. With `alg: none` the token has no signature and a naive verifier accepts it. With key confusion the attacker sets `alg: HS256` and HMAC-signs with the server's RSA public key, which a naive verifier then uses as the HMAC secret. Prevent both by pinning allowed algorithms per key (`algorithms: [\"RS256\"]`), using typed key objects, and using a modern library.",
      level: "intermediate",
    },
    {
      question: "How do you log a user out or revoke access when using JWTs?",
      answer: "You cannot delete an issued JWT. Keep access tokens short-lived, store refresh tokens server-side and delete/revoke them on logout (rotation with reuse detection revokes stolen families). For immediate revocation, check a deny list of `jti`s or a per-user `tokensValidAfter` timestamp in Redis, accepting that this re-introduces a lookup.",
      level: "intermediate",
    },
    {
      question: "When would you choose HS256 over RS256 or EdDSA?",
      answer: "HS256 is fine when the same service (or a tightly controlled set sharing a secret) both issues and verifies tokens; it is fast and simple. As soon as other services or third parties verify tokens, use an asymmetric algorithm so verifiers only hold the public key and cannot mint tokens, and so keys can rotate via JWKS.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "base64url-encode",
      title: "Implement base64url encoding",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `base64UrlEncode(text)` that UTF-8 encodes a string and returns its **base64url** form: standard base64 with `+` replaced by `-`, `/` replaced by `_`, and trailing `=` padding removed. `btoa` and `TextEncoder` are available.",
      requirements: ["Encode as UTF-8 bytes first (non-ASCII must work)", "Use the URL-safe alphabet", "Strip padding"],
      input: `base64UrlEncode('{"alg":"HS256"}')`,
      expectedOutput: `"eyJhbGciOiJIUzI1NiJ9"`,
      starter: `function base64UrlEncode(text) {
  return btoa(text);
}
`,
      hints: [
        "`btoa` only accepts characters 0–255: convert the string to UTF-8 bytes with `new TextEncoder().encode(text)` and build a binary string from them.",
        "Then `.replace(/\\+/g, \"-\").replace(/\\//g, \"_\").replace(/=+$/, \"\")`.",
      ],
      tests: [
        { description: "JWT header", call: `base64UrlEncode('{"alg":"HS256"}')`, expected: "eyJhbGciOiJIUzI1NiJ9" },
        { description: "padding removed", call: `base64UrlEncode("a")`, expected: "YQ" },
        { description: "+ becomes -", call: `base64UrlEncode("??>")`, expected: "Pz8-" },
        { description: "/ becomes _", call: `base64UrlEncode("???")`, expected: "Pz8_" },
        { description: "UTF-8 input", call: `base64UrlEncode("ë")`, expected: "w6s", hidden: true },
      ],
      solution: `function base64UrlEncode(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\\+/g, "-").replace(/\\//g, "_").replace(/=+$/, "");
}`,
      explanation: "base64url differs from base64 only in two alphabet characters and the absence of padding, which makes tokens safe inside URLs and headers. Encoding to UTF-8 first is essential: `btoa(\"ë\")` would silently use Latin-1 and `btoa(\"€\")` throws. In Node you can simply write `Buffer.from(text).toString(\"base64url\")`.",
    },
    {
      kind: "code",
      id: "validate-claims",
      title: "Validate registered claims",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`validateClaims(claims, options)\` where \`options\` is \`{ now, issuer, audience, tolerance }\` (all times in **seconds**; \`tolerance\` defaults to 0). Return the **first** failing check as a string, in this order, or \`"ok"\`:

1. \`"missing_exp"\` if \`exp\` is not a number
2. \`"expired"\` if \`now - tolerance >= exp\`
3. \`"not_yet_valid"\` if \`nbf\` is a number and \`nbf > now + tolerance\`
4. \`"wrong_issuer"\` if \`iss !== issuer\`
5. \`"wrong_audience"\` if \`aud\` (a string **or** an array of strings) does not contain \`audience\``,
      requirements: ["Follow the check order exactly", "Support aud as string or array", "Default tolerance to 0"],
      starter: `function validateClaims(claims, { now, issuer, audience, tolerance = 0 }) {
  if (claims.exp < now) return "expired";
  return "ok";
}
`,
      hints: [
        "Normalise audience with `Array.isArray(claims.aud) ? claims.aud : [claims.aud]`.",
        "Note `>=` for expiry: a token is invalid at the exact second of `exp`.",
      ],
      tests: [
        { description: "valid token", call: `validateClaims({ exp: 200, iss: "a", aud: "api" }, { now: 100, issuer: "a", audience: "api" })`, expected: "ok" },
        { description: "expired at exact second", call: `validateClaims({ exp: 100, iss: "a", aud: "api" }, { now: 100, issuer: "a", audience: "api" })`, expected: "expired" },
        { description: "tolerance keeps it valid", call: `validateClaims({ exp: 95, iss: "a", aud: "api" }, { now: 100, issuer: "a", audience: "api", tolerance: 10 })`, expected: "ok" },
        { description: "missing exp", call: `validateClaims({ iss: "a", aud: "api" }, { now: 100, issuer: "a", audience: "api" })`, expected: "missing_exp" },
        { description: "nbf in the future", call: `validateClaims({ exp: 500, nbf: 150, iss: "a", aud: "api" }, { now: 100, issuer: "a", audience: "api" })`, expected: "not_yet_valid" },
        { description: "array audience", call: `validateClaims({ exp: 500, iss: "a", aud: ["web", "api"] }, { now: 100, issuer: "a", audience: "api" })`, expected: "ok", hidden: true },
        { description: "wrong audience", call: `validateClaims({ exp: 500, iss: "a", aud: ["web"] }, { now: 100, issuer: "a", audience: "api" })`, expected: "wrong_audience", hidden: true },
        { description: "wrong issuer reported before audience", call: `validateClaims({ exp: 500, iss: "evil", aud: "web" }, { now: 100, issuer: "a", audience: "api" })`, expected: "wrong_issuer", hidden: true },
      ],
      solution: `function validateClaims(claims, { now, issuer, audience, tolerance = 0 }) {
  if (typeof claims.exp !== "number") return "missing_exp";
  if (now - tolerance >= claims.exp) return "expired";
  if (typeof claims.nbf === "number" && claims.nbf > now + tolerance) return "not_yet_valid";
  if (claims.iss !== issuer) return "wrong_issuer";
  const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!audiences.includes(audience)) return "wrong_audience";
  return "ok";
}`,
      explanation: "This mirrors what `jwtVerify` does after the signature check. Requiring `exp` prevents eternal tokens, the tolerance absorbs clock skew between machines, and the audience check stops tokens minted for another API from being replayed against this one. Injecting `now` keeps the function pure and testable.",
    },
  ],

  quiz: [
    {
      id: "q-jwt-parts",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What does the third segment of a signed JWT contain?",
      options: ["The encrypted payload", "The base64url-encoded signature over header and payload", "The user's password hash", "The refresh token"],
      answer: 1,
      explanation: "The signature covers `base64url(header).base64url(payload)`.",
    },
    {
      id: "q-jwt-public",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Without the signing key, nobody can read the claims inside a standard signed JWT.",
      answer: false,
      explanation: "The payload is only base64url-encoded; anyone can decode it. The key is only needed to *create* or *verify* the signature.",
    },
    {
      id: "q-jwt-exp-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Tokens issued with this code never seem to expire. Why?",
      code: { language: "javascript", code: `const token = await new SignJWT({ sub: "42", exp: Date.now() + 15 * 60 * 1000 })\n  .setProtectedHeader({ alg: "HS256" })\n  .sign(secret);` },
      options: ["HS256 ignores exp", "exp is in milliseconds, so it lies tens of thousands of years in the future", "exp must be a string", "SignJWT overwrites exp"],
      answer: 1,
      explanation: "JWT NumericDate values are seconds. Use `Math.floor(Date.now() / 1000) + 900` or `.setExpirationTime(\"15m\")`.",
    },
    {
      id: "q-jwt-alg",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete the option name that pins accepted algorithms in `jwtVerify(token, key, { ____: [\"ES256\"] })`.",
      accepted: ["algorithms"],
      explanation: "`algorithms` is the allow list in both `jose` and `jsonwebtoken`.",
    },
    {
      id: "q-jwt-refresh",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "Your refresh endpoint receives a refresh token that was already rotated (marked used) an hour ago. What should it do?",
      options: ["Accept it once more for convenience", "Issue a new access token but not a new refresh token", "Reject it and revoke every refresh token in that family", "Ignore it and return 204"],
      answer: 2,
      explanation: "Reuse of a rotated token indicates theft. Revoking the family forces both the attacker and the user to re-authenticate.",
    },
    {
      id: "q-jwt-asym",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Why do identity providers sign tokens with RS256/ES256/EdDSA rather than HS256? (Select all that apply)",
      options: ["Verifiers only need a public key, so they cannot mint tokens", "Keys can be rotated via a published JWKS with kid", "Asymmetric signatures encrypt the payload", "Many independent APIs can verify without sharing a secret"],
      answers: [0, 1, 3],
      explanation: "Asymmetric signing separates minting from verifying. It does not encrypt anything.",
    },
  ],

  recap: [
    "A JWT is `base64url(header).base64url(payload).base64url(signature)`; the payload is readable by anyone.",
    "Verify with a library, pin `algorithms`, and validate `exp`, `nbf`, `iss` and `aud` (times are seconds).",
    "HS256 shares one secret; RS256/ES256/EdDSA let many services verify with public keys from a JWKS.",
    "JWTs cannot be revoked directly: use short access tokens, rotating refresh tokens with reuse detection, and deny lists when needed.",
    "Avoid long-lived tokens in localStorage; prefer HttpOnly cookies or a BFF.",
  ],

  flashcards: [
    { id: "fc-jwt-structure", kind: "definition", front: "Three parts of a JWT?", back: "Header (alg, typ, kid), payload (claims), signature; each base64url-encoded and joined with dots." },
    { id: "fc-jwt-claims", kind: "syntax", front: "Registered claims to validate?", back: "`exp`, `nbf`, `iss`, `aud` (plus `sub` as identity, `iat`, `jti`). All times in seconds." },
    { id: "fc-alg-none", kind: "mistake", front: "How do you prevent `alg: none` / key confusion attacks?", back: "Never trust the header's alg: pass an explicit `algorithms` allow list and typed keys." },
    { id: "fc-refresh-rotation", kind: "concept", front: "Refresh token rotation with reuse detection?", back: "Every refresh issues a new token and invalidates the old; if an old one is reused, revoke the whole token family." },
    { id: "fc-jwt-revoke", kind: "interview", front: "How to revoke a JWT immediately?", back: "Deny list of `jti` (or per-user valid-after timestamp) checked on each request until the token's exp." },
  ],

  references: [
    { label: "RFC 7519: JSON Web Token", url: "https://www.rfc-editor.org/rfc/rfc7519" },
    { label: "RFC 8725: JWT Best Current Practices", url: "https://www.rfc-editor.org/rfc/rfc8725" },
    { label: "jose library documentation", url: "https://github.com/panva/jose" },
    { label: "OWASP JSON Web Token Cheat Sheet", url: "https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_for_Java_Cheat_Sheet.html" },
    { label: "MDN: SubtleCrypto.sign()", url: "https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/sign" },
  ],
};

export default jwt;
