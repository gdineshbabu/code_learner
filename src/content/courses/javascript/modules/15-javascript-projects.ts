import type { Module } from "@/types/content";
import calculator from "../lessons/projects/calculator";
import todoApp from "../lessons/projects/todo-app";
import weatherDashboard from "../lessons/projects/weather-dashboard";
import searchFilter from "../lessons/projects/search-filter";
import expenseTracker from "../lessons/projects/expense-tracker";
import shoppingCart from "../lessons/projects/shopping-cart";
import apiClient from "../lessons/projects/api-client";
import asyncDashboard from "../lessons/projects/async-dashboard";

const javascriptProjects: Module = {
  slug: "javascript-projects",
  title: "JavaScript Projects",
  level: "advanced",
  introduction: `Knowing features is not the same as building software. In this module you build eight projects of increasing difficulty, each combining ideas from earlier modules: a calculator with a real parser, a to-do app driven by a pure reducer, a weather dashboard on a mock API, a search and filtering UI, an expense tracker with integer money, a shopping cart with discount rules, a promise-based API client with timeouts and retries, and finally an asynchronous dashboard with concurrency limits, caching and cancellation.

Every project separates **pure logic** (which you implement and test right here in the browser sandbox) from the **DOM shell** (described and shown as display-only code you can run locally). That split is how professional front-end code is structured: the logic is easy to test and reuse, and the UI layer stays thin.`,
  objectives: [
    "Design a project as pure, testable core logic plus a thin DOM layer",
    "Parse and evaluate user input safely without eval",
    "Model application state with reducers, derived data and persistence",
    "Handle money, dates and formatting correctly with integers and Intl",
    "Build robust asynchronous code: timeouts, retries, cancellation, caching and concurrency limits",
    "Handle loading, empty, error and partial-failure states in a user interface",
  ],
  lessons: [calculator, todoApp, weatherDashboard, searchFilter, expenseTracker, shoppingCart, apiClient, asyncDashboard],
  quiz: [
    {
      id: "m15-eval",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Why does the calculator project use a tokenizer and parser instead of `eval(input)`?",
      options: [
        "`eval` cannot handle parentheses",
        "`eval` executes arbitrary code, gives poor error messages and is blocked by strict Content Security Policies",
        "A parser is always faster than `eval`",
        "`eval` is not available in modern browsers",
      ],
      answer: 1,
      explanation: "`eval` runs any JavaScript the user types, its errors are engine messages rather than helpful ones, and CSP without `unsafe-eval` forbids it. A parser accepts only the grammar you define.",
    },
    {
      id: "m15-reducer",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A reducer that does `state.items.push(item); return state;` is pure.",
      answer: false,
      explanation: "It mutates its input. A pure reducer returns a new state object (for example `{ ...state, items: [...state.items, item] }`) and leaves the previous state untouched, which keeps undo, change detection and tests reliable.",
    },
    {
      id: "m15-money",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does `console.log(0.1 + 0.2 === 0.3)` print, and what do the expense tracker and cart do about it?",
      options: [
        "`true`; nothing is needed",
        "`false`; store amounts as integer cents and format only for display",
        "`false`; round every result with `toFixed(2)` and keep it as a string",
        "`true`, but only in strict mode",
      ],
      answer: 1,
      explanation: "Binary floating point cannot represent 0.1 exactly. Integer cents make addition exact; formatting with `Intl.NumberFormat` happens at the edge.",
    },
    {
      id: "m15-stale",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "A user searches \"lon\", then quickly \"london\". Sometimes the results for \"lon\" appear last. What is the most robust fix?",
      options: [
        "Increase the debounce delay",
        "Abort the previous request with AbortController (or ignore responses whose request id is not the latest)",
        "Use `Promise.all` for both requests",
        "Cache all responses forever",
      ],
      answer: 1,
      explanation: "Responses can arrive out of order. Cancelling superseded requests, or tagging requests and ignoring stale ones, guarantees the UI shows the latest query. Debounce reduces the chance but does not eliminate the race.",
    },
    {
      id: "m15-retry",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which statements about the API client's retry logic are correct? (Select all that apply)",
      options: [
        "Retry network errors and 5xx/429 responses, not 4xx validation errors",
        "Use exponential backoff with jitter between attempts",
        "Retrying a non-idempotent POST is always safe",
        "Respect a `Retry-After` header when the server sends one",
      ],
      answers: [0, 1, 3],
      explanation: "Retries target transient failures, back off with jitter to avoid synchronised retry storms and honour server hints. Retrying a POST can duplicate side effects unless the API supports idempotency keys.",
    },
    {
      id: "m15-pool",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "The dashboard has 30 widgets, each needing one request. The backend tolerates about 4 concurrent requests per client. Which approach fits best?",
      options: [
        "`Promise.all` over all 30 requests",
        "Await each request sequentially in a `for` loop",
        "A concurrency-limited pool of 4 workers that preserves result order, with `allSettled`-style results",
        "`Promise.race` over all 30 requests",
      ],
      answer: 2,
      explanation: "A pool keeps at most 4 requests in flight, is far faster than sequential loading and, with settled results, lets the UI render successful widgets while showing errors for failed ones.",
    },
    {
      id: "m15-derived",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "The to-do app stores only the todos and the current filter, and computes the visible list and \"items left\" count from them. What is this computed data called? (two words)",
      accepted: ["derived state", "derived data", "computed state"],
      explanation: "Derived state is calculated from the source of truth on each render, so it can never fall out of sync.",
    },
  ],
  assignment: {
    title: "Capstone: personal finance dashboard",
    brief: `Combine the projects into one application: a personal finance dashboard that imports expenses, lets the user search and filter them, tracks budgets, converts currencies through a mock rates API and shows several asynchronous widgets. Build it with plain JavaScript (ES modules, Vite for development), keeping all business logic in pure, tested modules and the DOM layer thin.`,
    requirements: [
      "Core logic (parsing amounts, budgets, filtering, aggregation, currency conversion) in pure ES modules with unit tests",
      "State managed through a single reducer with actions; derived values computed, not stored",
      "Money stored as integer minor units and formatted with `Intl.NumberFormat`",
      "A promise-based API client with timeout, retry with backoff and AbortController cancellation for the mock rates API",
      "Dashboard widgets loaded through a concurrency-limited pool with per-widget loading, error and retry states",
      "Data persisted to localStorage with a versioned schema and migration",
      "Search with debounced input, URL-synchronised filters and highlighted matches rendered safely",
    ],
    acceptanceCriteria: [
      "All pure modules have tests that pass with `npm test`, including edge cases such as empty data and malformed input",
      "Rapid filter changes never display stale results",
      "Simulated API failures show a per-widget error with a working retry while other widgets stay usable",
      "Totals are exact to the cent for any combination of entries",
      "Reloading the page restores state and filters from storage and the URL",
      "The app passes ESLint with no warnings and has no console errors",
    ],
    stretchGoals: [
      "Export filtered expenses to CSV with formula-injection protection",
      "Move aggregation of large datasets into a Web Worker",
      "Add keyboard shortcuts and full screen-reader support for every interaction",
    ],
  },
  summary: [
    "Structure applications as pure core logic plus a thin DOM layer; the logic is where tests and most bugs live.",
    "Parse user input with a tokenizer and parser instead of `eval`, and return errors as values the UI can render.",
    "Keep a single source of truth, update it through pure reducers and derive everything else.",
    "Represent money as integers and format at the edges; use Intl for numbers, currencies and dates.",
    "Production async code needs timeouts, cancellation, retries with backoff, caching and concurrency limits.",
    "Design every async view for loading, empty, error, stale and partial-failure states.",
  ],
};

export default javascriptProjects;
