"use client";

import { useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Lane, Segmented, StepControls, StepNote, VizFrame, useStepper } from "../viz-kit";
import { cn } from "@/lib/utils";

type Id = "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H";
const POS: Record<Id, [number, number]> = {
  A: [40, 60], B: [130, 30], C: [130, 120], D: [225, 70], E: [215, 180], F: [315, 35], G: [320, 140], H: [50, 180],
};
const EDGES: [Id, Id][] = [
  ["A", "B"], ["A", "C"], ["A", "H"], ["B", "D"], ["C", "D"], ["C", "E"], ["H", "E"], ["D", "F"], ["D", "G"], ["E", "G"], ["F", "G"],
];
const IDS = Object.keys(POS) as Id[];
const ADJ = Object.fromEntries(
  IDS.map((id) => [id, EDGES.flatMap(([a, b]) => (a === id ? [b] : b === id ? [a] : [])).sort()]),
) as Record<Id, Id[]>;

type Mode = "bfs" | "dfs";
interface Frame {
  visited: Id[];
  frontier: Id[];
  current: Id | null;
  tree: string[];
  dist: Partial<Record<Id, number>>;
  path: Id[];
  note: string;
}
const ek = (a: Id, b: Id) => [a, b].sort().join("");

function bfs(s: Id, target: Id): Frame[] {
  const frames: Frame[] = [];
  const visited: Id[] = [];
  const disc = new Set<Id>([s]);
  const parent: Partial<Record<Id, Id>> = {};
  const dist: Partial<Record<Id, number>> = { [s]: 0 };
  const tree: string[] = [];
  const q: Id[] = [s];
  const snap = (current: Id | null, note: string, path: Id[] = []) =>
    frames.push({ visited: [...visited], frontier: [...q], current, tree: [...tree], dist: { ...dist }, path, note });
  snap(null, `Mark ${s} as discovered and enqueue it.`);
  while (q.length) {
    const u = q.shift()!;
    visited.push(u);
    snap(u, `Dequeue ${u} from the front (distance ${dist[u]}) and visit it.`);
    const added: Id[] = [];
    const skipped: Id[] = [];
    for (const v of ADJ[u]) {
      if (disc.has(v)) skipped.push(v);
      else {
        disc.add(v);
        parent[v] = u;
        dist[v] = dist[u]! + 1;
        tree.push(ek(u, v));
        q.push(v);
        added.push(v);
      }
    }
    if (added.length || skipped.length)
      snap(
        u,
        `${added.length ? `Enqueue ${added.join(", ")} at distance ${dist[u]! + 1}.` : "No new neighbours."}${skipped.length ? ` Skip ${skipped.join(", ")} (already discovered).` : ""}`,
      );
  }
  const path: Id[] = [];
  for (let c: Id | undefined = target; c; c = parent[c]) path.unshift(c);
  snap(
    null,
    `Queue empty. Visit order: ${visited.join(" → ")}. Shortest path ${s}→${target} by following parents back: ${path.join(" → ")} (${path.length - 1} edge${path.length === 2 ? "" : "s"}). BFS guarantees fewest edges because it explores level by level.`,
    path,
  );
  return frames;
}

function dfs(s: Id): Frame[] {
  const frames: Frame[] = [];
  const visited: Id[] = [];
  const tree: string[] = [];
  const stack: { v: Id; from: Id | null }[] = [{ v: s, from: null }];
  const snap = (current: Id | null, note: string) =>
    frames.push({ visited: [...visited], frontier: stack.map((x) => x.v), current, tree: [...tree], dist: {}, path: [], note });
  snap(null, `Push ${s} onto the stack.`);
  while (stack.length) {
    const { v: u, from } = stack.pop()!;
    if (visited.includes(u)) {
      snap(u, `Pop ${u} — already visited, skip it.`);
      continue;
    }
    visited.push(u);
    if (from) tree.push(ek(from, u));
    const next = ADJ[u].filter((v) => !visited.includes(v));
    // Push in reverse so the alphabetically-first neighbour is popped (explored) first.
    for (const v of [...next].reverse()) stack.push({ v, from: u });
    snap(u, `Pop ${u} from the top and visit it${from ? ` (reached from ${from})` : ""}. ${next.length ? `Push unvisited neighbours ${[...next].reverse().join(", ")}; ${next[0]} is now on top, so we go deep there next.` : "No unvisited neighbours: backtrack."}`);
  }
  snap(null, `Stack empty. Visit order: ${visited.join(" → ")}. DFS goes as deep as possible before backtracking; its paths are not necessarily shortest.`);
  return frames;
}

export default function GraphTraversal() {
  const [mode, setMode] = useState<Mode>("bfs");
  const [start, setStart] = useState<Id>("A");
  const [target, setTarget] = useState<Id>("G");
  const select = (label: string, id: string, value: Id, set: (v: Id) => void) => (
    <label htmlFor={id} className="flex items-center gap-1.5 text-xs text-fg-2">
      {label}
      <select id={id} value={value} onChange={(e) => set(e.target.value as Id)} className="h-7 rounded-md border border-line bg-surface px-1.5 font-mono text-xs text-fg">
        {IDS.map((i) => (
          <option key={i}>{i}</option>
        ))}
      </select>
    </label>
  );
  const picker = (
    <div className="flex flex-wrap items-center gap-3">
      <Segmented label="Traversal" value={mode} onChange={setMode} options={[{ value: "bfs", label: "BFS (queue)" }, { value: "dfs", label: "DFS (stack)" }]} />
      {select("Start", "gt-start", start, setStart)}
      {mode === "bfs" && select("Shortest path to", "gt-target", target, setTarget)}
    </div>
  );
  return <Run key={`${mode}-${start}-${target}`} mode={mode} start={start} target={target} picker={picker} onPick={setStart} />;
}

function Run({ mode, start, target, picker, onPick }: { mode: Mode; start: Id; target: Id; picker: ReactNode; onPick: (id: Id) => void }) {
  const reduce = useReducedMotion();
  const [frames] = useState(() => (mode === "bfs" ? bfs(start, target) : dfs(start)));
  const stepper = useStepper(frames.length, 1100);
  const f = frames[stepper.step];
  const pathEdges = new Set(f.path.slice(1).map((v, i) => ek(f.path[i], v)));

  return (
    <VizFrame
      title="Graph traversal: BFS vs DFS"
      description="Same graph, different frontier: a FIFO queue explores in rings, a LIFO stack dives deep. Click a node to start there."
      controls={<StepControls stepper={stepper} label="Traversal steps" />}
      footer={picker}
    >
      <div className="grid gap-3 md:grid-cols-[1.4fr_1fr]">
        <svg viewBox="0 0 360 215" className="w-full rounded-lg border border-line bg-surface-2/40" role="img" aria-label={`Undirected graph, ${mode.toUpperCase()} from ${start}`}>
          {EDGES.map(([a, b]) => {
            const k = ek(a, b);
            return (
              <line
                key={k}
                x1={POS[a][0]}
                y1={POS[a][1]}
                x2={POS[b][0]}
                y2={POS[b][1]}
                strokeWidth={pathEdges.has(k) ? 3.5 : f.tree.includes(k) ? 2.5 : 1.2}
                className={cn("transition-all", pathEdges.has(k) ? "stroke-success" : f.tree.includes(k) ? "stroke-accent" : "stroke-line-strong")}
              />
            );
          })}
          {IDS.map((id) => {
            const [x, y] = POS[id];
            const cur = f.current === id;
            const vis = f.visited.includes(id);
            const fr = f.frontier.includes(id);
            const onPath = f.path.includes(id);
            return (
              <g
                key={id}
                role="button"
                tabIndex={0}
                aria-label={`Start from ${id}`}
                onClick={() => onPick(id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onPick(id);
                  }
                }}
                className="cursor-pointer outline-none [&:focus-visible>circle]:stroke-fg"
              >
                <motion.circle
                  cx={x}
                  cy={y}
                  initial={false}
                  animate={{ r: cur && !reduce ? 17 : 15 }}
                  transition={{ duration: 0.2 }}
                  strokeWidth={cur ? 2.5 : 1.5}
                  className={cn(
                    onPath ? "fill-success-soft stroke-success" : cur ? "fill-accent stroke-accent" : vis ? "fill-accent-soft stroke-accent" : fr ? "fill-warning-soft stroke-warning" : "fill-surface stroke-line-strong",
                  )}
                />
                <text x={x} y={y} textAnchor="middle" dy="0.35em" className={cn("pointer-events-none font-mono text-[12px] font-semibold", cur && !onPath ? "fill-accent-fg" : "fill-fg")}>
                  {id}
                </text>
                {f.dist[id] !== undefined && (
                  <text x={x + 14} y={y - 14} className="pointer-events-none fill-muted font-mono text-[9px]">
                    d={f.dist[id]}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        <div className="grid grid-cols-2 gap-2 md:grid-cols-1">
          <Lane title={mode === "bfs" ? "Queue" : "Stack"} hint={mode === "bfs" ? "front → back" : "bottom → top"}>
            <div className="flex flex-wrap gap-1">
              <AnimatePresence initial={false}>
                {f.frontier.map((v, i) => (
                  <motion.span
                    key={`${v}-${i}`}
                    layout={!reduce}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    transition={{ duration: 0.2 }}
                    className="rounded border border-warning/60 bg-warning-soft px-2 py-0.5 font-mono text-xs text-fg"
                  >
                    {v}
                  </motion.span>
                ))}
              </AnimatePresence>
              {!f.frontier.length && <span className="text-xs text-muted">empty</span>}
            </div>
          </Lane>
          <Lane title="Visit order">
            <div className="flex flex-wrap gap-1 font-mono text-xs">
              {f.visited.map((v, i) => (
                <span key={v} className="rounded border border-accent/50 bg-accent-soft px-1.5 py-0.5 text-fg">
                  {i + 1}. {v}
                </span>
              ))}
            </div>
          </Lane>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-muted">
        <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-full bg-accent" />current</span>
        <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-full border border-accent bg-accent-soft" />visited</span>
        <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-full border border-warning bg-warning-soft" />in {mode === "bfs" ? "queue" : "stack"}</span>
        <span className="inline-flex items-center gap-1"><span className="h-0.5 w-3 bg-accent" />tree edge</span>
      </div>
      <StepNote>{f.note}</StepNote>
    </VizFrame>
  );
}
