"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { VizFrame, useStepper, StepControls, Segmented, StepNote, Lane } from "../viz-kit";
import { cn } from "@/lib/utils";

type Method = "map" | "filter" | "reduce" | "find" | "some" | "every" | "sort";

const INPUT = [3, 8, 1, 6, 4];

const CODE: Record<Method, string> = {
  map: "nums.map((x) => x * 2)",
  filter: "nums.filter((x) => x > 3)",
  reduce: "nums.reduce((acc, x) => acc + x, 0)",
  find: "nums.find((x) => x > 5)",
  some: "nums.some((x) => x > 5)",
  every: "nums.every((x) => x > 2)",
  sort: "nums.sort((a, b) => a - b)",
};

interface Step {
  arr: number[];
  active: number[];
  call: string;
  ret: string;
  result: string;
  note: string;
  done?: boolean;
}

function buildSteps(m: Method): Step[] {
  const steps: Step[] = [];
  const a = [...INPUT];
  const fmt = (xs: (number | string)[]) => `[${xs.join(", ")}]`;
  if (m === "sort") {
    // Insertion sort: what engines use for short arrays (the exact algorithm is implementation-defined).
    let cmp = 0;
    for (let i = 1; i < a.length; i++) {
      let j = i;
      while (j > 0) {
        const r = a[j - 1] - a[j];
        cmp++;
        const swap = r > 0;
        steps.push({
          arr: [...a],
          active: [j - 1, j],
          call: `compare(${a[j - 1]}, ${a[j]})`,
          ret: String(r),
          result: `comparison #${cmp}`,
          note: swap
            ? `Comparator returned ${r} (> 0), so ${a[j]} must come before ${a[j - 1]}: swap them in place.`
            : `Comparator returned ${r} (≤ 0), so the pair is already in order: stop shifting this element.`,
        });
        if (!swap) break;
        [a[j - 1], a[j]] = [a[j], a[j - 1]];
        j--;
      }
    }
    steps.push({ arr: [...a], active: [], call: "—", ret: "—", result: fmt(a), note: "sort() mutated nums in place and returns the same array. Without a comparator, elements are compared as strings, so [10, 9].sort() stays [10, 9].", done: true });
    return steps;
  }

  const out: number[] = [];
  let acc = 0;
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    const base = { arr: a, active: [i] };
    if (m === "map") {
      out.push(x * 2);
      steps.push({ ...base, call: `cb(${x}, ${i})`, ret: String(x * 2), result: fmt(out), note: `Element ${x} → callback returns ${x * 2}, which is placed at index ${i} of the new array.` });
    } else if (m === "filter") {
      const keep = x > 3;
      if (keep) out.push(x);
      steps.push({ ...base, call: `cb(${x}, ${i})`, ret: String(keep), result: fmt(out), note: keep ? `${x} > 3 is true → keep ${x} in the new array.` : `${x} > 3 is false → skip it.` });
    } else if (m === "reduce") {
      const next = acc + x;
      steps.push({ ...base, call: `cb(acc=${acc}, x=${x})`, ret: String(next), result: `acc = ${next}`, note: `Accumulator ${acc} + element ${x} = ${next}. Whatever the callback returns becomes the next acc.` });
      acc = next;
    } else {
      const pass = m === "every" ? x > 2 : x > 5;
      const stops = m === "every" ? !pass : pass;
      const res =
        m === "find" ? (stops ? String(x) : "undefined (so far)") : m === "some" ? (stops ? "true" : "false (so far)") : stops ? "false" : "true (so far)";
      steps.push({
        ...base,
        call: `cb(${x}, ${i})`,
        ret: String(pass),
        result: res,
        note: stops
          ? `Callback returned ${pass} → ${m}() can answer now and short-circuits: the remaining elements are never visited.`
          : `Callback returned ${pass} → not decided yet, move to the next element.`,
      });
      if (stops) {
        steps.push({ arr: a, active: [], call: "—", ret: "—", result: res, note: `${m}() returns ${res} after only ${i + 1} of ${a.length} callbacks.`, done: true });
        return steps;
      }
    }
  }
  const final =
    m === "map" || m === "filter" ? fmt(out) : m === "reduce" ? String(acc) : m === "find" ? "undefined" : m === "some" ? "false" : "true";
  const extra = m === "map" || m === "filter" ? " A new array is returned; nums is unchanged." : "";
  steps.push({ arr: a, active: [], call: "—", ret: "—", result: final, note: `Every element visited. ${m}() returns ${final}.${extra}`, done: true });
  return steps;
}

const OPTIONS = (Object.keys(CODE) as Method[]).map((m) => ({ value: m, label: m }));

export default function ArrayMethodsViz() {
  const [method, setMethod] = useState<Method>("map");
  return <Inner key={method} method={method} setMethod={setMethod} />;
}

function Inner({ method, setMethod }: { method: Method; setMethod: (m: Method) => void }) {
  const reduce = useReducedMotion();
  const steps = buildSteps(method);
  const stepper = useStepper(steps.length, 1000);
  const s = steps[stepper.step];

  return (
    <VizFrame
      title="Array methods, element by element"
      description="Choose a method and step through each callback invocation."
      controls={
        <>
          <Segmented label="Array method" value={method} onChange={setMethod} options={OPTIONS} />
          <StepControls stepper={stepper} />
        </>
      }
      footer={<span>map / filter / reduce / find / some / every return new values and leave the array alone; sort mutates it.</span>}
    >
      <pre className="mb-3 overflow-x-auto rounded-lg border border-code-line bg-code px-3 py-2 font-mono text-[12.5px] text-code-fg">
        {`const nums = [${INPUT.join(", ")}];\n${CODE[method]};`}
      </pre>

      <div className="mb-3 flex flex-wrap gap-2" aria-label="nums array">
        {s.arr.map((v, i) => {
          const active = s.active.includes(i);
          return (
            <motion.div
              key={method === "sort" ? `v${v}` : `i${i}`}
              layout={!reduce}
              transition={{ duration: 0.25 }}
              className={cn(
                "flex w-12 flex-col items-center rounded-md border py-1.5",
                active ? "border-accent bg-accent-soft" : "border-line bg-surface-2",
              )}
            >
              <span className="font-mono text-sm font-semibold text-fg">{v}</span>
              <span className="text-[10px] text-muted">[{i}]</span>
            </motion.div>
          );
        })}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Lane title={method === "sort" ? "Comparator call" : "Callback call"}>
          <span className="font-mono text-xs text-fg">{s.call}</span>
        </Lane>
        <Lane title="Returned">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={stepper.step}
              initial={reduce ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className={cn(
                "font-mono text-xs",
                s.ret === "true" ? "text-success" : s.ret === "false" ? "text-danger" : "text-fg",
              )}
            >
              {s.ret}
            </motion.span>
          </AnimatePresence>
        </Lane>
        <Lane title={s.done ? "Final result" : method === "reduce" ? "Accumulator" : "Result so far"}>
          <span className={cn("font-mono text-xs", s.done ? "font-semibold text-success" : "text-fg")}>{s.result}</span>
        </Lane>
      </div>
      <StepNote>{s.note}</StepNote>
    </VizFrame>
  );
}
