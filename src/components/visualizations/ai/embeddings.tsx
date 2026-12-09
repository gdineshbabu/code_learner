"use client";

import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { Segmented, StepNote, VizFrame } from "../viz-kit";
import { Slider, cosine, dot, fmt, norm } from "./_shared";

/** Six interpretable dimensions (real embeddings have hundreds, but the maths is identical). */
const DIMS = ["animal", "royalty", "food", "tech", "vehicle", "young"] as const;

const ITEMS: { label: string; v: number[] }[] = [
  { label: "cat", v: [0.9, 0.05, 0.05, 0, 0, 0.1] },
  { label: "kitten", v: [0.85, 0, 0.05, 0, 0, 0.8] },
  { label: "dog", v: [0.95, 0, 0.1, 0, 0, 0.15] },
  { label: "puppy", v: [0.85, 0, 0.05, 0.05, 0, 0.85] },
  { label: "king", v: [0.05, 0.95, 0.05, 0, 0.05, 0.05] },
  { label: "queen", v: [0.05, 0.9, 0.05, 0, 0, 0.1] },
  { label: "prince", v: [0.05, 0.75, 0, 0, 0.05, 0.7] },
  { label: "apple", v: [0, 0, 0.9, 0.3, 0, 0.05] },
  { label: "pizza", v: [0, 0, 0.95, 0, 0.05, 0.1] },
  { label: "laptop", v: [0, 0, 0, 0.95, 0.05, 0] },
  { label: "keyboard", v: [0, 0, 0, 0.85, 0, 0.05] },
  { label: "car", v: [0, 0, 0, 0.25, 0.9, 0] },
  { label: "train", v: [0, 0, 0, 0.1, 0.95, 0.05] },
  { label: "a puppy chews a toy", v: [0.6, 0, 0.1, 0, 0, 0.6] },
  { label: "the king rides a horse", v: [0.4, 0.7, 0, 0, 0.35, 0] },
  { label: "food delivery app", v: [0, 0, 0.6, 0.6, 0.35, 0] },
];

/** Fixed linear projection to 2D: each dimension pulls the point toward its own direction. */
const W = 320;
const H = 230;
const AXES = DIMS.map((_, i) => {
  const a = (i / DIMS.length) * Math.PI * 2 - Math.PI / 2;
  return [Math.cos(a), Math.sin(a)];
});
function project(v: number[]): [number, number] {
  const x = v.reduce((s, x2, i) => s + x2 * AXES[i][0], 0);
  const y = v.reduce((s, x2, i) => s + x2 * AXES[i][1], 0);
  return [W / 2 + x * 120, H / 2 + y * 95];
}

type Metric = "cosine" | "dot";

export default function Embeddings() {
  const reduce = useReducedMotion();
  const [q, setQ] = useState(1);
  const [k, setK] = useState(3);
  const [metric, setMetric] = useState<Metric>("cosine");

  const ranking = useMemo(() => {
    const qv = ITEMS[q].v;
    return ITEMS.map((it, i) => ({ i, score: metric === "cosine" ? cosine(qv, it.v) : dot(qv, it.v) }))
      .filter((r) => r.i !== q)
      .sort((a, b) => b.score - a.score);
  }, [q, metric]);
  const top = new Set(ranking.slice(0, k).map((r) => r.i));
  const maxScore = Math.max(...ranking.map((r) => r.score), 1e-6);
  const [qx, qy] = project(ITEMS[q].v);
  const best = ranking[0];

  return (
    <VizFrame
      title="Embeddings & cosine similarity"
      description="Pick a query; neighbours are ranked by similarity in the full 6-D space"
      controls={
        <Segmented<Metric>
          label="Similarity metric"
          value={metric}
          onChange={setMetric}
          options={[
            { value: "cosine", label: "Cosine" },
            { value: "dot", label: "Dot product" },
          ]}
        />
      }
      footer={
        <span className="font-mono text-xs">
          cos(a, b) = (a · b) / (‖a‖ ‖b‖) — only direction matters, so a long vector does not win just by being long.
        </span>
      }
    >
      <div className="grid gap-4 md:grid-cols-[1.3fr_1fr]">
        <div>
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-lg border border-line bg-surface-2/40" role="img" aria-label={`2D projection with query ${ITEMS[q].label}`}>
            {AXES.map(([ax, ay], i) => (
              <g key={DIMS[i]}>
                <line x1={W / 2} y1={H / 2} x2={W / 2 + ax * 135} y2={H / 2 + ay * 105} className="stroke-line" strokeDasharray="3 3" />
                <text x={W / 2 + ax * 140} y={H / 2 + ay * 108 + 3} textAnchor="middle" className="fill-muted text-[8px]">
                  {DIMS[i]}
                </text>
              </g>
            ))}
            {[...top].map((i) => {
              const [x, y] = project(ITEMS[i].v);
              return (
                <motion.line
                  key={`${q}-${i}`}
                  x1={qx}
                  y1={qy}
                  x2={x}
                  y2={y}
                  className="stroke-accent"
                  strokeWidth={1.2}
                  initial={reduce ? false : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.25 }}
                />
              );
            })}
            {ITEMS.map((it, i) => {
              const [x, y] = project(it.v);
              const isQ = i === q;
              return (
                <g key={it.label} onClick={() => setQ(i)} className="cursor-pointer">
                  <circle cx={x} cy={y} r={isQ ? 5.5 : 3.5} className={cn(isQ ? "fill-accent" : top.has(i) ? "fill-teal" : "fill-muted/60")} />
                  <text x={x + 6} y={y - 4} className={cn("text-[8.5px]", isQ ? "fill-fg font-semibold" : top.has(i) ? "fill-fg" : "fill-muted")}>
                    {it.label.length > 14 ? it.label.slice(0, 13) + "…" : it.label}
                  </text>
                </g>
              );
            })}
          </svg>
          <p className="mt-1 text-[11px] text-muted">The 2-D picture is a lossy projection; distances on screen are only approximate.</p>
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="emb-query" className="text-xs text-fg-2">
              Query
            </label>
            <select
              id="emb-query"
              value={q}
              onChange={(e) => setQ(Number(e.target.value))}
              className="h-8 rounded-md border border-line bg-surface-2 px-2 text-sm text-fg"
            >
              {ITEMS.map((it, i) => (
                <option key={it.label} value={i}>
                  {it.label}
                </option>
              ))}
            </select>
            <p className="font-mono text-[10.5px] text-muted">
              [{ITEMS[q].v.map((x) => x.toFixed(2)).join(", ")}] ‖v‖={fmt(norm(ITEMS[q].v))}
            </p>
          </div>
          <Slider label="Top-k neighbours" value={k} min={1} max={6} onChange={setK} />
          <ol className="flex flex-col gap-1" aria-label="Similarity ranking">
            {ranking.slice(0, 8).map((r, idx) => (
              <motion.li key={r.i} layout={!reduce} transition={{ duration: 0.2 }} className="flex items-center gap-2 text-xs">
                <span className="w-4 text-right font-mono text-muted">{idx + 1}</span>
                <span className={cn("w-28 truncate", top.has(r.i) ? "font-medium text-fg" : "text-muted")}>{ITEMS[r.i].label}</span>
                <span className="relative h-2 flex-1 overflow-hidden rounded bg-surface-3">
                  <motion.span
                    className={cn("absolute inset-y-0 left-0 rounded", top.has(r.i) ? "bg-teal" : "bg-line-strong")}
                    initial={false}
                    animate={{ width: `${Math.max(0, (r.score / maxScore) * 100)}%` }}
                    transition={{ duration: reduce ? 0 : 0.25 }}
                  />
                </span>
                <span className="w-10 text-right font-mono tabular-nums text-fg-2">{fmt(r.score)}</span>
              </motion.li>
            ))}
          </ol>
        </div>
      </div>
      <StepNote>
        {`Nearest to "${ITEMS[q].label}" is "${ITEMS[best.i].label}" (${metric} ${fmt(best.score)}). `}
        {metric === "cosine"
          ? "Cosine compares directions only: vectors pointing the same way score near 1, unrelated ones near 0. This is how semantic search finds related text."
          : "Dot product also grows with vector length, so items with larger magnitudes get boosted even if their direction differs — that is why most retrieval systems normalise vectors or use cosine."}
      </StepNote>
    </VizFrame>
  );
}
