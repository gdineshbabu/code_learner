"use client";

import { useState } from "react";
import { StepNote, VizFrame, Segmented } from "../viz-kit";
import { Legend, TreeDiagram, type NodeStatus, type TreeNode } from "./_shared";

type PropKind = "none" | "stable" | "parentState" | "inlineFn";

interface Comp {
  id: string;
  parent?: string;
  x: number;
  y: number;
  state?: string;
  /** What this component receives from its parent. */
  props: PropKind;
  propsLabel: string;
  memoable: boolean;
}

const TREE: Comp[] = [
  { id: "App", x: 190, y: 26, state: "theme", props: "none", propsLabel: "root", memoable: false },
  { id: "Header", parent: "App", x: 56, y: 96, props: "stable", propsLabel: 'title="Shop"', memoable: true },
  { id: "Main", parent: "App", x: 190, y: 96, state: "filter", props: "parentState", propsLabel: "theme={theme}", memoable: false },
  { id: "Footer", parent: "App", x: 324, y: 96, props: "none", propsLabel: "no props", memoable: true },
  { id: "Sidebar", parent: "Main", x: 120, y: 166, props: "inlineFn", propsLabel: "onPick={() => …}", memoable: true },
  { id: "Content", parent: "Main", x: 260, y: 166, state: "page", props: "parentState", propsLabel: "filter={filter}", memoable: false },
  { id: "List", parent: "Content", x: 210, y: 236, state: "selected", props: "parentState", propsLabel: "page={page}", memoable: true },
  { id: "Ad", parent: "Content", x: 316, y: 236, props: "stable", propsLabel: 'slot="side"', memoable: true },
];

type Mode = "plain" | "memo";
interface Result {
  origin: string;
  status: Record<string, NodeStatus>;
  reasons: Record<string, string>;
}

function simulate(origin: string, memo: boolean): Result {
  const status: Record<string, NodeStatus> = {};
  const reasons: Record<string, string> = {};
  for (const c of TREE) {
    if (c.id === origin) {
      status[c.id] = "origin";
      reasons[c.id] = `called set${c.state![0].toUpperCase()}${c.state!.slice(1)}()`;
      continue;
    }
    const p = c.parent ? status[c.parent] : undefined;
    const parentRendered = p === "origin" || p === "render";
    if (!parentRendered) {
      status[c.id] = "idle";
      reasons[c.id] = "not below the update";
      continue;
    }
    const propsChanged = (c.props === "parentState" && c.parent === origin) || c.props === "inlineFn";
    if (memo && c.memoable && !propsChanged) {
      status[c.id] = "skip";
      reasons[c.id] = "React.memo: props shallow-equal, skipped";
    } else {
      status[c.id] = "render";
      reasons[c.id] =
        memo && c.memoable
          ? c.props === "inlineFn"
            ? "memo defeated: new inline function every render"
            : "memo checked: prop value changed"
          : "parent re-rendered";
    }
  }
  return { origin, status, reasons };
}

export default function RenderTreeViz() {
  const [mode, setMode] = useState<Mode>("plain");
  const [result, setResult] = useState<Result | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>(() => Object.fromEntries(TREE.map((c) => [c.id, 1])));
  const [tick, setTick] = useState(0);
  const memo = mode === "memo";

  const trigger = (origin: string, m = memo) => {
    const r = simulate(origin, m);
    setResult(r);
    setTick((t) => t + 1);
    setCounts((prev) => {
      const next = { ...prev };
      for (const c of TREE) if (r.status[c.id] === "origin" || r.status[c.id] === "render") next[c.id] += 1;
      return next;
    });
  };

  const nodes: TreeNode[] = TREE.map((c) => {
    const s = result?.status[c.id] ?? "idle";
    const wrapped = memo && c.memoable;
    return {
      id: c.id,
      parent: c.parent,
      x: c.x,
      y: c.y,
      label: wrapped ? `memo(${c.id})` : c.id,
      sub: c.state ? `state: ${c.state} · ${counts[c.id]}×` : `${counts[c.id]}× rendered`,
      status: s,
      onActivate: c.state ? () => trigger(c.id) : undefined,
      ariaLabel: c.state ? `Call set state in ${c.id} (rendered ${counts[c.id]} times)` : undefined,
    };
  });

  const rendered = result ? TREE.filter((c) => ["origin", "render"].includes(result.status[c.id])).map((c) => c.id) : [];
  const skipped = result ? TREE.filter((c) => result.status[c.id] === "skip").map((c) => c.id) : [];

  return (
    <VizFrame
      title="What re-renders when state changes?"
      description="Click a component that owns state (App, Main, Content, List) to call its setter."
      controls={
        <Segmented
          label="Memoisation"
          value={mode}
          onChange={(m) => {
            setMode(m);
            if (result) trigger(result.origin, m === "memo");
          }}
          options={[
            { value: "plain", label: "Plain components" },
            { value: "memo", label: "With React.memo" },
          ]}
        />
      }
      footer={<Legend items={[{ status: "origin", label: "setState called" }, { status: "render", label: "re-rendered" }, { status: "skip", label: "skipped by memo" }, { status: "idle", label: "untouched" }]} />}
    >
      <div className="grid gap-4 md:grid-cols-[1fr_minmax(0,220px)]">
        <TreeDiagram nodes={nodes} width={380} height={262} flashKey={tick} title="Component tree" />
        <ul className="space-y-1 text-xs" aria-label="Props each component receives">
          {TREE.map((c) => (
            <li key={c.id} className="flex flex-wrap items-baseline justify-between gap-x-2 border-b border-line py-1 last:border-0">
              <span className="font-mono text-fg">{c.id}</span>
              <span className="font-mono text-[11px] text-muted">{c.propsLabel}</span>
              {result && <span className="w-full text-[11px] text-fg-2">{result.reasons[c.id]}</span>}
            </li>
          ))}
        </ul>
      </div>
      <StepNote>
        {!result
          ? "Initial mount: every component rendered once. Now trigger a state update — React re-renders that component and, by default, everything beneath it."
          : `${result.origin} updated: ${rendered.length} component${rendered.length === 1 ? "" : "s"} re-rendered (${rendered.join(", ")}).` +
            (skipped.length
              ? ` React.memo let ${skipped.join(", ")} bail out because their props were shallow-equal.`
              : memo
                ? " No memoised component could bail out here — check the props column."
                : " Components above or beside the update are never touched; children re-render simply because their parent did.")}
      </StepNote>
    </VizFrame>
  );
}
