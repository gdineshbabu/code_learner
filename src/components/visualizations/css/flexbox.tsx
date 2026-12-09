"use client";

import { useState } from "react";
import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { CodeTrace, StepNote, VizButton, VizFrame } from "../viz-kit";
import { DEMO_FILLS, Panel, Select, Slider } from "./_shared";

const DIRECTIONS = ["row", "row-reverse", "column", "column-reverse"] as const;
const JUSTIFY = ["flex-start", "center", "flex-end", "space-between", "space-around", "space-evenly"] as const;
const ALIGN = ["stretch", "flex-start", "center", "flex-end", "baseline"] as const;
const WRAP = ["nowrap", "wrap", "wrap-reverse"] as const;

interface Item {
  id: number;
  grow: number;
  shrink: number;
  basis: number | "auto";
  h: number;
}

const INITIAL: Item[] = [
  { id: 1, grow: 0, shrink: 1, basis: "auto", h: 36 },
  { id: 2, grow: 0, shrink: 1, basis: "auto", h: 56 },
  { id: 3, grow: 0, shrink: 1, basis: "auto", h: 44 },
];

export default function Flexbox() {
  const reduce = useReducedMotion();
  const [dir, setDir] = useState<(typeof DIRECTIONS)[number]>("row");
  const [justify, setJustify] = useState<(typeof JUSTIFY)[number]>("flex-start");
  const [align, setAlign] = useState<(typeof ALIGN)[number]>("stretch");
  const [wrap, setWrap] = useState<(typeof WRAP)[number]>("nowrap");
  const [gap, setGap] = useState(8);
  const [items, setItems] = useState<Item[]>(INITIAL);
  const [sel, setSel] = useState(1);
  const [nextId, setNextId] = useState(4);

  const isRow = dir.startsWith("row");
  const cur = items.find((i) => i.id === sel) ?? items[0];
  const update = (patch: Partial<Item>) => setItems((list) => list.map((i) => (i.id === cur.id ? { ...i, ...patch } : i)));

  const add = () => {
    if (items.length >= 7) return;
    setItems((l) => [...l, { id: nextId, grow: 0, shrink: 1, basis: "auto", h: 30 + ((nextId * 13) % 30) }]);
    setSel(nextId);
    setNextId((n) => n + 1);
  };
  const remove = () => {
    if (items.length <= 1) return;
    const rest = items.filter((i) => i.id !== cur.id);
    setItems(rest);
    setSel(rest[0].id);
  };

  const itemCss = items
    .filter((i) => i.grow !== 0 || i.shrink !== 1 || i.basis !== "auto")
    .map((i) => `.item-${i.id} { flex: ${i.grow} ${i.shrink} ${i.basis === "auto" ? "auto" : `${i.basis}px`}; }`);
  const css = [
    ".container {",
    "  display: flex;",
    `  flex-direction: ${dir};`,
    `  justify-content: ${justify};`,
    `  align-items: ${align};`,
    `  flex-wrap: ${wrap};`,
    `  gap: ${gap}px;`,
    "}",
    ...itemCss,
  ].join("\n");

  const note = (() => {
    const main = isRow ? "horizontal" : "vertical";
    const growers = items.filter((i) => i.grow > 0);
    let s = `The main axis is ${main} (${dir}); justify-content: ${justify} distributes free space along it, align-items: ${align} positions items on the cross axis.`;
    if (growers.length) s += ` Leftover space is shared by ratio of flex-grow (${growers.map((g) => `#${g.id}:${g.grow}`).join(", ")}).`;
    if (wrap !== "nowrap") s += " Items that don't fit move to a new flex line.";
    else s += " With nowrap, items shrink (by flex-shrink × basis) rather than wrap when space runs out.";
    return s;
  })();

  return (
    <VizFrame
      title="Flexbox playground"
      description="Change container and item properties; the preview is real CSS flexbox."
      controls={
        <div className="flex items-center gap-1">
          <VizButton onClick={add} disabled={items.length >= 7} aria-label="Add item">
            <Plus className="size-3.5" /> item
          </VizButton>
          <VizButton onClick={remove} disabled={items.length <= 1} aria-label="Remove selected item">
            <Minus className="size-3.5" />
          </VizButton>
        </div>
      }
    >
      <div className="grid gap-4 lg:grid-cols-[1fr_250px]">
        <div className="flex min-w-0 flex-col gap-3">
          <LayoutGroup>
            <div
              className="relative min-h-48 resize-x overflow-auto rounded-lg border border-dashed border-line-strong bg-bg p-2"
              style={{ display: "flex", flexDirection: dir, justifyContent: justify, alignItems: align, flexWrap: wrap, gap, height: isRow ? undefined : 260 }}
              aria-label="Flex container preview (drag the corner to resize)"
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
                    "flex min-w-10 items-center justify-center rounded-md border px-3 font-mono text-xs",
                    DEMO_FILLS[idx % DEMO_FILLS.length],
                    sel === it.id && "ring-2 ring-accent ring-offset-1 ring-offset-bg",
                  )}
                  style={{
                    flexGrow: it.grow,
                    flexShrink: it.shrink,
                    flexBasis: it.basis === "auto" ? "auto" : it.basis,
                    minHeight: align === "stretch" && isRow ? undefined : it.h,
                    height: align === "stretch" && isRow ? undefined : it.h,
                    paddingTop: idx === 1 && align === "baseline" ? 14 : undefined,
                  }}
                >
                  {it.id}
                </motion.button>
              ))}
            </div>
          </LayoutGroup>
          <CodeTrace code={css} />
        </div>
        <div className="flex flex-col gap-3">
          <Panel title="Container">
            <Select label="flex-direction" value={dir} options={DIRECTIONS} onChange={setDir} />
            <Select label="justify-content" value={justify} options={JUSTIFY} onChange={setJustify} />
            <Select label="align-items" value={align} options={ALIGN} onChange={setAlign} />
            <Select label="flex-wrap" value={wrap} options={WRAP} onChange={setWrap} />
            <Slider label="gap" value={gap} min={0} max={32} onChange={setGap} />
          </Panel>
          <Panel title={`Item ${cur.id} (click an item)`}>
            <Slider label="flex-grow" value={cur.grow} min={0} max={4} unit="" onChange={(v) => update({ grow: v })} />
            <Slider label="flex-shrink" value={cur.shrink} min={0} max={4} unit="" onChange={(v) => update({ shrink: v })} />
            <Slider
              label="flex-basis (0 = auto)"
              value={cur.basis === "auto" ? 0 : cur.basis}
              min={0}
              max={300}
              step={10}
              onChange={(v) => update({ basis: v === 0 ? "auto" : v })}
            />
          </Panel>
        </div>
      </div>
      <StepNote>{note}</StepNote>
    </VizFrame>
  );
}
