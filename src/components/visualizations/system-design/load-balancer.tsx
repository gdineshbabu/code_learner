"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { VizButton, VizFrame, Segmented, StepNote } from "../viz-kit";
import { Badge, Stat, fnv1a, mulberry32 } from "./_shared";
import { cn } from "@/lib/utils";

type Algo = "rr" | "lc" | "wrr" | "iphash";
const ALGOS: { value: Algo; label: string }[] = [
  { value: "rr", label: "Round robin" },
  { value: "lc", label: "Least conn" },
  { value: "wrr", label: "Weighted" },
  { value: "iphash", label: "IP hash" },
];
const CLIENTS = ["10.0.0.11", "10.0.0.27", "10.0.0.42", "10.0.0.58"];
const HEALTH_EVERY = 3;

interface Server {
  name: string;
  weight: number;
  up: boolean; // reality
  healthy: boolean; // what the LB believes (updated by health checks)
  conns: { id: number; until: number }[];
  handled: number;
}
interface State {
  clock: number;
  servers: Server[];
  rr: number;
  swrr: number[];
  nextId: number;
  failed: number;
  note: string;
  lastServer: number | null;
  lastId: number;
}

const initial = (): State => ({
  clock: 0,
  servers: [3, 2, 1, 1].map((weight, i) => ({ name: `S${i + 1}`, weight, up: true, healthy: true, conns: [], handled: 0 })),
  rr: 0,
  swrr: [0, 0, 0, 0],
  nextId: 1,
  failed: 0,
  note: "Click a client to send one request, or send a burst. Each request holds a connection for 1–4 ticks.",
  lastServer: null,
  lastId: 0,
});

function tick(s: State): State {
  const clock = s.clock + 1;
  let note = "";
  const servers = s.servers.map((sv) => {
    const conns = sv.conns.filter((c) => c.until > clock);
    if (clock % HEALTH_EVERY === 0 && sv.healthy !== sv.up) {
      note += `Health check at t=${clock}: ${sv.name} is now ${sv.up ? "healthy, back in the pool" : "unhealthy, removed from the pool"}. `;
      return { ...sv, conns, healthy: sv.up };
    }
    return { ...sv, conns };
  });
  return { ...s, clock, servers, note: note || s.note };
}

function route(s: State, client: number, algo: Algo): State {
  const pool = s.servers.map((sv, i) => (sv.healthy ? i : -1)).filter((i) => i >= 0);
  const id = s.nextId;
  if (pool.length === 0) return { ...s, nextId: id + 1, failed: s.failed + 1, lastServer: null, lastId: id, note: `req #${id}: no healthy servers, the LB returns 503.` };
  let pick = pool[0];
  let rr = s.rr;
  let swrr = s.swrr;
  let why = "";
  if (algo === "rr") {
    for (let k = 0; k < s.servers.length; k++) {
      const i = (s.rr + k) % s.servers.length;
      if (s.servers[i].healthy) { pick = i; break; }
    }
    rr = (pick + 1) % s.servers.length;
    why = `round robin takes the next server in order (pointer now at ${s.servers[rr].name}).`;
  } else if (algo === "lc") {
    pick = pool.reduce((best, i) => (s.servers[i].conns.length < s.servers[best].conns.length ? i : best), pool[0]);
    why = `least connections picks the server with the fewest open connections (${s.servers[pick].conns.length}).`;
  } else if (algo === "wrr") {
    const total = pool.reduce((a, i) => a + s.servers[i].weight, 0);
    swrr = s.swrr.map((c, i) => (s.servers[i].healthy ? c + s.servers[i].weight : c));
    pick = pool.reduce((best, i) => (swrr[i] > swrr[best] ? i : best), pool[0]);
    const scores = pool.map((i) => `${s.servers[i].name}=${swrr[i]}`).join(" ");
    swrr = swrr.map((c, i) => (i === pick ? c - total : c));
    why = `smooth weighted RR adds each weight to a running score (${scores}), picks the highest, then subtracts the total weight ${total}.`;
  } else {
    const h = fnv1a(CLIENTS[client]);
    pick = pool[h % pool.length];
    why = `hash(${CLIENTS[client]}) = ${h} mod ${pool.length} healthy = ${h % pool.length}, so this client sticks to ${s.servers[pick].name} until the pool changes.`;
  }
  const rng = mulberry32(id * 7919);
  const duration = 1 + Math.floor(rng() * 4);
  const target = s.servers[pick];
  if (!target.up) {
    return { ...s, rr, swrr, nextId: id + 1, failed: s.failed + 1, lastServer: pick, lastId: id, note: `req #${id} → ${target.name}: ${why} But ${target.name} is actually down and the next health check hasn't run yet, so the request fails (502).` };
  }
  const servers = s.servers.map((sv, i) => (i === pick ? { ...sv, conns: [...sv.conns, { id, until: s.clock + duration }], handled: sv.handled + 1 } : sv));
  return { ...s, servers, rr, swrr, nextId: id + 1, lastServer: pick, lastId: id, note: `req #${id} from ${CLIENTS[client]} → ${target.name}: ${why}` };
}

export default function LoadBalancer() {
  const reduce = useReducedMotion();
  const [algo, setAlgo] = useState<Algo>("rr");
  const [s, setS] = useState<State>(initial);

  const send = (client: number) => setS((p) => route(tick(p), client, algo));
  const burst = () =>
    setS((p) => {
      let n = tick(p);
      const rng = mulberry32(p.nextId * 31 + 5);
      for (let k = 0; k < 8; k++) n = route(n, Math.floor(rng() * CLIENTS.length), algo);
      return { ...n, note: `Burst of 8 requests at t=${n.clock}. Last one: ${n.note}` };
    });
  const toggleServer = (i: number) =>
    setS((p) => ({
      ...p,
      servers: p.servers.map((sv, j) => (j === i ? { ...sv, up: !sv.up, conns: sv.up ? [] : sv.conns } : sv)),
      note: `${p.servers[i].name} ${p.servers[i].up ? "crashed (its open connections dropped). The LB won't notice until the next health check" : "restarted. It rejoins the pool at the next health check"} (every ${HEALTH_EVERY} ticks).`,
    }));

  const total = s.servers.reduce((a, sv) => a + sv.handled, 0);

  return (
    <VizFrame
      title="Load balancer"
      description="Clients → load balancer → server pool, with periodic health checks."
      controls={
        <Segmented
          label="Balancing algorithm"
          value={algo}
          onChange={(v) => {
            setAlgo(v);
            setS((p) => ({ ...p, note: `Switched to ${ALGOS.find((a) => a.value === v)?.label}.` }));
          }}
          options={ALGOS}
        />
      }
      footer={
        <div className="flex flex-wrap gap-2">
          <Stat label="Clock" value={`t=${s.clock}`} />
          <Stat label="Served" value={total} tone="success" />
          <Stat label="Failed" value={s.failed} tone={s.failed ? "danger" : "neutral"} />
          <Stat label="Next health check" value={`t=${Math.ceil((s.clock + 1) / HEALTH_EVERY) * HEALTH_EVERY}`} tone="teal" />
        </div>
      }
    >
      <div className="grid gap-4 md:grid-cols-[1fr_auto_1.6fr] md:items-center">
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Clients</p>
          <div className="grid grid-cols-2 gap-1.5 md:grid-cols-1">
            {CLIENTS.map((ip, i) => (
              <VizButton key={ip} onClick={() => send(i)} aria-label={`Send request from ${ip}`} className="justify-start font-mono">
                {ip}
              </VizButton>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            <VizButton variant="primary" onClick={burst}>Burst ×8</VizButton>
            <VizButton onClick={() => setS(tick)}>Advance tick</VizButton>
            <VizButton onClick={() => setS(initial())}>Reset</VizButton>
          </div>
        </div>

        <div className="flex items-center justify-center">
          <div className="rounded-lg border border-accent/40 bg-accent-soft px-4 py-3 text-center">
            <p className="text-xs font-semibold text-accent">Load balancer</p>
            <p className="mt-0.5 font-mono text-[10px] text-fg-2">
              {algo === "rr" && `next → ${s.servers[s.rr].name}`}
              {algo === "lc" && "min(open conns)"}
              {algo === "wrr" && `scores ${s.swrr.join(" / ")}`}
              {algo === "iphash" && "hash(ip) mod pool"}
            </p>
          </div>
        </div>

        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {s.servers.map((sv, i) => (
            <li
              key={sv.name}
              className={cn(
                "rounded-lg border p-2.5 transition-colors duration-200",
                !sv.up ? "border-danger/40 bg-danger-soft/50" : s.lastServer === i ? "border-accent bg-surface" : "border-line bg-surface-2/50",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-fg">{sv.name}</span>
                <span className="flex gap-1">
                  {algo === "wrr" && <Badge>w={sv.weight}</Badge>}
                  <Badge tone={sv.healthy ? "success" : "danger"}>{sv.healthy ? "in pool" : "out"}</Badge>
                </span>
              </div>
              <div className="mt-2 flex min-h-4 flex-wrap gap-1" aria-label={`${sv.conns.length} open connections`}>
                <AnimatePresence initial={false}>
                  {sv.conns.map((c) => (
                    <motion.span
                      key={c.id}
                      initial={reduce ? false : { scale: 0 }}
                      animate={{ scale: 1 }}
                      exit={reduce ? { opacity: 0 } : { scale: 0 }}
                      transition={{ duration: 0.18 }}
                      className="size-3 rounded-full bg-accent"
                      title={`req #${c.id} until t=${c.until}`}
                    />
                  ))}
                </AnimatePresence>
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] text-muted">
                <span className="font-mono">open {sv.conns.length} · total {sv.handled}</span>
                <button
                  type="button"
                  onClick={() => toggleServer(i)}
                  className={cn("rounded border px-1.5 py-0.5 text-[10px] font-medium", sv.up ? "border-line text-fg-2 hover:border-danger hover:text-danger" : "border-success/40 text-success")}
                >
                  {sv.up ? "Take down" : "Bring up"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <StepNote>{s.note}</StepNote>
    </VizFrame>
  );
}
