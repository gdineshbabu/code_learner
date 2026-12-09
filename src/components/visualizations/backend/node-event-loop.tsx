"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { CodeTrace, Lane, Segmented, StepControls, StepNote, VizFrame, useStepper } from "../viz-kit";

type Phase = "timers" | "pending" | "poll" | "check" | "close";
type Micro = "nextTick" | "promise";
type QName = Phase | Micro;

interface Task {
  label: string;
  line: number;
  logs?: string[];
  note: string;
  schedule?: { q: QName; task: Task }[];
}

interface Snap {
  phase: Phase | "main" | "done";
  running: string | null;
  line?: number;
  queues: Record<QName, string[]>;
  output: string[];
  note: string;
}

const PHASES: { id: Phase; label: string; hint: string }[] = [
  { id: "timers", label: "timers", hint: "setTimeout / setInterval" },
  { id: "pending", label: "pending", hint: "deferred system errors" },
  { id: "poll", label: "poll", hint: "I/O callbacks" },
  { id: "check", label: "check", hint: "setImmediate" },
  { id: "close", label: "close", hint: "'close' handlers" },
];

const ORDER: QName[] = ["timers", "pending", "poll", "check", "close", "nextTick", "promise"];

function simulate(main: Task, intro: string): Snap[] {
  const q = Object.fromEntries(ORDER.map((k) => [k, [] as Task[]])) as Record<QName, Task[]>;
  const out: string[] = [];
  const snaps: Snap[] = [];
  const snap = (phase: Snap["phase"], t: Task | null, note: string) =>
    snaps.push({
      phase,
      running: t?.label ?? null,
      line: t?.line,
      output: [...out],
      note,
      queues: Object.fromEntries(ORDER.map((k) => [k, q[k].map((x) => x.label)])) as Record<QName, string[]>,
    });
  const run = (phase: Snap["phase"], t: Task) => {
    out.push(...(t.logs ?? []));
    for (const s of t.schedule ?? []) q[s.q].push(s.task);
    snap(phase, t, t.note);
  };
  const drainMicro = (phase: Snap["phase"]) => {
    while (q.nextTick.length || q.promise.length) {
      while (q.nextTick.length) run(phase, q.nextTick.shift()!);
      while (q.promise.length) run(phase, q.promise.shift()!);
    }
  };

  snap("main", null, intro);
  run("main", main);
  drainMicro("main");
  for (let iter = 0; iter < 4 && PHASES.some((p) => q[p.id].length); iter++) {
    for (const p of PHASES) {
      // Only callbacks queued before the phase started run now; new ones wait for the next loop iteration.
      const batch = q[p.id].splice(0);
      for (const t of batch) {
        run(p.id, t);
        drainMicro(p.id);
      }
    }
  }
  snap("done", null, "Every queue is empty and no handles are open, so the event loop exits and the process ends.");
  return snaps;
}

const log = (s: string) => `() => log('${s}')`;

type ScenarioId = "basic" | "io" | "between";

const SCENARIOS: Record<ScenarioId, { label: string; code: string; intro: string; main: Task }> = {
  basic: {
    label: "Sync vs micro vs macro",
    code: `console.log('start');
setTimeout(() => console.log('timeout'), 0);
setImmediate(() => console.log('immediate'));
Promise.resolve().then(() => console.log('promise'));
process.nextTick(() => console.log('nextTick'));
console.log('end');`,
    intro: "The main module runs to completion first, synchronously, on the call stack.",
    main: {
      label: "main module",
      line: 6,
      logs: ["start", "end"],
      note: "Synchronous code logs 'start' and 'end'. setTimeout goes to the timers queue, setImmediate to the check queue, .then to the promise microtask queue, nextTick to the nextTick queue.",
      schedule: [
        {
          q: "timers",
          task: {
            label: log("timeout"),
            line: 2,
            logs: ["timeout"],
            note: "Timers phase: the 0 ms (really 1 ms) timer is due. From the main module this race with setImmediate is not guaranteed; here the timer was already expired.",
          },
        },
        {
          q: "check",
          task: {
            label: log("immediate"),
            line: 3,
            logs: ["immediate"],
            note: "Check phase: setImmediate callbacks run right after poll.",
          },
        },
        { q: "promise", task: { label: log("promise"), line: 4, logs: ["promise"], note: "Then the promise microtask queue is drained." } },
        {
          q: "nextTick",
          task: {
            label: log("nextTick"),
            line: 5,
            logs: ["nextTick"],
            note: "Before the loop even starts, Node drains process.nextTick callbacks first, even though it was scheduled last.",
          },
        },
      ],
    },
  },
  io: {
    label: "Inside an I/O callback",
    code: `const fs = require('fs');
fs.readFile(__filename, () => {
  setTimeout(() => console.log('timeout'), 0);
  setImmediate(() => console.log('immediate'));
  process.nextTick(() => console.log('nextTick'));
});`,
    intro: "fs.readFile hands the read to libuv's thread pool. Its callback will be delivered in the poll phase.",
    main: {
      label: "main module",
      line: 2,
      note: "readFile starts the I/O and returns immediately. Nothing is logged yet; the read completes in the background and its callback waits for poll.",
      schedule: [
        {
          q: "poll",
          task: {
            label: "readFile callback",
            line: 4,
            note: "Poll phase: the I/O callback runs. It schedules a timer, an immediate and a nextTick.",
            schedule: [
              {
                q: "timers",
                task: {
                  label: log("timeout"),
                  line: 3,
                  logs: ["timeout"],
                  note: "Only on the next loop iteration does the timers phase come round, so the timer fires last.",
                },
              },
              {
                q: "check",
                task: {
                  label: log("immediate"),
                  line: 4,
                  logs: ["immediate"],
                  note: "Check comes straight after poll, so setImmediate always beats setTimeout(0) inside an I/O callback. This order is deterministic.",
                },
              },
              {
                q: "nextTick",
                task: {
                  label: log("nextTick"),
                  line: 5,
                  logs: ["nextTick"],
                  note: "Microtasks drain between callbacks: the nextTick runs as soon as the I/O callback returns, before leaving poll.",
                },
              },
            ],
          },
        },
      ],
    },
  },
  between: {
    label: "Microtasks between callbacks",
    code: `setTimeout(() => {
  console.log('timeout 1');
  Promise.resolve().then(() => console.log('promise 1'));
  process.nextTick(() => console.log('tick 1'));
}, 0);
setTimeout(() => {
  console.log('timeout 2');
  Promise.resolve().then(() => console.log('promise 2'));
}, 0);`,
    intro: "Two timers are due in the same timers phase. Watch when their microtasks run.",
    main: {
      label: "main module",
      line: 6,
      note: "Both timers are registered. No microtasks yet, so the event loop starts.",
      schedule: [
        {
          q: "timers",
          task: {
            label: "timer 1 callback",
            line: 2,
            logs: ["timeout 1"],
            note: "Timer 1 runs and queues a promise reaction and a nextTick.",
            schedule: [
              {
                q: "promise",
                task: {
                  label: log("promise 1"),
                  line: 3,
                  logs: ["promise 1"],
                  note: "Then promises. Since Node 11 this happens after each timer callback, not after the whole phase.",
                },
              },
              {
                q: "nextTick",
                task: {
                  label: log("tick 1"),
                  line: 4,
                  logs: ["tick 1"],
                  note: "Before timer 2 runs, microtasks drain: nextTick queue first...",
                },
              },
            ],
          },
        },
        {
          q: "timers",
          task: {
            label: "timer 2 callback",
            line: 7,
            logs: ["timeout 2"],
            note: "Only now does timer 2 run, still in the same timers phase.",
            schedule: [
              {
                q: "promise",
                task: {
                  label: log("promise 2"),
                  line: 8,
                  logs: ["promise 2"],
                  note: "Its promise reaction drains immediately afterwards.",
                },
              },
            ],
          },
        },
      ],
    },
  },
};

function Chip({ label, tone }: { label: string; tone: "accent" | "teal" | "warning" }) {
  const reduce = useReducedMotion();
  return (
    <motion.span
      layout={!reduce}
      initial={reduce ? false : { opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={{ duration: 0.2 }}
      className={cn(
        "block truncate rounded border px-1.5 py-0.5 font-mono text-[10.5px]",
        tone === "accent" && "border-accent/30 bg-accent-soft text-fg",
        tone === "teal" && "border-teal/30 bg-teal-soft text-fg",
        tone === "warning" && "border-warning/30 bg-warning-soft text-fg",
      )}
    >
      {label}
    </motion.span>
  );
}

export default function NodeEventLoop() {
  const [scenario, setScenario] = useState<ScenarioId>("basic");
  const sc = SCENARIOS[scenario];
  const snaps = useMemo(() => simulate(SCENARIOS[scenario].main, SCENARIOS[scenario].intro), [scenario]);
  const stepper = useStepper(snaps.length, 1400);
  const s = snaps[Math.min(stepper.step, snaps.length - 1)];
  const picker = (
    <Segmented
      label="Scenario"
      value={scenario}
      onChange={(v) => {
        setScenario(v);
        stepper.reset();
      }}
      options={(Object.keys(SCENARIOS) as ScenarioId[]).map((k) => ({ value: k, label: SCENARIOS[k].label }))}
    />
  );

  return (
    <VizFrame
      title="Node.js event loop"
      description="libuv phases with nextTick and promise microtasks drained between callbacks."
      controls={
        <>
          {picker}
          <StepControls stepper={stepper} />
        </>
      }
      footer="Order per iteration: timers, pending, poll, check, close. After every single callback Node drains process.nextTick first, then promise microtasks."
    >
      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-3">
          <CodeTrace code={sc.code} activeLine={s.line} />
          <Lane title="Console output">
            <div className="flex flex-wrap gap-1.5 font-mono text-xs" aria-label="Console output">
              <AnimatePresence initial={false}>
                {s.output.map((o, i) => (
                  <Chip key={`${i}-${o}`} label={`${i + 1}. ${o}`} tone="teal" />
                ))}
              </AnimatePresence>
              {s.output.length === 0 && <span className="text-muted">(nothing yet)</span>}
            </div>
          </Lane>
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          <div className="rounded-md border border-line bg-surface-2/50 px-3 py-2 text-xs">
            <span className="text-muted">Running: </span>
            <span className="font-mono text-fg">{s.running ?? (s.phase === "done" ? "nothing (exit)" : "idle")}</span>
            {s.phase === "main" && <span className="ml-2 rounded bg-surface-3 px-1.5 py-0.5 text-[10px] text-fg-2">main script</span>}
          </div>
          <ol className="grid grid-cols-1 gap-1.5 sm:grid-cols-5" aria-label="Event loop phases">
            {PHASES.map((p) => {
              const active = s.phase === p.id;
              return (
                <li
                  key={p.id}
                  aria-current={active ? "step" : undefined}
                  className={cn(
                    "flex min-h-20 flex-col gap-1 rounded-md border p-1.5 transition-colors",
                    active ? "border-accent bg-accent-soft/70" : "border-line bg-surface",
                  )}
                >
                  <span className={cn("text-[11px] font-semibold", active ? "text-accent" : "text-fg-2")}>{p.label}</span>
                  <span className="text-[9.5px] leading-tight text-muted">{p.hint}</span>
                  <AnimatePresence initial={false}>
                    {s.queues[p.id].map((l, i) => (
                      <Chip key={`${l}-${i}`} label={l} tone="accent" />
                    ))}
                  </AnimatePresence>
                </li>
              );
            })}
          </ol>
          <div className="grid grid-cols-2 gap-2">
            <Lane title="nextTick queue" hint="drains 1st">
              <AnimatePresence initial={false}>
                {s.queues.nextTick.map((l, i) => (
                  <Chip key={`${l}-${i}`} label={l} tone="warning" />
                ))}
              </AnimatePresence>
            </Lane>
            <Lane title="Promise queue" hint="drains 2nd">
              <AnimatePresence initial={false}>
                {s.queues.promise.map((l, i) => (
                  <Chip key={`${l}-${i}`} label={l} tone="warning" />
                ))}
              </AnimatePresence>
            </Lane>
          </div>
        </div>
      </div>
      <StepNote>{s.note}</StepNote>
    </VizFrame>
  );
}
