"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { StepNote, VizButton, VizFrame } from "../viz-kit";
import { Slider, Toggle } from "./_shared";

const TOTAL = 48;
const R_HWM = 4;
const TICK_MS = 200;
const DT = TICK_MS / 1000;
const MAX_DRAWN = 36;

interface State {
  src: number;
  rBuf: number;
  wBuf: number;
  paused: boolean;
  written: number;
  accP: number;
  accC: number;
  peak: number;
  pauses: number;
  log: { id: number; text: string }[];
  t: number;
}

interface Params {
  prod: number;
  cons: number;
  hwm: number;
  backpressure: boolean;
}

const INITIAL: State = { src: TOTAL, rBuf: 0, wBuf: 0, paused: false, written: 0, accP: 0, accC: 0, peak: 0, pauses: 0, log: [], t: 0 };

function tick(s: State, p: Params): State {
  let { src, rBuf, wBuf, paused, written, accP, accC, pauses } = s;
  const t = s.t + 1;
  const log = [...s.log];
  const say = (text: string) => log.unshift({ id: t * 10 + log.length, text: `${(t * DT).toFixed(1)}s  ${text}` });

  // Readable: _read() pulls from the source only while its own buffer is below its highWaterMark.
  accP += p.prod * DT;
  while (accP >= 1 && src > 0 && rBuf < R_HWM) {
    src--;
    rBuf++;
    accP--;
  }
  accP = Math.min(accP, 1);

  // pipe(): in flowing mode, chunks go through the transform into writable.write().
  if (!paused) {
    for (let moved = 0; rBuf > 0 && moved < 3; moved++) {
      rBuf--;
      wBuf++;
      if (p.backpressure && wBuf >= p.hwm) {
        paused = true;
        pauses++;
        say(`write() returned false (buffer ${wBuf} >= hwm ${p.hwm}) → source.pause()`);
        break;
      }
    }
  }

  // Writable: the slow destination consumes chunks at its own pace.
  accC += p.cons * DT;
  while (accC >= 1 && wBuf > 0) {
    wBuf--;
    written++;
    accC--;
  }
  accC = Math.min(accC, 1);

  if (paused && wBuf === 0) {
    paused = false;
    say("'drain' emitted → source.resume()");
  }
  if (src === 0 && rBuf === 0 && wBuf === 0 && s.wBuf > 0) say("'finish': all chunks flushed");

  return { src, rBuf, wBuf, paused, written, accP, accC, pauses, peak: Math.max(s.peak, wBuf), log: log.slice(0, 5), t };
}

function Cells({ count, capacity, tone, label }: { count: number; capacity: number; tone: "accent" | "teal"; label: string }) {
  const reduce = useReducedMotion();
  const drawn = Math.min(Math.max(count, capacity), MAX_DRAWN);
  return (
    <div className="flex flex-wrap gap-1" role="img" aria-label={`${label}: ${count} of ${capacity} chunks`}>
      {Array.from({ length: drawn }, (_, i) => {
        const filled = i < count;
        const over = i >= capacity;
        return (
          <motion.span
            key={i}
            initial={false}
            animate={{ scale: filled ? 1 : 0.85 }}
            transition={{ duration: reduce ? 0 : 0.15 }}
            className={cn(
              "size-4 rounded-sm border",
              !filled && "border-dashed border-line-strong bg-surface",
              filled && !over && (tone === "accent" ? "border-accent/40 bg-accent/70" : "border-teal/40 bg-teal/70"),
              filled && over && "border-danger/40 bg-danger/70",
            )}
          />
        );
      })}
      {count > MAX_DRAWN && <span className="font-mono text-[10px] text-danger">+{count - MAX_DRAWN}</span>}
    </div>
  );
}

function Box({
  title,
  sub,
  children,
  highlight,
}: {
  title: string;
  sub: string;
  children: React.ReactNode;
  highlight?: "warning" | "danger";
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-2 rounded-lg border p-2.5 transition-colors",
        highlight === "warning"
          ? "border-warning bg-warning-soft/50"
          : highlight === "danger"
            ? "border-danger bg-danger-soft/50"
            : "border-line bg-surface-2/50",
      )}
    >
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">{title}</p>
        <p className="font-mono text-[10.5px] text-fg-2">{sub}</p>
      </div>
      {children}
    </div>
  );
}

export default function Streams() {
  const [prod, setProd] = useState(8);
  const [cons, setCons] = useState(3);
  const [hwm, setHwm] = useState(4);
  const [backpressure, setBackpressure] = useState(true);
  const [running, setRunning] = useState(false);
  const [s, setS] = useState<State>(INITIAL);
  const finished = s.src === 0 && s.rBuf === 0 && s.wBuf === 0;

  useEffect(() => {
    if (!running || finished) return;
    const id = setInterval(() => setS((prev) => tick(prev, { prod, cons, hwm, backpressure })), TICK_MS);
    return () => clearInterval(id);
  }, [running, finished, prod, cons, hwm, backpressure]);

  const reset = () => {
    setRunning(false);
    setS(INITIAL);
  };

  const overflow = !backpressure && s.wBuf > hwm;
  let note: string;
  if (s.t === 0)
    note =
      "Press play. The readable reads a 48-chunk file, a transform gzips each chunk, and the writable sends it to a slow network socket.";
  else if (finished)
    note = `Done in ${(s.t * DT).toFixed(1)}s. Peak writable buffer: ${s.peak} chunks${backpressure ? `, kept near highWaterMark by ${s.pauses} pause/resume cycles` : ", nothing stopped it from growing"}.`;
  else if (s.paused)
    note =
      "Backpressure: write() returned false because the writable buffer reached highWaterMark. pipe() paused the readable, which in turn stops calling _read() once its own buffer is full. Waiting for 'drain'.";
  else if (overflow)
    note =
      "Backpressure ignored: write()'s return value is discarded, so chunks pile up in memory faster than the destination drains them.";
  else if (prod <= cons) note = "The consumer keeps up with the producer, so buffers stay low and the stream flows without pausing.";
  else
    note =
      "Flowing: chunks move through as fast as the source produces them. The writable buffer is filling because the consumer is slower.";

  return (
    <VizFrame
      title="Node.js streams and backpressure"
      description="readable.pipe(transform).pipe(writable) with a highWaterMark buffer."
      controls={
        <>
          <Toggle label="Respect backpressure" checked={backpressure} onChange={setBackpressure} />
          <VizButton
            variant="primary"
            onClick={() => setRunning((r) => !r)}
            disabled={finished}
            aria-label={running ? "Pause simulation" : "Run simulation"}
          >
            {running && !finished ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
            {finished ? "Finished" : running ? "Pause" : "Play"}
          </VizButton>
          <VizButton onClick={reset} aria-label="Reset simulation">
            <RotateCcw className="size-3.5" />
          </VizButton>
        </>
      }
      footer="pipe() and stream.pipeline() handle backpressure for you. When you call write() yourself, stop when it returns false and resume on 'drain'."
    >
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Slider label="Producer speed" value={prod} min={1} max={10} unit=" chunks/s" onChange={setProd} />
        <Slider label="Consumer speed" value={cons} min={1} max={10} unit=" chunks/s" onChange={setCons} />
        <Slider label="Writable highWaterMark" value={hwm} min={2} max={10} unit=" chunks" onChange={setHwm} />
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <Box title="Source" sub="fs.createReadStream()">
          <div className="h-2 overflow-hidden rounded-full bg-surface-3">
            <motion.div className="h-full bg-accent/60" animate={{ width: `${(s.src / TOTAL) * 100}%` }} transition={{ duration: 0.2 }} />
          </div>
          <p className="font-mono text-[11px] text-fg-2">{s.src} chunks left on disk</p>
        </Box>
        <Box title="Readable buffer" sub={`highWaterMark ${R_HWM}`} highlight={s.paused ? "warning" : undefined}>
          <Cells count={s.rBuf} capacity={R_HWM} tone="accent" label="Readable buffer" />
          <p className="text-[11px] text-fg-2">{s.paused ? "paused" : "flowing"}</p>
        </Box>
        <Box
          title="Writable buffer"
          sub={`transform → write(), hwm ${hwm}`}
          highlight={overflow ? "danger" : s.paused ? "warning" : undefined}
        >
          <Cells count={s.wBuf} capacity={hwm} tone="teal" label="Writable buffer" />
          <p className="font-mono text-[11px] text-fg-2">
            {s.wBuf}/{hwm} · peak {s.peak}
          </p>
        </Box>
        <Box title="Destination" sub="socket (slow client)">
          <p className="font-mono text-lg tabular-nums text-fg">{s.written}</p>
          <p className="text-[11px] text-fg-2">chunks delivered</p>
        </Box>
      </div>
      <ul
        className="mt-3 min-h-24 rounded-lg border border-code-line bg-code p-2 font-mono text-[11px] text-code-fg"
        aria-label="Stream events"
      >
        <AnimatePresence initial={false}>
          {s.log.map((l) => (
            <motion.li key={l.id} initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
              {l.text}
            </motion.li>
          ))}
        </AnimatePresence>
        {s.log.length === 0 && <li className="opacity-60">stream events appear here</li>}
      </ul>
      <StepNote>{note}</StepNote>
    </VizFrame>
  );
}
