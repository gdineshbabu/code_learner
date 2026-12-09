# NestJS course: curriculum coverage

Maps every bullet in `task.md` lines 845–893 (COURSE 07: NestJS – Professional Backend Engineering)
to the module and lesson that teaches it.

Format: `NN module-slug` → `lesson-slug` (subtopic, where useful).

## Fundamentals and architecture

| Bullet | Module | Lesson |
|---|---|---|
| NestJS fundamentals | 01 `fundamentals` | `nestjs-architecture` |
| Project structure | 01 `fundamentals` | `project-structure-cli` |
| Modules | 02 `modules-and-dependency-injection` | `modules` |
| Controllers | 03 `controllers-and-dtos` | `controllers-rest-routing` |
| Providers | 02 `modules-and-dependency-injection` | `providers-dependency-injection` |
| Dependency injection | 02 `modules-and-dependency-injection` | `providers-dependency-injection`; scopes in `injection-scopes-lifecycle` |
| Services | 02 `modules-and-dependency-injection` | `providers-dependency-injection` |

## Request handling

| Bullet | Module | Lesson |
|---|---|---|
| DTOs | 03 `controllers-and-dtos` | `dtos-validation-serialization` |
| Pipes | 04 `request-pipeline` | `pipes-guards-custom-decorators` |
| Guards | 04 `request-pipeline` | `pipes-guards-custom-decorators` |
| Interceptors | 04 `request-pipeline` | `interceptors-exception-filters` |
| Middleware | 04 `request-pipeline` | `request-lifecycle-middleware` |
| Exception filters | 04 `request-pipeline` | `interceptors-exception-filters` |
| Custom decorators | 04 `request-pipeline` | `pipes-guards-custom-decorators` |
| Validation | 03 `controllers-and-dtos` | `dtos-validation-serialization`; WebSocket validation in 08 `websockets-gateways` |
| Serialization | 03 `controllers-and-dtos` | `dtos-validation-serialization` |
| REST APIs | 03 `controllers-and-dtos` | `controllers-rest-routing` |
| Swagger | 07 `file-uploads-and-api-docs` | `openapi-swagger` |

## Authentication and authorization

| Bullet | Module | Lesson |
|---|---|---|
| Authentication | 05 `authentication-authorization` | `passport-jwt-authentication` |
| JWT | 05 `authentication-authorization` | `passport-jwt-authentication` |
| Role-based authorization | 05 `authentication-authorization` | `role-based-authorization` |
| Passport | 05 `authentication-authorization` | `passport-jwt-authentication` |

## Data

| Bullet | Module | Lesson |
|---|---|---|
| PostgreSQL integration | 06 `databases-prisma-typeorm` | `prisma-postgresql` (PrismaService, pooling) |
| Prisma/TypeORM | 06 `databases-prisma-typeorm` | `prisma-postgresql` (Prisma); `transactions-migrations-typeorm` (TypeORM with @nestjs/typeorm) |
| Repository pattern | 06 `databases-prisma-typeorm` | `transactions-migrations-typeorm` (The repository pattern in Nest) |
| Transactions | 06 `databases-prisma-typeorm` | `transactions-migrations-typeorm` (Prisma transactions; isolation levels and retries) |
| Relationships | 06 `databases-prisma-typeorm` | `prisma-postgresql` (Models and relations); TypeORM relations in `transactions-migrations-typeorm` |
| Migrations | 06 `databases-prisma-typeorm` | `transactions-migrations-typeorm` (Prisma Migrate, TypeORM migrations, expand and contract) |

## Files, background work and real time

| Bullet | Module | Lesson |
|---|---|---|
| File uploads | 07 `file-uploads-and-api-docs` | `file-uploads` |
| AWS S3 integration | 07 `file-uploads-and-api-docs` | `s3-storage` |
| Background jobs | 08 `queues-caching-websockets` | `background-jobs-queues` |
| Queues | 08 `queues-caching-websockets` | `background-jobs-queues` (BullMQ) |
| Redis | 08 `queues-caching-websockets` | `redis-caching` (cache, locks, rate limits); also BullMQ backend and Socket.IO adapter in `background-jobs-queues`, `websockets-gateways` |
| WebSockets | 08 `queues-caching-websockets` | `websockets-gateways` |
| Caching | 08 `queues-caching-websockets` | `redis-caching` |
| Microservices | 09 `microservices` | `microservices-transports`; `microservice-patterns` (sagas, idempotent consumers, contracts, resilience) |

## Quality and operations

| Bullet | Module | Lesson |
|---|---|---|
| Testing | 10 `testing-performance-production` | `testing-nestjs` |
| Performance | 10 `testing-performance-production` | `performance-scaling` |
| Security | 10 `testing-performance-production` | `security-production-deployment`; OWASP review in 11 `capstone-quality-launch` |
| Production deployment | 10 `testing-performance-production` | `security-production-deployment`; Kubernetes rollout in 11 `capstone-quality-launch` |

## Complete real-world backend project

| Requirement | Module | Lessons |
|---|---|---|
| Include a complete real-world backend project | 11 `capstone-order-management-api` | `capstone-architecture-domain`, `capstone-checkout-payments`, `capstone-quality-launch` (Orderly order-management API) |
