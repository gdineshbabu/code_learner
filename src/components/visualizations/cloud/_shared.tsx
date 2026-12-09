"use client";

/** Small SVG building blocks shared by the cloud diagrams. */

import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

export type Tone = "default" | "active" | "ok" | "warn" | "bad" | "off";

const BOX: Record<Tone, string> = {
  default: "fill-surface stroke-line-strong",
  active: "fill-accent-soft stroke-accent",
  ok: "fill-success-soft stroke-success",
  warn: "fill-warning-soft stroke-warning",
  bad: "fill-danger-soft stroke-danger",
  off: "fill-surface-2 stroke-line",
};

/** A labelled rounded box centred on (x, y). */
export function SvgNode({
  x,
  y,
  w = 84,
  h = 34,
  label,
  sub,
  tone = "default",
}: {
  x: number;
  y: number;
  w?: number;
  h?: number;
  label: string;
  sub?: string;
  tone?: Tone;
}) {
  return (
    <g opacity={tone === "off" ? 0.55 : 1}>
      <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={6} strokeWidth={1.25} className={cn("transition-colors", BOX[tone])} />
      <text x={x} y={sub ? y - 2 : y + 3.5} textAnchor="middle" className="fill-fg text-[10px] font-semibold">
        {label}
      </text>
      {sub && (
        <text x={x} y={y + 10} textAnchor="middle" className="fill-muted text-[8.5px]">
          {sub}
        </text>
      )}
    </g>
  );
}

/** A dashed region (VPC, AZ, subnet) with a caption in the top-left corner. */
export function SvgRegion({
  x,
  y,
  w,
  h,
  label,
  tone = "default",
  dashed = true,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  tone?: "default" | "public" | "private" | "bad";
  dashed?: boolean;
}) {
  const cls =
    tone === "public"
      ? "fill-teal-soft/50 stroke-teal/60"
      : tone === "private"
        ? "fill-accent-soft/40 stroke-accent/40"
        : tone === "bad"
          ? "fill-danger-soft/60 stroke-danger/60"
          : "fill-transparent stroke-line-strong";
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={8} strokeWidth={1} strokeDasharray={dashed ? "4 3" : undefined} className={cls} />
      <text x={x + 7} y={y + 11} className="fill-muted text-[8.5px] font-medium uppercase tracking-wide">
        {label}
      </text>
    </g>
  );
}

/** Straight connector; `active` highlights it as part of the current path. */
export function SvgEdge({
  from,
  to,
  active,
  bad,
}: {
  from: [number, number];
  to: [number, number];
  active?: boolean;
  bad?: boolean;
}) {
  return (
    <line
      x1={from[0]}
      y1={from[1]}
      x2={to[0]}
      y2={to[1]}
      strokeWidth={active ? 2 : 1}
      strokeDasharray={bad ? "3 3" : undefined}
      className={cn("transition-colors", bad ? "stroke-danger" : active ? "stroke-accent" : "stroke-line-strong")}
    />
  );
}

/** Animated packet dot that glides to (x, y). */
export function Packet({ x, y, bad }: { x: number; y: number; bad?: boolean }) {
  const reduce = useReducedMotion();
  return (
    <motion.circle
      r={5}
      initial={false}
      animate={{ cx: x, cy: y }}
      transition={{ duration: reduce ? 0 : 0.28, ease: "easeOut" }}
      className={bad ? "fill-danger" : "fill-accent"}
    />
  );
}

/** Small status pill. */
export function Pill({ tone = "default", children }: { tone?: Tone; children: ReactNode }) {
  const cls: Record<Tone, string> = {
    default: "bg-surface-2 text-fg-2",
    active: "bg-accent-soft text-accent",
    ok: "bg-success-soft text-success",
    warn: "bg-warning-soft text-warning",
    bad: "bg-danger-soft text-danger",
    off: "bg-surface-2 text-muted",
  };
  return <span className={cn("inline-flex items-center rounded px-1.5 py-0.5 font-mono text-[10.5px] font-medium", cls[tone])}>{children}</span>;
}

/** Labelled checkbox-style toggle. */
export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-fg-2">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-3.5 accent-accent" />
      {label}
    </label>
  );
}
