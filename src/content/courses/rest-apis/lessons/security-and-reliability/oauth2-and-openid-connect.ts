import type { Lesson } from "@/types/content";

const oauth2AndOpenIdConnect: Lesson = {
  slug: "oauth2-and-openid-connect",
  title: "OAuth 2.0 and OpenID Connect for APIs",
  level: "advanced",
  minutes: 50,
  summary: "How OAuth 2.0 delegates limited access to APIs with scopes, which grants to use today (authorization code + PKCE, client credentials, refresh), and how OpenID Connect adds identity on top.",
  objectives: [
    "Name the four OAuth 2.0 roles and map them to a real system",
    "Walk through the authorization code flow with PKCE step by step",
    "Use the client credentials grant for service-to-service calls",
    "Explain why the implicit and password grants are deprecated",
    "Distinguish an OIDC ID token from an access token and know which one an API accepts",
  ],
  keyConcepts: ["Resource owner", "Client", "Authorization server", "Resource server", "Authorization code + PKCE", "Client credentials", "Refresh token rotation", "Scopes", "ID token", "Discovery", "Token introspection"],

  what: `**OAuth 2.0** (RFC 6749) is an **authorization delegation** framework: it lets a user (the *resource owner*) grant an application (the *client*) limited access to their data on an API (the *resource server*), without giving the application their password. A dedicated **authorization server** authenticates the user, asks for consent and issues an **access token** describing what the client may do (its **scopes**).

**OpenID Connect (OIDC)** is a thin identity layer built on OAuth 2.0. Where OAuth answers *what may this app access?*, OIDC answers *who is the user who just signed in?* by adding an **ID token** (always a JWT), a standard \`userinfo\` endpoint and discovery metadata. "Sign in with Google/Microsoft/Apple" is OIDC.

The current security guidance is **RFC 9700** (OAuth 2.0 Security Best Current Practice, January 2025), and **OAuth 2.1** (an IETF draft) consolidates it into a simplified core.`,

  why: `Before OAuth, third-party apps asked for your password and stored it ("password anti-pattern"): they got full, permanent access to your account, and revoking one app meant changing your password everywhere.

OAuth fixes this by issuing **scoped, short-lived, revocable tokens** to each app. The same machinery also standardises how your own SPA, mobile app and microservices obtain tokens for your APIs, so the API only has to do one thing: validate an access token. Using a standard identity provider (Keycloak, Auth0, Okta, Microsoft Entra ID, Amazon Cognito) instead of building login yourself gives you MFA, SSO, account recovery and audited security for free.`,

  how: `The **authorization code flow with PKCE** is the default for any app with a user:

1. The client creates a random **code_verifier** and its SHA-256 hash, the **code_challenge**.
2. It redirects the browser to the authorization server's \`/authorize\` endpoint with \`response_type=code\`, \`client_id\`, \`redirect_uri\`, \`scope\`, \`state\` and \`code_challenge\` (+ \`code_challenge_method=S256\`).
3. The user logs in and consents. The authorization server redirects back to \`redirect_uri\` with a short-lived, one-time **authorization code** and the same \`state\`.
4. The client sends the code **and the original code_verifier** to the \`/token\` endpoint over a back channel. The server hashes the verifier, compares it with the stored challenge, and returns an **access token** (plus optionally a **refresh token** and, with OIDC, an **ID token**).
5. The client calls the API with \`Authorization: Bearer <access token>\`. The API validates the token (signature, issuer, audience, expiry, scopes) as in the previous lesson.

PKCE ensures that a stolen authorization code is useless without the verifier, which never left the client.`,

  subtopics: [
    {
      title: "The four roles and the endpoints",
      body: `| Role | Example |
|---|---|
| **Resource owner** | Ada, who owns a calendar |
| **Client** | A scheduling app that wants to read Ada's calendar |
| **Authorization server** | \`auth.example.com\`: login, consent, issues tokens |
| **Resource server** | \`api.example.com\`: the calendar REST API that validates tokens |

Key endpoints on the authorization server: \`/authorize\` (front channel, via browser redirects), \`/token\` (back channel, direct HTTPS POST), \`/revoke\` (RFC 7009), \`/introspect\` (RFC 7662), and for OIDC \`/userinfo\` and \`/.well-known/openid-configuration\`.

Clients are **confidential** (can keep a secret: a backend) or **public** (cannot: SPAs, mobile and desktop apps). Public clients must use PKCE and never embed a client secret.`,
    },
    {
      title: "Authorization code + PKCE (RFC 7636)",
      body: `PKCE (*Proof Key for Code Exchange*, pronounced "pixy") was designed for mobile apps where another app could intercept the redirect, and is now **recommended for every client**, including confidential ones, because it also defeats authorization code injection.

- \`code_verifier\`: 43 to 128 characters of high-entropy random data (unreserved URL characters).
- \`code_challenge = BASE64URL(SHA256(code_verifier))\` with method **S256**. The \`plain\` method should not be used.

\`state\` (a random value tied to the user's session) still protects the redirect against CSRF, and the \`redirect_uri\` must be **exactly** pre-registered: open redirect matching was the cause of many token leaks.`,
      code: {
        language: "text",
        code: `GET https://auth.example.com/authorize
  ?response_type=code
  &client_id=calendar-spa
  &redirect_uri=https%3A%2F%2Fapp.example.com%2Fcallback
  &scope=openid%20profile%20calendar.read
  &state=af0ifjsldkj
  &code_challenge=E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM
  &code_challenge_method=S256

POST https://auth.example.com/token
Content-Type: application/x-www-form-urlencoded

grant_type=authorization_code&code=SplxlOBeZQQYbYS6WxSbIA
&redirect_uri=https%3A%2F%2Fapp.example.com%2Fcallback
&client_id=calendar-spa&code_verifier=dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk`,
      },
    },
    {
      title: "Client credentials for service-to-service",
      body: `When there is no user, for example a billing job calling the orders API, a confidential client authenticates **as itself** with the **client credentials grant**: \`grant_type=client_credentials\` plus its credentials (client secret via HTTP Basic, or better a signed JWT assertion, \`private_key_jwt\`, or mTLS). The access token's \`sub\` is the client, and scopes describe what the service may do.

Cache the access token until shortly before \`expires_in\` elapses instead of requesting a new one on every call: token endpoints are often rate limited.`,
      code: {
        language: "bash",
        code: `curl -s https://auth.example.com/token \\
  -u "billing-worker:$CLIENT_SECRET" \\
  -d grant_type=client_credentials \\
  -d scope="orders.read invoices.write"
# {"access_token":"eyJ...","token_type":"Bearer","expires_in":300,"scope":"orders.read invoices.write"}`,
      },
    },
    {
      title: "Refresh tokens and scopes",
      body: `A **refresh token** lets the client get new access tokens without user interaction (\`grant_type=refresh_token\`). Current best practice (RFC 9700):

- For public clients, refresh tokens must be **sender-constrained** (DPoP) or **rotated**: every use returns a new refresh token and invalidates the old one. If an old one is presented again, the server assumes theft and revokes the whole token family.
- Refresh tokens should have an absolute lifetime and be revoked on logout or password change.

**Scopes** are space-separated strings requested by the client and granted by the user/server, e.g. \`calendar.read calendar.write\`. They limit what the *client* may do on the user's behalf; they do **not** replace the API's own per-user, per-object authorization. A token with \`invoices.read\` still must only read invoices the user is entitled to.`,
    },
    {
      title: "Deprecated grants: implicit and password",
      body: `- **Implicit grant** (\`response_type=token\`) returned the access token directly in the redirect URL fragment. Tokens leaked via browser history, \`Referer\` headers and injected scripts, and there was no way to sender-constrain them. SPAs should use authorization code + PKCE instead (often via a backend-for-frontend that keeps tokens out of the browser entirely).
- **Resource owner password credentials grant** (\`grant_type=password\`) made the client collect the user's password, which defeats the purpose of OAuth, cannot support MFA or federated login, and trains users to type passwords into third-party apps.

RFC 9700 says both **must not** (password) or **should not** (implicit) be used, and OAuth 2.1 removes them.`,
    },
    {
      title: "OpenID Connect: ID tokens, discovery and introspection",
      body: `Requesting the \`openid\` scope turns an OAuth flow into an OIDC login. The token response then includes an **ID token**: a JWT whose \`aud\` is the **client**, with claims like \`sub\`, \`email\`, \`name\`, \`auth_time\` and a \`nonce\` that the client checks.

| | ID token | Access token |
|---|---|---|
| For | The client app | The API (resource server) |
| Says | Who logged in, and how | What the bearer may access |
| \`aud\` | client_id | API identifier |
| Send to APIs? | **No** | Yes |

**Discovery**: \`GET {issuer}/.well-known/openid-configuration\` returns JSON with \`authorization_endpoint\`, \`token_endpoint\`, \`jwks_uri\`, supported scopes and algorithms. Libraries configure themselves from it, and APIs use \`jwks_uri\` to fetch verification keys.

**Introspection** (RFC 7662): for **opaque** access tokens, the API POSTs the token to the authorization server's introspection endpoint and gets back \`{ "active": true, "sub": ..., "scope": ..., "exp": ... }\`. This allows instant revocation at the cost of a network call (usually cached briefly).`,
    },
  ],

  syntax: {
    body: "A token endpoint response (authorization code grant with OIDC):",
    code: {
      language: "json",
      code: `{
  "access_token": "eyJhbGciOiJSUzI1NiIsInR5cCI6ImF0K2p3dCJ9...",
  "token_type": "Bearer",
  "expires_in": 600,
  "refresh_token": "8xLOxBtZp8",
  "scope": "openid profile calendar.read",
  "id_token": "eyJhbGciOiJSUzI1NiJ9..."
}`,
    },
  },

  examples: [
    {
      id: "pkce-s256",
      title: "Computing a PKCE S256 code challenge",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `async function codeChallenge(verifier) {
  const bytes = new TextEncoder().encode(verifier);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  let bin = "";
  for (const b of digest) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\\+/g, "-").replace(/\\//g, "_").replace(/=+$/, "");
}

// The RFC 7636 Appendix B test vector, so the output is reproducible
const verifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
console.log(await codeChallenge(verifier));
console.log(verifier.length >= 43 && verifier.length <= 128);`,
      expectedOutput: `E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM
true`,
      explanation: `The client keeps the verifier secret and sends only the challenge in the browser redirect. At the token endpoint it reveals the verifier; the server recomputes this exact transformation and compares. An attacker who intercepted the authorization code cannot produce a verifier whose hash matches. In production generate the verifier with \`crypto.getRandomValues\`.`,
    },
    {
      id: "authorize-url",
      title: "Building the authorization request",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function authorizeUrl(issuer, params) {
  const url = new URL("/authorize", issuer);
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: params.clientId,
    redirect_uri: params.redirectUri,
    scope: params.scopes.join(" "),
    state: params.state,
    code_challenge: params.challenge,
    code_challenge_method: "S256",
  }).toString();
  return url;
}

const url = authorizeUrl("https://auth.example.com", {
  clientId: "calendar-spa",
  redirectUri: "https://app.example.com/callback",
  scopes: ["openid", "calendar.read"],
  state: "s1",
  challenge: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
});
console.log(url.pathname);
console.log(url.searchParams.get("scope"));
console.log(url.searchParams.get("redirect_uri"));
console.log([...url.searchParams.keys()].length);`,
      expectedOutput: `/authorize
openid calendar.read
https://app.example.com/callback
7`,
      explanation: `\`URLSearchParams\` handles percent-encoding of the redirect URI and the space-separated scope list. Note what is **not** in the URL: no client secret and no code verifier. Everything in the front channel can be observed by the browser, extensions and logs.`,
    },
    {
      id: "token-endpoint-sim",
      title: "Simulating the token endpoint's code exchange checks",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// What an authorization server stores when it issues a code
const codes = new Map([
  ["code-1", { clientId: "calendar-spa", redirectUri: "https://app.example.com/cb", challenge: "CH-abc", used: false, expiresAt: 160 }],
]);
const hash = (verifier) => "CH-" + verifier; // stand-in for BASE64URL(SHA256(v))

function exchange(req, now) {
  const rec = codes.get(req.code);
  if (!rec || rec.expiresAt <= now) return { status: 400, error: "invalid_grant" };
  if (rec.used) return { status: 400, error: "invalid_grant", note: "code reuse: revoke tokens issued from it" };
  if (rec.clientId !== req.clientId || rec.redirectUri !== req.redirectUri) return { status: 400, error: "invalid_grant" };
  if (hash(req.verifier) !== rec.challenge) return { status: 400, error: "invalid_grant", note: "PKCE failed" };
  rec.used = true;
  return { status: 200, token_type: "Bearer", expires_in: 600 };
}

const base = { code: "code-1", clientId: "calendar-spa", redirectUri: "https://app.example.com/cb" };
console.log(exchange({ ...base, verifier: "stolen-guess" }, 100));
console.log(exchange({ ...base, verifier: "abc" }, 100));
console.log(exchange({ ...base, verifier: "abc" }, 101).note);`,
      expectedOutput: `{ status: 400, error: 'invalid_grant', note: 'PKCE failed' }
{ status: 200, token_type: 'Bearer', expires_in: 600 }
code reuse: revoke tokens issued from it`,
      explanation: `Authorization codes are **one-time**, **short-lived** (typically under a minute), **bound to the client and redirect URI**, and **bound to the PKCE challenge**. All failures return the same OAuth error \`invalid_grant\` (RFC 6749 section 5.2). A second use of a code is a strong signal of interception, so RFC 6749 recommends revoking tokens already issued from it.`,
    },
    {
      id: "nest-resource-server",
      title: "Real world: an API as an OIDC resource server",
      level: "real-world",
      language: "typescript",
      filename: "scopes.guard.ts",
      code: `import { createRemoteJWKSet, jwtVerify } from "jose";

const issuer = "https://auth.example.com/realms/shop";
// Discovery: fetch once at startup and read jwks_uri from it
const config = await fetch(issuer + "/.well-known/openid-configuration").then((r) => r.json());
const JWKS = createRemoteJWKSet(new URL(config.jwks_uri));

export async function requireScopes(authorization: string | undefined, needed: string[]) {
  const token = authorization?.replace(/^Bearer /i, "");
  if (!token) return { status: 401 };
  const { payload } = await jwtVerify(token, JWKS, {
    issuer, audience: "orders-api", algorithms: ["RS256"], typ: "at+jwt",
  });
  const granted = new Set(String(payload.scope ?? "").split(" "));
  const missing = needed.filter((s) => !granted.has(s));
  if (missing.length) return { status: 403, wwwAuthenticate: 'Bearer error="insufficient_scope", scope="' + needed.join(" ") + '"' };
  return { status: 200, user: payload.sub };
}`,
      explanation: `The API never sees passwords or the login UI. It discovers the issuer's keys, verifies the access token (checking \`typ: at+jwt\` so an ID token cannot be replayed as an access token), and maps scopes to 403 \`insufficient_scope\` responses. Per-object authorization still happens afterwards in the handler.`,
    },
  ],

  internals: `**Why two channels?** The *front channel* (browser redirects to \`/authorize\` and back) can be seen and tampered with by the user agent, so it only carries the short-lived authorization code. The *back channel* (\`/token\`) is a direct TLS connection where the client proves possession of the PKCE verifier (and its credentials, if confidential) and receives the tokens.

**What the authorization server stores** per code: client_id, redirect_uri, granted scopes, user id, code_challenge, nonce, expiry and a used flag. Per refresh token: the token family id, so that reuse detection can revoke the family.

**OIDC discovery and key rotation**: resource servers cache the JWKS; when a token arrives with an unknown \`kid\`, libraries such as \`jose\` refetch the JWKS (with a cooldown to avoid being used for request amplification). This is how identity providers rotate signing keys without coordination.

**Token exchange** (RFC 8693) lets an API that received a user token obtain a new, narrower token for a downstream service, keeping audiences correct in microservice chains instead of forwarding the original token everywhere.`,

  mistakes: [
    {
      title: "Sending the ID token to the API",
      explanation: "The ID token's audience is the client, not your API, and it is not meant to carry API permissions. APIs must require access tokens with their own `aud`.",
      wrong: { language: "typescript", code: `fetch("/api/orders", { headers: { Authorization: "Bearer " + tokens.id_token } });` },
      right: { language: "typescript", code: `fetch("/api/orders", { headers: { Authorization: "Bearer " + tokens.access_token } });` },
    },
    {
      title: "Using the implicit grant in a new SPA",
      explanation: "Tokens in URL fragments leak and cannot be refreshed safely. Use authorization code + PKCE, ideally with a backend-for-frontend that keeps tokens in an HttpOnly session.",
      wrong: { language: "text", code: `/authorize?response_type=token&client_id=spa&redirect_uri=...` },
      right: { language: "text", code: `/authorize?response_type=code&client_id=spa&code_challenge=...&code_challenge_method=S256&state=...` },
    },
    {
      title: "Treating scopes as the whole authorization model",
      explanation: "`orders.read` says the client may read orders on the user's behalf, not *which* orders. Without an ownership check, any user can read every order (BOLA).",
    },
    {
      title: "Embedding a client secret in a mobile or browser app",
      explanation: "Anything shipped to a device can be extracted. Public clients have no secret; they rely on PKCE and exact redirect URI registration.",
    },
    {
      title: "Loose redirect URI matching",
      explanation: "Wildcards or prefix matches let attackers register `https://app.example.com.evil.net/` or abuse an open redirect to receive codes. Register and compare full URIs exactly.",
    },
  ],

  bestPractices: [
    "Use authorization code + PKCE (S256) for every client with a user; client credentials for machine-to-machine.",
    "Never use the implicit or password grants in new systems.",
    "Validate access tokens at the API with issuer, audience, algorithm and expiry checks; enforce scopes, then per-object rules.",
    "Rotate refresh tokens (or sender-constrain them with DPoP) and revoke the family on reuse.",
    "Register exact redirect URIs and always send and verify `state` (and `nonce` for OIDC).",
    "Configure clients and APIs from the issuer's discovery document instead of hard-coding endpoints and keys.",
    "Use opaque tokens plus introspection (with short caching) where instant revocation matters more than latency.",
  ],

  interview: [
    {
      question: "What problem does PKCE solve, and why is it recommended even for confidential clients?",
      answer: "PKCE binds the authorization code to the client instance that started the flow. The client sends a hash (code_challenge) at `/authorize` and the secret (code_verifier) at `/token`; an attacker who intercepts the code via a malicious app, log or referrer cannot redeem it. For confidential clients it additionally prevents *authorization code injection*, where an attacker injects a stolen code into a victim's session. RFC 9700 therefore recommends PKCE for all clients.",
      level: "intermediate",
    },
    {
      question: "OAuth vs OpenID Connect: what is the difference?",
      answer: "OAuth 2.0 is about **delegated authorization**: issuing access tokens that let a client call an API with certain scopes. It says nothing standard about who the user is. OIDC adds **authentication**: the `openid` scope, an ID token (JWT) describing the login event and user, a userinfo endpoint and discovery. Clients use the ID token to establish a session; APIs use access tokens.",
      level: "beginner",
    },
    {
      question: "How should two backend services authenticate to each other with OAuth?",
      answer: "With the client credentials grant: the calling service authenticates to the authorization server (preferably with `private_key_jwt` or mTLS rather than a shared secret), gets a short-lived access token whose audience is the target API and whose scopes are minimal, caches it until near expiry, and sends it as a bearer token. The target validates it like any access token. If the call is on behalf of a user, token exchange (RFC 8693) can carry the user context with a narrowed audience.",
      level: "advanced",
    },
    {
      question: "Self-contained JWT access tokens vs opaque tokens with introspection?",
      answer: "JWTs are validated locally (no network call, scales well) but cannot be revoked before expiry and expose claims to the client. Opaque tokens reveal nothing and can be revoked instantly, but every validation needs an introspection call (cached for seconds to minutes). Many systems use JWTs with short lifetimes for most APIs and introspection for high-risk operations.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      id: "has-scopes",
      kind: "code",
      language: "javascript",
      title: "Check scopes on an access token",
      difficulty: "easy",
      prompt: "Write `checkScopes(scopeClaim, required)` where `scopeClaim` is the space-separated `scope` claim (possibly undefined) and `required` is an array. Return `{ ok: true }` if every required scope is granted, otherwise `{ ok: false, missing: [...] }` listing missing scopes in the order of `required`.",
      requirements: ["Split on whitespace, ignoring extra spaces", "Treat undefined as no scopes", "Preserve the order of `required` in `missing`"],
      starter: `function checkScopes(scopeClaim, required) {
  return { ok: true };
}`,
      solution: `function checkScopes(scopeClaim, required) {
  const granted = new Set(String(scopeClaim ?? "").split(/\\s+/).filter(Boolean));
  const missing = required.filter((s) => !granted.has(s));
  return missing.length ? { ok: false, missing } : { ok: true };
}`,
      tests: [
        { description: "all granted", call: `checkScopes("openid orders.read orders.write", ["orders.read"])`, expected: { ok: true } },
        { description: "missing one", call: `checkScopes("orders.read", ["orders.read", "orders.write"])`, expected: { ok: false, missing: ["orders.write"] } },
        { description: "undefined claim", call: `checkScopes(undefined, ["a", "b"])`, expected: { ok: false, missing: ["a", "b"] } },
        { description: "extra whitespace", call: `checkScopes("  a   b ", ["b", "a"])`, expected: { ok: true }, hidden: true },
        { description: "prefix is not a match", call: `checkScopes("orders", ["orders.read"])`, expected: { ok: false, missing: ["orders.read"] }, hidden: true },
      ],
      hints: ["Turn the claim into a Set of strings.", "Use `split(/\\s+/)` and `filter(Boolean)` to drop empty strings, then `required.filter(...)`."],
      explanation: "RFC 6749 defines scope as a space-delimited, case-sensitive list. Exact set membership (not substring matching) avoids accidentally treating `orders` as `orders.read`. The missing list feeds the `scope` attribute of a 403 `insufficient_scope` response.",
    },
    {
      id: "pick-grant",
      kind: "code",
      language: "javascript",
      title: "Choose the right OAuth grant",
      difficulty: "medium",
      prompt: "Write `chooseGrant(client)` for `{ hasUser: boolean, canKeySecret: boolean, hasRefreshToken: boolean }`. Return `\"refresh_token\"` if a refresh token is available and there is a user; otherwise `\"authorization_code+pkce\"` when there is a user (regardless of whether it can keep a secret); otherwise `\"client_credentials\"` if it can keep a secret; otherwise `\"unsupported\"` (a public client with no user cannot authenticate as itself).",
      requirements: ["Never return implicit or password", "Prefer refreshing over a new interactive login", "Handle the public-client-without-user case"],
      starter: `function chooseGrant(client) {
  return client.hasUser ? "implicit" : "password";
}`,
      solution: `function chooseGrant({ hasUser, canKeySecret, hasRefreshToken }) {
  if (hasUser && hasRefreshToken) return "refresh_token";
  if (hasUser) return "authorization_code+pkce";
  if (canKeySecret) return "client_credentials";
  return "unsupported";
}`,
      tests: [
        { description: "SPA first login", call: `chooseGrant({ hasUser: true, canKeySecret: false, hasRefreshToken: false })`, expected: "authorization_code+pkce" },
        { description: "web backend login", call: `chooseGrant({ hasUser: true, canKeySecret: true, hasRefreshToken: false })`, expected: "authorization_code+pkce" },
        { description: "cron job", call: `chooseGrant({ hasUser: false, canKeySecret: true, hasRefreshToken: false })`, expected: "client_credentials" },
        { description: "returning user", call: `chooseGrant({ hasUser: true, canKeySecret: false, hasRefreshToken: true })`, expected: "refresh_token", hidden: true },
        { description: "public client without user", call: `chooseGrant({ hasUser: false, canKeySecret: false, hasRefreshToken: false })`, expected: "unsupported", hidden: true },
      ],
      hints: ["The two deprecated grants should never appear.", "Order the checks: refresh first, then user-present, then machine identity."],
      explanation: "This encodes RFC 9700's guidance: authorization code + PKCE for every user-facing client, client credentials only for confidential clients acting as themselves, and refresh tokens to avoid repeated logins.",
    },
    {
      id: "design-oauth",
      kind: "self-check",
      language: "text",
      title: "Design auth for an SPA, a mobile app and a partner integration",
      difficulty: "hard",
      prompt: "Your company has an orders API used by (a) your React SPA, (b) your iOS app, (c) a partner's backend that syncs orders nightly. Describe the OAuth/OIDC client type, grant, token lifetimes and scopes for each, and what the API validates.",
      requirements: ["One section per client", "Token validation rules at the API", "Refresh token strategy"],
      checklist: [
        "SPA: public client (or BFF confidential client) using authorization code + PKCE, no client secret in the bundle",
        "iOS: public client, authorization code + PKCE via the system browser (ASWebAuthenticationSession), refresh token rotation",
        "Partner: confidential client with client credentials, minimal scopes such as `orders.read`, preferably private_key_jwt or mTLS",
        "Access tokens are short-lived (5-15 min); refresh tokens rotate and are revoked on reuse",
        "API validates signature via JWKS, `iss`, `aud`, `exp`, algorithm and scopes, then enforces per-object ownership",
      ],
      solution: `(a) React SPA: preferably a backend-for-frontend (BFF) that is a confidential client; it runs auth code + PKCE, keeps tokens server-side and gives the browser an HttpOnly, Secure, SameSite session cookie. Without a BFF: public client, auth code + PKCE, access token in memory, rotating refresh token.
Scopes: openid profile orders.read orders.write.

(b) iOS: public client, auth code + PKCE in ASWebAuthenticationSession (never an embedded webview), exact redirect URI (claimed https link). Access token 10 min, refresh token rotated on every use, stored in the Keychain.

(c) Partner backend: confidential client, client_credentials with private_key_jwt. Scope orders.read only, token 5 min, cached until expiry. Audience = orders-api.

API: verify with JWKS from discovery; algorithms [RS256]; iss = our issuer; aud = orders-api; exp/nbf with 30 s skew; typ at+jwt; scope check -> 403 insufficient_scope; then ownership/tenant check on every object.`,
      hints: ["Which of the three can keep a secret?", "Which one has no user at all?"],
      explanation: "Each client type maps to a grant by two questions: is there a user, and can the client keep a secret? The API's validation is identical for all three, which is the point of centralising token issuance.",
    },
  ],

  quiz: [
    {
      id: "q-grant-spa",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "Which grant should a new single-page application use to sign users in and call your API?",
      options: ["Implicit", "Resource owner password credentials", "Authorization code with PKCE", "Client credentials"],
      answer: 2,
      optionNotes: ["Deprecated: tokens leak through the URL fragment.", "Deprecated: the app collects passwords.", null, "No user is involved in client credentials, and an SPA cannot keep a secret."],
      explanation: "Authorization code + PKCE is the recommended flow for all user-facing clients (RFC 9700, OAuth 2.1).",
    },
    {
      id: "q-id-token-aud",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What is the `aud` claim of an OIDC ID token?",
      options: ["The API's identifier", "The client_id of the application", "The user's email", "The issuer URL"],
      answer: 1,
      explanation: "ID tokens are for the client. That is why an API must reject them: their audience is not the API.",
    },
    {
      id: "q-pkce-flow",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which values travel in the front-channel `/authorize` redirect?",
      options: ["code_challenge", "state", "code_verifier", "client_secret", "redirect_uri"],
      answers: [0, 1, 4],
      optionNotes: [null, null, "The verifier is only sent to `/token` over the back channel.", "Secrets never go through the browser.", null],
      explanation: "Only non-secret values go through the browser. The verifier and any client authentication go directly to the token endpoint.",
    },
    {
      id: "q-scopes-enough",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "If an access token contains the `invoices.read` scope, the API can return any invoice requested.",
      answer: false,
      explanation: "Scopes limit what the client may do on the user's behalf. The API must still check that the user may access that specific invoice.",
    },
    {
      id: "q-introspection",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "The RFC 7662 endpoint an API calls to check whether an opaque token is active is called token ____.",
      accepted: ["introspection"],
      explanation: "Introspection returns `active` plus metadata such as `sub`, `scope` and `exp`.",
    },
  ],

  recap: [
    "OAuth 2.0 delegates scoped, revocable access; OIDC adds a standard identity layer with ID tokens.",
    "Roles: resource owner, client, authorization server, resource server (your API).",
    "Use authorization code + PKCE for user-facing clients and client credentials for services; never implicit or password.",
    "Refresh tokens should rotate (or be sender-constrained) and be revoked on reuse.",
    "APIs accept access tokens (their `aud`), never ID tokens; they discover keys via `.well-known/openid-configuration` and `jwks_uri`.",
    "Scopes restrict the client; per-object authorization in the API is still required.",
  ],

  flashcards: [
    { id: "fc-pkce", kind: "definition", front: "PKCE in one sentence", back: "The client sends SHA-256(verifier) to `/authorize` and the verifier to `/token`, proving the code redeemer started the flow." },
    { id: "fc-roles", kind: "concept", front: "Four OAuth roles", back: "Resource owner, client, authorization server, resource server." },
    { id: "fc-deprecated", kind: "interview", front: "Which OAuth grants are deprecated and why?", back: "Implicit (tokens in URL, leaks) and password (app handles user passwords, no MFA). Use auth code + PKCE." },
    { id: "fc-discovery", kind: "syntax", front: "OIDC discovery URL", back: "`{issuer}/.well-known/openid-configuration`, which includes `jwks_uri`, `token_endpoint`, `authorization_endpoint`." },
    { id: "fc-idtoken", kind: "mistake", front: "Can an API accept an ID token as a bearer token?", back: "No. Its `aud` is the client; APIs require access tokens issued for their own audience." },
  ],

  references: [
    { label: "RFC 6749: OAuth 2.0", url: "https://www.rfc-editor.org/rfc/rfc6749" },
    { label: "RFC 7636: PKCE", url: "https://www.rfc-editor.org/rfc/rfc7636" },
    { label: "RFC 9700: OAuth 2.0 Security Best Current Practice", url: "https://www.rfc-editor.org/rfc/rfc9700" },
    { label: "RFC 7662: Token Introspection", url: "https://www.rfc-editor.org/rfc/rfc7662" },
    { label: "OpenID Connect Core 1.0", url: "https://openid.net/specs/openid-connect-core-1_0.html" },
    { label: "OAuth 2.1 draft", url: "https://datatracker.ietf.org/doc/draft-ietf-oauth-v2-1/" },
  ],
};

export default oauth2AndOpenIdConnect;
