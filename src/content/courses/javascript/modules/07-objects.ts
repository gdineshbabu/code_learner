import type { Module } from "@/types/content";
import objectFundamentals from "../lessons/objects/object-fundamentals";
import destructuringAndObjectUtilities from "../lessons/objects/destructuring-and-object-utilities";
import referencesAndCopying from "../lessons/objects/references-and-copying";
import descriptorsAccessorsAndImmutability from "../lessons/objects/descriptors-accessors-and-immutability";

const objects: Module = {
  slug: "objects",
  title: "Objects",
  level: "intermediate",
  introduction: `Objects are the data structure everything else in JavaScript is built on. This module starts with how objects are created and how property access really works, then covers the modern tools for unpacking and reshaping objects (destructuring, \`Object.entries\`, \`Object.assign\`, optional chaining). It continues with references, equality and the difference between shallow and deep copies, the source of countless shared-mutation bugs, and finishes beneath the surface with property descriptors, getters and setters, and the \`Object.freeze\` / \`Object.seal\` family. Prototypes and classes are covered in the Advanced JavaScript Concepts module.`,
  objectives: [
    "Create objects with literals, factories, constructors and Object.create, and access properties correctly",
    "Destructure, iterate and transform objects with Object.keys/values/entries/fromEntries and Object.assign",
    "Read nested optional data safely with optional chaining and nullish coalescing",
    "Explain references and identity, and choose between shallow copies, structural sharing and structuredClone",
    "Use property descriptors, getters and setters, and lock objects with preventExtensions, seal and freeze",
  ],
  lessons: [objectFundamentals, destructuringAndObjectUtilities, referencesAndCopying, descriptorsAccessorsAndImmutability],
  quiz: [
    {
      id: "m7-hasown",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which check is `true` only when `key` is an **own** property of `obj`, and also works on objects created with `Object.create(null)`?",
      options: ["`key in obj`", "`obj[key] !== undefined`", "`Object.hasOwn(obj, key)`", "`obj.hasOwnProperty(key)`"],
      answer: 2,
      optionNotes: ["`in` also finds inherited keys.", "Fails for properties that hold `undefined` and finds inherited ones.", null, "Prototype-less objects have no `hasOwnProperty` method, so this throws."],
      explanation: "`Object.hasOwn` is a static method, so it does not depend on the object inheriting anything, and it only checks own properties.",
    },
    {
      id: "m7-order",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is logged?",
      code: { language: "javascript", code: `const o = { b: 1, 2: 1, a: 1, 1: 1 };\nconst { a, ...rest } = o;\nconsole.log(Object.keys(rest));` },
      options: ["[ 'b', '2', '1' ]", "[ '1', '2', 'b' ]", "[ 'b', '1', '2' ]", "[ '2', '1', 'b' ]"],
      answer: 1,
      explanation: "The rest object copies the remaining own enumerable properties in `[[OwnPropertyKeys]]` order: integer keys ascending (`'1'`, `'2'`), then string keys in insertion order (`'b'`).",
    },
    {
      id: "m7-shallow",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is logged?",
      code: { language: "javascript", code: `const a = { list: [1], n: 1 };\nconst b = { ...a };\nb.list.push(2);\nb.n = 2;\nconsole.log(a.list.length, a.n);` },
      options: ["1 1", "2 1", "2 2", "1 2"],
      answer: 1,
      explanation: "Spread is shallow: `b.list` is the same array as `a.list`, so the push is shared. `n` is a primitive copied into the new object, so `a.n` stays 1.",
    },
    {
      id: "m7-optional",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What is logged?",
      code: { language: "javascript", code: `const res = { data: { count: 0 } };\nconsole.log(res.data?.count ?? 10, res.meta?.page ?? 1, res.data?.count || 10);` },
      options: ["0 1 10", "10 1 10", "0 undefined 0", "0 1 0"],
      answer: 0,
      explanation: "`??` keeps `0` (not nullish); `res.meta` is missing so `?.` yields `undefined` and `??` gives 1; `||` treats `0` as falsy and returns 10.",
    },
    {
      id: "m7-freeze",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "A team exports `export const DEFAULTS = Object.freeze({ retries: 3, headers: { accept: \"json\" } })` from an ES module. Which statements are true? (Select all that apply)",
      options: [
        "`DEFAULTS.retries = 5` throws a TypeError in another ES module",
        "`DEFAULTS.headers.accept = \"xml\"` succeeds",
        "`const cfg = { ...DEFAULTS, retries: 5 }` throws because DEFAULTS is frozen",
        "`structuredClone(DEFAULTS)` returns an unfrozen deep copy",
      ],
      answers: [0, 1, 3],
      explanation: "Modules are strict, so writing the frozen `retries` throws. Freeze is shallow, so `headers` is still mutable. Spreading only *reads* the frozen object, which is fine, and the result is a new unfrozen object. `structuredClone` builds new objects and does not copy the frozen state.",
    },
    {
      id: "m7-defineproperty",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`Object.defineProperty(obj, \"x\", { value: 1 })` creates a property that is writable, enumerable and configurable.",
      answer: false,
      explanation: "With `defineProperty`, every omitted attribute defaults to `false`. Only properties created by literals or assignment default to all-`true`.",
    },
    {
      id: "m7-deep-copy",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Name the built-in global function that deep-copies an object graph, including Dates, Maps, Sets and circular references.",
      accepted: ["structuredClone", "structuredClone()"],
      explanation: "`structuredClone` uses the structured clone algorithm (also used by `postMessage`). It throws a `DataCloneError` for functions and does not preserve prototypes.",
    },
  ],
  assignment: {
    title: "Build an immutable settings store",
    brief: `Implement a small, framework-free settings store of the kind used in real applications to hold user preferences. It should expose a **frozen** current state, apply partial nested updates **immutably** with structural sharing, validate values with accessors, and support undo by keeping previous states (which is cheap precisely because states share unchanged subtrees).

Write it as a single \`settings-store.js\` module and run it in the course playground or with Node.js.`,
    requirements: [
      "`createStore(initialState)` deep-freezes and stores the initial state; `store.getState()` returns the current frozen state",
      "`store.update(path, value)` (e.g. `update(\"editor.fontSize\", 16)`) returns a new state that copies only the objects on the path and shares every other subtree",
      "Reject unknown paths: updating a path whose parent does not exist throws an Error with a clear message",
      "`store.undo()` restores the previous state; `store.history.length` reports how many states are kept",
      "Expose a `store.summary` getter that derives a short string (e.g. `\"theme=dark, fontSize=16\"`) from the current state",
      "Use `Object.entries`/`Object.fromEntries` or destructuring at least once, and optional chaining for reading paths",
    ],
    acceptanceCriteria: [
      "After an update, `prev.editor !== next.editor` but `prev.account === next.account` when only editor settings changed",
      "Attempting `store.getState().theme = \"x\"` in strict-mode code throws a TypeError, and nested objects are frozen too",
      "`undo()` after two updates returns exactly the state object from before the second update (same reference)",
      "`summary` always reflects the current state without being stored as data (`Object.getOwnPropertyDescriptor(store, \"summary\").get` is a function)",
      "No function mutates its arguments or a previous state",
    ],
    stretchGoals: [
      "Add `subscribe(listener)` that is called with `(next, prev)` only when the state reference actually changes",
      "Add `store.diff(prev, next)` returning the dotted paths whose values changed, using reference checks to skip shared subtrees",
    ],
  },
  summary: [
    "Objects map string/Symbol keys to values; reads walk the prototype chain, writes and deletes affect own properties.",
    "Use `Object.hasOwn` for own-property checks and `Map` or `Object.create(null)` for arbitrary-key dictionaries.",
    "Destructuring, `Object.entries`/`fromEntries`, spread and `Object.assign` make reading and reshaping objects concise; all copying here is shallow.",
    "Optional chaining short-circuits on `null`/`undefined`; pair it with `??`, not `||`.",
    "Variables hold references to objects: `===` checks identity, and shared references mean shared mutations.",
    "Use structural sharing for updates and `structuredClone` for true deep copies; avoid lossy JSON round-trips.",
    "Descriptors control writability, enumerability and configurability; getters/setters create derived and validated properties.",
    "preventExtensions ⊂ seal ⊂ freeze; all are shallow, and violations throw only in strict-mode code.",
  ],
};

export default objects;
