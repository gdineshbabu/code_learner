"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

export type Tone = "neutral" | "accent" | "teal" | "success" | "warning" | "danger";

export const TONE: Record<Tone, string> = {
  neutral: "border-line bg-surface text-fg",
  accent: "border-accent/40 bg-accent-soft text-fg",
  teal: "border-teal/40 bg-teal-soft text-fg",
  success: "border-success/40 bg-success-soft text-fg",
  warning: "border-warning/40 bg-warning-soft text-fg",
  danger: "border-danger/40 bg-danger-soft text-fg",
};

/** Animated pill used for queue items, frames, log lines, bindings. */
export function Chip({ children, tone = "neutral", className }: { children: ReactNode; tone?: Tone; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      layout={!reduce}
      initial={reduce ? false : { opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, x: 12 }}
      transition={{ duration: 0.2 }}
      className={cn("rounded-md border px-2 py-1 font-mono text-xs", TONE[tone], className)}
    >
      {children}
    </motion.div>
  );
}

export function Empty({ children = "empty" }: { children?: ReactNode }) {
  return <p className="py-1 text-center text-[11px] italic text-muted">{children}</p>;
}

/**
 * Build a list of immutable snapshots from a sequence of operations. Each op
 * receives a structured clone of the previous state and mutates it.
 */
export function buildSteps<S, E extends object>(
  initial: S,
  ops: Array<E & { apply?: (s: S) => void }>,
): Array<{ state: S } & E> {
  let cur = initial;
  return ops.map(({ apply, ...rest }) => {
    const next = structuredClone(cur);
    apply?.(next);
    cur = next;
    return { state: next, ...(rest as unknown as E) };
  });
}
