# GraphQL: Schemas, Resolvers and Performance: Coverage Map

Every curriculum topic → module → lesson (→ subtopic). Status ✅ = covered with explanation, examples, exercises and quiz.

| Topic | Module | Lesson | Subtopic / where | Status |
|---|---|---|---|---|
| What GraphQL is; spec vs implementations | 01 schema-and-operations | graphql-fundamentals | "The specification versus implementations" | ✅ |
| Request/response over HTTP, partial data | 01 schema-and-operations | graphql-fundamentals | "The request and response over HTTP"; example `partial-data` | ✅ |
| GraphQL vs REST | 01 schema-and-operations | graphql-fundamentals | "GraphQL versus REST" | ✅ |
| Introspection and tooling | 01 schema-and-operations | graphql-fundamentals | "Introspection and tooling" | ✅ |
| Scalars and object types | 01 schema-and-operations | sdl-and-type-system | "Built-in scalars and object types" | ✅ |
| Lists and non-null modifiers | 01 schema-and-operations | sdl-and-type-system | "Lists and non-null modifiers" | ✅ |
| Enums and input types | 01 schema-and-operations | sdl-and-type-system | "Enums and input types" | ✅ |
| Interfaces and unions | 01 schema-and-operations | sdl-and-type-system | "Interfaces and unions" | ✅ |
| Custom scalars, directives, descriptions | 01 schema-and-operations | sdl-and-type-system | "Custom scalars, directives and descriptions" | ✅ |
| Operations, names, arguments | 01 schema-and-operations | queries-variables-fragments | "Operations, names and arguments" | ✅ |
| Aliases | 01 schema-and-operations | queries-variables-fragments | "Aliases" | ✅ |
| Variables and default values | 01 schema-and-operations | queries-variables-fragments | "Variables and default values" | ✅ |
| Fragments and colocation | 01 schema-and-operations | queries-variables-fragments | "Fragments and fragment colocation" | ✅ |
| Inline fragments, `__typename`, `@include`/`@skip` | 01 schema-and-operations | queries-variables-fragments | "Inline fragments, __typename and directives" | ✅ |
| Mutations and the input/payload pattern | 01 schema-and-operations | mutations-and-subscriptions | "Mutation syntax and the input/payload pattern" | ✅ |
| Serial execution of root mutation fields | 01 schema-and-operations | mutations-and-subscriptions | "Serial execution of root mutation fields" (mechanics in 02 execution-algorithm) | ✅ |
| Subscriptions and transports (graphql-ws, SSE) | 01 schema-and-operations | mutations-and-subscriptions | "Defining and consuming subscriptions"; "Transports: graphql-ws, SSE and alternatives" | ✅ |
| Resolver map, default resolver | 02 execution-and-performance | resolvers | "The resolver map and the default resolver"; exercise `implement-resolve-field` | ✅ |
| parent / args / context / info | 02 execution-and-performance | resolvers | "parent and the resolver chain"; "context: per-request dependencies"; "args and info" | ✅ |
| Resolving interfaces and unions | 02 execution-and-performance | resolvers | "Resolving interfaces and unions" | ✅ |
| Thin resolvers, services | 02 execution-and-performance | resolvers | "Thin resolvers, fat services"; self-check `design-context-factory` | ✅ |
| Execution algorithm: parse, validate, execute | 02 execution-and-performance | execution-algorithm | "Parse and validate" | ✅ |
| CollectFields, field merging | 02 execution-and-performance | execution-algorithm | "CollectFields: fragments, directives and merging" | ✅ |
| Parallel queries vs serial mutations | 02 execution-and-performance | execution-algorithm | "Parallel queries, serial mutations" | ✅ |
| Value completion and null propagation | 02 execution-and-performance | execution-algorithm | "CompleteValue and null propagation" | ✅ |
| Errors array (path, locations) | 02 execution-and-performance | execution-algorithm | "The errors array" (error design in 03 errors-as-data) | ✅ |
| Introspection meta-fields | 02 execution-and-performance | execution-algorithm | "Introspection and meta-fields" | ✅ |
| N+1 problem | 02 execution-and-performance | n-plus-one-and-dataloader | "Spotting N+1 in a resolver tree"; example `n-plus-one-count` | ✅ |
| DataLoader batching and batch function contract | 02 execution-and-performance | n-plus-one-and-dataloader | "The batch function contract"; "Scheduling: what counts as one batch"; examples `mini-dataloader`, `nested-batching`; exercises `order-by-keys`, `implement-loader` | ✅ |
| DataLoader per-request cache, clear/prime after mutations | 02 execution-and-performance | n-plus-one-and-dataloader | "The per-request cache, clear and prime"; example `mutation-stale-cache` | ✅ |
| Lookahead joins, ORM batching, plan-based execution | 02 execution-and-performance | n-plus-one-and-dataloader | "Alternatives and complements to DataLoader"; self-check `audit-n-plus-one` | ✅ |
| Query complexity / cost analysis | 04 production | query-cost-and-security | "Anatomy of an expensive query"; "Cost (complexity) analysis" (listed under module 02 in the curriculum; taught once in 04 to avoid duplication) | ✅ |
| Depth limiting | 04 production | query-cost-and-security | "Depth limiting" | ✅ |
| Timeouts, budgets, rate limiting by cost | 04 production | query-cost-and-security | "Timeouts, budgets and rate limiting by cost" | ✅ |
| Persisted queries (trusted documents vs APQ) | 04 production | query-cost-and-security | "Persisted queries: trusted documents vs APQ" | ✅ |
| Introspection in production, input validation | 04 production | query-cost-and-security | "Introspection, suggestions and input validation" | ✅ |
| Caching (CDN/GET, cache hints, response, data layer, client) | 04 production | caching | all subtopics; contrast with DataLoader cache in "Data-layer caching vs the DataLoader cache" | ✅ |
| Nullability design | 03 api-design | schema-design-and-nullability | "Nullability: guarantees vs resilience" | ✅ |
| Demand-driven schema design | 03 api-design | schema-design-and-nullability | "Demand-driven design, not database mirroring" | ✅ |
| Mutation design (specific mutations, input/payload) | 03 api-design | schema-design-and-nullability | "Specific mutations with input and payload types" | ✅ |
| Schema evolution and `@deprecated`, breaking changes | 03 api-design | schema-design-and-nullability | "Evolving without versions: additive changes and @deprecated" (CI schema checks in 04 federation-and-schema-approaches) | ✅ |
| Global IDs and the Node interface | 03 api-design | schema-design-and-nullability | "Global IDs and the Node interface" | ✅ |
| Offset vs cursor pagination | 03 api-design | pagination-connections | "Offset vs cursor pagination" | ✅ |
| Relay connections (edges, pageInfo) | 03 api-design | pagination-connections | "The Connection, Edge and PageInfo types" | ✅ |
| Opaque keyset cursors | 03 api-design | pagination-connections | "Opaque cursors that encode keyset values" | ✅ |
| Page-size limits and totalCount | 03 api-design | pagination-connections | "Limits, defaults and totalCount" | ✅ |
| Errors array, partial data, error codes | 03 api-design | errors-as-data | "Anatomy of the errors array and partial data"; "Error codes in extensions" | ✅ |
| Error masking in production | 03 api-design | errors-as-data | "Masking unexpected errors in production" | ✅ |
| Errors as data (userErrors, result unions) | 03 api-design | errors-as-data | "Errors as data: userErrors payloads"; "Errors as data: result unions" | ✅ |
| Authentication into context | 03 api-design | authentication-and-authorization | "Authentication into the context" | ✅ |
| Authorization in the business layer; field/type rules | 03 api-design | authentication-and-authorization | "Authorize in the business layer, not only in resolvers"; "Field-level and type-level rules" | ✅ |
| Auth directives and NestJS guards | 03 api-design | authentication-and-authorization | "Directives and NestJS guards" | ✅ |
| Leak paths (subscriptions, introspection, node) | 03 api-design | authentication-and-authorization | "Subscriptions, introspection and other leak paths" | ✅ |
| Code-first vs schema-first | 04 production | federation-and-schema-approaches | "Schema-first"; "Code-first with NestJS 11"; "Choosing an approach" (listed under module 03 in the curriculum; taught once in 04) | ✅ |
| Federation basics (stitching vs Federation 2, entities, query plans) | 04 production | federation-and-schema-approaches | "Schema stitching vs Federation 2"; "Query plans and entity resolution" | ✅ |
| Schema registry, checks, observability | 04 production | federation-and-schema-approaches | "Schema registry, checks and observability" | ✅ |

## Notes on placement

- Complexity/depth limiting, caching and persisted queries were planned for module 02 but were already taught in depth in module 04 (`query-cost-and-security`, `caching`). Module 02 builds the execution and batching foundations they rely on and its introduction points forward to module 04 instead of repeating them.
- Code-first vs schema-first and federation basics were planned for module 03 and are taught in module 04 (`federation-and-schema-approaches`); module 03's introduction points there.
