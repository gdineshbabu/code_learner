"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Deterministic PRNG (mulberry32). Call only from event handlers. */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Small string hash (FNV-1a, 32-bit). */
export function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export type Tone = "neutral" | "accent" | "teal" | "success" | "warning" | "danger";

export const toneClass: Record<Tone, string> = {
  neutral: "border-line bg-surface-2 text-fg-2",
  accent: "border-accent/40 bg-accent-soft text-accent",
  teal: "border-teal/40 bg-teal-soft text-teal",
  success: "border-success/40 bg-success-soft text-success",
  warning: "border-warning/40 bg-warning-soft text-warning",
  danger: "border-danger/40 bg-danger-soft text-danger",
};

/** Compact labelled metric. */
export function Stat({ label, value, tone = "neutral" }: { label: string; value: ReactNode; tone?: Tone }) {
  return (
    <div className={cn("rounded-md border px-2.5 py-1.5", toneClass[tone])}>
      <div className="text-[10px] font-semibold uppercase tracking-wide opacity-80">{label}</div>
      <div className="font-mono text-sm tabular-nums">{value}</div>
    </div>
  );
}

/** Pill badge. */
export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10px] leading-none", toneClass[tone], className)}>
      {children}
    </span>
  );
}

/** Scrolling event log, newest first. */
export function EventLog({ items, label = "Event log" }: { items: { id: number; text: string; tone?: Tone }[]; label?: string }) {
  return (
    <div className="rounded-lg border border-line bg-surface-2/50">
      <div className="border-b border-line px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">{label}</div>
      <ol className="max-h-40 space-y-1 overflow-y-auto p-2 font-mono text-[11px]" aria-label={label}>
        {items.length === 0 && <li className="text-muted">Nothing yet.</li>}
        {items.map((e) => (
          <li key={e.id} className={cn("rounded px-1.5 py-0.5", e.tone ? toneClass[e.tone] : "text-fg-2")}>
            {e.text}
          </li>
        ))}
      </ol>
    </div>
  );
}
