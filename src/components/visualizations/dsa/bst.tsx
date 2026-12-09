"use client";

import { useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { StepControls, StepNote, VizButton, VizFrame, useStepper } from "../viz-kit";
import { Counter, mulberry32 } from "./_shared-a";
import { cn } from "@/lib/utils";

interface Node {
  v: number;
  l: Node | null;
  r: Node | null;
}
interface TStep {
  focus: number | null;
  note: string;
  out?: number[];
  tone?: "found" | "miss";
}

const MAX_NODES = 15;

function ins(n: Node | null, v: number, t: TStep[]): Node {
  if (!n) {
    t.push({ focus: v, note: `Empty spot found: ${v} becomes a new leaf.`, tone: "found" });
    return { v, l: null, r: null };
  }
  t.push({ focus: n.v, note: `${v} ${v < n.v ? "<" : ">"} ${n.v}: go ${v < n.v ? "left" : "right"}.` });
  return v < n.v ? { ...n, l: ins(n.l, v, t) } : { ...n, r: ins(n.r, v, t) };
}

function del(n: Node | null, v: number, t: TStep[]): Node | null {
  if (!n) {
    t.push({ focus: null, note: `Reached an empty subtree: ${v} is not in the tree, nothing to delete.`, tone: "miss" });
    return null;
  }
  if (v !== n.v) {
    t.push({ focus: n.v, note: `${v} ${v < n.v ? "<" : ">"} ${n.v}: go ${v < n.v ? "left" : "right"}.` });
    return v < n.v ? { ...n, l: del(n.l, v, t) } : { ...n, r: del(n.r, v, t) };
  }
  if (!n.l || !n.r) {
    const child = n.l ?? n.r;
    t.push({
      focus: n.v,
      note: child ? `${v} has one child (${child.v}): splice it out and link the child to the parent.` : `${v} is a leaf: just remove it.`,
      tone: "found",
    });
    return child;
  }
  let s = n.r;
  while (s.l) s = s.l;
  t.push({ focus: n.v, note: `${v} has two children. Find its in-order successor (smallest value in the right subtree).`, tone: "found" });
  t.push({ focus: s.v, note: `Successor is ${s.v}. Copy ${s.v} into ${v}'s place, then delete ${s.v} from the right subtree.`, tone: "found" });
  const sub: TStep[] = [];
  return { v: s.v, l: n.l, r: del(n.r, s.v, sub) };
}

function search(n: Node | null, v: number, t: TStep[]) {
  while (n) {
    if (n.v === v) {
      t.push({ focus: n.v, note: `Found ${v} after ${t.length + 1} comparison${t.length ? "s" : ""}.`, tone: "found" });
      return;
    }
    t.push({ focus: n.v, note: `${v} ${v < n.v ? "<" : ">"} ${n.v}: go ${v < n.v ? "left" : "right"}.` });
    n = v < n.v ? n.l : n.r;
  }
  t.push({ focus: null, note: `Fell off the tree after ${t.length} comparisons: ${v} is not present.`, tone: "miss" });
}

type Order = "in" | "pre" | "post";
function traverse(root: Node | null, order: Order): TStep[] {
  const out: number[] = [];
  const t: TStep[] = [];
  const go = (n: Node | null) => {
    if (!n) return;
    if (order === "pre") visit(n);
    go(n.l);
    if (order === "in") visit(n);
    go(n.r);
    if (order === "post") visit(n);
  };
  const visit = (n: Node) => {
    out.push(n.v);
    const why = order === "pre" ? "node before its subtrees" : order === "in" ? "after the left subtree, before the right" : "after both subtrees";
    t.push({ focus: n.v, note: `Visit ${n.v} (${why}).`, out: [...out] });
  };
  go(root);
  if (order === "in" && out.length) t.push({ focus: null, note: "In-order traversal of a BST yields the values in sorted order.", out });
  return t;
}

const height = (n: Node | null): number => (n ? 1 + Math.max(height(n.l), height(n.r)) : 0);
const count = (n: Node | null): number => (n ? 1 + count(n.l) + count(n.r) : 0);
const has = (n: Node | null, v: number): boolean => !!n && (n.v === v || has(v < n.v ? n.l : n.r, v));

function build(vals: number[]) {
  let r: Node | null = null;
  for (const v of vals) r = ins(r, v, []);
  return r;
}

export default function Bst() {
  const [root, setRoot] = useState<Node | null>(() => build([50, 30, 70, 20, 40, 60, 80]));
  const [trace, setTrace] = useState<{ id: number; steps: TStep[] }>({
    id: 0,
    steps: [{ focus: null, note: "A balanced BST: every left subtree is smaller, every right subtree larger. Try an operation." }],
  });
  const [draft, setDraft] = useState("45");
  const [seed, setSeed] = useState(1);
  const value = Math.max(1, Math.min(99, Math.round(Number(draft) || 0)));
  const run = (steps: TStep[]) => setTrace((t) => ({ id: t.id + 1, steps: steps.length ? steps : [{ focus: null, note: "Tree is empty." }] }));

  const doInsert = (v: number) => {
    if (has(root, v)) return run([{ focus: v, note: `${v} is already in the tree (this BST keeps keys unique).`, tone: "miss" }]);
    if (count(root) >= MAX_NODES) return run([{ focus: null, note: `Limit of ${MAX_NODES} nodes reached — delete or reset first.`, tone: "miss" }]);
    const t: TStep[] = [];
    setRoot(ins(root, v, t));
    run(t);
  };
  const doDelete = () => {
    const t: TStep[] = [];
    setRoot(del(root, value, t));
    run(t);
  };
  const doSearch = () => {
    const t: TStep[] = [];
    search(root, value, t);
    run(t);
  };
  const preset = (vals: number[], note: string) => {
    setRoot(build(vals));
    run([{ focus: null, note }]);
  };
  const randomInsert = () => {
    const s = seed + 1;
    setSeed(s);
    const rnd = mulberry32(s * 101);
    let v = 0;
    for (let k = 0; k < 100; k++) {
      v = 1 + Math.floor(rnd() * 99);
      if (!has(root, v)) break;
    }
    setDraft(String(v));
    doInsert(v);
  };

  const controls = (
    <div className="flex flex-col gap-2">
      <form
        className="flex flex-wrap items-center gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          doInsert(value);
        }}
      >
        <label htmlFor="bst-value" className="text-xs font-medium text-fg-2">
          Value
        </label>
        <input
          id="bst-value"
          inputMode="numeric"
          value={draft}
          onChange={(e) => setDraft(e.target.value.replace(/\D/g, "").slice(0, 2))}
          className="h-7 w-14 rounded-md border border-line bg-surface px-2 font-mono text-xs text-fg"
        />
        <VizButton type="submit" variant="primary">
          Insert
        </VizButton>
        <VizButton onClick={doDelete}>Delete</VizButton>
        <VizButton onClick={doSearch}>Search</VizButton>
        <VizButton onClick={randomInsert}>Random insert</VizButton>
      </form>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-muted">Traverse:</span>
        <VizButton onClick={() => run(traverse(root, "in"))}>In-order</VizButton>
        <VizButton onClick={() => run(traverse(root, "pre"))}>Pre-order</VizButton>
        <VizButton onClick={() => run(traverse(root, "post"))}>Post-order</VizButton>
        <span className="ml-2 text-xs text-muted">Presets:</span>
        <VizButton onClick={() => preset([50, 30, 70, 20, 40, 60, 80], "Balanced: height 3 for 7 nodes (log₂ 8 = 3).")}>Balanced</VizButton>
        <VizButton onClick={() => preset([10, 20, 30, 40, 50, 60, 70], "Inserting sorted keys degenerates the BST into a linked list: height 7 for 7 nodes, so search becomes O(n).")}>
          Sorted inserts
        </VizButton>
      </div>
    </div>
  );

  return <BstView key={trace.id} root={root} steps={trace.steps} footer={controls} />;
}

function BstView({ root, steps, footer }: { root: Node | null; steps: TStep[]; footer: ReactNode }) {
  const reduce = useReducedMotion();
  const stepper = useStepper(steps.length, 800);
  const s = steps[stepper.step];
  const seen = new Set(steps.slice(0, stepper.step).map((x) => x.focus));

  const nodes: { v: number; x: number; y: number }[] = [];
  const n = count(root);
  const h = height(root);
  const W = 360;
  const LH = 46;
  let idx = 0;
  // x = in-order rank (so the drawing is itself sorted left→right), y = depth.
  const lay = (node: Node | null, depth: number) => {
    if (!node) return;
    lay(node.l, depth + 1);
    nodes.push({ v: node.v, x: ((idx++ + 0.5) * W) / Math.max(1, n), y: 22 + depth * LH });
    lay(node.r, depth + 1);
  };
  lay(root, 0);
  const pos = new Map(nodes.map((p) => [p.v, p]));
  const edges: { k: string; x1: number; y1: number; x2: number; y2: number }[] = [];
  const link = (node: Node | null) => {
    if (!node) return;
    for (const c of [node.l, node.r]) {
      if (!c) continue;
      const a = pos.get(node.v)!;
      const b = pos.get(c.v)!;
      edges.push({ k: `${c.v}`, x1: a.x, y1: a.y, x2: b.x, y2: b.y });
      link(c);
    }
  };
  link(root);
  const H = Math.max(80, h * LH + 6);
  const ideal = n ? Math.ceil(Math.log2(n + 1)) : 0;
  const dur = reduce ? 0 : 0.25;

  return (
    <VizFrame
      title="Binary search tree"
      description="Insert, delete and search keys; traverse in, pre or post order."
      controls={<StepControls stepper={stepper} label="Operation steps" />}
      footer={footer}
    >
      <div className="mb-2 flex flex-wrap gap-2">
        <Counter label="Nodes" value={n} />
        <Counter label="Height (levels)" value={h} tone={h > ideal + 1 ? "warning" : "success"} />
        <Counter label="Minimum possible" value={ideal} />
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="max-h-96 w-full rounded-lg border border-line bg-surface-2/40" role="img" aria-label={`Binary search tree with ${n} nodes, height ${h}`}>
        {edges.map((e) => (
          <motion.line key={e.k} initial={false} animate={{ x1: e.x1, y1: e.y1, x2: e.x2, y2: e.y2 }} transition={{ duration: dur }} className="stroke-line-strong" strokeWidth={1.5} />
        ))}
        <AnimatePresence>
          {nodes.map((p) => {
            const focus = s.focus === p.v;
            const tone = focus
              ? s.tone === "found"
                ? "fill-success-soft stroke-success"
                : "fill-accent-soft stroke-accent"
              : seen.has(p.v)
                ? "fill-surface-3 stroke-accent/60"
                : "fill-surface stroke-line-strong";
            return (
              <motion.g
                key={p.v}
                initial={{ opacity: 0, x: p.x, y: p.y }}
                animate={{ opacity: 1, x: p.x, y: p.y }}
                exit={{ opacity: 0 }}
                transition={{ duration: dur }}
              >
                <circle r={14} className={cn(tone)} strokeWidth={focus ? 2.5 : 1.5} />
                <text textAnchor="middle" dy="0.35em" className={cn("font-mono text-[11px]", focus ? "fill-fg font-semibold" : "fill-fg-2")}>
                  {p.v}
                </text>
              </motion.g>
            );
          })}
        </AnimatePresence>
      </svg>
      {s.out && (
        <div className="mt-2 flex flex-wrap gap-1 font-mono text-xs" aria-label="Traversal output">
          {s.out.map((v, i) => (
            <motion.span key={i} initial={{ opacity: 0, y: reduce ? 0 : 4 }} animate={{ opacity: 1, y: 0 }} className="rounded border border-line bg-surface-2 px-1.5 py-0.5 text-fg">
              {v}
            </motion.span>
          ))}
        </div>
      )}
      <StepNote>{s.note}</StepNote>
    </VizFrame>
  );
}
