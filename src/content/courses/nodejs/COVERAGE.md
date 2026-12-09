# Node.js course: curriculum coverage

Maps every bullet in `task.md` lines 794–844 (COURSE 06: Node.js – Complete Backend Course)
to the module and lesson that teaches it.

Format: `module-slug` → `lesson-slug` (subtopic, where useful).

## Runtime and internals

| Bullet | Module | Lesson |
|---|---|---|
| Node.js introduction | 01 `introduction` | `what-is-nodejs` |
| Node.js architecture | 01 `introduction` | `node-architecture` |
| V8 engine | 01 `introduction` | `node-architecture` (V8: the engine) |
| libuv | 01 `introduction` | `node-architecture` (libuv: the event loop and async I/O); deepened in 02 `thread-pool-non-blocking-io` |
| Event loop | 02 `event-loop` | `event-loop-phases` |
| Event loop phases | 02 `event-loop` | `event-loop-phases` (timers, poll, check phases; nextTick vs microtasks) |
| Call stack | 01 `introduction` | `node-architecture` (One call stack, run-to-completion) |
| Thread pool | 02 `event-loop` | `thread-pool-non-blocking-io` (Which operations use the thread pool) |
| Non-blocking I/O | 02 `event-loop` | `thread-pool-non-blocking-io` (Blocking vs non-blocking, sync vs async) |

## Modules and npm

| Bullet | Module | Lesson |
|---|---|---|
| Modules | 03 `modules-and-npm` | `commonjs-and-es-modules` |
| CommonJS | 03 `modules-and-npm` | `commonjs-and-es-modules` |
| ES Modules | 03 `modules-and-npm` | `commonjs-and-es-modules` |
| npm | 03 `modules-and-npm` | `npm-and-package-json` |
| package.json | 03 `modules-and-npm` | `npm-and-package-json` |

## Core modules

| Bullet | Module | Lesson |
|---|---|---|
| File system | 04 `core-modules` | `file-system` |
| Path module | 04 `core-modules` | `path-and-os` |
| OS module | 04 `core-modules` | `path-and-os` |
| Events | 05 `events-streams-buffers` | `events-and-eventemitter` |
| EventEmitter | 05 `events-streams-buffers` | `events-and-eventemitter` |
| Streams | 05 `events-streams-buffers` | `streams` |
| Buffers | 05 `events-streams-buffers` | `buffers` |

## HTTP and APIs

| Bullet | Module | Lesson |
|---|---|---|
| HTTP module | 06 `http-servers-and-rest` | `http-module-and-servers` |
| Creating servers | 06 `http-servers-and-rest` | `http-module-and-servers` (Creating a server and listening) |
| Request and response lifecycle | 06 `http-servers-and-rest` | `http-module-and-servers` (reading the request, writing the response, keep-alive, closing) |
| REST API development | 06 `http-servers-and-rest` | `rest-api-and-routing` |
| Middleware | 06 `http-servers-and-rest` | `middleware-and-error-handling` (Writing middleware, Ordering middleware) |
| Routing | 06 `http-servers-and-rest` | `rest-api-and-routing` (Express 5 routing and path syntax; router from scratch) |
| Error handling | 06 `http-servers-and-rest` | `middleware-and-error-handling` (central error handler, operational vs programmer errors, process-level handlers) |

## Authentication and security

| Bullet | Module | Lesson |
|---|---|---|
| Authentication | 07 `authentication-and-security` | `authentication-and-password-hashing` |
| JWT | 07 `authentication-and-security` | `jwt` |
| Password hashing | 07 `authentication-and-security` | `authentication-and-password-hashing` |
| File uploads | 07 `authentication-and-security` | `web-security-essentials` (Handling file uploads safely) |
| Security | 07 `authentication-and-security` | `web-security-essentials` (helmet headers, input validation, prototype pollution, OWASP Top 10 mapping) |
| Rate limiting | 07 `authentication-and-security` | `web-security-essentials` (Rate limiting algorithms and where counters live) |
| CORS | 07 `authentication-and-security` | `web-security-essentials` (CORS: what it is and what it is not) |

## Configuration and logging

| Bullet | Module | Lesson |
|---|---|---|
| Logging | 08 `configuration-and-logging` | `logging` |
| Environment variables | 08 `configuration-and-logging` | `environment-variables` |

## Scaling and concurrency

| Bullet | Module | Lesson |
|---|---|---|
| Worker threads | 09 `scaling-and-concurrency` | `worker-threads` |
| Child processes | 09 `scaling-and-concurrency` | `child-processes` |
| Clustering | 09 `scaling-and-concurrency` | `clustering` |

## Performance, testing and deployment

| Bullet | Module | Lesson |
|---|---|---|
| Performance | 10 `performance-testing-deployment` | `performance-and-profiling` |
| Memory management | 10 `performance-testing-deployment` | `memory-management` |
| Testing | 10 `performance-testing-deployment` | `testing` |
| Production deployment | 10 `performance-testing-deployment` | `production-deployment` (process managers vs containers, Docker, graceful shutdown, health checks, checklist); multi-core scaling links to 09 `clustering` |
