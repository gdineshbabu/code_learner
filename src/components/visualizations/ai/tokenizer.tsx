"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { StepControls, StepNote, VizButton, VizFrame, useStepper } from "../viz-kit";
import { CHIP_TONES } from "./_shared";

/**
 * A toy byte-level BPE tokenizer (GPT-2 style):
 *  - ids 0–255 are raw UTF-8 bytes (so nothing is ever "unknown"),
 *  - each merge in MERGES gets id 256 + rank, and lower rank = applied first.
 */
const MERGES: [string, string][] = [
  ["t", "h"], ["i", "n"], ["e", "r"], ["a", "n"], ["o", "n"], ["r", "e"], ["e", "n"], ["a", "t"],
  ["o", "u"], ["i", "s"], ["th", "e"], [" ", "the"], ["in", "g"], [" ", "a"], [" ", "i"], [" ", "t"],
  [" ", "s"], [" ", "c"], [" ", "w"], ["e", "d"], ["o", "r"], ["e", "s"], ["a", "l"], ["l", "e"],
  ["i", "t"], [" t", "o"], ["k", "en"], [" to", "ken"], ["t", "o"], ["to", "ken"], ["i", "z"],
  ["iz", "er"], ["iz", "e"], [" ", "l"], ["e", "a"], ["ea", "r"], [" l", "ear"], [" lear", "n"],
  ["'", "t"], [" w", "or"], [" wor", "d"], ["s", "t"], ["b", "le"], ["a", "ble"], ["u", "n"],
];

const RANK = new Map(MERGES.map(([a, b], i) => [`${a}\u0000${b}`, i]));

const PRESETS = ["the tokenizer is learning", "Tokens aren't words!", "unbelievable 2024 café"];

const encoder = new TextEncoder();

/** Display form of a symbol: spaces as ·, raw non-ASCII bytes as <0xNN>. */
const show = (s: string) => s.replace(/ /g, "·");

interface Sym {
  text: string; // ASCII text, or "<0xNN>" for a raw byte
  id: number;
}

interface MergeStep {
  pair: [string, string];
  rank: number;
  symbols: Sym[];
}

/** GPT-style pre-split: an optional leading space sticks to the next word. */
function preSplit(text: string): string[] {
  return text.match(/ ?[A-Za-zÀ-￿]+| ?\d| ?'[a-z]+| ?[^\sA-Za-z\dÀ-￿]|\s+/g) ?? [];
}

function initialSymbols(word: string): Sym[] {
  const out: Sym[] = [];
  for (const ch of word) {
    const bytes = encoder.encode(ch);
    if (bytes.length === 1) out.push({ text: ch, id: bytes[0] });
    else bytes.forEach((b) => out.push({ text: `<0x${b.toString(16).toUpperCase().padStart(2, "0")}>`, id: b }));
  }
  return out;
}

/** Repeatedly merge the adjacent pair with the lowest rank until none applies. */
function bpe(word: string): { start: Sym[]; steps: MergeStep[] } {
  const start = initialSymbols(word);
  const steps: MergeStep[] = [];
  let syms = start;
  for (;;) {
    let best = -1;
    let bestRank = Infinity;
    for (let i = 0; i < syms.length - 1; i++) {
      const r = RANK.get(`${syms[i].text}\u0000${syms[i + 1].text}`);
      if (r !== undefined && r < bestRank) [best, bestRank] = [i, r];
    }
    if (best < 0) break;
    const [a, b] = [syms[best].text, syms[best + 1].text];
    const next: Sym[] = [];
    for (let i = 0; i < syms.length; i++) {
      if (i < syms.length - 1 && syms[i].text === a && syms[i + 1].text === b) {
        next.push({ text: a + b, id: 256 + bestRank });
        i++;
      } else next.push(syms[i]);
    }
    syms = next;
    steps.push({ pair: [a, b], rank: bestRank, symbols: syms });
  }
  return { start, steps };
}

export default function Tokenizer() {
  const reduce = useReducedMotion();
  const [text, setText] = useState(PRESETS[0]);
  const [wordIdx, setWordIdx] = useState(1);

  const words = useMemo(() => preSplit(text).map((w) => ({ word: w, ...bpe(w) })), [text]);
  const tokens = words.flatMap((w) => (w.steps.length ? w.steps[w.steps.length - 1].symbols : w.start));
  const bytes = encoder.encode(text).length;

  const sel = words[Math.min(wordIdx, words.length - 1)];
  const stepper = useStepper((sel?.steps.length ?? 0) + 1, 900);
  const k = Math.min(stepper.step, sel?.steps.length ?? 0);
  const current = sel ? (k === 0 ? sel.start : sel.steps[k - 1].symbols) : [];
  const lastStep = sel && k > 0 ? sel.steps[k - 1] : null;

  const pickWord = (i: number) => {
    setWordIdx(i);
    stepper.reset();
  };
  const setInput = (t: string) => {
    setText(t);
    setWordIdx(0);
    stepper.reset();
  };

  return (
    <VizFrame
      title="Byte-pair encoding tokenizer"
      description="Text → pre-split chunks → bytes → ranked merges → token ids"
      controls={<StepControls stepper={stepper} label="Merge steps" />}
      footer={
        <span>
          {text.length} characters · {bytes} UTF-8 bytes · <strong className="text-fg">{tokens.length} tokens</strong> ·{" "}
          {tokens.length ? (text.length / tokens.length).toFixed(2) : "0"} chars/token
        </span>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="tok-input" className="text-xs text-fg-2">
            Text
          </label>
          <input
            id="tok-input"
            value={text}
            maxLength={60}
            onChange={(e) => setInput(e.target.value)}
            className="h-8 min-w-0 flex-1 rounded-md border border-line bg-surface-2 px-2 font-mono text-sm text-fg outline-none focus:border-accent"
          />
          <div className="flex flex-wrap gap-1">
            {PRESETS.map((p) => (
              <VizButton key={p} active={text === p} onClick={() => setInput(p)}>
                {p.split(" ")[0]}…
              </VizButton>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted">
            Final tokens — click a chunk to trace its merges
          </p>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Tokenized chunks">
            {words.map((w, wi) => {
              const syms = w.steps.length ? w.steps[w.steps.length - 1].symbols : w.start;
              return (
                <button
                  key={wi}
                  type="button"
                  onClick={() => pickWord(wi)}
                  aria-pressed={wi === wordIdx}
                  aria-label={`Chunk "${w.word}", ${syms.length} tokens`}
                  className={cn(
                    "flex gap-0.5 rounded-md border p-0.5 transition-colors",
                    wi === wordIdx ? "border-accent" : "border-transparent hover:border-line-strong",
                  )}
                >
                  {syms.map((s, si) => (
                    <span key={si} className={cn("flex flex-col items-center rounded border px-1.5 py-0.5", CHIP_TONES[(wi + si) % 4])}>
                      <span className="font-mono text-xs whitespace-pre">{show(s.text)}</span>
                      <span className="font-mono text-[10px] text-muted">{s.id}</span>
                    </span>
                  ))}
                </button>
              );
            })}
          </div>
        </div>

        {sel && (
          <div className="grid gap-3 md:grid-cols-[1fr_14rem]">
            <div className="rounded-lg border border-line bg-surface-2/50 p-3">
              <p className="mb-2 text-xs text-muted">
                Chunk <span className="font-mono text-fg">&quot;{show(sel.word)}&quot;</span> after {k} of {sel.steps.length} merges
              </p>
              <div className="flex min-h-10 flex-wrap gap-1">
                <AnimatePresence mode="popLayout" initial={false}>
                  {current.map((s, i) => {
                    const fresh = lastStep && s.text === lastStep.pair.join("");
                    return (
                      <motion.span
                        key={`${k}-${i}-${s.text}`}
                        layout={!reduce}
                        initial={reduce ? false : { opacity: 0, scale: 0.85 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.2 }}
                        className={cn(
                          "rounded border px-2 py-1 font-mono text-sm whitespace-pre",
                          fresh ? "border-accent bg-accent-soft text-fg" : "border-line bg-surface text-fg-2",
                        )}
                      >
                        {show(s.text)}
                      </motion.span>
                    );
                  })}
                </AnimatePresence>
              </div>
            </div>
            <div className="rounded-lg border border-line p-2">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted">Merges used (rank → id)</p>
              <ol className="max-h-36 overflow-y-auto font-mono text-xs">
                {sel.steps.map((st, i) => (
                  <li key={i} className={cn("flex justify-between rounded px-1.5 py-0.5", i === k - 1 ? "bg-accent-soft text-fg" : i < k ? "text-fg-2" : "text-muted")}>
                    <span className="whitespace-pre">
                      {show(st.pair[0])} + {show(st.pair[1])}
                    </span>
                    <span>
                      #{st.rank} → {256 + st.rank}
                    </span>
                  </li>
                ))}
                {sel.steps.length === 0 && <li className="px-1.5 text-muted">No merge applies — stays as bytes.</li>}
              </ol>
            </div>
          </div>
        )}

        <StepNote>
          {!sel
            ? "Type some text to tokenize it."
            : k === 0
              ? `Start: "${show(sel.word)}" is split into ${sel.start.length} byte-level symbols (ids 0–255 are raw bytes, so unknown characters like "é" fall back to multiple byte tokens instead of failing).`
              : `Merge #${lastStep!.rank}: among all adjacent pairs, "${show(lastStep!.pair[0])}" + "${show(lastStep!.pair[1])}" has the lowest rank in the learned merge list, so it is merged everywhere into one symbol with id ${256 + lastStep!.rank}.${k === sel.steps.length ? " No remaining pair is in the merge list — these are the final tokens." : ""}`}
        </StepNote>
      </div>
    </VizFrame>
  );
}
