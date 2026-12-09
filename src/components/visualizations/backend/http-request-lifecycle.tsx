"use client";

import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { Segmented, StepControls, StepNote, VizFrame, useStepper } from "../viz-kit";
import { Slider, Toggle } from "./_shared";

type Actor = 0 | 1 | 2; // client, DNS resolver, server
type PhaseId = "idle" | "dns" | "tcp" | "tls" | "req" | "server" | "res" | "keep";

interface Msg {
  from: Actor;
  to: Actor;
  label: string;
}

interface Step {
  phase: PhaseId;
  title: string;
  ms: number;
  msgs: Msg[];
  note: string;
}

const ACTORS = ["Client", "DNS", "Server"];
const X = [40, 180, 320];
const SERVER_MS = 60;

const BAR: Record<PhaseId, string> = {
  idle: "bg-surface-3",
  dns: "bg-teal/70",
  tcp: "bg-warning/70",
  tls: "bg-accent/50",
  req: "bg-success/70",
  server: "bg-fg-2/40",
  res: "bg-accent/80",
  keep: "bg-surface-3",
};

function build(reuse: boolean, tls13: boolean, dnsCached: boolean, rtt: number): Step[] {
  const half = Math.round(rtt / 2);
  const steps: Step[] = [
    {
      phase: "idle",
      title: "fetch()",
      ms: 0,
      msgs: [],
      note: reuse
        ? "fetch('https://api.shop.dev/orders') again. The client already holds an open, authenticated connection to this origin in its pool."
        : "fetch('https://api.shop.dev/orders'). The client has no connection to this host yet, so it must set one up first.",
    },
  ];
  if (!reuse) {
    steps.push(
      dnsCached
        ? {
            phase: "dns",
            title: "DNS (cached)",
            ms: 0,
            msgs: [],
            note: "DNS: the hostname is in the OS cache (still within its TTL), so no network lookup is needed.",
          }
        : {
            phase: "dns",
            title: "DNS lookup",
            ms: 30,
            msgs: [
              { from: 0, to: 1, label: "A? api.shop.dev" },
              { from: 1, to: 0, label: "203.0.113.10 (TTL 300)" },
            ],
            note: "DNS: the resolver turns api.shop.dev into an IP address. Usually one UDP round trip to a nearby resolver, more on a cache miss up the hierarchy.",
          },
      {
        phase: "tcp",
        title: "TCP handshake",
        ms: rtt,
        msgs: [
          { from: 0, to: 2, label: "SYN" },
          { from: 2, to: 0, label: "SYN-ACK" },
          { from: 0, to: 2, label: "ACK" },
        ],
        note: `TCP three-way handshake to port 443: one full round trip (${rtt} ms) before any data can be sent. The final ACK travels with the next packet.`,
      },
      tls13
        ? {
            phase: "tls",
            title: "TLS 1.3",
            ms: rtt,
            msgs: [
              { from: 0, to: 2, label: "ClientHello + key share" },
              { from: 2, to: 0, label: "ServerHello, Cert, Finished" },
            ],
            note: "TLS 1.3: the client guesses the key exchange in its first message, so one round trip agrees keys and verifies the certificate. The client's Finished rides along with the request.",
          }
        : {
            phase: "tls",
            title: "TLS 1.2",
            ms: rtt * 2,
            msgs: [
              { from: 0, to: 2, label: "ClientHello" },
              { from: 2, to: 0, label: "ServerHello, Cert, Done" },
              { from: 0, to: 2, label: "KeyExchange, Finished" },
              { from: 2, to: 0, label: "ChangeCipherSpec, Finished" },
            ],
            note: "TLS 1.2 needs two round trips: negotiate cipher and certificate first, then exchange keys. That is why TLS 1.3 is noticeably faster on high-latency links.",
          },
    );
  }
  steps.push(
    {
      phase: "req",
      title: "Send request",
      ms: half,
      msgs: [{ from: 0, to: 2, label: "GET /orders (encrypted)" }],
      note: `The HTTP request (method, path, headers like Host and Authorization) travels to the server: half a round trip (${half} ms).`,
    },
    {
      phase: "server",
      title: "Server work",
      ms: SERVER_MS,
      msgs: [],
      note: `The server routes the request, runs middleware and the handler, queries the database: ${SERVER_MS} ms. Time to first byte = everything so far plus the first response byte's trip back.`,
    },
    {
      phase: "res",
      title: "Response",
      ms: half + 15,
      msgs: [{ from: 2, to: 0, label: "200 OK, 12 KB JSON" }],
      note: "The status line, headers and body stream back. Small bodies fit in a few TCP packets; large ones are limited by bandwidth and congestion window.",
    },
    {
      phase: "keep",
      title: "Keep-alive",
      ms: 0,
      msgs: [],
      note: reuse
        ? "Done with no DNS, TCP or TLS cost at all. Reusing connections is why keep-alive, HTTP/2 multiplexing and connection pools matter."
        : "Connection: keep-alive (default in HTTP/1.1). The socket returns to the pool so the next request to this origin can skip DNS, TCP and TLS. Switch to 'Reuse connection' to compare.",
    },
  );
  return steps;
}

function Arrow({ m, row, current }: { m: Msg; row: number; current: boolean }) {
  const reduce = useReducedMotion();
  const y1 = 34 + row * 26;
  const y2 = y1 + 14;
  const x1 = X[m.from];
  const x2 = X[m.to];
  const dir = Math.sign(x2 - x1);
  return (
    <g className={current ? "text-accent" : "text-muted"}>
      <motion.line
        x1={x1}
        y1={y1}
        x2={x2 - dir * 4}
        y2={y2}
        stroke="currentColor"
        strokeWidth={current ? 1.6 : 1}
        initial={reduce || !current ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.3 }}
      />
      <polygon points={`${x2},${y2} ${x2 - dir * 7},${y2 - 4} ${x2 - dir * 6},${y2 + 3}`} fill="currentColor" />
      <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 3} textAnchor="middle" fontSize={9} className={current ? "fill-fg" : "fill-muted"}>
        {m.label}
      </text>
    </g>
  );
}

export default function HttpRequestLifecycle() {
  const [mode, setMode] = useState<"new" | "reuse">("new");
  const [tls, setTls] = useState<"1.3" | "1.2">("1.3");
  const [dnsCached, setDnsCached] = useState(false);
  const [rtt, setRtt] = useState(80);
  const steps = useMemo(() => build(mode === "reuse", tls === "1.3", dnsCached, rtt), [mode, tls, dnsCached, rtt]);
  const stepper = useStepper(steps.length, 1300);
  const cur = Math.min(stepper.step, steps.length - 1);
  const choose =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v);
      stepper.reset();
    };
  const controls = (
    <>
      <Segmented
        label="Connection"
        value={mode}
        onChange={choose(setMode)}
        options={[
          { value: "new", label: "New connection" },
          { value: "reuse", label: "Reuse connection" },
        ]}
      />
      <Segmented
        label="TLS version"
        value={tls}
        onChange={choose(setTls)}
        options={[
          { value: "1.3", label: "TLS 1.3" },
          { value: "1.2", label: "TLS 1.2" },
        ]}
      />
      <Toggle label="DNS cached" tone="accent" checked={dnsCached} onChange={choose(setDnsCached)} />
      <div className="w-44">
        <Slider label="Round-trip time" value={rtt} min={20} max={200} step={10} unit=" ms" onChange={setRtt} />
      </div>
    </>
  );
  const total = steps.reduce((a, s) => a + s.ms, 0);
  const starts = steps.map((_, i) => steps.slice(0, i).reduce((a, s) => a + s.ms, 0));
  const elapsed = starts[cur] + steps[cur].ms;

  const rows: { m: Msg; step: number }[] = [];
  steps.forEach((s, i) => {
    s.msgs.forEach((m) => rows.push({ m, step: i }));
    if (s.phase === "server") rows.push({ m: { from: 2, to: 2, label: "" }, step: i });
  });
  const height = 44 + rows.length * 26;

  return (
    <VizFrame
      title="HTTP request lifecycle"
      description="What happens between fetch() and the response: DNS, TCP, TLS, request, server work, response, keep-alive."
      controls={<StepControls stepper={stepper} />}
      footer={
        <span>
          Total: <span className="font-mono text-fg">{total} ms</span> at {rtt} ms RTT. Handshakes cost round trips, so latency, not
          bandwidth, dominates small requests.
        </span>
      }
    >
      <div className="mb-4 flex flex-wrap items-end gap-3">{controls}</div>
      <div className="grid gap-4 md:grid-cols-[1.2fr_1fr]">
        <svg viewBox={`0 0 360 ${height}`} className="w-full min-w-0" role="img" aria-label="Sequence diagram of network messages">
          {ACTORS.map((a, i) => (
            <g key={a}>
              <text x={X[i]} y={14} textAnchor="middle" fontSize={10} fontWeight={600} className="fill-fg-2">
                {a}
              </text>
              <line x1={X[i]} y1={22} x2={X[i]} y2={height - 6} className="stroke-line-strong" strokeDasharray="3 3" />
            </g>
          ))}
          {rows.map((r, i) =>
            r.step > cur ? null : r.m.from === r.m.to ? (
              <g key={i}>
                <rect
                  x={X[2] - 30}
                  y={30 + i * 26}
                  width={60}
                  height={20}
                  rx={4}
                  className={r.step === cur ? "fill-accent-soft stroke-accent" : "fill-surface-2 stroke-line"}
                />
                <text x={X[2]} y={43 + i * 26} textAnchor="middle" fontSize={9} className="fill-fg-2">
                  handler {SERVER_MS} ms
                </text>
              </g>
            ) : (
              <Arrow key={i} m={r.m} row={i} current={r.step === cur} />
            ),
          )}
        </svg>
        <div className="min-w-0">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted">Timing waterfall</p>
          <ol className="flex flex-col gap-1.5">
            {steps.map((s, i) => (
              <li key={i} className={cn("grid grid-cols-[6.5rem_1fr_3rem] items-center gap-2 text-[11px]", i > cur && "opacity-40")}>
                <button
                  type="button"
                  onClick={() => stepper.goTo(i)}
                  className={cn("truncate text-left hover:text-fg", i === cur ? "font-semibold text-fg" : "text-fg-2")}
                >
                  {s.title}
                </button>
                <span className="relative h-2.5 rounded-sm bg-surface-2">
                  {s.ms > 0 && total > 0 && (
                    <span
                      className={cn("absolute inset-y-0 rounded-sm", BAR[s.phase])}
                      style={{ left: `${(starts[i] / total) * 100}%`, width: `${Math.max((s.ms / total) * 100, 1)}%` }}
                    />
                  )}
                </span>
                <span className="text-right font-mono tabular-nums text-muted">{s.ms} ms</span>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-xs text-fg-2">
            Elapsed: <span className="font-mono text-fg">{elapsed} ms</span> / {total} ms
          </p>
        </div>
      </div>
      <StepNote>{steps[cur].note}</StepNote>
    </VizFrame>
  );
}
