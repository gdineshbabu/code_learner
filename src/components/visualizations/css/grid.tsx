"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { CodeTrace, StepNote, VizFrame } from "../viz-kit";
import { DEMO_FILLS, Panel, Select, Slider } from "./_shared";

const COLS = ["1fr 1fr 1fr", "repeat(4, 1fr)", "100px 1fr 2fr", "repeat(auto-fill, minmax(80px, 1fr))", "200px 1fr"] as const;
const ROWS = ["auto", "60px 60px", "repeat(3, 50px)", "40px 1fr 40px"] as const;
const FLOW = ["row", "column", "row dense", "column dense"] as const;

const COL_NOTE: Record<(typeof COLS)[number], string> = {
  "1fr 1fr 1fr": "Three equal fractional tracks share the free space.",
  "repeat(4, 1fr)": "repeat() is shorthand for four 1fr tracks.",
  "100px 1fr 2fr": "A fixed 100px track first; the remaining space is split 1:2.",
  "repeat(auto-fill, minmax(80px, 1fr))": "auto-fill creates as many ≥80px columns as fit — resize the container to see the count change.",
  "200px 1fr": "A sidebar-style layout: a fixed track and a flexible one.",
};

interface Item {
  id: number;
  colSpan: number;
  rowSpan: number;
  colStart: number; // 0 = auto
  rowStart: number;
}

const INITIAL: Item[] = Array.from({ length: 7 }, (_, i) => ({ id: i + 1, colSpan: 1, rowSpan: 1, colStart: 0, rowStart: 0 }));

function placement(start: number, span: number) {
  if (start === 0) return span > 1 ? `span ${span}` : "auto";
  return span > 1 ? `${start} / span ${span}` : `${start}`;
}

export default function Grid() {
  const reduce = useReducedMotion();
  const [cols, setCols] = useState<(typeof COLS)[number]>("1fr 1fr 1fr");
  const [rows, setRows] = useState<(typeof ROWS)[number]>("auto");
  const [flow, setFlow] = useState<(typeof FLOW)[number]>("row");
  const [gap, setGap] = useState(8);
  const [items, setItems] = useState<Item[]>(INITIAL);
  const [sel, setSel] = useState(2);

  const cur = items.find((i) => i.id === sel) ?? items[0];
  const update = (patch: Partial<Item>) => setItems((l) => l.map((i) => (i.id === cur.id ? { ...i, ...patch } : i)));

  const custom = items.filter((i) => i.colSpan > 1 || i.rowSpan > 1 || i.colStart || i.rowStart);
  const css = [
    ".grid {",
    "  display: grid;",
    `  grid-template-columns: ${cols};`,
    `  grid-template-rows: ${rows};`,
    `  grid-auto-flow: ${flow};`,
    `  grid-auto-rows: minmax(44px, auto);`,
    `  gap: ${gap}px;`,
    "}",
    ...custom.flatMap((i) => [
      `.item-${i.id} {`,
      `  grid-column: ${placement(i.colStart, i.colSpan)};`,
      `  grid-row: ${placement(i.rowStart, i.rowSpan)};`,
      "}",
    ]),
  ].join("\n");

  const note = [
    COL_NOTE[cols],
    rows === "auto" ? "Rows are implicit: grid-auto-rows sizes any row the items create." : `Explicit rows: ${rows}; extra items spill into implicit rows.`,
    flow.includes("dense")
      ? "dense packing lets later small items back-fill holes left by spanning items, so visual order may differ from source order."
      : `Auto-placement fills ${flow.startsWith("row") ? "row by row" : "column by column"}, leaving holes when a spanning item doesn't fit.`,
  ].join(" ");

  return (
    <VizFrame title="CSS Grid playground" description="Pick track templates, then click an item to span or place it.">
      <div className="grid gap-4 lg:grid-cols-[1fr_250px]">
        <div className="flex min-w-0 flex-col gap-3">
          <div
            className="min-h-48 resize-x overflow-auto rounded-lg border border-dashed border-line-strong bg-bg p-2"
            style={{
              display: "grid",
              gridTemplateColumns: cols,
              gridTemplateRows: rows,
              gridAutoFlow: flow,
              gridAutoRows: "minmax(44px, auto)",
              gridAutoColumns: "minmax(60px, 1fr)",
              gap,
            }}
            aria-label="Grid container preview (drag the corner to resize)"
          >
            {items.map((it, idx) => (
              <motion.button
                key={it.id}
                layout={!reduce}
                transition={{ duration: 0.25 }}
                type="button"
                onClick={() => setSel(it.id)}
                aria-pressed={sel === it.id}
                aria-label={`Item ${it.id}`}
                className={cn(
                  "flex min-h-10 items-center justify-center rounded-md border font-mono text-xs",
                  DEMO_FILLS[idx % DEMO_FILLS.length],
                  sel === it.id && "ring-2 ring-accent ring-offset-1 ring-offset-bg",
                )}
                style={{ gridColumn: placement(it.colStart, it.colSpan), gridRow: placement(it.rowStart, it.rowSpan) }}
              >
                {it.id}
              </motion.button>
            ))}
          </div>
          <CodeTrace code={css} />
        </div>
        <div className="flex flex-col gap-3">
          <Panel title="Container">
            <Select label="grid-template-columns" value={cols} options={COLS} onChange={setCols} />
            <Select label="grid-template-rows" value={rows} options={ROWS} onChange={setRows} />
            <Select label="grid-auto-flow" value={flow} options={FLOW} onChange={setFlow} />
            <Slider label="gap" value={gap} min={0} max={24} onChange={setGap} />
          </Panel>
          <Panel title={`Item ${cur.id}`}>
            <Slider label="column span" value={cur.colSpan} min={1} max={3} unit="" onChange={(v) => update({ colSpan: v })} />
            <Slider label="row span" value={cur.rowSpan} min={1} max={3} unit="" onChange={(v) => update({ rowSpan: v })} />
            <Slider label="column start (0 = auto)" value={cur.colStart} min={0} max={4} unit="" onChange={(v) => update({ colStart: v })} />
            <Slider label="row start (0 = auto)" value={cur.rowStart} min={0} max={4} unit="" onChange={(v) => update({ rowStart: v })} />
            <button type="button" onClick={() => setItems(INITIAL)} className="self-start text-xs text-accent hover:underline">
              Reset all items
            </button>
          </Panel>
        </div>
      </div>
      <StepNote>{note}</StepNote>
    </VizFrame>
  );
}
