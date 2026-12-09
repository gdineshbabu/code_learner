"use client";

import { useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { CodeTrace, StepControls, StepNote, VizButton, VizFrame, useStepper } from "../viz-kit";
import { Counter, mulberry32, randomInts } from "./_shared-a";
import { cn } from "@/lib/utils";

const CODE = `lo, hi = 0, n - 1
while lo <= hi:
    mid = (lo + hi) // 2
    if a[mid] == target: return mid
    if a[mid] < target: lo = mid + 1
    else: hi = mid - 1
return -1   # not found`;

interface Frame {
  lo: number;
  hi: number;
  mid: number | null;
  cmp: number;
  line: number;
  found: number | null;
  done: boolean;
  note: string;
}

function record(a: number[], target: number): Frame[] {
  const frames: Frame[] = [];
  let lo = 0;
  let hi = a.length - 1;
  let cmp = 0;
  frames.push({ lo, hi, mid: null, cmp, line: 1, found: null, done: false, note: `Search the whole range [0..${hi}] for ${target}.` });
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    frames.push({ lo, hi, mid, cmp, line: 3, found: null, done: false, note: `mid = (${lo} + ${hi}) // 2 = ${mid}, and a[${mid}] = ${a[mid]}.` });
    cmp++;
    if (a[mid] === target) {
      frames.push({ lo, hi, mid, cmp, line: 4, found: mid, done: true, note: `a[${mid}] = ${target}. Found after ${cmp} comparison${cmp > 1 ? "s" : ""}.` });
      return frames;
    }
    if (a[mid] < target) {
      const nlo = mid + 1;
      frames.push({ lo: nlo, hi, mid, cmp, line: 5, found: null, done: false, note: `${a[mid]} < ${target}: the target can only be to the right. Discard [${lo}..${mid}], lo = ${nlo}.` });
      lo = nlo;
    } else {
      const nhi = mid - 1;
      frames.push({ lo, hi: nhi, mid, cmp, line: 6, found: null, done: false, note: `${a[mid]} > ${target}: the target can only be to the left. Discard [${mid}..${hi}], hi = ${nhi}.` });
      hi = nhi;
    }
  }
  frames.push({ lo, hi, mid: null, cmp, line: 7, found: null, done: true, note: `lo (${lo}) > hi (${hi}): the range is empty, so ${target} is not in the array. ${cmp} comparisons.` });
  return frames;
}

const N = 16;

export default function BinarySearch() {
  const [arr, setArr] = useState(() => randomInts(3, N, 1, 99, true).sort((x, y) => x - y));
  const [seed, setSeed] = useState(3);
  const [target, setTarget] = useState(arr[11]);
  const [draft, setDraft] = useState(String(arr[11]));

  const regen = () => {
    const s = seed + 1;
    setSeed(s);
    const next = randomInts(s, N, 1, 99, true).sort((x, y) => x - y);
    setArr(next);
    const t = next[Math.floor(mulberry32(s * 31)() * N)];
    setTarget(t);
    setDraft(String(t));
  };
  const pickMissing = () => {
    let t = 1;
    const rnd = mulberry32(seed * 17 + target);
    for (let k = 0; k < 50; k++) {
      t = 1 + Math.floor(rnd() * 99);
      if (!arr.includes(t)) break;
    }
    setTarget(t);
    setDraft(String(t));
  };

  return (
    <Run
      key={`${arr.join(",")}-${target}`}
      arr={arr}
      target={target}
      controlsExtra={
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const v = Number(draft);
            if (Number.isFinite(v)) setTarget(Math.round(v));
          }}
        >
          <label htmlFor="bs-target" className="text-xs font-medium text-fg-2">
            Target
          </label>
          <input
            id="bs-target"
            inputMode="numeric"
            value={draft}
            onChange={(e) => setDraft(e.target.value.replace(/[^0-9-]/g, ""))}
            className="h-7 w-16 rounded-md border border-line bg-surface px-2 font-mono text-xs text-fg"
          />
          <VizButton type="submit" variant="primary">
            Search
          </VizButton>
          <VizButton onClick={pickMissing}>Try a missing value</VizButton>
          <VizButton onClick={regen}>New array</VizButton>
        </form>
      }
    />
  );
}

function Run({ arr, target, controlsExtra }: { arr: number[]; target: number; controlsExtra: ReactNode }) {
  const reduce = useReducedMotion();
  const [frames] = useState(() => record(arr, target));
  const stepper = useStepper(frames.length, 1100);
  const f = frames[stepper.step];
  const idx = arr.indexOf(target);
  const linear = idx >= 0 ? idx + 1 : arr.length;
  const worst = Math.floor(Math.log2(arr.length)) + 1;

  return (
    <VizFrame
      title="Binary search"
      description="Halve the search range of a sorted array on every comparison."
      controls={<StepControls stepper={stepper} label="Binary search steps" />}
      footer={controlsExtra}
    >
      <div className="overflow-x-auto pb-1">
        <div className="grid min-w-[480px] gap-1" style={{ gridTemplateColumns: `repeat(${arr.length}, minmax(0, 1fr))` }}>
          {arr.map((v, i) => {
            const out = i < f.lo || i > f.hi;
            const isMid = f.mid === i;
            const isFound = f.found === i;
            return (
              <div key={i} className="flex flex-col items-center gap-1">
                <span className="font-mono text-[9px] text-muted">{i}</span>
                <motion.div
                  initial={false}
                  animate={{ opacity: out && !isFound ? 0.3 : 1, scale: isMid && !reduce ? 1.06 : 1 }}
                  transition={{ duration: reduce ? 0 : 0.2 }}
                  className={cn(
                    "flex h-9 w-full items-center justify-center rounded-md border font-mono text-xs tabular-nums",
                    isFound
                      ? "border-success bg-success-soft text-success"
                      : isMid
                        ? "border-accent bg-accent-soft text-accent"
                        : "border-line bg-surface-2 text-fg",
                  )}
                >
                  {v}
                </motion.div>
                <div className="flex h-8 flex-col items-center font-mono text-[9px] font-semibold leading-tight">
                  {i === f.lo && f.lo <= arr.length - 1 && <span className="text-teal">lo</span>}
                  {isMid && <span className="text-accent">mid</span>}
                  {i === f.hi && f.hi >= 0 && <span className="text-warning">hi</span>}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-2 grid gap-3 md:grid-cols-[1fr_auto]">
        <CodeTrace code={CODE} activeLine={f.line} />
        <div className="flex flex-wrap content-start gap-2 md:w-44 md:flex-col">
          <Counter label="Binary comparisons" value={f.cmp} tone="accent" />
          <Counter label="Linear scan would need" value={linear} tone="warning" />
          <Counter label={`Worst case, n=${arr.length}`} value={`${worst} vs ${arr.length}`} />
        </div>
      </div>

      <StepNote>
        <span className="font-mono text-xs text-muted">target = {target} · </span>
        {f.note}
        {f.done && ` A linear scan would have checked ${linear} element${linear > 1 ? "s" : ""}.`}
      </StepNote>
    </VizFrame>
  );
}
