"use client";

/**
 * Shared building blocks for interactive visualisations.
 *
 * Conventions:
 *  - Every visualisation is a default-exported Client Component with no
 *    required props, wrapped in <VizFrame>.
 *  - Use design tokens (bg-surface, text-fg, border-line, bg-accent, text-teal,
 *    bg-code …) so light and dark mode both work.
 *  - Animate with `motion/react`; respect reduced motion via `useReducedMotion()`
 *    (Motion also honours the OS setting for transforms automatically).
 *  - Prefer step-through (Prev / Next / Play) over autoplay so learners control
 *    pacing. Use `useStepper` for that.
 */

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Pause, Play, RotateCcw, SkipBack, SkipForward } from "lucide-react";
import { cn } from "@/lib/utils";

export function VizFrame({
  title,
  description,
  children,
  controls,
  footer,
  className,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  controls?: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  return (
    <figure className={cn("overflow-hidden rounded-xl border border-line bg-surface", className)} aria-label={title}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface-2/60 px-4 py-2.5">
        <figcaption className="min-w-0">
          <p className="text-sm font-semibold text-fg">{title}</p>
          {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
        </figcaption>
        {controls && <div className="flex flex-wrap items-center gap-2">{controls}</div>}
      </div>
      <div className="p-4">{children}</div>
      {footer && <div className="border-t border-line bg-surface-2/40 px-4 py-2.5 text-sm text-fg-2">{footer}</div>}
    </figure>
  );
}

export interface Stepper {
  step: number;
  total: number;
  playing: boolean;
  atStart: boolean;
  atEnd: boolean;
  next: () => void;
  prev: () => void;
  reset: () => void;
  toggle: () => void;
  goTo: (n: number) => void;
}

/** Step-through state with optional autoplay. `total` is the number of steps (0..total-1). */
export function useStepper(total: number, intervalMs = 1200): Stepper {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const clampStep = useCallback((n: number) => Math.max(0, Math.min(total - 1, n)), [total]);

  useEffect(() => {
    if (!playing) return;
    timer.current = setInterval(() => {
      setStep((s) => {
        if (s >= total - 1) {
          setPlaying(false);
          return s;
        }
        return s + 1;
      });
    }, intervalMs);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [playing, total, intervalMs]);

  return {
    step,
    total,
    playing,
    atStart: step === 0,
    atEnd: step >= total - 1,
    next: () => setStep((s) => clampStep(s + 1)),
    prev: () => setStep((s) => clampStep(s - 1)),
    reset: () => {
      setPlaying(false);
      setStep(0);
    },
    toggle: () => {
      if (step >= total - 1) {
        setStep(0);
        setPlaying(true);
      } else setPlaying((p) => !p);
    },
    goTo: (n: number) => setStep(clampStep(n)),
  };
}

/** Prev / Play / Next / Reset buttons plus a step counter. */
export function StepControls({ stepper, label }: { stepper: Stepper; label?: string }) {
  return (
    <div className="flex items-center gap-1" role="group" aria-label={label ?? "Step controls"}>
      <VizButton onClick={stepper.reset} aria-label="Reset" disabled={stepper.atStart && !stepper.playing}>
        <RotateCcw className="size-3.5" />
      </VizButton>
      <VizButton onClick={stepper.prev} aria-label="Previous step" disabled={stepper.atStart}>
        <SkipBack className="size-3.5" />
      </VizButton>
      <VizButton onClick={stepper.toggle} aria-label={stepper.playing ? "Pause" : "Play"} variant="primary">
        {stepper.playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
      </VizButton>
      <VizButton onClick={stepper.next} aria-label="Next step" disabled={stepper.atEnd}>
        <SkipForward className="size-3.5" />
      </VizButton>
      <span className="ml-1 min-w-12 text-center font-mono text-xs tabular-nums text-muted" aria-live="polite">
        {stepper.step + 1}/{stepper.total}
      </span>
    </div>
  );
}

export function VizButton({
  variant = "default",
  active,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "default" | "primary"; active?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      aria-pressed={active}
      className={cn(
        "inline-flex h-7 min-w-7 items-center justify-center gap-1.5 rounded-md border px-2 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40",
        variant === "primary"
          ? "border-accent bg-accent text-accent-fg hover:bg-accent-hover"
          : active
            ? "border-accent bg-accent-soft text-accent"
            : "border-line bg-surface text-fg-2 hover:border-line-strong hover:text-fg",
        className,
      )}
    />
  );
}

/** Small segmented control for choosing between modes. */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-md border border-line bg-surface-2 p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded px-2.5 py-1 text-xs font-medium transition-colors",
            value === o.value ? "bg-surface text-fg shadow-card" : "text-muted hover:text-fg",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Code listing with an optional highlighted line (1-based), for step-through demos. */
export function CodeTrace({ code, activeLine, className }: { code: string; activeLine?: number; className?: string }) {
  const lines = code.replace(/\s+$/, "").split("\n");
  return (
    <pre className={cn("overflow-x-auto rounded-lg border border-code-line bg-code py-2 font-mono text-[12.5px] leading-6 text-code-fg", className)}>
      {lines.map((line, i) => (
        <div
          key={i}
          className={cn("flex px-3 transition-colors", activeLine === i + 1 && "bg-[#5267c9]/30")}
          aria-current={activeLine === i + 1 ? "step" : undefined}
        >
          <span className="mr-3 w-5 shrink-0 select-none text-right text-[#4f5a70]">{i + 1}</span>
          <span className="whitespace-pre">{line || " "}</span>
        </div>
      ))}
    </pre>
  );
}

/** A labelled column/box used for stacks, queues, memory areas, etc. */
export function Lane({ title, children, className, hint }: { title: string; children: ReactNode; className?: string; hint?: string }) {
  return (
    <div className={cn("flex min-h-28 flex-col rounded-lg border border-line bg-surface-2/50", className)}>
      <div className="flex items-center justify-between border-b border-line px-3 py-1.5">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">{title}</span>
        {hint && <span className="text-[10px] text-muted">{hint}</span>}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-2">{children}</div>
    </div>
  );
}

/** Explanation text for the current step. */
export function StepNote({ children }: { children: ReactNode }) {
  return (
    <p className="mt-3 rounded-md border-l-2 border-accent bg-accent-soft/60 px-3 py-2 text-sm text-fg-2" aria-live="polite">
      {children}
    </p>
  );
}
