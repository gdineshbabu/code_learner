"use client";

import { useState, type CSSProperties } from "react";
import { useReducedMotion } from "motion/react";
import { Play } from "lucide-react";
import { CodeTrace, Segmented, StepNote, VizButton, VizFrame } from "../viz-kit";
import { Panel, Select, Slider } from "./_shared";

type Mode = "keyframes" | "transition";
type Preset = "slide" | "fade" | "grow";

const TIMING = {
  linear: { css: "linear", pts: [0, 0, 1, 1] },
  ease: { css: "ease", pts: [0.25, 0.1, 0.25, 1] },
  "ease-in": { css: "ease-in", pts: [0.42, 0, 1, 1] },
  "ease-out": { css: "ease-out", pts: [0, 0, 0.58, 1] },
  "ease-in-out": { css: "ease-in-out", pts: [0.42, 0, 0.58, 1] },
  "back-out": { css: "cubic-bezier(0.34, 1.56, 0.64, 1)", pts: [0.34, 1.56, 0.64, 1] },
  "expo-in-out": { css: "cubic-bezier(0.87, 0, 0.13, 1)", pts: [0.87, 0, 0.13, 1] },
  "steps(4)": { css: "steps(4, end)", pts: null },
} as const;
type TimingKey = keyof typeof TIMING;

/** Evaluate a CSS timing function at time fraction x ∈ [0,1]. */
function ease(key: TimingKey, x: number): number {
  const pts = TIMING[key].pts;
  if (!pts) return Math.min(1, Math.floor(x * 4) / 4);
  const [x1, y1, x2, y2] = pts;
  const bx = (t: number) => 3 * (1 - t) ** 2 * t * x1 + 3 * (1 - t) * t * t * x2 + t ** 3;
  const by = (t: number) => 3 * (1 - t) ** 2 * t * y1 + 3 * (1 - t) * t * t * y2 + t ** 3;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (bx(mid) < x) lo = mid;
    else hi = mid;
  }
  return by((lo + hi) / 2);
}

const KEYFRAMES: Record<Preset, string> = {
  slide: "from { transform: translateX(0); }\n  to { transform: translateX(180px); }",
  fade: "from { opacity: 0.1; }\n  to { opacity: 1; }",
  grow: "from { transform: scale(0.4) rotate(0deg); }\n  to { transform: scale(1) rotate(90deg); }",
};

function frameStyle(preset: Preset, p: number): CSSProperties {
  if (preset === "slide") return { transform: `translateX(${p * 180}px)` };
  if (preset === "fade") return { opacity: 0.1 + 0.9 * p };
  return { transform: `scale(${0.4 + 0.6 * p}) rotate(${90 * p}deg)` };
}

export default function CssAnimation() {
  const reduce = useReducedMotion();
  const [mode, setMode] = useState<Mode>("keyframes");
  const [preset, setPreset] = useState<Preset>("slide");
  const [duration, setDuration] = useState(1000);
  const [timing, setTiming] = useState<TimingKey>("ease");
  const [delay, setDelay] = useState(0);
  const [iterations, setIterations] = useState<"1" | "2" | "3" | "infinite">("1");
  const [direction, setDirection] = useState<"normal" | "reverse" | "alternate" | "alternate-reverse">("normal");
  const [run, setRun] = useState(0);
  const [toggled, setToggled] = useState(false);

  const tf = TIMING[timing].css;
  const css =
    mode === "keyframes"
      ? `@keyframes ${preset} {\n  ${KEYFRAMES[preset]}\n}\n.box {\n  animation: ${preset} ${duration}ms ${tf} ${delay}ms\n    ${iterations} ${direction} both;\n}`
      : `.box {\n  transition: transform ${duration}ms ${tf} ${delay}ms;\n}\n.box.moved {\n  transform: translateX(180px);\n}`;

  const animStyle: CSSProperties =
    mode === "keyframes"
      ? run > 0
        ? { animation: `cl-viz-${preset} ${duration}ms ${tf} ${delay}ms ${iterations} ${direction} both` }
        : frameStyle(preset, 0)
      : { transform: `translateX(${toggled ? 180 : 0}px)`, transition: `transform ${duration}ms ${tf} ${delay}ms` };

  const reversed = mode === "keyframes" && (direction === "reverse" || direction === "alternate-reverse");
  const frames = [0, 0.25, 0.5, 0.75, 1].map((t) => {
    const p = ease(timing, t);
    return { t, p: reversed ? 1 - p : p };
  });
  const fp = mode === "keyframes" ? preset : "slide";

  // Easing curve path (y range allows overshoot)
  const curve = Array.from({ length: 41 }, (_, i) => {
    const x = i / 40;
    return `${i ? "L" : "M"}${(x * 100).toFixed(1)},${(90 - ease(timing, x) * 70).toFixed(1)}`;
  }).join(" ");

  const play = () => (mode === "keyframes" ? setRun((r) => r + 1) : setToggled((v) => !v));

  return (
    <VizFrame
      title="CSS animations & transitions"
      description="Tune timing, then play. Frames below show the box at equal time slices."
      controls={
        <>
          <Segmented
            label="Mode"
            value={mode}
            onChange={setMode}
            options={[
              { value: "keyframes", label: "@keyframes" },
              { value: "transition", label: "transition" },
            ]}
          />
          <VizButton variant="primary" onClick={play} disabled={!!reduce} aria-label={mode === "keyframes" ? "Play animation" : "Toggle transition"}>
            <Play className="size-3.5" /> {mode === "keyframes" ? "Play" : "Toggle"}
          </VizButton>
        </>
      }
    >
      <style>{(Object.keys(KEYFRAMES) as Preset[]).map((k) => `@keyframes cl-viz-${k} { ${KEYFRAMES[k].replace(/\n\s*/g, " ")} }`).join("\n")}</style>
      <div className="grid gap-4 lg:grid-cols-[1fr_240px]">
        <div className="flex min-w-0 flex-col gap-3">
          {!reduce && (
            <div className="overflow-hidden rounded-lg border border-dashed border-line-strong bg-bg p-4">
              <div key={`${run}-${preset}`} className="flex size-10 items-center justify-center rounded-md border border-accent bg-accent-soft font-mono text-[10px] text-accent" style={animStyle}>
                .box
              </div>
            </div>
          )}
          <div className="overflow-x-auto rounded-lg border border-line bg-surface-2/50 p-2" aria-label="Animation frames at 0, 25, 50, 75 and 100 percent of the duration">
            <div className="flex min-w-[300px] flex-col gap-1">
              {frames.map((f) => (
                <div key={f.t} className="flex items-center gap-2">
                  <span className="w-20 shrink-0 font-mono text-[10px] text-muted">
                    t={Math.round(f.t * duration)}ms
                  </span>
                  <div className="relative h-7 flex-1">
                    <div className="size-6 rounded border border-teal bg-teal-soft" style={frameStyle(fp, f.p)} />
                  </div>
                  <span className="w-10 shrink-0 text-right font-mono text-[10px] text-fg-2">{Math.round(f.p * 100)}%</span>
                </div>
              ))}
            </div>
          </div>
          <CodeTrace code={css} />
        </div>
        <div className="flex flex-col gap-3">
          <Panel title="Timing">
            {mode === "keyframes" && <Select label="keyframes" value={preset} options={["slide", "fade", "grow"] as const} onChange={setPreset} />}
            <Slider label="duration" value={duration} min={200} max={3000} step={100} unit="ms" onChange={setDuration} />
            <Select label="timing-function" value={timing} options={Object.keys(TIMING) as TimingKey[]} onChange={setTiming} />
            <svg viewBox="0 0 100 100" className="h-24 w-full rounded border border-line bg-bg" role="img" aria-label={`Easing curve for ${tf}`}>
              <line x1="0" y1="90" x2="100" y2="20" className="stroke-line-strong" strokeDasharray="2 2" strokeWidth="0.6" />
              <path d={curve} fill="none" className="stroke-accent" strokeWidth="1.5" />
            </svg>
            <Slider label="delay" value={delay} min={0} max={1500} step={100} unit="ms" onChange={setDelay} />
            {mode === "keyframes" && (
              <>
                <Select label="iteration-count" value={iterations} options={["1", "2", "3", "infinite"] as const} onChange={setIterations} />
                <Select label="direction" value={direction} options={["normal", "reverse", "alternate", "alternate-reverse"] as const} onChange={setDirection} />
              </>
            )}
          </Panel>
        </div>
      </div>
      <StepNote>
        {reduce
          ? "Reduced motion is on, so playback is disabled; the frames show where the box would be at each time slice."
          : `${tf} maps elapsed time to progress: at 50% of the time the box is ${Math.round(ease(timing, 0.5) * 100)}% of the way.${
              timing === "back-out" ? " Progress above 100% means the curve overshoots, then settles." : ""
            }${timing === "steps(4)" ? " steps() jumps between discrete positions instead of interpolating." : ""}${
              mode === "transition" ? " A transition only runs when a property changes — click Toggle to flip the value." : delay ? ` It waits ${delay}ms before starting.` : ""
            }`}
      </StepNote>
    </VizFrame>
  );
}
