"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { VizButton, VizFrame, Segmented, StepNote } from "../viz-kit";
import { Stat, fnv1a } from "./_shared";
import { cn } from "@/lib/utils";

const ALL = ["A", "B", "C", "D", "E", "F"];
const FILL: Record<string, string> = { A: "fill-accent", B: "fill-teal", C: "fill-warning", D: "fill-success", E: "fill-danger", F: "fill-fg-2" };
const BG: Record<string, string> = { A: "bg-accent", B: "bg-teal", C: "bg-warning", D: "bg-success", E: "bg-danger", F: "bg-fg-2" };
const KEYS = Array.from({ length: 48 }, (_, i) => `user:${i * 37 + 101}`);
const MAX = 2 ** 32;

/** FNV-1a followed by a murmur3 finaliser for better spread of similar strings. */
function hash(s: string) {
  let h = fnv1a(s);
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

type Mode = "ring" | "modulo";
function ringOf(nodes: string[], vnodes: number) {
  return nodes.flatMap((n) => Array.from({ length: vnodes }, (_, i) => ({ node: n, h: hash(`${n}#${i}`) }))).sort((a, b) => a.h - b.h);
}
function assign(nodes: string[], vnodes: number, mode: Mode): Record<string, string> {
  const out: Record<string, string> = {};
  if (mode === "modulo") {
    for (const k of KEYS) out[k] = nodes[hash(k) % nodes.length];
    return out;
  }
  const ring = ringOf(nodes, vnodes);
  for (const k of KEYS) {
    const h = hash(k);
    out[k] = (ring.find((p) => p.h >= h) ?? ring[0]).node; // first point clockwise, wrapping round
  }
  return out;
}
const diff = (a: Record<string, string>, b: Record<string, string>) => KEYS.filter((k) => a[k] !== b[k]);

const C = 160, R = 118;
const pt = (h: number, r: number) => {
  const a = (h / MAX) * 2 * Math.PI - Math.PI / 2;
  return { x: C + r * Math.cos(a), y: C + r * Math.sin(a) };
};

interface Change { label: string; ring: string[]; modulo: number }

export default function ConsistentHashing() {
  const reduce = useReducedMotion();
  const [nodes, setNodes] = useState(["A", "B", "C", "D"]);
  const [vnodes, setVnodes] = useState(1);
  const [mode, setMode] = useState<Mode>("ring");
  const [change, setChange] = useState<Change | null>(null);

  const apply = (next: string[], nextV: number, label: string) => {
    const ringMoved = diff(assign(nodes, vnodes, "ring"), assign(next, nextV, "ring"));
    const modMoved = diff(assign(nodes, vnodes, "modulo"), assign(next, nextV, "modulo"));
    setNodes(next);
    setVnodes(nextV);
    setChange({ label, ring: ringMoved, modulo: modMoved.length });
  };

  const owners = assign(nodes, vnodes, mode);
  const ring = ringOf(nodes, vnodes);
  const load = nodes.map((n) => ({ n, c: KEYS.filter((k) => owners[k] === n).length }));
  const ideal = KEYS.length / nodes.length;
  const maxLoad = Math.max(...load.map((l) => l.c));
  const moved = new Set(change && mode === "ring" ? change.ring : []);
  const free = ALL.find((n) => !nodes.includes(n));

  return (
    <VizFrame
      title="Consistent hashing"
      description={`${KEYS.length} keys, ${nodes.length} nodes. Each key belongs to the first node point clockwise from its hash.`}
      controls={<Segmented label="Placement" value={mode} onChange={setMode} options={[{ value: "ring", label: "Hash ring" }, { value: "modulo", label: "hash mod N" }]} />}
      footer={
        <div className="flex flex-wrap gap-2">
          <Stat label="Ideal per node" value={ideal.toFixed(1)} />
          <Stat label="Busiest node" value={`${maxLoad} (${(maxLoad / ideal).toFixed(2)}×)`} tone={maxLoad / ideal > 1.5 ? "warning" : "success"} />
          {change && <Stat label="Moved: ring" value={`${change.ring.length}/${KEYS.length}`} tone="teal" />}
          {change && <Stat label="Moved: mod N" value={`${change.modulo}/${KEYS.length}`} tone="danger" />}
        </div>
      }
    >
      <div className="grid gap-4 md:grid-cols-[minmax(0,320px)_1fr] md:items-start">
        <svg viewBox="0 0 320 320" className="mx-auto w-full max-w-80" role="img" aria-label={`Hash ring with ${ring.length} node points and ${KEYS.length} keys`}>
          <circle cx={C} cy={C} r={R} className="fill-none stroke-line-strong" strokeWidth={2} />
          {mode === "ring" &&
            ring.map((p) => {
              const a = pt(p.h, R - 10), b = pt(p.h, R + 12), l = pt(p.h, R + 22);
              return (
                <g key={`${p.node}-${p.h}`}>
                  <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={cn("stroke-current", FILL[p.node].replace("fill-", "text-"))} strokeWidth={vnodes > 8 ? 1.5 : 3} />
                  {vnodes <= 4 && <text x={l.x} y={l.y} textAnchor="middle" dominantBaseline="middle" className="fill-fg-2 font-mono text-[9px]">{p.node}</text>}
                </g>
              );
            })}
          {KEYS.map((k) => {
            const p = pt(hash(k), R);
            return (
              <motion.circle
                key={k}
                cx={p.x}
                cy={p.y}
                className={cn(FILL[owners[k]], moved.has(k) && "stroke-fg")}
                strokeWidth={moved.has(k) ? 1.5 : 0}
                initial={false}
                animate={{ r: moved.has(k) ? 5.5 : 3.5 }}
                transition={{ duration: reduce ? 0 : 0.25 }}
              >
                <title>{`${k} → ${owners[k]}`}</title>
              </motion.circle>
            );
          })}
          <text x={C} y={C - 6} textAnchor="middle" className="fill-fg text-[12px] font-semibold">{mode === "ring" ? `${ring.length} points` : `hash mod ${nodes.length}`}</text>
          <text x={C} y={C + 10} textAnchor="middle" className="fill-muted text-[10px]">0 … 2³²</text>
        </svg>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <VizButton variant="primary" disabled={!free} onClick={() => free && apply([...nodes, free], vnodes, `Added node ${free}`)}>
              Add node{free ? ` ${free}` : ""}
            </VizButton>
            {nodes.map((n) => (
              <VizButton key={n} disabled={nodes.length <= 2} onClick={() => apply(nodes.filter((x) => x !== n), vnodes, `Removed node ${n}`)} aria-label={`Remove node ${n}`}>
                <span className={cn("size-2 rounded-full", BG[n])} /> − {n}
              </VizButton>
            ))}
          </div>
          <label className="block text-xs text-fg-2">
            Virtual nodes per server: <span className="font-mono text-fg">{vnodes}</span>
            <input type="range" min={1} max={32} value={vnodes} onChange={(e) => apply(nodes, Number(e.target.value), `Virtual nodes set to ${e.target.value}`)} className="mt-1 block w-full accent-accent" aria-label="Virtual nodes per server" />
          </label>
          <div className="space-y-1" aria-label="Keys per node">
            {load.map(({ n, c }) => (
              <div key={n} className="flex items-center gap-2 text-xs">
                <span className="w-4 font-mono text-fg">{n}</span>
                <div className="relative h-3 flex-1 overflow-hidden rounded bg-surface-3">
                  <motion.div className={cn("h-full rounded", BG[n])} animate={{ width: `${(c / KEYS.length) * 100}%` }} transition={{ duration: reduce ? 0 : 0.25 }} />
                  <div className="absolute inset-y-0 border-l border-dashed border-fg/50" style={{ left: `${(ideal / KEYS.length) * 100}%` }} aria-hidden />
                </div>
                <span className="w-6 text-right font-mono tabular-nums text-fg-2">{c}</span>
              </div>
            ))}
            <p className="text-[10px] text-muted">Dashed line = perfectly even share.</p>
          </div>
        </div>
      </div>
      <StepNote>
        {change && change.label.startsWith("Virtual")
          ? `${change.label}: each server now owns ${vnodes} scattered points, so its share is the sum of many small arcs and loads even out (busiest node ${(maxLoad / ideal).toFixed(2)}× the ideal). Rebuilding the ring moved ${change.ring.length} keys; hash mod N is unaffected because N did not change.`
          : change
          ? `${change.label}. On the ring only ${change.ring.length} of ${KEYS.length} keys changed owner (roughly 1/N — just the arc next to the change). With hash mod N, ${change.modulo} keys moved, because changing N reshuffles almost every key. ${vnodes === 1 ? "Try more virtual nodes to even out the load." : ""}`
          : "Add or remove a node, or raise virtual nodes. Compare how many keys must move under the ring versus hash mod N."}
      </StepNote>
    </VizFrame>
  );
}
