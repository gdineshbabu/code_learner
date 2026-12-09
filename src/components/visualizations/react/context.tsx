"use client";

import { useState } from "react";
import { CodeTrace, Segmented, StepNote, VizButton, VizFrame } from "../viz-kit";
import { Legend, Pill, Toggle, TreeDiagram, type NodeStatus, type TreeNode } from "./_shared";

interface Comp {
  id: string;
  parent?: string;
  x: number;
  y: number;
  memoable?: boolean;
  consumer?: boolean;
}

const TREE: Comp[] = [
  { id: "App", x: 190, y: 26 },
  { id: "Layout", parent: "App", x: 190, y: 92, memoable: true },
  { id: "Sidebar", parent: "Layout", x: 96, y: 158, memoable: true },
  { id: "Content", parent: "Layout", x: 284, y: 158, memoable: true },
  { id: "ThemeBtn", parent: "Sidebar", x: 96, y: 224, consumer: true },
  { id: "Article", parent: "Content", x: 226, y: 224 },
  { id: "ThemeLabel", parent: "Content", x: 330, y: 224, consumer: true },
];

type ValueMode = "memoised" | "inline";
type Action = "theme" | "count";

function simulate(action: Action, valueMode: ValueMode, memo: boolean) {
  const valueChanged = action === "theme" || valueMode === "inline";
  const status: Record<string, NodeStatus> = {};
  for (const c of TREE) {
    if (!c.parent) {
      status[c.id] = "origin";
      continue;
    }
    const p = status[c.parent];
    const parentRendered = p === "origin" || p === "render" || p === "consumer";
    if (c.consumer && valueChanged) status[c.id] = parentRendered ? "render" : "consumer";
    else if (parentRendered && !(memo && c.memoable)) status[c.id] = "render";
    else status[c.id] = parentRendered ? "skip" : "idle";
  }
  return { status, valueChanged };
}

export default function ContextViz() {
  const [valueMode, setValueMode] = useState<ValueMode>("memoised");
  const [memo, setMemo] = useState(true);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [count, setCount] = useState(0);
  const [last, setLast] = useState<Action | null>(null);
  const [tick, setTick] = useState(0);

  const run = (a: Action) => {
    if (a === "theme") setTheme((t) => (t === "light" ? "dark" : "light"));
    else setCount((c) => c + 1);
    setLast(a);
    setTick((t) => t + 1);
  };

  const sim = last ? simulate(last, valueMode, memo) : null;
  const nodes: TreeNode[] = TREE.map((c) => ({
    id: c.id,
    parent: c.parent,
    x: c.x,
    y: c.y,
    label: memo && c.memoable ? `memo(${c.id})` : c.id,
    sub: !c.parent ? "<Provider>" : c.consumer ? "useContext" : undefined,
    status: sim?.status[c.id] ?? "idle",
  }));

  const code =
    valueMode === "memoised"
      ? `const value = useMemo(() => ({ theme }), [theme]);\nreturn <ThemeCtx value={value}><Layout /></ThemeCtx>;`
      : `// new object on every App render\nreturn <ThemeCtx value={{ theme }}><Layout /></ThemeCtx>;`;

  let note = "App provides { theme } via context. Consumers (ThemeBtn, ThemeLabel) read it with useContext. Trigger an update.";
  if (sim && last) {
    const consumers = TREE.filter((c) => c.consumer).map((c) => c.id).join(" and ");
    if (last === "theme")
      note = memo
        ? `theme changed → the provider value is a new object. React skipped the memoised Layout/Sidebar/Content but still re-rendered ${consumers}: context updates reach consumers directly, bypassing memo.`
        : `theme changed. Without memo, everything under App re-renders anyway because its parent re-rendered — context isn't the bottleneck here.`;
    else if (sim.valueChanged)
      note = `Only count changed, but value={{ theme }} creates a fresh object, so Object.is fails and every consumer re-renders for nothing. Memoise the value.`;
    else
      note = memo
        ? "Only count changed. The memoised value kept the same reference, so no consumer re-rendered and memo stopped the parent re-render at Layout."
        : "Only count changed and the value reference is stable, but without memo the children re-render simply because App did.";
  }

  return (
    <VizFrame
      title="Context propagation"
      description="Change the provider's value, or re-render App for an unrelated reason, and see who re-renders."
      controls={
        <>
          <Segmented
            label="Provider value"
            value={valueMode}
            onChange={setValueMode}
            options={[
              { value: "memoised", label: "useMemo value" },
              { value: "inline", label: "inline {{ theme }}" },
            ]}
          />
          <Toggle checked={memo} onChange={setMemo} label="memo on intermediates" />
        </>
      }
      footer={
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            <VizButton variant="primary" onClick={() => run("theme")}>setTheme → {theme === "light" ? "dark" : "light"}</VizButton>
            <VizButton onClick={() => run("count")}>setCount (unrelated)</VizButton>
            <Pill tone="teal">theme: {theme}</Pill>
            <Pill>count: {count}</Pill>
          </div>
          <Legend items={[{ status: "origin", label: "state owner" }, { status: "render", label: "re-rendered" }, { status: "consumer", label: "re-rendered via context" }, { status: "skip", label: "skipped (memo)" }]} />
        </div>
      }
    >
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,260px)]">
        <TreeDiagram nodes={nodes} width={400} height={250} flashKey={tick} title="Component tree with a context provider" />
        <CodeTrace code={code} className="self-start text-[11.5px]" />
      </div>
      <StepNote>{note}</StepNote>
    </VizFrame>
  );
}
