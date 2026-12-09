import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson: Strict Mode                                                         */
/* -------------------------------------------------------------------------- */

const strictMode: Lesson = {
  slug: "strict-mode",
  title: "Strict Mode: Development Checks That Expose Impure Code",
  level: "intermediate",
  minutes: 30,
  summary: "Learn what <StrictMode> does in development (double rendering, double effects, double ref callbacks), why it exists and how to fix the bugs it reveals.",
  objectives: [
    "Explain which functions Strict Mode calls twice in development and why",
    "Recognise impure rendering and missing effect cleanup from Strict Mode symptoms",
    "Describe the React 18 effect re-run and the React 19 ref-callback re-run",
    "Explain why Strict Mode has no effect on production builds",
  ],
  keyConcepts: ["<StrictMode>", "Pure rendering", "Double invocation", "Effect setup/cleanup symmetry", "Ref callback cleanup", "Deprecated API warnings", "Development-only checks"],

  what: `\`<StrictMode>\` is a built-in component that turns on **extra development-only checks** for everything rendered inside it. It renders no UI of its own.

Inside a Strict Mode tree, React deliberately does some work **twice** in development:

- it calls your **component functions** (and state initialisers, \`useMemo\`, reducers) twice per render,
- it runs every **effect** setup → cleanup → setup once more right after mount,
- since React 19, it runs every **ref callback** setup → cleanup → setup once more on mount,
- and it warns about **deprecated APIs** such as \`UNSAFE_componentWillMount\`.

If your code is correct, doing these things twice changes nothing visible. If it is not, the bug shows up immediately on your machine instead of weeks later in production.`,

  why: `React assumes two contracts that the compiler and runtime cannot enforce:

1. **Rendering is pure.** A component must return the same JSX for the same props, state and context, and must not mutate anything that existed before the render started.
2. **Effects are symmetric.** Whatever an effect sets up (a subscription, a connection, a timer), its cleanup must undo.

Breaking these contracts causes bugs that appear only under specific timing: when React renders a component a second time during a concurrent transition, when Fast Refresh re-runs effects after an edit, when an Activity/offscreen tree is hidden and shown again, or when a user navigates back to a page. Strict Mode **makes those situations happen on every mount in development**, so a duplicated chat connection or a doubled list item appears while you are writing the code, not in an incident report.`,

  how: `In development, when a component inside \`<StrictMode>\` renders, React:

1. **Calls the component function twice** and uses the result of one call. Because a pure function returns the same output for the same input, discarding a result is harmless. An impure function (one that mutates an outside array, increments a module variable, or mutates props) produces visibly different results.
2. **After the initial mount, simulates an unmount and remount**: it runs every effect's cleanup and then its setup again (React 18+). Your component's state is preserved; only effects re-run. A missing cleanup leaves two subscriptions behind.
3. **Re-runs ref callbacks** (React 19): the ref callback is called with the node, its cleanup (or a call with \`null\`) runs, and it is called with the node again.
4. **Checks for deprecated APIs** and logs warnings.

In a production build, \`<StrictMode>\` is a no-op: nothing is doubled, no warnings are emitted, and there is no performance cost.`,

  subtopics: [
    {
      title: "Enabling Strict Mode for the whole app or a subtree",
      body: `Wrap the root to check everything, or wrap only part of the tree while migrating a legacy codebase. Frameworks often enable it for you: Next.js App Router enables Strict Mode by default (\`reactStrictMode\` in \`next.config\`), and the Vite React template wraps the root in \`<StrictMode>\`.

There is no way to *opt out* for a subtree inside a Strict Mode tree; if a third-party component misbehaves, fix or replace it, or narrow where you apply Strict Mode.`,
      code: {
        language: "tsx",
        filename: "main.tsx",
        code: `import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);`,
      },
    },
    {
      title: "Double rendering: what is called twice",
      body: `In development, React double-invokes: function component bodies; initialiser functions passed to \`useState\`, \`useReducer\` and \`useMemo\`; reducer functions; state updater functions (\`setCount(c => c + 1)\`); and for class components the \`constructor\`, \`render\`, \`shouldComponentUpdate\` and \`static getDerivedStateFromProps\`.

Event handlers and effects are **not** double-invoked as part of rendering; they are not supposed to be pure.

> [!NOTE]
> React 17 silenced \`console.log\` during the second render, which confused people. Since React 18 both logs appear; React DevTools can dim or hide the second one. Since React 19, \`useMemo\` and \`useCallback\` reuse the memoised result from the first call during the second render.`,
    },
    {
      title: "Double effects: mount → unmount → mount (since React 18)",
      body: `After a component mounts in Strict Mode, React immediately runs every effect cleanup and then every effect setup again. This mirrors real situations where React unmounts and remounts a component while preserving its state (Fast Refresh, offscreen/Activity trees, future features). A correct effect leaves the system in the same state after *setup → cleanup → setup* as after a single *setup*.

The fix is almost never "prevent the second run" (for example with a \`useRef\` flag). The fix is to write the cleanup: disconnect, unsubscribe, clear the timer, abort the fetch.`,
      code: {
        language: "tsx",
        code: `useEffect(() => {
  const connection = createConnection(roomId);
  connection.connect();
  return () => connection.disconnect(); // makes setup → cleanup → setup safe
}, [roomId]);`,
      },
    },
    {
      title: "Double ref callbacks (React 19)",
      body: `React 19 lets a ref callback **return a cleanup function**, like an effect. In Strict Mode, React runs the ref callback, then its cleanup (or calls it with \`null\` if it returns nothing), then the callback again on initial mount. Code that registers a DOM node with an observer (\`IntersectionObserver\`, \`ResizeObserver\`) must therefore unregister it in the cleanup.`,
      code: {
        language: "tsx",
        code: `<div
  ref={(node) => {
    const observer = new ResizeObserver(() => measure(node));
    observer.observe(node);
    return () => observer.disconnect(); // React 19 ref cleanup
  }}
/>`,
      },
    },
    {
      title: "Deprecated API warnings and production behaviour",
      body: `Strict Mode warns when components in its tree use legacy APIs, chiefly the \`UNSAFE_componentWillMount\`, \`UNSAFE_componentWillReceiveProps\` and \`UNSAFE_componentWillUpdate\` lifecycles, which are unsafe with concurrent rendering because the render phase can run more than once before a commit.

Historically (React 16.3–18) it also warned about string refs, \`findDOMNode\` and the legacy context API. **React 19 removed those APIs entirely**, so they now fail rather than warn.

None of these checks run in production builds. Strict Mode never changes what your users see.`,
    },
  ],

  syntax: {
    body: "`StrictMode` takes no props. Wrap any subtree; everything below it is checked in development.",
    code: {
      language: "tsx",
      code: `import { StrictMode } from "react";

export function Root() {
  return (
    <>
      <LegacyWidget />        {/* not checked */}
      <StrictMode>
        <NewFeature />        {/* checked: double render, double effects, warnings */}
      </StrictMode>
    </>
  );
}`,
    },
  },

  examples: [
    {
      id: "impure-render-log",
      title: "Simulating a double render to expose a side effect",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A "component" is just a function from props to output.
const renderLog = [];

function ShoppingList(props) {
  renderLog.push(props.items.length); // side effect during render: impure!
  return "<ul>" + props.items.map((item) => "<li>" + item + "</li>").join("") + "</ul>";
}

// What Strict Mode does in development: call twice, keep one result.
function renderInStrictMode(component, props) {
  component(props); // first call, result discarded
  return component(props);
}

console.log(renderInStrictMode(ShoppingList, { items: ["milk", "eggs"] }));
console.log(renderLog);`,
      expectedOutput: `<ul><li>milk</li><li>eggs</li></ul>
[ 2, 2 ]`,
      explanation: "The returned markup is identical for both calls because the *output* only depends on props. The side effect (pushing to `renderLog`) ran twice. If `renderLog` were an analytics queue, Strict Mode would show duplicate events in development, telling you this work belongs in an effect or event handler, not in render.",
    },
    {
      id: "mutating-props",
      title: "Mutating props in render produces visibly wrong output",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function strictRender(component, props) {
  component(props);
  return component(props);
}

// Buggy: mutates the array it received
function MenuBuggy(props) {
  const links = props.links;
  links.push("Help");
  return links.join(", ");
}

// Fixed: builds a new array, leaves props untouched
function MenuFixed(props) {
  const links = [...props.links, "Help"];
  return links.join(", ");
}

console.log(strictRender(MenuBuggy, { links: ["Home", "About"] }));
console.log(strictRender(MenuFixed, { links: ["Home", "About"] }));`,
      expectedOutput: `Home, About, Help, Help
Home, About, Help`,
      explanation: "The buggy version mutates the parent's array, so each render appends another `Help`. Without Strict Mode you would only see the duplicate after some later re-render, which looks random. With Strict Mode the duplication appears on first mount. Copying instead of mutating makes the function pure and the double call harmless.",
    },
    {
      id: "effect-cleanup",
      title: "Effect setup → cleanup → setup reveals a missing cleanup",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function createChatServer() {
  const open = new Set();
  return {
    connect(id) { open.add(id); },
    disconnect(id) { open.delete(id); },
    openConnections() { return open.size; },
  };
}

// What Strict Mode does to each effect right after mount (React 18+)
function runEffectInStrictMode(effect) {
  const cleanup = effect();
  if (typeof cleanup === "function") cleanup();
  return effect();
}

let nextId = 1;

const serverA = createChatServer();
runEffectInStrictMode(() => {
  serverA.connect(nextId++); // no cleanup returned
});
console.log("without cleanup:", serverA.openConnections());

const serverB = createChatServer();
runEffectInStrictMode(() => {
  const id = nextId++;
  serverB.connect(id);
  return () => serverB.disconnect(id);
});
console.log("with cleanup:", serverB.openConnections());`,
      expectedOutput: `without cleanup: 2
with cleanup: 1`,
      explanation: "Without a cleanup, the simulated remount leaves two open connections, which in a real app means duplicate messages and a leak every time the user revisits the screen. With a symmetric cleanup the net result of setup → cleanup → setup equals a single setup, which is exactly the property Strict Mode tests for.",
    },
    {
      id: "ref-callback-cleanup",
      title: "React 19 ref callbacks with cleanup under Strict Mode",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const observed = new Set();

// Ref callback that registers a node with an "observer"
function observeRef(node) {
  observed.add(node);
  return () => observed.delete(node); // React 19: ref callbacks may return a cleanup
}

// Legacy style ref callback: no cleanup, relies on being called with null
function legacyRef(node) {
  if (node) observed.add(node);
}

// Strict Mode on mount (React 19): attach → detach → attach
function attachInStrictMode(refCallback, node) {
  const cleanup = refCallback(node);
  if (typeof cleanup === "function") cleanup();
  else refCallback(null);
  refCallback(node);
}

attachInStrictMode(observeRef, "div#chart");
console.log("with cleanup:", observed.size);

observed.clear();
attachInStrictMode(legacyRef, "div#chart");
attachInStrictMode(legacyRef, "div#table");
console.log("legacy, two nodes:", observed.size);
console.log("legacy never removes on null:", [...observed]);`,
      expectedOutput: `with cleanup: 1
legacy, two nodes: 2
legacy never removes on null: [ 'div#chart', 'div#table' ]`,
      explanation: "The ref with a cleanup ends with exactly one registration. The legacy ref ignores the `null` call, so it never unregisters anything: here a `Set` hides the duplicate, but an array or a real observer would hold detached nodes forever. Strict Mode's extra attach/detach cycle is designed to surface exactly this kind of leak.",
    },
    {
      id: "fixing-real-component",
      title: "Real-world: a component that breaks only in Strict Mode",
      level: "real-world",
      language: "tsx",
      code: `// BUG: in development the analytics event fires twice and the
// websocket opens twice. Developers often "fix" this by removing StrictMode.
function Dashboard({ userId }: { userId: string }) {
  analytics.track("dashboard_viewed"); // side effect in render

  useEffect(() => {
    const socket = new WebSocket(\`wss://api.example.com/live?user=\${userId}\`);
    socket.onmessage = (e) => console.log(e.data);
    // missing: return () => socket.close();
  }, [userId]);

  return <Widgets />;
}

// FIX: track in an effect keyed on the thing that should be tracked,
// and close what you open.
function DashboardFixed({ userId }: { userId: string }) {
  useEffect(() => {
    analytics.track("dashboard_viewed");
  }, []);

  useEffect(() => {
    const socket = new WebSocket(\`wss://api.example.com/live?user=\${userId}\`);
    socket.onmessage = (e) => console.log(e.data);
    return () => socket.close();
  }, [userId]);

  return <Widgets />;
}`,
      explanation: "The socket fix is real: without `close()` every change of `userId` in production leaks a connection. The analytics event will still fire twice in development (setup runs twice), which is acceptable: it is development-only, and the production build fires once. If double analytics in development is noisy, filter development traffic in the analytics client rather than disabling Strict Mode.",
    },
  ],

  visualization: {
    id: "react-render-tree",
    caption: "Trigger a re-render and watch which components render. Imagine every render box happening twice in development under Strict Mode: if a component's output or side effects would differ between the two passes, it is impure.",
  },

  internals: `### How React implements the double calls

- **Double render.** In development builds, React's \`renderWithHooks\` checks whether the fiber is in a Strict Mode subtree (a \`StrictLegacyMode\` bit in the fiber's \`mode\` field, inherited from the parent when the fiber is created). If so, it invokes the component a second time with the same props, reusing the hook state from the first pass. Since React 19, memoised values from the first call are reused in the second.
- **Double effects.** After committing a new Strict Mode tree, React walks it and calls the equivalent of \`disappearLayoutEffects\`/\`disconnectPassiveEffect\` and then the re-mount functions (the "strict effects mode" flag, \`StrictEffectsMode\`). This is the same code path used when an offscreen (\`<Activity>\`) subtree is hidden and shown, which is why the check is meaningful: it exercises real code React uses in production for hidden trees.
- **Ref callbacks.** In React 19 ref attachment is treated like a layout effect with an optional cleanup, so the same disconnect/reconnect pass covers refs.

### Why only in development

All of these branches are wrapped in \`__DEV__\` checks that bundlers replace with \`false\` in production builds; dead-code elimination removes them. A production bundle contains no Strict Mode logic at all.

> [!NOTE]
> Strict Mode does not make React "stricter" at runtime in the sense of throwing errors for impure code. It only makes impurity *observable*. You still have to read the symptom (a doubled item, two connections) and fix the cause.`,

  mistakes: [
    {
      title: "Removing <StrictMode> to make a bug go away",
      explanation: "If something breaks only in Strict Mode, the component is impure or its effect has no cleanup. Removing Strict Mode hides the symptom; the bug returns in production when React remounts the component (navigation, Fast Refresh, hidden/shown Activity, concurrent re-renders).",
      wrong: { language: "tsx", code: `// "Fixes" the duplicate connection by removing the check
createRoot(root).render(<App />);` },
      right: { language: "tsx", code: `useEffect(() => {
  const conn = connect(roomId);
  return () => conn.disconnect(); // the real fix
}, [roomId]);` },
    },
    {
      title: "Using a ref flag to skip the second effect run",
      explanation: "A `useRef(false)` guard makes the effect run once in development but leaves the real problem: the effect still has no cleanup, so when the component genuinely unmounts the subscription leaks, and when it remounts the guard is reset anyway.",
      wrong: { language: "tsx", code: `const didRun = useRef(false);
useEffect(() => {
  if (didRun.current) return;
  didRun.current = true;
  subscribe();
}, []);` },
      right: { language: "tsx", code: `useEffect(() => {
  const unsubscribe = subscribe();
  return unsubscribe;
}, []);` },
    },
    {
      title: "Mutating values that existed before render",
      explanation: "Pushing to props arrays, incrementing module-level counters or writing to `ref.current` during render all produce different results on the second call. Create new values locally, and move writes to event handlers or effects.",
      wrong: { language: "tsx", code: `let renderCount = 0;
function Badge() {
  renderCount++;            // module state mutated during render
  return <span>{renderCount}</span>;
}` },
      right: { language: "tsx", code: `function Badge({ count }: { count: number }) {
  return <span>{count}</span>; // output depends only on props
}` },
    },
    {
      title: "Expecting Strict Mode checks in production",
      explanation: "Strict Mode is development-only. It does not log warnings, double-render or protect anything in production builds, so it is not a runtime safety net, and its double effects will never appear in production metrics.",
    },
  ],

  bestPractices: [
    "Wrap the entire application root in `<StrictMode>` for new projects; for legacy code, enable it subtree by subtree.",
    "Treat a Strict Mode-only bug as a real bug: look for side effects in render and effects without cleanup.",
    "Write every effect so that setup → cleanup → setup is indistinguishable from a single setup.",
    "Return a cleanup from React 19 ref callbacks that register nodes with observers or third-party libraries.",
    "Fetch data with an `ignore`/AbortController cleanup (or a data library) so the doubled effect does not race.",
    "Replace `UNSAFE_` lifecycles when Strict Mode warns about them; they are incompatible with concurrent rendering.",
  ],

  interview: [
    {
      question: "Why does my component render twice / my effect run twice in development?",
      answer: "Because it is inside `<StrictMode>`. In development React calls component functions twice to detect impure rendering and, since React 18, runs each effect's setup → cleanup → setup after mount to detect missing cleanups. This does not happen in production. The correct response is to make render pure and give effects symmetric cleanups, not to disable Strict Mode.",
      level: "beginner",
    },
    {
      question: "What exactly does Strict Mode double-invoke?",
      answer: "Function component bodies, `useState`/`useReducer`/`useMemo` initialisers, reducers and updater functions, and class `constructor`, `render`, `shouldComponentUpdate` and `getDerivedStateFromProps`. Separately, after mount it re-runs effects (React 18+) and ref callbacks (React 19). Event handlers are never double-invoked.",
      level: "intermediate",
    },
    {
      question: "Why is the effect re-run check meaningful rather than artificial?",
      answer: "React really does unmount and remount effects while preserving state in several situations: Fast Refresh, hidden/visible `<Activity>` (offscreen) trees, and back/forward restoration patterns. The Strict Mode re-run uses the same internal path as hiding and showing an offscreen subtree, so an effect that survives it will survive those features.",
      level: "advanced",
    },
    {
      question: "Does Strict Mode have any cost in production?",
      answer: "No. All Strict Mode behaviour is guarded by development checks that are removed from production builds. `<StrictMode>` renders its children and nothing else.",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "detect-impure",
      title: "Detect impure components like Strict Mode does",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `isImpure(component, props)` that calls `component(props)` **twice** (as Strict Mode does) and returns `true` if the two results differ, otherwise `false`. Compare results with `JSON.stringify` so that arrays and objects with the same content count as equal.",
      requirements: ["Call the component exactly twice with the same props", "Compare the results structurally with JSON.stringify", "Return a boolean"],
      input: "isImpure((p) => p.name.toUpperCase(), { name: 'ada' })",
      expectedOutput: "false",
      starter: `function isImpure(component, props) {
  // Call the component twice and compare the outputs.
}
`,
      hints: [
        "Store the two results in `first` and `second`.",
        "`JSON.stringify(first) !== JSON.stringify(second)` tells you whether they differ.",
      ],
      tests: [
        { description: "a pure component is not impure", call: "isImpure((p) => p.name.toUpperCase(), { name: 'ada' })", expected: false },
        { description: "a component using a module counter is impure", call: "(() => { let n = 0; return isImpure(() => ++n, {}); })()", expected: true },
        { description: "a component that mutates props is impure", call: "isImpure((p) => { p.list.push('x'); return p.list.slice(); }, { list: [] })", expected: true },
        { description: "returning equal new arrays is still pure", call: "isImpure((p) => [p.a, p.b], { a: 1, b: 2 })", expected: false, hidden: true },
      ],
      solution: `function isImpure(component, props) {
  const first = component(props);
  const second = component(props);
  return JSON.stringify(first) !== JSON.stringify(second);
}`,
      explanation: "A pure function returns the same output for the same input, so two calls produce structurally equal results. Counters and mutations make the second call see a different world, so the outputs differ. React does not compare results this way (it simply uses one of them), but the visible effect for you is the same: impure components produce inconsistent UI.",
    },
    {
      kind: "code",
      id: "symmetric-effect",
      title: "Write an effect that survives the Strict Mode remount",
      difficulty: "medium",
      language: "javascript",
      prompt: `The starter contains a fake \`createServer()\` and a \`runStrict(effect)\` helper that does what Strict Mode does after mount: setup, cleanup, setup. Implement \`subscribeEffect(server, room)\` so that it **returns an effect function**. The effect must call \`server.join(room)\` (which returns a subscription id) and return a cleanup that calls \`server.leave(id)\`.

After \`runStrict(subscribeEffect(server, "general"))\`, the server must have exactly one member in \`general\`.`,
      requirements: ["Return a function (the effect)", "The effect joins the room and keeps the returned id", "The effect returns a cleanup that leaves with that id", "Do not change createServer or runStrict"],
      input: `const s = createServer(); runStrict(subscribeEffect(s, "general")); s.members("general")`,
      expectedOutput: "1",
      starter: `// --- provided helpers: do not change ---
function createServer() {
  let nextId = 1;
  const subs = new Map(); // id -> room
  return {
    join(room) { const id = nextId++; subs.set(id, room); return id; },
    leave(id) { subs.delete(id); },
    members(room) { return [...subs.values()].filter((r) => r === room).length; },
  };
}
function runStrict(effect) {
  const cleanup = effect();
  if (typeof cleanup === "function") cleanup();
  return effect();
}
// --- your code ---
function subscribeEffect(server, room) {
  return () => {
    server.join(room);
  };
}
`,
      hints: [
        "Keep the id returned by `server.join(room)` in a local variable inside the effect.",
        "Return `() => server.leave(id)` from the effect so each setup has a matching cleanup.",
      ],
      tests: [
        { description: "one member after the Strict Mode remount", call: `(() => { const s = createServer(); runStrict(subscribeEffect(s, "general")); return s.members("general"); })()`, expected: 1 },
        { description: "the final cleanup removes the member", call: `(() => { const s = createServer(); const cleanup = runStrict(subscribeEffect(s, "general")); cleanup(); return s.members("general"); })()`, expected: 0 },
        { description: "rooms are independent", call: `(() => { const s = createServer(); runStrict(subscribeEffect(s, "a")); runStrict(subscribeEffect(s, "b")); return [s.members("a"), s.members("b")]; })()`, expected: [1, 1], hidden: true },
      ],
      solution: `function createServer() {
  let nextId = 1;
  const subs = new Map();
  return {
    join(room) { const id = nextId++; subs.set(id, room); return id; },
    leave(id) { subs.delete(id); },
    members(room) { return [...subs.values()].filter((r) => r === room).length; },
  };
}
function runStrict(effect) {
  const cleanup = effect();
  if (typeof cleanup === "function") cleanup();
  return effect();
}
function subscribeEffect(server, room) {
  return () => {
    const id = server.join(room);
    return () => server.leave(id);
  };
}`,
      explanation: "Each setup captures its own `id` in a closure, and its cleanup removes exactly that subscription. setup → cleanup → setup therefore leaves one member, the same as a single setup. This is the shape of every correct `useEffect` that talks to an external system.",
    },
  ],

  quiz: [
    {
      id: "q-strict-prod",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "In a production build, components inside `<StrictMode>` are rendered twice.",
      answer: false,
      explanation: "All Strict Mode checks are development-only and are stripped from production builds.",
    },
    {
      id: "q-strict-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "This component is rendered once inside `<StrictMode>` in development. What does the list show after mount?",
      code: { language: "tsx", code: `const tags = ["react"];
function Tags() {
  tags.push("new");
  return <p>{tags.join(",")}</p>;
}` },
      options: ["react,new", "react,new,new", "react", "It throws an error"],
      answer: 1,
      optionNotes: ["That would be the result of a single render, which is what production does.", null, "The push runs before join.", "Strict Mode does not throw for impure code; it only makes it visible."],
      explanation: "Strict Mode calls `Tags` twice. Each call pushes to the module-level array, so the committed output reflects two pushes. The fix is to derive a new array locally instead of mutating shared state.",
    },
    {
      id: "q-strict-double",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these does Strict Mode call more than once in development? (Select all that apply)",
      options: ["Function component bodies", "`useState` initialiser functions", "onClick event handlers", "Effect setup functions (after mount)", "React 19 ref callbacks (on mount)"],
      answers: [0, 1, 3, 4],
      optionNotes: [null, null, "Event handlers are never double-invoked; they run once per event.", null, null],
      explanation: "Rendering-related functions are called twice to detect impurity; effects and (since React 19) ref callbacks get an extra cleanup + setup cycle after mount. Event handlers are not affected.",
    },
    {
      id: "q-strict-fix",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "In development a chat screen shows every incoming message twice. In production it looks fine. What is the best fix?",
      options: ["Remove `<StrictMode>`", "Guard the effect with a `useRef` flag so it runs once", "Return a cleanup from the effect that disconnects the subscription", "Move the subscription into the render body"],
      answer: 2,
      optionNotes: ["Hides the symptom; the leak still happens on real remounts.", "Suppresses the check but leaves no cleanup, so real unmounts still leak.", null, "Render must be pure; subscribing there is worse."],
      explanation: "Two listeners exist because the effect has no cleanup. A symmetric cleanup fixes both the Strict Mode symptom and the production leak on remounts.",
    },
    {
      id: "q-strict-version",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Since which React major version does Strict Mode re-run effects (setup → cleanup → setup) after mount? (Number only.)",
      accepted: ["18", "react 18"],
      explanation: "React 18 introduced the effect double-invocation in Strict Mode to prepare components for reusable state (offscreen/Activity). React 19 extended the same treatment to ref callbacks.",
    },
  ],

  recap: [
    "`<StrictMode>` enables development-only checks for its subtree and renders nothing itself.",
    "It double-calls render functions, initialisers, reducers and updaters to expose impure rendering.",
    "Since React 18 it runs effect setup → cleanup → setup after mount; since React 19 it does the same for ref callbacks.",
    "Strict Mode-only bugs are real bugs: side effects in render or effects without cleanup.",
    "It warns about legacy APIs such as `UNSAFE_` lifecycles; React 19 removed string refs, `findDOMNode` and legacy context.",
    "Production builds contain no Strict Mode behaviour at all.",
  ],

  flashcards: [
    { id: "fc-strict-what", kind: "definition", front: "What is `<StrictMode>`?", back: "A component that enables extra development-only checks (double rendering, effect and ref re-runs, deprecation warnings) for its subtree." },
    { id: "fc-strict-effects", kind: "concept", front: "What does Strict Mode do to effects after mount?", back: "Runs every cleanup, then every setup again (React 18+), simulating an unmount/remount with preserved state." },
    { id: "fc-strict-fix", kind: "mistake", front: "Your effect runs twice in dev. Should you add a `useRef` guard?", back: "No. Add a cleanup that undoes the setup. The guard hides a real leak." },
    { id: "fc-strict-ref", kind: "syntax", front: "How do you clean up a ref callback in React 19?", back: "Return a function from it: `ref={(node) => { obs.observe(node); return () => obs.disconnect(); }}`." },
    { id: "fc-strict-prod", kind: "interview", front: "Does Strict Mode affect production?", back: "No. Its code is behind development checks and removed from production builds." },
  ],

  references: [
    { label: "react.dev: <StrictMode>", url: "https://react.dev/reference/react/StrictMode" },
    { label: "react.dev: Keeping components pure", url: "https://react.dev/learn/keeping-components-pure" },
    { label: "react.dev: React 19 upgrade guide", url: "https://react.dev/blog/2024/04/25/react-19-upgrade-guide" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson: Error boundaries                                                    */
/* -------------------------------------------------------------------------- */

const errorBoundaries: Lesson = {
  slug: "error-boundaries",
  title: "Error Boundaries: Containing Render Failures",
  level: "intermediate",
  minutes: 35,
  summary: "Catch rendering errors in part of the tree, show a fallback, report them and recover, and know exactly which errors boundaries cannot catch.",
  objectives: [
    "Implement an error boundary with getDerivedStateFromError and componentDidCatch",
    "List the error sources boundaries do not catch and handle them separately",
    "Reset a boundary with reset keys or a retry action",
    "Configure React 19 root error callbacks for reporting",
  ],
  keyConcepts: ["Error boundary", "getDerivedStateFromError", "componentDidCatch", "componentStack", "Fallback UI", "Reset keys", "onCaughtError / onUncaughtError", "react-error-boundary"],

  what: `An **error boundary** is a component that catches JavaScript errors thrown **while rendering** its descendants (including in their lifecycle methods and effects), and renders a **fallback UI** instead of the crashed subtree.

Error boundaries are written as **class components** that implement \`static getDerivedStateFromError\` and/or \`componentDidCatch\`. As of React 19 there is still no hook equivalent, so most teams either write one small class once or use the \`react-error-boundary\` package, which wraps that class in a friendly API.

Think of a boundary as a \`try/catch\` for a region of the component tree.`,

  why: `Since React 16, an error that is not caught by any boundary **unmounts the entire root**: the user sees a blank page. That is intentional (React prefers no UI to corrupted UI), but it means one broken widget, one unexpected \`null\` from an API, can take down a whole dashboard.

Boundaries let you choose the blast radius:

- a crash in the comments panel shows "Couldn't load comments" while the article stays readable,
- a crash in one dashboard card leaves the other cards working,
- a top-level boundary shows a branded "Something went wrong, reload" page instead of a white screen,
- \`componentDidCatch\` (or React 19's root callbacks) sends the error and component stack to your monitoring service.`,

  how: `When a component throws during rendering, React unwinds the work-in-progress tree to find the **nearest ancestor boundary**:

1. **Render phase.** React calls the boundary's \`static getDerivedStateFromError(error)\`. It must be pure and return new state, usually \`{ error }\`. React then re-renders the boundary, whose \`render()\` now returns the fallback instead of \`children\`.
2. **Commit phase.** After the fallback is committed, React calls \`componentDidCatch(error, info)\`. \`info.componentStack\` describes which components were rendering. This is the place for side effects such as logging.
3. If no boundary exists, the error is **uncaught** and React unmounts the whole root.

Boundaries only catch errors that happen inside React's rendering work: render, lifecycle methods, effects and constructors of descendants. Errors thrown in **event handlers**, **asynchronous callbacks** (timers, promise callbacks), **server-side rendering**, or **inside the boundary itself** are not caught by it.`,

  subtopics: [
    {
      title: "getDerivedStateFromError vs componentDidCatch",
      body: `Both are optional, but a working boundary needs \`getDerivedStateFromError\` to switch to the fallback.

| Method | Phase | Purpose | Side effects allowed? |
|---|---|---|---|
| \`static getDerivedStateFromError(error)\` | render | return state that makes \`render\` show a fallback | No (must be pure) |
| \`componentDidCatch(error, info)\` | commit | log, report, read \`info.componentStack\` | Yes |

Historically (React 16.0) only \`componentDidCatch\` existed and it set state to show the fallback; \`getDerivedStateFromError\` was added in 16.6 so the fallback renders in the same pass.`,
    },
    {
      title: "What error boundaries do not catch",
      body: `- **Event handlers.** \`onClick\` runs outside rendering, so a throw there is a normal JavaScript error. Use \`try/catch\` and put the error into state if you want the boundary to show it.
- **Asynchronous code.** \`setTimeout\`, \`fetch(...).then\`, \`await\` in an effect: the throw happens later, after React's render stack has unwound.
- **Server-side rendering.** During streaming SSR an error inside a Suspense boundary makes React send that boundary's fallback and retry on the client; boundaries themselves are a client feature.
- **The boundary's own errors.** A boundary catches errors from its children, not from its own \`render\`; an error in the fallback propagates to the next boundary up.

A common pattern to route async/event errors into a boundary is to rethrow during render: store the error in state and \`throw\` it in the next render. \`react-error-boundary\` provides \`useErrorBoundary().showBoundary(error)\` for exactly this.`,
      code: {
        language: "tsx",
        code: `function SaveButton() {
  const [error, setError] = useState<Error | null>(null);
  if (error) throw error; // now it is a render error: the boundary catches it

  async function save() {
    try {
      await api.save();
    } catch (e) {
      setError(e as Error);
    }
  }
  return <button onClick={save}>Save</button>;
}`,
      },
    },
    {
      title: "Placement and granularity",
      body: `There is no rule of one boundary per component. Typical placements:

- **Root boundary:** last line of defence, full-page "Something went wrong" with a reload button.
- **Route/layout boundaries:** a broken page keeps the navigation usable. Routers provide this (React Router \`errorElement\`, Next.js \`error.tsx\`).
- **Widget boundaries:** around independent, risky regions such as third-party embeds, charts, user-generated content renderers.

Too few boundaries and one error blanks the screen; too many and users see fragmented fallbacks for a single underlying failure.`,
    },
    {
      title: "Recovering: retry and reset keys",
      body: `Once a boundary shows its fallback it stays in the error state until its state is reset. Two common ways:

- A **retry button** in the fallback that clears the error state (\`resetErrorBoundary\` in \`react-error-boundary\`).
- **Reset keys:** when a value such as the route or selected id changes, clear the error automatically. You can also give the boundary a \`key\` that changes, which remounts it with fresh state.

Resetting only helps if the cause is gone; pair retries with refetching data or invalidating a cache.`,
      code: {
        language: "tsx",
        code: `import { ErrorBoundary } from "react-error-boundary";

<ErrorBoundary
  FallbackComponent={({ error, resetErrorBoundary }) => (
    <div role="alert">
      <p>Could not load the invoice: {error.message}</p>
      <button onClick={resetErrorBoundary}>Try again</button>
    </div>
  )}
  resetKeys={[invoiceId]}          // auto-reset when the invoice changes
  onReset={() => queryClient.resetQueries({ queryKey: ["invoice"] })}
  onError={(error, info) => report(error, info.componentStack)}
>
  <Invoice id={invoiceId} />
</ErrorBoundary>`,
      },
    },
    {
      title: "React 19 error reporting: onCaughtError and onUncaughtError",
      body: `React 19 changed how errors surface. Errors caught by a boundary are **no longer re-thrown**; React reports them once with \`console.error\`. Uncaught errors are reported to \`window.reportError\`. Previously, in development, caught errors were re-thrown and appeared twice in the console.

You can centralise reporting with root options:

- \`onCaughtError(error, errorInfo)\`: an error caught by a boundary,
- \`onUncaughtError(error, errorInfo)\`: an error that reached the root (the tree unmounts),
- \`onRecoverableError(error, errorInfo)\`: React recovered automatically, for example from a hydration mismatch.`,
      code: {
        language: "tsx",
        code: `createRoot(document.getElementById("root")!, {
  onCaughtError(error, info) {
    monitoring.capture(error, { componentStack: info.componentStack, handled: true });
  },
  onUncaughtError(error, info) {
    monitoring.capture(error, { componentStack: info.componentStack, handled: false });
  },
  onRecoverableError(error) {
    monitoring.warn(error);
  },
}).render(<App />);`,
      },
    },
  ],

  syntax: {
    body: "A minimal reusable boundary. This is one of the few places where a class component is still required in modern React.",
    code: {
      language: "tsx",
      filename: "ErrorBoundary.tsx",
      code: `import { Component, type ErrorInfo, type ReactNode } from "react";

type Props = { fallback: ReactNode; children: ReactNode };
type State = { error: Error | null };

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error }; // render phase: pure, just switch state
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // commit phase: side effects allowed
    reportError(error, info.componentStack);
  }

  render() {
    return this.state.error ? this.props.fallback : this.props.children;
  }
}`,
    },
  },

  examples: [
    {
      id: "tree-boundary",
      title: "A mini renderer with an error boundary",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function h(type, props, ...children) {
  return { type, props: props || {}, children };
}

function ErrorBoundary() {} // marker type for our renderer

function render(element) {
  if (typeof element === "string") return element;
  if (element.type === ErrorBoundary) {
    try {
      return element.children.map(render).join("");
    } catch (error) {
      return element.props.fallback(error);
    }
  }
  if (typeof element.type === "function") {
    return render(element.type(element.props));
  }
  const inner = element.children.map(render).join("");
  return "<" + element.type + ">" + inner + "</" + element.type + ">";
}

function Profile(props) {
  return h("p", null, props.user.name); // crashes when user is null
}

const app = h("main", null,
  h(ErrorBoundary, { fallback: (e) => "<p>Profile unavailable (" + e.name + ")</p>" },
    h(Profile, { user: null })),
  h("footer", null, "© Shop"));

console.log(render(app));`,
      expectedOutput: `<main><p>Profile unavailable (TypeError)</p><footer>© Shop</footer></main>`,
      explanation: "`Profile` throws a `TypeError` while rendering. The renderer unwinds to the nearest `ErrorBoundary`, which returns its fallback instead of its children. The footer, outside the boundary, renders normally. Without the boundary, the error would propagate out of `render` entirely: the equivalent of React unmounting the whole root.",
    },
    {
      id: "not-caught",
      title: "Errors in event handlers and async callbacks escape the boundary",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function renderWithBoundary(renderChild, fallback) {
  try {
    return renderChild();
  } catch (error) {
    return fallback;
  }
}

// The component renders fine; its click handler is created during render
// but only runs later.
let onClick;
const html = renderWithBoundary(() => {
  onClick = () => { throw new Error("click failed"); };
  return "<button>Pay</button>";
}, "<p>fallback</p>");
console.log("rendered:", html);

// Later, the user clicks: the boundary's try/catch is long gone.
try {
  onClick();
} catch (error) {
  console.log("not caught by boundary:", error.message);
}

// Same for async work started during render or in an effect
renderWithBoundary(() => {
  Promise.reject(new Error("fetch failed")).catch((e) =>
    console.log("async error, also outside the boundary:", e.message));
  return "<div/>";
}, "<p>fallback</p>");`,
      expectedOutput: `rendered: <button>Pay</button>
not caught by boundary: click failed
async error, also outside the boundary: fetch failed`,
      explanation: "A boundary is conceptually a `try/catch` around rendering. The handler and the promise callback run after that `try` block has finished, so the boundary never sees their errors. That is why event handlers need their own `try/catch` (or `showBoundary`) and why async code must catch and store errors in state.",
    },
    {
      id: "reset-keys",
      title: "Reset keys: leaving the error state when inputs change",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `class Boundary {
  constructor() {
    this.error = null;
    this.resetKeys = [];
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  render(child, resetKeys) {
    const changed = resetKeys.some((k, i) => !Object.is(k, this.resetKeys[i]));
    if (this.error && changed) this.error = null; // reset on key change
    this.resetKeys = resetKeys;
    if (this.error) return "fallback: " + this.error.message;
    try {
      return child();
    } catch (error) {
      Object.assign(this, Boundary.getDerivedStateFromError(error));
      return "fallback: " + error.message;
    }
  }
}

const users = { 2: "Grace" };
function UserPage(id) {
  if (!users[id]) throw new Error("User " + id + " not found");
  return "Profile of " + users[id];
}

const boundary = new Boundary();
console.log(boundary.render(() => UserPage(1), [1])); // crashes
console.log(boundary.render(() => UserPage(1), [1])); // same key: stays in error
console.log(boundary.render(() => UserPage(2), [2])); // new key: reset and retry`,
      expectedOutput: `fallback: User 1 not found
fallback: User 1 not found
Profile of Grace`,
      explanation: "Once in the error state, the boundary keeps showing the fallback without re-rendering children, which is what React does too: it will not retry a crashed subtree on every parent render. When a reset key changes (the user navigated to another id), the boundary clears its error and renders the children again. This mirrors `resetKeys` in `react-error-boundary`.",
    },
    {
      id: "class-boundary-usage",
      title: "Real-world: layered boundaries in an app",
      level: "real-world",
      language: "tsx",
      code: `export function App() {
  return (
    // 1. Root: never show a blank page
    <ErrorBoundary fallback={<FullPageError />}>
      <Layout>
        {/* 2. Route level: a broken page keeps navigation usable */}
        <ErrorBoundary fallback={<PageError />} key={location.pathname}>
          <Dashboard>
            {/* 3. Widget level: isolate risky, independent regions */}
            <ErrorBoundary fallback={<CardError title="Revenue" />}>
              <RevenueChart />
            </ErrorBoundary>
            <ErrorBoundary fallback={<CardError title="Activity" />}>
              <ActivityFeed />
            </ErrorBoundary>
          </Dashboard>
        </ErrorBoundary>
      </Layout>
    </ErrorBoundary>
  );
}`,
      explanation: "Three layers give three blast radii. `key={location.pathname}` on the route boundary remounts it on navigation, so an error on one page does not stick when the user moves on. In Next.js the same idea is expressed by `error.tsx` files per route segment, which are error boundaries generated by the framework.",
    },
    {
      id: "use-error-boundary",
      title: "Routing async errors into a boundary with react-error-boundary",
      level: "advanced",
      language: "tsx",
      code: `import { ErrorBoundary, useErrorBoundary } from "react-error-boundary";

function ExportButton() {
  const { showBoundary } = useErrorBoundary();

  async function handleExport() {
    try {
      await exportReport();
    } catch (error) {
      showBoundary(error); // render the nearest boundary's fallback
    }
  }

  return <button onClick={handleExport}>Export</button>;
}

<ErrorBoundary fallbackRender={({ error }) => <p>Export failed: {error.message}</p>}>
  <ExportButton />
</ErrorBoundary>`,
      explanation: "`showBoundary` stores the error in state and throws it during the next render, turning an event-handler error into a render error that the boundary can catch. Only do this for failures where replacing the UI is right; for a failed form submission an inline message is usually better UX.",
    },
  ],

  internals: `### How React finds the boundary

When a component throws during the render phase, React's work loop catches the error in \`handleThrow\` and calls \`throwException\`. It walks up the **return** pointers from the failing fiber looking for a class fiber whose type has \`getDerivedStateFromError\` or whose instance has \`componentDidCatch\`. It then:

1. marks that fiber with a \`ShouldCapture\` flag and enqueues a special **update** whose payload calls \`getDerivedStateFromError(error)\`,
2. discards the incomplete work below it (the half-rendered children are thrown away, never committed),
3. resumes rendering *at the boundary*, which now renders the fallback.

\`componentDidCatch\` is scheduled as a callback on that update and runs in the commit phase, like \`componentDidUpdate\`.

### Before giving up, React retries once

For errors during a concurrent render, React first retries the render synchronously (to rule out errors caused by a concurrent data race, such as a mutated external store). Only if the synchronous retry also throws does it capture the error at a boundary.

### Uncaught errors

If no boundary is found, the error is captured at the **root**, the tree is unmounted, and React 19 calls \`onUncaughtError\` (default: \`reportError\`). Since React 16 this is the defined behaviour; in React 15 and earlier, errors could leave the tree in a corrupted, partially updated state.

> [!INFO]
> Errors thrown in effects and lifecycle methods (commit phase) are caught by boundaries too: React captures them, and the boundary renders its fallback in a follow-up render.`,

  mistakes: [
    {
      title: "Expecting a boundary to catch event handler errors",
      explanation: "A throw inside `onClick` happens outside rendering. The boundary never sees it; the error goes to the console and the UI stays as it was, possibly half-updated. Catch it in the handler and show an inline message, or use `showBoundary` to deliberately escalate it.",
      wrong: { language: "tsx", code: `<ErrorBoundary fallback={<p>Oops</p>}>
  <button onClick={() => { throw new Error("boom"); }}>Go</button>
</ErrorBoundary> // fallback never shows` },
      right: { language: "tsx", code: `function Go() {
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <button onClick={() => { try { risky(); } catch (e) { setError(String(e)); } }}>Go</button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}` },
    },
    {
      title: "Side effects in getDerivedStateFromError",
      explanation: "`getDerivedStateFromError` runs in the render phase and may run more than once (concurrent retries, Strict Mode). Logging there can produce duplicate reports. Log in `componentDidCatch` or in root `onCaughtError`.",
      wrong: { language: "tsx", code: `static getDerivedStateFromError(error: Error) {
  analytics.report(error); // render phase: may run twice
  return { error };
}` },
      right: { language: "tsx", code: `static getDerivedStateFromError(error: Error) {
  return { error };
}
componentDidCatch(error: Error, info: ErrorInfo) {
  analytics.report(error, info.componentStack);
}` },
    },
    {
      title: "A boundary that can never recover",
      explanation: "Without a reset path the fallback stays forever, even after the user navigates to a different item. Provide a retry button and/or reset keys, or key the boundary by the route so it remounts.",
    },
    {
      title: "A single boundary at the root only",
      explanation: "A lone root boundary converts every small failure into a full-page error. Add boundaries around routes and independent widgets so failures stay local.",
    },
  ],

  bestPractices: [
    "Keep one reusable boundary (your own class or `react-error-boundary`) rather than writing ad-hoc classes everywhere.",
    "Place boundaries at the root, at each route/layout, and around independent or third-party widgets.",
    "Report errors with the component stack from `componentDidCatch` or React 19's `onCaughtError`/`onUncaughtError`.",
    "Give every fallback a recovery path: retry, reset keys or navigation.",
    "Handle event-handler and async errors explicitly; escalate to a boundary only when replacing the UI is the right UX.",
    "Write fallbacks that cannot themselves throw: no data fetching, minimal props.",
  ],

  interview: [
    {
      question: "What is an error boundary and why must it be a class component?",
      answer: "A component that catches errors thrown while rendering its descendants and renders a fallback. It relies on `static getDerivedStateFromError` and `componentDidCatch`, which have no hook equivalents as of React 19, so the boundary itself must be a class. The children can be function components; libraries like `react-error-boundary` hide the class.",
      level: "beginner",
    },
    {
      question: "Which errors are not caught by error boundaries?",
      answer: "Errors in event handlers, asynchronous code (timers, promise callbacks, async functions after an await), server-side rendering, and errors thrown by the boundary itself. These run outside React's render/commit work for that subtree, so React cannot redirect them to the boundary. You can route them in by storing the error in state and throwing it during render.",
      level: "intermediate",
    },
    {
      question: "Explain the difference between getDerivedStateFromError and componentDidCatch.",
      answer: "`getDerivedStateFromError` is static, runs in the render phase, must be pure and returns state used to render the fallback. `componentDidCatch` runs in the commit phase after the fallback is committed and receives `info.componentStack`; it is where side effects like logging belong.",
      level: "intermediate",
    },
    {
      question: "What happens to the UI when an error is not caught by any boundary, and how did React 19 change error reporting?",
      answer: "Since React 16, an uncaught render error unmounts the whole root. React 19 stopped re-throwing caught errors (so they are logged once), reports uncaught errors via `window.reportError`, and added `onCaughtError`, `onUncaughtError` and `onRecoverableError` options to `createRoot`/`hydrateRoot` for centralised reporting.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "render-with-boundary",
      title: "Implement a try/fallback renderer",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `renderWithBoundary(renderChild, fallback)`. Call `renderChild()`; if it returns normally, return `{ html, error: null }`. If it throws, return `{ html: fallback(error.message), error: error.message }`.",
      requirements: ["Return an object with `html` and `error`", "Call the fallback with the error message", "`error` is `null` when nothing failed"],
      input: `renderWithBoundary(() => { throw new Error("boom"); }, (m) => "Oops: " + m)`,
      expectedOutput: `{ html: 'Oops: boom', error: 'boom' }`,
      starter: `function renderWithBoundary(renderChild, fallback) {
  return { html: renderChild(), error: null };
}
`,
      hints: ["Wrap the call to `renderChild()` in `try/catch`.", "In the `catch`, build the fallback with `fallback(error.message)`."],
      tests: [
        { description: "successful render", call: `renderWithBoundary(() => "<p>ok</p>", (m) => "Oops: " + m)`, expected: { html: "<p>ok</p>", error: null } },
        { description: "throwing child shows fallback", call: `renderWithBoundary(() => { throw new Error("boom"); }, (m) => "Oops: " + m)`, expected: { html: "Oops: boom", error: "boom" } },
        { description: "TypeError from a null property", call: `renderWithBoundary(() => null.name, () => "fallback").html`, expected: "fallback", hidden: true },
      ],
      solution: `function renderWithBoundary(renderChild, fallback) {
  try {
    return { html: renderChild(), error: null };
  } catch (error) {
    return { html: fallback(error.message), error: error.message };
  }
}`,
      explanation: "This is the essence of an error boundary: rendering is attempted inside a `try`, and failure switches output to a fallback derived from the error. React does the same at the fiber level, with the extra step of discarding any half-rendered children.",
    },
    {
      kind: "code",
      id: "nested-boundaries",
      title: "Nearest boundary wins",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`renderTree(node)\` for a tree of plain objects:

- \`{ kind: "text", value }\` renders \`value\`,
- \`{ kind: "crash", message }\` throws \`new Error(message)\`,
- \`{ kind: "group", children }\` renders its children joined with \`""\`,
- \`{ kind: "boundary", fallback, children }\` renders its children; if any of them throws, it returns \`fallback\` (a string) instead.

An error must be caught by the **nearest** enclosing boundary only. Errors with no boundary must propagate out of \`renderTree\`.`,
      requirements: ["Handle the four node kinds", "A boundary only catches errors from its own descendants", "Uncaught errors propagate"],
      input: `renderTree({ kind: "group", children: [{ kind: "text", value: "A" }, { kind: "boundary", fallback: "!", children: [{ kind: "crash", message: "x" }] }] })`,
      expectedOutput: "A!",
      starter: `function renderTree(node) {
  if (node.kind === "text") return node.value;
  if (node.kind === "crash") throw new Error(node.message);
  return node.children.map(renderTree).join("");
}
`,
      hints: [
        "Only the `boundary` case needs a `try/catch`; `group` must let errors pass through.",
        "In the boundary case: `try { return node.children.map(renderTree).join(\"\"); } catch { return node.fallback; }`.",
      ],
      tests: [
        { description: "boundary replaces a crashing child", call: `renderTree({ kind: "group", children: [{ kind: "text", value: "A" }, { kind: "boundary", fallback: "!", children: [{ kind: "crash", message: "x" }] }] })`, expected: "A!" },
        { description: "inner boundary catches, outer content survives", call: `renderTree({ kind: "boundary", fallback: "OUTER", children: [{ kind: "text", value: "head|" }, { kind: "boundary", fallback: "inner", children: [{ kind: "crash", message: "x" }] }] })`, expected: "head|inner" },
        { description: "uncaught errors propagate", call: `(() => { try { return renderTree({ kind: "group", children: [{ kind: "crash", message: "root crash" }] }); } catch (e) { return "uncaught: " + e.message; } })()`, expected: "uncaught: root crash" },
        { description: "no errors: boundary is transparent", call: `renderTree({ kind: "boundary", fallback: "F", children: [{ kind: "text", value: "a" }, { kind: "text", value: "b" }] })`, expected: "ab", hidden: true },
      ],
      solution: `function renderTree(node) {
  switch (node.kind) {
    case "text":
      return node.value;
    case "crash":
      throw new Error(node.message);
    case "group":
      return node.children.map(renderTree).join("");
    case "boundary":
      try {
        return node.children.map(renderTree).join("");
      } catch {
        return node.fallback;
      }
    default:
      throw new Error("Unknown node kind: " + node.kind);
  }
}`,
      explanation: "Recursion gives the nesting for free: an error thrown deep in the tree unwinds through `group` frames (which do not catch) until it reaches the innermost `boundary` frame's `catch`. Siblings rendered before the boundary are kept, and the outer boundary never sees the error. React's `throwException` walks the fiber tree's return pointers to the nearest boundary in the same way.",
    },
  ],

  quiz: [
    {
      id: "q-eb-catch",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which errors will an error boundary around `<Widget />` catch? (Select all that apply)",
      options: ["An error thrown while `Widget` renders", "An error thrown in a `useEffect` inside `Widget`", "An error thrown in `Widget`'s `onClick` handler", "An error thrown inside a `setTimeout` callback in `Widget`", "An error thrown while a grandchild of `Widget` renders"],
      answers: [0, 1, 4],
      optionNotes: [null, null, "Event handlers run outside rendering.", "Asynchronous callbacks run after the render has finished.", null],
      explanation: "Boundaries catch errors during rendering, lifecycles and effects of any descendant. Event handlers and async callbacks are outside React's render/commit work.",
    },
    {
      id: "q-eb-methods",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Where should an error boundary send errors to a monitoring service?",
      options: ["In `static getDerivedStateFromError`", "In `componentDidCatch`", "In `render`", "In the constructor"],
      answer: 1,
      optionNotes: ["It runs in the render phase and must be pure.", null, "Render must be pure.", "The constructor runs before any error."],
      explanation: "`componentDidCatch` runs in the commit phase, once per caught error, with the component stack available.",
    },
    {
      id: "q-eb-uncaught",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "An app has no error boundaries. A list item component throws during render because an API returned `null`. What does the user see (React 16+)?",
      options: ["The list without that item", "The previous UI, unchanged", "A blank page: the whole root is unmounted", "React's red error overlay in production"],
      answer: 2,
      explanation: "Uncaught render errors unmount the entire React root. The development overlay is a dev-server feature and is not shown in production.",
    },
    {
      id: "q-eb-reset",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "After showing its fallback, a boundary automatically retries rendering its children whenever its parent re-renders.",
      answer: false,
      explanation: "The boundary stays in the error state until its state is reset (retry handler, reset keys) or it is remounted with a new `key`.",
    },
    {
      id: "q-eb-bug",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "Why might errors be reported twice in this boundary?",
      code: { language: "tsx", code: `static getDerivedStateFromError(error: Error) {
  Sentry.captureException(error);
  return { hasError: true };
}` },
      options: ["`getDerivedStateFromError` runs in the render phase, which may run more than once", "Static methods are called once per instance", "Sentry deduplicates automatically, so it cannot happen", "Because `hasError` should be named `error`"],
      answer: 0,
      explanation: "Render-phase functions can be invoked more than once (Strict Mode, concurrent retries). Side effects belong in `componentDidCatch` or root error callbacks.",
    },
  ],

  recap: [
    "Error boundaries catch errors thrown while rendering descendants (render, lifecycles, effects) and show a fallback.",
    "They are class components: `getDerivedStateFromError` (render phase, pure) and `componentDidCatch` (commit phase, logging).",
    "They do not catch event handler, async, SSR or self-thrown errors.",
    "Since React 16 an uncaught error unmounts the whole root; boundaries decide the blast radius.",
    "Recover with retry buttons, reset keys or a changing `key`.",
    "React 19 adds `onCaughtError`/`onUncaughtError`/`onRecoverableError` root options and no longer re-throws caught errors.",
  ],

  flashcards: [
    { id: "fc-eb-def", kind: "definition", front: "What is an error boundary?", back: "A class component that catches errors thrown while rendering its descendants and renders a fallback instead." },
    { id: "fc-eb-not", kind: "concept", front: "Four kinds of errors boundaries do not catch", back: "Event handlers, async callbacks, SSR, and errors thrown by the boundary itself." },
    { id: "fc-eb-phases", kind: "interview", front: "getDerivedStateFromError vs componentDidCatch?", back: "Render phase + pure + returns state, vs commit phase + side effects (logging) + `info.componentStack`." },
    { id: "fc-eb-reset", kind: "syntax", front: "How do you make a boundary reset when the route changes?", back: "`resetKeys={[pathname]}` (react-error-boundary) or `key={pathname}` to remount it." },
    { id: "fc-eb-root", kind: "syntax", front: "React 19 root option for errors caught by boundaries?", back: "`createRoot(el, { onCaughtError(error, info) { … } })`." },
  ],

  references: [
    { label: "react.dev: Catching rendering errors with an error boundary", url: "https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary" },
    { label: "react.dev: createRoot options", url: "https://react.dev/reference/react-dom/client/createRoot#parameters" },
    { label: "react-error-boundary on GitHub", url: "https://github.com/bvaughn/react-error-boundary" },
    { label: "React 19 release notes: improved error reporting", url: "https://react.dev/blog/2024/12/05/react-19#error-handling" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                      */
/* -------------------------------------------------------------------------- */

const strictModeAndErrorBoundaries: Module = {
  slug: "strict-mode-and-error-boundaries",
  title: "Strict Mode and Error Boundaries",
  level: "intermediate",
  introduction: `Production React apps fail in two ways: subtle bugs that only appear under certain timing (impure renders, leaking effects), and loud crashes that blank the screen. This module covers React's tools for both. **Strict Mode** makes the subtle bugs loud in development, and **error boundaries** keep the loud ones contained, reported and recoverable in production.`,
  objectives: [
    "Use Strict Mode to find impure rendering, missing effect cleanups and legacy APIs",
    "Implement and place error boundaries to contain render failures",
    "Handle the error sources boundaries cannot catch",
    "Report errors centrally with React 19 root callbacks",
  ],
  lessons: [strictMode, errorBoundaries],
  quiz: [
    {
      id: "m12-strict-purpose",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is the main purpose of Strict Mode's double rendering?",
      options: ["To make apps faster", "To expose side effects and mutations during render", "To catch rendering errors", "To test server rendering"],
      answer: 1,
      explanation: "A pure render gives identical results twice; impure code shows its difference. Catching errors is the job of error boundaries.",
    },
    {
      id: "m12-boundary-click",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "An error boundary catches an error thrown inside a descendant's `onClick` handler.",
      answer: false,
      explanation: "Event handlers run outside rendering. Catch the error in the handler, or escalate it with `showBoundary`.",
    },
    {
      id: "m12-scenario",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A chart library throws when given an empty dataset, blanking the whole dashboard. What is the most targeted fix that keeps the rest of the dashboard usable?",
      options: ["Remove Strict Mode", "Wrap the chart in its own error boundary with a fallback card", "Add a root error boundary only", "Wrap the chart's render call in `setTimeout`"],
      answer: 1,
      explanation: "A widget-level boundary limits the blast radius to the chart. A root boundary still replaces the whole page; deferring render does not make sense in React. (Also validate data before rendering.)",
    },
    {
      id: "m12-effects",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "In development under Strict Mode (React 18+), what does this log on mount?",
      code: { language: "tsx", code: `useEffect(() => {
  console.log("setup");
  return () => console.log("cleanup");
}, []);` },
      options: ["setup", "setup, setup", "setup, cleanup, setup", "cleanup, setup"],
      answer: 2,
      explanation: "Strict Mode runs setup, then simulates unmount (cleanup), then remount (setup).",
    },
    {
      id: "m12-react19",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which statements about React 19 are true? (Select all that apply)",
      options: ["Ref callbacks can return a cleanup function", "Error boundaries can be written with a `useErrorBoundary` hook from React itself", "`createRoot` accepts `onCaughtError` and `onUncaughtError`", "String refs and `findDOMNode` were removed"],
      answers: [0, 2, 3],
      optionNotes: [null, "React has no such hook; `useErrorBoundary` comes from the `react-error-boundary` package and still relies on a class boundary.", null, null],
      explanation: "React 19 added ref cleanups, root error callbacks, and removed several legacy APIs. Boundaries are still class components.",
    },
  ],
  assignment: {
    title: "Harden a fragile dashboard",
    brief: "Take a small dashboard (three widgets fetching data, one with a websocket) and make it robust: enable Strict Mode, fix everything it reveals, and add layered error boundaries with reporting and recovery.",
    requirements: [
      "Wrap the root in `<StrictMode>` and fix any duplicated output, subscriptions or timers it reveals by adding cleanups",
      "Add a root boundary, a route boundary keyed by pathname, and one boundary per widget",
      "Log caught errors with their component stack via `componentDidCatch` or `onCaughtError`",
      "Make one widget's event handler failure show an inline error, and another escalate with `showBoundary`",
    ],
    acceptanceCriteria: [
      "With Strict Mode on, the websocket has exactly one open connection after mount",
      "Forcing one widget to throw leaves the other widgets and the navigation working",
      "Each widget fallback has a working Try again button",
      "Errors are logged exactly once each",
    ],
    stretchGoals: ["Use `onUncaughtError` to show a branded full-page error and send a report", "Add a test that renders a throwing component and asserts the fallback appears"],
  },
  summary: [
    "Strict Mode double-invokes render logic and re-runs effects/ref callbacks in development to expose impurity and missing cleanups.",
    "Fix Strict Mode symptoms at the cause; never disable it to hide them.",
    "Error boundaries catch render, lifecycle and effect errors of descendants and show a fallback.",
    "Event handler, async and SSR errors need explicit handling.",
    "Layer boundaries, give them recovery paths, and report errors centrally.",
  ],
};

export default strictModeAndErrorBoundaries;
