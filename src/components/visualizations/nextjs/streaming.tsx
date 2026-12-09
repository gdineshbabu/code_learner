"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Lane, Segmented, StepControls, StepNote, VizFrame, useStepper } from "../viz-kit";
import { cn } from "@/lib/utils";
import { Chip, useQuickTransition } from "./_shared";

type Mode = "stream" | "block";
type FeedDelay = "300" | "1200" | "3000";
type BoxId = "profile" | "feed" | "recs";

const BOXES: { id: BoxId; label: string; content: string }[] = [
  { id: "profile", label: "<Profile />", content: "Ada Lovelace · 12 followers" },
  { id: "feed", label: "<Feed />", content: "3 new posts from people you follow" },
  { id: "recs", label: "<Recommendations />", content: "You may like: Streams, Suspense, RSC" },
];

interface Event {
  t: number;
  shell: boolean;
  resolved: BoxId[];
  chunk: string;
  note: string;
}

function buildEvents(mode: Mode, feed: number): Event[] {
  const delays: Record<BoxId, number> = { profile: 600, feed, recs: 2000 };
  const order = [...BOXES].sort((a, b) => delays[a.id] - delays[b.id]);
  const slowest = Math.max(...Object.values(delays));
  const start: Event = { t: 0, shell: false, resolved: [], chunk: "GET /dashboard", note: "The browser requests the page. Each section awaits its own data on the server." };

  if (mode === "block") {
    return [
      start,
      { t: slowest, shell: true, resolved: order.map((b) => b.id), chunk: "<html>… entire page …</html>", note: `Without Suspense boundaries the server must wait for the slowest query (${slowest} ms) before it can send any HTML. The screen stays blank until then.` },
      { t: slowest + 150, shell: true, resolved: order.map((b) => b.id), chunk: "<script> client chunks", note: "JS loads and the page hydrates. Time to first content equals the slowest data source." },
    ];
  }

  const events: Event[] = [
    start,
    { t: 30, shell: true, resolved: [], chunk: "<html><header/>…<!--$?--><template id=\"B:0\"/>skeleton<!--/$-->", note: "The static shell (layout, header, Suspense fallbacks) is flushed immediately. The user sees structure within milliseconds." },
  ];
  const done: BoxId[] = [];
  order.forEach((b, i) => {
    done.push(b.id);
    events.push({
      t: delays[b.id],
      shell: true,
      resolved: [...done],
      chunk: `<div hidden id="S:${i}">…${b.label}…</div><script>$RC("B:${i}","S:${i}")</script>`,
      note: `${b.label} finished its data at ${delays[b.id]} ms. Its HTML streams down the same response with a tiny inline script that swaps it into the place of its fallback. Boundaries resolve in whatever order their data arrives.`,
    });
  });
  events.push({ t: slowest + 50, shell: true, resolved: [...done], chunk: "</body></html>", note: "All boundaries resolved and the response closes. Client Components hydrate as their code arrives; React prioritises any section the user interacts with." });
  return events;
}

function Stream({ mode, feed, onMode, onFeed }: { mode: Mode; feed: FeedDelay; onMode: (m: Mode) => void; onFeed: (f: FeedDelay) => void }) {
  const events = buildEvents(mode, Number(feed));
  const stepper = useStepper(events.length, 1100);
  const t = useQuickTransition();
  const ev = events[stepper.step];
  const end = events[events.length - 1].t;

  return (
    <VizFrame
      title="Streaming with Suspense"
      description="A static shell goes out first; each <Suspense> boundary streams in when its data is ready."
      controls={
        <>
          <Segmented label="Rendering mode" value={mode} onChange={onMode} options={[{ value: "stream", label: "With Suspense" }, { value: "block", label: "No Suspense" }]} />
          <Segmented label="Feed latency" value={feed} onChange={onFeed} options={[{ value: "300", label: "Feed 300ms" }, { value: "1200", label: "1200ms" }, { value: "3000", label: "3000ms" }]} />
          <StepControls stepper={stepper} />
        </>
      }
      footer={
        <span className="text-xs">
          First content at <span className="font-mono text-fg">{events.find((e) => e.shell)?.t} ms</span> · complete at{" "}
          <span className="font-mono text-fg">{events[events.length - 1].t} ms</span>
        </span>
      }
    >
      <div className="mb-3 h-1.5 w-full overflow-hidden rounded bg-surface-3" aria-hidden>
        <motion.div className="h-full bg-accent" animate={{ width: `${(ev.t / end) * 100}%` }} transition={t} />
      </div>
      <p className="mb-3 font-mono text-xs text-muted">t = {ev.t} ms</p>

      <div className="grid gap-3 md:grid-cols-[1.2fr_1fr]">
        <div className="min-h-56 rounded-lg border border-line bg-bg p-3" aria-label="Browser view">
          {!ev.shell ? (
            <p className="py-16 text-center text-xs text-muted">Blank screen: waiting for the first byte of HTML…</p>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between rounded-md bg-surface-2 px-3 py-2 text-xs font-semibold text-fg">
                Dashboard <Chip tone="teal">static shell</Chip>
              </div>
              {BOXES.map((b) => {
                const ready = ev.resolved.includes(b.id);
                return (
                  <div key={b.id} className="rounded-md border border-line p-2 text-xs">
                    <div className="mb-1 flex items-center justify-between">
                      <span className="font-mono text-fg-2">{b.label}</span>
                      <Chip tone={ready ? "success" : "warning"}>{ready ? "streamed" : "fallback"}</Chip>
                    </div>
                    <AnimatePresence mode="wait" initial={false}>
                      {ready ? (
                        <motion.p key="c" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={t} className="text-fg">
                          {b.content}
                        </motion.p>
                      ) : (
                        <motion.div key="s" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={t} className="space-y-1" aria-label="Loading">
                          <div className="h-2 w-3/4 rounded bg-surface-3" />
                          <div className="h-2 w-1/2 rounded bg-surface-3" />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <Lane title="HTTP response chunks" hint="one connection">
          {events.slice(0, stepper.step + 1).map((e, i) => (
            <motion.div
              key={`${i}-${e.t}`}
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              transition={t}
              className={cn(
                "rounded border px-2 py-1 font-mono text-[10.5px] break-all",
                i === stepper.step ? "border-accent bg-accent-soft text-fg" : "border-line bg-surface text-fg-2",
              )}
            >
              <span className="mr-1 text-muted">{e.t}ms</span>
              {e.chunk}
            </motion.div>
          ))}
        </Lane>
      </div>
      <StepNote>{ev.note}</StepNote>
    </VizFrame>
  );
}

export default function Streaming() {
  const [mode, setMode] = useState<Mode>("stream");
  const [feed, setFeed] = useState<FeedDelay>("1200");
  return <Stream key={`${mode}-${feed}`} mode={mode} feed={feed} onMode={setMode} onFeed={setFeed} />;
}
