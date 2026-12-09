"use client";

import { useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { VizFrame, useStepper, StepControls, Segmented, StepNote, Lane } from "../viz-kit";
import { cn } from "@/lib/utils";

const NODES = ["document", "ul#menu", "li.item", "button"] as const;
type NodeName = (typeof NODES)[number];
type Phase = "capture" | "target" | "bubble";
type Stop = "none" | "ul#menu:capture" | "li.item:bubble";
type Mode = "each" | "delegated";

interface Step {
  node: NodeName | null;
  phase: Phase | null;
  logs: string[];
  note: string;
}

function buildSteps(target: NodeName, stop: Stop, mode: Mode): Step[] {
  const depth = NODES.indexOf(target);
  const ancestors = NODES.slice(0, depth);
  const path: { node: NodeName; phase: Phase }[] = [
    ...ancestors.map((node) => ({ node, phase: "capture" as Phase })),
    { node: target, phase: "target" },
    ...[...ancestors].reverse().map((node) => ({ node, phase: "bubble" as Phase })),
  ];
  const steps: Step[] = [
    {
      node: null,
      phase: null,
      logs: [],
      note: `You click the ${target}. The browser computes the propagation path from document down to the target, then dispatches the event along it.`,
    },
  ];
  const logs: string[] = [];
  for (const { node, phase } of path) {
    const fired: string[] = [];
    if (mode === "each") {
      if (phase === "capture" || phase === "target") fired.push(`${node} capture listener`);
      if (phase === "bubble" || phase === "target") fired.push(`${node} bubble listener`);
    } else if (node === "ul#menu" && phase !== "capture") {
      fired.push(`ul#menu delegated handler: e.target = ${target}, e.currentTarget = ul#menu`);
    }
    logs.push(...fired);
    const [sNode, sPhase] = stop.split(":");
    const stopsHere = mode === "each" && stop !== "none" && node === sNode && (phase === sPhase || phase === "target");
    const where =
      phase === "capture"
        ? "Capture phase (eventPhase 1): travelling down from the root, capture listeners run."
        : phase === "target"
          ? "At target (eventPhase 2): listeners on the clicked element run in registration order, capture and bubble alike."
          : "Bubble phase (eventPhase 3): travelling back up, non-capture listeners run.";
    const what =
      mode === "delegated"
        ? node === "ul#menu" && phase !== "capture"
          ? ` The single delegated listener on ul#menu fires; it uses e.target.closest("li") to work out which item was clicked${target === "ul#menu" ? " (none here, so it ignores the click)" : ""}.`
          : " No listener on this node in delegated mode."
        : "";
    steps.push({
      node,
      phase,
      logs: [...logs],
      note: `${node}: ${where}${what}${stopsHere ? " A listener here calls e.stopPropagation(): no further nodes receive the event." : ""}`,
    });
    if (stopsHere) return steps;
  }
  steps.push({
    node: null,
    phase: null,
    logs: [...logs],
    note: `Dispatch complete: ${logs.length} listener call${logs.length === 1 ? "" : "s"}. ${mode === "delegated" ? "One listener on the parent handled every child, including ones added later." : "Every node on the path was visited twice (down and up), except the target."}`,
  });
  return steps;
}

function Box({ name, children, s, target, setTarget, reduce }: { name: NodeName; children?: ReactNode; s: Step; target: NodeName; setTarget: (t: NodeName) => void; reduce: boolean | null }) {
  const active = s.node === name;
  const onPath = NODES.indexOf(name) <= NODES.indexOf(target);
  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        setTarget(name);
      }}
      className={cn(
        "cursor-pointer rounded-lg border p-2 transition-colors",
        active ? "border-accent bg-accent-soft" : name === target ? "border-line-strong bg-surface-3" : "border-line bg-surface-2/60",
        !onPath && "opacity-60",
      )}
    >
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] font-semibold text-fg">{name}</span>
        <AnimatePresence>
          {active && s.phase && (
            <motion.span
              initial={reduce ? false : { opacity: 0, y: s.phase === "bubble" ? 6 : -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className={cn(
                "rounded px-1.5 text-[10px] font-medium",
                s.phase === "capture" ? "bg-teal-soft text-teal" : s.phase === "target" ? "bg-warning-soft text-warning" : "bg-success-soft text-success",
              )}
            >
              {s.phase === "capture" ? "↓ capture" : s.phase === "target" ? "● target" : "↑ bubble"}
            </motion.span>
          )}
        </AnimatePresence>
      </div>
      {children}
    </div>
  );
}

export default function EventPropagationViz() {
  const [target, setTarget] = useState<NodeName>("button");
  const [stop, setStop] = useState<Stop>("none");
  const [mode, setMode] = useState<Mode>("each");
  return (
    <Inner
      key={`${target}|${stop}|${mode}`}
      {...{ target, stop, mode, setTarget, setStop, setMode }}
    />
  );
}

function Inner(props: {
  target: NodeName;
  stop: Stop;
  mode: Mode;
  setTarget: (t: NodeName) => void;
  setStop: (s: Stop) => void;
  setMode: (m: Mode) => void;
}) {
  const { target, stop, mode, setTarget, setStop, setMode } = props;
  const reduce = useReducedMotion();
  const steps = buildSteps(target, stop, mode);
  const stepper = useStepper(steps.length, 1100);
  const s = steps[stepper.step];
  const bp = { s, target, setTarget, reduce };

  return (
    <VizFrame
      title="Event propagation"
      description="Capture goes down, bubble comes back up. Pick a target (or click a box), then step."
      controls={<StepControls stepper={stepper} />}
      footer={<span>addEventListener(type, fn, true) or {"{ capture: true }"} registers for the capture phase; the default is bubble.</span>}
    >
      <div className="mb-3 flex flex-wrap gap-2">
        <Segmented
          label="Clicked element"
          value={target}
          onChange={setTarget}
          options={NODES.slice(1).map((n) => ({ value: n, label: n }))}
        />
        <Segmented
          label="Listener setup"
          value={mode}
          onChange={setMode}
          options={[
            { value: "each", label: "Listeners on every node" },
            { value: "delegated", label: "Delegated on ul" },
          ]}
        />
        {mode === "each" && (
          <Segmented
            label="stopPropagation"
            value={stop}
            onChange={setStop}
            options={[
              { value: "none", label: "No stop" },
              { value: "ul#menu:capture", label: "Stop at ul (capture)" },
              { value: "li.item:bubble", label: "Stop at li (bubble)" },
            ]}
          />
        )}
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <Box name="document" {...bp}>
          <Box name="ul#menu" {...bp}>
            <Box name="li.item" {...bp}>
              <Box name="button" {...bp} />
            </Box>
          </Box>
        </Box>
        <Lane title="Listener log" hint={`${s.logs.length} call${s.logs.length === 1 ? "" : "s"}`}>
          {s.logs.length === 0 && <span className="text-xs text-muted">No listeners have run yet.</span>}
          <ol className="flex flex-col gap-1">
            {s.logs.map((l, i) => (
              <motion.li
                key={i}
                initial={reduce ? false : { opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.2 }}
                className="rounded border border-line bg-surface px-2 py-0.5 font-mono text-[11px] text-fg-2"
              >
                {i + 1}. {l}
              </motion.li>
            ))}
          </ol>
        </Lane>
      </div>
      <StepNote>{s.note}</StepNote>
    </VizFrame>
  );
}
