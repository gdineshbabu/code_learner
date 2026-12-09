# Project analysis

Architecture of Code Learner, the offline full-stack learning platform specified in `task.md`.

## Starting point

The repository started as an empty Next.js scaffold (one initial commit with a README). No
existing routes, components or conventions had to be preserved, so the platform was built as a
clean, modular Next.js App Router application.

## Stack

| Concern | Choice | Notes |
|---|---|---|
| Framework | Next.js 16.5 (App Router, Turbopack), React 19.3 | `cacheComponents` and partial prefetching enabled in `next.config.ts` |
| Language | TypeScript 5 (strict) | Content is typed by `src/types/content.ts` |
| Styling | Tailwind CSS 4 | Design tokens in `src/app/globals.css`; light and dark themes |
| Motion | `motion` | Respects the reduced-motion setting |
| State | Zustand 5 with `persist` | `src/store/learning.ts` (progress, notes, bookmarks), `src/store/settings.ts` |
| Icons | lucide-react | |
| Code editor | CodeMirror 6 (`@uiw/react-codemirror`) | Chosen over Monaco: much smaller and works fully offline |
| JS/TS execution | Web Worker sandbox + Sucrase type stripping | No network, timeouts, Node-style console formatting |
| SQL execution | PGlite (PostgreSQL in WebAssembly) in a worker | Reset to a seed dataset before every run |
| Visualizations | Custom SVG/React components, React Flow, Recharts | Lazy-loaded through a registry |
| Fonts | Inter and JetBrains Mono via `@fontsource-variable` | Bundled, no external requests |

There is no backend, database server, authentication or external API in the learning
experience. Everything works after `npm install`.

## Directory layout

```text
src/
├── app/                      routes (App Router)
│   ├── page.tsx              dashboard
│   ├── courses/              catalogue and course detail
│   ├── learn/[course]/[module]/[lesson]/   module and lesson pages
│   ├── practice/             flashcards, mixed quiz, exercises, revision
│   ├── practice-data/[course]/  static JSON for practice mode (generated at build)
│   ├── playground/           JS / TS / SQL playground
│   ├── projects/             project library and detail
│   ├── roadmap/              roadmap and career paths
│   ├── bookmarks/            bookmarks, snippets, notes, revision list
│   ├── settings/             preferences, backup, import, reset
│   └── search-index.json/    static search index (generated at build)
├── components/               UI grouped by feature (lessons, quizzes, exercises, visualizations …)
├── content/
│   ├── courses/<slug>/       course index, modules/, lessons/, COVERAGE.md
│   ├── projects/             24 project briefs
│   └── paths.ts              roadmap and career paths
├── features/                 progress statistics, practice and quiz logic
├── lib/
│   ├── code-execution/       sandbox workers, transpile, SQL engine and seed
│   ├── content/catalog.ts    lookups, static params, neighbours
│   ├── search/               index builder and query
│   └── storage/              adapters, safe persist, backups
├── store/                    Zustand stores
└── types/content.ts          the content schema
scripts/validate-content.ts   content validator (structure + executes code)
docs/CONTENT_AUTHORING.md     authoring guide
```

## Key design decisions

1. **Content is data.** Each course is a typed `Course → Module → Lesson → Subtopic` tree.
   Pages render it with shared components, so adding a technology means adding a folder and one
   line in `src/content/courses/index.ts`; no page code changes.
2. **Static generation.** Every course, module, lesson and project page is prerendered
   (1,168 pages). Large derived data (search index, practice decks) is emitted as static JSON
   routes and fetched lazily, so client bundles never include course content.
3. **Safe execution.** Learner code runs in a dedicated Web Worker with timeouts and no access
   to the network, DOM or storage. SQL runs in a long-lived PGlite worker that is reset to the
   seed data before every run.
4. **Storage abstraction.** `src/lib/storage/adapters.ts` defines a `StorageAdapter` with
   IndexedDB, localStorage and in-memory implementations, picked in that order. Zustand persists
   through it, so moving to an API later means writing one more adapter. Save status is shown
   honestly, and corrupt data is recovered from a restore point.
5. **Verified content.** `npm run validate:content` checks minimum lengths and counts, runs
   every runnable example with `expectedOutput`, checks that every exercise solution passes its
   tests and that every starter does not.

## Implementation plan (as executed)

1. Foundation: app shell, design system, navigation, theme, storage layer.
2. Learning engine: lesson renderer, code editor, sandbox, exercises, quizzes, flashcards.
3. JavaScript course as the reference implementation and quality bar.
4. Remaining courses, each authored in parallel and verified with the validator.
5. Dashboard, roadmap, practice, projects, search, saved items and settings.
6. Quality: validator at 0 errors, type-check, lint and production build passing.

Current status and remaining work are tracked in `IMPLEMENTATION_PROGRESS.md`; curriculum
coverage is summarised in `CONTENT_COVERAGE.md`.
