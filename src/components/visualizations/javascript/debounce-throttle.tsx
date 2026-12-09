"use client";

import { useId, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { VizFrame, useStepper, StepControls, Segmented, StepNote, VizButton } from "../viz-kit";

const DURATION = 3000;
const TICK = 50;

const PATTERNS = {
  typing: [0, 90, 160, 240, 310, 900, 980, 1050, 1700, 1760, 1830, 1890, 1960, 2030, 2100, 2160],
  scroll: Array.from({ length: 21 }, (_, i) => i * 100),
  sparse: [200, 900, 1600, 2300],
};
type Pattern = keyof typeof PATTERNS | "custom";

/** Trailing-edge debounce: fire `wait` ms after the last event of a burst. Also returns each timer span. */
function debounce(events: number[], wait: number) {
  const fires: number[] = [];
  const timers: [number, number][] = [];
  events.forEach((t, i) => {
    const next = events[i + 1];
    if (next === undefined || next - t >= wait) {
      fires.push(t + wait);
      timers.push([t, t + wait]);
    } else timers.push([t, next]); // timer cancelled by the next event
  });
  return { fires, timers };
}

/** Leading-edge throttle with optional trailing call (lodash-style). */
function throttle(events: number[], wait: number, trailing: boolean) {
  const fires: number[] = [];
  const windows: [number, number][] = [];
  let windowEnd = -Infinity;
  let pending = false;
  const open = (t: number) => {
    fires.push(t);
    windowEnd = t + wait;
    windows.push([t, windowEnd]);
  };
  for (const t of events) {
    while (pending && windowEnd <= t) {
      pending = false;
      open(windowEnd);
    }
    if (t >= windowEnd) open(t);
    else if (trailing) pending = true;
  }
  if (pending) open(windowEnd);
  return { fires, windows };
}

const X0 = 70;
const W = 520;
const x = (t: number) => X0 + (Math.min(t, DURATION) / DURATION) * W;
const ROWS = [
  { label: "raw events", y: 30, tone: "text-fg-2" },
  { label: "debounced", y: 75, tone: "text-accent" },
  { label: "throttled", y: 120, tone: "text-teal" },
];

export default function DebounceThrottleViz() {
  const reduce = useReducedMotion();
  const sliderId = useId();
  const [pattern, setPattern] = useState<Pattern>("typing");
  const [events, setEvents] = useState<number[]>(PATTERNS.typing);
  const [wait, setWait] = useState(300);
  const [trailing, setTrailing] = useState(true);
  const stepper = useStepper(DURATION / TICK + 1, 60);
  const now = stepper.step * TICK;

  const d = debounce(events, wait);
  const th = throttle(events, wait, trailing);
  const seen = events.filter((t) => t <= now).length;
  const dCount = d.fires.filter((t) => t <= now).length;
  const tCount = th.fires.filter((t) => t <= now).length;

  const pendingDebounce = d.timers.find(([s, e]) => s <= now && now < e);
  const thWindow = th.windows.find(([s, e]) => s <= now && now < e);
  const note =
    `At ${now} ms: ${seen} raw event${seen === 1 ? "" : "s"}, ${dCount} debounced call${dCount === 1 ? "" : "s"}, ${tCount} throttled call${tCount === 1 ? "" : "s"}. ` +
    (pendingDebounce
      ? `Debounce timer is waiting until ${pendingDebounce[0] + wait} ms; any new event restarts it. `
      : "Debounce is idle. ") +
    (thWindow ? `Throttle window is closed until ${thWindow[1]} ms${trailing ? " (extra events queue one trailing call)" : " (extra events are dropped)"}.` : "Throttle is open: the next event fires immediately.");

  const pick = (p: Pattern) => {
    setPattern(p);
    if (p !== "custom") setEvents(PATTERNS[p]);
    else setEvents([]);
  };
  const addAt = (t: number) => {
    const snapped = Math.max(0, Math.min(DURATION, Math.round(t / TICK) * TICK));
    setPattern("custom");
    setEvents((ev) => (ev.includes(snapped) ? ev : [...ev, snapped].sort((a, b) => a - b)));
  };

  return (
    <VizFrame
      title="Debounce vs throttle"
      description="Same input events, three outcomes. Adjust the wait, scrub time, or click the timeline to add events."
      controls={
        <>
          <Segmented
            label="Event pattern"
            value={pattern}
            onChange={pick}
            options={[
              { value: "typing", label: "Typing" },
              { value: "scroll", label: "Scroll" },
              { value: "sparse", label: "Sparse" },
              { value: "custom", label: "Custom" },
            ]}
          />
          <StepControls stepper={stepper} label="Time playback" />
        </>
      }
      footer={
        <span>
          <strong className="text-fg">Debounce</strong> waits for a quiet period (search-as-you-type).{" "}
          <strong className="text-fg">Throttle</strong> runs at most once per window (scroll, resize).
        </span>
      }
    >
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-fg-2">
        <label htmlFor={sliderId} className="flex items-center gap-2">
          wait
          <input
            id={sliderId}
            type="range"
            min={100}
            max={800}
            step={50}
            value={wait}
            onChange={(e) => setWait(Number(e.target.value))}
            className="w-32 accent-accent"
          />
          <span className="w-12 font-mono tabular-nums text-fg">{wait} ms</span>
        </label>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={trailing} onChange={(e) => setTrailing(e.target.checked)} className="accent-accent" />
          throttle trailing call
        </label>
        <VizButton onClick={() => addAt(now)}>Add event at {now} ms</VizButton>
        <VizButton onClick={() => pick("custom")} disabled={events.length === 0}>
          Clear events
        </VizButton>
      </div>

      <svg
        viewBox="0 0 600 160"
        className="w-full cursor-crosshair select-none"
        role="img"
        aria-label={`Timeline: ${events.length} raw events, ${d.fires.length} debounced calls, ${th.fires.length} throttled calls`}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const vx = ((e.clientX - r.left) / r.width) * 600;
          if (vx >= X0) addAt(((vx - X0) / W) * DURATION);
        }}
      >
        {[0, 500, 1000, 1500, 2000, 2500, 3000].map((t) => (
          <g key={t} className="text-muted">
            <line x1={x(t)} x2={x(t)} y1={12} y2={140} stroke="currentColor" strokeOpacity={0.2} />
            <text x={x(t)} y={154} textAnchor="middle" fontSize={9} fill="currentColor">
              {t}
            </text>
          </g>
        ))}
        {ROWS.map((r) => (
          <g key={r.label} className={r.tone}>
            <text x={4} y={r.y + 3} fontSize={10} fill="currentColor">
              {r.label}
            </text>
            <line x1={X0} x2={X0 + W} y1={r.y} y2={r.y} stroke="currentColor" strokeOpacity={0.25} />
          </g>
        ))}
        <g className="text-accent">
          {d.timers.map(([s, e], i) => (
            <rect key={i} x={x(s)} y={ROWS[1].y - 3} width={Math.max(1, x(e) - x(s))} height={6} rx={2} fill="currentColor" opacity={0.15} />
          ))}
        </g>
        <g className="text-teal">
          {th.windows.map(([s, e], i) => (
            <rect key={i} x={x(s)} y={ROWS[2].y - 3} width={Math.max(1, x(e) - x(s))} height={6} rx={2} fill="currentColor" opacity={0.15} />
          ))}
        </g>
        {[
          { ts: events, row: ROWS[0], r: 3 },
          { ts: d.fires, row: ROWS[1], r: 5 },
          { ts: th.fires, row: ROWS[2], r: 5 },
        ].map(({ ts, row, r }) => (
          <g key={row.label} className={row.tone}>
            {ts.map((t) => (
              <motion.circle
                key={t}
                cx={x(t)}
                cy={row.y}
                r={r}
                fill="currentColor"
                initial={false}
                animate={{ opacity: t <= now ? 1 : 0.25 }}
                transition={{ duration: reduce ? 0 : 0.15 }}
              />
            ))}
          </g>
        ))}
        <line x1={x(now)} x2={x(now)} y1={10} y2={142} className="text-danger" stroke="currentColor" strokeWidth={1.5} />
      </svg>
      <p className="mt-1 text-[11px] text-muted">Shaded bars: pending debounce timers (cut short when a new event resets them) and throttle windows.</p>
      <StepNote>{note}</StepNote>
    </VizFrame>
  );
}
