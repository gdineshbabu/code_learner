"use client";

import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Small labelled <select> styled with design tokens. */
export function LabeledSelect<T extends string>({
  label,
  value,
  onChange,
  options,
  disabled,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <span className="inline-flex items-center gap-1.5">
      <label htmlFor={id} className="text-xs text-muted">
        {label}
      </label>
      <select
        id={id}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value as T)}
        className="h-7 rounded-md border border-line bg-surface px-1.5 text-xs text-fg focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-40"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </span>
  );
}

export type Tone = "neutral" | "accent" | "teal" | "success" | "warning" | "danger";

const toneClass: Record<Tone, string> = {
  neutral: "border-line bg-surface-2 text-fg-2",
  accent: "border-accent/30 bg-accent-soft text-accent",
  teal: "border-teal/30 bg-teal-soft text-teal",
  success: "border-success/30 bg-success-soft text-success",
  warning: "border-warning/30 bg-warning-soft text-warning",
  danger: "border-danger/30 bg-danger-soft text-danger",
};

/** Compact status pill. */
export function Pill({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded border px-1.5 py-px font-mono text-[10px] font-medium uppercase tracking-wide",
        toneClass[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Scrollable, monospace operation log (newest last). */
export function OpLog({ title, lines }: { title: string; lines: string[] }) {
  return (
    <div className="rounded-lg border border-code-line bg-code">
      <p className="border-b border-code-line px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-code-fg/60">{title}</p>
      <ol className="max-h-40 overflow-y-auto px-3 py-2 font-mono text-[11.5px] leading-5 text-code-fg" aria-label={title}>
        {lines.map((l, i) => (
          <li key={i} className={cn(i === lines.length - 1 ? "text-code-fg" : "text-code-fg/60")}>
            {l}
          </li>
        ))}
      </ol>
    </div>
  );
}
