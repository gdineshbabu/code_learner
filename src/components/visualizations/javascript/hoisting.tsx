"use client";

import { useState } from "react";
import { AnimatePresence } from "motion/react";
import { CodeTrace, Lane, Segmented, StepControls, StepNote, VizFrame, useStepper } from "../viz-kit";
import { Chip, Empty, type Tone } from "./_shared";
import { cn } from "@/lib/utils";

type Kind = "var" | "let" | "const" | "function";
interface Binding {
  name: string;
  kind: Kind;
  value: string;
}
interface Step {
  phase: "creation" | "execution";
  line?: number;
  env: Binding[];
  out: string[];
  error?: string;
  note: string;
}

const TDZ = "<TDZ>";
const toneOf = (b: Binding): Tone => (b.value === TDZ ? "danger" : b.value === "undefined" ? "warning" : "success");

/** Small DSL: each op tweaks env/out of the previous step. */
type Op = Omit<Step, "env" | "out"> & { set?: [string, Kind, string][]; log?: string };
function run(ops: Op[]): Step[] {
  let env: Binding[] = [];
  let out: string[] = [];
  return ops.map(({ set, log, ...rest }) => {
    env = env.map((b) => ({ ...b }));
    for (const [name, kind, value] of set ?? []) {
      const found = env.find((b) => b.name === name);
      if (found) found.value = value;
      else env.push({ name, kind, value });
    }
    if (log) out = [...out, log];
    return { ...rest, env, out };
  });
}

const SCENARIOS = {
  var: {
    label: "var & fn",
    code: `console.log(x);
console.log(greet());
var x = 5;
console.log(x);
function greet() {
  return "hi";
}`,
    steps: run([
      { phase: "creation", note: "Before any line runs, the engine scans the scope and creates bindings. This is the creation phase." },
      { phase: "creation", line: 3, set: [["x", "var", "undefined"]], note: "var x is registered and initialised to undefined. Only the declaration is hoisted, not the = 5." },
      { phase: "creation", line: 5, set: [["greet", "function", "ƒ greet"]], note: "A function declaration is hoisted completely: the name is bound to the whole function object." },
      { phase: "execution", line: 1, log: "undefined", note: "Execution starts. x exists but holds undefined, so no error, just a surprising value." },
      { phase: "execution", line: 2, log: '"hi"', note: "greet can be called before its line because the function was fully created in phase one." },
      { phase: "execution", line: 3, set: [["x", "var", "5"]], note: "Now the assignment runs: x becomes 5." },
      { phase: "execution", line: 4, log: "5", note: "Prints 5. Lines 5–7 are skipped during execution: the declaration already did its work." },
    ]),
  },
  tdz: {
    label: "TDZ",
    code: `let a = 1;
{
  console.log(a);
  let a = 2;
}`,
    steps: run([
      { phase: "creation", line: 1, set: [["a (outer)", "let", TDZ]], note: "Global scope creation: let a is hoisted too, but left uninitialised. It is in the Temporal Dead Zone." },
      { phase: "execution", line: 1, set: [["a (outer)", "let", "1"]], note: "The let line executes, so the outer a leaves the TDZ with value 1." },
      { phase: "creation", line: 4, set: [["a (block)", "let", TDZ]], note: "Entering the block creates its own scope. The inner let a is hoisted to the top of the block, in the TDZ." },
      { phase: "execution", line: 3, error: "ReferenceError: Cannot access 'a' before initialization", note: "console.log(a) resolves to the INNER a (it shadows the outer one), which is still in the TDZ, so it throws instead of printing 1." },
    ]),
  },
  expr: {
    label: "fn expr",
    code: `console.log(typeof sayHi);
sayHi();
var sayHi = function () {
  return "hi";
};`,
    steps: run([
      { phase: "creation", line: 3, set: [["sayHi", "var", "undefined"]], note: "Only the var is hoisted. The function on the right side is a value created later, during execution." },
      { phase: "execution", line: 1, log: '"undefined"', note: "typeof sayHi is \"undefined\": the variable exists but has no function yet." },
      { phase: "execution", line: 2, error: "TypeError: sayHi is not a function", note: "Calling undefined throws a TypeError (not a ReferenceError: the binding exists). With let/const it would be a TDZ ReferenceError instead." },
    ]),
  },
} satisfies Record<string, { label: string; code: string; steps: Step[] }>;

type Key = keyof typeof SCENARIOS;
const OPTIONS = (Object.keys(SCENARIOS) as Key[]).map((k) => ({ value: k, label: SCENARIOS[k].label }));

export default function HoistingViz() {
  const [key, setKey] = useState<Key>("var");
  return <Inner key={key} scenario={key} onScenario={setKey} />;
}

function Inner({ scenario, onScenario }: { scenario: Key; onScenario: (k: Key) => void }) {
  const { code, steps } = SCENARIOS[scenario];
  const stepper = useStepper(steps.length, 1600);
  const s: Step = steps[stepper.step];

  return (
    <VizFrame
      title="Hoisting"
      description="Creation phase sets up bindings; execution phase runs the lines."
      controls={<Segmented label="Example" value={scenario} onChange={onScenario} options={OPTIONS} />}
      footer={<StepControls stepper={stepper} />}
    >
      <div className="mb-3 flex gap-1.5" aria-label="Phase">
        {(["creation", "execution"] as const).map((p) => (
          <span
            key={p}
            className={cn(
              "rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize transition-colors",
              s.phase === p ? "border-accent bg-accent text-accent-fg" : "border-line text-muted",
            )}
          >
            {p} phase
          </span>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <CodeTrace code={code} activeLine={s.line} />
        <div className="flex flex-col gap-2">
          <Lane title="Environment record" hint="bindings">
            <AnimatePresence initial={false}>
              {s.env.length === 0 && <Empty key="e">no bindings yet</Empty>}
              {s.env.map((b) => (
                <Chip key={b.name} tone={toneOf(b)}>
                  <span className="text-muted">{b.kind} </span>
                  {b.name} = <span className="font-semibold">{b.value}</span>
                </Chip>
              ))}
            </AnimatePresence>
          </Lane>
          <Lane title="Console" className="min-h-0">
            {s.out.length === 0 && !s.error && <Empty>no output</Empty>}
            {s.out.map((o, i) => (
              <Chip key={`${i}-${o}`}>{o}</Chip>
            ))}
            {s.error && <Chip tone="danger">{s.error}</Chip>}
          </Lane>
          <p className="flex flex-wrap gap-3 text-[11px] text-muted">
            <span><span className="mr-1 inline-block size-2 rounded-full bg-warning" />undefined</span>
            <span><span className="mr-1 inline-block size-2 rounded-full bg-danger" />TDZ (uninitialised)</span>
            <span><span className="mr-1 inline-block size-2 rounded-full bg-success" />initialised</span>
          </p>
        </div>
      </div>
      <StepNote>{s.note}</StepNote>
    </VizFrame>
  );
}
