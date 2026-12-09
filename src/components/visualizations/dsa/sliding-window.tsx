"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { Segmented, StepControls, StepNote, VizButton, VizFrame, useStepper } from "../viz-kit";

type Problem = "maxsum" | "substring";

interface Frame {
  l: number;
  r: number; // inclusive
  best: [number, number]; // best window [l, r]
  bestVal: number;
  running: string;
  note: string;
  ops: number; // cumulative element touches by sliding window
  extra?: string;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function maxSumFrames(a: number[], k: number): Frame[] {
  const frames: Frame[] = [];
  let sum = 0;
  for (let i = 0; i < k; i++) sum += a[i];
  let best = sum;
  let bestL = 0;
  let ops = k;
  frames.push({ l: 0, r: k - 1, best: [0, k - 1], bestVal: best, running: `sum = ${sum}`, ops, note: `Build the first window of size ${k}: ${a.slice(0, k).join(" + ")} = ${sum}. This is the best so far.` });
  for (let r = k; r < a.length; r++) {
    const out = a[r - k];
    sum = sum + a[r] - out;
    ops += 2;
    const better = sum > best;
    if (better) {
      best = sum;
      bestL = r - k + 1;
    }
    frames.push({
      l: r - k + 1,
      r,
      best: [bestL, bestL + k - 1],
      bestVal: best,
      running: `sum = ${sum}`,
      ops,
      note: `Slide right: add ${a[r]}, drop ${out}. sum = ${sum}. ${better ? "New best!" : `Best stays ${best}.`} Two operations instead of re-adding ${k} numbers.`,
    });
  }
  return frames;
}

function substringFrames(s: string): Frame[] {
  const frames: Frame[] = [];
  const last = new Map<string, number>();
  let l = 0;
  let best: [number, number] = [0, -1];
  let ops = 0;
  for (let r = 0; r < s.length; r++) {
    const ch = s[r];
    const seen = last.get(ch);
    ops++;
    let why = `Extend right to include '${ch}'.`;
    if (seen !== undefined && seen >= l) {
      why = `'${ch}' already in the window at index ${seen}: jump left to ${seen + 1} so the window has no repeats.`;
      l = seen + 1;
    }
    last.set(ch, r);
    const better = r - l + 1 > best[1] - best[0] + 1;
    if (better) best = [l, r];
    const windowChars = s.slice(l, r + 1);
    frames.push({
      l,
      r,
      best,
      bestVal: best[1] - best[0] + 1,
      running: `window = "${windowChars}" (len ${r - l + 1})`,
      ops,
      extra: [...last.entries()].map(([c, i]) => `${c}:${i}`).join("  "),
      note: `${why} ${better ? `New longest: "${windowChars}" (${r - l + 1}).` : `Longest stays ${best[1] - best[0] + 1}.`}`,
    });
  }
  return frames;
}

const STRINGS = ["abcabcbb", "pwwkew", "dvdfabcda", "bbbbb"];

export default function SlidingWindowViz() {
  const reduce = useReducedMotion();
  const [problem, setProblem] = useState<Problem>("maxsum");
  const [arr, setArr] = useState<number[]>([2, 1, 5, 1, 3, 2, 7, 1, 4, 2]);
  const [seed, setSeed] = useState(7);
  const [k, setK] = useState(3);
  const [strIdx, setStrIdx] = useState(0);
  const str = STRINGS[strIdx];

  const frames = problem === "maxsum" ? maxSumFrames(arr, k) : substringFrames(str);
  const stepper = useStepper(frames.length, 1000);
  const f = frames[Math.min(stepper.step, frames.length - 1)];
  const cells: (number | string)[] = problem === "maxsum" ? arr : str.split("");
  const n = cells.length;
  const bruteOps = problem === "maxsum" ? (n - k + 1) * k : (n * (n + 1)) / 2;

  function newArray() {
    const rand = mulberry32(seed);
    setSeed(seed + 1);
    setArr(Array.from({ length: 10 }, () => 1 + Math.floor(rand() * 9)));
    stepper.reset();
  }

  const cellW = 100 / n;

  return (
    <VizFrame
      title="Sliding window"
      description="Move a window across the input, updating a running result instead of recomputing from scratch."
      controls={
        <>
          <Segmented
            label="Problem"
            value={problem}
            onChange={(p) => {
              setProblem(p);
              stepper.reset();
            }}
            options={[
              { value: "maxsum", label: "Max sum (size k)" },
              { value: "substring", label: "Longest unique substring" },
            ]}
          />
          <StepControls stepper={stepper} />
        </>
      }
      footer={
        <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs">
          <span>window [{f.l}, {f.r}]</span>
          <span className="text-success">
            {problem === "maxsum" ? `best sum = ${f.bestVal}` : `best length = ${f.bestVal}`}
          </span>
          <span>
            work: {f.ops} ops (window) vs ~{bruteOps} (brute force)
          </span>
        </div>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-3 text-xs">
        {problem === "maxsum" ? (
          <>
            <label className="flex items-center gap-2 text-muted">
              k = <span className="w-3 font-mono text-fg">{k}</span>
              <input
                type="range"
                min={2}
                max={5}
                value={k}
                onChange={(e) => {
                  setK(Number(e.target.value));
                  stepper.reset();
                }}
                className="accent-accent"
                aria-label="Window size k"
              />
            </label>
            <VizButton onClick={newArray}>New array</VizButton>
          </>
        ) : (
          <VizButton
            onClick={() => {
              setStrIdx((strIdx + 1) % STRINGS.length);
              stepper.reset();
            }}
          >
            Next string
          </VizButton>
        )}
      </div>

      <div className="relative mx-auto max-w-xl pt-6 pb-7">
        <motion.div
          aria-hidden
          className="absolute top-5 bottom-6 rounded-md border-2 border-accent bg-accent/10"
          initial={false}
          animate={{ left: `${f.l * cellW}%`, width: `${(f.r - f.l + 1) * cellW}%` }}
          transition={{ duration: reduce ? 0 : 0.25 }}
        />
        <ol className="relative grid" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }} aria-label="Input">
          {cells.map((c, i) => {
            const inWin = i >= f.l && i <= f.r;
            const inBest = i >= f.best[0] && i <= f.best[1];
            return (
              <li key={i} className="flex flex-col items-center px-0.5">
                <span
                  className={cn(
                    "flex aspect-square w-full max-w-11 items-center justify-center rounded border font-mono text-sm",
                    inWin ? "border-transparent text-fg" : "border-line bg-surface-2 text-muted",
                    i === f.r && "font-semibold",
                  )}
                >
                  {c}
                </span>
                <span className="mt-1 font-mono text-[9px] text-muted">{i}</span>
                <span className={cn("mt-0.5 h-1 w-full rounded-full", inBest ? "bg-success" : "bg-transparent")} />
              </li>
            );
          })}
        </ol>
        <motion.span
          className="absolute top-0 -translate-x-1/2 font-mono text-[10px] text-teal"
          initial={false}
          animate={{ left: `${(f.l + 0.5) * cellW}%` }}
          transition={{ duration: reduce ? 0 : 0.25 }}
        >
          L
        </motion.span>
        <motion.span
          className="absolute top-0 -translate-x-1/2 font-mono text-[10px] text-accent"
          initial={false}
          animate={{ left: `${(f.r + 0.5) * cellW}%` }}
          transition={{ duration: reduce ? 0 : 0.25 }}
        >
          R
        </motion.span>
      </div>

      <div className="grid gap-2 text-xs sm:grid-cols-2">
        <div className="rounded-md border border-line bg-surface-2/60 px-3 py-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Running state</p>
          <p className="mt-1 font-mono text-fg">{f.running}</p>
        </div>
        <div className="rounded-md border border-line bg-surface-2/60 px-3 py-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
            {problem === "maxsum" ? "Best window" : "Last seen index"}
          </p>
          <p className="mt-1 font-mono text-fg">
            {problem === "maxsum"
              ? `[${f.best[0]}, ${f.best[1]}] = ${f.bestVal}`
              : f.extra}
          </p>
        </div>
      </div>
      <p className="mt-2 text-[11px] text-muted">
        <span className="mr-1 inline-block h-1 w-4 rounded-full bg-success align-middle" /> best window so far
      </p>

      <StepNote>{f.note}</StepNote>
    </VizFrame>
  );
}
