"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { CodeTrace, Segmented, StepNote, VizButton, VizFrame } from "../viz-kit";
import { Panel, Slider } from "./_shared";

type Sizing = "content-box" | "border-box";
type Layer = "margin" | "border" | "padding" | "content";

const LAYER_INFO: Record<Layer, string> = {
  margin: "Margin is transparent space outside the border. It separates the box from its neighbours and never counts toward width.",
  border: "The border sits between padding and margin. Its width adds to the rendered size unless box-sizing is border-box.",
  padding: "Padding is space inside the border, around the content. It takes the element's background colour.",
  content: "The content box holds text and children. With content-box sizing, `width` sets exactly this area.",
};

export default function BoxModel() {
  const reduce = useReducedMotion();
  const [width, setWidth] = useState(160);
  const [padding, setPadding] = useState(16);
  const [border, setBorder] = useState(4);
  const [margin, setMargin] = useState(16);
  const [sizing, setSizing] = useState<Sizing>("content-box");
  const [focus, setFocus] = useState<Layer | null>(null);

  const contentW = sizing === "content-box" ? width : Math.max(0, width - 2 * padding - 2 * border);
  const borderBoxW = contentW + 2 * padding + 2 * border;
  const outerW = borderBoxW + 2 * margin;
  const collapsed = sizing === "border-box" && width < 2 * padding + 2 * border;

  const css = `.box {
  box-sizing: ${sizing};
  width: ${width}px;
  padding: ${padding}px;
  border: ${border}px solid;
  margin: ${margin}px;
}`;

  const dim = (l: Layer) => (focus && focus !== l ? "opacity-40" : "opacity-100");
  const t = reduce ? { duration: 0 } : { duration: 0.2 };

  return (
    <VizFrame
      title="Box model"
      description="Every element is a stack of content, padding, border and margin boxes."
      controls={
        <Segmented
          label="box-sizing"
          value={sizing}
          onChange={setSizing}
          options={[
            { value: "content-box", label: "content-box" },
            { value: "border-box", label: "border-box" },
          ]}
        />
      }
      footer={
        <span className="font-mono text-xs">
          rendered width = {sizing === "content-box" ? `${width} + 2×${padding} + 2×${border}` : `${width} (width includes padding + border)`} ={" "}
          <strong className="text-fg">{borderBoxW}px</strong> · space taken incl. margin = <strong className="text-fg">{outerW}px</strong>
        </span>
      }
    >
      <div className="grid gap-4 md:grid-cols-[1fr_240px]">
        <div className="flex flex-col gap-3">
          <div className="overflow-x-auto rounded-lg border border-dashed border-line-strong bg-bg p-2">
            <motion.div
              layout={!reduce}
              transition={t}
              className={`w-fit bg-warning-soft transition-opacity ${dim("margin")}`}
              style={{ padding: margin }}
              onMouseEnter={() => setFocus("margin")}
              onMouseLeave={() => setFocus(null)}
            >
              <motion.div
                layout={!reduce}
                transition={t}
                className={`border-teal bg-accent-soft transition-opacity ${dim("border")}`}
                style={{ borderWidth: border, borderStyle: "solid", padding }}
              >
                <motion.div
                  layout={!reduce}
                  transition={t}
                  className={`flex h-16 items-center justify-center overflow-hidden bg-surface text-center font-mono text-[11px] text-fg-2 transition-opacity ${dim("content")}`}
                  style={{ width: contentW }}
                >
                  {contentW}px
                </motion.div>
              </motion.div>
            </motion.div>
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Highlight a layer">
            {(["margin", "border", "padding", "content"] as Layer[]).map((l) => (
              <VizButton key={l} active={focus === l} onClick={() => setFocus(focus === l ? null : l)}>
                <span
                  className={`size-2.5 rounded-sm ${
                    l === "margin" ? "bg-warning-soft border border-warning" : l === "border" ? "bg-teal" : l === "padding" ? "bg-accent-soft border border-accent" : "bg-surface border border-line-strong"
                  }`}
                />
                {l}
              </VizButton>
            ))}
          </div>
          <CodeTrace code={css} />
        </div>
        <Panel title="Properties">
          <Slider label="width" value={width} min={40} max={260} onChange={setWidth} />
          <Slider label="padding" value={padding} min={0} max={40} onChange={setPadding} />
          <Slider label="border-width" value={border} min={0} max={20} onChange={setBorder} />
          <Slider label="margin" value={margin} min={0} max={40} onChange={setMargin} />
          <dl className="grid grid-cols-2 gap-x-2 gap-y-1 border-t border-line pt-2 font-mono text-[11px]">
            <dt className="text-muted">content</dt>
            <dd className="text-right text-fg">{contentW}px</dd>
            <dt className="text-muted">border box</dt>
            <dd className="text-right text-fg">{borderBoxW}px</dd>
            <dt className="text-muted">margin box</dt>
            <dd className="text-right text-fg">{outerW}px</dd>
          </dl>
        </Panel>
      </div>
      <StepNote>
        {collapsed
          ? "With border-box, padding + border already exceed the declared width, so the content box shrinks to 0 and the box overflows its width."
          : focus
            ? LAYER_INFO[focus]
            : sizing === "content-box"
              ? `content-box: width (${width}px) sizes only the content; padding and border are added on top, so the box renders ${borderBoxW}px wide.`
              : `border-box: width (${width}px) includes padding and border, so the content shrinks to ${contentW}px and the box stays exactly ${width}px.`}
      </StepNote>
    </VizFrame>
  );
}
