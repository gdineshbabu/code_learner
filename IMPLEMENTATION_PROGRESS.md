# Implementation progress

Status of the offline full-stack learning platform described in `task.md`.
Use this file to resume work in a new session.

_Last updated: 2026-12-09_

## Platform (application code): built

| Area | Where | Status |
|---|---|---|
| App shell, nav, theme, focus mode, save status, storage notices | `src/components/layout/` | ✅ |
| Global search (⌘K or /), filters, recent searches, keyboard navigation | `src/components/search/`, `src/lib/search/`, `/search-index.json` | ✅ |
| Dashboard: stats, streak, daily goals, heatmap, achievements, continue learning | `src/components/dashboard/`, `src/features/progress/stats.ts` | ✅ |
| Course catalog and course detail | `/courses`, `/courses/[course]` | ✅ |
| Module page (intro, lessons, module quiz, assignment, summary) | `/learn/[course]/[module]` | ✅ |
| Lesson page: 13 sections, course sidebar, TOC rail, notes, in-lesson search, bookmark, revise later, prev/next (Alt+←/→), mark complete, time and scroll tracking, focus mode (F), mobile drawers | `/learn/[course]/[module]/[lesson]`, `src/components/lessons/` | ✅ |
| Code editor (CodeMirror 6, offline) and runnable playground with full-screen mode | `src/components/code-editor/` | ✅ |
| Sandboxed JS/TS execution (Web Worker, timeouts, no network) and SQL (PGlite) | `src/lib/code-execution/` | ✅ |
| Exercise engine: tests, hidden tests, progressive hints, gated solution, self-check rubric | `src/components/exercises/` | ✅ |
| Quiz engine: single, multiple, boolean and text formats; explanations; score; retry; review incorrect | `src/components/quizzes/`, `src/features/quizzes/` | ✅ |
| Flashcards: flip, known/revise, shuffle, filters | `src/components/flashcards/` | ✅ |
| Visualizations: 67 interactive components, lazy-loaded, with an error boundary | `src/components/visualizations/` | ✅ (browser QA pending) |
| Practice: flashcards, mixed quiz, exercises, revision mode | `/practice`, `/practice-data/[course]` | ✅ |
| Playground page: JS/TS/SQL with drafts | `/playground` | ✅ |
| Projects library and detail (24 projects) | `/projects`, `/projects/[slug]` | ✅ |
| Roadmap: full roadmap plus 6 career paths with real progress | `/roadmap` | ✅ |
| Saved: bookmarks, snippets, notes (Markdown export), revision list | `/bookmarks` | ✅ |
| Settings: theme, motion, goals, font size, storage status, export/import/reset with restore point | `/settings` | ✅ |
| Not-found, error and loading states | `src/app/` | ✅ |
| Persistence: IndexedDB → localStorage → memory, honest save status, corrupt-data recovery | `src/lib/storage/`, `src/store/` | ✅ |

## Content

Each course is filled by its own authoring agent and verified with `npm run validate:content -- <slug>`, which executes every example, solution and starter.

| Course | Status |
|---|---|
| All 25 courses (592 lessons) | ✅ complete: `npm run validate:content` reports 0 errors and 0 warnings, `tsc --noEmit` passes |

PostgreSQL was the last course finished: module 12 `operations` (connection pooling, partitioning,
replication, backup and recovery) and its `COVERAGE.md` were added on 2026-12-09.

Per-course coverage maps live in `src/content/courses/<slug>/COVERAGE*.md`. They are aggregated in `CONTENT_COVERAGE.md`.

## Quality checks (2026-12-09)

| Check | Result |
|---|---|
| `npm run validate:content` | ✅ 25 courses, 592 lessons, 0 errors, 0 warnings |
| `npm run typecheck` | ✅ |
| `npm run lint` | ✅ |
| `npm run build` | ✅ 1,168 pages prerendered |
| HTTP smoke test of every route on `next start` | ✅ 893 URLs return 200; unknown URL returns 404 |

Fixed while getting the build to pass: `renderInline` in `src/components/content/markdown.tsx`
shared one global regex across recursive calls, so any italic, bold or link text reset the outer
loop and spun forever. It ran the build out of memory on project pages (and would hang the dev
server). It now iterates with `matchAll`.

`PROJECT_ANALYSIS.md`, `CONTENT_COVERAGE.md` and the README are written.

## Remaining

1. Interactive browser QA: run code and SQL in lessons and the playground, open visualizations,
   check dark mode and the mobile layout. Server-side rendering of every page is verified; the
   client-side interactions have not been exercised in a browser yet.

## Known limitations

- TypeScript is type-stripped with Sucrase (no type checking). `namespace` blocks are removed, so namespace, decorator and `using` examples are shown but not runnable.
- Only JavaScript, TypeScript and SQL run in the browser. Other languages (Python, Bash, YAML, Dockerfile) are syntax-highlighted only and use self-check exercises.
