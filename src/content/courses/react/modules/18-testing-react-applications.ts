import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson: React Testing Library                                              */
/* -------------------------------------------------------------------------- */

const reactTestingLibrary: Lesson = {
  slug: "react-testing-library",
  title: "React Testing Library: Testing Components the Way Users Use Them",
  level: "intermediate",
  minutes: 40,
  summary: "Render components into a DOM, find elements by role and accessible name, drive them with user-event and assert on what the user sees.",
  objectives: [
    "Explain the guiding principle of Testing Library and why it avoids implementation details",
    "Choose the right query type (getBy, queryBy, findBy, *AllBy) and query priority (ByRole first)",
    "Simulate realistic interaction with user-event v14 and assert with jest-dom matchers",
    "Test asynchronous UI with findBy and waitFor, and mock the network with MSW",
  ],
  keyConcepts: ["render and screen", "Query variants", "Query priority", "Accessible name", "user-event", "jest-dom matchers", "findBy / waitFor", "act()", "MSW", "renderHook"],

  what: `**React Testing Library (RTL)** is a small layer on top of **DOM Testing Library** that renders React components into a real (simulated) DOM, usually **jsdom** or **happy-dom** inside a test runner such as Vitest or Jest, and gives you **queries** to find elements the way a user would: by their **role**, **label**, **text** or **alt text**.

It does not give you access to component state, props or instances. You test the *output* (the DOM) and the *behaviour* (what happens after a click or a keystroke), not the internals. Its guiding principle is:

> [!NOTE]
> "The more your tests resemble the way your software is used, the more confidence they can give you."

RTL is the de facto standard for React component tests and is the approach recommended on react.dev. Enzyme, the older alternative that let you inspect component internals, never supported React 18 and is effectively dead.`,

  why: `Component tests protect behaviour that users rely on: a form must show a validation message, a button must be disabled while saving, a list must render the items the API returned. Without them, refactors (switching state libraries, splitting components, adopting the React Compiler) break things silently.

Tests that reach into implementation details (state variable names, internal methods, CSS class names) break on **every refactor even when the UI still works**, which teaches teams to ignore red builds. Testing through roles and labels also doubles as an **accessibility check**: if a test cannot find a button by role and name, a screen reader user cannot either.`,

  how: `A typical RTL test follows **Arrange → Act → Assert**:

1. **Arrange.** \`render(<Component />)\` creates a container \`<div>\` attached to \`document.body\`, creates a React root and renders the element inside \`act()\` so that effects and state updates flush before \`render\` returns.
2. **Find.** \`screen\` exposes queries bound to \`document.body\`. \`screen.getByRole("button", { name: /save/i })\` walks the DOM, computes each element's implicit ARIA role and accessible name, and returns the single match (or throws a descriptive error that prints the DOM).
3. **Act.** \`user-event\` dispatches the full sequence of browser events a real user produces (pointerdown, mousedown, focus, pointerup, mouseup, click; or keydown, keypress, input, keyup per character), wrapped in \`act()\`.
4. **Assert.** Matchers from \`@testing-library/jest-dom\` (\`toBeInTheDocument\`, \`toHaveTextContent\`, \`toBeDisabled\`, \`toHaveValue\`) read the resulting DOM.
5. **Cleanup.** After each test, RTL unmounts the roots it created and removes the containers (automatically when the runner exposes a global \`afterEach\`).

For asynchronous UI, \`findBy*\` queries and \`waitFor\` **retry** the query on an interval (50 ms by default) until it passes or a timeout (1000 ms by default) expires.`,

  subtopics: [
    {
      title: "Query variants: getBy, queryBy, findBy and their All forms",
      body: `Every query exists in three flavours, each with an \`All\` form that returns an array:

| Variant | 0 matches | 1 match | >1 matches | Async |
|---|---|---|---|---|
| \`getBy\` | throws | returns element | throws | no |
| \`queryBy\` | returns \`null\` | returns element | throws | no |
| \`findBy\` | rejects after timeout | resolves element | rejects | yes (retries) |
| \`getAllBy\` | throws | array | array | no |
| \`queryAllBy\` | \`[]\` | array | array | no |
| \`findAllBy\` | rejects after timeout | array | array | yes |

Use \`getBy\` by default, \`queryBy\` **only** to assert that something is *not* there, and \`findBy\` for elements that appear after an async operation.`,
      code: {
        language: "tsx",
        code: `expect(screen.getByRole("heading", { name: "Cart" })).toBeInTheDocument();
expect(screen.queryByText(/empty/i)).not.toBeInTheDocument(); // absence
expect(await screen.findByRole("listitem")).toHaveTextContent("Coffee"); // appears later`,
      },
    },
    {
      title: "Query priority: ByRole first, ByTestId last",
      body: `Testing Library recommends querying in this order, from most to least user-like:

1. **Accessible to everyone:** \`ByRole\` (with the \`name\` option), \`ByLabelText\`, \`ByPlaceholderText\`, \`ByText\`, \`ByDisplayValue\`.
2. **Semantic queries:** \`ByAltText\`, \`ByTitle\`.
3. **Test IDs:** \`ByTestId\` (\`data-testid\`), when nothing else identifies the element (for example a chart canvas).

\`getByRole("button", { name: "Delete" })\` matches \`<button>Delete</button>\`, \`<button aria-label="Delete"><TrashIcon /></button>\` and \`<div role="button">Delete</div>\`. The \`name\` is the **accessible name**, computed from \`aria-labelledby\`, \`aria-label\`, an associated \`<label>\`, then text content. If you cannot find an element by role, that is often an accessibility bug in the component.`,
    },
    {
      title: "user-event v14 vs fireEvent",
      body: `\`fireEvent.click(el)\` dispatches **one** synthetic DOM event. \`userEvent\` simulates the whole interaction: hover, pointer and mouse events, focus changes, keyboard events per character, respecting \`disabled\` elements and \`pointer-events: none\`. That catches bugs \`fireEvent\` misses (typing into a disabled input, a handler attached to \`onMouseDown\` instead of \`onClick\`).

Since v14 every method is **async** and you should create an instance per test with \`userEvent.setup()\` *before* rendering. Always \`await\` the calls.`,
      code: {
        language: "tsx",
        code: `const user = userEvent.setup();
render(<SearchBox onSearch={onSearch} />);
await user.type(screen.getByRole("searchbox"), "react{Enter}");
expect(onSearch).toHaveBeenCalledWith("react");`,
      },
    },
    {
      title: "Async UI: findBy, waitFor and act warnings",
      body: `Anything that updates state after a promise or a timer happens *outside* the synchronous \`render\` call. Wait for it with \`findBy*\` (preferred for "element appears") or \`waitFor(() => expect(...))\` (for other assertions such as "mock was called"). Put **one assertion** inside \`waitFor\` and never side effects (clicks), because the callback is re-run many times.

The warning *"An update to X inside a test was not wrapped in act(...)"* means a state update happened after your test stopped waiting. The fix is almost never to add \`act\` manually; it is to **await the UI change** that the update produces. In React 19, \`act\` is imported from \`react\`; \`react-dom/test-utils\` only re-exports a deprecated \`act\` and its other helpers were removed.`,
    },
    {
      title: "Mocking the network with MSW, and testing hooks with renderHook",
      body: `Rather than mocking \`fetch\` or your API module, **Mock Service Worker (MSW)** intercepts requests at the network layer (in Node via interceptors, in the browser via a Service Worker). Components, hooks, TanStack Query and your API client all run for real, so tests stay valid when you change how data is fetched.

For custom hooks that are hard to exercise through a component, \`renderHook(() => useCounter())\` (exported by \`@testing-library/react\`) renders a tiny test component and gives you \`result.current\`. Prefer testing hooks through a real component when the hook is only used by one.`,
      code: {
        language: "tsx",
        code: `import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

export const server = setupServer(
  http.get("/api/products", () => HttpResponse.json([{ id: 1, name: "Coffee" }])),
);
// setup file: beforeAll(() => server.listen()); afterEach(() => server.resetHandlers()); afterAll(() => server.close());`,
      },
    },
  ],

  syntax: {
    body: "The anatomy of a component test with RTL, user-event and jest-dom (runner: Vitest; Jest is identical apart from the import of `vi`).",
    code: {
      language: "tsx",
      filename: "Counter.test.tsx",
      code: `import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect } from "vitest";
import { Counter } from "./Counter";

describe("Counter", () => {
  it("increments when the button is clicked", async () => {
    const user = userEvent.setup();                       // 1. arrange
    render(<Counter initial={2} />);

    await user.click(screen.getByRole("button", { name: /increment/i })); // 2. act

    expect(screen.getByText("Count: 3")).toBeInTheDocument(); // 3. assert
  });
});`,
    },
  },

  examples: [
    {
      id: "query-variants-model",
      title: "How getBy, queryBy and findBy differ (modelled in plain JS)",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A tiny "DOM": each node has an ARIA role and an accessible name.
const dom = [
  { role: "heading", name: "Cart" },
  { role: "button", name: "Checkout" },
  { role: "button", name: "Remove Coffee" },
];

function queryAllByRole(role) {
  return dom.filter((n) => n.role === role);
}
function getByRole(role) {
  const found = queryAllByRole(role);
  if (found.length === 0) throw new Error("Unable to find role: " + role);
  if (found.length > 1) throw new Error("Found multiple elements with role: " + role);
  return found[0];
}
function queryByRole(role) {
  const found = queryAllByRole(role);
  if (found.length > 1) throw new Error("Found multiple elements with role: " + role);
  return found[0] ?? null;
}

console.log(getByRole("heading").name);
console.log(queryByRole("dialog"));              // absent: null, no throw
try { getByRole("dialog"); } catch (e) { console.log(e.message); }
try { getByRole("button"); } catch (e) { console.log(e.message); }
console.log(queryAllByRole("button").length);`,
      expectedOutput: `Cart
null
Unable to find role: dialog
Found multiple elements with role: button
2`,
      explanation: "This mirrors RTL's contract. `getBy` is strict in both directions: zero *or* several matches throw, which catches ambiguous queries early. `queryBy` returns `null` for zero matches so you can assert absence, but it still throws on multiple matches. Note that the real RTL errors also print the current DOM tree, which is the fastest way to debug a failing query.",
    },
    {
      id: "accessible-name",
      title: "Computing implicit roles and accessible names",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Simplified version of what ByRole does for each element.
function implicitRole(el) {
  if (el.attrs.role) return el.attrs.role;               // explicit role wins
  if (el.tag === "button") return "button";
  if (el.tag === "a" && el.attrs.href) return "link";      // <a> without href has no link role
  if (el.tag === "input") return el.attrs.type === "checkbox" ? "checkbox" : "textbox";
  if (/^h[1-6]$/.test(el.tag)) return "heading";
  return null;
}
function accessibleName(el, labels) {
  if (el.attrs["aria-label"]) return el.attrs["aria-label"];
  if (el.attrs.id && labels[el.attrs.id]) return labels[el.attrs.id]; // <label for=...>
  return el.text ?? "";
}

const labels = { email: "Email address" };
const elements = [
  { tag: "button", attrs: { "aria-label": "Close dialog" }, text: "×" },
  { tag: "a", attrs: {}, text: "Not a link" },
  { tag: "a", attrs: { href: "/docs" }, text: "Docs" },
  { tag: "input", attrs: { id: "email", type: "email" } },
  { tag: "div", attrs: { role: "button" }, text: "Fake button" },
];

for (const el of elements) {
  console.log(el.tag, "→", implicitRole(el), "|", JSON.stringify(accessibleName(el, labels)));
}`,
      expectedOutput: `button → button | "Close dialog"
a → null | "Not a link"
a → link | "Docs"
input → textbox | "Email address"
div → button | "Fake button"`,
      explanation: "The icon button's visible text is `×`, but its accessible name is `Close dialog`, so `getByRole('button', { name: 'Close dialog' })` finds it, exactly as a screen reader announces it. An `<a>` without `href` has no `link` role, so a test querying for a link fails, revealing a real accessibility bug. The real algorithm (W3C *accname*) has more steps (aria-labelledby, alt, title, nested content), implemented by `dom-accessibility-api`.",
    },
    {
      id: "findby-polling",
      title: "How findBy retries until the element appears",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const dom = [{ role: "status", name: "Loading…" }];

// The "component": after 120 ms the data arrives and the DOM updates.
setTimeout(() => {
  dom.length = 0;
  dom.push({ role: "listitem", name: "Coffee" }, { role: "listitem", name: "Tea" });
}, 120);

function waitFor(callback, { timeout = 1000, interval = 50 } = {}) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = () => {
      try {
        resolve(callback());
      } catch (error) {
        if (Date.now() - start >= timeout) reject(error);
        else setTimeout(attempt, interval);
      }
    };
    attempt();
  });
}

let attempts = 0;
function findAllByRole(role, options) {
  return waitFor(() => {
    attempts++;
    const found = dom.filter((n) => n.role === role);
    if (found.length === 0) throw new Error("Unable to find role: " + role);
    return found;
  }, options);
}

const items = await findAllByRole("listitem");
console.log(items.map((i) => i.name));
console.log("retried:", attempts > 1);

try {
  await findAllByRole("alert", { timeout: 100 });
} catch (e) {
  console.log("rejected:", e.message);
}`,
      expectedOutput: `[ 'Coffee', 'Tea' ]
retried: true
rejected: Unable to find role: alert`,
      explanation: "`findBy*` is literally `waitFor` + `getBy*`. The query throws while the data is loading, and `waitFor` re-runs it every 50 ms until it stops throwing or the timeout is exceeded, at which point the *last* error is reported. The real implementation also re-runs the callback whenever a `MutationObserver` sees the DOM change, and wraps the waiting in `act` so React flushes pending updates.",
    },
    {
      id: "login-form-test",
      title: "Real-world: testing a login form with user-event and MSW",
      level: "real-world",
      language: "tsx",
      code: `import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { server } from "../test/server";
import { LoginForm } from "./LoginForm";

it("shows an error when the credentials are rejected", async () => {
  server.use(
    http.post("/api/login", () =>
      HttpResponse.json({ message: "Invalid email or password" }, { status: 401 }),
    ),
  );
  const user = userEvent.setup();
  const onSuccess = vi.fn();
  render(<LoginForm onSuccess={onSuccess} />);

  await user.type(screen.getByLabelText(/email/i), "ada@example.com");
  await user.type(screen.getByLabelText(/password/i), "wrong");
  await user.click(screen.getByRole("button", { name: /sign in/i }));

  // While the request is pending the button is disabled
  expect(screen.getByRole("button", { name: /signing in/i })).toBeDisabled();

  expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password");
  expect(onSuccess).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: /sign in/i })).toBeEnabled();
});`,
      explanation: "The test overrides one MSW handler for this test only (`server.use`), so the real `fetch` call inside `LoginForm` runs and receives a 401. Every query is by label or role, so the test survives markup refactors and also verifies that the error is announced (`role=\"alert\"`). Nothing here knows whether the form uses `useState`, `useActionState` or a form library.",
    },
  ],

  internals: `### What \`render\` actually does

1. Creates a \`<div>\` and appends it to \`document.body\` (or uses the \`container\`/\`baseElement\` you pass).
2. Calls \`createRoot(container)\` (React 18+) and \`root.render(ui)\` inside \`act()\`. \`act\` sets a flag so React queues work into an internal \`act\` queue instead of the Scheduler, then flushes renders, layout effects, passive effects and resolved microtasks before returning.
3. Tracks the root in a set so the auto-cleanup \`afterEach\` hook can call \`root.unmount()\` and remove the container.
4. Returns queries bound to \`baseElement\`, plus \`rerender\`, \`unmount\`, \`container\` and \`asFragment\`.

### How \`ByRole\` works

\`@testing-library/dom\` walks every element, computes its role with \`aria-query\` (implicit role mapping from HTML-AAM: \`button\` → button, \`a[href]\` → link, \`input[type=checkbox]\` → checkbox) and its name with \`dom-accessibility-api\` (the W3C accname algorithm). It also excludes elements that are inaccessible (\`hidden\`, \`display: none\`, \`aria-hidden\`) unless you pass \`hidden: true\`. This is why \`ByRole\` is the slowest query: on huge DOMs it can dominate test time.

### Environment

The DOM is provided by **jsdom** or **happy-dom**, not a browser. There is no layout engine: \`getBoundingClientRect\` returns zeros, CSS is not applied (\`toBeVisible\` only reads inline/computed \`display\`/\`visibility\` from styles jsdom understands), and APIs such as \`IntersectionObserver\`, \`ResizeObserver\` and \`matchMedia\` must be mocked. For layout-dependent behaviour use Vitest Browser Mode or Playwright component/E2E tests.

> [!INFO]
> \`@testing-library/react\` v16 made \`@testing-library/dom\` a **peer dependency**: install both.`,

  mistakes: [
    {
      title: "Using fireEvent or synchronous user-event calls",
      explanation: "user-event v14 is async. Forgetting `await` makes assertions run before the interaction finishes; `fireEvent` skips focus, pointer and keyboard events and does not respect `disabled`.",
      wrong: { language: "tsx", code: `userEvent.click(screen.getByRole("button")); // not awaited, no setup()\nexpect(onSave).toHaveBeenCalled();` },
      right: { language: "tsx", code: `const user = userEvent.setup();\nrender(<Form onSave={onSave} />);\nawait user.click(screen.getByRole("button", { name: /save/i }));\nexpect(onSave).toHaveBeenCalled();` },
    },
    {
      title: "Using getBy to assert that something is absent",
      explanation: "`getBy` throws when nothing matches, so `expect(getBy...).not.toBeInTheDocument()` fails with a query error instead of passing. Use `queryBy` for absence.",
      wrong: { language: "tsx", code: `expect(screen.getByText("Error")).not.toBeInTheDocument(); // throws` },
      right: { language: "tsx", code: `expect(screen.queryByText("Error")).not.toBeInTheDocument();` },
    },
    {
      title: "Side effects and multiple assertions inside waitFor",
      explanation: "The `waitFor` callback is re-run until it passes, so a click inside it can fire many times, and several assertions make the failure message point at the wrong thing. Act outside, wait for one condition, then assert the rest synchronously.",
      wrong: { language: "tsx", code: `await waitFor(() => {\n  fireEvent.click(button);\n  expect(api.save).toHaveBeenCalled();\n  expect(screen.getByText("Saved")).toBeInTheDocument();\n});` },
      right: { language: "tsx", code: `await user.click(button);\nexpect(await screen.findByText("Saved")).toBeInTheDocument();\nexpect(api.save).toHaveBeenCalledTimes(1);` },
    },
    {
      title: "Testing implementation details",
      explanation: "Asserting on state values, class names, the number of renders or a child component's props couples the test to the current implementation. Refactoring to `useReducer`, Zustand or the React Compiler would break the test without changing behaviour. Assert on what the user can observe.",
      wrong: { language: "tsx", code: `expect(container.querySelector(".btn--active")).not.toBeNull();` },
      right: { language: "tsx", code: `expect(screen.getByRole("tab", { name: "Billing" })).toHaveAttribute("aria-selected", "true");` },
    },
  ],

  bestPractices: [
    "Use `screen` for queries instead of destructuring from `render`; it always queries `document.body`, which also covers portals.",
    "Prefer `getByRole` with a `name` option; fall back to labels and text, and use `data-testid` only as a last resort.",
    "Create `userEvent.setup()` at the start of each test and `await` every interaction.",
    "Mock at the network boundary with MSW instead of mocking your own modules or `fetch`, so tests exercise real data-fetching code.",
    "Write a custom `render` that wraps components in the app's providers (router, QueryClient with `retry: false`, theme) and re-export everything from it.",
    "Treat an `act(...)` warning as a real bug in the test: find the update you did not wait for.",
    "Keep component tests focused on behaviour; leave cross-page flows to a few Playwright end-to-end tests.",
  ],

  interview: [
    {
      question: "Why does React Testing Library discourage testing implementation details?",
      answer: "Because tests that depend on internals (state names, component instances, CSS classes, render counts) fail on refactors that do not change behaviour (false negatives) and can pass when the UI is actually broken (false positives). Querying by role and label tests the contract the user relies on, so a passing suite means the UI works and a failing one means it does not. It also nudges you towards accessible markup.",
      level: "beginner",
    },
    {
      question: "When do you use getBy, queryBy and findBy?",
      answer: "`getBy` for elements that should be present now (throws with a DOM dump otherwise). `queryBy` only to assert absence, because it returns `null` instead of throwing. `findBy` for elements that appear asynchronously; it returns a promise that retries `getBy` until it succeeds or the timeout (1 s by default) expires. All variants throw on multiple matches; use the `All` forms when you expect several.",
      level: "intermediate",
    },
    {
      question: "What does the 'not wrapped in act(...)' warning mean and how do you fix it?",
      answer: "React detected a state update in a test environment that happened outside an `act` scope, meaning the test did not wait for it, so assertions may run against stale UI. RTL's `render`, `fireEvent`, user-event and the async utilities already wrap work in `act`. The fix is usually to await the resulting UI change with `findBy`/`waitFor`, or to make sure async work (timers, promises, unmocked requests) finishes or is cleaned up before the test ends.",
      level: "intermediate",
    },
    {
      question: "How would you test a component that fetches data with TanStack Query?",
      answer: "Render it inside a fresh `QueryClientProvider` per test with `retry: false` (so failures surface immediately) and mock the endpoint with MSW. Assert the loading state, then `await screen.findBy...` for the data, and use `server.use()` to override the handler for error cases. Creating a new QueryClient per test prevents cache leakage between tests.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "implement-get-by-role",
      title: "Implement getByRole with name matching",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`getByRole(nodes, role, options)\` for a simplified DOM where each node is \`{ role, name, hidden }\`.

- Ignore nodes with \`hidden: true\` unless \`options.hidden\` is \`true\`.
- \`options.name\` (optional) can be a **string** (exact match) or a **RegExp** (\`regex.test(name)\`).
- Return the single matching node.
- If nothing matches, throw \`Error("Unable to find role \\"<role>\\"")\`; if several match, throw \`Error("Found multiple elements with role \\"<role>\\"")\`.`,
      requirements: ["Filter by role", "Support string and RegExp names", "Skip hidden nodes by default", "Throw the two specific error messages"],
      input: `getByRole([{ role: "button", name: "Save" }, { role: "button", name: "Cancel" }], "button", { name: /save/i })`,
      expectedOutput: `{ role: "button", name: "Save" }`,
      starter: `function getByRole(nodes, role, options = {}) {
  // 1. keep nodes with the right role (respect options.hidden)
  // 2. if options.name is given, match it (string or RegExp)
  // 3. return exactly one node or throw
  return nodes.find((n) => n.role === role);
}
`,
      hints: [
        "Build a `matches` array with `nodes.filter(...)`, then check its length.",
        "`options.name instanceof RegExp ? options.name.test(n.name) : n.name === options.name` handles both name kinds.",
        "A node is visible to the query when `!n.hidden || options.hidden`.",
      ],
      tests: [
        { description: "finds by role and regex name", call: `getByRole([{ role: "button", name: "Save" }, { role: "button", name: "Cancel" }], "button", { name: /save/i }).name`, expected: "Save" },
        { description: "string names must match exactly", call: `(() => { try { getByRole([{ role: "button", name: "Save draft" }], "button", { name: "Save" }); return "no error"; } catch (e) { return e.message; } })()`, expected: "Unable to find role \"button\"" },
        { description: "throws on multiple matches", call: `(() => { try { getByRole([{ role: "link", name: "A" }, { role: "link", name: "B" }], "link"); return "no error"; } catch (e) { return e.message; } })()`, expected: "Found multiple elements with role \"link\"" },
        { description: "hidden nodes are ignored by default", call: `(() => { try { getByRole([{ role: "dialog", name: "Help", hidden: true }], "dialog"); return "no error"; } catch (e) { return e.message; } })()`, expected: "Unable to find role \"dialog\"" },
        { description: "hidden: true includes hidden nodes", call: `getByRole([{ role: "dialog", name: "Help", hidden: true }], "dialog", { hidden: true }).name`, expected: "Help", hidden: true },
        { description: "hidden duplicates do not cause ambiguity", call: `getByRole([{ role: "button", name: "Go" }, { role: "button", name: "Go", hidden: true }], "button", { name: "Go" }).name`, expected: "Go", hidden: true },
      ],
      solution: `function getByRole(nodes, role, options = {}) {
  const matches = nodes.filter((n) => {
    if (n.role !== role) return false;
    if (n.hidden && !options.hidden) return false;
    if (options.name === undefined) return true;
    return options.name instanceof RegExp ? options.name.test(n.name) : n.name === options.name;
  });
  if (matches.length === 0) throw new Error('Unable to find role "' + role + '"');
  if (matches.length > 1) throw new Error('Found multiple elements with role "' + role + '"');
  return matches[0];
}`,
      explanation: "The function narrows candidates by role, visibility and accessible name, then enforces `getBy`'s *exactly one* contract. Excluding hidden elements by default is what real `ByRole` does (elements inside `aria-hidden` or `display: none` subtrees are not in the accessibility tree), which is why a closed modal does not make `getByRole('button', { name: 'Close' })` ambiguous.",
    },
    {
      kind: "code",
      id: "implement-wait-for",
      title: "Implement waitFor",
      difficulty: "hard",
      language: "javascript",
      prompt: `Implement \`waitFor(callback, { timeout = 1000, interval = 50 } = {})\`. It returns a promise that:

- calls \`callback\` immediately; if it returns without throwing, resolves with its return value;
- if it throws, retries every \`interval\` ms;
- once \`timeout\` ms have passed since the start and the callback still throws, rejects with the **last** error thrown.`,
      requirements: ["Return a promise", "Retry on an interval with setTimeout", "Resolve with the callback's value", "Reject with the last error after the timeout"],
      input: "let n = 0; await waitFor(() => { if (++n < 3) throw new Error('not yet'); return n; }, { interval: 5 })",
      expectedOutput: "3",
      starter: `function waitFor(callback, { timeout = 1000, interval = 50 } = {}) {
  // Only tries once: make it retry until the timeout.
  return new Promise((resolve) => resolve(callback()));
}
`,
      hints: [
        "Record `const start = Date.now()` and define an `attempt` function inside the promise executor.",
        "In `attempt`, wrap `callback()` in try/catch. On success `resolve`; on failure check the elapsed time.",
        "If `Date.now() - start >= timeout` call `reject(error)`, otherwise `setTimeout(attempt, interval)`.",
      ],
      tests: [
        { description: "resolves immediately when the callback passes", call: `waitFor(() => 42)`, expected: 42 },
        { description: "retries until the callback passes", call: `(async () => { let n = 0; return waitFor(() => { n++; if (n < 3) throw new Error("not yet"); return n; }, { interval: 5 }); })()`, expected: 3 },
        { description: "rejects with the last error after the timeout", call: `(async () => { let n = 0; try { await waitFor(() => { n++; throw new Error("fail " + n); }, { timeout: 30, interval: 10 }); return "resolved"; } catch (e) { return e.message.startsWith("fail ") && n >= 2; } })()`, expected: true },
        { description: "waits for state changed by a timer", call: `(async () => { let ready = false; setTimeout(() => { ready = true; }, 20); return waitFor(() => { if (!ready) throw new Error("x"); return "ready"; }, { interval: 5 }); })()`, expected: "ready", hidden: true },
      ],
      solution: `function waitFor(callback, { timeout = 1000, interval = 50 } = {}) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = () => {
      try {
        resolve(callback());
      } catch (error) {
        if (Date.now() - start >= timeout) {
          reject(error);
        } else {
          setTimeout(attempt, interval);
        }
      }
    };
    attempt();
  });
}`,
      explanation: "Each failed attempt schedules another via `setTimeout`, which also yields to the event loop so the code under test (timers, promises, React updates) can progress between attempts. Rejecting with the *last* error is important: it is the most up-to-date description of why the UI is not in the expected state. The real `waitFor` additionally observes DOM mutations and wraps the waiting in `act`.",
    },
    {
      kind: "self-check",
      id: "test-shopping-list",
      title: "Write behaviour tests for an item list",
      difficulty: "medium",
      language: "tsx",
      prompt: `A \`<ShoppingList />\` component renders an input labelled "New item", an "Add" button, and a list of items. Each item has a checkbox (accessible name = the item text) and a "Delete <text>" button. Adding an empty item shows an alert "Item cannot be empty".

Write a test file with at least three tests: adding an item, toggling it, and the empty-input validation. Use only RTL queries by role/label and user-event.`,
      requirements: ["Use userEvent.setup() and await every interaction", "Query only by role or label", "Assert absence with queryBy", "No access to component state"],
      starter: `import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ShoppingList } from "./ShoppingList";

describe("ShoppingList", () => {
  // your tests
});`,
      hints: ["Use `getByLabelText(/new item/i)` for the input and `getByRole('button', { name: 'Add' })`.", "A checkbox's state is asserted with `toBeChecked()`; the list items with `getAllByRole('listitem')`."],
      checklist: [
        "Every test creates `const user = userEvent.setup()` before `render`",
        "Adding an item asserts the new list item (or checkbox) by its accessible name",
        "Toggling asserts `toBeChecked()` on `getByRole('checkbox', { name: 'Buy milk' })`",
        "Validation test asserts `findByRole('alert')` / `getByRole('alert')` has the error text, and that no list item was added",
        "No `container.querySelector`, class names or `data-testid` are used",
      ],
      solution: `import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ShoppingList } from "./ShoppingList";

describe("ShoppingList", () => {
  it("adds an item", async () => {
    const user = userEvent.setup();
    render(<ShoppingList />);
    await user.type(screen.getByLabelText(/new item/i), "Buy milk");
    await user.click(screen.getByRole("button", { name: "Add" }));
    expect(screen.getByRole("checkbox", { name: "Buy milk" })).not.toBeChecked();
    expect(screen.getByLabelText(/new item/i)).toHaveValue("");
  });

  it("toggles an item", async () => {
    const user = userEvent.setup();
    render(<ShoppingList />);
    await user.type(screen.getByLabelText(/new item/i), "Buy milk{Enter}");
    const checkbox = screen.getByRole("checkbox", { name: "Buy milk" });
    await user.click(checkbox);
    expect(checkbox).toBeChecked();
  });

  it("rejects an empty item", async () => {
    const user = userEvent.setup();
    render(<ShoppingList />);
    await user.click(screen.getByRole("button", { name: "Add" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Item cannot be empty");
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });
});`,
      explanation: "Each test describes one user-visible behaviour and would survive a rewrite of the component's internals. Querying checkboxes by their accessible name both finds the right item and verifies the label association. `queryAllByRole` returns an empty array instead of throwing, which makes the absence assertion explicit.",
    },
  ],

  quiz: [
    {
      id: "q-absence",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "This assertion fails with 'Unable to find an element with the text: Saved' even though the message is correctly *not* shown. Why?",
      code: { language: "tsx", code: `expect(screen.getByText("Saved")).not.toBeInTheDocument();` },
      options: ["`toBeInTheDocument` is not installed", "`getByText` throws when nothing matches, before `expect` runs", "Text queries are case-insensitive", "`screen` is not bound to the document"],
      answer: 1,
      optionNotes: ["The error comes from the query, not from the matcher.", null, "Text queries are case-sensitive for strings by default; that is not the issue.", "`screen` queries `document.body`."],
      explanation: "`getBy*` throws when there are zero matches. To assert absence, use `queryByText`, which returns `null`, and then `.not.toBeInTheDocument()` passes.",
    },
    {
      id: "q-priority",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which query does Testing Library recommend trying first?",
      options: ["getByTestId", "getByText", "getByRole", "container.querySelector"],
      answer: 2,
      explanation: "`ByRole` (with a `name`) reflects how assistive technology and users perceive the element. `ByTestId` is the last resort, and `querySelector` bypasses Testing Library entirely.",
    },
    {
      id: "q-findby",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`findByRole` is equivalent to wrapping `getByRole` in `waitFor`, and its promise rejects if the element has not appeared within the timeout (1000 ms by default).",
      answer: true,
      explanation: "`findBy*` = `waitFor` + `getBy*`. It retries on an interval and on DOM mutations, resolving with the element or rejecting with the last query error.",
    },
    {
      id: "q-user-event",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about `@testing-library/user-event` v14 are true? (Select all that apply)",
      options: [
        "Its methods return promises and should be awaited",
        "`user.click` on a disabled button does not call its onClick handler",
        "It dispatches only a single `click` event, like `fireEvent.click`",
        "You should call `userEvent.setup()` before rendering",
      ],
      answers: [0, 1, 3],
      explanation: "user-event v14 is async, simulates the full event sequence (pointer, mouse, focus, click), respects `disabled`, and the docs recommend `setup()` before `render`. The single-event behaviour describes `fireEvent`.",
    },
    {
      id: "q-act-import",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "In React 19, from which package should `act` be imported? (package name only)",
      accepted: ["react"],
      explanation: "React 19 exports `act` from `react`. `react-dom/test-utils` only keeps a deprecated `act` re-export; its other utilities were removed. RTL re-exports `act` too, so most tests never import it directly.",
    },
    {
      id: "q-msw",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Your team mocks `../api/client` in every component test. After switching the API client to TanStack Query, dozens of tests fail although the app works. What change would make tests resilient to such refactors?",
      options: ["Mock TanStack Query's `useQuery` instead", "Mock HTTP requests with MSW at the network layer", "Snapshot the rendered HTML", "Test the API client only"],
      answer: 1,
      explanation: "Mocking at the network boundary leaves every layer above it (client, hooks, cache, components) real, so changing how data is fetched does not invalidate the tests.",
    },
  ],

  recap: [
    "RTL renders into jsdom/happy-dom and lets you query the DOM like a user: by role, label and text.",
    "`getBy` throws on 0 or >1 matches, `queryBy` returns null for 0 matches, `findBy` retries asynchronously.",
    "Query priority: ByRole → ByLabelText → ByText … → ByTestId as a last resort.",
    "Use `userEvent.setup()` and `await` every interaction; it simulates the real event sequence.",
    "Wait for async UI with `findBy`/`waitFor`; an act warning means you did not wait for an update.",
    "Mock the network with MSW and wrap components in fresh providers per test.",
  ],

  flashcards: [
    { id: "fc-variants", kind: "concept", front: "getBy vs queryBy vs findBy?", back: "getBy: sync, throws on 0/many. queryBy: sync, `null` on 0. findBy: async, retries until found or timeout." },
    { id: "fc-priority", kind: "definition", front: "Testing Library's query priority?", back: "ByRole, ByLabelText, ByPlaceholderText, ByText, ByDisplayValue, ByAltText, ByTitle, ByTestId." },
    { id: "fc-user-event", kind: "syntax", front: "How do you click a button with user-event v14?", back: "`const user = userEvent.setup(); await user.click(screen.getByRole('button', { name: /save/i }));`" },
    { id: "fc-act", kind: "mistake", front: "What does 'not wrapped in act(...)' usually mean?", back: "A state update happened after the test stopped waiting. Await the UI change with `findBy`/`waitFor`." },
    { id: "fc-msw", kind: "interview", front: "Why mock with MSW instead of mocking fetch?", back: "It intercepts at the network layer, so the client, hooks and caches under test stay real and refactor-proof." },
  ],

  references: [
    { label: "Testing Library: React Testing Library intro", url: "https://testing-library.com/docs/react-testing-library/intro/" },
    { label: "Testing Library: About queries and priority", url: "https://testing-library.com/docs/queries/about" },
    { label: "Testing Library: user-event v14", url: "https://testing-library.com/docs/user-event/intro" },
    { label: "react.dev: act", url: "https://react.dev/reference/react/act" },
    { label: "Mock Service Worker docs", url: "https://mswjs.io/docs/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson: Vitest and Jest                                                    */
/* -------------------------------------------------------------------------- */

const vitestAndJest: Lesson = {
  slug: "vitest-and-jest",
  title: "Vitest and Jest: Test Runners, Mocks, Fake Timers and Coverage",
  level: "intermediate",
  minutes: 40,
  summary: "Configure a test runner for a React project, structure tests, and use mock functions, module mocks, fake timers and coverage effectively.",
  objectives: [
    "Explain what a test runner does and how Vitest differs from Jest",
    "Configure Vitest (or Jest) with a DOM environment, setup files and coverage for React",
    "Use mock functions, spies and module mocks, and explain why vi.mock is hoisted",
    "Control time with fake timers and make async tests deterministic",
  ],
  keyConcepts: ["Test runner", "describe / it / expect", "Test environment (jsdom)", "Setup files", "vi.fn / jest.fn", "vi.spyOn", "vi.mock hoisting", "Fake timers", "Coverage (v8 / istanbul)", "Watch mode"],

  what: `A **test runner** finds test files, executes them (usually in parallel worker processes or threads), provides the test API (\`describe\`, \`it\`/\`test\`, \`expect\`, lifecycle hooks), offers **mocking** utilities and reports results and coverage.

- **Jest** (Meta, now an OpenJS project; Jest 30 released in 2025) was the default for React for years (Create React App shipped it). It transforms code with Babel or \`ts-jest\`/\`@swc/jest\` and has its own module system.
- **Vitest** (from the Vite team; v3 and v4 current) reuses your **Vite config and plugins** to transform code, uses native ES modules, and exposes a Jest-compatible API (\`vi\` instead of \`jest\`). It is the natural choice for Vite-based React apps.

React Testing Library (previous lesson) works identically with both; it only needs a DOM environment such as **jsdom** or **happy-dom**.`,

  why: `Component tests are only useful if they are **fast, deterministic and easy to run**. The runner decides how quickly feedback arrives (watch mode re-running only affected tests), whether TypeScript/JSX/CSS imports "just work", and how you isolate code from the outside world: network, time, randomness, browser APIs.

Without mocks and fake timers, a debounced search test would have to sleep 300 ms per keystroke, and a test that hits a real API would fail whenever the network does. Coverage reports show which branches no test exercises, which is where bugs hide in production.`,

  how: `When you run \`vitest\`:

1. It loads \`vitest.config.ts\` (or the \`test\` key of \`vite.config.ts\`), including Vite plugins such as \`@vitejs/plugin-react\`.
2. It globs test files (\`**/*.{test,spec}.?(c|m)[jt]s?(x)\` by default) and distributes them across a pool of workers (\`forks\` by default since Vitest 2, or \`threads\`). Each **file** runs in isolation with a fresh module graph.
3. For every file it sets up the **environment** (\`node\`, \`jsdom\`, \`happy-dom\`), runs \`setupFiles\` (e.g. jest-dom matchers, MSW server), then imports the test file. Imports are transformed on demand by Vite (esbuild/oxc for TS/JSX), so there is no separate build step.
4. \`describe\`/\`it\` calls *register* tests while the file is collected; then the runner executes them in order, running \`beforeEach\`/\`afterEach\` hooks around each.
5. \`expect\` throws an \`AssertionError\` on failure; the runner catches it, marks the test failed and continues.

In watch mode Vitest uses the module graph to re-run only tests that import a changed file. Jest follows the same model but transforms each file through Babel/SWC and resolves modules with its own resolver (\`moduleNameMapper\` for aliases and CSS).`,

  subtopics: [
    {
      title: "Vitest vs Jest: choosing a runner",
      body: `| | Vitest | Jest |
|---|---|---|
| Transform | Vite pipeline (your plugins, aliases, CSS handling) | Babel / ts-jest / @swc/jest, configured separately |
| Modules | Native ESM first | CommonJS first; ESM support still flagged as experimental |
| API | Jest-compatible: \`vi.fn\`, \`vi.mock\`, \`expect\` | \`jest.fn\`, \`jest.mock\`, \`expect\` |
| Globals | Opt-in (\`globals: true\`) | On by default |
| Browser | **Browser Mode** (stable in Vitest 4) runs tests in real browsers via Playwright/WebdriverIO | jsdom only |

Choose **Vitest** for Vite projects and new codebases; keep **Jest** where it is already established (React Native, large legacy suites, Next.js projects using \`next/jest\`). Migrating is usually mechanical: replace \`jest.\` with \`vi.\` and move config.`,
    },
    {
      title: "Configuring a React project",
      body: `Install \`vitest\`, \`jsdom\` (or \`happy-dom\`), \`@testing-library/react\`, \`@testing-library/dom\`, \`@testing-library/user-event\` and \`@testing-library/jest-dom\`. Then set the environment and a setup file. With \`globals: true\` you can omit imports of \`describe\`/\`it\`/\`expect\`, and RTL auto-cleanup works because it finds a global \`afterEach\`; add \`"types": ["vitest/globals"]\` to \`tsconfig.json\`.

With Jest, since Jest 28 \`jest-environment-jsdom\` must be installed separately and set via \`testEnvironment: "jsdom"\`; CSS and asset imports need \`moduleNameMapper\` entries.`,
      code: {
        language: "typescript",
        code: `// vitest.config.ts
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    coverage: { provider: "v8", reporter: ["text", "html"], include: ["src/**"] },
  },
});

// src/test/setup.ts
import "@testing-library/jest-dom/vitest";`,
      },
    },
    {
      title: "Mock functions and spies",
      body: `\`vi.fn()\` creates a function that records every call (\`mock.calls\`, \`mock.results\`, \`mock.lastCall\`) and whose behaviour you control (\`mockReturnValue\`, \`mockReturnValueOnce\`, \`mockResolvedValue\`, \`mockImplementation\`). Pass it as a prop (\`onSubmit\`) and assert with \`toHaveBeenCalledWith\`/\`toHaveBeenCalledTimes\`.

\`vi.spyOn(object, "method")\` wraps an existing method, keeping the original implementation unless you override it, and can be restored with \`mockRestore()\`. Configure \`restoreMocks: true\` (or call \`vi.restoreAllMocks()\` in \`afterEach\`) so spies do not leak between tests.`,
      code: {
        language: "tsx",
        code: `const onSubmit = vi.fn();
render(<ContactForm onSubmit={onSubmit} />);
await user.click(screen.getByRole("button", { name: /send/i }));
expect(onSubmit).toHaveBeenCalledWith({ email: "ada@example.com", message: "Hi" });

const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});`,
      },
    },
    {
      title: "Module mocks and hoisting",
      body: `\`vi.mock("./analytics")\` replaces a module for the whole test file. Because ES \`import\` statements are evaluated before any other code, Vitest **hoists** \`vi.mock\` calls to the top of the file (Jest's Babel plugin does the same for \`jest.mock\`). Consequence: the factory cannot reference variables declared in the file, unless they are created with \`vi.hoisted\` (or, in Jest, named with a \`mock\` prefix).

Use module mocks for things that are genuinely outside your control (analytics SDKs, \`next/navigation\`, heavy charting libraries), not for your own components or API client, where MSW or real implementations give more confidence.`,
      code: {
        language: "typescript",
        code: `const { track } = vi.hoisted(() => ({ track: vi.fn() }));
vi.mock("./analytics", () => ({ track }));

it("tracks checkout", async () => {
  // ...render and click
  expect(track).toHaveBeenCalledWith("checkout_started");
});`,
      },
    },
    {
      title: "Fake timers",
      body: `\`vi.useFakeTimers()\` replaces \`setTimeout\`, \`setInterval\`, \`Date\` and friends with a virtual clock that only moves when you call \`vi.advanceTimersByTime(ms)\`, \`vi.runAllTimers()\` or \`vi.runOnlyPendingTimers()\`. Tests for debounce, polling, toasts that auto-dismiss or session timeouts become instant and deterministic. Restore real timers with \`vi.useRealTimers()\` in \`afterEach\`.

When combining with user-event, tell it how to advance time: \`userEvent.setup({ advanceTimers: vi.advanceTimersByTime })\`, otherwise its internal delays wait on a clock that never moves and the test hangs.`,
    },
  ],

  syntax: {
    body: "The core API shared (with `vi` ↔ `jest`) by both runners.",
    code: {
      language: "typescript",
      code: `import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

describe("formatPrice", () => {
  beforeEach(() => { /* runs before every test in this block */ });
  afterEach(() => { vi.restoreAllMocks(); });

  it("formats euros", () => {
    expect(formatPrice(12.5, "EUR")).toBe("€12.50");          // ===
    expect(parseCart("[]")).toEqual([]);                       // deep equality
    expect(() => formatPrice(-1, "EUR")).toThrow(/negative/);  // throws
  });

  it.each([[0, "€0.00"], [1, "€1.00"]])("formats %d", (input, output) => {
    expect(formatPrice(input, "EUR")).toBe(output);
  });

  it("resolves async values", async () => {
    await expect(fetchTotal()).resolves.toBe(42);
  });
});`,
    },
  },

  examples: [
    {
      id: "mini-runner",
      title: "What describe, it and expect do (a mini test runner)",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const tests = [];
const prefix = [];
function describe(name, body) { prefix.push(name); body(); prefix.pop(); }
function it(name, fn) { tests.push({ name: [...prefix, name].join(" > "), fn }); } // register only

function expect(actual) {
  return {
    toBe(expected) {
      if (!Object.is(actual, expected)) throw new Error("expected " + expected + ", received " + actual);
    },
    toEqual(expected) {
      if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error("objects differ");
    },
  };
}

// ---- a test file ----
const add = (a, b) => a + b;
describe("add", () => {
  it("adds numbers", () => expect(add(1, 2)).toBe(3));
  it("is buggy on purpose", () => expect(add(0.1, 0.2)).toBe(0.3));
  it("returns a new array", () => expect([add(1, 1)]).toEqual([2]));
});

// ---- the runner ----
console.log("collected", tests.length, "tests");
let failed = 0;
for (const t of tests) {
  try { await t.fn(); console.log("✓", t.name); }
  catch (e) { failed++; console.log("✗", t.name, "-", e.message); }
}
console.log(failed + " failed");`,
      expectedOutput: `collected 3 tests
✓ add > adds numbers
✗ add > is buggy on purpose - expected 0.3, received 0.30000000000000004
✓ add > returns a new array
1 failed`,
      explanation: "Runners work in two phases. **Collection**: `describe` runs its body immediately, and `it` only *registers* a test. **Execution**: the runner calls each registered function, treating a thrown error as a failure and carrying on with the next test. That is why code placed directly inside `describe` (not in `it` or a hook) runs during collection, before any test, a common source of confusion.",
    },
    {
      id: "mock-fn-model",
      title: "How a mock function records calls",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function fn(impl = () => undefined) {
  const once = [];
  const mock = function (...args) {
    mock.mock.calls.push(args);
    const value = once.length ? once.shift() : impl(...args);
    mock.mock.results.push({ type: "return", value });
    return value;
  };
  mock.mock = { calls: [], results: [] };
  mock.mockReturnValueOnce = (v) => { once.push(v); return mock; };
  return mock;
}

// A "component" that calls its callback prop
function submitForm(values, onSubmit) {
  if (!values.email.includes("@")) return "invalid";
  return onSubmit(values);
}

const onSubmit = fn(() => "saved").mockReturnValueOnce("queued");
console.log(submitForm({ email: "nope" }, onSubmit));
console.log(submitForm({ email: "a@b.c" }, onSubmit));
console.log(submitForm({ email: "d@e.f" }, onSubmit));
console.log(onSubmit.mock.calls.length);
console.log(onSubmit.mock.calls[0]);
console.log(onSubmit.mock.results.map((r) => r.value));`,
      expectedOutput: `invalid
queued
saved
2
[ { email: 'a@b.c' } ]
[ 'queued', 'saved' ]`,
      explanation: "`vi.fn` / `jest.fn` are exactly this: a function with a `mock` property recording arguments and results. `mockReturnValueOnce` values are consumed first, then the default implementation applies. `toHaveBeenCalledTimes(2)` reads `mock.calls.length`, and `toHaveBeenCalledWith(...)` compares against the entries of `mock.calls`. The invalid submission never reached `onSubmit`, which is the behaviour we wanted to verify.",
    },
    {
      id: "fake-clock",
      title: "Fake timers: a virtual clock you advance manually",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function createClock() {
  let now = 0, nextId = 1;
  const timers = new Map();
  return {
    setTimeout(cb, ms) { const id = nextId++; timers.set(id, { at: now + ms, cb }); return id; },
    clearTimeout(id) { timers.delete(id); },
    advanceTimersByTime(ms) {
      const target = now + ms;
      while (true) {
        const due = [...timers].filter(([, t]) => t.at <= target).sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0];
        if (!due) break;
        timers.delete(due[0]);
        now = due[1].at;
        due[1].cb();
      }
      now = target;
    },
  };
}

// Code under test: a debounced search
function debounce(fn, ms, clock) {
  let id;
  return (q) => { clock.clearTimeout(id); id = clock.setTimeout(() => fn(q), ms); };
}

const clock = createClock();
const calls = [];
const search = debounce((q) => calls.push(q), 300, clock);

search("r"); search("re"); search("rea");
clock.advanceTimersByTime(299);
console.log("after 299ms:", calls);
clock.advanceTimersByTime(1);
console.log("after 300ms:", calls);
search("react");
clock.advanceTimersByTime(1000);
console.log("final:", calls);`,
      expectedOutput: `after 299ms: []
after 300ms: [ 'rea' ]
final: [ 'rea', 'react' ]`,
      explanation: "Time only moves when the test says so, so a test for a 300 ms debounce runs in microseconds and can assert the boundary precisely (nothing at 299 ms, one call at 300 ms). Vitest uses `@sinonjs/fake-timers` under the hood, which works on the same principle: a sorted queue of timers executed in due order, including timers scheduled by other timers during the advance.",
    },
    {
      id: "custom-render",
      title: "Real-world: a shared custom render with providers",
      level: "real-world",
      language: "tsx",
      filename: "src/test/render.tsx",
      code: `import { render, type RenderOptions } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import type { ReactElement } from "react";

export function renderWithProviders(
  ui: ReactElement,
  { route = "/", ...options }: { route?: string } & Omit<RenderOptions, "wrapper"> = {},
) {
  // A fresh client per test: no cache shared between tests, no retries slowing failures
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return {
    user: userEvent.setup(),
    queryClient,
    ...render(ui, {
      wrapper: ({ children }) => (
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={[route]}>{children}</MemoryRouter>
        </QueryClientProvider>
      ),
      ...options,
    }),
  };
}

export * from "@testing-library/react";`,
      explanation: "Every test needs the same providers. Centralising them avoids copy-pasted wrappers, guarantees isolation (fresh `QueryClient` per call) and returns a ready `user` instance. Tests then import `renderWithProviders` and `screen` from `src/test/render` instead of `@testing-library/react`.",
    },
  ],

  internals: `### Isolation model

Vitest runs each test **file** in a worker with its own module registry, so module-level state (a Zustand store, a singleton QueryClient) is fresh per file but **shared between tests in the same file**. Reset such state in \`beforeEach\`, or create it per test. \`isolate: false\` trades this safety for speed.

### How \`vi.mock\` works

Vitest rewrites the test file during transformation: \`vi.mock\` calls are moved above the imports, and static imports are converted to dynamic imports that run after the mocks are registered. When a module is requested, the runner's module loader checks the mock registry first and returns the factory result (or an automock where every export is a \`vi.fn\`). Jest achieves the same with \`babel-plugin-jest-hoist\` and its own CommonJS \`require\` implementation.

### Fake timers

\`vi.useFakeTimers()\` installs \`@sinonjs/fake-timers\`, which swaps global \`setTimeout\`, \`setInterval\`, \`setImmediate\`, \`Date\` and (optionally) \`queueMicrotask\`/\`performance.now\`. Promises still resolve on the real microtask queue, which is why \`advanceTimersByTimeAsync\` exists: it awaits microtasks between timers so promise chains triggered by timers can settle.

### Coverage

The \`v8\` provider asks V8 for native coverage data and maps it back to sources with source maps (fast, the default; since Vitest 3.2 it uses AST-aware remapping for accuracy). The \`istanbul\` provider instruments code with counters during transformation (slower, works on any runtime).

> [!NOTE]
> Coverage measures which lines *ran*, not whether they were *asserted*. 100% coverage with weak assertions is still weak testing.`,

  mistakes: [
    {
      title: "Referencing local variables inside a hoisted vi.mock factory",
      explanation: "Because `vi.mock` is hoisted above the imports and variable declarations, the factory runs before `const` variables are initialised and throws a ReferenceError. Create shared mocks with `vi.hoisted`.",
      wrong: { language: "typescript", code: `const track = vi.fn();\nvi.mock("./analytics", () => ({ track })); // ReferenceError: cannot access 'track' before initialization` },
      right: { language: "typescript", code: `const { track } = vi.hoisted(() => ({ track: vi.fn() }));\nvi.mock("./analytics", () => ({ track }));` },
    },
    {
      title: "Leaking mocks and state between tests",
      explanation: "Spies, mock implementations, fake timers and module-level stores persist across tests in the same file. A test then passes alone but fails in the suite (or vice versa). Restore them in `afterEach` or enable `restoreMocks`/`clearMocks` in the config.",
      wrong: { language: "typescript", code: `it("a", () => { vi.useFakeTimers(); /* never restored */ });\nit("b", async () => { await waitFor(...); /* hangs: clock never moves */ });` },
      right: { language: "typescript", code: `afterEach(() => {\n  vi.useRealTimers();\n  vi.restoreAllMocks();\n});` },
    },
    {
      title: "Waiting with real sleeps",
      explanation: "`await new Promise(r => setTimeout(r, 500))` makes tests slow and flaky (too short on CI, wasted time locally). Use fake timers for time-based logic and `findBy`/`waitFor` for async UI.",
    },
    {
      title: "Forgetting await on async expectations",
      explanation: "`expect(promise).resolves.toBe(x)` returns a promise. Without `await` (or `return`), the test finishes before the assertion runs and passes even if the promise rejects.",
      wrong: { language: "typescript", code: `it("loads", () => {\n  expect(loadUser(1)).resolves.toEqual({ id: 1 }); // never awaited\n});` },
      right: { language: "typescript", code: `it("loads", async () => {\n  await expect(loadUser(1)).resolves.toEqual({ id: 1 });\n});` },
    },
  ],

  bestPractices: [
    "Use Vitest for Vite-based React apps so tests share the app's transforms, aliases and plugins.",
    "Keep a single setup file for jest-dom matchers, MSW lifecycle and browser API polyfills (`matchMedia`, `ResizeObserver`).",
    "Enable `restoreMocks` (or restore in `afterEach`) and always return to real timers after using fake ones.",
    "Name tests as behaviours (`it(\"disables submit while saving\")`) so the report reads like a specification.",
    "Use `it.each` for table-driven tests of pure functions instead of copy-pasted tests.",
    "Track coverage in CI and look at uncovered *branches*, but do not chase 100%; prioritise critical flows.",
    "Run `vitest --run` (or `jest --ci`) in CI so the runner does not enter watch mode and fails on snapshot mismatches instead of writing them.",
  ],

  interview: [
    {
      question: "Why might you choose Vitest over Jest for a React project?",
      answer: "If the app is built with Vite, Vitest reuses the same config and plugins, so TS, JSX, path aliases, CSS modules and env handling work without a parallel Babel/Jest setup. It is ESM-native, fast to start, has a smart watch mode based on Vite's module graph, and keeps a Jest-compatible API so RTL and most Jest knowledge transfer directly. It also offers Browser Mode for tests that need a real browser. Jest remains reasonable for existing suites and React Native.",
      level: "intermediate",
    },
    {
      question: "Explain vi.mock hoisting and how to share a mock with the factory.",
      answer: "ES imports are evaluated before the module body, so to replace a dependency the mock must be registered before the imports run. Vitest moves `vi.mock` calls to the top of the file at transform time (Jest does the same with babel-plugin-jest-hoist). Consequently the factory cannot use variables declared later in the file. Declare shared mocks with `vi.hoisted(() => ({ fn: vi.fn() }))`, which is also hoisted, or import the mocked module and use `vi.mocked(...)`.",
      level: "advanced",
    },
    {
      question: "How do you test a component that auto-dismisses a toast after 5 seconds?",
      answer: "Enable fake timers, render the component, set up user-event with `advanceTimers: vi.advanceTimersByTime`, trigger the toast, assert it is visible, then `act(() => vi.advanceTimersByTime(5000))` and assert it is gone (with `queryByRole`). Restore real timers in `afterEach`. This runs instantly and also lets you assert it is still visible at 4999 ms.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "implement-mock-fn",
      title: "Implement a mock function",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`createMock(impl)\` returning a callable mock function that behaves like a small \`vi.fn\`:

- \`mock.calls\`: array of argument arrays, one per call.
- \`mock.mockReturnValueOnce(value)\`: queue a value returned by the next call (queued values are used in order before \`impl\`); returns the mock for chaining.
- \`mock.mockImplementation(fn)\`: replace the default implementation; returns the mock.
- \`mock.calledWith(...args)\`: \`true\` if any call had exactly these arguments (compare with \`JSON.stringify\`).
- With no implementation, calls return \`undefined\`.`,
      requirements: ["Record calls", "Support queued once-values", "Allow replacing the implementation", "Implement calledWith"],
      input: `const m = createMock((x) => x * 2).mockReturnValueOnce(100); [m(1), m(2)]`,
      expectedOutput: "[100, 4]",
      starter: `function createMock(impl) {
  const mock = (...args) => impl(...args);
  mock.calls = [];
  return mock;
}
`,
      hints: [
        "Keep `let current = impl` and `const queue = []` in the closure.",
        "Inside the mock: push `args` to `mock.calls`, then return `queue.length ? queue.shift() : current ? current(...args) : undefined`.",
        "`calledWith` can be `mock.calls.some((c) => JSON.stringify(c) === JSON.stringify(args))`.",
      ],
      tests: [
        { description: "records calls", call: `(() => { const m = createMock(); m(1, "a"); m(); return m.calls; })()`, expected: [[1, "a"], []] },
        { description: "once-values come first, in order", call: `(() => { const m = createMock((x) => x * 2).mockReturnValueOnce(100).mockReturnValueOnce(200); return [m(1), m(2), m(3)]; })()`, expected: [100, 200, 6] },
        { description: "mockImplementation replaces behaviour", call: `(() => { const m = createMock(() => "a"); const r1 = m(); m.mockImplementation(() => "b"); return [r1, m()]; })()`, expected: ["a", "b"] },
        { description: "calledWith compares arguments", call: `(() => { const m = createMock(); m({ id: 1 }); return [m.calledWith({ id: 1 }), m.calledWith({ id: 2 })]; })()`, expected: [true, false] },
        { description: "returns undefined with no implementation", call: `createMock()() === undefined`, expected: true, hidden: true },
      ],
      solution: `function createMock(impl) {
  let current = impl;
  const queue = [];
  const mock = (...args) => {
    mock.calls.push(args);
    if (queue.length) return queue.shift();
    return current ? current(...args) : undefined;
  };
  mock.calls = [];
  mock.mockReturnValueOnce = (value) => { queue.push(value); return mock; };
  mock.mockImplementation = (fn) => { current = fn; return mock; };
  mock.calledWith = (...args) => mock.calls.some((c) => JSON.stringify(c) === JSON.stringify(args));
  return mock;
}`,
      explanation: "The mock is a closure holding its call log, a FIFO queue of one-off return values and a replaceable implementation. Returning `mock` from the configuration methods enables chaining, like the real API. Real matchers use deep equality (`equals` with asymmetric matchers such as `expect.any(String)`) instead of `JSON.stringify`, but the principle is the same.",
    },
    {
      kind: "code",
      id: "implement-fake-timers",
      title: "Implement fake timers with nested scheduling",
      difficulty: "hard",
      language: "javascript",
      prompt: `Implement \`createFakeTimers()\` returning \`{ setTimeout, clearTimeout, advance, now }\`:

- \`setTimeout(cb, ms)\` returns an id; \`clearTimeout(id)\` cancels it.
- \`advance(ms)\` moves the virtual clock forward by \`ms\`, running every timer due on or before the new time **in due-time order** (ties: in scheduling order). Timers scheduled by callbacks during \`advance\` must also run if they fall inside the window.
- \`now()\` returns the current virtual time (starts at 0). While a callback runs, \`now()\` equals that timer's due time.`,
      requirements: ["Virtual time starting at 0", "Order by due time, then by id", "Run timers scheduled during advance", "Support clearTimeout"],
      input: `const t = createFakeTimers(); const log = []; t.setTimeout(() => log.push("b"), 20); t.setTimeout(() => log.push("a"), 10); t.advance(25); log`,
      expectedOutput: `["a", "b"]`,
      starter: `function createFakeTimers() {
  let time = 0;
  const timers = [];
  return {
    setTimeout(cb, ms) { timers.push({ cb, at: time + ms }); return timers.length; },
    clearTimeout(id) {},
    advance(ms) {
      // runs everything in insertion order, ignoring due times
      for (const t of timers.splice(0)) t.cb();
      time += ms;
    },
    now: () => time,
  };
}
`,
      hints: [
        "Store timers in a Map from id to `{ at, cb }` so `clearTimeout` is a `delete`.",
        "In `advance`, loop: find the due timer with the smallest `at` (then smallest id) where `at <= target`; if none, stop.",
        "Before calling the callback, delete it and set `time = timer.at`; after the loop set `time = target`.",
      ],
      tests: [
        { description: "runs timers in due order", call: `(() => { const t = createFakeTimers(); const log = []; t.setTimeout(() => log.push("b"), 20); t.setTimeout(() => log.push("a"), 10); t.advance(25); return log; })()`, expected: ["a", "b"] },
        { description: "does not run timers that are not due", call: `(() => { const t = createFakeTimers(); const log = []; t.setTimeout(() => log.push("x"), 100); t.advance(99); const before = log.length; t.advance(1); return [before, log.length, t.now()]; })()`, expected: [0, 1, 100] },
        { description: "clearTimeout cancels", call: `(() => { const t = createFakeTimers(); const log = []; const id = t.setTimeout(() => log.push("x"), 10); t.clearTimeout(id); t.advance(50); return log; })()`, expected: [] },
        { description: "nested timers inside the window run, with correct now()", call: `(() => { const t = createFakeTimers(); const log = []; t.setTimeout(() => { log.push("outer@" + t.now()); t.setTimeout(() => log.push("inner@" + t.now()), 5); }, 10); t.advance(20); return log; })()`, expected: ["outer@10", "inner@15"] },
        { description: "ties run in scheduling order", call: `(() => { const t = createFakeTimers(); const log = []; t.setTimeout(() => log.push(1), 5); t.setTimeout(() => log.push(2), 5); t.advance(5); return log; })()`, expected: [1, 2], hidden: true },
        { description: "intervals emulated by re-scheduling", call: `(() => { const t = createFakeTimers(); let n = 0; const tick = () => { n++; t.setTimeout(tick, 10); }; t.setTimeout(tick, 10); t.advance(55); return n; })()`, expected: 5, hidden: true },
      ],
      solution: `function createFakeTimers() {
  let time = 0;
  let nextId = 1;
  const timers = new Map();
  return {
    setTimeout(cb, ms) {
      const id = nextId++;
      timers.set(id, { at: time + ms, cb });
      return id;
    },
    clearTimeout(id) {
      timers.delete(id);
    },
    advance(ms) {
      const target = time + ms;
      while (true) {
        let nextIdDue = null;
        for (const [id, t] of timers) {
          if (t.at > target) continue;
          if (nextIdDue === null) { nextIdDue = id; continue; }
          const best = timers.get(nextIdDue);
          if (t.at < best.at || (t.at === best.at && id < nextIdDue)) nextIdDue = id;
        }
        if (nextIdDue === null) break;
        const timer = timers.get(nextIdDue);
        timers.delete(nextIdDue);
        time = timer.at;
        timer.cb();
      }
      time = target;
    },
    now: () => time,
  };
}`,
      explanation: "Re-scanning for the earliest due timer after every callback is what makes nested scheduling work: a callback at t=10 that schedules +5 creates a timer at t=15, which is still inside the window and is picked up by the next iteration. Setting `time` to each timer's due time before running it makes `Date.now()`-style reads inside callbacks consistent. Production fake-timer libraries use a priority queue, but the semantics match this solution.",
    },
    {
      kind: "self-check",
      id: "configure-vitest",
      title: "Set up Vitest for a Vite + React + TypeScript app",
      difficulty: "easy",
      language: "typescript",
      prompt: "Write the configuration needed to run React Testing Library tests with Vitest in a Vite + React + TS project: the config file, the setup file, the `package.json` scripts and the tsconfig change for globals. Include v8 coverage limited to `src/` and an MSW server lifecycle in the setup file.",
      requirements: ["vitest.config.ts with jsdom, globals and setupFiles", "Setup file with jest-dom and MSW lifecycle", "Scripts for watch, CI and coverage", "tsconfig types for vitest globals"],
      hints: ["The setup file imports `@testing-library/jest-dom/vitest`.", "MSW lifecycle: `beforeAll(listen)`, `afterEach(resetHandlers)`, `afterAll(close)`."],
      checklist: [
        "`test.environment` is `jsdom` (or `happy-dom`) and `setupFiles` points to the setup file",
        "The setup file imports `@testing-library/jest-dom/vitest`",
        "The MSW server is started in `beforeAll`, reset in `afterEach`, closed in `afterAll`, with `onUnhandledRequest: \"error\"`",
        "`package.json` has `test`, `test:ci` (`vitest --run`) and `coverage` (`vitest --run --coverage`) scripts",
        "`tsconfig.json` includes `\"vitest/globals\"` in `compilerOptions.types` when `globals: true`",
      ],
      solution: `// vitest.config.ts
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    restoreMocks: true,
    coverage: { provider: "v8", include: ["src/**/*.{ts,tsx}"], exclude: ["src/**/*.test.*", "src/test/**"] },
  },
});

// src/test/setup.ts
import "@testing-library/jest-dom/vitest";
import { server } from "./server";

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

// package.json
// "scripts": { "test": "vitest", "test:ci": "vitest --run", "coverage": "vitest --run --coverage" }

// tsconfig.json
// "compilerOptions": { "types": ["vitest/globals", "@testing-library/jest-dom"] }`,
      explanation: "jsdom provides `document` for RTL, the setup file registers matchers and network mocks once for every test file, and `onUnhandledRequest: \"error\"` makes any request you forgot to mock fail loudly instead of hitting a real server. `--run` disables watch mode in CI, and restricting coverage to `src` keeps reports focused on application code.",
    },
  ],

  quiz: [
    {
      id: "q-collection",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "In what order are the logs printed when this file runs?",
      code: {
        language: "typescript",
        code: `describe("suite", () => {
  console.log("A");
  it("test", () => console.log("B"));
  console.log("C");
});`,
      },
      options: ["A B C", "A C B", "B A C", "C A B"],
      answer: 1,
      explanation: "During collection the `describe` body runs immediately (printing A and C) and `it` only registers the test. Tests execute after collection, printing B.",
    },
    {
      id: "q-hoist",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "Why does this test file throw `ReferenceError: Cannot access 'mockTrack' before initialization`?",
      code: { language: "typescript", code: `const mockTrack = vi.fn();\nvi.mock("./analytics", () => ({ track: mockTrack }));\nimport { checkout } from "./checkout";` },
      options: [
        "`vi.fn` must be imported from jest",
        "`vi.mock` is hoisted above the `const` declaration, so the factory runs before `mockTrack` exists",
        "Module mocks cannot return objects",
        "`./analytics` must be mocked after importing `checkout`",
      ],
      answer: 1,
      explanation: "Vitest hoists `vi.mock` to the top of the file. Use `vi.hoisted(() => ({ mockTrack: vi.fn() }))` to create values the factory can reference.",
    },
    {
      id: "q-fake-timers",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "With fake timers enabled, a `setTimeout(cb, 1000)` callback runs only when the test advances the clock (for example with `vi.advanceTimersByTime(1000)`) or runs all timers.",
      answer: true,
      explanation: "Fake timers replace the global timer functions with a virtual clock that only moves when instructed, making time-based tests instant and deterministic.",
    },
    {
      id: "q-mock-calls",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Fill the gap: `expect(onSave).______(1)` asserts the mock was called exactly once.",
      accepted: ["toHaveBeenCalledTimes", "toBeCalledTimes"],
      explanation: "`toHaveBeenCalledTimes(n)` compares `mock.calls.length` with `n`. Prefer it over `toHaveBeenCalled()` when duplicate calls would be a bug (e.g. double submission).",
    },
    {
      id: "q-runner-choice",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "A team is starting a new Vite + React 19 app. Which are genuine advantages of Vitest for them? (Select all that apply)",
      options: [
        "It reuses the Vite config, plugins and aliases",
        "It has a Jest-compatible API, so RTL and jest-dom work",
        "It makes component tests unnecessary",
        "It can run tests in a real browser with Browser Mode",
      ],
      answers: [0, 1, 3],
      explanation: "Vitest shares Vite's pipeline, keeps the Jest API and offers Browser Mode. No runner removes the need to write tests.",
    },
  ],

  recap: [
    "A test runner collects tests (describe/it register), then executes them and reports failures thrown by expect.",
    "Vitest reuses Vite's config and is ESM-native; Jest needs its own transform setup. Both share the same API shape.",
    "Configure a DOM environment, a setup file (jest-dom, MSW) and coverage once for the whole project.",
    "`vi.fn` records calls; `vi.spyOn` wraps existing methods; restore mocks between tests.",
    "`vi.mock` is hoisted: share variables with the factory via `vi.hoisted`.",
    "Fake timers make time-based logic deterministic; always switch back to real timers.",
  ],

  flashcards: [
    { id: "fc-vi-fn", kind: "syntax", front: "How do you assert a mock was called with specific arguments?", back: "`expect(fn).toHaveBeenCalledWith(arg1, arg2)`; `fn.mock.calls` holds every call's arguments." },
    { id: "fc-hoist", kind: "concept", front: "Why is `vi.mock` hoisted?", back: "ES imports run before module code, so the mock must be registered before them. The factory therefore cannot use later-declared variables (use `vi.hoisted`)." },
    { id: "fc-env", kind: "definition", front: "What does `environment: \"jsdom\"` do?", back: "Provides a simulated browser DOM (`window`, `document`) in Node so RTL can render components. No layout or real CSS." },
    { id: "fc-timers", kind: "syntax", front: "How do you combine fake timers with user-event?", back: "`vi.useFakeTimers(); const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });`" },
    { id: "fc-coverage", kind: "mistake", front: "Does 100% coverage mean the code is well tested?", back: "No. Coverage shows lines that ran, not whether their results were asserted." },
  ],

  references: [
    { label: "Vitest: Getting started", url: "https://vitest.dev/guide/" },
    { label: "Vitest: Mocking", url: "https://vitest.dev/guide/mocking" },
    { label: "Vitest: vi API (hoisted, mock, fake timers)", url: "https://vitest.dev/api/vi" },
    { label: "Jest: Getting started", url: "https://jestjs.io/docs/getting-started" },
    { label: "Jest: Timer mocks", url: "https://jestjs.io/docs/timer-mocks" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                     */
/* -------------------------------------------------------------------------- */

const testingReactApplications: Module = {
  slug: "testing-react-applications",
  title: "Testing React Applications",
  level: "intermediate",
  introduction: `This module teaches you to write tests that give real confidence: component tests with **React Testing Library** that interact with the UI the way users do, running on **Vitest** (or Jest) with mocks, fake timers and network mocking via MSW. Runnable examples rebuild the key pieces (queries, waitFor, mock functions, fake clocks) so you understand what the tools do under the hood.`,
  objectives: [
    "Write behaviour-focused component tests with RTL queries and user-event",
    "Handle asynchronous UI with findBy and waitFor without act warnings",
    "Configure Vitest or Jest for a React + TypeScript project with coverage",
    "Isolate tests with mock functions, module mocks, MSW and fake timers",
  ],
  lessons: [reactTestingLibrary, vitestAndJest],
  quiz: [
    {
      id: "m-test-implementation-details",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A refactor from `useState` to `useReducer` breaks 30 tests although the UI behaves identically. What is the most likely cause?",
      options: ["The tests use user-event", "The tests assert on implementation details such as state or internal props", "jsdom does not support useReducer", "The tests use getByRole"],
      answer: 1,
      explanation: "Behaviour-focused tests do not care how state is stored. Tests that break on such refactors are coupled to internals.",
    },
    {
      id: "m-test-async",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which query should you use to wait for a list item that appears after data loads?",
      options: ["getByRole", "queryByRole", "findByRole", "getAllByTestId"],
      answer: 2,
      explanation: "`findBy*` returns a promise that retries until the element appears or the timeout expires.",
    },
    {
      id: "m-test-mock-network",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "MSW intercepts requests at the network level, so components, hooks and the API client still run their real code in tests.",
      answer: true,
      explanation: "That is the main advantage over mocking `fetch` or your own modules: only the server is fake.",
    },
    {
      id: "m-test-timers",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "A test enables `vi.useFakeTimers()` and then awaits `user.click(button)` created with a plain `userEvent.setup()`. The test times out. Why?",
      options: [
        "user-event does not support buttons",
        "user-event waits on internal delays using timers that never advance; pass `advanceTimers: vi.advanceTimersByTime`",
        "Fake timers disable React rendering",
        "`click` must be called with `fireEvent`",
      ],
      answer: 1,
      explanation: "user-event schedules small delays between events. With fake timers they never fire unless user-event is told how to advance the clock.",
    },
    {
      id: "m-test-hoisting",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which `vi` helper creates values that a hoisted `vi.mock` factory can safely reference? (`vi.____`)",
      accepted: ["hoisted", "vi.hoisted"],
      explanation: "`vi.hoisted(() => ...)` is hoisted together with `vi.mock`, so its return value exists when the factory runs.",
    },
  ],
  assignment: {
    title: "Test a data-driven product search page",
    brief: "Write a test suite for a `ProductSearch` page that debounces input by 300 ms, fetches `/api/products?q=` and shows results, an empty state and an error state.",
    requirements: [
      "Configure Vitest with jsdom, jest-dom and an MSW server in a setup file",
      "Create a `renderWithProviders` helper that wraps a fresh QueryClient (retry disabled)",
      "Test the loading → results flow, the empty state and a 500 error using `server.use` overrides",
      "Test the debounce with fake timers: no request before 300 ms, exactly one after",
      "Use only role/label/text queries and user-event",
    ],
    acceptanceCriteria: [
      "`npm run test:ci` passes with no act warnings in the output",
      "Every test passes when run alone and in any order (`vitest --sequence.shuffle`)",
      "Coverage for the `ProductSearch` folder is at least 90% of branches",
      "No test references component state, class names or `data-testid`",
    ],
    stretchGoals: ["Run the same suite in Vitest Browser Mode with Playwright", "Add an accessibility assertion with `vitest-axe` or `jest-axe`"],
  },
  summary: [
    "Test behaviour through the DOM, not implementation details; ByRole queries double as accessibility checks.",
    "Use getBy/queryBy/findBy deliberately and await user-event interactions.",
    "Vitest and Jest share an API; Vitest reuses the Vite pipeline and is ESM-native.",
    "Mocks, MSW and fake timers make tests isolated, fast and deterministic.",
  ],
};

export default testingReactApplications;
