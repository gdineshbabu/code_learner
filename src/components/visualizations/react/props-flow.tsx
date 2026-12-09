"use client";

import { useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { StepNote, VizButton, VizFrame } from "../viz-kit";
import { Pill } from "./_shared";
import { cn } from "@/lib/utils";

type Flow = { kind: "init" } | { kind: "down"; seq: number } | { kind: "up"; seq: number };

/** A component box that flashes when it (re-)renders; `order` staggers the flash to show direction. */
function Box({
  name,
  props,
  flash,
  order,
  children,
  className,
}: {
  name: string;
  props: ReactNode;
  flash: number;
  order: number;
  children?: ReactNode;
  className?: string;
}) {
  const reduce = useReducedMotion();
  return (
    <div className={cn("relative overflow-hidden rounded-lg border border-line bg-surface p-3", className)}>
      {flash > 0 && !reduce && (
        <motion.span
          key={flash}
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-accent/25"
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 1, 0] }}
          transition={{ duration: 0.3, delay: order * 0.12 }}
        />
      )}
      <div className="relative flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-xs font-semibold text-fg">{`<${name}>`}</span>
        <span className="flex flex-wrap gap-1">{props}</span>
      </div>
      {children && <div className="relative mt-3">{children}</div>}
    </div>
  );
}

function Arrow({ dir, label }: { dir: "down" | "up"; label: string }) {
  const Icon = dir === "down" ? ArrowDown : ArrowUp;
  return (
    <div className={cn("flex items-center gap-1 py-1 text-[11px]", dir === "down" ? "text-accent" : "text-teal")}>
      <Icon className="size-3" aria-hidden />
      <span className="font-mono">{label}</span>
    </div>
  );
}

export default function PropsFlowViz() {
  const [name, setName] = useState("Ada");
  const [count, setCount] = useState(0);
  const [flow, setFlow] = useState<Flow>({ kind: "init" });
  const [seq, setSeq] = useState(0);

  const bump = (kind: "down" | "up") => {
    const s = seq + 1;
    setSeq(s);
    setFlow({ kind, seq: s });
  };

  const onIncrement = () => {
    setCount((c) => c + 1);
    bump("up");
  };

  const f = flow.kind === "init" ? 0 : flow.seq;
  const up = flow.kind === "up";

  return (
    <VizFrame
      title="Props flow down, callbacks flow up"
      description="Edit App's state to watch the new prop reach children; click the child's button to send an event up."
      footer={
        <span className="flex flex-wrap gap-2">
          <Pill tone="accent">↓ data: props</Pill>
          <Pill tone="teal">↑ events: callback props</Pill>
          <Pill>children never write to props</Pill>
        </span>
      }
    >
      <Box
        name="App"
        flash={f}
        order={up ? 2 : 0}
        props={
          <>
            <Pill tone="accent">state name=&quot;{name}&quot;</Pill>
            <Pill tone="accent">state count={count}</Pill>
          </>
        }
      >
        <label className="flex flex-wrap items-center gap-2 text-xs text-fg-2">
          <span>setName:</span>
          <input
            value={name}
            maxLength={16}
            onChange={(e) => {
              setName(e.target.value);
              bump("down");
            }}
            className="h-7 w-36 rounded-md border border-line bg-surface-2 px-2 font-mono text-xs text-fg outline-none focus-visible:border-accent"
            aria-label="Name state in App"
          />
        </label>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          <div>
            <Arrow dir="down" label={`name="${name}"`} />
            <Box name="Greeting" flash={f} order={1} props={<Pill tone="accent">props.name=&quot;{name}&quot;</Pill>}>
              <p className="text-sm text-fg">
                Hello, <strong>{name || "…"}</strong>!
              </p>
            </Box>
          </div>
          <div>
            <Arrow dir="down" label={`count={${count}} onIncrement`} />
            <Box
              name="Counter"
              flash={f}
              order={1}
              props={
                <>
                  <Pill tone="accent">count={count}</Pill>
                  <Pill tone="teal">onIncrement</Pill>
                </>
              }
            >
              <Arrow dir="down" label="onClick={onIncrement}" />
              <Box name="Button" flash={up ? f : 0} order={0} props={<Pill tone="teal">onClick</Pill>}>
                <VizButton variant="primary" onClick={onIncrement} aria-label={`Increment, current count ${count}`}>
                  Clicked {count}×
                </VizButton>
              </Box>
              {up && <Arrow dir="up" label="onIncrement() → App.setCount" />}
            </Box>
          </div>
        </div>
      </Box>
      <StepNote>
        {flow.kind === "init"
          ? "App owns the state. It passes name to Greeting and count plus an onIncrement callback to Counter, which forwards it to Button."
          : flow.kind === "down"
            ? `App's state changed, so App re-rendered and passed name="${name}" down. Greeting (and Counter, as a child of App) re-rendered with fresh props — the child never edited the value itself.`
            : `Button can't change count — it's a prop. It called onClick, which is App's onIncrement. App ran setCount, re-rendered, and the new count=${count} flowed back down through Counter.`}
      </StepNote>
    </VizFrame>
  );
}
