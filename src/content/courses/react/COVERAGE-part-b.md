# React course: curriculum coverage, part B (items 21–47)

Source: `task.md` → COURSE 04 module list, items 21–47. Part A (items 1–20) is in
modules 01–09 and has its own coverage file.

Part B: 10 modules, 24 lessons (`src/content/courses/react/modules/10-…` to `19-…`,
registered in `modules/part-b.ts`).

| # | Curriculum item | Module | Lesson (→ subtopic) | Status |
|---|---|---|---|---|
| 21 | React rendering lifecycle | 10 `rendering-lifecycle-and-reconciliation` | `rendering-lifecycle` → Trigger; Render phase; Commit phase and effect timing; Mount, update, unmount; Historical mapping: class lifecycle methods | ✅ |
| 22 | Reconciliation | 10 `rendering-lifecycle-and-reconciliation` | `virtual-dom-and-reconciliation` → Heuristic 1: different type means a different tree; Heuristic 2: keys; How React detects moves (lastPlacedIndex); Preserving and resetting state on purpose | ✅ |
| 23 | Virtual DOM | 10 `rendering-lifecycle-and-reconciliation` | `virtual-dom-and-reconciliation` → What the virtual DOM is (and is not); example "Elements are plain objects" | ✅ |
| 24 | Fiber architecture | 11 `fiber-scheduling-batching` | `fiber-architecture` → Legacy stack reconciler (React ≤ 15); Anatomy of a fiber node; beginWork and completeWork; Double buffering; Synchronous vs concurrent work loops | ✅ |
| 25 | React scheduling | 11 `fiber-scheduling-batching` | `scheduling-and-concurrent-rendering` → Urgent updates vs transitions; useTransition and async actions; useDeferredValue; Lanes as bitmasks; The Scheduler package and time slicing | ✅ |
| 26 | Batching | 11 `fiber-scheduling-batching` | `batching` → Before React 18: batching only inside React event handlers; Automatic batching since React 18; Values vs updater functions; Opting out with flushSync | ✅ |
| 27 | Strict Mode | 12 `strict-mode-and-error-boundaries` | `strict-mode` → Enabling Strict Mode; Double rendering; Double effects (since React 18); Double ref callbacks (React 19); Deprecated API warnings and production behaviour | ✅ |
| 28 | Error boundaries | 12 `strict-mode-and-error-boundaries` | `error-boundaries` → getDerivedStateFromError vs componentDidCatch; What error boundaries do not catch; Placement and granularity; Retry and reset keys; React 19 onCaughtError / onUncaughtError | ✅ |
| 29 | Suspense | 13 `suspense-and-lazy-loading` | `suspense` → Boundaries and fallbacks; Suspending with use() in React 19; Which data sources can suspend; Nested boundaries and reveal order; Transitions; Streaming SSR and selective hydration | ✅ |
| 30 | Lazy loading | 13 `suspense-and-lazy-loading` | `lazy-loading` → React.lazy and dynamic import(); Route-level splitting; Preloading on intent; Chunk-load failures; Named exports | ✅ |
| 31 | Portals | 14 `advanced-component-patterns` | `portals` → createPortal basics; Events bubble through the React tree; Modals, tooltips and positioning; Focus management and accessibility; Server rendering and portals | ✅ |
| 32 | Compound components | 14 `advanced-component-patterns` | `compound-components` → Implicit state through context; Tabs end to end; Controlled vs uncontrolled; The slot pattern | ✅ |
| 33 | Higher-order components | 14 `advanced-component-patterns` | `hocs-and-render-props` → Writing and composing HOCs; displayName, refs and statics; Wrapper hell and why hooks replaced both | ✅ |
| 34 | Render props | 14 `advanced-component-patterns` | `hocs-and-render-props` → Render props and children as a function; When HOCs and render props are still the right tool | ✅ |
| 35 | Zustand | 15 `client-state-management` | `zustand` → Creating a store; Selectors and useShallow; Middleware (persist, devtools, immer); Slices pattern; Outside React and vanilla stores | ✅ |
| 36 | Redux Toolkit | 15 `client-state-management` | `redux-toolkit` → configureStore and `.withTypes()`; createSlice and Immer; createAsyncThunk; createEntityAdapter; createSelector; RTK Query and choosing a state tool | ✅ |
| 37 | TanStack Query | 16 `data-fetching-and-authentication` | `tanstack-query` → Server vs client state; Query keys; staleTime vs gcTime; v5 status flags; Mutations, invalidation and optimistic updates | ✅ |
| 38 | API integration | 16 `data-fetching-and-authentication` | `api-integration` → Fetching in effects correctly (races, AbortController); HTTP vs network errors; Typed API client and env config; Retries with backoff; React 19 actions, useActionState, useOptimistic | ✅ |
| 39 | Authentication | 16 `data-fetching-and-authentication` | `authentication-and-protected-routes` → Session cookies vs JWTs; Where to store credentials (XSS/CSRF); Auth context provider; single-flight token refresh | ✅ |
| 40 | Protected routes | 16 `data-fetching-and-authentication` | `authentication-and-protected-routes` → Protected routes with React Router; Role- and permission-based UI; route guard exercise | ✅ |
| 41 | Performance optimization | 17 `performance-and-memoization` | `performance-optimisation` → Profiler; Web Vitals; State colocation; List virtualization; Debouncing, transitions, deferred values; Bundle size | ✅ |
| 42 | Memoization | 17 `performance-and-memoization` | `memoization` → Referential equality; React.memo and shallow comparison; What breaks memo; arePropsEqual; When memoization is worth it | ✅ |
| 43 | React Compiler fundamentals | 17 `performance-and-memoization` | `react-compiler` → Installing and configuring; Compiled output; Rules of React; eslint-plugin-react-hooks; Incremental adoption (compilationMode, directives) | ✅ |
| 44 | React Testing Library | 18 `testing-react-applications` | `react-testing-library` → Query variants; Query priority; user-event v14 vs fireEvent; findBy, waitFor and act; MSW and renderHook | ✅ |
| 45 | Vitest/Jest | 18 `testing-react-applications` | `vitest-and-jest` → Choosing a runner; Configuring a React project; Mock functions and spies; Module mocks and hoisting; Fake timers | ✅ |
| 46 | React architecture | 19 `architecture-and-production` | `react-architecture` → Type- vs feature-based structure; Where each kind of state belongs; Logic vs presentation with hooks; Enforcing boundaries and avoiding cycles; Design systems, monorepos, frameworks | ✅ |
| 47 | Production deployment | 19 `architecture-and-production` | `production-deployment` → Dev vs production builds; Content hashing and caching; SPA fallback; Env vars and runtime config; Chunk-load errors after deploys; Monitoring | ✅ |

## Deliberate grouping decisions

- **Items 22 + 23** share one lesson: the virtual DOM only makes sense as the input to reconciliation.
- **Items 33 + 34** share one lesson: HOCs and render props solve the same problem and were both largely replaced by hooks.
- **Items 39 + 40** share one lesson: protected routes are the client-side half of authentication.
- **Memoization (42)** goes deeper than part A's useMemo/useCallback lesson (module 09): React.memo, referential equality and memo cache internals.

## Required interactive examples (part B share)

| Requirement | Where |
|---|---|
| Show component rendering | `rendering-lifecycle` (viz `react-render-tree`), `strict-mode`, `performance-optimisation` |
| Demonstrate reconciliation | `virtual-dom-and-reconciliation` (viz `react-reconciliation` + mini keyed reconciler exercise) |
| Visualize state updates | `batching` (viz `react-state-updates`), `tanstack-query` |
| Visualize context propagation | `compound-components`, `authentication-and-protected-routes` (viz `react-context`) |
| Compare useMemo and useCallback | `memoization` (viz `react-memo-compare`) |
