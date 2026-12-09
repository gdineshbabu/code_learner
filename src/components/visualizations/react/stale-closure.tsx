"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CodeTrace, Segmented, StepNote, VizButton, VizFrame } from "../viz-kit";
import { Pill } from "./_shared";
import { cn } from "@/lib/utils";

type Mode = "stale" | "functional" | "ref";

const CODE: Record<Mode, string> = {
  stale: `const [count, setCount] = useState(0);
useEffect(() => {
  const id = setInterval(() => {
    setCount(count + 1); // count from render #1
  }, 1000);
  return () => clearInterval(id);
}, []);`,
  functional: `const [count, setCount] = useState(0);
useEffect(() => {
  const id = setInterval(() => {
    setCount(c => c + 1); // React passes latest
  }, 1000);
  return () => clearInterval(id);
}, []);`,
  ref: `const [count, setCount] = useState(0);
const countRef = useRef(count);
useEffect(() => { countRef.current = count; });
useEffect(() => {
  const id = setInterval(() => {
    setCount(countRef.current + 1);
  }, 1000);
  return () => clearInterval(id);
}, []);`,
};
const ACTIVE_LINE: Record<Mode, number> = { stale: 4, functional: 4, ref: 6 };

interface Render {
  n: number;
  count: number;
}
interface State {
  count: number;
  time: number;
  renders: Render[];
  note: string;
}
const INITIAL: State = {
  count: 0,
  time: 0,
  renders: [{ n: 1, count: 0 }],
  note: "Render #1 ran with count = 0. The effect (deps []) ran once and created the interval callback — a closure over render #1's variables.",
};

export default function StaleClosureViz() {
  const [mode, setMode] = useState<Mode>("stale");
  const [s, setS] = useState<State>(INITIAL);

  const commit = (next: number, time: number, why: string) => {
    if (next === s.count) {
      setS({ ...s, time, note: `${why} → setCount(${next}). Same value as current state, so React bails out: no re-render.` });
      return;
    }
    const n = s.renders[s.renders.length - 1].n + 1;
    setS({ count: next, time, renders: [s.renders[0], ...[...s.renders.slice(1), { n, count: next }].slice(-4)], note: `${why} → render #${n} with count = ${next}.` });
  };

  const tick = () => {
    const t = s.time + 1;
    if (mode === "stale") commit(1, t, `t=${t}s: the callback still sees count = 0 from render #1, computes 0 + 1`);
    else if (mode === "functional") commit(s.count + 1, t, `t=${t}s: React calls c => c + 1 with the latest state ${s.count}`);
    else commit(s.count + 1, t, `t=${t}s: countRef.current is ${s.count} (refs are one shared box, updated after each render)`);
  };

  const addTen = () => commit(s.count + 10, s.time, `Button click: setCount(c => c + 10) from the latest render`);

  const latest = s.renders[s.renders.length - 1];
  const wrong = mode === "stale" && s.count !== s.time && s.time > 0;

  return (
    <VizFrame
      title="Stale closures in timers"
      description="Every render has its own count. An interval created once keeps the variables of the render that created it."
      controls={
        <Segmented
          label="Update strategy"
          value={mode}
          onChange={(m) => {
            setMode(m);
            setS(INITIAL);
          }}
          options={[
            { value: "stale", label: "count + 1" },
            { value: "functional", label: "c => c + 1" },
            { value: "ref", label: "useRef" },
          ]}
        />
      }
      footer={
        <div className="flex flex-wrap items-center gap-2">
          <VizButton variant="primary" onClick={tick}>Interval fires (+1s)</VizButton>
          <VizButton onClick={addTen}>Click “+10”</VizButton>
          <VizButton onClick={() => setS(INITIAL)}>Reset</VizButton>
          <Pill>t = {s.time}s</Pill>
        </div>
      }
    >
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <CodeTrace code={CODE[mode]} activeLine={ACTIVE_LINE[mode]} className="text-[11.5px]" />
        <div className="flex flex-col gap-3">
          <div className="flex items-baseline gap-3">
            <span className="text-xs text-muted">count on screen</span>
            <motion.span key={`${s.count}-${latest.n}`} initial={{ scale: 1.3 }} animate={{ scale: 1 }} transition={{ duration: 0.2 }} className={cn("font-mono text-2xl font-semibold", wrong ? "text-danger" : "text-fg")}>
              {s.count}
            </motion.span>
          </div>
          <div>
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted">Renders (each a snapshot)</p>
            <ol className="flex flex-wrap gap-1.5">
              <AnimatePresence initial={false}>
                {s.renders.map((r) => (
                  <motion.li
                    key={r.n}
                    layout
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.2 }}
                    className={cn(
                      "rounded-md border px-2 py-1 font-mono text-[11px]",
                      mode === "stale" && r.n === 1 ? "border-danger bg-danger-soft text-fg" : r.n === latest.n ? "border-accent bg-accent-soft text-fg" : "border-line bg-surface-2 text-muted",
                    )}
                  >
                    #{r.n} count={r.count}
                  </motion.li>
                ))}
              </AnimatePresence>
            </ol>
          </div>
          <div className="rounded-lg border border-line bg-surface-2/60 p-2 text-xs text-fg-2">
            {mode === "stale" && (
              <>
                Interval closure → <Pill tone="danger">render #1: count = 0</Pill> forever, because deps are [] and the effect never re-runs.
              </>
            )}
            {mode === "functional" && (
              <>
                Interval closure only uses <Pill tone="success">setCount</Pill>, which is stable. The updater reads the queued state, not the closure.
              </>
            )}
            {mode === "ref" && (
              <>
                Interval closure → <Pill tone="teal">countRef = {`{ current: ${s.count} }`}</Pill> — the same object every render, so it always reads the latest value.
              </>
            )}
          </div>
        </div>
      </div>
      <StepNote>{s.note}</StepNote>
    </VizFrame>
  );
}
