"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Lane, VizButton, VizFrame, StepNote } from "../viz-kit";
import { Badge, EventLog, Stat, mulberry32, type Tone } from "./_shared";
import { cn } from "@/lib/utils";

const MAX_RECEIVES = 3;
type Outcome = "ok" | "fail" | "ackLost";
interface Msg { id: number; poison: boolean; receives: number; inflight: boolean; visibleAt: number }
interface Job { msgId: number; doneAt: number; outcome: Outcome }
interface State {
  clock: number;
  nextId: number;
  queue: Msg[];
  dlq: Msg[];
  consumers: (Job | null)[];
  effects: Record<number, number>; // order id -> times charged
  processed: number[]; // idempotency keys seen by the consumer
  log: { id: number; text: string; tone?: Tone }[];
  note: string;
}
interface Settings { vt: number; failRate: number; idempotent: boolean }

const initial = (): State => ({
  clock: 0, nextId: 1, queue: [], dlq: [], consumers: [null, null], effects: {}, processed: [], log: [],
  note: "Produce a few messages, then tick the clock. Each message means “charge order #n once”.",
});

function step(p: State, cfg: Settings): State {
  const clock = p.clock + 1;
  const events: { text: string; tone?: Tone }[] = [];
  let queue = p.queue.map((m) => ({ ...m }));
  const dlq = [...p.dlq];
  const effects = { ...p.effects };
  const processed = [...p.processed];
  // 1. visibility timeouts expire
  for (const m of queue) if (m.inflight && m.visibleAt <= clock) {
    m.inflight = false;
    events.push({ text: `#${m.id} visibility timeout expired → visible again`, tone: "warning" });
  }
  // 2. consumers finish their work
  const consumers = p.consumers.map((job, c) => {
    if (!job || job.doneAt > clock) return job;
    if (job.outcome === "fail") { events.push({ text: `C${c + 1} failed #${job.msgId}; no ack, it will be retried`, tone: "danger" }); return null; }
    if (cfg.idempotent && processed.includes(job.msgId)) {
      events.push({ text: `C${c + 1} saw #${job.msgId} already processed → skipped effect`, tone: "teal" });
    } else {
      effects[job.msgId] = (effects[job.msgId] ?? 0) + 1;
      if (!processed.includes(job.msgId)) processed.push(job.msgId);
      events.push({ text: `C${c + 1} charged order #${job.msgId}${effects[job.msgId] > 1 ? ` (DUPLICATE ×${effects[job.msgId]})` : ""}`, tone: effects[job.msgId] > 1 ? "danger" : "success" });
    }
    if (job.outcome === "ackLost") { events.push({ text: `C${c + 1} crashed before ack on #${job.msgId}`, tone: "warning" }); return null; }
    queue = queue.filter((m) => m.id !== job.msgId);
    events.push({ text: `C${c + 1} acked #${job.msgId} → deleted` });
    return null;
  });
  // 3. idle consumers receive the next visible message
  for (let c = 0; c < consumers.length; c++) {
    if (consumers[c]) continue;
    for (;;) {
      const m = queue.find((x) => !x.inflight);
      if (!m) break;
      if (m.receives >= MAX_RECEIVES) {
        queue = queue.filter((x) => x.id !== m.id);
        dlq.push(m);
        events.push({ text: `#${m.id} exceeded ${MAX_RECEIVES} receives → dead-letter queue`, tone: "danger" });
        continue;
      }
      m.receives += 1;
      m.inflight = true;
      m.visibleAt = clock + cfg.vt;
      const rng = mulberry32(m.id * 977 + m.receives * 131);
      const slow = rng() < 0.3;
      const r = rng();
      const outcome: Outcome = m.poison || r < cfg.failRate ? "fail" : r > 0.88 ? "ackLost" : "ok";
      consumers[c] = { msgId: m.id, doneAt: clock + (slow ? 4 : 2), outcome };
      events.push({ text: `C${c + 1} received #${m.id} (attempt ${m.receives}, hidden until t${m.visibleAt})` });
      break;
    }
  }
  const log = [...events.reverse().map((e, i) => ({ ...e, id: (p.log[0]?.id ?? 0) + events.length - i })), ...p.log].slice(0, 40);
  return { ...p, clock, queue, dlq, consumers, effects, processed, log, note: events.length ? `t${clock}: ${events.map((e) => e.text).reverse().join("; ")}.` : `t${clock}: nothing to do.` };
}

export default function MessageQueue() {
  const reduce = useReducedMotion();
  const [s, setS] = useState<State>(initial);
  const [vt, setVt] = useState(3);
  const [failRate, setFailRate] = useState(0.2);
  const [idempotent, setIdempotent] = useState(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setS((p) => step(p, { vt, failRate, idempotent })), 900);
    return () => clearInterval(t);
  }, [playing, vt, failRate, idempotent]);

  const produce = (poison: boolean, n = 1) =>
    setS((p) => {
      const msgs = Array.from({ length: n }, (_, i) => ({ id: p.nextId + i, poison, receives: 0, inflight: false, visibleAt: 0 }));
      return { ...p, nextId: p.nextId + n, queue: [...p.queue, ...msgs], note: `Produced ${msgs.map((m) => `#${m.id}`).join(", ")}${poison ? " (a poison message that always fails)" : ""}. Messages wait in the queue until a consumer receives them.` };
    });

  const dupes = Object.values(s.effects).filter((n) => n > 1).length;

  return (
    <VizFrame
      title="Message queue with retries and a DLQ"
      description="At-least-once delivery: a message is hidden while in flight and comes back if it isn't acked before the visibility timeout."
      controls={
        <div className="flex flex-wrap items-center gap-1.5">
          <VizButton onClick={() => setS((p) => step(p, { vt, failRate, idempotent }))}>Tick</VizButton>
          <VizButton variant="primary" onClick={() => setPlaying((v) => !v)}>{playing ? "Pause" : "Play"}</VizButton>
          <VizButton onClick={() => { setPlaying(false); setS(initial()); }}>Reset</VizButton>
        </div>
      }
      footer={
        <div className="flex flex-wrap gap-2">
          <Stat label="Clock" value={`t${s.clock}`} />
          <Stat label="In queue" value={s.queue.length} tone="accent" />
          <Stat label="Charged orders" value={Object.keys(s.effects).length} tone="success" />
          <Stat label="Duplicate charges" value={dupes} tone={dupes ? "danger" : "neutral"} />
          <Stat label="DLQ" value={s.dlq.length} tone={s.dlq.length ? "warning" : "neutral"} />
        </div>
      }
    >
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-fg-2">
        <div className="flex flex-wrap gap-1.5">
          <VizButton onClick={() => produce(false)}>Produce</VizButton>
          <VizButton onClick={() => produce(false, 4)}>Produce ×4</VizButton>
          <VizButton onClick={() => produce(true)}>Produce poison</VizButton>
        </div>
        <label className="flex items-center gap-2">Visibility timeout <span className="font-mono text-fg">{vt}</span>
          <input type="range" min={1} max={6} value={vt} onChange={(e) => setVt(Number(e.target.value))} className="w-20 accent-accent" aria-label="Visibility timeout in ticks" />
        </label>
        <label className="flex items-center gap-2">Failure rate <span className="font-mono text-fg">{Math.round(failRate * 100)}%</span>
          <input type="range" min={0} max={0.6} step={0.1} value={failRate} onChange={(e) => setFailRate(Number(e.target.value))} className="w-20 accent-accent" aria-label="Processing failure rate" />
        </label>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={idempotent} onChange={(e) => setIdempotent(e.target.checked)} className="accent-accent" />
          Idempotent consumer
        </label>
      </div>

      <div className="grid gap-3 md:grid-cols-[1.3fr_1fr_0.8fr]">
        <Lane title="Queue" hint={`max ${MAX_RECEIVES} receives`}>
          <ul className="flex flex-wrap gap-1.5">
            <AnimatePresence initial={false}>
              {s.queue.map((m) => (
                <motion.li key={m.id} layout={!reduce} initial={reduce ? false : { opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, scale: 0.8 }} transition={{ duration: 0.2 }}
                  className={cn("rounded-md border px-2 py-1 font-mono text-[11px]", m.inflight ? "border-accent/50 bg-accent-soft text-accent" : "border-line bg-surface text-fg", m.poison && "border-danger/50")}>
                  #{m.id}{m.poison && " ☠"} <span className="text-muted">r{m.receives}</span>
                  {m.inflight && <span className="ml-1 text-[10px]">hidden→t{m.visibleAt}</span>}
                </motion.li>
              ))}
            </AnimatePresence>
            {s.queue.length === 0 && <li className="text-xs text-muted">empty</li>}
          </ul>
        </Lane>
        <Lane title="Consumer group">
          {s.consumers.map((job, c) => (
            <div key={c} className={cn("rounded-md border px-2 py-1.5 text-xs", job ? "border-accent/50 bg-surface" : "border-line bg-surface-2")}>
              <span className="font-semibold text-fg">C{c + 1}</span>{" "}
              {job ? <span className="font-mono text-fg-2">working on #{job.msgId}, done t{job.doneAt}{job.doneAt > (s.queue.find((m) => m.id === job.msgId)?.visibleAt ?? Infinity) && <span className="text-warning"> (slower than VT!)</span>}</span> : <span className="text-muted">idle, polling</span>}
            </div>
          ))}
        </Lane>
        <div className="grid gap-3">
          <Lane title="Dead-letter queue">
            <div className="flex flex-wrap gap-1">{s.dlq.map((m) => <Badge key={m.id} tone="danger">#{m.id}</Badge>)}{s.dlq.length === 0 && <span className="text-xs text-muted">empty</span>}</div>
          </Lane>
          <Lane title="Side effects (charges)">
            <div className="flex flex-wrap gap-1">{Object.entries(s.effects).map(([id, n]) => <Badge key={id} tone={n > 1 ? "danger" : "success"}>#{id}{n > 1 ? ` ×${n}` : ""}</Badge>)}</div>
          </Lane>
        </div>
      </div>
      <div className="mt-3"><EventLog items={s.log} /></div>
      <StepNote>{s.note}</StepNote>
    </VizFrame>
  );
}
