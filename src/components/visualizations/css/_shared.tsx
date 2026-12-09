"use client";

import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Labelled range slider with value readout. */
export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  unit = "px",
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
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between text-xs">
        <label htmlFor={id} className="text-fg-2">
          {label}
        </label>
        <span className="font-mono tabular-nums text-muted">
          {value}
          {unit}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer accent-accent"
      />
    </div>
  );
}

/** Labelled native select. */
export function Select<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
}: {
  label: string;
  value: T;
  options: readonly T[] | { value: T; label: string }[];
  onChange: (v: T) => void;
  className?: string;
}) {
  const id = useId();
  const opts = (options as readonly (T | { value: T; label: string })[]).map((o) =>
    typeof o === "string" ? { value: o, label: o } : o,
  );
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <label htmlFor={id} className="text-xs text-fg-2">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="h-7 rounded-md border border-line bg-surface px-2 font-mono text-xs text-fg focus:border-accent focus:outline-none"
      >
        {opts.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Small panel for grouping controls. */
export function Panel({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-lg border border-line bg-surface-2/50 p-3", className)}>
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted">{title}</p>
      <div className="flex flex-col gap-3">{children}</div>
    </div>
  );
}

/** Muted token-based fills for demo boxes. */
export const DEMO_FILLS = [
  "bg-accent-soft border-accent/50 text-accent",
  "bg-teal-soft border-teal/50 text-teal",
  "bg-warning-soft border-warning/50 text-warning",
  "bg-success-soft border-success/50 text-success",
  "bg-danger-soft border-danger/50 text-danger",
  "bg-surface-3 border-line-strong text-fg-2",
] as const;
