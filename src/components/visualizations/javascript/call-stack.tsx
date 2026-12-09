"use client";

import { useState } from "react";
import { AnimatePresence } from "motion/react";
import { CodeTrace, Lane, Segmented, StepControls, StepNote, VizFrame, useStepper } from "../viz-kit";
import { Chip, Empty } from "./_shared";

interface Frame {
  fn: string;
  vars: string;
}
interface Step {
  line: number;
  stack: Frame[];
  note: string;
  ret?: string;
  error?: boolean;
}

const G = (vars: string): Frame => ({ fn: "(global)", vars });

const NESTED = `function square(n) {
  return n * n;
}
function sumSquares(a, b) {
  const x = square(a);
  const y = square(b);
  return x + y;
}
const total = sumSquares(2, 3);
console.log(total);`;

const nestedSteps: Step[] = [
  { line: 9, stack: [G("total: <uninitialised>")], note: "The global execution context is always at the bottom of the stack. Function declarations are already defined." },
  { line: 4, stack: [G("total: <uninitialised>"), { fn: "sumSquares", vars: "a=2, b=3, x=?, y=?" }], note: "Calling sumSquares(2, 3) pushes a new frame holding its arguments and local variables." },
  { line: 1, stack: [G("total: <uninitialised>"), { fn: "sumSquares", vars: "a=2, b=3, x=?, y=?" }, { fn: "square", vars: "n=2" }], note: "Line 5 calls square(2). sumSquares pauses; a new frame for square goes on top." },
  { line: 2, stack: [G("total: <uninitialised>"), { fn: "sumSquares", vars: "a=2, b=3, x=?, y=?" }, { fn: "square", vars: "n=2" }], ret: "4", note: "square returns 4. Its frame is popped and the value goes back to the caller." },
  { line: 6, stack: [G("total: <uninitialised>"), { fn: "sumSquares", vars: "a=2, b=3, x=4, y=?" }, { fn: "square", vars: "n=3" }], note: "Execution resumes in sumSquares with x = 4, then calls square(3): a fresh frame with its own n." },
  { line: 7, stack: [G("total: <uninitialised>"), { fn: "sumSquares", vars: "a=2, b=3, x=4, y=9" }], ret: "13", note: "square(3) returned 9. sumSquares computes x + y and returns 13." },
  { line: 10, stack: [G("total: 13"), { fn: "console.log", vars: "args=[13]" }], note: "Back in global code, total = 13 and console.log gets its own short-lived frame." },
  { line: 10, stack: [G("total: 13")], note: "console.log pops. Only the global context remains; when the script ends, the stack is empty." },
];

const FACT = `function factorial(n) {
  if (n <= 1) return 1;
  return n * factorial(n - 1);
}
const r = factorial(3);`;

const f = (n: number, pending = ""): Frame => ({ fn: `factorial`, vars: `n=${n}${pending}` });
const factSteps: Step[] = [
  { line: 5, stack: [G("r: <uninitialised>")], note: "Recursion is just a function calling itself: each call gets its own frame and its own n." },
  { line: 3, stack: [G("r: <uninitialised>"), f(3, " → waits for factorial(2)")], note: "factorial(3): n > 1, so it needs factorial(2) before it can multiply." },
  { line: 3, stack: [G("r: <uninitialised>"), f(3, " → 3 × ?"), f(2, " → waits for factorial(1)")], note: "factorial(2) pushes another frame. Frames pile up while each call waits." },
  { line: 2, stack: [G("r: <uninitialised>"), f(3, " → 3 × ?"), f(2, " → 2 × ?"), f(1)], ret: "1", note: "factorial(1) hits the base case and returns 1 without recursing. This stops the growth." },
  { line: 3, stack: [G("r: <uninitialised>"), f(3, " → 3 × ?"), f(2, " → 2 × 1")], ret: "2", note: "The stack unwinds: factorial(2) receives 1, returns 2 × 1 = 2." },
  { line: 3, stack: [G("r: <uninitialised>"), f(3, " → 3 × 2")], ret: "6", note: "factorial(3) receives 2 and returns 3 × 2 = 6." },
  { line: 5, stack: [G("r: 6")], note: "r = 6. Every frame was popped in reverse order of being pushed (LIFO)." },
];

const NOBASE = `function countdown(n) {
  // forgot the base case!
  return countdown(n - 1);
}
countdown(3);`;

const c = (n: number): Frame => ({ fn: "countdown", vars: `n=${n}` });
const noBaseSteps: Step[] = [
  { line: 5, stack: [G("")], note: "Without a base case nothing ever returns, so frames are never popped." },
  { line: 3, stack: [G(""), c(3)], note: "countdown(3) calls countdown(2)…" },
  { line: 3, stack: [G(""), c(3), c(2), c(1)], note: "…which calls countdown(1), countdown(0), countdown(-1)…" },
  { line: 3, stack: [G(""), c(3), c(2), c(1), c(0), c(-1), { fn: "⋮", vars: "~10,000 more frames" }], note: "The stack has a fixed size limit (roughly 10k frames in V8, depending on frame size)." },
  { line: 3, stack: [], error: true, note: "The engine throws RangeError: Maximum call stack size exceeded. The whole stack unwinds as the error propagates." },
];

const SCENARIOS = {
  nested: { label: "Nested", code: NESTED, steps: nestedSteps },
  recursion: { label: "Recursion", code: FACT, steps: factSteps },
  overflow: { label: "Overflow", code: NOBASE, steps: noBaseSteps },
};
type Key = keyof typeof SCENARIOS;
const OPTIONS = (Object.keys(SCENARIOS) as Key[]).map((k) => ({ value: k, label: SCENARIOS[k].label }));

export default function CallStackViz() {
  const [key, setKey] = useState<Key>("nested");
  return <Inner key={key} scenario={key} onScenario={setKey} />;
}

function Inner({ scenario, onScenario }: { scenario: Key; onScenario: (k: Key) => void }) {
  const { code, steps } = SCENARIOS[scenario];
  const stepper = useStepper(steps.length, 1500);
  const s = steps[stepper.step];

  return (
    <VizFrame
      title="The call stack"
      description="Each call pushes a frame with its arguments and locals; returning pops it."
      controls={<Segmented label="Example" value={scenario} onChange={onScenario} options={OPTIONS} />}
      footer={<StepControls stepper={stepper} />}
    >
      <div className="grid gap-4 md:grid-cols-2">
        <CodeTrace code={code} activeLine={s.line} />
        <Lane title="Call stack" hint={`${s.stack.length} frame${s.stack.length === 1 ? "" : "s"}`}>
          <AnimatePresence initial={false}>
            {s.error && (
              <Chip key="err" tone="danger">
                RangeError: Maximum call stack size exceeded
              </Chip>
            )}
            {!s.error && s.stack.length === 0 && <Empty key="e" />}
            {[...s.stack].reverse().map((fr, i) => {
              const depth = s.stack.length - 1 - i;
              const top = i === 0;
              return (
                <Chip key={`${depth}-${fr.fn}`} tone={top ? "accent" : "neutral"}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{fr.fn}</span>
                    {top && s.ret && <span className="rounded bg-success-soft px-1.5 text-[11px] text-success">returns {s.ret}</span>}
                  </div>
                  {fr.vars && <div className="mt-0.5 text-[11px] text-fg-2">{fr.vars}</div>}
                </Chip>
              );
            })}
          </AnimatePresence>
        </Lane>
      </div>
      <StepNote>{s.note}</StepNote>
    </VizFrame>
  );
}
