# Content coverage

Every course in `task.md` is implemented, and every curriculum bullet maps to a lesson.
The per-course maps below list, bullet by bullet, the module and lesson that teach it.
`npm run validate:content` checks the structure of every lesson and runs every runnable
example, exercise solution and starter (25 courses, 592 lessons, 0 errors, 0 warnings).

_Generated 2026-12-09 from `src/content/courses`._

## Totals per course

| Course | Modules | Lessons | Examples | Exercises | Quiz questions | Flashcards | Visualizations |
|---|---:|---:|---:|---:|---:|---:|---:|
| [JavaScript](src/content/courses/javascript/) | 15 | 74 | 370 | 206 | 528 | 362 | 30 |
| [TypeScript](src/content/courses/typescript/) | 10 | 26 | 122 | 74 | 207 | 130 | 3 |
| [HTML](src/content/courses/html/) | 6 | 13 | 60 | 32 | 107 | 58 | 3 |
| [CSS](src/content/courses/css/) | 8 | 27 | 108 | 59 | 186 | 115 | 13 |
| [React](src/content/courses/react/) | 19 | 46 | 197 | 116 | 354 | 222 | 30 |
| [Next.js](src/content/courses/nextjs/) | 10 | 26 | 110 | 58 | 214 | 129 | 8 |
| [Node.js](src/content/courses/nodejs/) | 10 | 26 | 101 | 57 | 175 | 121 | 8 |
| [Express](src/content/courses/express/) | 5 | 12 | 50 | 26 | 95 | 54 | 4 |
| [NestJS](src/content/courses/nestjs/) | 11 | 28 | 112 | 57 | 185 | 129 | 8 |
| [REST APIs](src/content/courses/rest-apis/) | 5 | 19 | 79 | 48 | 129 | 93 | 5 |
| [GraphQL](src/content/courses/graphql/) | 4 | 14 | 56 | 31 | 97 | 66 | 2 |
| [PostgreSQL](src/content/courses/postgresql/) | 12 | 30 | 146 | 89 | 208 | 135 | 6 |
| [Database Design](src/content/courses/database-design/) | 5 | 13 | 54 | 37 | 92 | 64 | 4 |
| [Redis](src/content/courses/redis/) | 6 | 16 | 64 | 36 | 114 | 73 | 6 |
| [Git](src/content/courses/git/) | 7 | 16 | 64 | 37 | 107 | 67 | 7 |
| [DSA](src/content/courses/dsa/) | 13 | 29 | 117 | 87 | 211 | 132 | 17 |
| [System Design](src/content/courses/system-design/) | 11 | 25 | 100 | 74 | 198 | 128 | 13 |
| [AWS](src/content/courses/aws/) | 10 | 28 | 110 | 79 | 220 | 143 | 21 |
| [DevOps](src/content/courses/devops/) | 7 | 17 | 68 | 50 | 125 | 85 | 4 |
| [Docker](src/content/courses/docker/) | 6 | 14 | 70 | 34 | 99 | 65 | 4 |
| [Kubernetes](src/content/courses/kubernetes/) | 6 | 14 | 56 | 30 | 105 | 71 | 8 |
| [CI/CD](src/content/courses/cicd/) | 4 | 9 | 36 | 27 | 68 | 45 | 4 |
| [Gen AI](src/content/courses/generative-ai/) | 10 | 25 | 106 | 69 | 201 | 125 | 9 |
| [Python](src/content/courses/python/) | 12 | 27 | 133 | 54 | 219 | 133 | 5 |
| [SE Fundamentals](src/content/courses/software-engineering/) | 6 | 18 | 83 | 53 | 147 | 93 | 4 |
| **Total (25 courses)** | **218** | **592** | **2572** | **1520** | **4391** | **2838** | **226** |

"Quiz questions" counts lesson knowledge checks plus module quizzes. "Visualizations" counts
lessons with an interactive visualization attached.

## How `task.md` maps to courses

`task.md` lists 24 technologies; the catalogue has 25 courses because "COURSE 12: AWS Cloud
and DevOps" is split into AWS, DevOps, Docker, Kubernetes and CI/CD, and "COURSE 03: HTML5
and CSS3" is split into HTML and CSS. Technologies that `task.md` names without a detailed
syllabus (Express, REST APIs, GraphQL, Redis, Python, Software engineering, Database design)
use the course's own objectives as the curriculum; their coverage maps say so.

| `task.md` section | Course(s) | Coverage map |
|---|---|---|
| COURSE 01: JavaScript | JavaScript | [part A](src/content/courses/javascript/COVERAGE-part-a.md), [part B](src/content/courses/javascript/COVERAGE-part-b.md), [part C](src/content/courses/javascript/COVERAGE-part-c.md) |
| COURSE 02: TypeScript | TypeScript | [COVERAGE](src/content/courses/typescript/COVERAGE.md) |
| COURSE 03: HTML5 and CSS3 | HTML, CSS | [HTML](src/content/courses/html/COVERAGE.md), [CSS](src/content/courses/css/COVERAGE.md) |
| COURSE 04: React.js | React | [part A](src/content/courses/react/COVERAGE-part-a.md), [part B](src/content/courses/react/COVERAGE-part-b.md) |
| COURSE 05: Next.js | Next.js | [COVERAGE](src/content/courses/nextjs/COVERAGE.md) |
| COURSE 06: Node.js | Node.js, Express | [Node.js](src/content/courses/nodejs/COVERAGE.md), [Express](src/content/courses/express/COVERAGE.md) |
| COURSE 07: NestJS | NestJS | [COVERAGE](src/content/courses/nestjs/COVERAGE.md) |
| REST APIs, GraphQL (technology list) | REST APIs, GraphQL | [REST](src/content/courses/rest-apis/COVERAGE.md), [GraphQL](src/content/courses/graphql/COVERAGE.md) |
| COURSE 08: Database and PostgreSQL | PostgreSQL, Database design, Redis | [PostgreSQL](src/content/courses/postgresql/COVERAGE.md), [Database design](src/content/courses/database-design/COVERAGE.md), [Redis](src/content/courses/redis/COVERAGE.md) |
| COURSE 09: Git and GitHub | Git | [COVERAGE](src/content/courses/git/COVERAGE.md) |
| COURSE 10: Data Structures and Algorithms | DSA | [COVERAGE](src/content/courses/dsa/COVERAGE.md) |
| COURSE 11: System Design | System Design | [COVERAGE](src/content/courses/system-design/COVERAGE.md) |
| COURSE 12: AWS Cloud and DevOps | AWS, DevOps, Docker, Kubernetes, CI/CD | [AWS](src/content/courses/aws/COVERAGE.md), [DevOps](src/content/courses/devops/COVERAGE.md), [Docker](src/content/courses/docker/COVERAGE.md), [Kubernetes](src/content/courses/kubernetes/COVERAGE.md), [CI/CD](src/content/courses/cicd/COVERAGE.md) |
| COURSE 13: Generative AI and LLM Engineering | Generative AI | [COVERAGE](src/content/courses/generative-ai/COVERAGE.md) |
| Python, Software Engineering Fundamentals (technology list) | Python, SE Fundamentals | [Python](src/content/courses/python/COVERAGE.md), [SE](src/content/courses/software-engineering/COVERAGE.md) |

## What can run in the browser

- **JavaScript and TypeScript** examples and exercises run in a sandboxed Web Worker (TypeScript is type-stripped, not type-checked).
- **SQL** runs on PGlite (PostgreSQL compiled to WebAssembly) against the seed dataset in `src/lib/code-execution/sql-seed.ts`.
- **Everything else** (Python, shell, Dockerfiles, YAML, architecture and design) is syntax-highlighted and practised through self-check exercises with checklists and reference solutions.
