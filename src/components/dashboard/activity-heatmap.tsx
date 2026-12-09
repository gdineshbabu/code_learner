"use client";

import { useMemo, useState } from "react";
import type { DayActivity } from "@/store/learning";
import { heatmapDays } from "@/features/progress/stats";
import { formatDuration } from "@/lib/utils";

/** Sequential single-hue ramp (accent), light → dark, on top of the empty step. */
const STEPS = [
  "var(--surface-3)",
  "color-mix(in srgb, var(--accent) 28%, var(--surface))",
  "color-mix(in srgb, var(--accent) 50%, var(--surface))",
  "color-mix(in srgb, var(--accent) 74%, var(--surface))",
  "var(--accent)",
];

function stepFor(score: number) {
  if (score <= 0) return 0;
  if (score < 3) return 1;
  if (score < 7) return 2;
  if (score < 12) return 3;
  return 4;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function ActivityHeatmap({ activity }: { activity: Record<string, DayActivity> }) {
  const days = useMemo(() => heatmapDays(activity, 26), [activity]);
  const [hover, setHover] = useState<{ i: number; x: number; y: number } | null>(null);
  const weeks = days.length / 7;
  const cell = 12;
  const gap = 3;
  const left = 22;
  const top = 16;
  const width = left + weeks * (cell + gap);
  const height = top + 7 * (cell + gap);
  const activeDays = days.filter((d) => d.score > 0).length;

  const monthLabels: { x: number; label: string }[] = [];
  for (let w = 0; w < weeks; w++) {
    const d = days[w * 7].date;
    const prev = w > 0 ? days[(w - 1) * 7].date : null;
    if (!prev || prev.getMonth() !== d.getMonth()) monthLabels.push({ x: left + w * (cell + gap), label: MONTHS[d.getMonth()] });
  }

  const h = hover ? days[hover.i] : null;

  return (
    <div className="relative">
      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          width={width}
          height={height}
          role="img"
          aria-label={`Learning activity over the last 26 weeks: ${activeDays} active days.`}
          className="block"
          onMouseLeave={() => setHover(null)}
        >
          {monthLabels.map((m, i) => (
            <text key={i} x={m.x} y={10} className="fill-muted text-[9px]">
              {m.label}
            </text>
          ))}
          {["Mon", "", "Wed", "", "Fri", "", ""].map((d, i) =>
            d ? (
              <text key={d} x={0} y={top + i * (cell + gap) + 9} className="fill-muted text-[9px]">
                {d}
              </text>
            ) : null,
          )}
          {days.map((d, i) => {
            if (d.future) return null;
            const w = Math.floor(i / 7);
            const dow = i % 7;
            const x = left + w * (cell + gap);
            const y = top + dow * (cell + gap);
            return (
              <rect
                key={d.key}
                x={x}
                y={y}
                width={cell}
                height={cell}
                rx={2.5}
                fill={STEPS[stepFor(d.score)]}
                stroke={hover?.i === i ? "var(--text)" : "none"}
                strokeWidth={1}
                onMouseEnter={() => setHover({ i, x: x + cell / 2, y })}
                onFocus={() => setHover({ i, x: x + cell / 2, y })}
                onBlur={() => setHover(null)}
                tabIndex={-1}
              >
                <title>{describe(d.key, d.activity)}</title>
              </rect>
            );
          })}
        </svg>
      </div>
      {h && hover && (
        <div
          className="pointer-events-none absolute z-10 w-max max-w-56 -translate-x-1/2 -translate-y-full rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs text-fg-2 shadow-card"
          style={{ left: hover.x, top: hover.y - 6 }}
          role="tooltip"
        >
          <p className="font-medium text-fg">{new Date(h.date).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}</p>
          {h.activity ? (
            <p className="mt-0.5">
              {h.activity.lessons} lessons · {h.activity.exercises} exercises · {h.activity.quizzes} quizzes · {h.activity.cards} cards · {formatDuration(h.activity.seconds)}
            </p>
          ) : (
            <p className="mt-0.5 text-muted">No activity</p>
          )}
        </div>
      )}
      <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-muted">
        <span>{activeDays} active days in the last 26 weeks</span>
        <span className="flex items-center gap-1" aria-hidden>
          Less
          {STEPS.map((s, i) => (
            <span key={i} className="inline-block size-2.5 rounded-[2px]" style={{ background: s }} />
          ))}
          More
        </span>
      </div>
    </div>
  );
}

function describe(key: string, a?: DayActivity) {
  if (!a) return `${key}: no activity`;
  return `${key}: ${a.lessons} lessons, ${a.exercises} exercises, ${a.quizzes} quizzes, ${a.cards} flashcards, ${formatDuration(a.seconds)}`;
}
