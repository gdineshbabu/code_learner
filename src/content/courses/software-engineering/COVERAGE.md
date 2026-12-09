# Software Engineering Fundamentals: Coverage Map

Every course objective and curriculum topic (from `index.ts`) → module → lesson (→ subtopic). Status ✅ = covered with explanation, examples, exercises and quiz.

## Course objectives

| Objective (index.ts) | Module | Lessons |
|---|---|---|
| Explain how programs execute: CPU, memory, processes and threads | 01 how-programs-run | cpu-memory-and-data, processes-and-threads, compilation-and-interpretation |
| Write clean, readable code and refactor safely | 02 clean-code | naming-and-functions, code-smells, refactoring-safely |
| Apply SOLID and common design patterns | 03 design-principles | solid-principles, creational-and-structural-patterns, behavioral-patterns |
| Test at the right levels | 04 testing | testing-fundamentals, test-doubles, tdd-and-test-design |
| Work effectively in teams: reviews, estimation and documentation | 05 teamwork | version-control-workflows, code-review, agile-estimation-and-documentation |
| Structure systems with sound architecture, robust error handling, observability and secure coding practices | 06 engineering-practices | software-architecture-basics, error-handling-and-defensive-programming, secure-coding-basics |

## Topics

| Topic | Module | Lesson | Subtopic / where | Status |
|---|---|---|---|---|
| CPU and fetch-decode-execute | 01 how-programs-run | cpu-memory-and-data | "The CPU and the fetch-decode-execute cycle" | ✅ |
| Memory hierarchy and caches | 01 how-programs-run | cpu-memory-and-data | "The memory hierarchy: registers, caches, RAM, disk" | ✅ |
| Stack and heap | 01 how-programs-run | cpu-memory-and-data | "Stack and heap" | ✅ |
| Binary, hex and data representation | 01 how-programs-run | cpu-memory-and-data | "Bits, bytes, binary and hexadecimal" | ✅ |
| Floating point limits | 01 how-programs-run | cpu-memory-and-data | "Floating point numbers and their limits" | ✅ |
| Processes | 01 how-programs-run | processes-and-threads | "Processes: isolation and cost" | ✅ |
| Threads, scheduling, context switches | 01 how-programs-run | processes-and-threads | "Threads, scheduling and context switches" | ✅ |
| Concurrency vs parallelism | 01 how-programs-run | processes-and-threads | "Concurrency vs parallelism" | ✅ |
| Event loop, tasks and microtasks | 01 how-programs-run | processes-and-threads | "The event loop: tasks and microtasks" | ✅ |
| Race conditions, locks, deadlocks | 01 how-programs-run | processes-and-threads | "Race conditions, locks and deadlocks" | ✅ |
| Worker threads for CPU-bound work | 01 how-programs-run | processes-and-threads | "Worker threads for CPU-bound work" | ✅ |
| Lexing and parsing, ASTs | 01 how-programs-run | compilation-and-interpretation | "Lexing and parsing: from text to an AST" | ✅ |
| Compilation vs interpretation | 01 how-programs-run | compilation-and-interpretation | "Ahead-of-time compilation vs interpretation" | ✅ |
| Bytecode and VMs | 01 how-programs-run | compilation-and-interpretation | "Bytecode and virtual machines" | ✅ |
| JIT compilation (V8) | 01 how-programs-run | compilation-and-interpretation | "Just-in-time compilation in V8" | ✅ |
| Transpilers and toolchain | 01 how-programs-run | compilation-and-interpretation | "Transpilers and the JavaScript toolchain" | ✅ |
| Garbage collection | 01 how-programs-run | compilation-and-interpretation | "Garbage collection" | ✅ |
| Intention-revealing names | 02 clean-code | naming-and-functions | "Intention-revealing names" | ✅ |
| Small functions, one level of abstraction | 02 clean-code | naming-and-functions | "Small functions that do one thing"; "One level of abstraction per function" | ✅ |
| Parameters, flag arguments, options objects | 02 clean-code | naming-and-functions | "Parameters, flag arguments and options objects" | ✅ |
| Guard clauses | 02 clean-code | naming-and-functions | "Guard clauses instead of deep nesting" | ✅ |
| Comments and formatting/linters | 02 clean-code | naming-and-functions | "Comments: explain why, not what"; "Formatting and linters" | ✅ |
| DRY, KISS, YAGNI | 02 clean-code | code-smells | "Duplication, DRY and the rule of three"; "KISS and YAGNI" | ✅ |
| Code smells (long function, primitive obsession, feature envy, shotgun surgery, dead code) | 02 clean-code | code-smells | smell subtopics | ✅ |
| Shared mutable state | 02 clean-code | code-smells | "Shared mutable state" | ✅ |
| Characterization tests for legacy code | 02 clean-code | refactoring-safely | "Characterization tests for legacy code" | ✅ |
| Refactoring workflow and catalogue | 02 clean-code | refactoring-safely | "Small steps and the refactoring workflow"; catalogue subtopics | ✅ |
| Technical debt, boy-scout rule, when not to refactor | 02 clean-code | refactoring-safely | "Technical debt and the boy-scout rule"; "When not to refactor" | ✅ |
| SOLID (SRP, OCP, LSP, ISP, DIP) | 03 design-principles | solid-principles | one subtopic per principle | ✅ |
| Dependency injection | 03 design-principles | solid-principles | "Dependency Inversion Principle (DIP) and dependency injection" | ✅ |
| Coupling, cohesion, composition over inheritance | 03 design-principles | solid-principles | "Coupling, cohesion and composition over inheritance" | ✅ |
| Creational patterns (factory, builder, singleton) | 03 design-principles | creational-and-structural-patterns | "Factory and factory functions"; "Builder"; "Singleton and why ES modules already are one" | ✅ |
| Structural patterns (adapter, decorator, facade, proxy) | 03 design-principles | creational-and-structural-patterns | pattern subtopics | ✅ |
| Behavioral patterns (strategy, observer, command, state, iterator, chain of responsibility) | 03 design-principles | behavioral-patterns | pattern subtopics | ✅ |
| Pattern anti-patterns | 03 design-principles | behavioral-patterns | "Anti-patterns: god objects, pattern-itis and friends" | ✅ |
| Test levels (unit, integration, E2E, contract) | 04 testing | testing-fundamentals | "Unit, integration, end-to-end and contract tests" | ✅ |
| Test pyramid / trophy | 04 testing | testing-fundamentals | "The test pyramid and the testing trophy" | ✅ |
| Arrange-Act-Assert, good tests | 04 testing | testing-fundamentals | "Arrange-Act-Assert"; "What makes a good test" | ✅ |
| Coverage and its limits; test runners | 04 testing | testing-fundamentals | "Code coverage and its limits"; "Test runners in the JavaScript ecosystem" | ✅ |
| Test doubles (dummy, stub, spy, mock, fake) | 04 testing | test-doubles | "Dummy, stub, spy, mock and fake" | ✅ |
| DI for testability, controlling time/randomness | 04 testing | test-doubles | "Dependency injection makes code testable"; "Controlling time and randomness" | ✅ |
| Over-mocking | 04 testing | test-doubles | "Over-mocking and when to use the real thing" | ✅ |
| TDD red-green-refactor | 04 testing | tdd-and-test-design | "Red-green-refactor" | ✅ |
| Partitioning, boundary values, table-driven tests | 04 testing | tdd-and-test-design | "Equivalence partitioning and boundary value analysis"; "Table-driven tests and test naming" | ✅ |
| Property-based and mutation testing | 04 testing | tdd-and-test-design | "Property-based testing"; "Mutation testing" | ✅ |
| Flaky tests | 04 testing | tdd-and-test-design | "Flaky tests: causes and fixes" | ✅ |
| Commits, atomic commits, Conventional Commits | 05 teamwork | version-control-workflows | "Why version control, and commits as snapshots"; "Atomic commits and good commit messages"; "Conventional Commits" | ✅ |
| Branching strategies | 05 teamwork | version-control-workflows | "Branching strategies: trunk-based, GitHub flow and GitFlow" | ✅ |
| Pull requests, merge strategies | 05 teamwork | version-control-workflows | "Pull requests and merge strategies" | ✅ |
| Semantic versioning, changelogs, monorepo vs polyrepo | 05 teamwork | version-control-workflows | "Semantic versioning and changelogs"; "Monorepo vs polyrepo" | ✅ |
| Code reviews | 05 teamwork | code-review | all subtopics (goals, small PRs, what to look for, feedback, automation, turnaround) | ✅ |
| Pair and mob programming | 05 teamwork | code-review | "Turnaround time, pair and mob programming" | ✅ |
| Agile, Scrum, Kanban | 05 teamwork | agile-estimation-and-documentation | "The Agile Manifesto"; "Scrum: roles, events and artifacts"; "Kanban: visualise flow and limit work in progress" | ✅ |
| User stories and acceptance criteria | 05 teamwork | agile-estimation-and-documentation | "User stories and acceptance criteria" | ✅ |
| Estimation, velocity, forecasting | 05 teamwork | agile-estimation-and-documentation | "Estimation techniques"; "Velocity, forecasting and their pitfalls" | ✅ |
| Documentation and ADRs | 05 teamwork | agile-estimation-and-documentation | "Documentation that stays useful" | ✅ |
| What architecture is, quality attributes | 06 engineering-practices | software-architecture-basics | "What architecture is: decisions that are expensive to change"; "Quality attributes and trade-offs" | ✅ |
| Layered architecture, separation of concerns | 06 engineering-practices | software-architecture-basics | "Separation of concerns and layered architecture" | ✅ |
| Ports and adapters, dependency rule | 06 engineering-practices | software-architecture-basics | "Ports and adapters (hexagonal) and the dependency rule"; exercise `layer-violations` | ✅ |
| Module coupling/cohesion, instability metric | 06 engineering-practices | software-architecture-basics | "Coupling and cohesion between modules"; exercise `instability-metric` | ✅ |
| Modular monolith vs microservices, Conway's law | 06 engineering-practices | software-architecture-basics | "Modular monolith vs microservices"; "Conway's law"; self-check `architecture-decision` | ✅ |
| Error classification, fail fast, parse at the boundary | 06 engineering-practices | error-handling-and-defensive-programming | "Programmer errors, operational errors and expected outcomes"; "Fail fast and validate at the boundary" | ✅ |
| Exceptions vs result objects, error cause chains | 06 engineering-practices | error-handling-and-defensive-programming | "Throwing vs returning result objects"; "Custom error classes and the cause chain" | ✅ |
| Retries, backoff, jitter, idempotency | 06 engineering-practices | error-handling-and-defensive-programming | "Retries, exponential backoff, jitter and idempotency" | ✅ |
| Observability: logs, metrics, traces | 06 engineering-practices | error-handling-and-defensive-programming | "Structured logging and observability: logs, metrics, traces" | ✅ |
| Assertions and invariants | 06 engineering-practices | error-handling-and-defensive-programming | "Assertions and invariants" | ✅ |
| Threat modelling (STRIDE) | 06 engineering-practices | secure-coding-basics | "Threat modelling: attack surface, trust boundaries and STRIDE"; self-check `threat-model-password-reset` | ✅ |
| Injection (SQL, shell, path traversal) | 06 engineering-practices | secure-coding-basics | "Injection: keep data and code separate"; examples `sql-injection-vs-parameters`, `path-traversal-guard` | ✅ |
| XSS and output encoding | 06 engineering-practices | secure-coding-basics | "Cross-site scripting (XSS) and context-aware encoding"; exercise `escape-html` | ✅ |
| Authn vs authz, IDOR, least privilege | 06 engineering-practices | secure-coding-basics | "Authentication vs authorization, and deny by default"; example `deny-by-default-authorization` | ✅ |
| Password hashing and secrets management | 06 engineering-practices | secure-coding-basics | "Passwords and secrets" | ✅ |
| Supply-chain security, security in the workflow | 06 engineering-practices | secure-coding-basics | "Supply chain and security in the development workflow" | ✅ |
| Open redirects | 06 engineering-practices | secure-coding-basics | exercise `safe-redirect` | ✅ |

## Applications (index.ts)

| Application | Where |
|---|---|
| Every software project | All modules |
| Code reviews | 05 teamwork / code-review; review checklists reused in 02, 03, 06 |
| Technical leadership | 05 teamwork / agile-estimation-and-documentation (ADRs, estimation); 06 engineering-practices / software-architecture-basics (architecture decisions, Conway's law) |
