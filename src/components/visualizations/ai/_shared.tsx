"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

/** Deterministic seeded PRNG (mulberry32). Returns a function producing floats in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function dot(a: readonly number[], b: readonly number[]): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * (b[i] ?? 0);
  return s;
}

export function norm(a: readonly number[]): number {
  return Math.sqrt(dot(a, a));
}

export function cosine(a: readonly number[], b: readonly number[]): number {
  const d = norm(a) * norm(b);
  return d === 0 ? 0 : dot(a, b) / d;
}

/** Numerically stable softmax. Entries equal to -Infinity get probability 0. */
export function softmax(xs: readonly number[]): number[] {
  const max = Math.max(...xs.filter((x) => Number.isFinite(x)));
  const exps = xs.map((x) => (Number.isFinite(x) ? Math.exp(x - max) : 0));
  const sum = exps.reduce((s, x) => s + x, 0);
  return exps.map((e) => (sum === 0 ? 0 : e / sum));
}

/** Multiply a row vector (length n) by a matrix (n rows × m cols). */
export function vecMat(v: readonly number[], m: readonly (readonly number[])[]): number[] {
  const cols = m[0]?.length ?? 0;
  const out = new Array<number>(cols).fill(0);
  for (let i = 0; i < v.length; i++) for (let j = 0; j < cols; j++) out[j] += v[i] * m[i][j];
  return out;
}

export const fmt = (n: number, d = 2) => (Number.isFinite(n) ? n.toFixed(d) : "−∞");

/** Labelled range slider with the current value shown. */
export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format,
  className,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={cn("flex min-w-0 flex-col gap-1", className)}>
      <div className="flex items-center justify-between gap-2 text-xs">
        <label htmlFor={id} className="text-fg-2">
          {label}
        </label>
        <span className="font-mono tabular-nums text-muted">{format ? format(value) : value}</span>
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

/** Soft background classes cycled for token chips. */
export const CHIP_TONES = [
  "bg-accent-soft text-fg border-accent/30",
  "bg-teal-soft text-fg border-teal/30",
  "bg-warning-soft text-fg border-warning/30",
  "bg-success-soft text-fg border-success/30",
] as const;
