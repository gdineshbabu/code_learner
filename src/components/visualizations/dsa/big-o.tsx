"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Segmented, StepNote, VizButton, VizFrame } from "../viz-kit";
import { cn } from "@/lib/utils";

type Key = "1" | "log" | "n" | "nlog" | "n2" | "2n";

const CURVES: { key: Key; label: string; f: (n: number) => number; stroke: string; text: string; example: string }[] = [
  { key: "1", label: "O(1)", f: () => 1, stroke: "stroke-success", text: "text-success", example: "array index, hash lookup" },
  { key: "log", label: "O(log n)", f: (n) => Math.max(1, Math.log2(n)), stroke: "stroke-teal", text: "text-teal", example: "binary search" },
  { key: "n", label: "O(n)", f: (n) => n, stroke: "stroke-accent", text: "text-accent", example: "linear scan" },
  { key: "nlog", label: "O(n log n)", f: (n) => n * Math.max(1, Math.log2(n)), stroke: "stroke-fg-2", text: "text-fg-2", example: "merge sort" },
  { key: "n2", label: "O(n²)", f: (n) => n * n, stroke: "stroke-warning", text: "text-warning", example: "nested loops, bubble sort" },
  { key: "2n", label: "O(2ⁿ)", f: (n) => 2 ** n, stroke: "stroke-danger", text: "text-danger", example: "all subsets, naive fib" },
];

const W = 360;
const H = 220;
const PAD = { l: 36, r: 10, t: 10, b: 24 };
const MAX_N = 40;

function fmt(v: number): string {
  if (v < 1000) return Number.isInteger(v) ? String(v) : v.toFixed(1);
  if (v < 1e6) return `${(v / 1e3).toFixed(1)}K`;
  if (v < 1e9) return `${(v / 1e6).toFixed(1)}M`;
  if (v < 1e12) return `${(v / 1e9).toFixed(1)}B`;
  return v.toExponential(1);
}

/** At ~1 ns per basic operation, how long would this take? */
function timeAt(ops: number): string {
  const s = ops * 1e-9;
  if (s < 1e-6) return `${(s * 1e9).toFixed(0)} ns`;
  if (s < 1e-3) return `${(s * 1e6).toFixed(1)} µs`;
  if (s < 1) return `${(s * 1e3).toFixed(1)} ms`;
  if (s < 3600) return `${s.toFixed(1)} s`;
  if (s < 86400 * 365) return `${(s / 3600).toFixed(1)} h`;
  return `${(s / (86400 * 365)).toExponential(1)} yr`;
}

export default function BigO() {
  const reduce = useReducedMotion();
  const [n, setN] = useState(10);
  const [scale, setScale] = useState<"linear" | "log">("linear");
  const [hidden, setHidden] = useState<Set<Key>>(new Set());

  const visible = CURVES.filter((c) => !hidden.has(c.key));
  // Linear scale: y max follows the biggest visible curve at the current n (so you can "zoom" by changing n).
  const yMaxLin = Math.max(2, ...visible.map((c) => c.f(n)));
  const yMaxLog = Math.log10(Math.max(10, ...visible.map((c) => c.f(MAX_N))));
  const xMax = scale === "linear" ? n : MAX_N;

  const sx = (x: number) => PAD.l + ((x - 1) / Math.max(1, xMax - 1)) * (W - PAD.l - PAD.r);
  const sy = (y: number) => {
    const t = scale === "linear" ? Math.min(y, yMaxLin * 1.05) / yMaxLin : Math.log10(Math.max(1, y)) / yMaxLog;
    return H - PAD.b - Math.min(1.05, t) * (H - PAD.t - PAD.b);
  };

  const path = (f: (n: number) => number) => {
    const pts: string[] = [];
    const steps = 80;
    for (let i = 0; i <= steps; i++) {
      const x = 1 + ((xMax - 1) * i) / steps;
      pts.push(`${i === 0 ? "M" : "L"}${sx(x).toFixed(1)},${sy(f(x)).toFixed(1)}`);
    }
    return pts.join(" ");
  };

  const toggle = (k: Key) =>
    setHidden((h) => {
      const next = new Set(h);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });

  const ops2n = 2 ** n;
  const opsN2 = n * n;

  return (
    <VizFrame
      title="Big-O growth"
      description="How the number of operations grows as the input size n grows."
      controls={
        <Segmented
          label="Y axis scale"
          value={scale}
          onChange={setScale}
          options={[
            { value: "linear", label: "Linear y" },
            { value: "log", label: "Log y" },
          ]}
        />
      }
      footer={
        <span>
          Constants and lower-order terms are dropped: 3n² + 5n + 2 is still O(n²). Big-O describes the <em>shape</em> of growth, not
          the exact time.
        </span>
      }
    >
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <label htmlFor="bigo-n" className="text-xs font-medium text-fg-2">
          n = <span className="font-mono tabular-nums text-fg">{n}</span>
        </label>
        <input
          id="bigo-n"
          type="range"
          min={2}
          max={MAX_N}
          value={n}
          onChange={(e) => setN(Number(e.target.value))}
          className="w-full max-w-64 accent-accent"
        />
      </div>

      <div className="grid gap-4 md:grid-cols-[1.2fr_1fr]">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-lg border border-line bg-surface-2/40" role="img" aria-label={`Growth curves up to n = ${xMax}`}>
          <line x1={PAD.l} y1={H - PAD.b} x2={W - PAD.r} y2={H - PAD.b} className="stroke-line-strong" />
          <line x1={PAD.l} y1={PAD.t} x2={PAD.l} y2={H - PAD.b} className="stroke-line-strong" />
          <text x={W - PAD.r} y={H - 8} textAnchor="end" className="fill-muted text-[9px]">
            n → {xMax}
          </text>
          <text x={4} y={PAD.t + 8} className="fill-muted text-[9px]">
            ops
          </text>
          <text x={PAD.l - 4} y={PAD.t + 10} textAnchor="end" className="fill-muted font-mono text-[8px]">
            {scale === "linear" ? fmt(yMaxLin) : `1e${yMaxLog.toFixed(0)}`}
          </text>
          {scale === "log" && (
            <line x1={sx(n)} y1={PAD.t} x2={sx(n)} y2={H - PAD.b} className="stroke-accent" strokeDasharray="3 3" />
          )}
          {visible.map((c) => (
            <motion.path
              key={c.key}
              fill="none"
              strokeWidth={2}
              className={c.stroke}
              initial={false}
              animate={{ d: path(c.f) }}
              transition={{ duration: reduce ? 0 : 0.25 }}
            />
          ))}
        </svg>

        <table className="w-full text-xs">
          <caption className="sr-only">Operation counts at n = {n}</caption>
          <thead>
            <tr className="border-b border-line text-left text-muted">
              <th className="py-1 font-medium">Show</th>
              <th className="py-1 font-medium">Class</th>
              <th className="py-1 text-right font-medium">ops @ n={n}</th>
              <th className="py-1 text-right font-medium">~time</th>
            </tr>
          </thead>
          <tbody>
            {CURVES.map((c) => {
              const v = c.f(n);
              return (
                <tr key={c.key} className={cn("border-b border-line/60", hidden.has(c.key) && "opacity-50")}>
                  <td className="py-1">
                    <input
                      type="checkbox"
                      checked={!hidden.has(c.key)}
                      onChange={() => toggle(c.key)}
                      aria-label={`Show ${c.label}`}
                      className="accent-accent"
                    />
                  </td>
                  <td className={cn("py-1 font-mono font-semibold", c.text)} title={c.example}>
                    {c.label}
                  </td>
                  <td className="py-1 text-right font-mono tabular-nums text-fg">{fmt(Math.round(v * 10) / 10)}</td>
                  <td className="py-1 text-right font-mono tabular-nums text-muted">{timeAt(v)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-2 flex flex-wrap gap-1.5">
        {[8, 16, 32, 40].map((v) => (
          <VizButton key={v} onClick={() => setN(v)} active={n === v}>
            n = {v}
          </VizButton>
        ))}
      </div>

      <StepNote>
        At n = {n}: a quadratic algorithm does {fmt(opsN2)} operations, while an exponential one does {fmt(ops2n)}
        {n >= 30 ? ` (≈ ${timeAt(ops2n)} at 1 ns/op — already impractical).` : "."} Doubling n adds just one step to O(log n), doubles
        O(n), quadruples O(n²) and squares O(2ⁿ).
      </StepNote>
    </VizFrame>
  );
}
