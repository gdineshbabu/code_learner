"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { Segmented, StepControls, StepNote, VizButton, VizFrame, useStepper } from "../viz-kit";

/** B+ tree of order 4: at most 3 keys per node; leaves hold the keys and are linked left→right. */
type BNode = { id: number; keys: number[]; children: BNode[] };
type Split = { up: number; right: BNode };
type TraceStep = { nodeId: number; note: string; hits?: number[] };
type Mode = "insert" | "search" | "range";

const MAX_KEYS = 3;
const KW = 24;
const GAP = 12;
const LEVEL_H = 64;
const PAD = 10;
const NODE_H = 24;
const INITIAL = [10, 20, 5, 6, 12, 30, 7, 17];

const isLeaf = (n: BNode) => n.children.length === 0;
const childIndex = (keys: number[], key: number) => {
  let i = 0;
  while (i < keys.length && key >= keys[i]) i++;
  return i;
};

function ins(node: BNode, key: number, ctr: { n: number }, log: string[]): Split | null {
  if (isLeaf(node)) {
    node.keys.push(key);
    node.keys.sort((a, b) => a - b);
    if (node.keys.length <= MAX_KEYS) return null;
    const right: BNode = { id: ctr.n++, keys: node.keys.slice(2), children: [] };
    node.keys = node.keys.slice(0, 2);
    log.push(`Leaf overflowed (4 keys), so it splits into [${node.keys.join(",")}] and [${right.keys.join(",")}], and ${right.keys[0]} is copied up as a separator.`);
    return { up: right.keys[0], right };
  }
  const i = childIndex(node.keys, key);
  const s = ins(node.children[i], key, ctr, log);
  if (!s) return null;
  node.keys.splice(i, 0, s.up);
  node.children.splice(i + 1, 0, s.right);
  if (node.keys.length <= MAX_KEYS) return null;
  const up = node.keys[2];
  const right: BNode = { id: ctr.n++, keys: node.keys.slice(3), children: node.children.slice(3) };
  node.keys = node.keys.slice(0, 2);
  node.children = node.children.slice(0, 3);
  log.push(`Internal node overflowed, so it splits and ${up} moves up.`);
  return { up, right };
}

function insert(root: BNode, key: number, ctr: { n: number }, log: string[]): BNode {
  const s = ins(root, key, ctr, log);
  if (!s) return root;
  log.push(`The root split: new root [${s.up}], and the tree is now one level taller.`);
  return { id: ctr.n++, keys: [s.up], children: [root, s.right] };
}

function build(keys: number[]) {
  const ctr = { n: 1 };
  let root: BNode = { id: ctr.n++, keys: [], children: [] };
  for (const k of keys) root = insert(root, k, ctr, []);
  return { root, next: ctr.n };
}
const START = build(INITIAL);

function leaves(n: BNode): BNode[] {
  return isLeaf(n) ? [n] : n.children.flatMap(leaves);
}
function height(n: BNode): number {
  return isLeaf(n) ? 1 : 1 + height(n.children[0]);
}
const nodeW = (n: BNode) => Math.max(1, n.keys.length) * KW + 8;

type Pos = { x: number; y: number; w: number; node: BNode };
function layout(root: BNode) {
  const pos = new Map<number, Pos>();
  let x = PAD;
  const place = (n: BNode, depth: number): number => {
    const w = nodeW(n);
    const y = PAD + depth * LEVEL_H;
    if (isLeaf(n)) {
      pos.set(n.id, { x, y, w, node: n });
      x += w + GAP;
      return x - GAP - w / 2;
    }
    const cs = n.children.map((c) => place(c, depth + 1));
    const cx = (cs[0] + cs[cs.length - 1]) / 2;
    pos.set(n.id, { x: cx - w / 2, y, w, node: n });
    return cx;
  };
  place(root, 0);
  return { pos, width: x - GAP + PAD, height: PAD * 2 + (height(root) - 1) * LEVEL_H + NODE_H };
}

function descend(root: BNode, key: number, steps: TraceStep[]): BNode {
  let n = root;
  while (!isLeaf(n)) {
    const i = childIndex(n.keys, key);
    const why = i === 0 ? `${key} < ${n.keys[0]}` : i === n.keys.length ? `${key} ≥ ${n.keys[i - 1]}` : `${n.keys[i - 1]} ≤ ${key} < ${n.keys[i]}`;
    steps.push({ nodeId: n.id, note: `Read node [${n.keys.join(", ")}]: ${why}, so follow child pointer ${i + 1}.` });
    n = n.children[i];
  }
  return n;
}

function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export default function IndexBTree() {
  const [tree, setTree] = useState({ root: START.root, next: START.next, seed: 7 });
  const [mode, setMode] = useState<Mode>("search");
  const [a, setA] = useState("17");
  const [b, setB] = useState("25");
  const [trace, setTrace] = useState<TraceStep[]>([]);
  const stepper = useStepper(Math.max(1, trace.length), 900);
  const reduce = useReducedMotion();

  const all = leaves(tree.root).flatMap((l) => l.keys);
  const { pos, width, height: h } = layout(tree.root);
  const leafList = leaves(tree.root);
  const cur = trace[stepper.step];
  const visited = new Set(trace.slice(0, stepper.step + 1).map((t) => t.nodeId));
  const hits = new Set(trace.slice(0, stepper.step + 1).flatMap((t) => t.hits ?? []));
  const t = { duration: reduce ? 0 : 0.28 };

  const run = (steps: TraceStep[]) => {
    setTrace(steps);
    stepper.reset();
  };

  const doInsert = (key: number) => {
    if (all.includes(key)) return run([{ nodeId: tree.root.id, note: `${key} is already in the index; keys are unique here.` }]);
    const root = structuredClone(tree.root);
    const steps: TraceStep[] = [];
    descend(root, key, steps);
    const ctr = { n: tree.next };
    const log: string[] = [];
    const newRoot = insert(root, key, ctr, log);
    setTree((s) => ({ ...s, root: newRoot, next: ctr.n }));
    const leaf = descend(newRoot, key, []);
    steps.push({ nodeId: leaf.id, hits: [key], note: `Insert ${key} into its leaf. ${log.length ? log.join(" ") : "The leaf has room (≤ 3 keys), so no split is needed."}` });
    run(steps);
  };

  const doRandom = () => {
    const rnd = mulberry32(tree.seed);
    let k = 1 + Math.floor(rnd() * 99);
    for (let i = 0; i < 200 && all.includes(k); i++) k = 1 + Math.floor(rnd() * 99);
    setTree((s) => ({ ...s, seed: s.seed + 1 }));
    setA(String(k));
    doInsert(k);
  };

  const doSearch = (key: number) => {
    const steps: TraceStep[] = [];
    const leaf = descend(tree.root, key, steps);
    const found = leaf.keys.includes(key);
    const reads = steps.length + 1;
    steps.push({
      nodeId: leaf.id,
      hits: found ? [key] : [],
      note: `${found ? `Found ${key}` : `${key} is not in leaf [${leaf.keys.join(", ")}], so it does not exist`} after ${reads} node reads (the tree height). A sequential scan would read all ${all.length} rows.`,
    });
    run(steps);
  };

  const doRange = (lo: number, hi: number) => {
    if (lo > hi) [lo, hi] = [hi, lo];
    const steps: TraceStep[] = [];
    let leaf: BNode | undefined = descend(tree.root, lo, steps);
    let got = 0;
    let idx = leafList.findIndex((l) => l.id === leaf!.id);
    while (leaf) {
      const inRange = leaf.keys.filter((k) => k >= lo && k <= hi);
      got += inRange.length;
      const done = leaf.keys.some((k) => k > hi) || idx === leafList.length - 1;
      steps.push({
        nodeId: leaf.id,
        hits: inRange,
        note: `Leaf [${leaf.keys.join(", ")}]: ${inRange.length ? `emit ${inRange.join(", ")}` : "nothing in range"}. ${done ? `Stop: ${got} rows returned with ${steps.length + 1} node reads instead of scanning ${all.length} rows.` : "Follow the sibling pointer to the next leaf."}`,
      });
      if (done) break;
      idx += 1;
      leaf = leafList[idx];
    }
    run(steps);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const x = Number.parseInt(a, 10);
    if (!Number.isFinite(x)) return;
    if (mode === "insert") doInsert(x);
    else if (mode === "search") doSearch(x);
    else {
      const y = Number.parseInt(b, 10);
      if (Number.isFinite(y)) doRange(x, y);
    }
  };

  const inputCls = "h-7 w-16 rounded-md border border-line bg-surface px-2 font-mono text-xs text-fg focus:border-accent focus:outline-none";

  return (
    <VizFrame
      title="B+ tree index"
      description="Order 4 (max 3 keys per node). Leaves are linked for range scans."
      controls={
        <Segmented
          label="Operation"
          value={mode}
          onChange={(m) => {
            setMode(m);
            run([]);
          }}
          options={[
            { value: "insert", label: "Insert" },
            { value: "search", label: "Search" },
            { value: "range", label: "Range" },
          ]}
        />
      }
      footer={
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs">
          <span>
            Rows: <b className="font-mono text-fg">{all.length}</b>
          </span>
          <span>
            Height: <b className="font-mono text-fg">{height(tree.root)}</b>
          </span>
          <span>
            Index reads: <b className="font-mono text-accent">{trace.length ? visited.size : 0}</b>
          </span>
          <span>
            Seq scan reads: <b className="font-mono text-warning">{all.length}</b>
          </span>
        </div>
      }
    >
      <form onSubmit={submit} className="mb-3 flex flex-wrap items-center gap-2 text-xs text-fg-2">
        <label className="flex items-center gap-1.5">
          {mode === "range" ? "From" : "Key"}
          <input className={inputCls} inputMode="numeric" value={a} onChange={(e) => setA(e.target.value)} aria-label={mode === "range" ? "Range start" : "Key"} />
        </label>
        {mode === "range" && (
          <label className="flex items-center gap-1.5">
            to
            <input className={inputCls} inputMode="numeric" value={b} onChange={(e) => setB(e.target.value)} aria-label="Range end" />
          </label>
        )}
        <VizButton type="submit" variant="primary">
          {mode === "insert" ? "Insert" : mode === "search" ? "Search" : "Scan range"}
        </VizButton>
        {mode === "insert" && <VizButton onClick={doRandom}>Insert random</VizButton>}
        <VizButton
          onClick={() => {
            setTree({ root: START.root, next: START.next, seed: 7 });
            run([]);
          }}
        >
          Reset tree
        </VizButton>
        {trace.length > 1 && <StepControls stepper={stepper} label="Trace steps" />}
      </form>

      <div className="overflow-x-auto rounded-lg border border-line bg-surface-2/40">
        <svg viewBox={`0 0 ${width} ${h}`} className="mx-auto block h-auto max-h-80 w-full" style={{ minWidth: Math.min(width, 520) }} role="img" aria-label={`B+ tree with ${all.length} keys and height ${height(tree.root)}`}>
          {[...pos.values()].flatMap((p) =>
            p.node.children.map((c, i) => {
              const cp = pos.get(c.id)!;
              return (
                <motion.line
                  key={`${p.node.id}-${c.id}`}
                  initial={false}
                  animate={{ x1: p.x + 4 + i * KW, y1: p.y + NODE_H, x2: cp.x + cp.w / 2, y2: cp.y }}
                  transition={t}
                  className={cn(visited.has(p.node.id) && visited.has(c.id) ? "stroke-accent" : "stroke-line-strong")}
                  strokeWidth={visited.has(p.node.id) && visited.has(c.id) ? 2 : 1}
                />
              );
            }),
          )}
          {leafList.slice(1).map((l, i) => {
            const p0 = pos.get(leafList[i].id)!;
            const p1 = pos.get(l.id)!;
            return (
              <motion.line
                key={`link-${l.id}`}
                initial={false}
                animate={{ x1: p0.x + p0.w, y1: p0.y + NODE_H / 2, x2: p1.x, y2: p1.y + NODE_H / 2 }}
                transition={t}
                className="stroke-teal"
                strokeDasharray="3 2"
              />
            );
          })}
          {[...pos.values()].map((p) => {
            const isCur = cur?.nodeId === p.node.id;
            const seen = visited.has(p.node.id);
            return (
              <motion.g key={p.node.id} initial={false} animate={{ x: p.x, y: p.y }} transition={t}>
                <rect
                  width={p.w}
                  height={NODE_H}
                  rx={5}
                  className={cn(isCur ? "fill-accent-soft stroke-accent" : seen ? "fill-surface stroke-accent/60" : "fill-surface stroke-line-strong")}
                  strokeWidth={isCur ? 2 : 1}
                />
                {p.node.keys.map((k, i) => (
                  <g key={k}>
                    {i > 0 && <line x1={4 + i * KW} x2={4 + i * KW} y1={4} y2={NODE_H - 4} className="stroke-line" />}
                    {hits.has(k) && isLeaf(p.node) && <rect x={5 + i * KW} y={3} width={KW - 2} height={NODE_H - 6} rx={3} className="fill-success-soft" />}
                    <text
                      x={4 + i * KW + KW / 2}
                      y={NODE_H / 2 + 4}
                      textAnchor="middle"
                      className={cn("font-mono text-[11px]", hits.has(k) && isLeaf(p.node) ? "fill-success font-semibold" : isLeaf(p.node) ? "fill-fg" : "fill-fg-2")}
                    >
                      {k}
                    </text>
                  </g>
                ))}
              </motion.g>
            );
          })}
        </svg>
      </div>

      <StepNote>
        {cur?.note ??
          (mode === "insert"
            ? "Type a key and insert it. Watch a leaf split when it would hold a 4th key; separators move up, and the root split makes the tree taller."
            : mode === "search"
              ? "Search descends from the root, comparing against separator keys, so it costs one node read per level."
              : "A range scan descends once to the leaf holding the start key, then walks the linked leaves until it passes the end key.")}
      </StepNote>
    </VizFrame>
  );
}
