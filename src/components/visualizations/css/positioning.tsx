"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { CodeTrace, Segmented, StepNote, VizFrame } from "../viz-kit";
import { Panel, Slider } from "./_shared";

type Pos = "static" | "relative" | "absolute" | "fixed" | "sticky";
type CB = "parent" | "viewport" | "scroller";

const NOTES: Record<Pos, string> = {
  static: "static is the default: the element sits in normal flow and top/left are ignored.",
  relative: "relative keeps the element's original space in the flow, then visually nudges it by top/left. It also makes the element a containing block for absolutely positioned descendants.",
  absolute: "absolute removes the element from flow (siblings close the gap) and places it relative to the nearest positioned ancestor's padding box.",
  fixed: "fixed removes the element from flow and pins it to the viewport, so it stays put while the content scrolls.",
  sticky: "sticky behaves like relative until its scroll container scrolls it past the top offset; then it sticks, but never leaves its parent box.",
};

function containingBlock(pos: Pos, parentPositioned: boolean): CB {
  if (pos === "absolute") return parentPositioned ? "parent" : "viewport";
  if (pos === "fixed") return "viewport";
  if (pos === "sticky") return "scroller";
  return "parent";
}

const Filler = ({ n }: { n: number }) => (
  <>
    {Array.from({ length: n }, (_, i) => (
      <div key={i} className="mb-2 h-3 rounded bg-surface-3" style={{ width: `${90 - ((i * 17) % 40)}%` }} />
    ))}
  </>
);

export default function Positioning() {
  const reduce = useReducedMotion();
  const [pos, setPos] = useState<Pos>("relative");
  const [top, setTop] = useState(12);
  const [left, setLeft] = useState(24);
  const [parentRel, setParentRel] = useState(true);

  const cb = containingBlock(pos, parentRel);
  const offsetsApply = pos !== "static";
  const ring = (k: CB) => (cb === k ? "outline-2 outline-dashed -outline-offset-2 outline-accent" : "");

  const css = `.parent {
  position: ${parentRel ? "relative" : "static"};
}
.child {
  position: ${pos};
  top: ${top}px;${pos === "sticky" ? "" : `\n  left: ${left}px;`}
}`;

  const cbLabel =
    cb === "parent" ? (pos === "absolute" ? ".parent (nearest positioned ancestor)" : ".parent's content box") : cb === "viewport" ? "the viewport" : "the scroll container";

  return (
    <VizFrame
      title="CSS positioning"
      description="Scroll the box and change position; the dashed outline marks the containing block."
      controls={
        <Segmented
          label="position"
          value={pos}
          onChange={setPos}
          options={(["static", "relative", "absolute", "fixed", "sticky"] as Pos[]).map((p) => ({ value: p, label: p }))}
        />
      }
      footer={
        <span className="text-xs">
          Containing block: <strong className="text-fg">{cbLabel}</strong>
          {offsetsApply ? "" : " · offsets ignored"}
        </span>
      }
    >
      <div className="grid gap-4 md:grid-cols-[1fr_230px]">
        <div className="flex min-w-0 flex-col gap-3">
          {/* transform makes this box the containing block for fixed descendants, simulating a viewport */}
          <div className={cn("relative h-72 overflow-hidden rounded-lg border border-line-strong bg-bg", ring("viewport"))} style={{ transform: "translateZ(0)" }}>
            <span className="pointer-events-none absolute right-2 bottom-1 z-20 font-mono text-[10px] text-muted">viewport</span>
            <div className={cn("h-full overflow-auto p-3", ring("scroller"))} tabIndex={0} aria-label="Scrollable content">
              <Filler n={4} />
              <div
                className={cn("rounded-md border border-line bg-surface p-3", ring("parent"))}
                style={{ position: parentRel ? "relative" : "static" }}
              >
                <p className="mb-2 font-mono text-[10px] text-muted">.parent{parentRel ? " (position: relative)" : ""}</p>
                <div className="mb-2 rounded border border-line bg-surface-2 px-2 py-1.5 text-[11px] text-fg-2">sibling A</div>
                <motion.div
                  layout={!reduce && pos !== "sticky" && pos !== "fixed"}
                  transition={{ duration: 0.2 }}
                  className="z-10 w-28 rounded-md border border-accent bg-accent-soft px-2 py-1.5 font-mono text-[11px] text-accent"
                  style={{ position: pos, top: offsetsApply ? top : undefined, left: offsetsApply && pos !== "sticky" ? left : undefined }}
                >
                  .child
                </motion.div>
                <div className="mt-2 rounded border border-line bg-surface-2 px-2 py-1.5 text-[11px] text-fg-2">sibling B</div>
                <Filler n={6} />
              </div>
              <Filler n={14} />
            </div>
          </div>
          <CodeTrace code={css} />
        </div>
        <Panel title="Offsets">
          <Slider label="top" value={top} min={0} max={80} onChange={setTop} />
          <Slider label="left" value={left} min={0} max={120} onChange={setLeft} />
          <label className="flex items-center gap-2 text-xs text-fg-2">
            <input type="checkbox" checked={parentRel} onChange={(e) => setParentRel(e.target.checked)} className="accent-accent" />
            parent is position: relative
          </label>
          <p className="text-[11px] leading-relaxed text-muted">
            Tip: scroll the preview. Compare fixed (stays) with sticky (sticks, then leaves with its parent) and absolute (scrolls with its positioned parent, but not when it escapes to the viewport).
          </p>
        </Panel>
      </div>
      <StepNote>
        {NOTES[pos]}
        {pos === "absolute" && !parentRel && " The parent isn't positioned, so the child escapes to the viewport (the initial containing block)."}
      </StepNote>
    </VizFrame>
  );
}
