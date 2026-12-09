# Express.js course: curriculum coverage

Curriculum source: `task.md` has no section of its own for Express. The course scope comes from
the web-framework bullets of "COURSE 06: Node.js – Complete Backend Course" (REST API development,
middleware, routing, error handling, authentication, JWT, password hashing, security, rate limiting,
CORS, logging, environment variables, testing, performance, production deployment). Those bullets
are taught here *in Express terms*. The Node.js course covers the runtime topics (event loop
internals, streams, buffers, worker threads, clustering).

5 modules, 12 lessons. All examples target Express 5 on Node.js 24 LTS. Express 4 behaviour is
called out where it differs.

## Topic map

| # | Topic | Module | Lesson (subtopics) | Status |
|---|---|---|---|---|
| 1 | Creating an app, `listen`, the app as a request listener | 01 fundamentals | app-setup-and-routing (Creating the app and starting the server) | ✅ |
| 2 | Routing: methods, paths, first-match ordering | 01 fundamentals | app-setup-and-routing (Route methods and first-match ordering) | ✅ |
| 3 | Route parameters, named wildcards, optional segments (path-to-regexp v8) | 01 fundamentals | app-setup-and-routing (Express 5 path syntax; Query strings are not part of the path) | ✅ |
| 4 | `express.Router`, `app.route`, `router.param`, mounting, `mergeParams` | 01 fundamentals | app-setup-and-routing (express.Router, app.route and router.param) | ✅ |
| 5 | Request API: params, query, body, headers | 01 fundamentals | request-and-response (Reading the request) | ✅ |
| 6 | Response API: status, json, send, redirect, one response per request | 01 fundamentals | request-and-response (Sending a response; Exactly one response per request) | ✅ |
| 7 | `res.locals` and content negotiation (`res.format`) | 01 fundamentals | request-and-response (res.locals and content negotiation) | ✅ |
| 8 | Middleware pipeline, order, `next`, `next('route')` | 02 middleware-and-errors | middleware-pipeline (Where middleware can be attached; Skipping ahead) | ✅ |
| 9 | Built-in and third-party middleware | 02 middleware-and-errors | middleware-pipeline (Built-in middleware; Popular third-party middleware) | ✅ |
| 10 | Writing custom middleware (factories, request IDs) | 02 middleware-and-errors | middleware-pipeline (Writing your own middleware) | ✅ |
| 11 | Error-handling middleware and 404s | 02 middleware-and-errors | error-handling (Error-handling middleware) | ✅ |
| 12 | Async errors: Express 5 vs Express 4 | 02 middleware-and-errors | error-handling (Async errors: Express 5 vs Express 4) | ✅ |
| 13 | HTTP error classes, operational vs programmer errors | 02 middleware-and-errors | error-handling (HTTP error classes; Operational vs programmer errors) | ✅ |
| 14 | REST API development: input validation with Zod | 03 building-apis | validation-with-zod (Schemas for each part of the request; A reusable validate middleware; Strip, strict or passthrough; Validation vs authorization vs business rules) | ✅ |
| 15 | Static files and SPA fallback | 03 building-apis | static-files-and-templating (Configuring express.static; Single-page app fallback) | ✅ |
| 16 | Server-side templating and XSS-safe escaping | 03 building-apis | static-files-and-templating (View engines and res.render; Escaping and XSS) | ✅ |
| 17 | Structuring larger apps: layers, controllers, services, DI, `createApp` | 03 building-apis | structuring-larger-apps (Layer-based vs feature-based folders; Keep Express out of services; Dependency injection without a framework) | ✅ |
| 18 | Environment variables and validated configuration | 03 building-apis | structuring-larger-apps (Configuration as a validated module); extended in 05 production-readiness (Production configuration and NODE_ENV) | ✅ |
| 19 | Password hashing | 04 auth-and-security | authentication-sessions-and-jwt (Hashing passwords) | ✅ |
| 20 | Authentication with sessions and secure cookies | 04 auth-and-security | authentication-sessions-and-jwt (Sessions with express-session; Cookie flags) | ✅ |
| 21 | JWT verification, refresh tokens and revocation | 04 auth-and-security | authentication-sessions-and-jwt (Verifying JWTs correctly; Sessions vs JWTs, refresh tokens and revocation) | ✅ |
| 22 | Authorization (roles and ownership) | 04 auth-and-security | authentication-sessions-and-jwt (exercises: Role and ownership authorization) | ✅ |
| 23 | Security headers (helmet, CSP) | 04 auth-and-security | security-hardening (helmet and Content Security Policy) | ✅ |
| 24 | CORS | 04 auth-and-security | security-hardening (CORS done right) | ✅ |
| 25 | Rate limiting and `trust proxy` | 04 auth-and-security | security-hardening (Rate limiting behind a proxy) | ✅ |
| 26 | Input sanitisation, injection, prototype pollution, CSRF | 04 auth-and-security | security-hardening (Input sanitisation and injection; CSRF for cookie-authenticated apps) | ✅ |
| 27 | Testing strategy (unit, HTTP, integration, end-to-end) | 05 testing-and-production | testing-with-supertest (The testing pyramid for an Express service) | ✅ |
| 28 | `node:test` and `node:assert/strict` | 05 testing-and-production | testing-with-supertest (node:test and node:assert/strict) | ✅ |
| 29 | Supertest, `request.agent` for cookie sessions | 05 testing-and-production | testing-with-supertest (Supertest: requests, assertions and agents) | ✅ |
| 30 | Test doubles: fakes, stubs, spies, mocks | 05 testing-and-production | testing-with-supertest (Test doubles: fakes, stubs, spies and mocks) | ✅ |
| 31 | Integration tests against PostgreSQL | 05 testing-and-production | testing-with-supertest (Integration tests with a real database) | ✅ |
| 32 | Logging: pino, pino-http, levels, redaction, request IDs | 05 testing-and-production | production-readiness (Structured logging with pino and pino-http; Log levels and what to log) | ✅ |
| 33 | `NODE_ENV=production` and secrets | 05 testing-and-production | production-readiness (Production configuration and NODE_ENV) | ✅ |
| 34 | Health checks: liveness, readiness, startup | 05 testing-and-production | production-readiness (Liveness, readiness and startup checks) | ✅ |
| 35 | Graceful shutdown, keep-alive timeouts, uncaught exceptions | 05 testing-and-production | production-readiness (Graceful shutdown and keep-alive timeouts; Uncaught exceptions and unhandled rejections) | ✅ |
| 36 | Performance: event-loop blocking, profiling, load testing | 05 testing-and-production | performance-deployment-and-migration (Keep the event loop free and measure first) | ✅ |
| 37 | Compression, ETags and Cache-Control | 05 testing-and-production | performance-deployment-and-migration (Compression and HTTP caching) | ✅ |
| 38 | Clustering and horizontal scaling (stateless processes) | 05 testing-and-production | performance-deployment-and-migration (Using all CPU cores: cluster, processes and replicas) | ✅ |
| 39 | Production deployment: Docker image, reverse proxy, CI | 05 testing-and-production | performance-deployment-and-migration (Deploying: Docker image, reverse proxy and trust proxy) | ✅ |
| 40 | Migrating from Express 4 to Express 5 | 05 testing-and-production | performance-deployment-and-migration (Migrating from Express 4 to Express 5); individual changes introduced in 01, 02 and 03 | ✅ |

## Mapping to the Node.js curriculum bullets (task.md, COURSE 06)

| Node.js bullet | Where Express covers it |
|---|---|
| REST API development | 01 fundamentals, 03 building-apis |
| Middleware | 02 middleware-pipeline |
| Routing | 01 app-setup-and-routing |
| Error handling | 02 error-handling |
| Authentication, JWT, Password hashing | 04 authentication-sessions-and-jwt |
| Security, Rate limiting, CORS | 04 security-hardening |
| Logging | 05 production-readiness |
| Environment variables | 03 structuring-larger-apps, 05 production-readiness |
| Testing | 05 testing-with-supertest |
| Performance, Clustering | 05 performance-deployment-and-migration (framework view; runtime internals in the Node.js course) |
| Production deployment | 05 production-readiness, 05 performance-deployment-and-migration |
| File uploads | Not covered as a lesson. The Node.js course covers streaming uploads. Module 03 (Serving uploads from the app's public folder) covers storing and serving uploaded files safely |

## Deliberate merges

- Routing and the request/response API are split into two lessons in module 01. Every later module builds on them.
- Static files and templating share one lesson because both concern serving non-JSON responses and share the escaping/path-safety concerns.
- Logging, configuration, health checks and graceful shutdown share one lesson ("production readiness") because together they are what an orchestrator needs from a service.
- Performance, deployment and the Express 5 migration share the final lesson. The migration subtopic consolidates changes taught earlier (path syntax in 01, async errors in 02, `req.query` in 03) into one checklist instead of repeating them.
