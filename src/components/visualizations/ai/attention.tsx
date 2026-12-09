"use client";

import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { Segmented, StepNote, VizButton, VizFrame } from "../viz-kit";
import { fmt, softmax, vecMat } from "./_shared";

/**
 * Tiny transformer attention layer, computed for real:
 *   x_i = [det, noun, verb, prep, sin(iθ), cos(iθ)]   (semantic features + positional encoding)
 *   q = x Wq,  k = x Wk,  weights = softmax(q·k / √d)
 */
type Role = "det" | "noun" | "verb" | "prep";
const ROLE_VEC: Record<Role, number[]> = { det: [1, 0, 0, 0], noun: [0, 1, 0, 0], verb: [0, 0, 1, 0], prep: [0, 0, 0, 1] };
const SENTENCES: { id: string; label: string; words: [string, Role][] }[] = [
  { id: "cat", label: "the cat sat on the mat", words: [["the", "det"], ["cat", "noun"], ["sat", "verb"], ["on", "prep"], ["the", "det"], ["mat", "noun"]] },
  { id: "dog", label: "a dog chased the red ball", words: [["a", "det"], ["dog", "noun"], ["chased", "verb"], ["the", "det"], ["red", "det"], ["ball", "noun"]] },
];
const THETA = 0.6;
const D = 6;

const Z = [0, 0, 0, 0, 0, 0];
const row = (...xs: number[]) => xs;
const c = Math.cos(THETA);
const s = Math.sin(THETA);

/** Each head is just a pair of 6×6 matrices. */
const HEADS: { id: string; name: string; hint: string; Wq: number[][]; Wk: number[][] }[] = [
  {
    id: "prev",
    name: "Head 1 · previous token",
    hint: "Wq rotates the position encoding back by one step, so q_i lines up with k_(i−1).",
    Wq: [Z, Z, Z, Z, row(0, 0, 0, 0, 4 * c, 4 * s), row(0, 0, 0, 0, -4 * s, 4 * c)],
    Wk: [Z, Z, Z, Z, row(0, 0, 0, 0, 1, 0), row(0, 0, 0, 0, 0, 1)],
  },
  {
    id: "syntax",
    name: "Head 2 · syntax",
    hint: "Wq maps det→noun, noun→verb, verb→noun, prep→noun: each word looks for the role it relates to.",
    Wq: [row(0, 4, 0, 0, 0, 0), row(0, 0, 4, 0, 0, 0), row(0, 4, 0, 0, 0, 0), row(0, 4, 0, 0, 0, 0), Z, Z],
    Wk: [row(1, 0, 0, 0, 0, 0), row(0, 1, 0, 0, 0, 0), row(0, 0, 1, 0, 0, 0), row(0, 0, 0, 1, 0, 0), Z, Z],
  },
  {
    id: "same",
    name: "Head 3 · same role",
    hint: "Wq = Wk = identity on the role features: tokens attend to tokens of the same kind.",
    Wq: [row(3, 0, 0, 0, 0, 0), row(0, 3, 0, 0, 0, 0), row(0, 0, 3, 0, 0, 0), row(0, 0, 0, 3, 0, 0), Z, Z],
    Wk: [row(1, 0, 0, 0, 0, 0), row(0, 1, 0, 0, 0, 0), row(0, 0, 1, 0, 0, 0), row(0, 0, 0, 1, 0, 0), Z, Z],
  },
];

export default function Attention() {
  const reduce = useReducedMotion();
  const [sid, setSid] = useState("cat");
  const [head, setHead] = useState(0);
  const [sel, setSel] = useState(2);
  const [causal, setCausal] = useState(false);
  const sentence = SENTENCES.find((x) => x.id === sid)!;
  const words = sentence.words;

  const { scores, weights, q } = useMemo(() => {
    const X = words.map(([, role], i) => [...ROLE_VEC[role], Math.sin(i * THETA), Math.cos(i * THETA)]);
    const h = HEADS[head];
    const Q = X.map((x) => vecMat(x, h.Wq));
    const K = X.map((x) => vecMat(x, h.Wk));
    const raw = Q.map((qi, i) => K.map((kj, j) => (causal && j > i ? -Infinity : qi.reduce((acc, v, d) => acc + v * kj[d], 0) / Math.sqrt(D))));
    return { scores: raw, weights: raw.map((r) => softmax(r)), q: Q };
  }, [words, head, causal]);

  const w = weights[sel];
  const top = w.indexOf(Math.max(...w));
  const n = words.length;
  const xs = words.map((_, i) => 30 + (i * 280) / (n - 1));

  return (
    <VizFrame
      title="Self-attention weights"
      description="Click a token: its query is compared with every key, scaled by √d, then softmaxed"
      controls={
        <>
          <Segmented label="Sentence" value={sid} onChange={(v) => { setSid(v); setSel(2); }} options={SENTENCES.map((x) => ({ value: x.id, label: x.label.split(" ").slice(0, 2).join(" ") + "…" }))} />
          <VizButton active={causal} onClick={() => setCausal((v) => !v)}>
            Causal mask
          </VizButton>
        </>
      }
      footer={<span className="font-mono text-xs">Attention(Q, K, V) = softmax(QKᵀ / √d) · V, d = {D}</span>}
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="Attention head">
          {HEADS.map((h, i) => (
            <VizButton key={h.id} active={head === i} onClick={() => setHead(i)}>
              {h.name}
            </VizButton>
          ))}
        </div>

        <svg viewBox="0 0 340 120" className="w-full" role="img" aria-label={`Attention from ${words[sel][0]}`}>
          {words.map((_, j) => {
            if (w[j] < 0.01) return null;
            const x1 = xs[sel];
            const x2 = xs[j];
            const h = j === sel ? 0 : 18 + Math.abs(x2 - x1) * 0.25;
            return (
              <motion.path
                key={`${sid}-${head}-${sel}-${j}`}
                d={j === sel ? `M ${x1 - 8} 82 C ${x1 - 14} 50, ${x1 + 14} 50, ${x1 + 8} 82` : `M ${x1} 82 C ${x1} ${82 - h * 1.6}, ${x2} ${82 - h * 1.6}, ${x2} 82`}
                fill="none"
                className="stroke-accent"
                strokeLinecap="round"
                initial={reduce ? false : { pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 0.25 + 0.75 * w[j] }}
                strokeWidth={1 + w[j] * 7}
                transition={{ duration: 0.25 }}
              />
            );
          })}
          {words.map(([word], i) => (
            <text key={i} x={xs[i]} y={102} textAnchor="middle" className={cn("text-[11px]", i === sel ? "fill-accent font-semibold" : "fill-fg")}>
              {word}
            </text>
          ))}
        </svg>

        <div className="flex flex-wrap justify-center gap-1" role="radiogroup" aria-label="Query token">
          {words.map(([word], i) => (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={i === sel}
              onClick={() => setSel(i)}
              className={cn(
                "rounded-md border px-2 py-1 text-xs transition-colors",
                i === sel ? "border-accent bg-accent-soft text-fg" : "border-line bg-surface text-fg-2 hover:border-line-strong",
              )}
            >
              {word}
              <span className="ml-1 font-mono text-[10px] text-muted">{(w[i] * 100).toFixed(0)}%</span>
            </button>
          ))}
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full font-mono text-[11px]">
              <thead>
                <tr className="text-muted">
                  <th className="px-2 py-1 text-left font-normal">key</th>
                  <th className="px-2 py-1 text-right font-normal">q·k</th>
                  <th className="px-2 py-1 text-right font-normal">/√d</th>
                  <th className="px-2 py-1 text-right font-normal">softmax</th>
                </tr>
              </thead>
              <tbody>
                {words.map(([word], j) => (
                  <tr key={j} className={cn("border-t border-line", j === top && "bg-accent-soft/60")}>
                    <td className="px-2 py-0.5 text-fg">{word}</td>
                    <td className="px-2 py-0.5 text-right text-fg-2">{fmt(scores[sel][j] * Math.sqrt(D))}</td>
                    <td className="px-2 py-0.5 text-right text-fg-2">{fmt(scores[sel][j])}</td>
                    <td className="px-2 py-0.5 text-right text-fg">{fmt(w[j], 3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted">Full weight matrix (rows = queries)</p>
            <div className="grid gap-px" style={{ gridTemplateColumns: `3.5rem repeat(${n}, minmax(0, 1fr))` }}>
              {weights.map((r, i) => (
                <div key={i} className="contents">
                  <button type="button" onClick={() => setSel(i)} className={cn("truncate pr-1 text-right text-[10px]", i === sel ? "font-semibold text-accent" : "text-muted")}>
                    {words[i][0]}
                  </button>
                  {r.map((v, j) => (
                    <div key={j} className={cn("relative h-5 rounded-sm bg-surface-3", i === sel && "ring-1 ring-accent")} title={`${words[i][0]} → ${words[j][0]}: ${fmt(v, 3)}`}>
                      <div className="absolute inset-0 rounded-sm bg-accent" style={{ opacity: v }} />
                    </div>
                  ))}
                </div>
              ))}
            </div>
            <p className="mt-1 font-mono text-[10px] text-muted">q = [{q[sel].map((v) => v.toFixed(1)).join(", ")}]</p>
          </div>
        </div>

        <StepNote>
          {`"${words[sel][0]}" (position ${sel}) puts ${(w[top] * 100).toFixed(0)}% of its attention on "${words[top][0]}". ${HEADS[head].hint} `}
          {causal ? "With the causal mask, future keys get score −∞ → weight 0, as in GPT-style decoders." : "Each row sums to 1; the output for this token is the weighted average of the value vectors."}
        </StepNote>
      </div>
    </VizFrame>
  );
}
