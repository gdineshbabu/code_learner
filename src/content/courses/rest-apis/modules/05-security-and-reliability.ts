import type { Module } from "@/types/content";
import apiKeysAndJwt from "../lessons/security-and-reliability/api-keys-and-jwt";
import oauth2AndOpenIdConnect from "../lessons/security-and-reliability/oauth2-and-openid-connect";
import authorizationAndApiSecurity from "../lessons/security-and-reliability/authorization-and-api-security";
import rateLimiting from "../lessons/security-and-reliability/rate-limiting";
import idempotencyKeys from "../lessons/security-and-reliability/idempotency-keys";
import retriesTimeoutsAndBackoff from "../lessons/security-and-reliability/retries-timeouts-and-backoff";

const mod: Module = {
  slug: "security-and-reliability",
  title: "Security and Reliability",
  level: "advanced",
  introduction: "A public API is attacked, overloaded and called over unreliable networks from day one. This module covers both halves of running one safely. Security: identifying callers with API keys, bearer tokens and JWTs; delegating access with OAuth 2.0 and OpenID Connect; deciding what each caller may do and defending against the OWASP API Security Top 10. Reliability: protecting capacity with rate limits and quotas, making non-idempotent operations safe to retry with idempotency keys, and building clients that use timeouts, deadlines, jittered backoff and circuit breakers instead of turning small failures into outages.",
  objectives: [
    "Authenticate API clients with hashed, scoped API keys and correctly verified JWT bearer tokens",
    "Choose the right OAuth 2.0 grant (authorization code + PKCE, client credentials) and distinguish OIDC ID tokens from access tokens",
    "Enforce object- and property-level authorization and mitigate the OWASP API Security Top 10 (2023)",
    "Implement and communicate rate limits with 429, Retry-After and RateLimit headers across many instances",
    "Make POST and PATCH retry-safe with Idempotency-Key and design resilient clients with timeouts, backoff with jitter, retry budgets and circuit breakers",
  ],
  lessons: [apiKeysAndJwt, oauth2AndOpenIdConnect, authorizationAndApiSecurity, rateLimiting, idempotencyKeys, retriesTimeoutsAndBackoff],
  quiz: [
    {
      id: "m5-jwt-checks",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which checks must an API perform before trusting a JWT access token?",
      options: [
        "Verify the signature with an algorithm from a fixed allow-list",
        "Check `iss` and `aud` match the expected issuer and this API",
        "Check `exp` (and `nbf`) with a small clock-skew tolerance",
        "Decode the payload with base64 and trust `sub` if it is present",
        "Use whatever algorithm the token's `alg` header names",
      ],
      answers: [0, 1, 2],
      optionNotes: [null, null, null, "Decoding is not verifying: anyone can forge an unsigned payload.", "Letting the token choose the algorithm enables `alg: none` and key-confusion attacks."],
      explanation: "Pin the algorithm, verify the signature, and validate issuer, audience and time claims. Decoding alone proves nothing.",
    },
    {
      id: "m5-oauth-grant",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A nightly billing job (no user involved) must call the Invoices API. Which OAuth 2.0 grant fits?",
      options: ["Authorization code with PKCE", "Implicit", "Client credentials", "Resource owner password credentials"],
      answer: 2,
      optionNotes: ["Requires a user to log in and consent.", "Deprecated and meant for browser apps.", null, "Deprecated; and there is no user password involved here."],
      explanation: "Client credentials authenticates the client itself for machine-to-machine access, with scopes limited to what the job needs.",
    },
    {
      id: "m5-bola",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "What is the vulnerability in this handler?",
      code: { language: "typescript", code: `app.get("/v1/invoices/:id", authenticate, async (req, res) => {
  const invoice = await db.invoices.findById(req.params.id);
  if (!invoice) return res.status(404).end();
  res.json(invoice);
});` },
      options: [
        "None: the route is authenticated",
        "Broken Object Level Authorization: any authenticated user can read any invoice by id",
        "It should return 410 instead of 404",
        "It is vulnerable to SQL injection because of the id",
      ],
      answer: 1,
      explanation: "Authentication says who is calling, not whether they own invoice `id`. Scope the lookup by tenant/owner (OWASP API1:2023 BOLA).",
    },
    {
      id: "m5-rate-limit",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Your API runs on 8 instances with an in-memory limit of 100 requests/minute per key. Customers observe they can make about 800. What is the fix?",
      options: [
        "Lower the per-instance limit to 12",
        "Keep limiter state in a shared store such as Redis and update it atomically",
        "Use sticky sessions",
        "Return 503 instead of 429",
      ],
      answer: 1,
      explanation: "Per-instance counters multiply the limit by the instance count. A shared store with atomic INCR or Lua scripts enforces one limit; dividing the limit only works with perfectly even routing.",
    },
    {
      id: "m5-idempotency",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A mobile app's `POST /orders` times out. It retries with the same `Idempotency-Key` while the first request is still being processed on another instance. What should the second request receive?",
      options: ["201 with a second order", "409 Conflict, then the stored 201 on a later retry", "422 Unprocessable Content", "500 Internal Server Error"],
      answer: 1,
      explanation: "The key is claimed but not completed, so the duplicate gets 409; once the original finishes, retries replay its stored 201. 422 is for the same key with a different payload.",
    },
    {
      id: "m5-backoff",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "When a 429 response includes `Retry-After: 30`, a well-behaved client should wait about 30 seconds instead of its own computed backoff delay.",
      answer: true,
      explanation: "The server knows when capacity returns; `Retry-After` takes precedence over the client's jittered exponential backoff.",
    },
    {
      id: "m5-cors",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Restricting `Access-Control-Allow-Origin` to your own front-end domain prevents other servers from calling your API.",
      answer: false,
      explanation: "CORS is enforced by browsers only. Scripts, servers and curl ignore it, so every request must still be authenticated and authorized.",
    },
  ],
  assignment: {
    title: "Secure and harden a Payments API",
    brief: "You own a small multi-tenant Payments API (`POST /v1/payments`, `GET /v1/payments/{id}`, `POST /v1/payments/{id}/refunds`) used by merchant back-ends and a first-party mobile app. Design and implement (in Express 5 or NestJS 11, or as a detailed design with runnable simulations) the security and reliability layer the platform team requires before launch, plus a client SDK function that calls the API resiliently.",
    requirements: [
      "Authentication: merchant API keys (prefixed, SHA-256 hashed at rest, scoped, rotatable) and OAuth 2.0 access tokens (JWT verified against the issuer's JWKS with pinned algorithms, `iss`, `aud` and `exp` checks) for the mobile app",
      "Authorization: scopes per operation (`payments:read`, `payments:write`, `refunds:write`) and tenant-scoped object lookups so no merchant can read or refund another's payment; DTOs that reject unknown fields",
      "Rate limiting: per-key token bucket in Redis with plan-based limits, a stricter limit on refunds, and 429 responses with `Retry-After`, `RateLimit-Policy`/`RateLimit` headers and problem details",
      "Idempotency: `Idempotency-Key` required on both POST endpoints, scoped per merchant, with fingerprinting, atomic claim, replay, 400/409/422 handling and 24-hour retention",
      "Client SDK: a `createPayment` function with per-attempt timeouts, an overall deadline, retries only for transient failures, full-jitter backoff that honours `Retry-After`, and one idempotency key per payment",
      "A short threat model listing at least five OWASP API Security Top 10 (2023) risks and the control that mitigates each",
    ],
    acceptanceCriteria: [
      "Requests without credentials get 401 with `WWW-Authenticate`; valid credentials without the required scope get 403",
      "A merchant requesting another merchant's payment id receives 404 and the attempt is logged",
      "A token signed with `alg: none`, an unexpected algorithm, a wrong audience or an expired `exp` is rejected",
      "Exceeding the limit returns 429 with a correct `Retry-After`, and the limit holds when the API runs on several instances",
      "Sending the same payment twice with one key creates exactly one payment; the same key with a different amount returns 422",
      "The SDK makes at most 3 attempts, never retries 4xx other than 408/429, and gives up before the deadline",
    ],
    stretchGoals: [
      "Add a circuit breaker around the external payment provider with a fallback that returns 503 and `Retry-After`",
      "Support API key rotation with two active keys per merchant and usage tracking for the old key",
      "Propagate the remaining deadline to downstream services in a request header and stop work when it is exceeded",
      "Use PostgreSQL row-level security as a second layer of tenant isolation",
    ],
  },
  summary: [
    "Authentication identifies the caller (API keys for server integrations, OAuth 2.0 access tokens for delegated access); authorization decides what that caller may do with each object and property.",
    "Verify JWTs fully: pinned algorithms, signature via JWKS, `iss`, `aud`, `exp`; APIs accept access tokens, never OIDC ID tokens.",
    "Use authorization code + PKCE for user-facing apps and client credentials for machine-to-machine calls; implicit and password grants are deprecated.",
    "Most API breaches are authorization bugs (BOLA, property-level exposure, mass assignment): scope every query by tenant and owner and allow-list fields.",
    "Rate limit by key, tenant and route with token buckets or sliding windows in Redis, and reject with 429 + Retry-After + problem details.",
    "Idempotency keys give POST and PATCH safe retries: scope, fingerprint, claim atomically, execute once, replay.",
    "Resilient clients set timeouts and deadlines, retry only safe transient failures with jittered backoff, respect Retry-After, and use retry budgets and circuit breakers to avoid retry storms.",
  ],
};

export default mod;
