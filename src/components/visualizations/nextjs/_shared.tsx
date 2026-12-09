"use client";

import type { ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

export type Tone = "accent" | "teal" | "success" | "warning" | "danger" | "muted";

const TONES: Record<Tone, string> = {
  accent: "border-accent/40 bg-accent-soft text-accent",
  teal: "border-teal/40 bg-teal-soft text-teal",
  success: "border-success/40 bg-success-soft text-success",
  warning: "border-warning/40 bg-warning-soft text-warning",
  danger: "border-danger/40 bg-danger-soft text-danger",
  muted: "border-line bg-surface-2 text-muted",
};

/** Small rounded label used for statuses ("server", "client", "HIT", …). */
export function Chip({ tone = "muted", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10.5px] font-medium leading-none",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Motion transition that collapses to instant when the user prefers reduced motion. */
export function useQuickTransition(duration = 0.22) {
  const reduce = useReducedMotion();
  return reduce ? { duration: 0 } : { duration, ease: "easeOut" as const };
}

/** Key/value row for small detail panels. */
export function KV({ k, children }: { k: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line/60 py-1 text-xs last:border-0">
      <span className="text-muted">{k}</span>
      <span className="text-right font-mono text-fg">{children}</span>
    </div>
  );
}
