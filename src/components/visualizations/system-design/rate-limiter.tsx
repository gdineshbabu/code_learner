"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { VizButton, VizFrame, StepNote } from "../viz-kit";
import { Stat } from "./_shared";
import { cn } from "@/lib/utils";

// Time is in tenths of a second (integers avoid float drift).
const W = 50; // window: 5 s
const LIMIT = 4; // 4 requests per window
const RATE = LIMIT / W; // token refill per tenth-second (0.8 tokens/s)
const SPAN = 200; // 20 s visible on the timeline

type Algo = "fixed" | "sliding" | "bucket";
const ALGOS: { id: Algo; name: string; blurb: string }[] = [
  { id: "fixed", name: "Fixed window", blurb: `counter per 5 s bucket, max ${LIMIT}` },
  { id: "sliding", name: "Sliding window log", blurb: `max ${LIMIT} in any trailing 5 s` },
  { id: "bucket", name: "Token bucket", blurb: `capacity ${LIMIT}, refills 0.8 token/s` },
];

interface Req { id: number; t: number; ok: Record<Algo, boolean> }
interface State { now: number; reqs: Req[]; tokens: number; lastRefill: number; note: string }
const initial = (): State => ({ now: 0, reqs: [], tokens: LIMIT, lastRefill: 0, note: "Fire requests at the current time and advance the clock. All three limiters see the same traffic." });

const bucketAt = (s: State, t: number) => Math.min(LIMIT, s.tokens + (t - s.lastRefill) * RATE);
const fmt = (t: number) => (t / 10).toFixed(1);

function fire(s: State, n: number): State {
  let cur = s;
  const parts: string[] = [];
  for (let k = 0; k < n; k++) {
    const t = cur.now;
    const winStart = Math.floor(t / W) * W;
    const inFixed = cur.reqs.filter((r) => r.ok.fixed && r.t >= winStart).length;
    const inSliding = cur.reqs.filter((r) => r.ok.sliding && r.t > t - W).length;
    const tokens = bucketAt(cur, t);
    const ok = { fixed: inFixed < LIMIT, sliding: inSliding < LIMIT, bucket: tokens >= 1 };
    cur = {
      ...cur,
      reqs: [...cur.reqs, { id: cur.reqs.length + 1, t, ok }],
      tokens: ok.bucket ? tokens - 1 : tokens,
      lastRefill: t,
    };
    if (k === n - 1)
      parts.push(
        `Request at t=${fmt(t)}s: fixed window [${fmt(winStart)}–${fmt(winStart + W)}) already had ${inFixed} → ${ok.fixed ? "allowed" : "rejected"}; ` +
          `sliding log saw ${inSliding} in (${fmt(t - W)}, ${fmt(t)}] → ${ok.sliding ? "allowed" : "rejected"}; ` +
          `bucket had ${tokens.toFixed(2)} tokens → ${ok.bucket ? "allowed, spends 1" : "rejected (needs ≥ 1)"}.`,
      );
  }
  return { ...cur, note: (n > 1 ? `Burst of ${n}. Last one: ` : "") + parts.join(" ") };
}

function boundaryPreset(): State {
  let s: State = { ...initial(), now: 46 };
  for (const t of [46, 47, 48, 49, 50, 51, 52, 53]) s = fire({ ...s, now: t }, 1);
  const f = s.reqs.filter((r) => r.ok.fixed).length;
  const sl = s.reqs.filter((r) => r.ok.sliding).length;
  return { ...s, now: 60, note: `Boundary burst: 8 requests between 4.6 s and 5.3 s. The fixed window resets at 5.0 s, so it lets ${f} through in under a second — double the intended rate. The sliding log allows only ${sl}, and the token bucket only what it has saved.` };
}

export default function RateLimiter() {
  const reduce = useReducedMotion();
  const [s, setS] = useState<State>(initial);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setS((p) => ({ ...p, now: p.now + 2 })), 200);
    return () => clearInterval(id);
  }, [playing]);

  const advance = (d: number) => setS((p) => ({ ...p, now: p.now + d, note: `Clock advanced to t=${fmt(p.now + d)}s. The bucket refills continuously; the fixed window only resets at multiples of 5 s.` }));
  const from = Math.max(0, s.now - SPAN + 20);
  const x = (t: number) => ((t - from) / SPAN) * 400;
  const tokensNow = bucketAt(s, s.now);

  return (
    <VizFrame
      title="Rate limiting algorithms"
      description={`Same request stream, three limiters. Target rate: ${LIMIT} requests per 5 seconds.`}
      controls={
        <div className="flex flex-wrap items-center gap-1.5">
          <VizButton variant="primary" onClick={() => setS((p) => fire(p, 1))}>Fire</VizButton>
          <VizButton onClick={() => setS((p) => fire(p, 5))}>Burst ×5</VizButton>
          <VizButton onClick={() => advance(5)}>+0.5 s</VizButton>
          <VizButton onClick={() => advance(10)}>+1 s</VizButton>
          <VizButton onClick={() => setPlaying((v) => !v)} active={playing}>{playing ? "Pause clock" : "Run clock"}</VizButton>
        </div>
      }
      footer={
        <div className="flex flex-wrap items-center gap-2">
          <Stat label="Now" value={`${fmt(s.now)} s`} />
          {ALGOS.map((a) => (
            <Stat key={a.id} label={`${a.name} allowed`} value={`${s.reqs.filter((r) => r.ok[a.id]).length}/${s.reqs.length}`} tone="success" />
          ))}
          <VizButton onClick={() => { setPlaying(false); setS(boundaryPreset()); }}>Boundary burst demo</VizButton>
          <VizButton onClick={() => { setPlaying(false); setS(initial()); }}>Reset</VizButton>
        </div>
      }
    >
      <div className="space-y-3">
        {ALGOS.map((a) => {
          const winStart = a.id === "fixed" ? Math.floor(s.now / W) * W : s.now - W;
          const count = a.id === "fixed"
            ? s.reqs.filter((r) => r.ok.fixed && r.t >= winStart).length
            : s.reqs.filter((r) => r.ok.sliding && r.t > winStart).length;
          return (
            <section key={a.id} className="rounded-lg border border-line bg-surface-2/50 p-2.5" aria-label={a.name}>
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-fg">{a.name} <span className="font-normal text-muted">· {a.blurb}</span></p>
                {a.id === "bucket" ? (
                  <div className="flex items-center gap-1" aria-label={`${tokensNow.toFixed(2)} tokens available`}>
                    {Array.from({ length: LIMIT }, (_, i) => (
                      <span key={i} className="relative h-3 w-5 overflow-hidden rounded-sm border border-teal/50 bg-surface">
                        <motion.span className="absolute inset-y-0 left-0 bg-teal" animate={{ width: `${Math.max(0, Math.min(1, tokensNow - i)) * 100}%` }} transition={{ duration: reduce ? 0 : 0.2 }} />
                      </span>
                    ))}
                    <span className="ml-1 font-mono text-[11px] text-fg-2">{tokensNow.toFixed(2)}</span>
                  </div>
                ) : (
                  <span className={cn("font-mono text-[11px]", count >= LIMIT ? "text-danger" : "text-fg-2")}>{count}/{LIMIT} in window</span>
                )}
              </div>
              <svg viewBox="0 0 400 34" className="w-full" role="img" aria-label={`${a.name} timeline`}>
                <line x1={0} y1={22} x2={400} y2={22} className="stroke-line-strong" />
                {a.id !== "bucket" && (
                  <motion.rect y={4} height={26} rx={3} className="fill-accent/15 stroke-accent/50"
                    initial={false} animate={{ x: x(Math.max(from, winStart)), width: x(a.id === "fixed" ? winStart + W : s.now) - x(Math.max(from, winStart)) }}
                    transition={{ duration: reduce ? 0 : 0.2 }} />
                )}
                {a.id === "fixed" && Array.from({ length: Math.ceil(SPAN / W) + 1 }, (_, i) => Math.ceil(from / W) * W + i * W).map((b) => (
                  <line key={b} x1={x(b)} y1={8} x2={x(b)} y2={30} className="stroke-line-strong" strokeDasharray="2 3" />
                ))}
                <AnimatePresence initial={false}>
                  {s.reqs.filter((r) => r.t >= from).map((r) => {
                    const sameT = s.reqs.filter((q) => q.t === r.t && q.id < r.id).length;
                    return (
                      <motion.circle key={r.id} cx={x(r.t)} cy={22 - Math.min(sameT, 4) * 4} r={3}
                        className={r.ok[a.id] ? "fill-success" : "fill-danger"}
                        initial={reduce ? false : { opacity: 0, r: 0 }} animate={{ opacity: 1, r: 3 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                        <title>{`t=${fmt(r.t)}s ${r.ok[a.id] ? "allowed" : "rejected"}`}</title>
                      </motion.circle>
                    );
                  })}
                </AnimatePresence>
                <line x1={x(s.now)} y1={0} x2={x(s.now)} y2={34} className="stroke-fg" strokeWidth={1.5} />
              </svg>
            </section>
          );
        })}
        <p className="flex justify-between font-mono text-[10px] text-muted"><span>{fmt(from)} s</span><span><span className="text-success">●</span> allowed <span className="text-danger">●</span> rejected · shaded = counting window</span><span>{fmt(from + SPAN)} s</span></p>
      </div>
      <StepNote>{s.note}</StepNote>
    </VizFrame>
  );
}
