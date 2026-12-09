"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

/** Visual status of a component node in a tree diagram. */
export type NodeStatus = "idle" | "origin" | "render" | "skip" | "consumer";

export interface TreeNode {
  id: string;
  label: string;
  sub?: string;
  x: number;
  y: number;
  parent?: string;
  status: NodeStatus;
  /** Makes the node a keyboard-operable button. */
  onActivate?: () => void;
  ariaLabel?: string;
}

const NODE_W = 84;
const NODE_H = 36;

const BOX: Record<NodeStatus, string> = {
  idle: "fill-surface stroke-line-strong",
  origin: "fill-accent stroke-accent",
  render: "fill-warning-soft stroke-warning",
  skip: "fill-surface-2 stroke-line",
  consumer: "fill-teal-soft stroke-teal",
};

const TEXT: Record<NodeStatus, string> = {
  idle: "fill-fg",
  origin: "fill-accent-fg",
  render: "fill-fg",
  skip: "fill-muted",
  consumer: "fill-fg",
};

/** SVG component tree; scales with its container via viewBox. */
export function TreeDiagram({
  nodes,
  width,
  height,
  flashKey,
  title,
}: {
  nodes: TreeNode[];
  width: number;
  height: number;
  /** Changing this replays the "rendered" flash on active nodes. */
  flashKey: number;
  title: string;
}) {
  const reduce = useReducedMotion();
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const active = (s: NodeStatus) => s === "origin" || s === "render" || s === "consumer";

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="group" aria-label={title}>
      {nodes.map((n) => {
        const p = n.parent ? byId.get(n.parent) : undefined;
        if (!p) return null;
        const hot = active(n.status) && active(p.status);
        return (
          <line
            key={`edge-${n.id}`}
            x1={p.x}
            y1={p.y + NODE_H / 2}
            x2={n.x}
            y2={n.y - NODE_H / 2}
            className={cn("transition-colors", hot ? "stroke-warning" : "stroke-line-strong")}
            strokeWidth={hot ? 1.75 : 1}
          />
        );
      })}
      {nodes.map((n) => {
        const interactive = Boolean(n.onActivate);
        return (
          <g
            key={n.id}
            transform={`translate(${n.x - NODE_W / 2}, ${n.y - NODE_H / 2})`}
            role={interactive ? "button" : undefined}
            tabIndex={interactive ? 0 : undefined}
            aria-label={n.ariaLabel}
            onClick={n.onActivate}
            onKeyDown={(e) => {
              if (interactive && (e.key === "Enter" || e.key === " ")) {
                e.preventDefault();
                n.onActivate?.();
              }
            }}
            className={cn("group outline-none", interactive && "cursor-pointer")}
          >
            <rect
              width={NODE_W}
              height={NODE_H}
              rx={7}
              strokeWidth={1.25}
              strokeDasharray={n.status === "skip" ? "4 3" : undefined}
              className={cn(BOX[n.status], "transition-colors group-focus-visible:stroke-accent group-focus-visible:[stroke-width:2.5]")}
            />
            {active(n.status) && !reduce && (
              <motion.rect
                key={`flash-${flashKey}`}
                width={NODE_W}
                height={NODE_H}
                rx={7}
                className="fill-warning"
                initial={{ opacity: 0.45 }}
                animate={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
                pointerEvents="none"
              />
            )}
            <text
              x={NODE_W / 2}
              y={n.sub ? 15 : NODE_H / 2 + 4}
              textAnchor="middle"
              className={cn("font-mono font-semibold", n.label.length > 11 ? "text-[9.5px]" : "text-[11px]", TEXT[n.status])}
            >
              {n.label}
            </text>
            {n.sub && (
              <text x={NODE_W / 2} y={28} textAnchor="middle" className={cn("text-[9px]", n.status === "origin" ? "fill-accent-fg" : "fill-muted")}>
                {n.sub}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

const SWATCH: Record<NodeStatus, string> = {
  idle: "border-line-strong bg-surface",
  origin: "border-accent bg-accent",
  render: "border-warning bg-warning-soft",
  skip: "border-dashed border-line bg-surface-2",
  consumer: "border-teal bg-teal-soft",
};

export function Legend({ items }: { items: { status: NodeStatus; label: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted">
      {items.map((i) => (
        <li key={i.status} className="flex items-center gap-1.5">
          <span className={cn("inline-block size-3 rounded-sm border", SWATCH[i.status])} aria-hidden />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

export type PillTone = "neutral" | "accent" | "teal" | "success" | "warning" | "danger";

const PILL: Record<PillTone, string> = {
  neutral: "border-line bg-surface-2 text-fg-2",
  accent: "border-accent/30 bg-accent-soft text-accent",
  teal: "border-teal/30 bg-teal-soft text-teal",
  success: "border-success/30 bg-success-soft text-success",
  warning: "border-warning/30 bg-warning-soft text-warning",
  danger: "border-danger/30 bg-danger-soft text-danger",
};

export function Pill({ tone = "neutral", children, className }: { tone?: PillTone; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[11px] leading-4", PILL[tone], className)}>
      {children}
    </span>
  );
}

/** Small toggle switch rendered as a labelled checkbox-style button. */
export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="inline-flex h-7 items-center gap-2 rounded-md border border-line bg-surface px-2 text-xs text-fg-2 hover:border-line-strong"
    >
      <span className={cn("relative h-3.5 w-6 rounded-full transition-colors", checked ? "bg-accent" : "bg-surface-3")} aria-hidden>
        <span className={cn("absolute top-0.5 size-2.5 rounded-full bg-surface transition-all", checked ? "left-3" : "left-0.5")} />
      </span>
      {label}
    </button>
  );
}
