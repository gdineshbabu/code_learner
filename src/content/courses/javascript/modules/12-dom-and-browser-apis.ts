import type { Module } from "@/types/content";
import domFundamentals from "../lessons/dom-and-browser-apis/dom-fundamentals";
import eventsAndPropagation from "../lessons/dom-and-browser-apis/events-and-propagation";
import formsAndValidation from "../lessons/dom-and-browser-apis/forms-and-validation";
import browserStorageAndCookies from "../lessons/dom-and-browser-apis/browser-storage-and-cookies";
import fetchAndAbortController from "../lessons/dom-and-browser-apis/fetch-and-abortcontroller";
import observersAndWorkers from "../lessons/dom-and-browser-apis/observers-and-workers";

const domAndBrowserApis: Module = {
  slug: "dom-and-browser-apis",
  title: "DOM and Browser APIs",
  level: "intermediate",
  introduction: `JavaScript the language knows nothing about web pages. Everything interactive in a browser comes from **host APIs**: the DOM tree you select and mutate, the event system that delivers clicks and key presses, forms and their validation, storage and cookies, \`fetch\` for the network, and observers and workers for efficient, non-blocking work.

This module covers each API with its internal model (how events propagate, when observers fire, what \`fetch\` actually rejects on) and the production pitfalls that come with it: XSS through \`innerHTML\`, layout thrashing, leaked listeners, tokens in \`localStorage\`, stale responses and frozen main threads. DOM code cannot run in this platform's sandbox, so browser-only snippets describe their observable result, and each lesson's exercises let you implement the core logic (propagation, delegation, validation, cookie parsing, cancellation, message correlation) in plain, testable JavaScript.`,
  objectives: [
    "Select, create, update and remove DOM elements safely and efficiently",
    "Explain capturing, bubbling and delegation, and manage listener lifetimes",
    "Handle forms with FormData and native plus custom validation",
    "Choose correctly between localStorage, sessionStorage and cookies",
    "Make robust requests with fetch, timeouts and AbortController cancellation",
    "Use IntersectionObserver, MutationObserver and Web Workers to keep pages fast",
  ],
  lessons: [domFundamentals, eventsAndPropagation, formsAndValidation, browserStorageAndCookies, fetchAndAbortController, observersAndWorkers],
  quiz: [
    {
      id: "m12-textcontent",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which property should you use to display a user-supplied comment inside an element?",
      options: ["`innerHTML`", "`textContent`", "`outerHTML`", "`insertAdjacentHTML`"],
      answer: 1,
      explanation: "`textContent` inserts text without parsing HTML, preventing XSS. The other three parse markup.",
    },
    {
      id: "m12-delegation",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A table re-renders its 2,000 rows after every filter change, and each row has its own click listener. What is the best improvement?",
      options: [
        "Attach listeners with `{ once: true }`",
        "One delegated listener on the table using `event.target.closest(\"tr\")`",
        "Use `onclick` attributes in the HTML",
        "Call `stopPropagation` in every row listener",
      ],
      answer: 1,
      explanation: "Delegation uses bubbling so one listener handles all current and future rows, with no re-binding after re-render.",
    },
    {
      id: "m12-fetch",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`fetch` rejects its promise when the server responds with HTTP 500.",
      answer: false,
      explanation: "fetch resolves for any HTTP response; check `response.ok`. It rejects for network errors, CORS failures and aborts.",
    },
    {
      id: "m12-session",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Where should a session identifier be stored to be safe from XSS theft?",
      options: ["localStorage", "sessionStorage", "An `HttpOnly; Secure; SameSite` cookie", "A global JavaScript variable"],
      answer: 2,
      explanation: "HttpOnly cookies are sent with requests but cannot be read by scripts, including injected ones.",
    },
    {
      id: "m12-order",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "A click on a `<button>` inside a `<div>`. Both have a bubble listener and the div also has a capture listener. In what order do they run?",
      options: ["button, div (bubble), div (capture)", "div (capture), button, div (bubble)", "div (capture), div (bubble), button", "button, div (capture), div (bubble)"],
      answer: 1,
      explanation: "Capture runs top-down before the target, then the target's listeners, then bubble listeners bottom-up.",
    },
    {
      id: "m12-worker",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which tasks are good candidates for a Web Worker? (Select all that apply)",
      options: ["Parsing a large CSV file", "Updating the text of a DOM element", "Building a client-side search index", "Reading `localStorage`"],
      answers: [0, 2],
      explanation: "CPU-heavy, DOM-free computation belongs in a worker. Workers cannot access the DOM or localStorage.",
    },
    {
      id: "m12-observer",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which observer API would you use to run code when an element scrolls into view?",
      accepted: ["IntersectionObserver", "Intersection Observer"],
      explanation: "IntersectionObserver reports visibility changes of targets relative to a root (the viewport by default).",
    },
  ],
  assignment: {
    title: "Build a searchable, lazy-loading product catalogue",
    brief: `Build a single-page product catalogue with plain JavaScript (no framework). Products come from a JSON endpoint (a local \`products.json\` served by any static server is fine). Users can search, filter by category, favourite products and add a product review through a validated form.`,
    requirements: [
      "Render product cards with `createElement`/`textContent` and insert them with one `replaceChildren` call per render",
      "Handle all card buttons (favourite, details) with a single delegated click listener on the grid",
      "Search-as-you-type that aborts the previous request with AbortController and uses a timeout via `AbortSignal.timeout`",
      "Persist favourites and the last search in localStorage through a wrapper that tolerates missing or corrupt data",
      "Lazy-load product images with IntersectionObserver (or `loading=\"lazy\"`) and load the next page with an infinite-scroll sentinel",
      "A review form validated with constraint attributes plus a custom cross-field rule, with accessible error messages",
    ],
    acceptanceCriteria: [
      "Typing quickly never shows results for an older query (verify with network throttling in DevTools)",
      "A product named `<img src=x onerror=alert(1)>` is displayed as text and runs no script",
      "Favourites survive a reload and sync to a second open tab via the `storage` event",
      "The review form cannot be submitted with invalid data, errors are announced via `aria-describedby`/`aria-live`, and double-clicking submit sends one request",
      "The Performance panel shows no forced reflow warnings while scrolling",
    ],
    stretchGoals: [
      "Move search filtering to a Web Worker with a promise-based request/response wrapper",
      "Use a MutationObserver to attach tooltips to any element with `data-tooltip`, including ones added later",
    ],
  },
  summary: [
    "The DOM is a host API: a live tree of nodes you select, create, update and remove; prefer `textContent` and batched writes.",
    "Events propagate capture → target → bubble; delegation and AbortController-managed listeners keep event handling cheap and leak-free.",
    "Forms: handle `submit`, read with FormData, combine native constraints with pure custom validators, and always re-validate on the server.",
    "localStorage and sessionStorage store strings per origin (persistent vs per tab); cookies travel with requests and need HttpOnly, Secure and SameSite.",
    "fetch resolves on any HTTP status; use `response.ok`, timeouts and AbortController for robust networking.",
    "IntersectionObserver and MutationObserver replace polling; Web Workers move heavy computation off the main thread.",
  ],
};

export default domAndBrowserApis;
