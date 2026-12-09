# JavaScript course: curriculum coverage, Modules 11–15

Every curriculum bullet from `task.md` (Modules 11–15) mapped to the module, lesson and subtopic that teaches it.
Lesson files live in `lessons/<module-slug>/<lesson-slug>.ts`; module files in `modules/11–15-*.ts`, listed in `modules/part-c.ts`.

## Module 11: Asynchronous JavaScript (`modules/11-asynchronous.ts`, 7 lessons)

| Curriculum bullet | Lesson | Subtopic | Status |
|---|---|---|---|
| Synchronous vs asynchronous programming | Synchronous vs Asynchronous Code, setTimeout and setInterval | Synchronous vs asynchronous programming | ✅ |
| setTimeout | Synchronous vs Asynchronous Code, setTimeout and setInterval | setTimeout and clearTimeout; Timer delays are minimums, not guarantees | ✅ |
| setInterval | Synchronous vs Asynchronous Code, setTimeout and setInterval | setInterval and clearInterval; Recursive setTimeout: the safer repeat | ✅ |
| Callbacks | Callbacks, Error-First Conventions and Callback Hell | Synchronous vs asynchronous callbacks; The error-first callback convention | ✅ |
| Callback hell | Callbacks, Error-First Conventions and Callback Hell | Callback hell and inversion of control; Taming callbacks | ✅ |
| Promises | Promises: States, Resolution and Chaining | Creating promises; Thenables and interoperability | ✅ |
| Promise states | Promises: States, Resolution and Chaining | Promise states and the settle-once rule | ✅ |
| Promise chaining | Promises: States, Resolution and Chaining | Chaining with then; Error handling: catch, finally and recovery | ✅ |
| Promise.all | Promise Combinators: all, allSettled, race and any | Promise.all: fail-fast concurrency; Concurrency limits (promise pools) | ✅ |
| Promise.allSettled | Promise Combinators | Promise.allSettled: collect every outcome | ✅ |
| Promise.race | Promise Combinators | Promise.race: first to settle wins | ✅ |
| Promise.any | Promise Combinators | Promise.any and AggregateError | ✅ |
| async/await | async/await and Asynchronous Error Handling | async functions always return promises; await: what it pauses; Sequential vs concurrent awaits | ✅ |
| Error handling | async/await and Asynchronous Error Handling | Error handling with try/catch/finally; Error design: classes, cause and retries | ✅ |
| Microtasks | The Event Loop: Task Queue, Microtask Queue and Rendering | Microtasks vs macrotasks; The microtask queue and the microtask checkpoint | ✅ |
| Macrotasks | The Event Loop | Microtasks vs macrotasks; The task queue(s) and task sources | ✅ |
| Event loop | The Event Loop | (what/how) + all subtopics, `js-event-loop` visualization | ✅ |
| Task queue | The Event Loop | The task queue(s) and task sources | ✅ |
| Microtask queue | The Event Loop | The microtask queue and the microtask checkpoint | ✅ |
| Browser event loop | The Event Loop | The browser event loop and rendering | ✅ |
| Node.js event loop | The Node.js Event Loop: Phases, process.nextTick and setImmediate | The phases in detail; process.nextTick vs queueMicrotask; setImmediate vs setTimeout; Browser vs Node.js; Keeping the loop healthy | ✅ |

## Module 12: DOM and Browser APIs (`modules/12-dom-and-browser-apis.ts`, 6 lessons)

| Curriculum bullet | Lesson | Subtopic | Status |
|---|---|---|---|
| DOM fundamentals | DOM Fundamentals: The Tree, Selecting, Creating, Updating and Removing Elements | (what/why/how) | ✅ |
| DOM tree | DOM Fundamentals | The DOM tree: nodes, elements and text | ✅ |
| Selecting elements | DOM Fundamentals | Selecting elements | ✅ |
| Creating elements | DOM Fundamentals | Creating and inserting elements | ✅ |
| Updating elements | DOM Fundamentals | Updating content, attributes, classes and styles | ✅ |
| Removing elements | DOM Fundamentals | Removing and replacing elements | ✅ |
| Event listeners | Events: Listeners, Capturing, Bubbling and Delegation | Event listeners and their options | ✅ |
| Event bubbling | Events | Event bubbling | ✅ |
| Event capturing | Events | Event capturing | ✅ |
| Event delegation | Events | Event delegation | ✅ |
| Event propagation | Events | Event propagation control: stopPropagation vs preventDefault; `js-event-propagation` visualization | ✅ |
| Forms and validation | Forms and Validation: Submit Handling, FormData and the Constraint Validation API | Handling the submit event; Reading values with FormData; Built-in constraint validation; Custom and cross-field validation | ✅ |
| LocalStorage | Browser Storage: localStorage, sessionStorage and Cookies | localStorage | ✅ |
| SessionStorage | Browser Storage | sessionStorage | ✅ |
| Cookies | Browser Storage | Cookies: attributes that matter; Choosing the right storage | ✅ |
| Fetch API | The Fetch API and AbortController | Fetch API basics; HTTP errors vs network errors | ✅ |
| AbortController | The Fetch API and AbortController | AbortController and AbortSignal; Timeouts and combining signals | ✅ |
| IntersectionObserver | IntersectionObserver, MutationObserver and Web Workers | IntersectionObserver | ✅ |
| MutationObserver | IntersectionObserver, MutationObserver and Web Workers | MutationObserver | ✅ |
| Web Workers | IntersectionObserver, MutationObserver and Web Workers | Web Workers and message passing | ✅ |

## Module 13: Modules and Tooling (`modules/13-modules-and-tooling.ts`, 3 lessons)

| Curriculum bullet | Lesson | Subtopic | Status |
|---|---|---|---|
| ES Modules | ES Modules, CommonJS, import/export and Dynamic Imports | ES Modules: named and default exports; Live bindings and static structure | ✅ |
| CommonJS | ES Modules, CommonJS, import/export and Dynamic Imports | CommonJS: require, module.exports and the cache; ESM vs CommonJS in Node.js | ✅ |
| import/export | ES Modules, CommonJS, import/export and Dynamic Imports | ES Modules: named and default exports | ✅ |
| Dynamic imports | ES Modules, CommonJS, import/export and Dynamic Imports | Dynamic import() (applied in Module 14, Lazy Loading and Code Splitting) | ✅ |
| Package.json | npm, npx and package.json | package.json essentials | ✅ |
| npm | npm, npx and package.json | Lockfiles, npm ci and updating; npm scripts and npx | ✅ |
| npx | npm, npx and package.json | npm scripts and npx | ✅ |
| Dependencies | npm, npx and package.json | Dependencies vs devDependencies (and peers); Semantic versioning and ranges | ✅ |
| Dev dependencies | npm, npx and package.json | Dependencies vs devDependencies (and peers) | ✅ |
| Bundlers | Build Tooling: Bundlers, Vite, Babel, ESLint, Prettier and Source Maps | Bundlers: graph, tree shaking, code splitting | ✅ |
| Vite | Build Tooling | Vite in development and production | ✅ |
| Babel | Build Tooling | Babel and transpilation | ✅ |
| ESLint | Build Tooling | ESLint and Prettier: different jobs | ✅ |
| Prettier | Build Tooling | ESLint and Prettier: different jobs | ✅ |
| Source maps | Build Tooling | Source maps | ✅ |

## Module 14: JavaScript Performance (`modules/14-javascript-performance.ts`, 5 lessons)

| Curriculum bullet | Lesson | Subtopic | Status |
|---|---|---|---|
| Debouncing | Debouncing and Throttling: Rate-Limiting Work from High-Frequency Events | Debounce: run after the burst ends; Leading edge, trailing edge and maxWait; Cancel, flush and cleanup | ✅ |
| Throttling | Debouncing and Throttling | Throttle: run at a steady maximum rate; requestAnimationFrame throttling for visual updates | ✅ |
| Memoization | Big O Introduction and Memoization | Memoization: rules for correctness; Memoizing asynchronous functions (+ LRU exercise) | ✅ |
| Lazy loading | Lazy Loading and Code Splitting | Import on interaction and on visibility; Lazy loading images and iframes; Resource hints: preload, modulepreload and prefetch | ✅ |
| Code splitting | Lazy Loading and Code Splitting | Code splitting: route-based, component-based and vendor chunks; Failures, budgets and analysis | ✅ |
| Memory leaks | Memory Leaks and Garbage Collection | The common leak patterns; Preventing leaks: cleanup, weak references and bounds; Finding leaks with DevTools and Node.js | ✅ |
| Garbage collection | Memory Leaks and Garbage Collection | Garbage collection: reachability and roots; How V8 collects: generations, scavenges and mark-compact | ✅ |
| Event loop performance | Event Loop Performance and Performance Profiling | Long tasks, frames and INP; Yielding to the event loop; Rendering costs: layout thrashing and batching DOM work; Moving work off the main thread | ✅ |
| Big O introduction | Big O Introduction and Memoization | The common complexity classes; Space complexity and amortised cost; Hidden costs in everyday JavaScript | ✅ |
| Performance profiling | Event Loop Performance and Performance Profiling | Measuring with the Performance API; Profiling with DevTools and Node.js | ✅ |

## Module 15: JavaScript Projects (`modules/15-javascript-projects.ts`, 8 project lessons)

| Curriculum bullet | Lesson | Steps (subtopics) | Status |
|---|---|---|---|
| Calculator | Project: Expression Calculator (Tokenizer and Recursive-Descent Parser) | Tokenizing; Grammar and precedence; Unary minus and parentheses; Errors as values; Formatting results; Wiring the UI | ✅ |
| Todo application | Project: To-do Application with a Pure Reducer and Persistence | State shape; Reducer; Filters and derived state; Persistence and schema versions; Rendering with event delegation | ✅ |
| Weather dashboard using mock data | Project: Weather Dashboard with a Mock API | A realistic mock API; Units and formatting; Aggregating hourly readings; Loading/success/error states; Stale responses and caching | ✅ |
| Search and filtering application | Project: Product Search and Filtering | Normalising text; Matching multiple words; Facets and disjunctive counts; Sorting and pagination; URL state and debouncing | ✅ |
| Expense tracker | Project: Expense Tracker with Integer Money, Budgets and CSV Export | Representing money; Parsing input; Grouping by month and category; Budgets and alerts; Safe CSV export | ✅ |
| Shopping cart | Project: Shopping Cart with Discount Rules and Tax | Line items and the cart reducer; Discount rules as data; Ordering, stacking and caps; Tax and rounding; Allocating cart-level amounts | ✅ |
| Promise-based API client | Project: Promise-Based API Client with Timeouts and Retries | Building URLs; Responses, JSON and HttpError; Timeouts and cancellation; What to retry; Exponential backoff with jitter | ✅ |
| Advanced asynchronous dashboard | Project: Advanced Asynchronous Dashboard | Concurrency-limited pool; Partial failure; Stale-while-revalidate cache; Cancelling superseded refreshes; Responsible polling | ✅ |

## Verification

- `npx tsx scripts/validate-content.ts javascript` → 74 lessons, 0 errors, 0 warnings (all runnable examples match their expected output; every exercise solution passes and every starter fails at least one test).
- `npx tsc --noEmit 2>&1 | grep "src/content/courses/javascript"` → no output.
