"use client";

import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { StepNote, VizButton, VizFrame } from "../viz-kit";
import { Slider, fmt, mulberry32, softmax } from "./_shared";

const PROMPT = "The cat sat on the";
const VOCAB: { tok: string; logit: number }[] = [
  { tok: "mat", logit: 3.2 },
  { tok: "floor", logit: 2.6 },
  { tok: "sofa", logit: 2.3 },
  { tok: "bed", logit: 2.0 },
  { tok: "rug", logit: 1.7 },
  { tok: "roof", logit: 1.0 },
  { tok: "table", logit: 0.8 },
  { tok: "moon", logit: -0.5 },
  { tok: "keyboard", logit: -1.0 },
  { tok: "banana", logit: -2.0 },
];

type Reason = "kept" | "top-k" | "top-p";

/** logits → /T → softmax → top-k → top-p (nucleus) → renormalise. */
function distribution(T: number, topK: number, topP: number) {
  const greedy = T === 0;
  const base = softmax(VOCAB.map((v) => v.logit / (greedy ? 1 : T)));
  const order = base.map((p, i) => i).sort((a, b) => base[b] - base[a]);
  const reason: Reason[] = VOCAB.map(() => "kept");
  const k = greedy ? 1 : topK;
  order.forEach((idx, rank) => {
    if (rank >= k) reason[idx] = "top-k";
  });
  // Nucleus: keep the smallest prefix (by probability) whose mass reaches top-p.
  let cum = 0;
  order.forEach((idx) => {
    if (reason[idx] !== "kept") return;
    if (cum >= topP) reason[idx] = "top-p";
    cum += base[idx];
  });
  const kept = base.map((p, i) => (reason[i] === "kept" ? p : 0));
  const mass = kept.reduce((s, p) => s + p, 0);
  return { base, final: kept.map((p) => p / mass), reason, order };
}

export default function Sampling() {
  const reduce = useReducedMotion();
  const [T, setT] = useState(1);
  const [topK, setTopK] = useState(10);
  const [topP, setTopP] = useState(1);
  const [seed, setSeed] = useState(42);
  const [history, setHistory] = useState<{ tok: number; u: number }[]>([]);

  const dist = useMemo(() => distribution(T, topK, topP), [T, topK, topP]);
  const keptCount = dist.reason.filter((r) => r === "kept").length;
  const last = history[history.length - 1];

  const sample = (times: number) => {
    const rng = mulberry32(seed);
    const out: { tok: number; u: number }[] = [];
    for (let t = 0; t < times; t++) {
      const u = rng();
      let acc = 0;
      let pick = dist.order[0];
      for (const idx of dist.order) {
        if (dist.final[idx] === 0) continue;
        acc += dist.final[idx];
        pick = idx;
        if (u < acc) break;
      }
      out.push({ tok: pick, u });
    }
    setSeed((s) => (s * 1664525 + 1013904223 + times) >>> 0);
    setHistory((h) => [...h, ...out].slice(-40));
  };

  const counts = VOCAB.map((_, i) => history.filter((h) => h.tok === i).length);
  const changeParam = (fn: () => void) => {
    fn();
    setHistory([]);
  };

  return (
    <VizFrame
      title="Sampling the next token"
      description={`Prompt: “${PROMPT} ___” — reshape the distribution, then draw`}
      controls={
        <>
          <VizButton variant="primary" onClick={() => sample(1)}>
            Sample
          </VizButton>
          <VizButton onClick={() => sample(20)}>×20</VizButton>
          <VizButton onClick={() => setHistory([])} disabled={!history.length}>
            Clear
          </VizButton>
        </>
      }
      footer={
        <span className="font-mono text-xs">
          seed {seed} · {keptCount} candidate{keptCount === 1 ? "" : "s"} kept · {history.length} draws
        </span>
      }
    >
      <div className="grid gap-4 md:grid-cols-[13rem_1fr]">
        <div className="flex flex-col gap-3">
          <Slider label="Temperature" value={T} min={0} max={2} step={0.05} onChange={(v) => changeParam(() => setT(v))} format={(v) => (v === 0 ? "0 (greedy)" : v.toFixed(2))} />
          <Slider label="Top-k" value={topK} min={1} max={10} onChange={(v) => changeParam(() => setTopK(v))} />
          <Slider label="Top-p (nucleus)" value={topP} min={0.05} max={1} step={0.05} onChange={(v) => changeParam(() => setTopP(v))} format={(v) => v.toFixed(2)} />
          <div className="rounded-md border border-line bg-surface-2/50 p-2 text-[11px] text-muted">
            <p className="font-mono">p_i = exp(z_i / T) / Σ exp(z_j / T)</p>
            <p className="mt-1">Then drop tokens outside top-k / the top-p mass and renormalise what is left.</p>
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <div className="grid grid-cols-[4.5rem_2.5rem_1fr_3rem_2rem] items-center gap-2 text-[10px] uppercase tracking-wide text-muted">
            <span>token</span>
            <span className="text-right">logit</span>
            <span>probability (faint = before filtering)</span>
            <span className="text-right">p</span>
            <span className="text-right">n</span>
          </div>
          {VOCAB.map((v, i) => {
            const dropped = dist.reason[i] !== "kept";
            return (
              <div key={v.tok} className={cn("grid grid-cols-[4.5rem_2.5rem_1fr_3rem_2rem] items-center gap-2 text-xs", dropped && "opacity-50")}>
                <span className={cn("truncate font-mono", last?.tok === i ? "font-semibold text-accent" : "text-fg")}>{v.tok}</span>
                <span className="text-right font-mono text-muted">{v.logit.toFixed(1)}</span>
                <span className="relative h-3 overflow-hidden rounded bg-surface-3">
                  <motion.span className="absolute inset-y-0 left-0 rounded bg-accent/25" initial={false} animate={{ width: `${dist.base[i] * 100}%` }} transition={{ duration: reduce ? 0 : 0.25 }} />
                  <motion.span className={cn("absolute inset-y-0 left-0 rounded", last?.tok === i ? "bg-accent" : "bg-teal")} initial={false} animate={{ width: `${dist.final[i] * 100}%` }} transition={{ duration: reduce ? 0 : 0.25 }} />
                  {dropped && <span className="absolute inset-y-0 right-1 text-[9px] leading-3 text-muted">cut by {dist.reason[i]}</span>}
                </span>
                <span className="text-right font-mono tabular-nums text-fg-2">{fmt(dist.final[i] * 100, 1)}%</span>
                <span className="text-right font-mono tabular-nums text-muted">{counts[i] || ""}</span>
              </div>
            );
          })}

          <div className="mt-2" aria-hidden="true">
            <p className="mb-1 text-[10px] uppercase tracking-wide text-muted">Cumulative distribution — a uniform draw u picks the segment it lands in</p>
            <div className="relative flex h-5 overflow-hidden rounded border border-line">
              {dist.order
                .filter((i) => dist.final[i] > 0)
                .map((i, n) => (
                  <div key={i} className={cn("h-full border-r border-surface text-[9px] leading-5 text-fg-2", n % 2 ? "bg-teal-soft" : "bg-accent-soft")} style={{ width: `${dist.final[i] * 100}%` }}>
                    <span className="block truncate px-0.5">{VOCAB[i].tok}</span>
                  </div>
                ))}
              {last && (
                <motion.div key={history.length} className="absolute inset-y-0 w-0.5 bg-fg" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} style={{ left: `${last.u * 100}%` }} />
              )}
            </div>
          </div>
        </div>
      </div>

      <StepNote>
        {last
          ? `Drew u = ${last.u.toFixed(3)} from the seeded PRNG → landed in “${VOCAB[last.tok].tok}” (p = ${fmt(dist.final[last.tok] * 100, 1)}%). `
          : "Press Sample to draw a token. "}
        {T === 0
          ? "Temperature 0 means greedy decoding: always the argmax token."
          : T < 0.7
            ? "Low temperature sharpens the distribution toward the top logits — more predictable, less diverse."
            : T > 1.3
              ? "High temperature flattens the distribution, so unlikely tokens such as “moon” get real probability."
              : "Around T = 1 the model's own probabilities are used."}
        {keptCount < VOCAB.length ? ` Filtering kept ${keptCount} tokens; their probabilities were renormalised to sum to 1.` : ""}
      </StepNote>
    </VizFrame>
  );
}
