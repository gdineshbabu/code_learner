# Code Learner

A self-paced, fully offline learning platform for full-stack and cloud engineering: 25 courses,
592 lessons, runnable code, exercises with automated tests, quizzes, flashcards, interactive
visualizations and real-world projects. It runs entirely in your browser, with no accounts and
no backend.

## Courses

JavaScript · TypeScript · HTML · CSS · React · Next.js · Node.js · Express · NestJS · REST APIs ·
GraphQL · PostgreSQL · Database design · Redis · Git · Data structures and algorithms ·
System design · AWS · DevOps · Docker · Kubernetes · CI/CD · Generative AI · Python ·
Software engineering fundamentals

See [CONTENT_COVERAGE.md](CONTENT_COVERAGE.md) for per-course statistics and curriculum maps.

## Features

- **Lessons** in 13 parts: what, why, how, subtopics, syntax, examples, visualization, internals,
  common mistakes, best practices, interview questions, exercises and a knowledge check.
- **Run code in the browser:** JavaScript and TypeScript in a sandboxed Web Worker, SQL on a real
  PostgreSQL engine (PGlite) with a sample shop dataset.
- **Exercises** with visible and hidden tests, progressive hints and gated solutions; self-check
  exercises for Python, shell, Docker, YAML and design topics.
- **Practice:** flashcards, mixed quizzes, exercise drills and a revision list.
- **Progress:** dashboard with streaks, daily goals, activity heatmap and achievements; roadmap
  with six career paths.
- **Personal library:** bookmarks, notes (exportable as Markdown), saved snippets.
- **Search** across all content (⌘K or `/`), light and dark themes, focus mode, keyboard
  navigation, mobile layout.
- **Your data stays local** in IndexedDB (falling back to localStorage), with export, import and
  restore points in Settings.

## Getting started

Requires Node.js 20 or newer (developed on Node.js 24).

```bash
npm install
npm run dev          # http://localhost:3000
```

Production build:

```bash
npm run build
npm start
```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Production build (prerenders every course, lesson and project page) |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript without emitting |
| `npm run validate:content [-- <course-slug>]` | Validate content and execute every example, solution and starter |

## Adding or editing content

Courses are typed data in `src/content/courses/<slug>/`. Read
[docs/CONTENT_AUTHORING.md](docs/CONTENT_AUTHORING.md), then run
`npm run validate:content -- <slug>` until it reports 0 errors.

## Documentation

- [PROJECT_ANALYSIS.md](PROJECT_ANALYSIS.md): architecture and design decisions
- [IMPLEMENTATION_PROGRESS.md](IMPLEMENTATION_PROGRESS.md): status and remaining work
- [CONTENT_COVERAGE.md](CONTENT_COVERAGE.md): curriculum coverage
- [docs/CONTENT_AUTHORING.md](docs/CONTENT_AUTHORING.md): content schema and authoring rules

## Limitations

- TypeScript is type-stripped, not type-checked, so examples cannot demonstrate compile errors by
  running.
- Only JavaScript, TypeScript and SQL execute in the browser; other languages are practised with
  self-check exercises.
