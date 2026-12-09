import type { Lesson } from "@/types/content";

const eventsAndPropagation: Lesson = {
  slug: "events-and-propagation",
  title: "Events: Listeners, Capturing, Bubbling and Delegation",
  level: "intermediate",
  minutes: 40,
  summary: "Learn how events travel through the DOM in three phases and use that path for efficient, robust event delegation.",
  objectives: [
    "Register and remove listeners with addEventListener and its options (once, passive, signal, capture)",
    "Explain the capture, target and bubble phases of event propagation",
    "Use stopPropagation and preventDefault correctly and know how they differ",
    "Implement event delegation with event.target and closest()",
  ],
  keyConcepts: ["addEventListener", "Event object", "Capturing phase", "Target phase", "Bubbling phase", "stopPropagation", "preventDefault", "Event delegation", "AbortSignal for listeners"],

  what: `An **event** is a notification that something happened: a click, a key press, a form submission, a network response, a resize. In the browser, events are dispatched **to a target node** and then **travel through the DOM tree**.

An **event listener** is a function registered with \`target.addEventListener(type, listener, options)\`. When the event reaches that node during its journey, the browser calls the listener with an **\`Event\` object** describing what happened (\`type\`, \`target\`, \`currentTarget\`, coordinates, key…).

**Event propagation** is that journey: from \`window\` down to the target (**capturing**), at the target, and back up to \`window\` (**bubbling**). **Event delegation** uses bubbling to handle events for many children with a single listener on an ancestor.`,

  why: `Events are how a page becomes interactive, and the propagation model has direct production consequences:

- A list of 1,000 rows with a listener per row costs memory and setup time; **one delegated listener** on the list costs almost nothing and automatically works for rows added later.
- Modals, dropdowns and "click outside to close" all depend on understanding which listener runs first and what \`stopPropagation\` breaks.
- Scroll and touch performance depends on **passive** listeners: a non-passive \`touchstart\` listener can delay scrolling because the browser must wait to see whether you call \`preventDefault\`.
- Forgetting to remove listeners from long-lived objects (window, document) is one of the most common memory leaks in single-page apps.`,

  how: `When the browser dispatches an event, it first computes the **propagation path**: the target and all its ancestors up to \`document\` and \`window\`. The path is fixed at dispatch time, so moving nodes during the event does not change it.

1. **Capture phase** (\`eventPhase === 1\`): the event visits each ancestor from \`window\` down to the target's parent, running listeners registered with \`{ capture: true }\`.
2. **Target phase** (\`eventPhase === 2\`): listeners on the target itself run (both capture and non-capture listeners, capture ones first in modern browsers).
3. **Bubble phase** (\`eventPhase === 3\`): the event walks back up from the parent to \`window\`, running non-capture listeners. Only events with \`bubbles: true\` do this; \`focus\`, \`blur\`, \`mouseenter\` and \`load\` do not bubble.

At every step \`event.currentTarget\` is the node whose listener is running and \`event.target\` stays the original target. \`stopPropagation()\` stops the journey after the current node; \`stopImmediatePropagation()\` also skips remaining listeners on the current node. \`preventDefault()\` is unrelated to propagation: it cancels the browser's **default action** (following a link, submitting a form, checking a checkbox).`,

  subtopics: [
    {
      title: "Event listeners and their options",
      body: `\`addEventListener(type, listener, options)\` supports several listeners per event type and per node, unlike \`onclick = fn\` (one handler, overwritten by the next assignment). The options object:

- \`capture: true\`: run during the capture phase.
- \`once: true\`: remove the listener automatically after its first call.
- \`passive: true\`: promise not to call \`preventDefault()\`, so scrolling can start immediately. Browsers default \`touchstart\`/\`touchmove\`/\`wheel\` on window/document/body to passive.
- \`signal\`: an \`AbortSignal\`; aborting its controller removes the listener. One controller can remove many listeners at once.

\`removeEventListener\` requires **the same function reference and the same \`capture\` value**, which is why inline arrow functions cannot be removed.`,
      code: {
        language: "javascript",
        code: `const controller = new AbortController();
window.addEventListener("resize", onResize, { signal: controller.signal });
window.addEventListener("keydown", onKey, { signal: controller.signal });
document.addEventListener("touchmove", onTouch, { passive: true, signal: controller.signal });

// Later, e.g. when a widget is destroyed: removes all three listeners.
controller.abort();`,
      },
    },
    {
      title: "Event bubbling",
      body: `After the target phase, most UI events (\`click\`, \`input\`, \`keydown\`, \`submit\`) **bubble**: every ancestor's non-capture listeners run, innermost first. This is why clicking a \`<span>\` inside a \`<button>\` inside a \`<form>\` runs click listeners on the span, then the button, then the form, then \`body\`, \`html\`, \`document\` and \`window\`.

For events that don't bubble, use the bubbling counterpart where one exists: \`focusin\`/\`focusout\` instead of \`focus\`/\`blur\`, \`mouseover\`/\`mouseout\` instead of \`mouseenter\`/\`mouseleave\`.`,
    },
    {
      title: "Event capturing",
      body: `Capture listeners run **before** bubble listeners, from the outermost ancestor inward. They are useful when an ancestor must see the event first, regardless of what descendants do: analytics that must record every click even if a child calls \`stopPropagation\`, or a focus trap in a modal. A capture listener on \`document\` can also intercept events before any component handles them.`,
      code: {
        language: "javascript",
        code: `document.addEventListener("click", (e) => {
  logClick(e.target); // runs first, even if a child stops bubbling
}, { capture: true });`,
      },
    },
    {
      title: "Event propagation control: stopPropagation vs preventDefault",
      body: `- \`event.stopPropagation()\`: listeners on further nodes in the path do not run. Listeners on the current node still do.
- \`event.stopImmediatePropagation()\`: also skips remaining listeners on the current node.
- \`event.preventDefault()\`: cancels the default action; propagation continues. Check \`event.defaultPrevented\` to see if someone already cancelled it. It has no effect in a passive listener (the browser logs a warning) or on non-cancelable events (\`event.cancelable === false\`).

Prefer \`preventDefault\` and checks of \`event.target\` over \`stopPropagation\`. Stopping propagation silently breaks unrelated code higher up (analytics, "click outside" handlers, delegated listeners).`,
    },
    {
      title: "Event delegation",
      body: `Instead of attaching a listener to every item, attach one listener to a stable ancestor and inspect \`event.target\`. Because the click on a child element bubbles to the container, the container can find the relevant item with \`event.target.closest(selector)\`, then confirm the item is inside the container with \`container.contains(item)\`.

Benefits: constant memory regardless of item count, no re-binding when items are re-rendered, and listeners that work for elements added later. Trade-offs: only works for bubbling events, and the handler must filter carefully (the target may be an icon inside the button).`,
      code: {
        language: "javascript",
        code: `list.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button || !list.contains(button)) return;
  const id = button.closest("li").dataset.id;
  if (button.dataset.action === "delete") removeTodo(id);
  if (button.dataset.action === "toggle") toggleTodo(id);
});`,
      },
    },
  ],

  syntax: {
    body: "Registering, inspecting and removing listeners:",
    code: {
      language: "javascript",
      code: `function handleClick(event) {
  event.type;           // "click"
  event.target;         // innermost element that was clicked
  event.currentTarget;  // element this listener is attached to
  event.eventPhase;     // 1 capture, 2 target, 3 bubble
  event.preventDefault();
  event.stopPropagation();
}

button.addEventListener("click", handleClick);
button.addEventListener("click", handleClick, { capture: true, once: true, passive: false });
button.removeEventListener("click", handleClick); // same function + same capture flag

// Dispatch a custom event that bubbles
button.dispatchEvent(new CustomEvent("cart:add", { bubbles: true, detail: { id: 7 } }));`,
    },
  },

  examples: [
    {
      id: "event-target-phases",
      title: "Capture, target and bubble with real EventTargets",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// EventTarget exists outside the DOM too. Without a tree, there is only the
// target phase, but listener order and options behave exactly as in the DOM.
const target = new EventTarget();

target.addEventListener("ping", () => console.log("listener A"));
target.addEventListener("ping", () => console.log("listener B (once)"), { once: true });
target.addEventListener("ping", (e) => {
  console.log("listener C, type:", e.type, "| e.target is our target:", e.target === target);
});

target.dispatchEvent(new Event("ping"));
console.log("--- second dispatch ---");
target.dispatchEvent(new Event("ping"));
console.log("dispatchEvent has returned");`,
      expectedOutput: `listener A
listener B (once)
listener C, type: ping | e.target is our target: true
--- second dispatch ---
listener A
listener C, type: ping | e.target is our target: true
dispatchEvent has returned`,
      explanation: "Listeners run in registration order. `once: true` removes listener B after its first call. Because a standalone `EventTarget` has no ancestors, there is nothing to capture through or bubble to: the event only has a target phase, and `e.target` is the object we dispatched on. `dispatchEvent` is **synchronous**: all listeners finish before it returns.",
    },
    {
      id: "simulated-propagation",
      title: "Simulating the full propagation path on a plain tree",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Nodes with parent links, like the DOM. Listeners: { capture: bool, fn }.
const make = (name, parent = null) => ({ name, parent, listeners: [] });
const windowNode = make("window");
const body = make("body", windowNode);
const form = make("form", body);
const button = make("button", form);

function dispatch(target, event) {
  const path = [];
  for (let n = target; n; n = n.parent) path.push(n); // target → window
  event.target = target;
  event.stopped = false;
  const run = (node, phase, wantCapture) => {
    event.currentTarget = node;
    event.eventPhase = phase;
    for (const l of node.listeners) {
      if (phase === 2 || l.capture === wantCapture) l.fn(event);
    }
  };
  for (let i = path.length - 1; i > 0 && !event.stopped; i--) run(path[i], 1, true);
  if (!event.stopped) run(target, 2);
  if (event.bubbles) {
    for (let i = 1; i < path.length && !event.stopped; i++) run(path[i], 3, false);
  }
}

const log = (label) => (e) => console.log(label, "| phase", e.eventPhase, "| current", e.currentTarget.name);
windowNode.listeners.push({ capture: true, fn: log("window capture") });
form.listeners.push({ capture: true, fn: log("form capture") });
form.listeners.push({ capture: false, fn: log("form bubble") });
button.listeners.push({ capture: false, fn: log("button") });
body.listeners.push({ capture: false, fn: log("body bubble") });

dispatch(button, { type: "click", bubbles: true });`,
      expectedOutput: `window capture | phase 1 | current window
form capture | phase 1 | current form
button | phase 2 | current button
form bubble | phase 3 | current form
body bubble | phase 3 | current body`,
      explanation: "This is a faithful (simplified) model of the DOM dispatch algorithm. The path is computed once from the target upward. Capture listeners run top-down, target listeners run, then bubble listeners run bottom-up. `e.currentTarget` changes at every step while `e.target` stays the button. Try setting `event.stopped = true` inside the form capture listener: nothing after it runs.",
    },
    {
      id: "delegation-dom",
      title: "Delegation in the DOM, including elements added later",
      level: "advanced",
      language: "html",
      code: `<ul id="todos">
  <li data-id="1">Buy milk <button data-action="delete"><svg>…</svg></button></li>
</ul>
<script>
  const todos = document.getElementById("todos");

  todos.addEventListener("click", (event) => {
    // event.target may be the <svg> or <path> inside the button
    const button = event.target.closest("[data-action]");
    if (!button || !todos.contains(button)) return;
    const li = button.closest("li");
    console.log("delete", li.dataset.id);
    li.remove();
  });

  // Added later: no new listener needed
  const li = document.createElement("li");
  li.dataset.id = "2";
  li.append("Walk dog ", Object.assign(document.createElement("button"), {
    textContent: "x",
  }));
  li.querySelector("button").dataset.action = "delete";
  todos.append(li);
</script>`,
      explanation: "Clicking either delete button (or the icon inside it) logs `delete 1` or `delete 2` and removes the row. The single listener on the `<ul>` handles items that did not exist when it was registered. `closest` handles clicks on nested children, and `contains` guards against matching an element outside the list.",
    },
    {
      id: "click-outside",
      title: "Real-world: closing a dropdown on outside click and Escape",
      level: "real-world",
      language: "javascript",
      code: `function openDropdown(menu, trigger) {
  menu.hidden = false;
  const controller = new AbortController();
  const { signal } = controller;

  const close = () => {
    menu.hidden = true;
    controller.abort();                 // removes every listener below
    trigger.focus();
  };

  // Capture phase: runs even if inner components stop propagation.
  document.addEventListener("pointerdown", (event) => {
    if (!menu.contains(event.target) && !trigger.contains(event.target)) close();
  }, { capture: true, signal });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") close();
  }, { signal });
}`,
      explanation: "Document-level listeners are only active while the menu is open, and a single `AbortController` removes them all, so nothing leaks after closing. Using the capture phase makes the outside-click detection immune to `stopPropagation` calls in other widgets. `contains` checks against both the menu and the trigger, so clicking the trigger does not close and immediately reopen it.",
    },
  ],

  visualization: {
    id: "js-event-propagation",
    caption: "Click a nested element and watch the event travel down through the capture phase, hit the target, then bubble back up. Toggle `stopPropagation` on a node to see which listeners no longer run.",
  },

  internals: `### The dispatch algorithm
The DOM standard's *dispatch* algorithm builds the **event path** before invoking any listener, then iterates it twice (capture, then bubble). Each node's listener list is **cloned** before iteration, so listeners added during dispatch to the current node do not run for the current event, and removed ones are skipped via a *removed* flag.

### Synchronous dispatch, asynchronous origin
User-generated events (clicks, keys) are queued as **tasks** by the browser's event loop. Once a task starts, the entire dispatch (every listener on the path) runs synchronously, and microtasks queued by a listener run **between listeners** when the stack empties after each callback for user-initiated events. \`element.dispatchEvent()\` from script, by contrast, runs all listeners synchronously inside your call, so microtasks run only after \`dispatchEvent\` returns.

### Trusted events and default actions
Browser-generated events have \`isTrusted === true\`. Synthetic events from \`dispatchEvent\` are untrusted: \`dispatchEvent(new MouseEvent("click"))\` on a link runs listeners but most default actions (like opening a file picker) only happen for trusted events. \`element.click()\` is the special case that does trigger activation behaviour.

### Passive listeners
Scrolling runs on the compositor thread. If a \`touchmove\`/\`wheel\` listener might call \`preventDefault\`, the compositor must wait for the main thread before scrolling. Passive listeners remove that dependency, which is why browsers made them the default for document-level touch and wheel listeners.`,

  mistakes: [
    {
      title: "Trying to remove an anonymous listener",
      explanation: "`removeEventListener` needs the exact same function reference (and capture flag). A new arrow function is a different object, so nothing is removed and the listener leaks.",
      wrong: { language: "javascript", code: `window.addEventListener("resize", () => layout());\n// later\nwindow.removeEventListener("resize", () => layout()); // no effect` },
      right: { language: "javascript", code: `const controller = new AbortController();\nwindow.addEventListener("resize", () => layout(), { signal: controller.signal });\n// later\ncontroller.abort();` },
    },
    {
      title: "Using event.target where currentTarget was meant",
      explanation: "In a listener on a `<button>` that contains an icon, `event.target` is the icon when the icon is clicked. Use `event.currentTarget` for the element the listener is attached to, or `event.target.closest(...)` in delegation.",
      wrong: { language: "javascript", code: `button.addEventListener("click", (e) => {\n  console.log(e.target.dataset.id); // undefined when the <svg> was clicked\n});` },
      right: { language: "javascript", code: `button.addEventListener("click", (e) => {\n  console.log(e.currentTarget.dataset.id);\n});` },
    },
    {
      title: "Using stopPropagation to fix ordering problems",
      explanation: "Stopping propagation hides the event from every ancestor, including analytics, delegated handlers and click-outside logic. Prefer checking `event.target` or `event.defaultPrevented` in the ancestor handler.",
    },
    {
      title: "Delegating non-bubbling events",
      explanation: "`focus`, `blur`, `mouseenter` and `mouseleave` do not bubble, so a delegated listener never sees them. Use `focusin`/`focusout` and `mouseover`/`mouseout`, or a capture listener.",
    },
  ],

  bestPractices: [
    "Use `addEventListener`, not `on*` properties, so multiple modules can listen without overwriting each other.",
    "Delegate events for lists, tables and dynamic content; filter with `closest()` and `contains()`.",
    "Tie listener lifetime to component lifetime with an `AbortController` signal.",
    "Mark scroll, wheel and touch listeners `{ passive: true }` unless you genuinely need `preventDefault`.",
    "Use `CustomEvent` with `bubbles: true` and a namespaced type (`cart:add`) for component-to-ancestor communication.",
    "Avoid `stopPropagation` except at clear architectural boundaries.",
  ],

  interview: [
    {
      question: "Explain the three phases of event propagation.",
      answer: "When an event is dispatched, the browser computes the path from window to the target. In the capture phase it walks from window down to the target's parent running capture listeners; in the target phase it runs listeners on the target; in the bubble phase (only for bubbling events) it walks back up running non-capture listeners. `stopPropagation` halts the walk after the current node.",
      level: "intermediate",
    },
    {
      question: "What is event delegation and when would you not use it?",
      answer: "Delegation registers one listener on an ancestor and uses `event.target` (usually with `closest`) to determine which descendant was interacted with. It saves memory and handles dynamic content. It does not work for non-bubbling events without capture, can be harder to reason about with deeply nested interactive widgets, and adds a selector match per event, which is rarely a problem except for very high-frequency events like `mousemove`.",
      level: "intermediate",
    },
    {
      question: "What is the difference between `preventDefault` and `stopPropagation`?",
      answer: "`preventDefault` cancels the browser's default action for the event (navigation, form submission, checkbox toggle) but the event keeps propagating. `stopPropagation` stops the event from reaching further nodes on its path but does not cancel the default action.",
      level: "beginner",
    },
    {
      question: "Why do passive event listeners improve scrolling performance?",
      answer: "Scrolling is handled on the compositor thread. A non-passive touch/wheel listener might call preventDefault, so the compositor must wait for the main thread to run JavaScript before scrolling. A passive listener promises not to cancel, so scrolling proceeds immediately even if the main thread is busy.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "propagation-path",
      title: "Compute the propagation order",
      difficulty: "easy",
      language: "javascript",
      prompt: "Nodes are `{ name, parent }` objects (`parent` is `null` at the root). Write `propagationOrder(target)` returning an array of strings describing the order nodes are visited for a **bubbling** event: `\"capture:<name>\"` for each ancestor from root down, then `\"target:<name>\"`, then `\"bubble:<name>\"` for each ancestor from parent up.",
      requirements: ["Build the ancestor path by following parent links", "Capture goes root → parent", "Bubble goes parent → root"],
      input: "propagationOrder(button) where button → form → body",
      expectedOutput: "[ 'capture:body', 'capture:form', 'target:button', 'bubble:form', 'bubble:body' ]",
      starter: `function propagationOrder(target) {
  const order = [];
  return order;
}
`,
      hints: ["Collect ancestors with `for (let n = target.parent; n; n = n.parent) ancestors.push(n)`; that list is parent → root.", "Capture uses a reversed copy; bubble uses the list as is."],
      tests: [
        {
          description: "three levels",
          call: `(() => { const body = { name: "body", parent: null }; const form = { name: "form", parent: body }; const button = { name: "button", parent: form }; return propagationOrder(button); })()`,
          expected: ["capture:body", "capture:form", "target:button", "bubble:form", "bubble:body"],
        },
        { description: "root target has only the target phase", call: `propagationOrder({ name: "window", parent: null })`, expected: ["target:window"] },
        {
          description: "deep chain",
          call: `(() => { let n = null; for (const name of ["w", "d", "h", "b", "s"]) n = { name, parent: n }; return propagationOrder(n); })()`,
          expected: ["capture:w", "capture:d", "capture:h", "capture:b", "target:s", "bubble:b", "bubble:h", "bubble:d", "bubble:w"],
          hidden: true,
        },
      ],
      solution: `function propagationOrder(target) {
  const ancestors = [];
  for (let n = target.parent; n; n = n.parent) ancestors.push(n); // parent → root
  return [
    ...[...ancestors].reverse().map((n) => "capture:" + n.name),
    "target:" + target.name,
    ...ancestors.map((n) => "bubble:" + n.name),
  ];
}`,
      explanation: "This mirrors the DOM algorithm: the path is computed once from parent links, the capture phase iterates it from the root, and the bubble phase iterates it from the parent. Copying before `reverse()` avoids mutating the list used for bubbling.",
    },
    {
      kind: "code",
      id: "delegate-matcher",
      title: "Write a delegation matcher (closest + contains)",
      difficulty: "medium",
      language: "javascript",
      prompt: "Nodes are `{ tag, dataset, parent }`. Write `findDelegate(target, container, attr)` that walks from `target` up to (but **not beyond**) `container` and returns the first node (including `target`, excluding `container`) whose `dataset` has the key `attr`. Return `null` if none is found before reaching the container, or if `target` is not inside `container` at all.",
      requirements: ["Include the target itself", "Stop at the container (do not return it or its ancestors)", "Return null for targets outside the container"],
      input: "findDelegate(svgIcon, list, 'action')",
      expectedOutput: "the <button data-action> node",
      starter: `function findDelegate(target, container, attr) {
  return null;
}
`,
      hints: ["Loop `for (let n = target; n; n = n.parent)`.", "If `n === container` return null; if `attr in n.dataset` return n. If the loop finishes without reaching the container, the target was outside it: return null."],
      tests: [
        {
          description: "click on icon finds the button",
          call: `(() => { const ul = { tag: "ul", dataset: {}, parent: null }; const li = { tag: "li", dataset: { id: "1" }, parent: ul }; const btn = { tag: "button", dataset: { action: "delete" }, parent: li }; const svg = { tag: "svg", dataset: {}, parent: btn }; return findDelegate(svg, ul, "action").tag; })()`,
          expected: "button",
        },
        {
          description: "no match below container returns null",
          call: `(() => { const ul = { tag: "ul", dataset: { action: "x" }, parent: null }; const li = { tag: "li", dataset: {}, parent: ul }; return findDelegate(li, ul, "action"); })()`,
          expected: null,
        },
        {
          description: "target itself can match",
          call: `(() => { const ul = { tag: "ul", dataset: {}, parent: null }; const btn = { tag: "button", dataset: { action: "a" }, parent: ul }; return findDelegate(btn, ul, "action") === btn; })()`,
          expected: true,
        },
        {
          description: "target outside the container returns null",
          call: `(() => { const root = { tag: "body", dataset: {}, parent: null }; const ul = { tag: "ul", dataset: {}, parent: root }; const other = { tag: "button", dataset: { action: "a" }, parent: root }; return findDelegate(other, ul, "action"); })()`,
          expected: null,
          hidden: true,
        },
      ],
      solution: `function findDelegate(target, container, attr) {
  for (let n = target; n; n = n.parent) {
    if (n === container) return null;
    if (attr in n.dataset) {
      // Make sure the match is actually inside the container.
      for (let p = n.parent; p; p = p.parent) if (p === container) return n;
      return null;
    }
  }
  return null;
}`,
      explanation: "This is `event.target.closest('[data-action]')` combined with `container.contains(match)`. Checking for the container before the attribute ensures the container itself never matches, and the containment check rejects matches in unrelated parts of the tree.",
    },
    {
      kind: "code",
      id: "event-emitter",
      title: "Build a tiny event emitter with once and unsubscribe",
      difficulty: "hard",
      language: "javascript",
      prompt: "Implement `createEmitter()` returning `{ on(type, fn), once(type, fn), emit(type, payload) }`. `on` and `once` return an **unsubscribe function**. `emit` calls listeners in registration order and returns how many were called. Listeners added during an `emit` must not run in that same emit, and a `once` listener must run at most once even if it emits the same event recursively.",
      requirements: ["Listeners run in registration order", "`on`/`once` return unsubscribe functions", "Snapshot the listener list at emit time", "`once` listeners are removed before being called"],
      input: "const e = createEmitter(); e.once('x', fn); e.emit('x'); e.emit('x');",
      expectedOutput: "fn called once; emits return 1 then 0",
      starter: `function createEmitter() {
  const listeners = new Map(); // type -> array of fns
  return {
    on(type, fn) {},
    once(type, fn) {},
    emit(type, payload) { return 0; },
  };
}
`,
      hints: [
        "In `emit`, copy the array first: `const snapshot = [...(listeners.get(type) ?? [])]`.",
        "`once` can wrap the function: `const wrapper = (p) => { off(); fn(p); }` and register the wrapper with `on`.",
        "When iterating the snapshot, skip functions that were unsubscribed during this emit (check they are still in the live array).",
      ],
      tests: [
        {
          description: "on + emit in order, returns count",
          call: `(() => { const e = createEmitter(); const seen = []; e.on("a", (p) => seen.push("1:" + p)); e.on("a", (p) => seen.push("2:" + p)); const n = e.emit("a", "x"); return [n, seen]; })()`,
          expected: [2, ["1:x", "2:x"]],
        },
        {
          description: "unsubscribe works",
          call: `(() => { const e = createEmitter(); let c = 0; const off = e.on("a", () => c++); e.emit("a"); off(); e.emit("a"); return c; })()`,
          expected: 1,
        },
        {
          description: "once runs once",
          call: `(() => { const e = createEmitter(); let c = 0; e.once("a", () => c++); return [e.emit("a"), e.emit("a"), c]; })()`,
          expected: [1, 0, 1],
        },
        {
          description: "listeners added during emit wait for the next emit",
          call: `(() => { const e = createEmitter(); const seen = []; e.on("a", () => { seen.push("first"); e.on("a", () => seen.push("late")); }); e.emit("a"); return seen; })()`,
          expected: ["first"],
          hidden: true,
        },
        {
          description: "recursive emit does not re-run once listener",
          call: `(() => { const e = createEmitter(); let c = 0; e.once("a", () => { c++; e.emit("a"); }); e.emit("a"); return c; })()`,
          expected: 1,
          hidden: true,
        },
      ],
      solution: `function createEmitter() {
  const listeners = new Map(); // type -> array of fns

  function on(type, fn) {
    if (!listeners.has(type)) listeners.set(type, []);
    listeners.get(type).push(fn);
    return () => {
      const list = listeners.get(type);
      const i = list ? list.indexOf(fn) : -1;
      if (i !== -1) list.splice(i, 1);
    };
  }

  function once(type, fn) {
    const off = on(type, (payload) => {
      off();          // remove first, so re-entrant emits can't call it again
      fn(payload);
    });
    return off;
  }

  function emit(type, payload) {
    const live = listeners.get(type) ?? [];
    const snapshot = [...live];
    let called = 0;
    for (const fn of snapshot) {
      if (!live.includes(fn)) continue; // removed during this emit
      fn(payload);
      called++;
    }
    return called;
  }

  return { on, once, emit };
}`,
      explanation: "The DOM's dispatch algorithm also clones the listener list before iterating and honours removals during dispatch. Removing a `once` listener *before* calling it is what prevents double calls on re-entrant emits; `addEventListener` with `{ once: true }` works the same way.",
    },
  ],

  quiz: [
    {
      id: "q-order",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A click on `#btn` (inside `#outer`). In which order do the logs appear?",
      code: {
        language: "javascript",
        code: `outer.addEventListener("click", () => console.log("outer bubble"));
outer.addEventListener("click", () => console.log("outer capture"), true);
btn.addEventListener("click", () => console.log("btn"));`,
      },
      options: ["btn, outer bubble, outer capture", "outer capture, btn, outer bubble", "outer bubble, outer capture, btn", "outer capture, outer bubble, btn"],
      answer: 1,
      explanation: "Capture listeners on ancestors run first (top-down), then the target's listeners, then bubble listeners on ancestors (bottom-up). Registration order does not override phases.",
    },
    {
      id: "q-prevent",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Calling `event.preventDefault()` stops the event from bubbling to parent elements.",
      answer: false,
      explanation: "`preventDefault` only cancels the default action. Use `stopPropagation` to stop propagation; they are independent.",
    },
    {
      id: "q-remove",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Why is the listener never removed?",
      code: { language: "javascript", code: `el.addEventListener("scroll", onScroll, { capture: true });\nel.removeEventListener("scroll", onScroll);` },
      options: ["Scroll listeners cannot be removed", "The capture flag must match: pass `{ capture: true }` (or `true`) to removeEventListener", "`onScroll` must be an arrow function", "removeEventListener only works inside the listener"],
      answer: 1,
      explanation: "A listener is identified by type, callback and capture flag. Removing with a different capture value targets a different (non-existent) registration.",
    },
    {
      id: "q-nonbubbling",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which events do **not** bubble? (Select all that apply)",
      options: ["focus", "click", "mouseenter", "focusin", "input"],
      answers: [0, 2],
      explanation: "`focus` and `mouseenter` do not bubble. Their bubbling equivalents are `focusin` and `mouseover`. `click` and `input` bubble.",
    },
    {
      id: "q-currenttarget",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Inside a listener, which property of the event refers to the element the listener is attached to (as opposed to the element that was actually clicked)?",
      accepted: ["currentTarget", "event.currentTarget", "e.currentTarget"],
      explanation: "`event.currentTarget` is the node whose listener is running; `event.target` is the original target.",
    },
  ],

  recap: [
    "Events travel window → target (capture), at the target, then target → window (bubble, for bubbling events).",
    "`addEventListener` options: `capture`, `once`, `passive`, and `signal` for AbortController-based removal.",
    "`stopPropagation` stops the journey; `preventDefault` cancels the browser's default action. They are independent.",
    "Delegation: one listener on an ancestor plus `event.target.closest(selector)` handles many and future children.",
    "`target` is where the event originated; `currentTarget` is where the running listener is attached.",
  ],

  flashcards: [
    { id: "fc-phases", kind: "concept", front: "What are the three event phases?", back: "Capture (1), target (2), bubble (3)." },
    { id: "fc-deleg", kind: "definition", front: "What is event delegation?", back: "Handling events for many descendants with one listener on an ancestor, using bubbling and `event.target.closest()`." },
    { id: "fc-signal", kind: "syntax", front: "How do you remove several listeners at once?", back: "Register them with `{ signal: controller.signal }` and call `controller.abort()`." },
    { id: "fc-passive", kind: "interview", front: "What does `{ passive: true }` promise?", back: "That the listener will not call `preventDefault()`, letting the browser scroll without waiting for JavaScript." },
    { id: "fc-anon", kind: "mistake", front: "Why does `removeEventListener('x', () => f())` do nothing?", back: "It passes a new function object; removal requires the same reference and capture flag." },
  ],

  references: [
    { label: "MDN: EventTarget.addEventListener()", url: "https://developer.mozilla.org/en-US/docs/Web/API/EventTarget/addEventListener" },
    { label: "MDN: Event bubbling", url: "https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting/Event_bubbling" },
    { label: "MDN: Event.eventPhase", url: "https://developer.mozilla.org/en-US/docs/Web/API/Event/eventPhase" },
    { label: "DOM Standard: Dispatching events", url: "https://dom.spec.whatwg.org/#dispatching-events" },
  ],
};

export default eventsAndPropagation;
