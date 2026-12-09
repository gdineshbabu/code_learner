"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CodeTrace, StepNote, VizButton, VizFrame } from "../viz-kit";
import { cn } from "@/lib/utils";

const CODE = `function makeCounter(step) {
  let count = 0;
  return function increment() {
    count += step;
    return count;
  };
}

const a = makeCounter(1);
const b = makeCounter(10);
a(); a(); b();`;

const NAMES = ["a", "b", "c"] as const;
const STEPS = [1, 10, 100];

interface Counter {
  name: string;
  step: number;
  count: number;
  env: number;
}
interface State {
  counters: Counter[];
  lastEnv: number | null;
  line: number;
  note: string;
}

const INITIAL: State = {
  counters: [],
  lastEnv: null,
  line: 1,
  note: "Nothing has run yet. Create a counter: makeCounter runs, returns an inner function, and its frame is popped.",
};

export default function ClosureViz() {
  const [s, setS] = useState<State>(INITIAL);
  const reduce = useReducedMotion();
  const canCreate = s.counters.length < NAMES.length;

  const create = () =>
    setS((prev) => {
      if (prev.counters.length >= NAMES.length) return prev;
      const i = prev.counters.length;
      const c: Counter = { name: NAMES[i], step: STEPS[i], count: 0, env: i + 1 };
      return {
        counters: [...prev.counters, c],
        lastEnv: c.env,
        line: 8 + Math.min(i, 1),
        note: `makeCounter(${c.step}) created a new environment #${c.env} { step: ${c.step}, count: 0 } and returned increment. makeCounter's stack frame is gone, but the environment survives because ${c.name}.[[Environment]] still points at it.`,
      };
    });

  const call = (env: number) =>
    setS((prev) => {
      const counters = prev.counters.map((c) => (c.env === env ? { ...c, count: c.count + c.step } : c));
      const c = counters.find((x) => x.env === env)!;
      return {
        counters,
        lastEnv: env,
        line: 4,
        note: `${c.name}() looks up count: not local, so it follows its [[Environment]] link to environment #${env} and updates it to ${c.count}. Other counters have their own environment and are untouched.`,
      };
    });

  return (
    <VizFrame
      title="Closures"
      description="An inner function keeps a live link to the scope it was created in."
      controls={
        <>
          <VizButton variant="primary" onClick={create} disabled={!canCreate}>
            {canCreate ? `const ${NAMES[s.counters.length]} = makeCounter(${STEPS[s.counters.length]})` : "Max 3 counters"}
          </VizButton>
          <VizButton onClick={() => setS(INITIAL)} disabled={s.counters.length === 0}>
            Reset
          </VizButton>
        </>
      }
      footer={<span className="text-xs text-muted">Tip: call one counter several times, then another. Each keeps its own private count.</span>}
    >
      <div className="grid gap-4 md:grid-cols-2">
        <CodeTrace code={CODE} activeLine={s.line} />
        <div className="flex flex-col gap-3">
          <div className="rounded-lg border border-line bg-surface-2/50 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Global environment</p>
            <p className="mt-1 font-mono text-xs text-fg-2">makeCounter: ƒ</p>
            {s.counters.length === 0 && <p className="mt-1 text-xs italic text-muted">no counters yet</p>}
          </div>
          <AnimatePresence initial={false}>
            {s.counters.map((c) => (
              <motion.div
                key={c.env}
                layout={!reduce}
                initial={reduce ? false : { opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22 }}
                className="flex flex-col gap-2 sm:flex-row sm:items-stretch"
              >
                <div className="flex flex-1 items-center justify-between gap-2 rounded-lg border border-line bg-surface px-3 py-2">
                  <span className="font-mono text-xs text-fg">
                    {c.name}: ƒ increment
                    <span className="block text-[11px] text-muted">[[Environment]] → #{c.env}</span>
                  </span>
                  <VizButton onClick={() => call(c.env)} aria-label={`Call ${c.name}()`}>
                    {c.name}()
                  </VizButton>
                </div>
                <span aria-hidden className="self-center text-muted">→</span>
                <div
                  className={cn(
                    "flex-1 rounded-lg border px-3 py-2 font-mono text-xs transition-colors",
                    s.lastEnv === c.env ? "border-teal/50 bg-teal-soft" : "border-line bg-surface-2/50",
                  )}
                >
                  <span className="text-[11px] text-muted">makeCounter env #{c.env} (retained)</span>
                  <div className="mt-0.5 flex gap-3 text-fg">
                    <span>step: {c.step}</span>
                    <span>
                      count:{" "}
                      <motion.span
                        key={c.count}
                        initial={reduce ? false : { scale: 1.4 }}
                        animate={{ scale: 1 }}
                        transition={{ duration: 0.2 }}
                        className="inline-block font-semibold text-teal"
                      >
                        {c.count}
                      </motion.span>
                    </span>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          <p className="text-xs text-muted">Call stack after makeCounter returns: <span className="font-mono">(global)</span> only.</p>
        </div>
      </div>
      <StepNote>{s.note}</StepNote>
    </VizFrame>
  );
}
