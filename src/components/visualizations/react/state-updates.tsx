"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CodeTrace, Lane, Segmented, StepControls, StepNote, VizFrame, useStepper } from "../viz-kit";
import { Pill } from "./_shared";
import { cn } from "@/lib/utils";

type Update = { kind: "value"; expr: string; value: number } | { kind: "fn"; expr: string; add: number };

interface Scenario {
  label: string;
  calls: Update[];
}

/** All scenarios start from count = 0 inside the click handler. */
const SCENARIOS: Record<string, Scenario> = {
  direct: {
    label: "count + 1 ×3",
    calls: [
      { kind: "value", expr: "setCount(count + 1)", value: 1 },
      { kind: "value", expr: "setCount(count + 1)", value: 1 },
      { kind: "value", expr: "setCount(count + 1)", value: 1 },
    ],
  },
  functional: {
    label: "c => c + 1 ×3",
    calls: [
      { kind: "fn", expr: "setCount(c => c + 1)", add: 1 },
      { kind: "fn", expr: "setCount(c => c + 1)", add: 1 },
      { kind: "fn", expr: "setCount(c => c + 1)", add: 1 },
    ],
  },
  mixed: {
    label: "mixed",
    calls: [
      { kind: "value", expr: "setCount(count + 5)", value: 5 },
      { kind: "fn", expr: "setCount(c => c + 1)", add: 1 },
      { kind: "value", expr: "setCount(42)", value: 42 },
    ],
  },
};
type Key = keyof typeof SCENARIOS;

interface Frame {
  line?: number;
  queued: number;
  processed: number;
  value: number;
  renders: number;
  note: string;
}

function buildFrames(s: Scenario): Frame[] {
  const f: Frame[] = [{ line: 1, queued: 0, processed: 0, value: 0, renders: 1, note: "Click! The handler runs with the snapshot from the current render: count is 0 for the whole handler." }];
  s.calls.forEach((c, i) => {
    f.push({
      line: i + 2,
      queued: i + 1,
      processed: 0,
      value: 0,
      renders: 1,
      note:
        c.kind === "value"
          ? `${c.expr} evaluates its argument now (count is still 0) and queues "replace with ${c.value}". Nothing re-renders yet.`
          : `${c.expr} queues the updater function itself. It will receive the latest pending value later.`,
    });
  });
  f.push({ line: 5, queued: s.calls.length, processed: 0, value: 0, renders: 1, note: "The handler finished. React 19 batches every update from this event into a single re-render." });
  let v = 0;
  s.calls.forEach((c, i) => {
    const prev = v;
    v = c.kind === "value" ? c.value : v + c.add;
    f.push({
      queued: s.calls.length,
      processed: i + 1,
      value: v,
      renders: 1,
      note: c.kind === "value" ? `Processing queue item ${i + 1}: replace ${prev} with ${c.value}.` : `Processing queue item ${i + 1}: updater receives ${prev} and returns ${v}.`,
    });
  });
  f.push({ queued: s.calls.length, processed: s.calls.length, value: v, renders: 2, note: `One re-render with count = ${v}. Three setter calls, but only one render.` });
  return f;
}

function Inner({ scenario, picker }: { scenario: Scenario; picker: React.ReactNode }) {
  const frames = buildFrames(scenario);
  const stepper = useStepper(frames.length, 1300);
  const fr = frames[stepper.step];
  const code = ["function handleClick() {", ...scenario.calls.map((c) => `  ${c.expr};`), "}"].join("\n");

  return (
    <VizFrame
      title="Batched state updates"
      description="Step through one click. Updates are queued, then processed in order during the next render."
      controls={
        <>
          {picker}
          <StepControls stepper={stepper} />
        </>
      }
      footer={
        <span className="flex flex-wrap gap-2">
          <Pill>count in handler: 0</Pill>
          <Pill tone="accent">renders: {fr.renders}</Pill>
          <Pill tone={fr.renders === 2 ? "success" : "neutral"}>count on screen: {fr.renders === 2 ? fr.value : 0}</Pill>
        </span>
      }
    >
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <CodeTrace code={code} activeLine={fr.line} />
        <Lane title="Update queue" hint={fr.processed ? "processing during render" : "pending"}>
          <AnimatePresence initial={false}>
            {scenario.calls.slice(0, fr.queued).map((c, i) => {
              const done = i < fr.processed;
              const current = i === fr.processed - 1;
              return (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className={cn(
                    "flex items-center justify-between rounded-md border px-2 py-1.5 font-mono text-xs",
                    current ? "border-accent bg-accent-soft text-fg" : done ? "border-line bg-surface-2 text-muted" : "border-line bg-surface text-fg-2",
                  )}
                >
                  <span>{c.kind === "value" ? `replace → ${c.value}` : "c => c + 1"}</span>
                  {done && <span className="text-[11px]">{current ? "← now" : "done"}</span>}
                </motion.div>
              );
            })}
          </AnimatePresence>
          {fr.queued === 0 && <p className="text-xs text-muted">empty</p>}
          <div className="mt-auto flex items-center justify-between border-t border-line pt-2 text-xs">
            <span className="text-muted">pending value</span>
            <motion.span key={fr.value} initial={{ scale: 1.25 }} animate={{ scale: 1 }} transition={{ duration: 0.2 }} className="font-mono text-sm font-semibold text-fg">
              {fr.value}
            </motion.span>
          </div>
        </Lane>
      </div>
      <StepNote>{fr.note}</StepNote>
    </VizFrame>
  );
}

export default function StateUpdatesViz() {
  const [key, setKey] = useState<Key>("direct");
  const picker = (
    <Segmented
      label="Scenario"
      value={key}
      onChange={setKey}
      options={(Object.keys(SCENARIOS) as Key[]).map((k) => ({ value: k, label: SCENARIOS[k].label }))}
    />
  );
  return <Inner key={key} scenario={SCENARIOS[key]} picker={picker} />;
}
