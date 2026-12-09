"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { VizButton, VizFrame, Segmented, StepNote } from "../viz-kit";
import { EventLog, Stat, type Tone } from "./_shared";
import { cn } from "@/lib/utils";

type Mode = "CP" | "AP";
interface Replica { value: string; ts: number }
interface State {
  replicas: Replica[];
  isolated: number | null; // index of the node cut off from the other two
  partitionTs: number;
  clock: number;
  accepted: number;
  rejected: number;
  stale: number;
  flash: { from: number; to: number[]; id: number } | null;
  log: { id: number; text: string; tone?: Tone }[];
  note: string;
}
const NAMES = ["N1", "N2", "N3"];
const POS = [{ x: 150, y: 40 }, { x: 50, y: 185 }, { x: 250, y: 185 }];
const QUORUM = 2;

const initial = (): State => ({
  replicas: NAMES.map(() => ({ value: "v0", ts: 0 })),
  isolated: null,
  partitionTs: 0,
  clock: 0,
  accepted: 0,
  rejected: 0,
  stale: 0,
  flash: null,
  log: [],
  note: "All three replicas agree on x = v0. Write or read through any node, then cut the network.",
});

const reachable = (s: State, i: number) =>
  [0, 1, 2].filter((j) => s.isolated === null || (i === s.isolated) === (j === s.isolated));
const latest = (s: State) => Math.max(...s.replicas.map((r) => r.ts));

function push(s: State, text: string, tone?: Tone, note?: string): State {
  const id = (s.log[0]?.id ?? 0) + 1;
  return { ...s, log: [{ id, text, tone }, ...s.log].slice(0, 30), note: note ?? text };
}

export default function CapTheorem() {
  const reduce = useReducedMotion();
  const [mode, setMode] = useState<Mode>("CP");
  const [s, setS] = useState<State>(initial);

  const write = (i: number) =>
    setS((p) => {
      const clock = p.clock + 1;
      const group = reachable(p, i);
      const base = { ...p, clock };
      if (mode === "CP" && group.length < QUORUM) {
        return push({ ...base, rejected: p.rejected + 1, flash: null }, `t${clock} WRITE via ${NAMES[i]} rejected: only ${group.length}/3 replicas reachable, no majority.`, "danger",
          `CP: ${NAMES[i]} cannot reach a majority (needs ${QUORUM} of 3), so it refuses the write rather than risk two sides diverging. Consistency over availability.`);
      }
      const value = `v${clock}`;
      const replicas = p.replicas.map((r, j) => (group.includes(j) ? { value, ts: clock } : r));
      const others = group.filter((j) => j !== i);
      return push({ ...base, replicas, accepted: p.accepted + 1, flash: { from: i, to: others, id: clock } },
        `t${clock} WRITE x=${value} via ${NAMES[i]} → replicated to ${group.map((j) => NAMES[j]).join(", ")}`, "success",
        mode === "CP"
          ? `CP: ${NAMES[i]} reached a majority (${group.length}/3), so x=${value} commits.${p.isolated !== null ? ` ${NAMES[p.isolated]} is cut off and will catch up after healing.` : ""}`
          : `AP: ${NAMES[i]} accepts x=${value} immediately and replicates to whoever it can reach (${group.map((j) => NAMES[j]).join(", ")}).${group.length < 3 ? " The other side never sees it — replicas now diverge." : ""}`);
    });

  const read = (i: number) =>
    setS((p) => {
      const clock = p.clock + 1;
      const group = reachable(p, i);
      if (mode === "CP" && group.length < QUORUM)
        return push({ ...p, clock, rejected: p.rejected + 1, flash: null }, `t${clock} READ via ${NAMES[i]} rejected: no quorum.`, "danger",
          `CP: a minority node can't prove its copy is current, so the read errors out instead of returning possibly stale data.`);
      const r = mode === "CP" ? group.map((j) => p.replicas[j]).reduce((a, b) => (b.ts > a.ts ? b : a)) : p.replicas[i];
      const isStale = r.ts < latest(p);
      return push({ ...p, clock, stale: p.stale + (isStale ? 1 : 0), flash: mode === "CP" ? { from: i, to: group.filter((j) => j !== i), id: clock } : null },
        `t${clock} READ via ${NAMES[i]} → ${r.value}${isStale ? " (stale)" : ""}`, isStale ? "warning" : undefined,
        mode === "CP"
          ? `CP: ${NAMES[i]} asks a majority and returns the newest version, ${r.value}. Always up to date.`
          : isStale
            ? `AP: ${NAMES[i]} answers from its own copy, ${r.value}, but a newer write exists on the other side of the partition. Available, but stale.`
            : `AP: ${NAMES[i]} answers from its local copy, ${r.value}.`);
    });

  const partition = (i: number) =>
    setS((p) => push({ ...p, isolated: i, partitionTs: p.clock, flash: null }, `Network partition: ${NAMES[i]} isolated from the others.`, "warning",
      `${NAMES[i]} can no longer talk to the other two replicas. P is not optional: now choose between consistency (reject) and availability (accept, maybe stale).`));

  const heal = () =>
    setS((p) => {
      if (p.isolated === null) return p;
      const winner = p.replicas.reduce((a, b) => (b.ts > a.ts ? b : a));
      const sides = [p.replicas[p.isolated], ...p.replicas.filter((_, j) => j !== p.isolated)];
      const conflict = sides.filter((r) => r.ts > p.partitionTs);
      const lost = [...new Set(conflict.map((r) => r.value))].filter((v) => v !== winner.value);
      const replicas = p.replicas.map(() => ({ ...winner }));
      return push({ ...p, replicas, isolated: null, flash: null }, `Partition healed; all replicas converge on ${winner.value}.`, "success",
        mode === "CP"
          ? `Healed. The minority node simply copies the majority's state (${winner.value}); nothing to reconcile because it accepted no writes.`
          : lost.length
            ? `Healed. Both sides accepted writes, so they conflict. Last-writer-wins keeps ${winner.value} (newest timestamp) and silently discards ${lost.join(", ")}. Real systems may keep both (vector clocks / CRDTs).`
            : `Healed. Replicas exchange updates and converge on ${winner.value}.`);
    });

  const linkCut = (a: number, b: number) => s.isolated !== null && (a === s.isolated) !== (b === s.isolated);
  const top = latest(s);

  return (
    <VizFrame
      title="CAP theorem: partitions force a choice"
      description="Three replicas of one key x. During a network partition, choose consistency (CP) or availability (AP)."
      controls={<Segmented label="Behaviour during partition" value={mode} onChange={setMode} options={[{ value: "CP", label: "CP (quorum)" }, { value: "AP", label: "AP (local)" }]} />}
      footer={
        <div className="flex flex-wrap gap-2">
          <Stat label="Accepted" value={s.accepted} tone="success" />
          <Stat label="Rejected" value={s.rejected} tone={s.rejected ? "danger" : "neutral"} />
          <Stat label="Stale reads" value={s.stale} tone={s.stale ? "warning" : "neutral"} />
        </div>
      }
    >
      <div className="grid gap-4 md:grid-cols-[minmax(0,300px)_1fr]">
        <svg viewBox="0 0 300 225" className="mx-auto w-full max-w-75" role="img" aria-label={s.isolated === null ? "All replicas connected" : `${NAMES[s.isolated]} partitioned`}>
          {[[0, 1], [0, 2], [1, 2]].map(([a, b]) => (
            <line key={`${a}${b}`} x1={POS[a].x} y1={POS[a].y} x2={POS[b].x} y2={POS[b].y}
              className={linkCut(a, b) ? "stroke-danger" : "stroke-line-strong"} strokeWidth={2} strokeDasharray={linkCut(a, b) ? "5 5" : undefined} />
          ))}
          <AnimatePresence>
            {s.flash && s.flash.to.map((t) => (
              <motion.circle key={`${s.flash!.id}-${t}`} r={5} className="fill-accent"
                initial={{ cx: POS[s.flash!.from].x, cy: POS[s.flash!.from].y, opacity: 1 }}
                animate={reduce ? { opacity: 0 } : { cx: POS[t].x, cy: POS[t].y, opacity: [1, 1, 0] }}
                transition={{ duration: reduce ? 0.01 : 0.3 }} />
            ))}
          </AnimatePresence>
          {s.replicas.map((r, i) => (
            <g key={i}>
              <circle cx={POS[i].x} cy={POS[i].y} r={30} strokeWidth={2}
                className={cn(s.isolated === i ? "fill-warning-soft stroke-warning" : "fill-surface stroke-accent")} />
              <text x={POS[i].x} y={POS[i].y - 6} textAnchor="middle" className="fill-fg text-[11px] font-semibold">{NAMES[i]}</text>
              <text x={POS[i].x} y={POS[i].y + 10} textAnchor="middle" className={cn("font-mono text-[11px]", r.ts < top ? "fill-warning" : "fill-success")}>x={r.value}</text>
            </g>
          ))}
        </svg>

        <div className="space-y-3">
          <div className="space-y-1.5">
            {NAMES.map((n, i) => (
              <div key={n} className="flex flex-wrap items-center gap-1.5">
                <span className="w-7 font-mono text-xs text-fg">{n}</span>
                <VizButton onClick={() => write(i)} aria-label={`Write through ${n}`}>Write</VizButton>
                <VizButton onClick={() => read(i)} aria-label={`Read through ${n}`}>Read</VizButton>
                <span className={cn("font-mono text-[11px]", s.replicas[i].ts < top ? "text-warning" : "text-muted")}>ts={s.replicas[i].ts}</span>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {s.isolated === null
              ? NAMES.map((n, i) => <VizButton key={n} onClick={() => partition(i)}>Isolate {n}</VizButton>)
              : <VizButton variant="primary" onClick={heal}>Heal partition</VizButton>}
            <VizButton onClick={() => setS(initial())}>Reset</VizButton>
          </div>
          <EventLog items={s.log} />
        </div>
      </div>
      <StepNote>{s.note}</StepNote>
    </VizFrame>
  );
}
