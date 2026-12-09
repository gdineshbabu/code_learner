"use client";

import { useState } from "react";
import { Segmented, StepControls, StepNote, VizButton, VizFrame, useStepper } from "../viz-kit";
import { cn } from "@/lib/utils";
import { Pill, SvgEdge, SvgNode, SvgRegion, type Tone } from "./_shared";

type Az = "a" | "b";
type InstState = "ok" | "down" | "out" | "launching";
interface Inst {
  id: string;
  az: Az;
  slot: [number, number];
  state: InstState;
}
interface Snap {
  t: string;
  note: string;
  azDown: boolean;
  inst: Inst[];
  rds: Az | null;
  standby: Az | null;
  cache: Az | null;
}

const SLOTS: Record<string, [number, number]> = {
  a1: [95, 180],
  a2: [225, 180],
  b1: [405, 180],
  b2: [535, 180],
  b3: [405, 222],
  b4: [535, 222],
};
const mk = (states: Partial<Record<string, InstState>>): Inst[] =>
  Object.entries(states).map(([id, state]) => ({ id, az: id[0] as Az, slot: SLOTS[id], state: state! }));

const HEALTHY: Snap = {
  t: "steady state",
  note: "Desired capacity 4, spread across two AZs. The ALB round-robins across all registered healthy targets.",
  azDown: false,
  inst: mk({ a1: "ok", a2: "ok", b1: "ok", b2: "ok" }),
  rds: "a",
  standby: "b",
  cache: "a",
};

const OUTAGE: Snap[] = [
  HEALTHY,
  { t: "T+0s", note: "AZ-a loses power. a1/a2, the RDS primary and the Redis primary go dark. Health checks have not failed yet, so the ALB still sends some requests to a1/a2: those return 502.", azDown: true, inst: mk({ a1: "down", a2: "down", b1: "ok", b2: "ok" }), rds: null, standby: "b", cache: null },
  { t: "T+30s", note: "Target health checks (e.g. 10s interval, 3 failures) mark a1/a2 unhealthy; the ALB stops routing to them. ElastiCache promotes the replica in AZ-b. RDS failover is still in progress, so cache misses fail.", azDown: true, inst: mk({ a1: "out", a2: "out", b1: "ok", b2: "ok" }), rds: null, standby: "b", cache: "b" },
  { t: "T+90s", note: "RDS Multi-AZ promotes the synchronous standby in AZ-b and flips the endpoint's DNS record. No data is lost because replication was synchronous. Apps reconnect to the same hostname.", azDown: true, inst: mk({ a1: "out", a2: "out", b1: "ok", b2: "ok" }), rds: "b", standby: null, cache: "b" },
  { t: "T+3m", note: "The Auto Scaling group replaces the unhealthy instances. With AZ-a unavailable it launches them in AZ-b to get back to desired capacity 4.", azDown: true, inst: mk({ b1: "ok", b2: "ok", b3: "launching", b4: "launching" }), rds: "b", standby: null, cache: "b" },
  { t: "T+6m", note: "b3/b4 pass health checks and register with the ALB. Full capacity is back, all in one AZ. The database is running without a standby until AZ-a returns.", azDown: true, inst: mk({ b1: "ok", b2: "ok", b3: "ok", b4: "ok" }), rds: "b", standby: null, cache: "b" },
  { t: "recovery", note: "AZ-a returns. ASG rebalancing moves capacity back across AZs, and RDS builds a new standby in AZ-a. The primary stays in AZ-b: no failback is needed.", azDown: false, inst: mk({ a1: "ok", a2: "ok", b1: "ok", b2: "ok" }), rds: "b", standby: "a", cache: "b" },
];

type Req = "static" | "hit" | "miss";
const P = {
  users: [50, 36] as [number, number],
  r53: [165, 36] as [number, number],
  cf: [300, 36] as [number, number],
  s3: [440, 36] as [number, number],
  alb: [320, 112] as [number, number],
  cacheA: [95, 280] as [number, number],
  rdsA: [225, 280] as [number, number],
  cacheB: [405, 280] as [number, number],
  rdsB: [535, 280] as [number, number],
};

interface Outcome {
  path: [number, number][];
  status: "ok" | "error";
  text: string;
  inst?: string;
}

function route(s: Snap, req: Req, n: number): Outcome {
  const edge: [number, number][] = [P.users, P.r53, P.cf];
  if (req === "static") return { path: [...edge, P.s3], status: "ok", text: "Route 53 resolves to the nearest CloudFront edge, which serves the cached asset. Origin (S3) is only hit on an edge miss. AZ failures don't matter here." };
  const targets = s.inst.filter((i) => i.state === "ok" || i.state === "down");
  const inst = targets[n % targets.length];
  const path = [...edge, P.alb, inst.slot];
  if (inst.state === "down") return { path, status: "error", inst: inst.id, text: `ALB forwarded to ${inst.id}, which is dead but not yet marked unhealthy: 502 Bad Gateway.` };
  const cache = s.cache === "a" ? P.cacheA : s.cache === "b" ? P.cacheB : null;
  const db = s.rds === "a" ? P.rdsA : s.rds === "b" ? P.rdsB : null;
  if (req === "hit" && cache) return { path: [...path, cache], status: "ok", inst: inst.id, text: `${inst.id} finds the page data in Redis (sub-ms) and responds without touching the database.` };
  const prefix = req === "hit" ? "Redis is unreachable during its failover, so the app falls back to the database. " : "Cache miss: ";
  if (!db) return { path: cache ? [...path, cache] : path, status: "error", inst: inst.id, text: `${prefix}The RDS endpoint has no primary while failover runs: 500 until it completes.` };
  return { path: cache ? [...path, cache, db] : [...path, db], status: "ok", inst: inst.id, text: `${prefix}${inst.id} reads from the RDS primary in AZ-${s.rds}${cache ? " and writes the result into Redis (cache-aside)" : ""}.` };
}

export default function AwsArchitecture() {
  const [mode, setMode] = useState<"normal" | "outage">("normal");
  const [req, setReq] = useState<Req>("miss");
  const [sent, setSent] = useState(0);
  const [results, setResults] = useState<{ n: number; ok: boolean; inst?: string }[]>([]);
  const stepper = useStepper(OUTAGE.length, 2200);
  const snap = mode === "normal" ? HEALTHY : OUTAGE[stepper.step];
  const out = route(snap, req, sent);

  const send = () => {
    const r = route(snap, req, sent);
    setSent((s) => s + 1);
    setResults((rs) => [{ n: sent + 1, ok: r.status === "ok", inst: r.inst }, ...rs].slice(0, 10));
  };
  const instTone = (st: InstState): Tone => (st === "ok" ? "ok" : st === "down" ? "bad" : st === "launching" ? "warn" : "off");
  const dbTone = (az: Az): Tone => (snap.rds === az ? "ok" : snap.standby === az ? "default" : "off");
  const segs = out.path.slice(1).map((p, i) => [out.path[i], p] as const);

  return (
    <VizFrame
      title="Highly available web architecture"
      description="Route 53 → CloudFront → ALB → Auto Scaling group across two AZs → ElastiCache + RDS Multi-AZ."
      controls={
        <Segmented
          label="Scenario"
          value={mode}
          onChange={(m) => {
            setMode(m);
            stepper.reset();
            setResults([]);
          }}
          options={[
            { value: "normal", label: "Healthy" },
            { value: "outage", label: "AZ-a failure" },
          ]}
        />
      }
      footer="Multi-AZ is about surviving a data-centre loss: stateless instances behind health checks, a synchronous DB standby, and an ASG that restores capacity."
    >
      <div className="mb-3 flex flex-wrap items-center gap-3">
        {mode === "outage" && <StepControls stepper={stepper} label="Failure timeline" />}
        <div className="max-w-full overflow-x-auto">
          <Segmented
            label="Request type"
            value={req}
            onChange={setReq}
            options={[
              { value: "static", label: "Static asset" },
              { value: "hit", label: "Page, cache hit" },
              { value: "miss", label: "Page, cache miss" },
            ]}
          />
        </div>
        <VizButton variant="primary" onClick={send}>
          Send request
        </VizButton>
      </div>
      <svg viewBox="0 0 640 316" className="w-full" role="img" aria-label={`Architecture at ${snap.t}; next request ${out.status === "ok" ? "succeeds" : "fails"}`}>
        <SvgRegion x={14} y={86} w={612} h={226} label="Region · VPC" dashed={false} />
        <SvgRegion x={22} y={140} w={292} h={166} label={snap.azDown ? "AZ-a · unavailable" : "AZ-a"} tone={snap.azDown ? "bad" : "default"} />
        <SvgRegion x={326} y={140} w={292} h={166} label="AZ-b" />
        <SvgEdge from={P.users} to={P.r53} />
        <SvgEdge from={P.r53} to={P.cf} />
        <SvgEdge from={P.cf} to={P.s3} />
        <SvgEdge from={P.cf} to={P.alb} />
        {snap.inst
          .filter((i) => i.state === "ok" || i.state === "down")
          .map((i) => (
            <SvgEdge key={i.id} from={P.alb} to={i.slot} />
          ))}
        {segs.map(([a, b], i) => (
          <SvgEdge key={i} from={a} to={b} active bad={out.status === "error" && i === segs.length - 1} />
        ))}
        {snap.standby && snap.rds && (
          <line x1={P.rdsA[0] + 42} y1={P.rdsA[1]} x2={P.rdsB[0] - 42} y2={P.rdsB[1]} strokeDasharray="2 3" className="stroke-teal" />
        )}
        <SvgNode x={P.users[0]} y={P.users[1]} w={70} label="Users" />
        <SvgNode x={P.r53[0]} y={P.r53[1]} label="Route 53" sub="DNS" />
        <SvgNode x={P.cf[0]} y={P.cf[1]} label="CloudFront" sub="edge cache" tone={req === "static" ? "ok" : "default"} />
        <SvgNode x={P.s3[0]} y={P.s3[1]} label="S3 origin" sub="static files" />
        <SvgNode x={P.alb[0]} y={P.alb[1]} w={150} label="Application LB" sub={`${snap.inst.filter((i) => i.state === "ok" || i.state === "down").length} registered targets`} />
        <text x={320} y={160} textAnchor="middle" className="fill-muted text-[8.5px] uppercase tracking-wide">
          Auto Scaling group · desired 4
        </text>
        {snap.inst.map((i) => (
          <SvgNode key={i.id} x={i.slot[0]} y={i.slot[1]} w={78} h={30} label={i.id} sub={i.state === "out" ? "deregistered" : i.state} tone={i.id === out.inst ? (out.status === "ok" ? "active" : "bad") : instTone(i.state)} />
        ))}
        <SvgNode x={P.cacheA[0]} y={P.cacheA[1]} label="Redis" sub={snap.cache === "a" ? "primary" : snap.azDown ? "down" : "replica"} tone={snap.cache === "a" ? "ok" : snap.azDown ? "off" : "default"} />
        <SvgNode x={P.cacheB[0]} y={P.cacheB[1]} label="Redis" sub={snap.cache === "b" ? "primary" : "replica"} tone={snap.cache === "b" ? "ok" : "default"} />
        <SvgNode x={P.rdsA[0]} y={P.rdsA[1]} label="RDS" sub={snap.rds === "a" ? "primary" : snap.standby === "a" ? "standby" : "down"} tone={dbTone("a")} />
        <SvgNode x={P.rdsB[0]} y={P.rdsB[1]} label="RDS" sub={snap.rds === "b" ? "primary" : snap.standby === "b" ? "standby" : "promoting…"} tone={snap.rds === null ? "warn" : dbTone("b")} />
      </svg>
      <div className="mt-2 flex flex-wrap items-center gap-1.5" aria-label="Recent request results">
        <span className="text-[11px] text-muted">Sent:</span>
        {results.length === 0 && <span className="text-[11px] text-muted">none yet</span>}
        {results.map((r) => (
          <Pill key={r.n} tone={r.ok ? "ok" : "bad"}>
            #{r.n} {r.inst ?? "edge"} {r.ok ? "200" : "5xx"}
          </Pill>
        ))}
      </div>
      <StepNote>
        {mode === "outage" && <span className="font-semibold text-fg">{snap.t}: </span>}
        {mode === "outage" && <span>{snap.note} </span>}
        <span className={cn(out.status === "error" && "text-danger")}>Next request: {out.text}</span>
      </StepNote>
    </VizFrame>
  );
}
