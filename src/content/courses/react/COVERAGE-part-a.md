# React course: coverage map, part A (curriculum items 1–20)

Source: `task.md`, COURSE 04 module list, items 1–20. Items 21–47 are covered in part B.
Each item maps to module → lesson (→ subtopic). Module files are in `modules/NN-<slug>.ts`; two long lessons are split into `lessons/composition-and-data-flow/context-api.ts` and `lessons/state-hooks/usereducer.ts`.

| # | Curriculum item | Module (file) | Lesson slug | Notes / key subtopics | Status |
|---|---|---|---|---|---|
| 1 | React introduction and architecture | `react-foundations` (01) | `react-introduction-and-architecture` | Imperative vs declarative; elements, components and the tree; render vs commit; packages and toolchain; React 19 at a glance | ✅ |
| 2 | JSX | `react-foundations` (01) | `jsx` | Rules of JSX; renderable values (`0 &&`); attributes, style objects, spreads; escaping and `dangerouslySetInnerHTML`; classic vs automatic runtime | ✅ |
| 3 | Components | `components-and-props` (02) | `components` | Defining/nesting/exporting; purity; never define components inside components; class components (legacy) | ✅ |
| 4 | Props | `components-and-props` (02) | `props` | Destructuring defaults (undefined only); `children` and slot props; forwarding with spread; read-only props; `key` and `ref` (React 19 ref-as-prop, `forwardRef` historical) | ✅ |
| 5 | State | `state-and-events` (03) | `state-fundamentals` | Local variables vs state; state as a snapshot; update queue and updater functions; automatic batching (React 18 change); minimal state | ✅ |
| 6 | Event handling | `state-and-events` (03) | `event-handling` | Passing vs calling; handler props and naming; bubbling, capture, `stopPropagation`; `preventDefault`; root delegation (React 17 change), no event pooling | ✅ |
| 7 | Conditional rendering | `conditional-and-list-rendering` (04) | `conditional-rendering` | if/early return, ternary, `&&` and the `0` pitfall, `null`, element variables, lookup tables, preserving vs resetting state | ✅ |
| 8 | Lists and keys | `conditional-and-list-rendering` (04) | `lists-and-keys` | `map`/`filter`/sort before render; why keys; index-key bugs; stable ids; keys reset state; keyed Fragments; keyed-diff model | ✅ |
| 9 | Forms and controlled components | `forms` (05) | `controlled-components` | `value` + `onChange`; checkbox/select/textarea; one handler for many fields; derived validation; controlled ↔ uncontrolled warning | ✅ |
| 10 | Uncontrolled components | `forms` (05) | `uncontrolled-components-and-form-actions` | `defaultValue`, refs, `FormData`, file inputs; React 19 form actions, `useActionState`, `useFormStatus`, `useOptimistic`; choosing an approach | ✅ |
| 11 | Component composition | `composition-and-data-flow` (06) | `component-composition` | `children`, slot props, containment vs specialization, composition over inheritance, composition before context | ✅ |
| 12 | State lifting | `composition-and-data-flow` (06) | `lifting-state-up` | Closest common parent, single source of truth, controlled/uncontrolled components, inverse data flow, colocation | ✅ |
| 13 | Context API | `composition-and-data-flow` (06) | `context-api` | `createContext`, `<Context value>` (React 19) vs `.Provider`, `useContext` and `use`, defaults, re-render behaviour, splitting contexts, context + reducer | ✅ |
| 14 | useState | `state-hooks` (07) | `usestate-in-depth`, `immutable-state-updates` | Lazy initialiser, update queue, `Object.is` bail-out, rules of hooks (hook list on the fiber); immutable updates for objects/arrays, Immer | ✅ |
| 15 | useEffect | `effects-and-refs` (08) | `useeffect-fundamentals`, `useeffect-patterns-and-pitfalls` | Synchronising with external systems, dependency arrays with `Object.is`, cleanup, Strict Mode double setup, `useLayoutEffect`; race conditions, "you might not need an effect", stale closures, `useEffectEvent` | ✅ |
| 16 | useRef | `effects-and-refs` (08) | `useref` | Refs vs state, DOM refs, ref as a prop (React 19), callback refs with cleanup, `useImperativeHandle`, previous value | ✅ |
| 17 | useMemo | `memoization-and-custom-hooks` (09) | `usememo` | Caching calculations, `Object.is` deps, referential stability, when not to memoise, React Compiler (forward reference to part B) | ✅ |
| 18 | useCallback | `memoization-and-custom-hooks` (09) | `usecallback` | `useCallback` = `useMemo(() => fn)`, use with `memo` children and effect deps, updater form to drop deps, comparison with `useMemo` | ✅ |
| 19 | useReducer | `state-hooks` (07) | `usereducer` | Reducer signature, pure reducers, stable `dispatch`, lazy init, `useState` vs `useReducer`, typed actions, testing reducers | ✅ |
| 20 | Custom hooks | `memoization-and-custom-hooks` (09) | `custom-hooks` | `use` prefix, sharing logic not state, return-value design, debounced value, local storage, race-safe fetch, `useSyncExternalStore` | ✅ |

## Deliberate grouping decisions

- **useReducer (19) is grouped with useState (14)** in *State Hooks in Depth*, because both are state hooks and comparing them is the main decision learners face. This is the only change to curriculum order.
- **useState (14)** has two lessons: the hook's mechanics, and a separate lesson on immutable updates for objects and arrays, which cause most real-world state bugs.
- **useEffect (15)** has two lessons: fundamentals (dependencies, cleanup, timing) and patterns/pitfalls (races, unnecessary effects, stale closures).
- **State (5)** introduces the snapshot model and batching at beginner level. Module 07 builds on it without repeating it. Batching internals and Strict Mode are covered in depth in part B.

## Interactive visualizations used

`react-render-tree` (architecture, JSX, components, conditional rendering, lists), `react-props-flow` (props, events, composition/lifting), `react-state-updates` (state fundamentals, controlled inputs, useState), `react-context` (Context API), `react-use-effect` (useEffect fundamentals), `react-stale-closure` (effect pitfalls), `react-memo-compare` (useMemo/useCallback).
