"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Segmented, StepControls, StepNote, VizButton, VizFrame, useStepper } from "../viz-kit";
import { Counter, randomInts } from "./_shared-a";
import { cn } from "@/lib/utils";

type Algo = "bubble" | "insertion" | "selection" | "merge" | "quick";
type Kind = "start" | "compare" | "swap" | "write" | "pivot" | "sorted" | "done";

interface Frame {
  a: number[];
  hi: number[];
  kind: Kind;
  sorted: number[];
  cmp: number;
  sw: number;
  note: string;
  pivot?: number;
  range?: [number, number];
}

const ALGOS: { value: Algo; label: string; big: string }[] = [
  { value: "bubble", label: "Bubble", big: "O(n²)" },
  { value: "insertion", label: "Insertion", big: "O(n²), O(n) if nearly sorted" },
  { value: "selection", label: "Selection", big: "O(n²), at most n−1 swaps" },
  { value: "merge", label: "Merge", big: "O(n log n), extra O(n) memory" },
  { value: "quick", label: "Quick", big: "O(n log n) avg, O(n²) worst" },
];

function record(input: number[], algo: Algo): Frame[] {
  const a = [...input];
  const n = a.length;
  const frames: Frame[] = [];
  const sorted = new Set<number>();
  let cmp = 0;
  let sw = 0;
  const push = (kind: Kind, hi: number[], note: string, extra: Partial<Frame> = {}) =>
    frames.push({ a: [...a], hi, kind, sorted: [...sorted], cmp, sw, note, ...extra });
  const swap = (i: number, j: number) => {
    [a[i], a[j]] = [a[j], a[i]];
    sw++;
  };

  push("start", [], `Unsorted array of ${n} values. Press Play or Next.`);

  if (algo === "bubble") {
    for (let i = 0; i < n - 1; i++) {
      let swapped = false;
      for (let j = 0; j < n - 1 - i; j++) {
        cmp++;
        push("compare", [j, j + 1], `Compare ${a[j]} and ${a[j + 1]}.`);
        if (a[j] > a[j + 1]) {
          swap(j, j + 1);
          swapped = true;
          push("swap", [j, j + 1], `${a[j + 1]} > ${a[j]}, so swap: the larger value bubbles right.`);
        }
      }
      sorted.add(n - 1 - i);
      push("sorted", [n - 1 - i], `Pass ${i + 1} done: ${a[n - 1 - i]} is in its final place.`);
      if (!swapped) {
        for (let k = 0; k < n; k++) sorted.add(k);
        push("sorted", [], "No swaps in this pass, so the array is already sorted — stop early.");
        break;
      }
    }
  } else if (algo === "insertion") {
    for (let i = 1; i < n; i++) {
      let j = i;
      push("pivot", [i], `Take ${a[i]} and insert it into the sorted prefix on the left.`, { pivot: i, range: [0, i] });
      while (j > 0) {
        cmp++;
        push("compare", [j - 1, j], `Compare ${a[j - 1]} with ${a[j]}.`, { range: [0, i] });
        if (a[j - 1] > a[j]) {
          swap(j - 1, j);
          push("swap", [j - 1, j], `${a[j]} is bigger, shift it right.`, { range: [0, i] });
          j--;
        } else break;
      }
      push("sorted", [j], `${a[j]} is placed; the first ${i + 1} items are sorted relative to each other (not yet final).`, { range: [0, i] });
    }
  } else if (algo === "selection") {
    for (let i = 0; i < n - 1; i++) {
      let m = i;
      for (let j = i + 1; j < n; j++) {
        cmp++;
        push("compare", [j, m], `Is ${a[j]} smaller than the current minimum ${a[m]}?`, { pivot: m });
        if (a[j] < a[m]) m = j;
      }
      if (m !== i) {
        swap(i, m);
        push("swap", [i, m], `Swap the minimum ${a[i]} into position ${i}.`);
      }
      sorted.add(i);
      push("sorted", [i], `Position ${i} is final (${a[i]}).`);
    }
    sorted.add(n - 1);
  } else if (algo === "merge") {
    const merge = (lo: number, mid: number, hi: number) => {
      const left = a.slice(lo, mid + 1);
      const right = a.slice(mid + 1, hi + 1);
      let i = 0;
      let j = 0;
      let k = lo;
      push("pivot", [], `Merge [${left.join(", ")}] with [${right.join(", ")}].`, { range: [lo, hi] });
      while (i < left.length && j < right.length) {
        cmp++;
        push("compare", [lo + i, mid + 1 + j], `Compare front items ${left[i]} and ${right[j]}; take the smaller.`, { range: [lo, hi] });
        a[k] = left[i] <= right[j] ? left[i++] : right[j++];
        sw++;
        push("write", [k], `Write ${a[k]} into position ${k}.`, { range: [lo, hi] });
        k++;
      }
      while (i < left.length) {
        a[k] = left[i++];
        sw++;
        push("write", [k], `Copy leftover ${a[k]}.`, { range: [lo, hi] });
        k++;
      }
      while (j < right.length) {
        a[k] = right[j++];
        sw++;
        push("write", [k], `Copy leftover ${a[k]}.`, { range: [lo, hi] });
        k++;
      }
    };
    const sort = (lo: number, hi: number) => {
      if (lo >= hi) return;
      const mid = Math.floor((lo + hi) / 2);
      sort(lo, mid);
      sort(mid + 1, hi);
      merge(lo, mid, hi);
    };
    sort(0, n - 1);
  } else {
    const part = (lo: number, hi: number) => {
      if (lo > hi) return;
      if (lo === hi) {
        sorted.add(lo);
        return;
      }
      const p = a[hi];
      push("pivot", [hi], `Partition [${lo}..${hi}] around pivot ${p} (last element).`, { pivot: hi, range: [lo, hi] });
      let i = lo;
      for (let j = lo; j < hi; j++) {
        cmp++;
        push("compare", [j, hi], `Is ${a[j]} < pivot ${p}?`, { pivot: hi, range: [lo, hi] });
        if (a[j] < p) {
          if (i !== j) {
            swap(i, j);
            push("swap", [i, j], `Yes: move ${a[i]} into the "less than pivot" zone.`, { pivot: hi, range: [lo, hi] });
          }
          i++;
        }
      }
      if (i !== hi) swap(i, hi);
      sorted.add(i);
      push("sorted", [i], `Pivot ${p} lands at index ${i}: everything left is smaller, right is larger.`, { range: [lo, hi] });
      part(lo, i - 1);
      part(i + 1, hi);
    };
    part(0, n - 1);
  }
  for (let k = 0; k < n; k++) sorted.add(k);
  push("done", [], `Sorted with ${cmp} comparisons and ${sw} ${algo === "merge" ? "writes" : "swaps"}.`);
  return frames;
}

const N = 12;

export default function Sorting() {
  const [algo, setAlgo] = useState<Algo>("bubble");
  const [seed, setSeed] = useState(7);
  const [input, setInput] = useState(() => randomInts(7, N, 8, 100));
  const regen = (kind: "random" | "nearly" | "reversed") => {
    const s = seed + 1;
    setSeed(s);
    const base = randomInts(s, N, 8, 100);
    if (kind === "random") setInput(base);
    else if (kind === "reversed") setInput([...base].sort((x, y) => y - x));
    else {
      const b = [...base].sort((x, y) => x - y);
      [b[3], b[4]] = [b[4], b[3]];
      [b[8], b[9]] = [b[9], b[8]];
      setInput(b);
    }
  };
  return <SortRun key={`${algo}-${input.join(",")}`} algo={algo} setAlgo={setAlgo} input={input} regen={regen} />;
}

function SortRun({
  algo,
  setAlgo,
  input,
  regen,
}: {
  algo: Algo;
  setAlgo: (a: Algo) => void;
  input: number[];
  regen: (k: "random" | "nearly" | "reversed") => void;
}) {
  const reduce = useReducedMotion();
  const [frames] = useState(() => record(input, algo));
  const stepper = useStepper(frames.length, 450);
  const f = frames[stepper.step];
  const max = Math.max(...input);
  const meta = ALGOS.find((x) => x.value === algo)!;

  return (
    <VizFrame
      title="Sorting algorithms"
      description={`${meta.label} sort · ${meta.big}`}
      controls={<StepControls stepper={stepper} label="Sorting steps" />}
      footer={
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted">New input:</span>
          <VizButton onClick={() => regen("random")}>Random</VizButton>
          <VizButton onClick={() => regen("nearly")}>Nearly sorted</VizButton>
          <VizButton onClick={() => regen("reversed")}>Reversed</VizButton>
        </div>
      }
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Segmented label="Algorithm" value={algo} onChange={setAlgo} options={ALGOS.map(({ value, label }) => ({ value, label }))} />
        <div className="flex gap-2">
          <Counter label="Comparisons" value={f.cmp} tone="accent" />
          <Counter label={algo === "merge" ? "Writes" : "Swaps"} value={f.sw} tone="warning" />
        </div>
      </div>

      <div className="flex h-44 items-end gap-1 rounded-lg border border-line bg-surface-2/40 px-2 pt-2" role="img" aria-label={`Array: ${f.a.join(", ")}`}>
        {f.a.map((v, i) => {
          const active = f.hi.includes(i);
          const inRange = !f.range || (i >= f.range[0] && i <= f.range[1]);
          const isSorted = f.sorted.includes(i);
          const tone = active
            ? f.kind === "compare"
              ? "bg-accent"
              : f.kind === "swap" || f.kind === "write"
                ? "bg-warning"
                : "bg-success"
            : f.pivot === i
              ? "bg-teal"
              : isSorted
                ? "bg-success/50"
                : "bg-surface-3";
          return (
            <div key={i} className={cn("flex flex-1 flex-col items-center justify-end", !inRange && "opacity-35")}>
              <span className="mb-0.5 font-mono text-[9px] tabular-nums text-muted">{v}</span>
              <motion.div
                className={cn("w-full rounded-t-sm border border-line-strong/50", tone)}
                initial={false}
                animate={{ height: `${(v / max) * 120}px` }}
                transition={{ duration: reduce ? 0 : 0.2 }}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-muted">
        <Legend cls="bg-accent" label="comparing" />
        <Legend cls="bg-warning" label={algo === "merge" ? "writing" : "swapping"} />
        <Legend cls="bg-teal" label={algo === "quick" ? "pivot" : algo === "selection" ? "current min" : "key"} />
        <Legend cls="bg-success/50" label="final position" />
      </div>
      <StepNote>{f.note}</StepNote>
    </VizFrame>
  );
}

function Legend({ cls, label }: { cls: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className={cn("size-2.5 rounded-sm", cls)} />
      {label}
    </span>
  );
}
