"use client";

import { useState } from "react";
import { AnimatePresence } from "motion/react";
import { CodeTrace, Lane, Segmented, StepControls, StepNote, VizFrame, useStepper } from "../viz-kit";
import { Chip, Empty, buildSteps } from "./_shared";

interface Q {
  stack: string[];
  web: string[];
  micro: string[];
  macro: string[];
  out: string[];
}
type Op = { line?: number; note: string; apply?: (s: Q) => void };

const init = (): Q => ({ stack: [], web: [], micro: [], macro: [], out: [] });
const shift = (a: string[]) => void a.shift();

const SCENARIOS = {
  basics: {
    label: "Timers",
    code: `console.log("A");
setTimeout(() => console.log("B"), 0);
Promise.resolve().then(() => console.log("C"));
console.log("D");`,
    ops: [
      { line: 1, note: "The whole script runs as one task. log(\"A\") is pushed onto the call stack and prints immediately.", apply: (s) => { s.stack = ["script", "log(\"A\")"]; s.out.push("A"); } },
      { line: 2, note: "setTimeout hands the callback to the browser's timer API and returns at once. JavaScript does not wait.", apply: (s) => { s.stack = ["script", "setTimeout()"]; s.web.push("timer 0ms → cb B"); } },
      { line: 2, note: "The 0ms timer expires almost instantly, so the browser moves cb B into the macrotask (task) queue.", apply: (s) => { s.stack = ["script"]; s.web = []; s.macro.push("cb B"); } },
      { line: 3, note: "The promise is already resolved, so .then() puts its callback straight into the microtask queue.", apply: (s) => { s.stack = ["script", "then()"]; s.micro.push("cb C"); } },
      { line: 4, note: "Still synchronous: \"D\" prints before any queued callback gets a turn.", apply: (s) => { s.stack = ["script", "log(\"D\")"]; s.out.push("D"); } },
      { note: "The script finishes and the stack empties. The event loop now drains ALL microtasks before taking another task.", apply: (s) => { s.stack = []; } },
      { line: 3, note: "Microtask cb C runs and prints \"C\": promises beat timers even with a 0ms delay.", apply: (s) => { shift(s.micro); s.stack = ["cb C"]; s.out.push("C"); } },
      { note: "Microtask queue is empty, so the browser may render, then the loop takes ONE macrotask.", apply: (s) => { s.stack = []; } },
      { line: 2, note: "Timer callback cb B finally runs. Final order: A, D, C, B.", apply: (s) => { shift(s.macro); s.stack = ["cb B"]; s.out.push("B"); } },
      { note: "Everything is drained. The loop idles until new work arrives.", apply: (s) => { s.stack = []; } },
    ] as Op[],
  },
  async: {
    label: "async/await",
    code: `async function run() {
  console.log("2");
  await null;
  console.log("4");
}
console.log("1");
run();
queueMicrotask(() => console.log("5"));
console.log("3");`,
    ops: [
      { line: 6, note: "Synchronous code runs top to bottom. \"1\" prints first.", apply: (s) => { s.stack = ["script", "log(\"1\")"]; s.out.push("1"); } },
      { line: 2, note: "Calling an async function runs its body synchronously up to the first await. \"2\" prints now.", apply: (s) => { s.stack = ["script", "run()", "log(\"2\")"]; s.out.push("2"); } },
      { line: 3, note: "await pauses run(): the rest of the function is queued as a microtask and run() returns a pending promise.", apply: (s) => { s.stack = ["script"]; s.micro.push("resume run()"); } },
      { line: 8, note: "queueMicrotask adds a second microtask, behind the run() continuation.", apply: (s) => { s.stack = ["script", "queueMicrotask()"]; s.micro.push("cb 5"); } },
      { line: 9, note: "Last synchronous line prints \"3\".", apply: (s) => { s.stack = ["script", "log(\"3\")"]; s.out.push("3"); } },
      { note: "Stack empty. Microtasks run in FIFO order.", apply: (s) => { s.stack = []; } },
      { line: 4, note: "run() resumes after the await and prints \"4\".", apply: (s) => { shift(s.micro); s.stack = ["run() (resumed)"]; s.out.push("4"); } },
      { line: 8, note: "Then the queueMicrotask callback prints \"5\". Order: 1, 2, 3, 4, 5.", apply: (s) => { shift(s.micro); s.stack = ["cb 5"]; s.out.push("5"); } },
      { note: "All queues are empty.", apply: (s) => { s.stack = []; } },
    ] as Op[],
  },
  nested: {
    label: "Nested",
    code: `setTimeout(() => {
  console.log("T1");
  Promise.resolve().then(() => console.log("M3"));
}, 0);
setTimeout(() => console.log("T2"), 0);
Promise.resolve()
  .then(() => console.log("M1"))
  .then(() => console.log("M2"));
console.log("sync");`,
    ops: [
      { line: 1, note: "Two timers are registered; both expire and queue as macrotasks in order.", apply: (s) => { s.stack = ["script"]; s.macro.push("cb T1", "cb T2"); } },
      { line: 7, note: "The first .then is queued as a microtask. The second .then waits: its promise is not settled yet.", apply: (s) => { s.micro.push("cb M1"); } },
      { line: 9, note: "\"sync\" prints, then the script task ends.", apply: (s) => { s.out.push("sync"); } },
      { line: 7, note: "Microtask M1 runs. Its returned promise fulfils, which queues the next .then (M2) as a new microtask.", apply: (s) => { s.stack = ["cb M1"]; shift(s.micro); s.out.push("M1"); s.micro.push("cb M2"); } },
      { line: 8, note: "The loop keeps draining: microtasks added while draining also run before any task.", apply: (s) => { s.stack = ["cb M2"]; shift(s.micro); s.out.push("M2"); } },
      { line: 2, note: "Microtasks empty, so the first macrotask runs and prints \"T1\".", apply: (s) => { s.stack = ["cb T1"]; shift(s.macro); s.out.push("T1"); } },
      { line: 3, note: "Inside T1 a promise callback is queued as a microtask.", apply: (s) => { s.micro.push("cb M3"); } },
      { line: 3, note: "After T1 finishes, microtasks drain BEFORE T2: \"M3\" prints.", apply: (s) => { s.stack = ["cb M3"]; shift(s.micro); s.out.push("M3"); } },
      { line: 5, note: "Only now does T2 run. Order: sync, M1, M2, T1, M3, T2.", apply: (s) => { s.stack = ["cb T2"]; shift(s.macro); s.out.push("T2"); } },
      { note: "Done. Rule of thumb: one task, then every microtask, then (maybe) render, repeat.", apply: (s) => { s.stack = []; } },
    ] as Op[],
  },
} satisfies Record<string, { label: string; code: string; ops: Op[] }>;

type Key = keyof typeof SCENARIOS;
const STEPS = Object.fromEntries(
  Object.entries(SCENARIOS).map(([k, v]) => [k, buildSteps<Q, { line?: number; note: string }>(init(), v.ops)]),
) as Record<Key, ReturnType<typeof buildSteps<Q, { line?: number; note: string }>>>;

const OPTIONS = (Object.keys(SCENARIOS) as Key[]).map((k) => ({ value: k, label: SCENARIOS[k].label }));

export default function EventLoopViz() {
  const [key, setKey] = useState<Key>("basics");
  return <Inner key={key} scenario={key} onScenario={setKey} />;
}

function Inner({ scenario, onScenario }: { scenario: Key; onScenario: (k: Key) => void }) {
  const steps = STEPS[scenario];
  const stepper = useStepper(steps.length, 1500);
  const { state: s, line, note } = steps[stepper.step];

  return (
    <VizFrame
      title="The event loop"
      description="Call stack, Web APIs, microtask and macrotask queues."
      controls={<Segmented label="Code sample" value={scenario} onChange={onScenario} options={OPTIONS} />}
      footer={<StepControls stepper={stepper} />}
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <CodeTrace code={SCENARIOS[scenario].code} activeLine={line} />
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Lane title="Call stack" hint="top ↑">
            <AnimatePresence initial={false}>
              {s.stack.length === 0 && <Empty key="e" />}
              {[...s.stack].reverse().map((f, i) => (
                <Chip key={`${s.stack.length - i}-${f}`} tone={i === 0 ? "accent" : "neutral"}>{f}</Chip>
              ))}
            </AnimatePresence>
          </Lane>
          <Lane title="Web APIs" hint="timers, fetch…">
            <AnimatePresence initial={false}>
              {s.web.length === 0 && <Empty key="e" />}
              {s.web.map((w) => <Chip key={w} tone="warning">{w}</Chip>)}
            </AnimatePresence>
          </Lane>
          <Lane title="Microtask queue" hint="drained fully">
            <AnimatePresence initial={false}>
              {s.micro.length === 0 && <Empty key="e" />}
              {s.micro.map((m) => <Chip key={m} tone="teal">{m}</Chip>)}
            </AnimatePresence>
          </Lane>
          <Lane title="Macrotask queue" hint="one per loop">
            <AnimatePresence initial={false}>
              {s.macro.length === 0 && <Empty key="e" />}
              {s.macro.map((m) => <Chip key={m} tone="success">{m}</Chip>)}
            </AnimatePresence>
          </Lane>
          <Lane title="Console" className="sm:col-span-2 min-h-0">
            <div className="flex flex-wrap gap-1.5" aria-label="Console output">
              {s.out.length === 0 && <Empty>no output yet</Empty>}
              {s.out.map((o, i) => <Chip key={`${i}-${o}`}>{o}</Chip>)}
            </div>
          </Lane>
        </div>
      </div>
      <StepNote>{note}</StepNote>
    </VizFrame>
  );
}
