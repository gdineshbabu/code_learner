# REST API Design course: curriculum coverage

Curriculum source: `task.md` has no section of its own for REST API design. The course scope comes
from the API bullets of "COURSE 06: Node.js – Complete Backend Course" (REST API development,
error handling, authentication, JWT, security, rate limiting, CORS) and "COURSE 07: NestJS –
Professional Backend Engineering" (REST APIs, Swagger, authentication, JWT, role-based
authorization, validation, serialization, caching, security), plus the course's own objectives in
`index.ts` (resource modelling, HTTP semantics, pagination, filtering, versioning, problem details,
OpenAPI). Those bullets are taught here as framework-independent API design; the Express, NestJS and
Node.js courses cover the framework and runtime mechanics.

5 modules, 19 lessons. Examples target HTTP semantics per RFC 9110/9111, Node.js 24 LTS,
Express 5, NestJS 11, PostgreSQL 17 and OpenAPI 3.1. Runnable examples simulate request handling
with plain JavaScript objects.

## Topic map

| # | Topic | Module | Lesson (subtopics) | Status |
|---|---|---|---|---|
| 1 | What REST is: client-server, layered system, statelessness, cacheability, uniform interface, code on demand | 01 rest-foundations | rest-constraints (Client-server and layered system; Statelessness; Cacheability; Uniform interface; Code on demand) | ✅ |
| 2 | Richardson Maturity Model and HATEOAS | 01 rest-foundations | rest-constraints (Richardson Maturity Model and HATEOAS) | ✅ |
| 3 | Resource modelling: collections, items, naming rules, identifiers | 01 rest-foundations | resource-modelling (Collections, items and naming rules; Identifiers) | ✅ |
| 4 | Sub-resources, nesting depth, singletons and non-CRUD actions | 01 rest-foundations | resource-modelling (Sub-resources and how deep to nest; Modelling actions that are not CRUD; Singletons) | ✅ |
| 5 | Representation design: JSON conventions, ids, money, dates, envelopes, embedding and links | 01 rest-foundations | representation-design (Resource vs representation; Naming and structural conventions; Ids, numbers and money; Dates and times; Envelopes, embedding and links) | ✅ |
| 6 | Serialization: hiding internals in responses | 01 rest-foundations | representation-design (examples: response serializer, expand parameter) | ✅ |
| 7 | HTTP methods: GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS; safety and idempotency | 02 http-semantics | http-methods-and-idempotency (all subtopics) | ✅ |
| 8 | PUT vs PATCH, JSON Merge Patch (RFC 7396) and JSON Patch (RFC 6902) | 02 http-semantics | http-methods-and-idempotency (PUT; PATCH with JSON Merge Patch; PATCH with JSON Patch) | ✅ |
| 9 | Status codes: 2xx, 3xx, 4xx, 5xx; 401 vs 403 vs 404; 429; 200-with-error anti-pattern | 02 http-semantics | status-codes (all subtopics) | ✅ |
| 10 | Headers, Content-Type, content negotiation, 406 vs 415, Vary, custom headers | 02 http-semantics | headers-and-content-negotiation (Header roles; Content-Type and media types; Accept and q-values; 406 vs 415; Vary; Custom headers) | ✅ |
| 11 | CORS (preflight for APIs) | 02 http-semantics | headers-and-content-negotiation (CORS preflight for APIs); security angle in 05 authorization-and-api-security (CORS is not authorization) | ✅ |
| 12 | HTTP caching: private vs shared caches, Cache-Control, freshness, Vary, per-endpoint policy | 03 caching-and-collections | http-caching (all subtopics) | ✅ |
| 13 | Conditional requests: ETags, Last-Modified, 304, If-Match/412/428 optimistic concurrency | 03 caching-and-collections | conditional-requests-and-etags (all subtopics) | ✅ |
| 14 | Pagination: offset/page, cursor (keyset), stable ordering, Link headers, totals and limits | 03 caching-and-collections | pagination (all subtopics) | ✅ |
| 15 | Filtering, sorting, search and sparse fieldsets; query validation | 03 caching-and-collections | filtering-sorting-and-field-selection (all subtopics) | ✅ |
| 16 | Error handling: RFC 9457 problem details, extension members, validation errors | 04 errors-versioning-docs | problem-details-error-format (The standard members; Extension members; Validation errors) | ✅ |
| 17 | Central exception mapping (Express 5, NestJS 11 exception filters) and not leaking internals | 04 errors-versioning-docs | problem-details-error-format (Mapping exceptions centrally; Security: never leak internals) | ✅ |
| 18 | API evolution: compatible vs breaking changes, tolerant reader | 04 errors-versioning-docs | api-versioning-and-evolution (Compatible vs breaking changes; The tolerant reader pattern) | ✅ |
| 19 | Versioning strategies (URI, header, media type, date-based) and NestJS versioning | 04 errors-versioning-docs | api-versioning-and-evolution (Where to put the version; Date-based versioning; Versioning in NestJS 11) | ✅ |
| 20 | Deprecation and Sunset headers | 04 errors-versioning-docs | api-versioning-and-evolution (Deprecation and Sunset headers) | ✅ |
| 21 | OpenAPI 3.1 / Swagger: structure, schemas, security schemes | 04 errors-versioning-docs | openapi-documentation (Document structure; Schemas: what changed in 3.1; Security schemes) | ✅ |
| 22 | Design-first vs code-first, `@nestjs/swagger`, lint/generate/diff/contract tests | 04 errors-versioning-docs | openapi-documentation (Design-first vs code-first; Code-first with @nestjs/swagger; Keeping docs in sync) | ✅ |
| 23 | Authentication vs authorization | 05 security-and-reliability | api-keys-and-jwt (Authentication vs authorization) | ✅ |
| 24 | API keys: design, hashing, prefixes, scopes, rotation | 05 security-and-reliability | api-keys-and-jwt (Designing API keys) | ✅ |
| 25 | Bearer tokens and JWT: anatomy, safe verification, HS256 vs RS256/ES256, JWKS, lifetimes | 05 security-and-reliability | api-keys-and-jwt (Bearer tokens; Anatomy of a JWT; Verifying a JWT safely; HS256 vs RS256/ES256, JWKS and token lifetimes) | ✅ |
| 26 | OAuth 2.0 roles, authorization code + PKCE, client credentials, refresh tokens, scopes, deprecated grants | 05 security-and-reliability | oauth2-and-openid-connect (The four roles; Authorization code + PKCE; Client credentials; Refresh tokens and scopes; Deprecated grants) | ✅ |
| 27 | OpenID Connect: ID tokens, discovery, token introspection | 05 security-and-reliability | oauth2-and-openid-connect (OpenID Connect: ID tokens, discovery and introspection) | ✅ |
| 28 | Role-based authorization: RBAC, ABAC, scopes | 05 security-and-reliability | authorization-and-api-security (RBAC, ABAC and scopes) | ✅ |
| 29 | Object- and property-level authorization (BOLA/IDOR, mass assignment, data exposure) | 05 security-and-reliability | authorization-and-api-security (Object-level authorization; Property-level authorization) | ✅ |
| 30 | API security: OWASP API Security Top 10 (2023), input validation, TLS, secrets | 05 security-and-reliability | authorization-and-api-security (The OWASP API Security Top 10; Input validation, TLS and secrets) | ✅ |
| 31 | Rate limiting: fixed/sliding window, token/leaky bucket, keys, quotas | 05 security-and-reliability | rate-limiting (Fixed window and sliding window; Token bucket and leaky bucket; Choosing the key and the limits) | ✅ |
| 32 | 429, Retry-After, RateLimit headers; distributed limiting with Redis | 05 security-and-reliability | rate-limiting (Communicating limits; Distributed rate limiting with Redis) | ✅ |
| 33 | Idempotency keys: header contract, fingerprint, storage, retention, concurrency, natural idempotency | 05 security-and-reliability | idempotency-keys (all subtopics) | ✅ |
| 34 | Timeouts, deadlines and deadline propagation | 05 security-and-reliability | retries-timeouts-and-backoff (Timeouts and deadlines) | ✅ |
| 35 | Retries: what is safe and useful to retry, retry amplification | 05 security-and-reliability | retries-timeouts-and-backoff (What is safe and useful to retry) | ✅ |
| 36 | Exponential backoff and jitter | 05 security-and-reliability | retries-timeouts-and-backoff (Exponential backoff and jitter) | ✅ |
| 37 | Retry budgets and circuit breakers | 05 security-and-reliability | retries-timeouts-and-backoff (Retry budgets and circuit breakers) | ✅ |

## Module assignments

| Module | Assignment |
|---|---|
| 01 rest-foundations | Design the resource model for a food-delivery API |
| 02 http-semantics | HTTP contract for a task-tracker API |
| 03 caching-and-collections | A cacheable, paginated product catalogue |
| 04 errors-versioning-docs | Error format, versioning policy and OpenAPI contract for an Orders API |
| 05 security-and-reliability | Secure and harden a Payments API (auth, authorization, rate limits, idempotency, resilient SDK) |

## Deliberately covered elsewhere

- Framework mechanics (Express routing and middleware, NestJS guards, pipes and interceptors, Passport): Express and NestJS courses.
- Password hashing, sessions and cookies: Express and Node.js courses.
- Redis internals and caching patterns beyond HTTP caching: databases and system design courses.
