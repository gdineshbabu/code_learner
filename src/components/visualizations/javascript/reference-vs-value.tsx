"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { VizFrame, useStepper, StepControls, Segmented, StepNote, Lane, CodeTrace } from "../viz-kit";
import { cn } from "@/lib/utils";

type Val = { p: string } | { ref: string };
interface Obj {
  id: string;
  kind: "obj" | "arr";
  fields: [string, Val][];
}
interface Snap {
  line: number;
  stack: [string, Val][];
  heap: Obj[];
  hot: string[]; // names / ids that just changed
  note: string;
}
interface Scenario {
  label: string;
  code: string;
  steps: Snap[];
}

const P = (p: string): Val => ({ p });
const R = (ref: string): Val => ({ ref });

const SCENARIOS: Record<string, Scenario> = {
  primitive: {
    label: "Primitive copy",
    code: "let a = 5;\nlet b = a;\nb = 10;\nconsole.log(a); // 5",
    steps: [
      { line: 1, stack: [["a", P("5")]], heap: [], hot: ["a"], note: "Primitives (numbers, strings, booleans…) are stored directly in the variable's slot." },
      { line: 2, stack: [["a", P("5")], ["b", P("5")]], heap: [], hot: ["b"], note: "b = a copies the value 5 into b. The two slots are now independent." },
      { line: 3, stack: [["a", P("5")], ["b", P("10")]], heap: [], hot: ["b"], note: "Assigning to b only changes b's slot." },
      { line: 4, stack: [["a", P("5")], ["b", P("10")]], heap: [], hot: ["a"], note: "a is still 5: primitives are copied by value." },
    ],
  },
  mutate: {
    label: "Shared object",
    code: "const a = { n: 1 };\nconst b = a;\nb.n = 2;\nconsole.log(a.n); // 2",
    steps: [
      { line: 1, stack: [["a", R("#1")]], heap: [{ id: "#1", kind: "obj", fields: [["n", P("1")]] }], hot: ["a", "#1"], note: "The object lives on the heap. a holds a reference (an address) to it, shown as #1." },
      { line: 2, stack: [["a", R("#1")], ["b", R("#1")]], heap: [{ id: "#1", kind: "obj", fields: [["n", P("1")]] }], hot: ["b"], note: "b = a copies the reference, not the object. Both variables point at #1." },
      { line: 3, stack: [["a", R("#1")], ["b", R("#1")]], heap: [{ id: "#1", kind: "obj", fields: [["n", P("2")]] }], hot: ["#1"], note: "b.n = 2 follows b's reference and mutates object #1 itself." },
      { line: 4, stack: [["a", R("#1")], ["b", R("#1")]], heap: [{ id: "#1", kind: "obj", fields: [["n", P("2")]] }], hot: ["a"], note: "a.n reads the same object, so it prints 2. (const stops reassigning a, not mutating the object.)" },
    ],
  },
  reassign: {
    label: "Reassign",
    code: "let a = { n: 1 };\nlet b = a;\nb = { n: 2 };\nconsole.log(a.n); // 1",
    steps: [
      { line: 1, stack: [["a", R("#1")]], heap: [{ id: "#1", kind: "obj", fields: [["n", P("1")]] }], hot: ["a", "#1"], note: "a references object #1 on the heap." },
      { line: 2, stack: [["a", R("#1")], ["b", R("#1")]], heap: [{ id: "#1", kind: "obj", fields: [["n", P("1")]] }], hot: ["b"], note: "b gets a copy of the reference: both point at #1." },
      {
        line: 3,
        stack: [["a", R("#1")], ["b", R("#2")]],
        heap: [{ id: "#1", kind: "obj", fields: [["n", P("1")]] }, { id: "#2", kind: "obj", fields: [["n", P("2")]] }],
        hot: ["b", "#2"],
        note: "Reassigning b creates a new object #2 and points b at it. a's slot is untouched.",
      },
      {
        line: 4,
        stack: [["a", R("#1")], ["b", R("#2")]],
        heap: [{ id: "#1", kind: "obj", fields: [["n", P("1")]] }, { id: "#2", kind: "obj", fields: [["n", P("2")]] }],
        hot: ["a"],
        note: "a.n is still 1. Reassignment rebinds a variable; mutation changes a shared object.",
      },
    ],
  },
  copy: {
    label: "Shallow vs deep",
    code: 'const a = { n: 1, tags: ["x"] };\nconst s = { ...a };\nconst d = structuredClone(a);\ns.n = 2;\ns.tags.push("y");\nconsole.log(a.n, a.tags); // 1 ["x","y"]',
    steps: copySteps(),
  },
};

function copySteps(): Snap[] {
  const A: Obj = { id: "#1", kind: "obj", fields: [["n", P("1")], ["tags", R("#2")]] };
  const T: Obj = { id: "#2", kind: "arr", fields: [["0", P('"x"')]] };
  const S: Obj = { id: "#3", kind: "obj", fields: [["n", P("1")], ["tags", R("#2")]] };
  const D: Obj = { id: "#4", kind: "obj", fields: [["n", P("1")], ["tags", R("#5")]] };
  const DT: Obj = { id: "#5", kind: "arr", fields: [["0", P('"x"')]] };
  const S2: Obj = { ...S, fields: [["n", P("2")], ["tags", R("#2")]] };
  const T2: Obj = { ...T, fields: [["0", P('"x"')], ["1", P('"y"')]] };
  const st1: [string, Val][] = [["a", R("#1")]];
  const st2: [string, Val][] = [...st1, ["s", R("#3")]];
  const st3: [string, Val][] = [...st2, ["d", R("#4")]];
  return [
    { line: 1, stack: st1, heap: [A, T], hot: ["a", "#1", "#2"], note: "Object #1 holds a primitive n and a reference to a separate array #2." },
    { line: 2, stack: st2, heap: [A, T, S], hot: ["s", "#3"], note: "Spread makes a new top-level object #3, but copies the tags *reference*: #1 and #3 share array #2." },
    { line: 3, stack: st3, heap: [A, T, S, D, DT], hot: ["d", "#4", "#5"], note: "structuredClone copies recursively: #4 gets its own array #5." },
    { line: 4, stack: st3, heap: [A, T, S2, D, DT], hot: ["#3"], note: "s.n = 2 changes only the shallow copy's own property. a.n stays 1." },
    { line: 5, stack: st3, heap: [A, T2, S2, D, DT], hot: ["#2"], note: "s.tags.push mutates the shared array #2, so a.tags changes too. The deep copy's #5 is unaffected." },
    { line: 6, stack: st3, heap: [A, T2, S2, D, DT], hot: ["a"], note: "Shallow copies duplicate one level; nested objects are still shared. Deep copies duplicate everything." },
  ];
}

type Key = keyof typeof SCENARIOS;
const OPTIONS = (Object.keys(SCENARIOS) as Key[]).map((k) => ({ value: k, label: SCENARIOS[k].label }));

function ValChip({ v }: { v: Val }) {
  return "p" in v ? (
    <span className="font-mono text-xs text-fg">{v.p}</span>
  ) : (
    <span className="rounded bg-teal-soft px-1.5 font-mono text-[11px] text-teal">→ {v.ref}</span>
  );
}

export default function ReferenceVsValueViz() {
  const [key, setKey] = useState<Key>("mutate");
  return <Inner key={key} k={key} setK={setKey} />;
}

function Inner({ k, setK }: { k: Key; setK: (k: Key) => void }) {
  const reduce = useReducedMotion();
  const sc = SCENARIOS[k];
  const stepper = useStepper(sc.steps.length, 1300);
  const s = sc.steps[stepper.step];
  const anim = reduce ? {} : { initial: { opacity: 0, scale: 0.95 }, animate: { opacity: 1, scale: 1 }, exit: { opacity: 0 } };

  return (
    <VizFrame
      title="Reference vs value"
      description="Primitives are copied; objects live on the heap and variables hold references to them."
      controls={
        <>
          <Segmented label="Scenario" value={k} onChange={setK} options={OPTIONS} />
          <StepControls stepper={stepper} />
        </>
      }
    >
      <div className="grid gap-3 lg:grid-cols-[1.1fr_1fr_1.3fr]">
        <CodeTrace code={sc.code} activeLine={s.line} />
        <Lane title="Stack" hint="variable slots">
          <AnimatePresence initial={false}>
            {s.stack.map(([name, v]) => (
              <motion.div
                key={name}
                {...anim}
                transition={{ duration: 0.2 }}
                className={cn(
                  "flex items-center justify-between rounded-md border px-2 py-1",
                  s.hot.includes(name) ? "border-accent bg-accent-soft" : "border-line bg-surface",
                )}
              >
                <span className="font-mono text-xs font-semibold text-fg">{name}</span>
                <ValChip v={v} />
              </motion.div>
            ))}
          </AnimatePresence>
        </Lane>
        <Lane title="Heap" hint="objects & arrays">
          {s.heap.length === 0 && <span className="text-xs text-muted">Empty: no objects allocated.</span>}
          <AnimatePresence initial={false}>
            {s.heap.map((o) => (
              <motion.div
                key={o.id}
                {...anim}
                transition={{ duration: 0.2 }}
                className={cn(
                  "rounded-md border px-2 py-1",
                  s.hot.includes(o.id) ? "border-accent bg-accent-soft" : "border-line bg-surface",
                )}
              >
                <span className="mr-2 font-mono text-[11px] font-semibold text-teal">{o.id}</span>
                <span className="font-mono text-xs text-fg-2">{o.kind === "arr" ? "[" : "{"} </span>
                {o.fields.map(([f, v], i) => (
                  <span key={f} className="font-mono text-xs text-fg-2">
                    {o.kind === "obj" && <span>{f}: </span>}
                    <ValChip v={v} />
                    {i < o.fields.length - 1 && ", "}
                  </span>
                ))}
                <span className="font-mono text-xs text-fg-2"> {o.kind === "arr" ? "]" : "}"}</span>
              </motion.div>
            ))}
          </AnimatePresence>
        </Lane>
      </div>
      <StepNote>{s.note}</StepNote>
    </VizFrame>
  );
}
