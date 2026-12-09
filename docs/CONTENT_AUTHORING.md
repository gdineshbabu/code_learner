# Content Authoring Guide

Course content is **pure, strongly typed data**. The platform renders it with
reusable components, so adding a technology never requires touching page code.

## Where things live

```text
src/types/content.ts                    ← the schema (read this first)
src/content/courses/index.ts            ← registry of all courses (catalogue order)
src/content/courses/<course>/index.ts   ← course metadata + ordered module list
src/content/courses/<course>/modules/NN-<module-slug>.ts   ← one Module per file (default export)
src/content/courses/<course>/lessons/<module-slug>/<lesson-slug>.ts  ← optional: split big modules
src/content/courses/<course>/COVERAGE.md ← curriculum coverage map for that course
src/content/projects/*.ts               ← project library
src/content/paths.ts                    ← learning paths / roadmap
src/lib/code-execution/sql-seed.ts      ← dataset every SQL exercise runs against
```

Reference lesson (the quality bar):
`src/content/courses/javascript/modules/01-introduction.ts` → `howJavaScriptExecutes`.

## Adding a course

1. Create `src/content/courses/<slug>/index.ts` exporting a `Course` (copy an existing one).
2. Add module files and list them, in order, in `modules: [...]`.
3. Register the course in `src/content/courses/index.ts`.
4. Run `npm run validate:content -- <slug>` until it reports 0 errors.

## Hierarchy

Course → Module → Lesson (topic) → Subtopic.

Group 2–6 closely related curriculum bullets into one lesson; each bullet becomes
a **subtopic** (or a whole lesson if it is big, e.g. "Closures" or "Event loop").
Every curriculum bullet must be covered somewhere and listed in `COVERAGE.md`.

## Every lesson has all 13 parts

| # | Field | Minimum |
|---|---|---|
| 1 | `what` | 150 chars, plain language |
| 2 | `why` | 120 chars, real-world problem it solves |
| 3 | `how` | 150 chars, the mechanism |
| – | `subtopics` | ≥ 2, each ≥ 80 chars, optional `code` |
| 4 | `syntax` | optional but expected for code topics |
| 5 | `examples` | ≥ 2; aim for basic → intermediate → advanced → real-world |
| 6 | `visualization` | optional; only ids from `VisualizationId` |
| 7 | `internals` | ≥ 120 chars, what happens behind the scenes |
| 8 | `mistakes` | ≥ 2, with `wrong`/`right` code where relevant |
| 9 | `bestPractices` | ≥ 3 |
| 10 | `interview` | ≥ 2 Q&A |
| 11 | `exercises` | ≥ 1 (aim for 2–3 of increasing difficulty) |
| 12 | `quiz` | ≥ 3 questions, mixed formats/categories |
| 13 | `recap` | ≥ 3 bullet points |
| – | `flashcards` | ≥ 3 |
| – | `references` | official docs (MDN, react.dev, nodejs.org, postgresql.org …) |

Each module also needs: `introduction` (≥ 80 chars), ≥ 2 `objectives`, a module
`quiz` (≥ 4 questions), an `assignment` (≥ 2 requirements and ≥ 2 acceptance
criteria) and ≥ 3 `summary` points.

## Markdown (`Md`) fields

Supported: paragraphs, `###`/`####` headings, **bold**, *italic*, `inline code`,
[links](https://…), `-` and `1.` lists, fenced code with a language
(js, ts, tsx, jsx, json, html, css, sql, python, bash, yaml, dockerfile, graphql, text),
pipe tables, and callouts:

```md
> [!NOTE] / [!TIP] / [!WARNING] / [!INFO]
> Text of the callout.
```

**Escaping in TypeScript template literals:** inside a backtick string write
`` \` `` for a literal backtick and `\${` for a literal `${`. Forgetting this is the
most common authoring error and shows up as a TypeScript error.

## Runnable code

- Only `javascript`, `typescript` and `sql` can run (`runnable: true`).
- JS/TS run in a Web Worker: **no DOM, no `import`, no network, no storage, no
  Node APIs (`fs`, `require`, `process`)**. Timers and promises work and run in
  real event-loop order. Top-level `await` is supported.
- TypeScript is type-*stripped* (Sucrase), not type-checked. Type errors do not
  fail at runtime, so do not write examples that rely on a compile error being shown;
  explain compile errors in prose or in a non-runnable snippet instead.
- For DOM, Node, React, shell, Python, YAML … use `runnable: false` (or omit it) and
  describe the output in prose or `expectedOutput`.

### `expectedOutput` format

When an example is runnable and has `expectedOutput`, the validator **runs it and
compares** the console output exactly (trimmed). Console formatting mimics Node's
`util.inspect`, always on **one line**:

```text
console.log("hi")                → hi
console.log([1, "a"])            → [ 1, 'a' ]
console.log({ a: 1, b: "x" })    → { a: 1, b: 'x' }
console.log({}) / ([])           → {} / []
console.log(new Map([["k", 1]])) → Map(1) { 'k' => 1 }
console.log(new Set([1, 2]))     → Set(2) { 1, 2 }
console.log(() => {})            → [Function (anonymous)]
console.log(function foo() {})   → [Function: foo]
console.log(class A {})          → [class A]
console.log(10n)                 → 10n
console.log(null, undefined)     → null undefined
console.log(new Error("x"))      → Error: x
console.log(instanceOfPoint)     → Point { x: 1, y: 2 }
console.log(new Date(0))         → 1970-01-01T00:00:00.000Z
nested strings use single quotes → { name: 'Ada' }
```

Uncaught errors are not printed as output; catch them and log `err.message` if the
example is about errors. Avoid output that depends on time, randomness or the engine
(e.g. exact stack depth).

## Exercises

`kind: "code"` (JS/TS/SQL) → automated tests:

- JS/TS: each test has `call` (an expression evaluated after the learner's code,
  e.g. `sum([1,2])`) and `expected` (JSON-serialisable, compared deeply). `call`
  may return a promise. Use `hidden: true` for edge-case tests.
- The **solution must pass every test** and the **starter must not** (validator enforces).
- SQL: the learner's last statement's rows are compared with `expected` (array of
  row objects, column names must match). Set `orderMatters: true` when the task
  requires ORDER BY. NUMERIC/BIGINT values may be written as numbers. **Cast dates
  to text** (`ordered_at::text`) when returning them. The database is reset to the
  seed dataset (`src/lib/code-execution/sql-seed.ts`) before every run.

`kind: "self-check"` → for anything that cannot run in the browser (Python, shell,
Dockerfiles, YAML, architecture, design). Provide ≥ 3 concrete, verifiable
`checklist` items and a full reference `solution`.

All exercises need ≥ 2 progressive `hints` (vague → specific) and an `explanation`.

## Quiz questions

Formats: `single`, `multiple`, `boolean`, `text`. Categories: `concept`, `output`
(predict the output), `bug` (find the bug), `completion` (fill the gap), `scenario`.
Mix them. Every question needs an `explanation`; add `optionNotes` to explain
specific wrong options where a learner is likely to pick them.

## Quality rules

1. No placeholders, "coming soon", TODO, or empty modules.
2. Technically accurate; distinguish current behaviour from historical behaviour
   (e.g. "Since React 18…", "Before Express 5…").
3. Explain *why it matters in production* and *how it works internally*.
4. Do not repeat identical content across lessons; link concepts instead.
5. Progressive difficulty within modules and across the course.
6. Targets: Node.js 24 LTS, React 19, Next.js 16 (App Router), TypeScript 5.x,
   Express 5, NestJS 11, PostgreSQL 17, Python 3.13, Kubernetes 1.3x.

## Verify

```bash
npm run validate:content -- <course-slug>
npx tsc --noEmit 2>&1 | grep "src/content/courses/<course-slug>"
```
