"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { Segmented, StepControls, StepNote, VizFrame, useStepper } from "../viz-kit";
import { Slider, cosine, fmt } from "./_shared";

const DOCS = [
  { id: "returns", title: "Returns & refunds", text: "Customers may return most items within 30 days of delivery. Items must be unused and in their original packaging. Refunds are issued to the original payment method within 5 business days after we receive the return. Sale items cannot be returned." },
  { id: "shipping", title: "Shipping", text: "Standard shipping is free on orders over $50 and takes 3 to 5 business days. Express shipping costs $12 and arrives the next business day. Return shipping is paid by the customer unless the item arrived damaged." },
  { id: "warranty", title: "Warranty", text: "Every device includes a two year limited warranty covering manufacturing defects. The warranty does not cover accidental damage or water damage. To start a warranty repair, contact support with your order number." },
];

const QUERIES = [
  { id: "days", q: "How many days do I have to return an item?", facts: [["within 30 days", "You can return most items within 30 days of delivery"], ["original packaging", "they must be unused and in their original packaging"]] },
  { id: "express", q: "How much does express shipping cost?", facts: [["costs $12", "Express shipping costs $12"], ["next business day", "it arrives the next business day"]] },
  { id: "water", q: "Does the warranty cover water damage?", facts: [["does not cover accidental damage or water damage", "No — the warranty does not cover water damage"], ["manufacturing defects", "it only covers manufacturing defects"]] },
] as const;

const STOP = new Set("a an the to of and or in on is are be by do does i have how many with for after we your our may must most it its that this what unless".split(" "));
const SYN: Record<string, string> = { refund: "return", returned: "return", much: "cost", price: "cost", costs: "cost", days: "day", item: "item", items: "item", covering: "cover", covers: "cover" };

/** Toy embedding: synonym-aware bag of content words (real systems use a neural encoder). */
function terms(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9$ ]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !STOP.has(w))
    .map((w) => SYN[w] ?? (w.length > 4 && w.endsWith("s") ? w.slice(0, -1) : w));
}
const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9$ ]/g, " ").replace(/\s+/g, " ");

interface Chunk { id: string; doc: number; idx: number; words: string[]; overlap: number; text: string }

function chunkDocs(size: number, overlap: number): Chunk[] {
  const out: Chunk[] = [];
  DOCS.forEach((d, di) => {
    const words = d.text.split(" ");
    const stride = Math.max(1, size - overlap);
    for (let start = 0, idx = 0; start < words.length; start += stride, idx++) {
      const w = words.slice(start, start + size);
      out.push({ id: `${d.id}#${idx}`, doc: di, idx, words: w, overlap: idx === 0 ? 0 : Math.min(overlap, w.length), text: w.join(" ") });
      if (start + size >= words.length) break;
    }
  });
  return out;
}

const STEPS = ["Documents", "Chunking", "Embed", "Vector search", "Rerank", "Prompt", "Answer"];
const FINAL_N = 2;

export default function RagPipeline() {
  const reduce = useReducedMotion();
  const stepper = useStepper(STEPS.length, 1600);
  const [qid, setQid] = useState<string>("days");
  const [size, setSize] = useState(16);
  const [overlap, setOverlap] = useState(4);
  const [k, setK] = useState(3);
  const query = QUERIES.find((x) => x.id === qid)!;
  const ov = Math.min(overlap, size - 1);

  const r = useMemo(() => {
    const chunks = chunkDocs(size, ov);
    const qTerms = terms(query.q);
    const vocab = [...new Set([...qTerms, ...chunks.flatMap((c) => terms(c.text))])];
    const embed = (t: string[]) => vocab.map((v) => t.filter((x) => x === v).length);
    const qv = embed(qTerms);
    const scored = chunks.map((c) => {
      const ct = terms(c.text);
      const cos = cosine(qv, embed(ct));
      const coverage = new Set(qTerms.filter((t) => ct.includes(t))).size / new Set(qTerms).size;
      return { c, cos, coverage, rerank: 0.5 * cos + 0.5 * coverage };
    });
    const retrieved = [...scored].sort((a, b) => b.cos - a.cos).slice(0, k);
    const reranked = [...retrieved].sort((a, b) => b.rerank - a.rerank);
    const context = reranked.slice(0, FINAL_N);
    const answer = query.facts
      .map(([phrase, sentence]) => ({ sentence, cite: context.findIndex((x) => norm(x.c.text).includes(norm(phrase))) }))
      .filter((a) => a.cite >= 0);
    return { chunks, qTerms, scored, retrieved, reranked, context, answer };
  }, [size, ov, k, query]);

  const s = stepper.step;
  const retrievedIds = new Set(r.retrieved.map((x) => x.c.id));
  const contextIds = new Set(r.context.map((x) => x.c.id));
  const maxCos = Math.max(...r.scored.map((x) => x.cos), 1e-6);

  const notes = [
    `A tiny knowledge base of ${DOCS.length} documents. The question can only be answered well if the right passage reaches the model.`,
    `Each document is split into windows of ${size} words that overlap by ${ov} words (${r.chunks.length} chunks). Overlap keeps facts that straddle a boundary intact.`,
    `Every chunk and the query are turned into vectors. Query terms: ${r.qTerms.join(", ")}. Bars show cosine similarity to the query.`,
    `Vector search returns the top-${k} chunks by cosine similarity — fast, but it only measures overall similarity.`,
    `A reranker re-scores just those ${k} candidates more carefully (here: half cosine, half query-term coverage) and keeps the best ${FINAL_N}.`,
    `The kept chunks are pasted into the prompt with numbered sources, plus an instruction to answer only from them.`,
    r.answer.length
      ? `The answer is grounded in the context and cites which chunk each claim came from.`
      : `The needed fact never reached the prompt (try larger chunks, more overlap or a higher k), so a grounded model should say it doesn't know.`,
  ];

  const bar = (v: number, on: boolean) => (
    <span className="relative h-1.5 w-16 shrink-0 overflow-hidden rounded bg-surface-3">
      <motion.span className={cn("absolute inset-y-0 left-0", on ? "bg-teal" : "bg-line-strong")} initial={false} animate={{ width: `${(v / maxCos) * 100}%` }} transition={{ duration: reduce ? 0 : 0.25 }} />
    </span>
  );

  return (
    <VizFrame
      title="Retrieval-augmented generation"
      description="Step through how a question finds its evidence before the model answers"
      controls={<StepControls stepper={stepper} label="Pipeline steps" />}
      footer={
        <div className="flex flex-wrap gap-1" role="tablist" aria-label="Pipeline stage">
          {STEPS.map((name, i) => (
            <button key={name} type="button" role="tab" aria-selected={i === s} onClick={() => stepper.goTo(i)} className={cn("rounded px-2 py-0.5 text-xs", i === s ? "bg-accent text-accent-fg" : i < s ? "bg-accent-soft text-fg-2" : "text-muted hover:text-fg")}>
              {i + 1}. {name}
            </button>
          ))}
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <Segmented label="Question" value={qid} onChange={setQid} options={QUERIES.map((x) => ({ value: x.id, label: x.q.split(" ").slice(0, 3).join(" ") + "…" }))} />
        <p className="text-sm text-fg">
          <span className="text-muted">Q:</span> {query.q}
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          <Slider label="Chunk size (words)" value={size} min={6} max={40} onChange={setSize} />
          <Slider label="Overlap (words)" value={ov} min={0} max={Math.min(15, size - 1)} onChange={setOverlap} />
          <Slider label="Top-k retrieved" value={k} min={1} max={6} onChange={setK} />
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={s} initial={reduce ? false : { opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={reduce ? undefined : { opacity: 0 }} transition={{ duration: 0.18 }} className="min-h-48">
            {s === 0 && (
              <div className="grid gap-2 md:grid-cols-3">
                {DOCS.map((d) => (
                  <div key={d.id} className="rounded-lg border border-line bg-surface-2/50 p-2.5">
                    <p className="text-xs font-semibold text-fg">{d.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-fg-2">{d.text}</p>
                  </div>
                ))}
              </div>
            )}
            {s >= 1 && s <= 4 && (
              <ul className="flex max-h-72 flex-col gap-1 overflow-y-auto pr-1">
                {(s === 4 ? r.reranked : r.scored).map((x, rank) => {
                  const hit = s >= 3 && retrievedIds.has(x.c.id);
                  const keep = s === 4 && contextIds.has(x.c.id);
                  return (
                    <motion.li key={x.c.id} layout={!reduce} transition={{ duration: 0.2 }} className={cn("flex items-start gap-2 rounded-md border px-2 py-1 text-xs", keep ? "border-teal bg-teal-soft" : hit ? "border-accent/50 bg-accent-soft/50" : "border-line", s >= 3 && !hit && "opacity-50")}>
                      <span className="w-20 shrink-0 font-mono text-[10px] text-muted">{s === 4 ? `#${rank + 1} ` : ""}{x.c.id}</span>
                      <span className="min-w-0 flex-1 leading-relaxed text-fg-2">
                        {x.c.overlap > 0 && <span className="rounded bg-warning-soft px-0.5 text-fg">{x.c.words.slice(0, x.c.overlap).join(" ")}</span>} {x.c.words.slice(x.c.overlap).join(" ")}
                      </span>
                      {s >= 2 && (
                        <span className="flex shrink-0 items-center gap-1 font-mono text-[10px] text-muted">
                          {bar(x.cos, hit)} {fmt(x.cos)}
                          {s === 4 && <span className="text-fg"> cov {fmt(x.coverage)} → {fmt(x.rerank)}</span>}
                        </span>
                      )}
                    </motion.li>
                  );
                })}
              </ul>
            )}
            {s === 5 && (
              <pre className="overflow-x-auto rounded-lg border border-code-line bg-code p-3 font-mono text-[11.5px] leading-5 whitespace-pre-wrap text-code-fg">
                {`SYSTEM: Answer using only the sources below. Cite them as [n].\nIf the answer is not in the sources, say you don't know.\n\n${r.context.map((x, i) => `[${i + 1}] (${x.c.id}) ${x.c.text}`).join("\n")}\n\nUSER: ${query.q}`}
              </pre>
            )}
            {s === 6 && (
              <div className="flex flex-col gap-2">
                <div className="rounded-lg border border-line bg-surface-2/50 p-3 text-sm text-fg">
                  {r.answer.length
                    ? r.answer.map((a, i) => (
                        <span key={i}>
                          {i === 0 ? a.sentence : `, and ${a.sentence.charAt(0).toLowerCase()}${a.sentence.slice(1)}`}{" "}
                          <sup className="font-mono text-accent">[{a.cite + 1}]</sup>
                        </span>
                      ))
                    : "I couldn't find that in the provided sources."}
                  {r.answer.length > 0 && "."}
                </div>
                <ol className="flex flex-col gap-1 text-xs text-muted">
                  {r.context.map((x, i) => (
                    <li key={x.c.id}>
                      <span className="font-mono text-accent">[{i + 1}]</span> {DOCS[x.c.doc].title} — <span className="font-mono">{x.c.id}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        <StepNote>
          <strong className="text-fg">{STEPS[s]}.</strong> {notes[s]}
        </StepNote>
      </div>
    </VizFrame>
  );
}
