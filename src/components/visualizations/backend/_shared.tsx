"use client";

import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

export type StageStatus = "idle" | "active" | "done" | "skipped" | "error" | "responded";

export interface StageDef {
  id: string;
  title: string;
  detail?: string;
}

const STATUS_STYLE: Record<StageStatus, string> = {
  idle: "border-line bg-surface text-fg-2",
  active: "border-accent bg-accent-soft text-fg",
  done: "border-success/40 bg-success-soft/60 text-fg-2",
  skipped: "border-dashed border-line bg-surface-2/40 text-muted",
  error: "border-danger bg-danger-soft text-fg",
  responded: "border-teal bg-teal-soft text-fg",
};

const STATUS_LABEL: Record<StageStatus, string> = {
  idle: "waiting",
  active: "running",
  done: "passed",
  skipped: "skipped",
  error: "threw",
  responded: "responded",
};

const BADGE_STYLE: Record<StageStatus, string> = {
  idle: "text-muted",
  active: "text-accent",
  done: "text-success",
  skipped: "text-muted",
  error: "text-danger",
  responded: "text-teal",
};

/** Vertical list of pipeline stages with a per-stage status. */
export function StageList({ stages, status, label }: { stages: StageDef[]; status: Partial<Record<string, StageStatus>>; label: string }) {
  const reduce = useReducedMotion();
  return (
    <ol className="flex flex-col gap-1.5" aria-label={label}>
      {stages.map((s, i) => {
        const st = status[s.id] ?? "idle";
        return (
          <li key={s.id}>
            <motion.div
              animate={st === "active" && !reduce ? { x: [0, 4, 0] } : { x: 0 }}
              transition={{ duration: 0.25 }}
              className={cn("flex items-center gap-3 rounded-md border px-3 py-1.5 text-xs transition-colors", STATUS_STYLE[st])}
            >
              <span className="w-4 shrink-0 font-mono text-[10px] text-muted">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <p className={cn("font-medium", st === "skipped" && "line-through decoration-muted/60")}>{s.title}</p>
                {s.detail && <p className="truncate font-mono text-[11px] text-muted">{s.detail}</p>}
              </div>
              <span className={cn("shrink-0 text-[10px] font-semibold uppercase tracking-wide", BADGE_STYLE[st])}>{STATUS_LABEL[st]}</span>
            </motion.div>
          </li>
        );
      })}
    </ol>
  );
}

/** Labelled checkbox styled as a small toggle chip. */
export function Toggle({
  checked,
  onChange,
  label,
  tone = "danger",
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  /** "danger" for failure-injection toggles, "accent" for neutral options. */
  tone?: "danger" | "accent";
}) {
  return (
    <label
      className={cn(
        "inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border px-2 text-xs font-medium transition-colors focus-within:ring-2 focus-within:ring-accent/40",
        checked
          ? tone === "danger"
            ? "border-danger/50 bg-danger-soft text-fg"
            : "border-accent/50 bg-accent-soft text-fg"
          : "border-line bg-surface text-fg-2 hover:border-line-strong",
      )}
    >
      <input type="checkbox" className="size-3.5 accent-[var(--accent)]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

/** Labelled range input. */
export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-xs text-fg-2">
      <span className="flex justify-between gap-2">
        <span>{label}</span>
        <span className="font-mono tabular-nums text-fg">
          {value}
          {unit}
        </span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[var(--accent)]"
      />
    </label>
  );
}

/** HTTP response summary box. */
export function ResponseBox({ code, body }: { code: number; body: string }) {
  const ok = code < 400;
  return (
    <div
      className={cn(
        "rounded-md border px-3 py-2 font-mono text-xs",
        ok ? "border-success/40 bg-success-soft text-fg" : "border-danger/40 bg-danger-soft text-fg",
      )}
    >
      <span className={cn("font-semibold", ok ? "text-success" : "text-danger")}>HTTP {code}</span>
      <span className="ml-2 break-all text-fg-2">{body}</span>
    </div>
  );
}
