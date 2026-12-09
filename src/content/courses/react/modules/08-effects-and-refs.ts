import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: useEffect fundamentals                                            */
/* -------------------------------------------------------------------------- */

const useEffectFundamentals: Lesson = {
  slug: "useeffect-fundamentals",
  title: "useEffect: Synchronising Components with External Systems",
  level: "intermediate",
  minutes: 35,
  summary: "Learn what an effect is, when React runs it, how the dependency array is compared with Object.is, and how cleanup keeps external systems in sync.",
  objectives: [
    "Explain what an effect is and why it runs after React commits to the DOM",
    "Predict when an effect re-runs for no dependency array, an empty array and a list of dependencies",
    "Write cleanup functions and predict the setup → cleanup → setup order",
    "Explain why Strict Mode runs an extra setup + cleanup cycle in development",
    "Choose between useEffect and useLayoutEffect",
  ],
  keyConcepts: ["Side effect", "Commit phase", "Dependency array", "Object.is comparison", "Cleanup function", "Strict Mode double invocation", "useLayoutEffect"],

  what: `\`useEffect\` lets a component **synchronise with a system outside React**: a network connection, a browser API (\`document.title\`, \`IntersectionObserver\`, timers), a third-party widget, an analytics SDK.

Rendering must be **pure**: a component takes props and state and returns JSX, nothing else. Code that *reaches outside* that calculation (subscribing, connecting, measuring, logging) is a **side effect**. \`useEffect\` is the place for side effects that are caused by **rendering itself** rather than by a specific user event.

You give React two things: a **setup function** (optionally returning a **cleanup function**) and a **dependency array** listing the reactive values the setup reads. React runs the setup after the component appears on screen, re-runs it (cleanup first) whenever a dependency changes, and runs the cleanup one last time when the component is removed.`,

  why: `Without effects there is no clean way to keep the outside world consistent with what is on screen. Real problems effects solve:

- A chat screen must be **connected to exactly the room** currently selected: connect on mount, disconnect and reconnect when the room changes, disconnect on unmount.
- A map widget written in plain JavaScript must receive new zoom levels whenever the React state changes.
- A \`setInterval\` or event listener must be removed when a component unmounts, otherwise it **leaks** and keeps calling \`setState\` on a component that no longer exists.

Thinking of effects as *synchronisation* ("keep X in sync with these values") instead of lifecycle callbacks ("do this on mount") is the key to writing effects that stay correct as code changes.`,

  how: `Each render produces a new setup function (it closes over that render's props and state) and a new dependency array. After React **commits** the render to the DOM:

1. React compares each dependency with the value from the previous render using **\`Object.is\`**.
2. If this is the first commit, or there is no dependency array, or any dependency differs, the effect is **scheduled**.
3. Before running the new setup, React runs the **cleanup** returned by the previous setup (with the *old* values captured in its closure).
4. The new setup runs. Its return value (if a function) is stored as the next cleanup.
5. When the component unmounts, the last cleanup runs.

Effects run **after** the browser has had a chance to paint in the common case, so they never block the screen from updating. (When an update comes from a discrete user interaction such as a click, React 18+ may flush the effects before paint so the result is consistent, but you should still not rely on effects for visual layout: use \`useLayoutEffect\` for that.)`,

  subtopics: [
    {
      title: "The three dependency-array forms",
      body: `| Form | When the effect runs |
|---|---|
| \`useEffect(fn)\` | After **every** commit of the component |
| \`useEffect(fn, [])\` | After the **first** commit only (plus the Strict Mode re-run in development) |
| \`useEffect(fn, [a, b])\` | After the first commit and after any commit where \`a\` or \`b\` changed by \`Object.is\` |

You do not *choose* dependencies. Every reactive value (props, state, and anything derived from them during render) that the effect reads **must** be listed. The linter rule \`react-hooks/exhaustive-deps\` enforces this. If you want fewer re-runs, change the code so it reads fewer reactive values, not the array.`,
      code: {
        language: "tsx",
        code: `useEffect(() => {
  document.title = unread + " unread messages";
}, [unread]); // re-sync only when unread changes`,
      },
    },
    {
      title: "Dependencies are compared with Object.is",
      body: `\`Object.is\` behaves like \`===\` except that \`Object.is(NaN, NaN)\` is \`true\` and \`Object.is(0, -0)\` is \`false\`. For objects, arrays and functions it compares **identity**, not contents.

That means an object or function created during render is a **new value on every render**, so listing it as a dependency makes the effect run after every render. The fix is to create the object *inside* the effect, depend on primitive fields, or (when it must be shared) stabilise it with \`useMemo\` / \`useCallback\` (covered in the next module).`,
    },
    {
      title: "Cleanup: undoing what setup did",
      body: `The cleanup should **stop or undo** whatever the setup started: disconnect, unsubscribe, \`clearInterval\`, \`removeEventListener\`, abort a request. React calls it:

- before re-running the effect with new dependencies, and
- when the component unmounts.

A good test: *setup → cleanup → setup* must leave the outside world in the same state as a single *setup*. If it does, your effect is resilient to remounts, Strict Mode and future React features such as preserving state for hidden UI (\`<Activity>\`, added in React 19.2).`,
      code: {
        language: "tsx",
        code: `useEffect(() => {
  function onResize() {
    setWidth(window.innerWidth);
  }
  window.addEventListener("resize", onResize);
  return () => window.removeEventListener("resize", onResize);
}, []);`,
      },
    },
    {
      title: "Strict Mode: the deliberate extra cycle",
      body: `In development, inside \`<StrictMode>\`, React mounts every component, **immediately runs all effect cleanups, then runs the setups again**. You will see "connect → disconnect → connect" in the console. This is a stress test that surfaces missing cleanups early; it does **not** happen in production.

Do not "fix" it with a ref flag that skips the second run. Fix the cleanup so the double run is harmless. Strict Mode and its other checks are covered in depth in the Strict Mode lesson (part B of this course).`,
    },
    {
      title: "useEffect vs useLayoutEffect vs useInsertionEffect",
      body: `- **\`useEffect\`**: runs after commit, usually after paint. Use for almost everything: subscriptions, network, logging.
- **\`useLayoutEffect\`**: runs synchronously after DOM mutations but **before the browser paints**. Use it only when you must measure layout (e.g. a tooltip's height) and re-render before the user sees a flicker. It blocks painting, so keep it cheap.
- **\`useInsertionEffect\`**: runs before layout effects; intended for CSS-in-JS libraries to inject \`<style>\` tags. Application code rarely needs it.

Effects never run during server rendering; only the initial HTML is produced on the server.`,
    },
  ],

  syntax: {
    body: "The setup function may return a cleanup function. The dependency array is optional but almost always present.",
    code: {
      language: "tsx",
      code: `import { useEffect } from "react";

useEffect(
  () => {
    // setup: runs after commit
    const connection = createConnection(serverUrl, roomId);
    connection.connect();

    return () => {
      // cleanup: runs before the next setup and on unmount
      connection.disconnect();
    };
  },
  [serverUrl, roomId] // reactive values read by setup
);`,
    },
  },

  examples: [
    {
      id: "deps-object-is",
      title: "How React compares dependency arrays",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A faithful model of React's areHookInputsEqual()
function areDepsEqual(prevDeps, nextDeps) {
  if (prevDeps === null || nextDeps === null) return false; // no array: always re-run
  for (let i = 0; i < prevDeps.length && i < nextDeps.length; i++) {
    if (Object.is(prevDeps[i], nextDeps[i])) continue;
    return false;
  }
  return true;
}

console.log("no array:", areDepsEqual(null, null));
console.log("[] vs []:", areDepsEqual([], []));
console.log("same primitives:", areDepsEqual([1, "room"], [1, "room"]));
console.log("new object each render:", areDepsEqual([{ id: 1 }], [{ id: 1 }]));
console.log("NaN vs NaN:", areDepsEqual([NaN], [NaN]));
console.log("0 vs -0:", areDepsEqual([0], [-0]));`,
      expectedOutput: `no array: false
[] vs []: true
same primitives: true
new object each render: false
NaN vs NaN: true
0 vs -0: false`,
      explanation: "`false` means \"dependencies changed, re-run the effect\". Two object literals with the same contents are different identities, so an object created during render re-triggers the effect every time. `Object.is` treats `NaN` as equal to itself, unlike `===`. React also warns in development if the array length changes between renders, because positions would no longer line up.",
    },
    {
      id: "effect-lifecycle-model",
      title: "Setup and cleanup order across renders",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function sameDeps(a, b) {
  return a !== null && b !== null && a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
}

// One effect slot, as React stores it on a component's fiber.
function createEffectSlot() {
  let prevDeps = null;
  let cleanup = null;
  let mounted = false;
  return {
    commit(setup, deps = null) {
      if (mounted && sameDeps(prevDeps, deps)) {
        console.log("  (effect skipped: deps unchanged)");
        return;
      }
      mounted = true;
      if (cleanup) cleanup();  // old closure, old values
      cleanup = setup() || null;
      prevDeps = deps;
    },
    unmount() {
      if (cleanup) cleanup();
      cleanup = null;
    },
  };
}

// <ChatRoom roomId={roomId} />
const slot = createEffectSlot();
function renderChatRoom(roomId) {
  console.log("render", roomId);
  slot.commit(() => {
    console.log("  connect to", roomId);
    return () => console.log("  disconnect from", roomId);
  }, [roomId]);
}

renderChatRoom("general");
renderChatRoom("general"); // parent re-rendered, same room
renderChatRoom("music");
console.log("unmount");
slot.unmount();`,
      expectedOutput: `render general
  connect to general
render general
  (effect skipped: deps unchanged)
render music
  disconnect from general
  connect to music
unmount
  disconnect from music`,
      explanation: "Rendering always happens; the effect only runs when a dependency changed. The cleanup that runs before connecting to `music` is the one created during the `general` render, so it disconnects from `general`. Each cleanup closes over the values of the render that created it.",
    },
    {
      id: "chat-room-tsx",
      title: "Real-world: a chat room connection",
      level: "real-world",
      language: "tsx",
      code: `import { useEffect, useState } from "react";
import { createConnection } from "./chat";

export function ChatRoom({ roomId }: { roomId: string }) {
  const [serverUrl, setServerUrl] = useState("https://localhost:1234");
  const [messages, setMessages] = useState<string[]>([]);

  useEffect(() => {
    const connection = createConnection(serverUrl, roomId);
    connection.on("message", (msg: string) => {
      setMessages((prev) => [...prev, msg]); // updater: no need to depend on messages
    });
    connection.connect();
    return () => {
      connection.disconnect();
      setMessages([]); // the old room's messages no longer apply
    };
  }, [serverUrl, roomId]);

  return (
    <>
      <input value={serverUrl} onChange={(e) => setServerUrl(e.target.value)} />
      <h1>Welcome to {roomId}</h1>
      <ul>{messages.map((m, i) => <li key={i}>{m}</li>)}</ul>
    </>
  );
}`,
      explanation: "The effect lists both reactive values it reads. Changing either the server URL or the room disconnects the old connection and opens a new one. Using the updater form of `setMessages` means `messages` is not read inside the effect, so it does not need to be a dependency, and the connection is not torn down for every message.",
    },
  ],

  visualization: {
    id: "react-use-effect",
    caption: "Change a dependency and watch the order: render → commit → cleanup (old values) → setup (new values). Toggle the dependency array between none, `[]` and `[value]` to see which renders skip the effect, and enable Strict Mode to see the extra development-only cycle.",
  },

  internals: `### Where effects live

Each hook call is stored in order on the component's **fiber** (React's internal unit of work). For an effect, React stores an object with the \`create\` (setup) function, the \`destroy\` (cleanup) function, the \`deps\` array and a **flag** saying whether it needs to run this commit.

During render, \`useEffect\` compares the new deps with the stored deps (\`areHookInputsEqual\`, using \`Object.is\`). If they are equal, the effect is pushed without the "has effect" flag; otherwise it is flagged and the fiber is marked with a **Passive** effect flag.

### The commit phase

After rendering, React commits in sub-phases:

1. **Mutation**: apply DOM changes, run cleanup of layout effects being re-run.
2. **Layout**: run \`useLayoutEffect\` setups and attach refs, synchronously, before paint.
3. **Passive** (scheduled): run cleanups for flagged passive effects across the whole tree, then all flagged setups. These are flushed asynchronously after paint, or synchronously before the next render or discrete event if one arrives first.

Because all cleanups in a commit run before all new setups, a parent and child that share a resource see a consistent order.

> [!NOTE]
> Before React 17, effect cleanups ran synchronously when a component unmounted. Since React 17 they run asynchronously as part of the passive phase, which is why reading \`ref.current\` inside a cleanup may see \`null\` (copy it into a variable inside the setup).`,

  mistakes: [
    {
      title: "Forgetting the cleanup",
      explanation: "Subscriptions, intervals and listeners outlive the component unless the cleanup removes them. Symptoms: doubled events in development, memory leaks, and `setState` calls on unmounted components.",
      wrong: { language: "tsx", code: `useEffect(() => {\n  const id = setInterval(() => setSeconds((s) => s + 1), 1000);\n}, []);` },
      right: { language: "tsx", code: `useEffect(() => {\n  const id = setInterval(() => setSeconds((s) => s + 1), 1000);\n  return () => clearInterval(id);\n}, []);` },
    },
    {
      title: "Omitting dependencies to make the effect run less",
      explanation: "Leaving a read value out of the array does not change what the effect needs; it just makes the effect use stale values. Restructure the code instead (move the value inside the effect, use an updater function, or an Effect Event).",
      wrong: { language: "tsx", code: `useEffect(() => {\n  const c = createConnection(roomId);\n  c.connect();\n  return () => c.disconnect();\n  // eslint-disable-next-line react-hooks/exhaustive-deps\n}, []); // never reconnects when roomId changes` },
      right: { language: "tsx", code: `useEffect(() => {\n  const c = createConnection(roomId);\n  c.connect();\n  return () => c.disconnect();\n}, [roomId]);` },
    },
    {
      title: "Passing an async function directly",
      explanation: "An `async` function returns a promise, but the setup must return either nothing or a cleanup function. Define an async function inside the effect and call it.",
      wrong: { language: "tsx", code: `useEffect(async () => {\n  const data = await load(id);\n  setData(data);\n}, [id]);` },
      right: { language: "tsx", code: `useEffect(() => {\n  let ignore = false;\n  async function run() {\n    const data = await load(id);\n    if (!ignore) setData(data);\n  }\n  run();\n  return () => { ignore = true; };\n}, [id]);` },
    },
  ],

  bestPractices: [
    "Describe each effect as \"keep X synchronised with Y\"; if you cannot, it probably belongs in an event handler or in render.",
    "Write one effect per independent synchronisation process instead of one large effect that does several unrelated things.",
    "Always write the cleanup in the same edit as the setup, and make it the exact inverse.",
    "Keep the `react-hooks/exhaustive-deps` lint rule on and never silence it; change the code so fewer values are read.",
    "Prefer `useEffect`; reach for `useLayoutEffect` only to prevent a visible flicker after measuring layout.",
    "For data fetching in production, prefer a framework or a library (TanStack Query, Next.js server components) that handles caching and races for you.",
  ],

  interview: [
    {
      question: "When does a useEffect run relative to rendering and painting?",
      answer: "Rendering calls the component function. React then commits the result to the DOM. Passive effects (useEffect) are flushed after commit, usually after the browser paints, so they don't block visual updates. useLayoutEffect runs synchronously after DOM mutation but before paint. If a discrete user event caused the update, React may flush passive effects before paint to keep results consistent.",
      level: "intermediate",
    },
    {
      question: "How does React decide whether to re-run an effect?",
      answer: "It compares each dependency with the previous render's value using `Object.is`. If any differ (or there is no array), the previous cleanup runs and then the new setup. An empty array means it only runs after mount (and its cleanup on unmount).",
      level: "beginner",
    },
    {
      question: "Why do effects run twice in development, and how should you respond?",
      answer: "In Strict Mode React simulates an unmount and remount right after the first mount: setup → cleanup → setup. It exposes effects whose cleanup doesn't fully undo their setup. The right response is to implement a correct cleanup, not to suppress the second run with a ref flag. It does not happen in production.",
      level: "intermediate",
    },
    {
      question: "Explain the order of cleanup and setup when a dependency changes, and which values the cleanup sees.",
      answer: "React re-renders, commits, then runs the previous effect's cleanup followed by the new setup. The cleanup is a closure from the previous render, so it sees the previous props and state. That is what lets `disconnect(oldRoom)` work before `connect(newRoom)`.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "are-deps-equal",
      title: "Implement React's dependency comparison",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `shouldRunEffect(prevDeps, nextDeps)` that returns `true` when an effect must run. `prevDeps` is `undefined` on the first render. `nextDeps` is `undefined` when no dependency array was passed. Otherwise compare element by element with `Object.is`; also treat a different length as a change.",
      requirements: ["First render always runs", "No array always runs", "Compare with Object.is, not ==="],
      input: "shouldRunEffect([1, NaN], [1, NaN])",
      expectedOutput: "false",
      starter: `function shouldRunEffect(prevDeps, nextDeps) {
  // Return true if the effect needs to run after this render.
  return false;
}
`,
      hints: [
        "Handle the two `undefined` cases first: both mean \"run\".",
        "Then compare lengths, then loop over indices.",
        "`Object.is(NaN, NaN)` is true and `Object.is(0, -0)` is false.",
      ],
      tests: [
        { description: "first render runs", call: "shouldRunEffect(undefined, [1])", expected: true },
        { description: "no dependency array runs", call: "shouldRunEffect(undefined, undefined)", expected: true },
        { description: "empty arrays skip", call: "shouldRunEffect([], [])", expected: false },
        { description: "changed primitive runs", call: "shouldRunEffect(['a', 1], ['a', 2])", expected: true },
        { description: "NaN is equal to NaN", call: "shouldRunEffect([1, NaN], [1, NaN])", expected: false },
        { description: "new object identity runs", call: "shouldRunEffect([{}], [{}])", expected: true, hidden: true },
        { description: "0 and -0 differ", call: "shouldRunEffect([0], [-0])", expected: true, hidden: true },
      ],
      solution: `function shouldRunEffect(prevDeps, nextDeps) {
  if (prevDeps === undefined || nextDeps === undefined) return true;
  if (prevDeps.length !== nextDeps.length) return true;
  for (let i = 0; i < nextDeps.length; i++) {
    if (!Object.is(prevDeps[i], nextDeps[i])) return true;
  }
  return false;
}`,
      explanation: "This mirrors React's internal check. Identity comparison is cheap (no deep traversal), which is why React can afford to do it on every render, and also why freshly created objects and functions count as changes.",
    },
    {
      kind: "code",
      id: "effect-log",
      title: "Simulate an effect across renders",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `simulateEffect(depsPerRender, unmountAtEnd)`. Each entry of `depsPerRender` is the dependency array for one commit of a component whose effect is `setup(deps) → logs \"setup:\" + deps.join(',')` and whose cleanup logs `\"cleanup:\" + deps.join(',')` (with the deps of the render that created it). Return the array of log strings. If `unmountAtEnd` is true, run the last cleanup at the end.",
      requirements: ["Run setup on the first commit", "Skip when deps are equal by Object.is", "Run the previous cleanup before each new setup", "Optionally run the final cleanup on unmount"],
      input: "simulateEffect([['a'], ['a'], ['b']], true)",
      expectedOutput: "['setup:a', 'cleanup:a', 'setup:b', 'cleanup:b']",
      starter: `function simulateEffect(depsPerRender, unmountAtEnd) {
  const log = [];
  // Track the previous deps and the pending cleanup.
  return log;
}
`,
      hints: [
        "Keep two variables: `prevDeps` (initially undefined) and `cleanup` (initially null).",
        "For each deps array, decide whether it changed. If so: call the cleanup (if any), push the setup log, store a new cleanup closure capturing these deps.",
        "A cleanup can be `() => log.push(\"cleanup:\" + deps.join(\",\"))` created inside the loop.",
      ],
      tests: [
        { description: "skips unchanged deps and cleans up on unmount", call: "simulateEffect([['a'], ['a'], ['b']], true)", expected: ["setup:a", "cleanup:a", "setup:b", "cleanup:b"] },
        { description: "no unmount leaves the last effect active", call: "simulateEffect([['x']], false)", expected: ["setup:x"] },
        { description: "multiple deps", call: "simulateEffect([[1, 2], [1, 3], [1, 3]], false)", expected: ["setup:1,2", "cleanup:1,2", "setup:1,3"] },
        { description: "empty deps run once", call: "simulateEffect([[], [], []], true)", expected: ["setup:", "cleanup:"], hidden: true },
      ],
      solution: `function simulateEffect(depsPerRender, unmountAtEnd) {
  const log = [];
  let prevDeps;
  let cleanup = null;
  for (const deps of depsPerRender) {
    const changed =
      prevDeps === undefined ||
      prevDeps.length !== deps.length ||
      deps.some((d, i) => !Object.is(d, prevDeps[i]));
    if (!changed) continue;
    if (cleanup) cleanup();
    log.push("setup:" + deps.join(","));
    cleanup = () => log.push("cleanup:" + deps.join(","));
    prevDeps = deps;
  }
  if (unmountAtEnd && cleanup) cleanup();
  return log;
}`,
      explanation: "Each cleanup is a closure over the deps of the commit that created it, exactly like a real effect's cleanup closes over that render's props and state. Skipped commits create no new setup and leave the existing cleanup in place.",
    },
    {
      kind: "self-check",
      id: "window-size-effect",
      title: "Write a resilient resize subscription",
      difficulty: "easy",
      language: "tsx",
      prompt: "Write a `WindowWidth` component that shows `window.innerWidth` and updates on resize. It must behave correctly in Strict Mode (no duplicated listeners) and remove its listener on unmount.",
      requirements: ["Use useState for the width", "Subscribe in useEffect with a cleanup", "Choose the correct dependency array"],
      hints: ["The effect reads no props or state.", "Return a function that calls removeEventListener with the same handler reference."],
      checklist: [
        "The handler is defined inside the effect so the same reference is added and removed",
        "The dependency array is `[]` because the effect reads no reactive values",
        "The cleanup calls `window.removeEventListener(\"resize\", handler)`",
        "The initial state reads `window.innerWidth` (or uses a lazy initialiser) so the first render is correct",
      ],
      solution: `import { useEffect, useState } from "react";

export function WindowWidth() {
  const [width, setWidth] = useState(() => window.innerWidth);

  useEffect(() => {
    function handleResize() {
      setWidth(window.innerWidth);
    }
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  return <p>Window width: {width}px</p>;
}`,
      explanation: "In Strict Mode the effect runs setup → cleanup → setup, so exactly one listener remains. Later in this course you will see that `useSyncExternalStore` is an even better fit for subscribing to browser state like this.",
    },
  ],

  quiz: [
    {
      id: "q-order",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "In production, what is logged when this component mounts?",
      code: { language: "tsx", code: `function App() {\n  console.log("render");\n  useEffect(() => {\n    console.log("effect");\n    return () => console.log("cleanup");\n  }, []);\n  return <p>Hi</p>;\n}` },
      options: ["render, effect", "effect, render", "render, effect, cleanup, effect", "render only"],
      answer: 0,
      optionNotes: [null, "Effects run after rendering and committing, never before.", "That is the Strict Mode development behaviour, not production.", "Effects with `[]` run once after mount."],
      explanation: "The component function runs first (render), React commits the DOM, and then the passive effect runs.",
    },
    {
      id: "q-no-array",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "How often does `useEffect(fn)` (no second argument) run?",
      options: ["Once after mount", "After every commit of the component", "Only when props change", "Never"],
      answer: 1,
      explanation: "Without a dependency array React cannot tell what the effect depends on, so it runs after every commit.",
    },
    {
      id: "q-object-dep",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Why does this effect reconnect on every keystroke in an unrelated input?",
      code: { language: "tsx", code: `const options = { roomId };\nuseEffect(() => {\n  const c = createConnection(options);\n  c.connect();\n  return () => c.disconnect();\n}, [options]);` },
      options: [
        "roomId changes on every keystroke",
        "`options` is a new object on every render, so Object.is reports a change",
        "Effects always re-run when any state changes",
        "createConnection is asynchronous",
      ],
      answer: 1,
      explanation: "Typing re-renders the component, which creates a new `options` object. Dependencies are compared by identity, so the effect runs again. Create the object inside the effect and depend on `roomId`.",
    },
    {
      id: "q-cleanup-values",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "`roomId` changes from \"a\" to \"b\". What is logged by the effect below (after the change)?",
      code: { language: "tsx", code: `useEffect(() => {\n  console.log("connect " + roomId);\n  return () => console.log("disconnect " + roomId);\n}, [roomId]);` },
      options: ["disconnect b, connect b", "disconnect a, connect b", "connect b, disconnect a", "connect b"],
      answer: 1,
      explanation: "The cleanup from the previous render runs first and closes over that render's `roomId` (\"a\"). Then the new setup runs with \"b\".",
    },
    {
      id: "q-strict",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "The extra setup → cleanup → setup cycle in Strict Mode also happens in production builds.",
      answer: false,
      explanation: "It is development-only. It exists to reveal effects whose cleanup is missing or incomplete.",
    },
    {
      id: "q-layout",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "Which tasks are good fits for `useLayoutEffect` rather than `useEffect`? (Select all that apply)",
      options: [
        "Measuring an element's size to position a tooltip without flicker",
        "Fetching data from an API",
        "Scrolling a list to a position before the user sees it",
        "Sending an analytics page view",
      ],
      answers: [0, 2],
      explanation: "Layout effects run before paint, which matters only when the result must be visible in the very first frame. Network requests and analytics should not block painting.",
    },
  ],

  recap: [
    "Effects synchronise a component with something outside React; rendering itself must stay pure.",
    "Effects run after commit; `useLayoutEffect` runs before paint and should be used only to avoid flicker.",
    "Dependencies are compared with `Object.is`: none = every commit, `[]` = mount only, `[a, b]` = when a or b changes.",
    "Cleanup runs before the next setup (with old values) and on unmount; it must undo the setup.",
    "Strict Mode in development runs setup → cleanup → setup to expose missing cleanups.",
    "Never lie about dependencies; restructure code so the effect reads fewer reactive values.",
  ],

  flashcards: [
    { id: "fc-effect", kind: "definition", front: "What is an effect in React?", back: "Code that synchronises a component with an external system, run by React **after commit** via `useEffect`." },
    { id: "fc-deps", kind: "concept", front: "What do `fn`, `fn, []`, `fn, [a]` mean for useEffect?", back: "Every commit; only after mount; after mount and whenever `a` changes by `Object.is`." },
    { id: "fc-cleanup", kind: "concept", front: "When does an effect's cleanup run?", back: "Before the effect re-runs (with the previous render's values) and when the component unmounts." },
    { id: "fc-strict", kind: "interview", front: "Why does my effect run twice in development?", back: "Strict Mode mounts, unmounts and remounts to verify your cleanup. Fix the cleanup; production runs it once." },
    { id: "fc-async", kind: "mistake", front: "Why can't the effect function be `async`?", back: "It would return a promise, but React expects nothing or a cleanup function. Call an inner async function instead." },
  ],

  references: [
    { label: "react.dev: useEffect", url: "https://react.dev/reference/react/useEffect" },
    { label: "react.dev: Synchronizing with Effects", url: "https://react.dev/learn/synchronizing-with-effects" },
    { label: "react.dev: Lifecycle of Reactive Effects", url: "https://react.dev/learn/lifecycle-of-reactive-effects" },
    { label: "react.dev: useLayoutEffect", url: "https://react.dev/reference/react/useLayoutEffect" },
    { label: "MDN: Object.is()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/is" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: useEffect patterns and pitfalls                                   */
/* -------------------------------------------------------------------------- */

const useEffectPatterns: Lesson = {
  slug: "useeffect-patterns-and-pitfalls",
  title: "Effect Patterns and Pitfalls: Races, Stale Closures and When Not to Use an Effect",
  level: "intermediate",
  minutes: 40,
  summary: "Fetch data without race conditions, recognise effects you do not need, fix stale closures and infinite loops, and separate non-reactive logic with useEffectEvent.",
  objectives: [
    "Fetch data in an effect without race conditions using an ignore flag or AbortController",
    "Replace unnecessary effects with derived values, event handlers or a key",
    "Diagnose stale closures and fix them without lying about dependencies",
    "Break effect → setState → effect infinite loops",
    "Use useEffectEvent for logic that should read the latest values without re-triggering the effect",
  ],
  keyConcepts: ["Race condition", "Ignore flag", "AbortController", "Derived state", "Stale closure", "Updater function", "useEffectEvent", "exhaustive-deps"],

  what: `The previous lesson explained *how* effects run. This lesson is about *using them well*. Most effect bugs fall into a small number of patterns:

- **Race conditions**: an older, slower request finishes after a newer one and overwrites the correct data.
- **Unnecessary effects**: using an effect to compute something that could be calculated during render, or to respond to something that is really a user event.
- **Stale closures**: an effect or callback keeps using values from the render in which it was created.
- **Infinite loops**: an effect sets state that changes its own dependencies.
- **Mixing reactive and non-reactive logic**: wanting to read a value inside an effect without reconnecting when it changes. React 19.2 added \`useEffectEvent\` for exactly this.`,

  why: `These bugs are common in production because they are invisible in a quick demo: the network is fast locally, users don't type quickly, components stay mounted. In the real world:

- A search box shows results for "re" while the input says "react", because the "re" request was slower.
- A dashboard silently stops updating because an interval captured the first render's state.
- A page hammers an API with thousands of requests because an object dependency changes every render.
- An effect that copies props into state causes an extra render and briefly shows stale UI.

Knowing the patterns lets you fix them structurally rather than by adding flags and \`eslint-disable\` comments.`,

  how: `Every render creates fresh closures. An effect's setup and cleanup capture **that render's** props and state. Most fixes follow from that fact:

1. **Races**: the cleanup of the previous effect runs before the next one starts, so the cleanup can mark the previous request as outdated (\`ignore = true\`) or cancel it (\`controller.abort()\`).
2. **Stale closures**: if a long-lived callback needs the *latest* state, either list the value as a dependency (so the effect is re-created), use an **updater function** (\`setCount(c => c + 1)\`) so React supplies the latest value, or read it from an **Effect Event**, which always sees the latest render.
3. **Unnecessary effects**: if a value can be computed from props/state, compute it during render; if something happens *because the user did X*, do it in the event handler for X.
4. **Loops**: an effect that sets state must not depend on a value that the state update recreates.`,

  subtopics: [
    {
      title: "Data fetching without race conditions",
      body: `When the dependency changes quickly, several requests are in flight at once and can resolve in any order. The effect's cleanup runs before the next setup, so it can invalidate the previous request:

- An **ignore flag** (\`let ignore = false\`; cleanup sets it to \`true\`) drops stale responses.
- An **\`AbortController\`** additionally cancels the network request, saving bandwidth. \`fetch\` rejects with an \`AbortError\`, which you should ignore.

In production, prefer a data library (TanStack Query, SWR) or your framework's data fetching (React Server Components, route loaders). They add caching, deduplication and retry on top of race safety. Part B of this course covers TanStack Query and API integration.`,
      code: {
        language: "tsx",
        code: `useEffect(() => {
  const controller = new AbortController();
  fetch("/api/search?q=" + encodeURIComponent(query), { signal: controller.signal })
    .then((r) => r.json())
    .then(setResults)
    .catch((err) => {
      if (err.name !== "AbortError") setError(err);
    });
  return () => controller.abort();
}, [query]);`,
      },
    },
    {
      title: "You might not need an effect",
      body: `Effects are an escape hatch. Before writing one, check these replacements:

| Situation | Instead of an effect |
|---|---|
| Value computed from props/state (filtered list, full name) | Compute it during render (wrap in \`useMemo\` only if it's expensive) |
| Something happens because the user clicked/submitted | Put it in the event handler |
| Reset all state when a prop (e.g. \`userId\`) changes | Render the component with \`key={userId}\` |
| Adjust part of the state when a prop changes | Store the previous prop and adjust during render, or better, derive it |
| Notify the parent about a state change | Call the parent's callback in the same event handler |
| Subscribe to an external store | \`useSyncExternalStore\` |

Each unnecessary effect costs an extra render pass (render with stale value → effect → setState → render again) and introduces ordering bugs.`,
    },
    {
      title: "Stale closures",
      body: `A closure captures variables from the render that created it. An effect with \`[]\` dependencies is created once, so a \`setInterval\` callback inside it sees the **first render's** \`count\` forever: \`setCount(count + 1)\` keeps setting 0 + 1.

Fixes, in order of preference:

1. **Updater function**: \`setCount(c => c + 1)\`. React passes the latest state, so the effect no longer reads \`count\`.
2. **List the dependency**: the effect is re-created with fresh values (for an interval that means clearing and restarting it).
3. **Effect Event**: move the read into a \`useEffectEvent\` function, which always sees the latest props and state.
4. **A ref** that you update in an effect: the pre-19.2 workaround that Effect Events replace.`,
    },
    {
      title: "useEffectEvent: separating events from effects",
      body: `Some logic inside an effect is **reactive** (should re-sync when it changes, like \`roomId\`) and some is **non-reactive** (should use the latest value but not cause re-sync, like \`theme\` for a "connected" notification).

\`useEffectEvent\` (stable since **React 19.2**; previously \`experimental_useEffectEvent\`) wraps the non-reactive part. The returned function always reads the latest render's values and is **not** a dependency.

Rules: call Effect Events only from inside effects (not during render, not passed to other components), and do not list them in dependency arrays. The \`eslint-plugin-react-hooks\` linter understands them.`,
      code: {
        language: "tsx",
        code: `const onConnected = useEffectEvent(() => {
  showNotification("Connected!", theme); // always the latest theme
});

useEffect(() => {
  const c = createConnection(serverUrl, roomId);
  c.on("connected", () => onConnected());
  c.connect();
  return () => c.disconnect();
}, [serverUrl, roomId]); // theme is NOT a dependency`,
      },
    },
    {
      title: "Infinite loops and unstable dependencies",
      body: `Two classic loops:

- **No dependency array + setState**: render → effect → setState → render → effect … forever.
- **Object/array/function dependency recreated every render**: the effect runs each render and its \`setState\` triggers another render.

React bails out of re-rendering when the new state is \`Object.is\`-equal to the old one, so setting the *same primitive* stops the loop, but setting a new object or array never does. Fix the dependency (move creation inside the effect, depend on primitives, \`useMemo\`) or remove the effect entirely if the value is derived.`,
    },
  ],

  syntax: {
    body: "The two race-safe shapes for an effect that loads data:",
    code: {
      language: "tsx",
      code: `// 1. Ignore flag
useEffect(() => {
  let ignore = false;
  fetchUser(userId).then((user) => {
    if (!ignore) setUser(user);
  });
  return () => {
    ignore = true;
  };
}, [userId]);

// 2. AbortController (also cancels the request)
useEffect(() => {
  const controller = new AbortController();
  fetchUser(userId, { signal: controller.signal }).then(setUser, () => {});
  return () => controller.abort();
}, [userId]);`,
    },
  },

  examples: [
    {
      id: "race-condition",
      title: "A search race condition, with and without an ignore flag",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function fakeSearch(query, delayMs) {
  return new Promise((resolve) => setTimeout(() => resolve("results for " + query), delayMs));
}

// Simulates two renders of an effect with [query] deps.
async function run(withIgnoreFlag) {
  let shown = "(nothing)";
  let cleanup = null;

  function effect(query, delayMs) {
    let ignore = false;
    fakeSearch(query, delayMs).then((result) => {
      if (withIgnoreFlag && ignore) return;
      shown = result;
    });
    return () => {
      ignore = true;
    };
  }

  cleanup = effect("re", 60);    // user typed "re": slow response
  cleanup();                      // query changes: React runs the cleanup...
  cleanup = effect("react", 10); // ...then the new setup: fast response

  await new Promise((r) => setTimeout(r, 100));
  console.log((withIgnoreFlag ? "with ignore:    " : "without ignore: ") + shown);
}

await run(false);
await run(true);`,
      expectedOutput: `without ignore: results for re
with ignore:    results for react`,
      explanation: "Without the flag, the slow \"re\" response arrives last and overwrites the correct \"react\" results. With it, the cleanup that ran when the query changed marked the \"re\" request as stale, so its result is dropped. The same idea is what AbortController adds at the network level.",
    },
    {
      id: "stale-interval",
      title: "A stale closure inside an interval",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// A tiny state store standing in for useState
function createState(initial) {
  let value = initial;
  return {
    read: () => value,
    set: (next) => {
      value = typeof next === "function" ? next(value) : next;
    },
  };
}

// Each "render" captures the current state in a closure, like a component.
function renderCounter(state) {
  const count = state.read();
  return {
    staleTick: () => state.set(count + 1),           // reads the captured count
    freshTick: () => state.set((c) => c + 1),        // asks React for the latest
  };
}

const a = createState(0);
const firstRenderA = renderCounter(a); // effect with [] keeps this closure forever
firstRenderA.staleTick();
firstRenderA.staleTick();
firstRenderA.staleTick();
console.log("count + 1 three times:", a.read());

const b = createState(0);
const firstRenderB = renderCounter(b);
firstRenderB.freshTick();
firstRenderB.freshTick();
firstRenderB.freshTick();
console.log("c => c + 1 three times:", b.read());`,
      expectedOutput: `count + 1 three times: 1
c => c + 1 three times: 3`,
      explanation: "The closure from the first render always sees `count === 0`, so each tick sets 0 + 1. The updater form does not read `count` from the closure; the store passes in the latest value. This is exactly the behaviour of `setInterval(() => setCount(count + 1), 1000)` inside `useEffect(..., [])`.",
    },
    {
      id: "derived-instead-of-effect",
      title: "Removing an unnecessary effect",
      level: "intermediate",
      language: "tsx",
      code: `// Before: state + effect to mirror derived data (an extra render and a stale frame)
function TodoListBefore({ todos, filter }: { todos: Todo[]; filter: Filter }) {
  const [visible, setVisible] = useState<Todo[]>([]);
  useEffect(() => {
    setVisible(todos.filter((t) => matches(t, filter)));
  }, [todos, filter]);
  return <List items={visible} />;
}

// After: compute during render
function TodoList({ todos, filter }: { todos: Todo[]; filter: Filter }) {
  const visible = todos.filter((t) => matches(t, filter));
  return <List items={visible} />;
}

// Reset all state when the profile changes: use a key, not an effect
function ProfilePage({ userId }: { userId: string }) {
  return <Profile key={userId} userId={userId} />;
}`,
      explanation: "The first version renders once with an empty or stale `visible`, runs the effect, then renders again. The second computes the value in the same render. Passing `key={userId}` tells React the profile for a different user is a different component instance, so all of its state resets without any effect.",
    },
    {
      id: "use-effect-event-tsx",
      title: "Advanced: reading the latest value with useEffectEvent",
      level: "advanced",
      language: "tsx",
      code: `import { useEffect, useEffectEvent, useState } from "react";

export function Ticker({ step }: { step: number }) {
  const [count, setCount] = useState(0);

  // Non-reactive: should use the latest step without restarting the interval
  const onTick = useEffectEvent(() => {
    setCount((c) => c + step);
  });

  useEffect(() => {
    const id = setInterval(() => onTick(), 1000);
    return () => clearInterval(id);
  }, []); // the interval is set up once; onTick is not a dependency

  return <p>{count}</p>;
}`,
      explanation: "Before React 19.2 you would either restart the interval every time `step` changed (listing it as a dependency) or keep `step` in a ref. `useEffectEvent` gives a function whose identity you don't depend on and which always sees the current render's `step`.",
    },
  ],

  visualization: {
    id: "react-stale-closure",
    caption: "Start the interval and then click increment. The stale version keeps reading the value captured by the first render, while the updater version reads the latest state. Watch which render each closure belongs to.",
  },

  internals: `### Why closures go stale

A function component is called again on every render, so every local variable (\`count\`, \`props\`, handlers) is a **new binding per render**. React stores the effect's setup function from the render in which it was *scheduled*. If the deps didn't change, React keeps the **old** effect object, including the old closure. Nothing updates the variables inside it, because they belong to a call frame that has already returned.

### How the updater form avoids it

\`setCount(c => c + 1)\` enqueues the function itself on the hook's update queue. During the next render React processes the queue in order, passing each updater the result of the previous one. The function never reads closure state, so it cannot be stale.

### How useEffectEvent works

React stores the latest version of the event function's implementation on each commit (during the layout phase, before passive effects run) and returns a stable wrapper. When the effect calls the wrapper, it forwards to the latest implementation, so it sees the latest props and state. That is also why it throws if called during render: during render the "latest" implementation for the current render isn't committed yet.

### Bail-out on equal state

When you call a setter with a value that is \`Object.is\`-equal to the current state, React may skip re-rendering the component (it might still render it once before bailing out). This is why \`setX(5)\` inside an effect eventually stabilises, but \`setX({ ...x })\` or \`setItems([...])\` never does.`,

  mistakes: [
    {
      title: "Ignoring out-of-order responses",
      explanation: "Any effect that writes async results into state needs an ignore flag or abort, otherwise a slow old response can overwrite a newer one.",
      wrong: { language: "tsx", code: `useEffect(() => {\n  fetchResults(query).then(setResults);\n}, [query]);` },
      right: { language: "tsx", code: `useEffect(() => {\n  let ignore = false;\n  fetchResults(query).then((r) => {\n    if (!ignore) setResults(r);\n  });\n  return () => { ignore = true; };\n}, [query]);` },
    },
    {
      title: "Mirroring props into state with an effect",
      explanation: "Copying props into state causes an extra render with stale UI and drifts out of sync. Derive the value instead.",
      wrong: { language: "tsx", code: `const [fullName, setFullName] = useState("");\nuseEffect(() => {\n  setFullName(first + " " + last);\n}, [first, last]);` },
      right: { language: "tsx", code: `const fullName = first + " " + last;` },
    },
    {
      title: "Reading state from a long-lived closure",
      explanation: "An interval or subscription set up once captures the initial state. Use the updater form or an Effect Event.",
      wrong: { language: "tsx", code: `useEffect(() => {\n  const id = setInterval(() => setCount(count + 1), 1000);\n  return () => clearInterval(id);\n}, []); // stuck at 1` },
      right: { language: "tsx", code: `useEffect(() => {\n  const id = setInterval(() => setCount((c) => c + 1), 1000);\n  return () => clearInterval(id);\n}, []);` },
    },
  ],

  bestPractices: [
    "Ask \"is this caused by rendering or by a specific user action?\" Rendering → effect; user action → event handler.",
    "Compute derived values during render; reset a subtree's state with `key` instead of effects.",
    "Make every async effect race-safe with an ignore flag or `AbortController`.",
    "Prefer the updater form of setters inside long-lived callbacks so they never read stale state.",
    "Use `useEffectEvent` (React 19.2+) for non-reactive logic instead of omitting dependencies or storing values in refs.",
    "Treat a lint warning from `exhaustive-deps` as a design signal, not noise to suppress.",
  ],

  interview: [
    {
      question: "What is a stale closure in React and how do you fix one?",
      answer: "A function created during one render captures that render's props and state. If it outlives the render (an interval, subscription or memoised callback with missing deps), it keeps using old values. Fixes: use updater functions so you don't read state, include the value in the dependency array so the closure is re-created, use useEffectEvent for non-reactive reads, or (historically) read from a ref.",
      level: "intermediate",
    },
    {
      question: "How do you avoid race conditions when fetching data in useEffect?",
      answer: "Use the cleanup function: either set a local `ignore` flag that prevents setting state from stale responses, or abort the request with AbortController. The cleanup of the previous effect runs before the next effect starts, so the previous request is always invalidated. In real apps a data library or framework loader handles this plus caching.",
      level: "intermediate",
    },
    {
      question: "Give three examples of effects you should remove.",
      answer: "1) Computing derived state (filtering a list, formatting a name): compute during render. 2) Running logic in response to a user event (POST on submit): put it in the handler. 3) Resetting state when a prop changes: render with a `key` so React remounts. Also notifying parents of state changes and chaining effects that set each other's state.",
      level: "intermediate",
    },
    {
      question: "What problem does useEffectEvent solve?",
      answer: "It separates non-reactive logic from an effect. Code inside an Effect Event always sees the latest props/state but does not need to be listed as a dependency, so changing those values doesn't re-run (re-synchronise) the effect. Example: showing a notification using the current theme when a chat connects, without reconnecting when the theme changes. It became stable in React 19.2.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "race-safe-loader",
      title: "Build a race-safe loader",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `createLatestLoader(load)`. It returns `{ request(arg), getResult() }`. `request` calls `load(arg)` (which returns a promise). When a promise resolves, its value must become the result **only if it belongs to the most recent request**; responses from older requests are ignored even if they arrive later. `getResult()` returns the current result (initially `null`).",
      requirements: ["Track which request is the latest", "Ignore stale responses", "Return the latest successful result"],
      input: "request('a') (slow), request('b') (fast)",
      expectedOutput: "getResult() === 'B' after both settle",
      starter: `function createLatestLoader(load) {
  let result = null;
  return {
    request(arg) {
      load(arg).then((value) => {
        result = value;
      });
    },
    getResult() {
      return result;
    },
  };
}
`,
      hints: [
        "Give each request an increasing id, or store a per-request `ignore` flag like an effect cleanup would.",
        "Keep `let latestId = 0`; in request do `const id = ++latestId`.",
        "In `.then`, only assign when `id === latestId`.",
      ],
      tests: [
        {
          description: "slow old request does not overwrite the newer one",
          call: "(async () => { const delays = { a: 40, b: 5 }; const l = createLatestLoader((q) => new Promise((r) => setTimeout(() => r(q.toUpperCase()), delays[q]))); l.request('a'); l.request('b'); await new Promise((r) => setTimeout(r, 80)); return l.getResult(); })()",
          expected: "B",
        },
        {
          description: "a single request sets the result",
          call: "(async () => { const l = createLatestLoader((q) => Promise.resolve(q + '!')); l.request('hi'); await new Promise((r) => setTimeout(r, 5)); return l.getResult(); })()",
          expected: "hi!",
        },
        {
          description: "initial result is null",
          call: "createLatestLoader(() => Promise.resolve(1)).getResult()",
          expected: null,
        },
        {
          description: "three overlapping requests keep only the last",
          call: "(async () => { const delays = { x: 30, y: 50, z: 10 }; const l = createLatestLoader((q) => new Promise((r) => setTimeout(() => r(q), delays[q]))); l.request('x'); l.request('y'); l.request('z'); await new Promise((r) => setTimeout(r, 90)); return l.getResult(); })()",
          expected: "z",
          hidden: true,
        },
      ],
      solution: `function createLatestLoader(load) {
  let result = null;
  let latestId = 0;
  return {
    request(arg) {
      const id = ++latestId;
      load(arg).then((value) => {
        if (id === latestId) result = value;
      });
    },
    getResult() {
      return result;
    },
  };
}`,
      explanation: "Each request remembers its own id. When a response arrives, it compares that id with the latest one, which is the same check the `ignore` flag performs in an effect: the effect's cleanup flips the flag exactly when a newer request starts.",
    },
    {
      kind: "code",
      id: "visible-todos",
      title: "Derive instead of syncing",
      difficulty: "easy",
      language: "javascript",
      prompt: "A component used an effect to keep `visibleTodos` and `remaining` in state. Replace it with a pure function `deriveTodoView(todos, filter)` that returns `{ visible, remaining }`. `filter` is `\"all\"`, `\"active\"` or `\"done\"`; `visible` is the list of matching task **titles**; `remaining` is the number of tasks not done (regardless of filter).",
      requirements: ["Pure function, no mutation of the input", "Support all three filters", "remaining ignores the filter"],
      input: "deriveTodoView([{ title: 'a', done: true }, { title: 'b', done: false }], 'active')",
      expectedOutput: "{ visible: ['b'], remaining: 1 }",
      starter: `function deriveTodoView(todos, filter) {
  return { visible: [], remaining: 0 };
}
`,
      hints: ["Use `filter` for the list and a second `filter(...).length` for remaining.", "Map the filtered todos to `t.title`."],
      tests: [
        { description: "active filter", call: "deriveTodoView([{ title: 'a', done: true }, { title: 'b', done: false }], 'active')", expected: { visible: ["b"], remaining: 1 } },
        { description: "done filter", call: "deriveTodoView([{ title: 'a', done: true }, { title: 'b', done: false }], 'done')", expected: { visible: ["a"], remaining: 1 } },
        { description: "all filter", call: "deriveTodoView([{ title: 'a', done: false }, { title: 'b', done: false }], 'all')", expected: { visible: ["a", "b"], remaining: 2 } },
        { description: "empty list", call: "deriveTodoView([], 'all')", expected: { visible: [], remaining: 0 }, hidden: true },
      ],
      solution: `function deriveTodoView(todos, filter) {
  const visible = todos
    .filter((t) => filter === "all" || (filter === "done" ? t.done : !t.done))
    .map((t) => t.title);
  const remaining = todos.filter((t) => !t.done).length;
  return { visible, remaining };
}`,
      explanation: "In the component this becomes `const { visible, remaining } = deriveTodoView(todos, filter)` during render. No state, no effect, no extra render, and it can never be out of sync. If profiling shows it is expensive, wrap it in `useMemo`.",
    },
    {
      kind: "self-check",
      id: "connected-notification",
      title: "Split reactive and non-reactive logic",
      difficulty: "hard",
      language: "tsx",
      prompt: "A `ChatRoom({ roomId, theme })` connects to `roomId` and shows `showNotification(\"Connected!\", theme)` when connected. Currently `theme` is a dependency, so switching dark mode reconnects the chat. Rewrite it so changing the theme never reconnects but the notification always uses the current theme.",
      requirements: ["Use useEffectEvent", "Keep the dependency array honest", "Clean up the connection"],
      hints: ["Which value should cause re-synchronisation? Only roomId.", "Wrap the notification call in `useEffectEvent` and call it from the connection's 'connected' handler."],
      checklist: [
        "`const onConnected = useEffectEvent(() => showNotification(\"Connected!\", theme))` is declared in the component body",
        "The effect's dependency array is `[roomId]` and does not include `theme` or `onConnected`",
        "The effect calls `onConnected()` from inside the connection's callback",
        "The cleanup disconnects",
        "No `eslint-disable` comment is used",
      ],
      solution: `import { useEffect, useEffectEvent } from "react";

export function ChatRoom({ roomId, theme }: { roomId: string; theme: "light" | "dark" }) {
  const onConnected = useEffectEvent(() => {
    showNotification("Connected!", theme);
  });

  useEffect(() => {
    const connection = createConnection(roomId);
    connection.on("connected", () => onConnected());
    connection.connect();
    return () => connection.disconnect();
  }, [roomId]);

  return <h1>Welcome to {roomId}</h1>;
}`,
      explanation: "`roomId` is reactive: a different room needs a different connection. `theme` only affects *how* an event is presented, so it belongs in an Effect Event. The effect stays honest about what it synchronises with.",
    },
  ],

  quiz: [
    {
      id: "q-race",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A user types \"re\" then \"react\". Results for \"re\" are displayed even though the input says \"react\". What is the most likely cause?",
      options: [
        "The effect has no dependency array",
        "The \"re\" response arrived after the \"react\" response and the effect has no ignore/abort cleanup",
        "React batches the two state updates",
        "The input is uncontrolled",
      ],
      answer: 1,
      explanation: "Without invalidating the previous request in the cleanup, whichever response arrives last wins.",
    },
    {
      id: "q-stale-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does the counter show after 5 seconds?",
      code: { language: "tsx", code: `const [count, setCount] = useState(0);\nuseEffect(() => {\n  const id = setInterval(() => setCount(count + 1), 1000);\n  return () => clearInterval(id);\n}, []);` },
      options: ["5", "1", "0", "It keeps increasing forever"],
      answer: 1,
      explanation: "The interval callback captured `count === 0` from the first render, so every tick sets 1. React bails out after the value stops changing.",
    },
    {
      id: "q-derived",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "If a value can be computed from props and state, you should store it in state and keep it in sync with an effect.",
      answer: false,
      explanation: "Compute it during render. An effect adds an extra render and a window where the UI shows stale data.",
    },
    {
      id: "q-reset-key",
      format: "single",
      category: "completion",
      difficulty: "medium",
      prompt: "What is the simplest way to reset all state in `<Profile userId={id} />` when `id` changes?",
      options: ["An effect that calls every setter", "Pass `key={id}`", "Wrap it in `memo`", "Call `forceUpdate`"],
      answer: 1,
      explanation: "A different key makes React treat it as a different component instance, so its state is discarded and initialised fresh.",
    },
    {
      id: "q-effect-event",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which statements about `useEffectEvent` are true? (Select all that apply)",
      options: [
        "The function it returns always sees the latest props and state",
        "It must be listed in the effect's dependency array",
        "It should only be called from inside effects",
        "It is a replacement for useCallback in event handlers passed to children",
      ],
      answers: [0, 2],
      optionNotes: [null, "Effect Events are intentionally excluded from dependencies.", null, "It must not be passed to other components or called during render."],
      explanation: "Effect Events extract non-reactive logic from effects: they read the latest values and are not dependencies. They are not general-purpose stable callbacks.",
    },
    {
      id: "q-loop",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "Why does this cause an infinite render loop?",
      code: { language: "tsx", code: `const [items, setItems] = useState<Item[]>([]);\nuseEffect(() => {\n  setItems(data.filter((d) => d.visible));\n});` },
      options: [
        "filter is asynchronous",
        "There is no dependency array, and filter returns a new array, so state always changes and the effect always re-runs",
        "useState cannot store arrays",
        "Effects cannot call setters",
      ],
      answer: 1,
      explanation: "Every commit runs the effect, which sets a new array identity, which triggers another render and commit. Derive `items` during render instead.",
    },
  ],

  recap: [
    "Make async effects race-safe: the cleanup sets an ignore flag or aborts the request.",
    "Derived data belongs in render; user-caused logic belongs in event handlers; reset state with `key`.",
    "Closures capture one render's values; long-lived callbacks need updater functions, honest deps or Effect Events.",
    "Effects that set state with new objects on every run cause infinite loops.",
    "`useEffectEvent` (React 19.2) reads the latest values without being a dependency.",
    "The exhaustive-deps lint rule is a design aid: fix the structure, don't silence it.",
  ],

  flashcards: [
    { id: "fc-race", kind: "concept", front: "How does the ignore-flag pattern prevent races?", back: "Each effect run has its own `ignore` variable; the cleanup (run before the next setup) sets it to true, so stale responses are dropped." },
    { id: "fc-stale", kind: "definition", front: "Stale closure", back: "A function that keeps reading props/state from the render that created it after newer renders have happened." },
    { id: "fc-updater", kind: "syntax", front: "How do you increment state from an interval without depending on it?", back: "`setCount((c) => c + 1)`: React passes the latest value." },
    { id: "fc-no-effect", kind: "mistake", front: "Should you use an effect to compute `fullName` from `first` and `last`?", back: "No. Compute it during render: `const fullName = first + \" \" + last`." },
    { id: "fc-effect-event", kind: "interview", front: "When would you use `useEffectEvent`?", back: "When an effect needs the latest value of something that should not cause it to re-synchronise (e.g. theme, analytics context)." },
  ],

  references: [
    { label: "react.dev: You Might Not Need an Effect", url: "https://react.dev/learn/you-might-not-need-an-effect" },
    { label: "react.dev: Separating Events from Effects", url: "https://react.dev/learn/separating-events-from-effects" },
    { label: "react.dev: Removing Effect Dependencies", url: "https://react.dev/learn/removing-effect-dependencies" },
    { label: "react.dev: useEffectEvent", url: "https://react.dev/reference/react/useEffectEvent" },
    { label: "MDN: AbortController", url: "https://developer.mozilla.org/en-US/docs/Web/API/AbortController" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 3: useRef                                                            */
/* -------------------------------------------------------------------------- */

const useRefLesson: Lesson = {
  slug: "useref",
  title: "useRef: Mutable Values and DOM Access",
  level: "intermediate",
  minutes: 35,
  summary: "Store values that survive renders without causing them, access DOM nodes, pass refs as props in React 19, and use callback refs and useImperativeHandle.",
  objectives: [
    "Explain how a ref differs from state and when to use each",
    "Access and manipulate DOM nodes safely through refs",
    "Pass refs to your own components using React 19's ref-as-a-prop (and recognise legacy forwardRef)",
    "Use callback refs, including React 19 ref cleanup functions",
    "Expose a limited imperative API with useImperativeHandle",
  ],
  keyConcepts: ["Ref object", "ref.current", "Refs vs state", "DOM refs", "Ref as a prop", "forwardRef (legacy)", "Callback refs", "Ref cleanup", "useImperativeHandle"],

  what: `\`useRef(initialValue)\` returns a plain object \`{ current: initialValue }\` that **React keeps the same across every render** of that component. You can read and write \`ref.current\` freely; **changing it does not re-render** the component.

Refs have two jobs:

1. **Remember a value** that isn't needed for rendering: an interval id, a WebSocket, the previous value of a prop, whether a request is in flight.
2. **Hold a DOM node** (or a component's imperative handle). When you pass \`ref={myRef}\` to a JSX element, React sets \`myRef.current\` to the DOM element after it is mounted and back to \`null\` when it is removed.

Refs are React's **escape hatch** for stepping outside the declarative data flow.`,

  why: `Some things don't belong in state:

- **Timer and subscription ids**: you need them in the cleanup or a stop button, but displaying them makes no sense, and re-rendering on every assignment is wasteful.
- **Imperative browser APIs**: focusing an input, scrolling a list, playing a video, measuring an element, integrating with a non-React library (charts, maps, editors). These need the actual DOM node.
- **Mutable bookkeeping** that must survive renders but should not cause them: "has this analytics event already been sent?", "what was the last value?".

Using state for these causes extra renders; using a plain \`let\` variable in the component body loses the value on every render, because the function runs again.`,

  how: `On the first render, \`useRef\` creates \`{ current: initialValue }\` and stores it in the component's hook list. On every later render it returns **the same object**. Mutating \`current\` is just a JavaScript property assignment: React doesn't know about it, so nothing is scheduled.

For DOM refs, React assigns \`ref.current\` during the **commit** phase (layout sub-phase), after the DOM node is created and inserted and before \`useLayoutEffect\`/\`useEffect\` run. On unmount it sets it back to \`null\`. That's why refs are \`null\` during the first render and should only be read in effects and event handlers.

**State vs ref** in one sentence: state is a *snapshot* per render that triggers a re-render when set; a ref is a *single mutable box* shared by all renders that never triggers one.`,

  subtopics: [
    {
      title: "Refs vs state",
      body: `| | \`useState\` | \`useRef\` |
|---|---|---|
| Changing it re-renders? | Yes | No |
| Value during a render | Snapshot fixed for that render | Whatever was last written (mutable) |
| Read during render? | Yes, that's its purpose | Avoid (except lazy initialisation) |
| Typical use | Anything shown on screen | Ids, DOM nodes, instances, flags |

Rule of thumb: **if the value affects the JSX, it's state**. If it's only used inside event handlers or effects, it can be a ref.`,
    },
    {
      title: "Don't read or write ref.current during render",
      body: `React expects components to be pure. Reading \`ref.current\` in render makes output depend on a hidden mutable value that React can't track; writing it in render makes the component behave differently under Strict Mode double rendering and concurrent rendering (where a render may be discarded).

The one sanctioned exception is **lazy initialisation**:

\`\`\`tsx
const playerRef = useRef<VideoPlayer | null>(null);
if (playerRef.current === null) {
  playerRef.current = new VideoPlayer(); // created once, result is the same every render
}
\`\`\`

Everything else goes in event handlers or effects. The React Compiler (part B) relies on this rule.`,
    },
    {
      title: "Refs to DOM nodes",
      body: `Attach a ref object to a built-in element with the \`ref\` attribute. Use it for focus, selection, scrolling, media playback, measurement and third-party libraries. Prefer declarative props where they exist (\`value\`, \`checked\`, \`className\`); never use refs to change content that React also renders, or React and your code will fight over the DOM.

To manage a dynamic list of nodes, use a **ref callback** that stores each node in a \`Map\` keyed by item id, rather than calling \`useRef\` in a loop (which breaks the Rules of Hooks).`,
    },
    {
      title: "Ref as a prop (React 19) and the legacy forwardRef",
      body: `Since **React 19**, function components receive \`ref\` as a normal prop, so you can forward it to an inner element directly:

\`\`\`tsx
function TextInput({ ref, ...props }: React.ComponentProps<"input">) {
  return <input ref={ref} {...props} />;
}
\`\`\`

Before React 19, \`ref\` was stripped from props and you had to wrap the component in \`forwardRef((props, ref) => ...)\`. \`forwardRef\` still works in React 19 but is no longer needed and is planned for deprecation; a codemod migrates existing code. In React 19, \`element.ref\` access is deprecated as well because \`ref\` is now a regular prop.`,
    },
    {
      title: "Callback refs and ref cleanup",
      body: `Instead of a ref object, you can pass a **function**: React calls it with the DOM node when it is attached. Since **React 19**, a ref callback may **return a cleanup function**, which React calls when the node is detached, just like an effect:

\`\`\`tsx
<div ref={(node) => {
  const observer = new ResizeObserver(() => measure(node));
  observer.observe(node);
  return () => observer.disconnect();
}} />
\`\`\`

Before React 19, React called the callback with \`null\` on detach instead; that still happens if you don't return a cleanup. Note that an inline callback is a new function each render, so React detaches and re-attaches it on every render; wrap it in \`useCallback\` if setup is expensive. In Strict Mode development, React 19 also runs an extra attach → cleanup → attach cycle for ref callbacks.`,
    },
    {
      title: "useImperativeHandle: exposing a small API",
      body: `Sometimes a parent should be able to call \`focus()\` or \`scrollToBottom()\` on a child **without** getting full access to its DOM node. \`useImperativeHandle(ref, () => handle, deps)\` sets the parent's ref to an object you define. Keep these APIs tiny: if you can express something with props (\`isOpen\`), do that instead.`,
    },
  ],

  syntax: {
    body: "Ref objects, DOM refs and the React 19 ref prop:",
    code: {
      language: "tsx",
      code: `import { useRef } from "react";

function Search() {
  const inputRef = useRef<HTMLInputElement>(null); // DOM ref (null until mounted)
  const renders = useRef(0);                         // value ref

  function handleClick() {
    inputRef.current?.focus();   // read refs in event handlers / effects
    renders.current += 1;        // mutate freely: no re-render
  }

  return (
    <>
      <MyInput ref={inputRef} placeholder="Search" />
      <button onClick={handleClick}>Focus</button>
    </>
  );
}

// React 19: ref is a regular prop
function MyInput({ ref, ...rest }: React.ComponentProps<"input">) {
  return <input ref={ref} {...rest} />;
}`,
    },
  },

  examples: [
    {
      id: "ref-vs-state-runtime",
      title: "A mini hook runtime: refs persist, state re-renders",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A tiny model of how React stores hooks per component, by call order.
function createRuntime(component) {
  const slots = [];
  let index = 0;
  let renderCount = 0;
  let output;

  function useState(initial) {
    const i = index++;
    if (!(i in slots)) slots[i] = { value: initial };
    const slot = slots[i];
    const setState = (next) => {
      if (Object.is(next, slot.value)) return; // bail out
      slot.value = next;
      render();                                // state change → re-render
    };
    return [slot.value, setState];
  }

  function useRef(initial) {
    const i = index++;
    if (!(i in slots)) slots[i] = { current: initial };
    return slots[i];                           // same object every render
  }

  function render() {
    index = 0;
    renderCount++;
    output = component({ useState, useRef });
  }

  render();
  return { get: () => output, renders: () => renderCount };
}

const app = createRuntime(({ useState, useRef }) => {
  const [count, setCount] = useState(0);
  const clicks = useRef(0);
  return { count, setCount, clicks };
});

const firstRef = app.get().clicks;
app.get().clicks.current++;
app.get().clicks.current++;
console.log("renders after 2 ref writes:", app.renders());

app.get().setCount(app.get().count + 1);
console.log("renders after setState:", app.renders());
console.log("count:", app.get().count, "| ref:", app.get().clicks.current);
console.log("same ref object across renders:", app.get().clicks === firstRef);`,
      expectedOutput: `renders after 2 ref writes: 1
renders after setState: 2
count: 1 | ref: 2
same ref object across renders: true`,
      explanation: "Hooks are stored in slots indexed by call order (which is why hooks can't be called conditionally). `useRef` returns the stored object itself, so writes survive and are visible in the next render but don't schedule one. `useState` returns a snapshot value and a setter that triggers a render.",
    },
    {
      id: "use-previous",
      title: "Remembering the previous value",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Models usePrevious: a ref updated AFTER commit (in an effect),
// so during render it still holds the value from the last commit.
function createUsePrevious() {
  const ref = { current: undefined };
  return {
    render(value) {
      return ref.current;          // read: value from the previous commit
    },
    commit(value) {
      ref.current = value;          // effect: remember for next time
    },
  };
}

const prevPrice = createUsePrevious();
for (const price of [100, 120, 120, 90]) {
  const previous = prevPrice.render(price);
  let trend = "first";
  if (previous !== undefined) trend = price > previous ? "up" : price < previous ? "down" : "same";
  console.log(price, "previous:", previous, "trend:", trend);
  prevPrice.commit(price);
}`,
      expectedOutput: `100 previous: undefined trend: first
120 previous: 100 trend: up
120 previous: 120 trend: same
90 previous: 120 trend: down`,
      explanation: "The classic `usePrevious` hook writes the ref in `useEffect`, after the commit, so the value read during render belongs to the previous commit. Note that this reads a ref during render, which react.dev discourages; its recommended alternative is storing the previous value in state and updating it during render when it differs. The model shows why the timing matters either way.",
    },
    {
      id: "stopwatch-tsx",
      title: "Intermediate: a stopwatch storing the interval id in a ref",
      level: "intermediate",
      language: "tsx",
      code: `import { useRef, useState } from "react";

export function Stopwatch() {
  const [startTime, setStartTime] = useState<number | null>(null);
  const [now, setNow] = useState<number | null>(null);
  const intervalRef = useRef<number | null>(null);

  function handleStart() {
    if (intervalRef.current !== null) return; // already running
    setStartTime(Date.now());
    setNow(Date.now());
    intervalRef.current = window.setInterval(() => setNow(Date.now()), 10);
  }

  function handleStop() {
    if (intervalRef.current !== null) clearInterval(intervalRef.current);
    intervalRef.current = null;
  }

  const seconds = startTime !== null && now !== null ? (now - startTime) / 1000 : 0;

  return (
    <>
      <h1>{seconds.toFixed(2)}s</h1>
      <button onClick={handleStart}>Start</button>
      <button onClick={handleStop}>Stop</button>
    </>
  );
}`,
      explanation: "The displayed time is state because it appears on screen. The interval id is a ref: the stop handler needs it, but nothing renders it. A `let intervalId` in the component body would be reset to `undefined` on every render and the stop button would never work.",
    },
    {
      id: "imperative-handle-tsx",
      title: "Advanced: ref as a prop with useImperativeHandle and a callback ref",
      level: "advanced",
      language: "tsx",
      code: `import { useImperativeHandle, useRef } from "react";

export type VideoHandle = { play(): void; pause(): void };

// React 19: no forwardRef. The parent gets only { play, pause }.
export function Video({ src, ref }: { src: string; ref?: React.Ref<VideoHandle> }) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useImperativeHandle(ref, () => ({
    play: () => videoRef.current?.play(),
    pause: () => videoRef.current?.pause(),
  }), []);

  return (
    <video
      ref={(node) => {
        videoRef.current = node;
        // React 19: return a cleanup instead of handling a null call
        return () => {
          videoRef.current = null;
        };
      }}
      src={src}
    />
  );
}

// Pre-19 equivalent (still works, planned for deprecation):
// export const Video = forwardRef<VideoHandle, { src: string }>(function Video({ src }, ref) { ... });

export function Player() {
  const video = useRef<VideoHandle>(null);
  return (
    <>
      <Video ref={video} src="/intro.mp4" />
      <button onClick={() => video.current?.play()}>Play</button>
    </>
  );
}`,
      explanation: "`useImperativeHandle` sets the parent's ref to a deliberately small object, so the parent can't reach into the `<video>` element and change things React renders. The callback ref shows the React 19 cleanup form; for this simple case `ref={videoRef}` would be enough.",
    },
  ],

  visualization: {
    id: "react-render-tree",
    caption: "Trigger a state update and watch which components re-render. Then imagine mutating a ref instead: the tree stays still, because React is never told anything changed.",
  },

  internals: `### Ref objects

In React's source, \`useRef\` on mount is essentially:

\`\`\`js
const ref = { current: initialValue };
hook.memoizedState = ref;
return ref;
\`\`\`

and on update it returns \`hook.memoizedState\`. There is no queue and no comparison, which is why mutations are invisible to React. The object is genuinely mutable; React never copies or freezes it.

### Attaching DOM refs

During the **commit phase**, React detaches old refs and attaches new ones in the *layout* sub-phase: for an object ref it assigns \`ref.current = node\`; for a callback ref it calls it and (React 19) stores any returned cleanup. When the element unmounts or the ref changes, React runs the stored cleanup, or calls the callback with \`null\` / sets \`current = null\` if there is none. Because this happens before layout effects, \`useLayoutEffect\` can safely read DOM refs.

### Why ref changes in parent props still matter

If you pass a *new* callback function as \`ref\` on every render, React sees a different ref and detaches/re-attaches it each commit. Ref objects from \`useRef\` are stable, so this doesn't happen for them.

### React 19 changes recap

- Function components receive \`ref\` as a prop; \`forwardRef\` is unnecessary.
- Ref callbacks can return a cleanup function.
- TypeScript: \`useRef\` requires an argument, and \`RefObject.current\` is no longer readonly; implicit returns from ref callbacks are rejected by the types because they would now be interpreted as cleanups.`,

  mistakes: [
    {
      title: "Using a ref for something that should be displayed",
      explanation: "Changing a ref doesn't re-render, so the UI shows an outdated value until something else triggers a render.",
      wrong: { language: "tsx", code: `const count = useRef(0);\nreturn <button onClick={() => count.current++}>{count.current}</button>; // never updates` },
      right: { language: "tsx", code: `const [count, setCount] = useState(0);\nreturn <button onClick={() => setCount((c) => c + 1)}>{count}</button>;` },
    },
    {
      title: "Reading a DOM ref during render",
      explanation: "On the first render the DOM node doesn't exist yet, so `ref.current` is null. Read it in effects or event handlers.",
      wrong: { language: "tsx", code: `const ref = useRef<HTMLDivElement>(null);\nconst width = ref.current.offsetWidth; // TypeError on first render\nreturn <div ref={ref}>{width}</div>;` },
      right: { language: "tsx", code: `const ref = useRef<HTMLDivElement>(null);\nconst [width, setWidth] = useState(0);\nuseLayoutEffect(() => {\n  setWidth(ref.current!.offsetWidth);\n}, []);\nreturn <div ref={ref}>{width}</div>;` },
    },
    {
      title: "Implicitly returning from a ref callback in React 19",
      explanation: "An arrow function that implicitly returns an assignment now returns a value React may treat as a cleanup. Use a block body.",
      wrong: { language: "tsx", code: `<div ref={(node) => (instance = node)} />` },
      right: { language: "tsx", code: `<div ref={(node) => {\n  instance = node;\n}} />` },
    },
  ],

  bestPractices: [
    "Use state for anything rendered and refs for values only used in handlers and effects.",
    "Read and write `ref.current` in event handlers and effects, not during rendering (lazy initialisation excepted).",
    "In React 19 code, accept `ref` as a prop instead of wrapping components in `forwardRef`.",
    "Expose the smallest possible imperative API with `useImperativeHandle`; prefer props for anything declarative.",
    "Return a cleanup from ref callbacks that set up observers or listeners (React 19+).",
    "Never manually change DOM content that React also manages; use refs for focus, measurement and third-party integration.",
  ],

  interview: [
    {
      question: "What is the difference between useRef and useState?",
      answer: "Both persist across renders. Setting state schedules a re-render and the value is a per-render snapshot; mutating a ref's `current` changes a single shared mutable object and does not re-render. Use state for data shown in the UI and refs for ids, DOM nodes and bookkeeping used outside rendering.",
      level: "beginner",
    },
    {
      question: "When is ref.current populated for a DOM element, and why can't you read it during the first render?",
      answer: "React attaches refs during the commit phase after inserting the DOM node, before layout effects run. During the first render the node doesn't exist yet, so `current` is still the initial value (null). Read it in useLayoutEffect, useEffect or event handlers.",
      level: "intermediate",
    },
    {
      question: "How do you pass a ref through your own component in React 19, and how was it done before?",
      answer: "In React 19 function components receive `ref` as a regular prop and can pass it to a child element. Before React 19, `ref` was not part of props, so you wrapped the component in `forwardRef((props, ref) => ...)`. forwardRef still works but is planned for deprecation.",
      level: "intermediate",
    },
    {
      question: "What does useImperativeHandle do and when should you use it?",
      answer: "It customises the value exposed to a parent's ref, e.g. `{ focus, scrollToTop }` instead of the raw DOM node. Use it for imperative actions that are awkward as props (focus, play, scroll). It limits coupling: the parent can't mutate the child's DOM directly.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "interval-controller",
      title: "An idempotent interval controller",
      difficulty: "medium",
      language: "javascript",
      prompt: "Model the stopwatch's ref logic. Write `createIntervalController(startTimer, stopTimer)` returning `{ start(), stop(), isRunning() }`. `startTimer()` returns an id; `stopTimer(id)` cancels it. Store the id in a ref-like object `{ current: null }`. Calling `start()` while running must do nothing; calling `stop()` while stopped must do nothing.",
      requirements: ["Keep the id in an object with a `current` property", "start is idempotent while running", "stop is idempotent while stopped", "isRunning reflects the ref"],
      input: "start(); start(); stop(); stop(); start();",
      expectedOutput: "{ created: [1, 2], cleared: [1] }",
      starter: `function createIntervalController(startTimer, stopTimer) {
  const intervalRef = { current: null };
  return {
    start() {
      intervalRef.current = startTimer();
    },
    stop() {
      stopTimer(intervalRef.current);
    },
    isRunning() {
      return true;
    },
  };
}
`,
      hints: [
        "Check `intervalRef.current !== null` before starting.",
        "In stop, return early if `current` is null; otherwise stop it and reset `current` to null.",
      ],
      tests: [
        {
          description: "double start / double stop is safe",
          call: "(() => { const created = []; const cleared = []; let id = 0; const c = createIntervalController(() => { id++; created.push(id); return id; }, (x) => cleared.push(x)); c.start(); c.start(); c.stop(); c.stop(); c.start(); return { created, cleared }; })()",
          expected: { created: [1, 2], cleared: [1] },
        },
        {
          description: "isRunning reflects state",
          call: "(() => { const c = createIntervalController(() => 7, () => {}); const a = c.isRunning(); c.start(); const b = c.isRunning(); c.stop(); return [a, b, c.isRunning()]; })()",
          expected: [false, true, false],
        },
        {
          description: "stop before start never calls stopTimer",
          call: "(() => { let calls = 0; const c = createIntervalController(() => 1, () => { calls++; }); c.stop(); return calls; })()",
          expected: 0,
          hidden: true,
        },
      ],
      solution: `function createIntervalController(startTimer, stopTimer) {
  const intervalRef = { current: null };
  return {
    start() {
      if (intervalRef.current !== null) return;
      intervalRef.current = startTimer();
    },
    stop() {
      if (intervalRef.current === null) return;
      stopTimer(intervalRef.current);
      intervalRef.current = null;
    },
    isRunning() {
      return intervalRef.current !== null;
    },
  };
}`,
      explanation: "This is exactly the logic of a stopwatch component: the id lives in `useRef` so it survives renders without causing them, and guarding on `current` prevents leaked double intervals when the user clicks Start twice.",
    },
    {
      kind: "self-check",
      id: "migrate-forward-ref",
      title: "Migrate a forwardRef component to React 19",
      difficulty: "easy",
      language: "tsx",
      prompt: "Rewrite this component for React 19 without `forwardRef`, and expose only a `focus()` method to the parent.\n\n```tsx\nconst FancyInput = forwardRef<HTMLInputElement, { label: string }>(function FancyInput({ label }, ref) {\n  return <label>{label}<input ref={ref} /></label>;\n});\n```",
      requirements: ["Accept ref as a prop", "Use useImperativeHandle", "Keep the DOM node private"],
      hints: ["Destructure `ref` from props.", "Keep an internal `useRef<HTMLInputElement>(null)` and expose `{ focus }`."],
      checklist: [
        "The component is a plain function that destructures `{ label, ref }` from props",
        "An internal `inputRef` is attached to `<input>`",
        "`useImperativeHandle(ref, () => ({ focus: () => inputRef.current?.focus() }), [])` exposes only focus",
        "The prop type for `ref` is `React.Ref<{ focus(): void }>` (optional)",
      ],
      solution: `import { useImperativeHandle, useRef } from "react";

type FancyInputHandle = { focus(): void };

export function FancyInput({ label, ref }: { label: string; ref?: React.Ref<FancyInputHandle> }) {
  const inputRef = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => ({
    focus: () => inputRef.current?.focus(),
  }), []);
  return (
    <label>
      {label}
      <input ref={inputRef} />
    </label>
  );
}`,
      explanation: "React 19 passes `ref` like any other prop. The internal ref keeps the actual element private; the parent gets a deliberate, minimal API, which makes later refactors of the input's markup safe.",
    },
  ],

  quiz: [
    {
      id: "q-ref-render",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "The button is clicked 3 times. What does it display?",
      code: { language: "tsx", code: `function Counter() {\n  const count = useRef(0);\n  return <button onClick={() => { count.current += 1; }}>{count.current}</button>;\n}` },
      options: ["3", "0", "1", "It throws"],
      answer: 1,
      explanation: "Mutating a ref doesn't re-render, so the button keeps showing the value from the only render that happened: 0. The ref itself does hold 3.",
    },
    {
      id: "q-ref-null",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Why does `inputRef.current.focus()` throw when placed directly in the component body?",
      options: [
        "Refs only work in class components",
        "During render the DOM node hasn't been created/attached yet, so current is null",
        "focus() is asynchronous",
        "You must call useRef with the element",
      ],
      answer: 1,
      explanation: "React attaches refs during commit, after rendering. Move the call to an effect or event handler.",
    },
    {
      id: "q-forwardref",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "In React 19, a function component must be wrapped in `forwardRef` to receive a `ref` from its parent.",
      answer: false,
      explanation: "React 19 passes `ref` as a regular prop to function components. `forwardRef` is legacy and planned for deprecation.",
    },
    {
      id: "q-ref-uses",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which values are good candidates for `useRef` rather than `useState`? (Select all that apply)",
      options: [
        "A setInterval id used by a Stop button",
        "The text shown in a heading",
        "A third-party chart instance",
        "The list of items rendered in a table",
      ],
      answers: [0, 2],
      explanation: "Values used only by handlers/effects (ids, library instances) fit refs. Anything rendered must be state so the UI updates.",
    },
    {
      id: "q-callback-cleanup",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "In React 19, what happens when a ref callback returns a function?",
      options: [
        "React ignores the return value",
        "React calls the returned function when the element is detached, instead of calling the callback with null",
        "React calls it immediately after attaching",
        "It is a TypeScript error at runtime",
      ],
      answer: 1,
      explanation: "React 19 treats the return value of a ref callback as a cleanup, mirroring effects.",
    },
    {
      id: "q-imperative",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which hook customises the value a parent receives through a ref (e.g. exposing only `focus`)?",
      accepted: ["useImperativeHandle"],
      explanation: "`useImperativeHandle(ref, () => ({ focus }), deps)` replaces the default DOM node with your own handle object.",
    },
  ],

  recap: [
    "`useRef` returns the same `{ current }` object on every render; mutating it does not re-render.",
    "State is for what you render; refs are for ids, instances and DOM nodes used outside rendering.",
    "React fills DOM refs during commit and resets them to null on unmount; read them in handlers and effects.",
    "React 19 passes `ref` as a prop; `forwardRef` is legacy.",
    "React 19 ref callbacks can return a cleanup function.",
    "`useImperativeHandle` exposes a minimal imperative API instead of the raw DOM node.",
  ],

  flashcards: [
    { id: "fc-ref-def", kind: "definition", front: "What does `useRef(x)` return?", back: "A stable object `{ current: x }` that persists across renders; changing `current` doesn't trigger a render." },
    { id: "fc-ref-vs-state", kind: "concept", front: "State or ref for an interval id?", back: "Ref: it's used by handlers/cleanup, never rendered." },
    { id: "fc-ref-prop", kind: "syntax", front: "How does a React 19 component forward a ref?", back: "`function Input({ ref, ...props }) { return <input ref={ref} {...props} />; }`" },
    { id: "fc-ref-render", kind: "mistake", front: "Why not read `ref.current` during render?", back: "It isn't tracked by React (output may be stale/impure) and DOM refs are null before commit." },
    { id: "fc-imperative", kind: "interview", front: "Why use `useImperativeHandle`?", back: "To expose a small API (focus, play) to a parent while keeping the DOM node private." },
  ],

  references: [
    { label: "react.dev: useRef", url: "https://react.dev/reference/react/useRef" },
    { label: "react.dev: Manipulating the DOM with Refs", url: "https://react.dev/learn/manipulating-the-dom-with-refs" },
    { label: "react.dev: useImperativeHandle", url: "https://react.dev/reference/react/useImperativeHandle" },
    { label: "react.dev: React 19 release (ref as a prop, ref cleanup)", url: "https://react.dev/blog/2024/12/05/react-19" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                      */
/* -------------------------------------------------------------------------- */

const effectsAndRefs: Module = {
  slug: "effects-and-refs",
  title: "Effects and Refs: useEffect and useRef",
  level: "intermediate",
  introduction: `React components are pure functions of props and state, but real apps talk to the outside world: servers, timers, browser APIs and non-React libraries. This module covers React's two **escape hatches** for that. \`useEffect\` keeps a component synchronised with an external system, and \`useRef\` holds mutable values and DOM nodes that live outside the render cycle. You will learn the exact timing of effects, how dependency arrays are compared, how to avoid race conditions and stale closures, when an effect is the wrong tool, and how React 19 changed refs.`,
  objectives: [
    "Write effects that synchronise with external systems and clean up after themselves",
    "Predict when effects and cleanups run from the dependency array",
    "Fix race conditions, stale closures and infinite loops in effects",
    "Replace unnecessary effects with derived values, event handlers and keys",
    "Use refs for mutable values, DOM access and imperative child APIs in React 19",
  ],
  lessons: [useEffectFundamentals, useEffectPatterns, useRefLesson],
  quiz: [
    {
      id: "m-effect-purpose",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is the main purpose of `useEffect`?",
      options: [
        "To compute derived values from props",
        "To synchronise a component with a system outside React",
        "To handle button clicks",
        "To make rendering faster",
      ],
      answer: 1,
      explanation: "Effects are for synchronising with external systems. Derived values belong in render and user actions in event handlers.",
    },
    {
      id: "m-cleanup-order",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A component with `useEffect(() => { log(\"setup \" + id); return () => log(\"cleanup \" + id); }, [id])` renders with id 1, then 1, then 2, then unmounts. What is logged (production)?",
      options: [
        "setup 1, setup 1, setup 2",
        "setup 1, cleanup 1, setup 2, cleanup 2",
        "setup 1, cleanup 1, setup 1, cleanup 1, setup 2, cleanup 2",
        "setup 1, setup 2, cleanup 2",
      ],
      answer: 1,
      explanation: "The second render has the same deps, so the effect is skipped. Changing to 2 runs the old cleanup then the new setup. Unmount runs the final cleanup.",
    },
    {
      id: "m-ref-rerender",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Assigning to `ref.current` schedules a re-render.",
      answer: false,
      explanation: "Refs are plain mutable objects; React isn't notified of changes.",
    },
    {
      id: "m-stale",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "An effect with `[]` deps subscribes to a socket and logs `messages.length` on each message. It always logs 0. Best fix?",
      options: [
        "Add `// eslint-disable-next-line`",
        "Use the updater form `setMessages(m => [...m, msg])` and read the length elsewhere, or read it via useEffectEvent",
        "Move the subscription into the render body",
        "Use `useLayoutEffect`",
      ],
      answer: 1,
      explanation: "The handler closed over the first render's `messages`. Updater functions and Effect Events read the latest values without re-subscribing.",
    },
    {
      id: "m-unneeded",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "Which of these should NOT be implemented with an effect? (Select all that apply)",
      options: [
        "Filtering a product list by the search text in state",
        "Connecting to a WebSocket for the current room",
        "Sending a purchase request when the Buy button is clicked",
        "Resetting a form's state when `userId` changes",
      ],
      answers: [0, 2, 3],
      explanation: "Filtering is derived data (compute in render), the purchase is caused by an event (handler), and resetting state is done with `key`. Connecting to the room's socket is a true synchronisation effect.",
    },
  ],
  assignment: {
    title: "Live search with a focusable, race-safe input",
    brief: "Build a `LiveSearch` component that queries a (mocked) API as the user types, shows loading and error states, never shows results for an outdated query, and lets a parent focus the input through a ref.",
    requirements: [
      "A `SearchInput` component that accepts `ref` as a prop (React 19) and exposes only `focus()` via `useImperativeHandle`",
      "An effect keyed on the query that fetches results with an `AbortController` and ignores `AbortError`",
      "A mocked `search(query, { signal })` function with random delays between 50 and 500 ms",
      "Derived values (result count, \"no results\" message) computed during render, not with effects",
      "A \"Focus search\" button in the parent that calls `searchRef.current?.focus()`",
    ],
    acceptanceCriteria: [
      "Typing quickly always ends with results for the final query, never an earlier one",
      "In Strict Mode development there is never more than one in-flight request per query in the network log after cleanup",
      "No `eslint-disable` comments for `react-hooks/exhaustive-deps`",
      "Unmounting the component during a request causes no warnings or state updates",
    ],
    stretchGoals: [
      "Debounce the query by 300 ms using a custom `useDebouncedValue` hook (see next module)",
      "Log a \"search performed\" analytics event with the current user's locale using `useEffectEvent`",
    ],
  },
  summary: [
    "Effects synchronise with external systems after commit; cleanups undo them before the next run and on unmount.",
    "Dependencies are compared with `Object.is`; objects and functions created in render change every time.",
    "Race conditions are fixed in the cleanup with an ignore flag or `AbortController`.",
    "Many effects are unnecessary: derive in render, act in handlers, reset with `key`.",
    "Stale closures are fixed with updater functions, honest dependencies or `useEffectEvent`.",
    "Refs hold mutable values and DOM nodes without re-rendering; React 19 makes `ref` a prop and adds ref cleanups.",
  ],
};

export default effectsAndRefs;
