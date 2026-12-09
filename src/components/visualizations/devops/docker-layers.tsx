"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Segmented, StepNote, VizButton, VizFrame } from "../viz-kit";
import { cn } from "@/lib/utils";
import { Pill } from "./_shared";

type Change = "none" | "src" | "pkg" | "base";
type Order = "naive" | "optimized";
type Stages = "single" | "multi";
type Input = Exclude<Change, "none">;

interface Layer {
  ins: string;
  /** Which edits change this instruction's cache key / content. */
  inputs: Input[];
  mb: number;
  secs: number;
  stage: "builder" | "final";
}

const FROM_BIG: Layer = { ins: "FROM node:20", inputs: ["base"], mb: 1100, secs: 8, stage: "final" };
const WORKDIR: Layer = { ins: "WORKDIR /app", inputs: [], mb: 0, secs: 0.1, stage: "final" };
const COPY_PKG: Layer = { ins: "COPY package*.json ./", inputs: ["pkg"], mb: 0.4, secs: 0.2, stage: "final" };
const NPM_CI: Layer = { ins: "RUN npm ci", inputs: [], mb: 210, secs: 38, stage: "final" };
const COPY_ALL: Layer = { ins: "COPY . .", inputs: ["src", "pkg"], mb: 4, secs: 0.4, stage: "final" };
const BUILD: Layer = { ins: "RUN npm run build", inputs: [], mb: 12, secs: 22, stage: "final" };

function dockerfile(order: Order, stages: Stages): Layer[] {
  if (stages === "single") return order === "naive" ? [FROM_BIG, WORKDIR, COPY_ALL, NPM_CI, BUILD] : [FROM_BIG, WORKDIR, COPY_PKG, NPM_CI, COPY_ALL, BUILD];
  const b = (l: Layer, ins = l.ins): Layer => ({ ...l, ins, stage: "builder" });
  const builder = order === "naive"
    ? [b(FROM_BIG, "FROM node:20 AS builder"), b(WORKDIR), b(COPY_ALL), b(NPM_CI), b(BUILD)]
    : [b(FROM_BIG, "FROM node:20 AS builder"), b(WORKDIR), b(COPY_PKG), b(NPM_CI), b(COPY_ALL), b(BUILD)];
  return [
    ...builder,
    { ins: "FROM node:20-alpine", inputs: ["base"], mb: 135, secs: 3, stage: "final" },
    WORKDIR,
    COPY_PKG,
    { ins: "RUN npm ci --omit=dev", inputs: [], mb: 58, secs: 14, stage: "final" },
    { ins: "COPY --from=builder /app/dist ./dist", inputs: ["src", "pkg"], mb: 12, secs: 0.3, stage: "final" },
  ];
}

/** Docker's rule: a layer is reused only if its parent was reused AND its own inputs are unchanged. */
function simulate(layers: Layer[], change: Change, cold: boolean): boolean[] {
  let builderBroken = false;
  let finalBroken = false;
  return layers.map((l) => {
    const isFrom = l.ins.startsWith("FROM");
    const broken = l.stage === "builder" ? builderBroken : finalBroken;
    const hit = !cold && (isFrom || !broken) && !(change !== "none" && l.inputs.includes(change));
    if (l.stage === "builder") builderBroken = builderBroken || !hit;
    else finalBroken = finalBroken || !hit;
    return hit;
  });
}

const CHANGES: { value: Change; label: string }[] = [
  { value: "none", label: "nothing" },
  { value: "src", label: "src/app.ts" },
  { value: "pkg", label: "package.json" },
  { value: "base", label: "base image" },
];

export default function DockerLayers() {
  const [order, setOrder] = useState<Order>("optimized");
  const [stages, setStages] = useState<Stages>("single");
  const [change, setChange] = useState<Change>("src");
  const [built, setBuilt] = useState<string[]>([]);
  const [result, setResult] = useState<{ key: string; hits: boolean[]; build: number } | null>(null);
  const reduce = useReducedMotion();

  const key = `${order}-${stages}`;
  const layers = dockerfile(order, stages);
  const shown = result && result.key === key ? result : null;

  const build = () => {
    const cold = !built.includes(key);
    setResult({ key, hits: simulate(layers, cold ? "none" : change, cold), build: (result?.build ?? 0) + 1 });
    if (cold) setBuilt([...built, key]);
  };

  const finalMb = layers.filter((l) => l.stage === "final").reduce((s, l) => s + l.mb, 0);
  const rebuilt = shown ? layers.filter((_, i) => !shown.hits[i]) : [];
  const secs = rebuilt.reduce((s, l) => s + l.secs, 0);
  const firstMiss = shown ? shown.hits.indexOf(false) : -1;
  const cold = shown && shown.hits.every((h) => !h);

  let note = "Pick what changed since the last build, then run docker build. The first build of a Dockerfile has an empty cache.";
  if (shown) {
    if (cold) note = `Cold cache: every instruction executes (≈${secs.toFixed(0)}s). Now pick a change and build again.`;
    else if (firstMiss === -1) note = "Every layer came from cache — nothing changed, so the build is nearly instant.";
    else {
      const l = layers[firstMiss];
      note = `"${l.ins}" missed the cache${l.inputs.length ? " because its input changed" : ""}; every later layer in that stage is rebuilt too (≈${secs.toFixed(1)}s).`;
      if (change === "src" && order === "naive") note += " Because COPY . . comes before npm ci, a one-line source edit reinstalls all dependencies — copy package*.json first.";
      if (change === "src" && order === "optimized") note += " npm ci stayed cached because only package*.json was copied before it.";
    }
  }

  return (
    <VizFrame
      title="Docker layer cache"
      description="Each instruction is a layer keyed by its parent and its inputs."
      controls={
        <>
          <Segmented label="Instruction order" value={order} onChange={setOrder} options={[{ value: "naive", label: "COPY . first" }, { value: "optimized", label: "deps first" }]} />
          <Segmented label="Stages" value={stages} onChange={setStages} options={[{ value: "single", label: "single" }, { value: "multi", label: "multi-stage" }]} />
        </>
      }
      footer={
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs">
          <span>Final image: <b className="font-mono text-fg">{finalMb >= 1000 ? `${(finalMb / 1000).toFixed(2)} GB` : `${finalMb.toFixed(0)} MB`}</b></span>
          {shown && <span>Rebuilt: <b className="font-mono text-fg">{rebuilt.length}/{layers.length}</b> layers · ≈{secs.toFixed(1)}s</span>}
        </div>
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted" aria-hidden>Changed since last build:</span>
        <Segmented label="Changed since last build" value={change} onChange={setChange} options={CHANGES} />
        <VizButton variant="primary" onClick={build}>docker build</VizButton>
        <VizButton onClick={() => { setBuilt([]); setResult(null); }}>clear cache</VizButton>
      </div>

      <div className={cn("mt-3 grid gap-3", stages === "multi" && "md:grid-cols-2")}>
        {(stages === "multi" ? (["builder", "final"] as const) : (["final"] as const)).map((stage) => (
          <div key={stage} className="rounded-lg border border-line bg-surface-2/50 p-2">
            <p className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-muted">
              <span>{stage === "builder" ? "Stage: builder" : stages === "multi" ? "Stage: runtime (shipped)" : "Image"}</span>
              {stage === "builder" && <span className="normal-case tracking-normal">discarded — not in final image</span>}
            </p>
            {/* Layers stack bottom-up like an image filesystem. */}
            <ol className="flex flex-col-reverse gap-1">
              {layers.map((l, i) =>
                l.stage !== stage ? null : (
                  <li key={`${key}-${i}`} className="flex items-center gap-2 rounded-md border border-line bg-surface px-2 py-1.5">
                    <span className="min-w-0 flex-1 truncate font-mono text-[11.5px] text-fg">{l.ins}</span>
                    <span className="hidden w-16 sm:block" aria-hidden>
                      <span className="block h-1.5 rounded-full bg-accent/50" style={{ width: `${Math.max(4, (Math.log10(l.mb + 1) / 3.1) * 100)}%` }} />
                    </span>
                    <span className="w-14 text-right font-mono text-[10.5px] text-muted">{l.mb < 1 ? `${(l.mb * 1000).toFixed(0)} kB` : `${l.mb} MB`}</span>
                    <span className="w-16 text-right">
                      <AnimatePresence mode="wait" initial={false}>
                        {shown && (
                          <motion.span key={`${shown.build}-${i}`} initial={reduce ? false : { opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2, delay: reduce ? 0 : i * 0.04 }} className="inline-block">
                            <Pill tone={shown.hits[i] ? "success" : "warning"}>{shown.hits[i] ? "cached" : "rebuilt"}</Pill>
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </span>
                  </li>
                ),
              )}
            </ol>
          </div>
        ))}
      </div>
      <StepNote>{note}</StepNote>
    </VizFrame>
  );
}
