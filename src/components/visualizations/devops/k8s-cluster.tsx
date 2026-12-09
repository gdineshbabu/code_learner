"use client";

import { useEffect, useReducer } from "react";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "motion/react";
import { Minus, Pause, Play, Plus, Send, StepForward } from "lucide-react";
import { StepNote, VizButton, VizFrame } from "../viz-kit";
import { cn } from "@/lib/utils";
import { OpLog, type Tone, Pill } from "./_shared";

type Phase = "Pending" | "Creating" | "Running" | "Terminating";
interface Pod { id: string; node: string | null; phase: Phase }
interface Node { id: string; ready: boolean; capacity: number }
interface Cluster {
  nodes: Node[];
  pods: Pod[];
  replicas: number;
  counter: number;
  rr: number;
  hit: string | null;
  events: string[];
  note: string;
}

type Action =
  | { type: "tick" }
  | { type: "scale"; by: number }
  | { type: "killPod"; id: string }
  | { type: "toggleNode"; id: string }
  | { type: "request" };

const podName = (n: number) => `web-${((n * 7919 + 1291) % 46656).toString(36).padStart(3, "0")}`;

function init(): Cluster {
  const base: Cluster = {
    nodes: [{ id: "node-a", ready: true, capacity: 3 }, { id: "node-b", ready: true, capacity: 3 }, { id: "node-c", ready: true, capacity: 2 }],
    pods: [], replicas: 3, counter: 0, rr: 0, hit: null, events: [], note: "",
  };
  const pods: Pod[] = ["node-a", "node-b", "node-c"].map((node, i) => ({ id: podName(i + 1), node, phase: "Running" }));
  return { ...base, pods, counter: 3, events: ["deployment.apps/web created (replicas: 3)"], note: "A Deployment wants 3 replicas of web. Change replicas, kill a pod, or take a node down and let the controllers reconcile." };
}

const load = (c: Cluster, node: string) => c.pods.filter((p) => p.node === node && p.phase !== "Terminating").length;

/** One control-loop iteration: kubelet progress, ReplicaSet controller, then scheduler. */
function tick(c: Cluster): Cluster {
  const events: string[] = [];
  const down = new Set(c.nodes.filter((n) => !n.ready).map((n) => n.id));
  let pods = c.pods.filter((p) => p.phase !== "Terminating");
  // Pods on a NotReady node are evicted (marked for deletion).
  pods = pods.map((p) => {
    if (p.node && down.has(p.node)) { events.push(`evicted ${p.id} from ${p.node} (node NotReady)`); return { ...p, phase: "Terminating" as Phase }; }
    if (p.phase === "Creating") { events.push(`${p.id} Running and Ready on ${p.node}`); return { ...p, phase: "Running" as Phase }; }
    return p;
  });
  // ReplicaSet: compare actual vs desired.
  const alive = pods.filter((p) => p.phase !== "Terminating");
  let counter = c.counter;
  if (alive.length < c.replicas) {
    for (let i = alive.length; i < c.replicas; i++) {
      counter += 1;
      pods.push({ id: podName(counter), node: null, phase: "Pending" });
      events.push(`ReplicaSet created ${podName(counter)} (${i + 1}/${c.replicas})`);
    }
  } else if (alive.length > c.replicas) {
    // Delete unscheduled / not-ready pods first, then newest.
    const rank = (p: Pod) => (p.phase === "Pending" ? 0 : p.phase === "Creating" ? 1 : 2);
    const victims = new Set([...alive].sort((a, b) => rank(a) - rank(b) || b.id.localeCompare(a.id)).slice(0, alive.length - c.replicas).map((p) => p.id));
    pods = pods.map((p) => (victims.has(p.id) ? (events.push(`ReplicaSet scaling down: deleting ${p.id}`), { ...p, phase: "Terminating" as Phase }) : p));
  }
  // Scheduler: least-loaded Ready node with free capacity.
  let next: Cluster = { ...c, pods, counter };
  pods = pods.map((p) => {
    if (p.phase !== "Pending") return p;
    const fit = next.nodes.filter((n) => n.ready && load(next, n.id) < n.capacity).sort((a, b) => load(next, a.id) - load(next, b.id) || a.id.localeCompare(b.id))[0];
    if (!fit) {
      // Real schedulers emit FailedScheduling once and retry quietly (with backoff).
      if (!c.events.some((e) => e.startsWith(`${p.id} unschedulable`))) events.push(`${p.id} unschedulable: 0/${next.nodes.length} nodes available`);
      return p;
    }
    const placed: Pod = { ...p, node: fit.id, phase: "Creating" };
    next = { ...next, pods: next.pods.map((q) => (q.id === p.id ? placed : q)) };
    events.push(`scheduler bound ${p.id} → ${fit.id}`);
    return placed;
  });
  const stuck = pods.filter((p) => p.phase === "Pending").length;
  const note = events.length
    ? events.join("; ") + "."
    : stuck
      ? `${stuck} pod${stuck > 1 ? "s" : ""} still Pending: no Ready node has free capacity. Recover a node or scale down.`
      : "Converged: actual state matches the desired state, so the controllers do nothing.";
  return { ...c, pods, counter, hit: null, events: [...c.events, ...events].slice(-14), note };
}

function reducer(c: Cluster, a: Action): Cluster {
  switch (a.type) {
    case "tick": return tick(c);
    case "scale": {
      const replicas = Math.max(0, Math.min(10, c.replicas + a.by));
      return { ...c, replicas, events: [...c.events, `kubectl scale deploy/web --replicas=${replicas}`], note: `Desired replicas is now ${replicas}. Nothing moves until the ReplicaSet controller's next loop.` };
    }
    case "killPod":
      return { ...c, pods: c.pods.map((p) => (p.id === a.id ? { ...p, phase: "Terminating" } : p)), events: [...c.events, `kubectl delete pod ${a.id}`], note: `${a.id} is terminating. The Service drops it from its endpoints; the ReplicaSet will notice it is one short and create a replacement.` };
    case "toggleNode": {
      const n = c.nodes.find((x) => x.id === a.id)!;
      return { ...c, nodes: c.nodes.map((x) => (x.id === a.id ? { ...x, ready: !x.ready } : x)), events: [...c.events, `${a.id} ${n.ready ? "NotReady (lost heartbeat)" : "Ready"}`], note: n.ready ? `${a.id} stopped reporting. Its pods will be evicted and rescheduled onto healthy nodes if there is capacity.` : `${a.id} is back. The scheduler can place Pending pods on it; running pods are not moved automatically.` };
    }
    case "request": {
      const ready = c.pods.filter((p) => p.phase === "Running");
      if (!ready.length) return { ...c, hit: null, events: [...c.events, "GET / → 503 (no ready endpoints)"], note: "The Service has no ready endpoints, so the request fails." };
      const target = ready[c.rr % ready.length];
      return { ...c, rr: c.rr + 1, hit: target.id, events: [...c.events, `GET / → svc/web → ${target.id}`], note: `The Service load-balances across ${ready.length} ready endpoint(s); this request went to ${target.id} on ${target.node}. Pending, creating and terminating pods receive no traffic.` };
    }
  }
}

const tone: Record<Phase, Tone> = { Pending: "warning", Creating: "accent", Running: "success", Terminating: "danger" };

export default function K8sCluster() {
  const [c, dispatch] = useReducer(reducer, undefined, init);
  const [auto, toggleAuto] = useReducer((x: boolean) => !x, true);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!auto) return;
    const t = setInterval(() => dispatch({ type: "tick" }), 1400);
    return () => clearInterval(t);
  }, [auto]);

  const pending = c.pods.filter((p) => p.node === null);
  const endpoints = c.pods.filter((p) => p.phase === "Running");
  const chip = (p: Pod) => (
    <motion.li key={p.id} layout={!reduce} layoutId={reduce ? undefined : p.id} initial={reduce ? false : { opacity: 0, scale: 0.8 }} animate={{ opacity: p.phase === "Terminating" ? 0.5 : 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} transition={{ duration: 0.25 }}>
      <button
        type="button"
        onClick={() => dispatch({ type: "killPod", id: p.id })}
        disabled={p.phase === "Terminating" || p.node === null}
        aria-label={`Pod ${p.id}, ${p.phase}. Delete pod`}
        className={cn("flex w-full items-center justify-between gap-1 rounded-md border border-line bg-surface px-1.5 py-1 text-left hover:border-danger/50 disabled:cursor-default disabled:hover:border-line", c.hit === p.id && "ring-2 ring-teal")}
      >
        <span className="font-mono text-[11px] text-fg">{p.id}</span>
        <Pill tone={tone[p.phase]}>{p.phase}</Pill>
      </button>
    </motion.li>
  );

  return (
    <VizFrame
      title="Kubernetes: desired vs actual state"
      description="Controllers loop forever, nudging the cluster toward the Deployment spec."
      controls={
        <>
          <span className="inline-flex items-center gap-1" role="group" aria-label="Replicas">
            <VizButton onClick={() => dispatch({ type: "scale", by: -1 })} aria-label="Scale down"><Minus className="size-3.5" /></VizButton>
            <span className="min-w-16 text-center font-mono text-xs text-fg">replicas {c.replicas}</span>
            <VizButton onClick={() => dispatch({ type: "scale", by: 1 })} aria-label="Scale up"><Plus className="size-3.5" /></VizButton>
          </span>
          <VizButton onClick={toggleAuto} aria-label={auto ? "Pause control loop" : "Run control loop"} active={auto}>{auto ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}loop</VizButton>
          <VizButton onClick={() => dispatch({ type: "tick" })} disabled={auto} aria-label="Run one reconcile step"><StepForward className="size-3.5" />step</VizButton>
        </>
      }
      footer={<span className="text-xs">Click a pod to delete it. Running: {endpoints.length}/{c.replicas} · Pending: {pending.length}</span>}
    >
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-surface-2/50 px-3 py-2">
        <span className="text-xs font-semibold text-fg">svc/web</span>
        <span className="text-xs text-muted">endpoints:</span>
        <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-teal">{endpoints.map((p) => p.id).join(", ") || "none"}</span>
        <VizButton variant="primary" onClick={() => dispatch({ type: "request" })}><Send className="size-3.5" />request</VizButton>
      </div>
      <LayoutGroup>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {c.nodes.map((n) => (
            <div key={n.id} className={cn("rounded-lg border p-2", n.ready ? "border-line bg-surface-2/40" : "border-danger/40 bg-danger-soft/40")}>
              <div className="mb-2 flex items-center justify-between gap-1">
                <span className="font-mono text-xs font-semibold text-fg">{n.id}</span>
                <span className="text-[10px] text-muted">{load(c, n.id)}/{n.capacity} slots</span>
                <VizButton onClick={() => dispatch({ type: "toggleNode", id: n.id })} aria-label={n.ready ? `Fail ${n.id}` : `Recover ${n.id}`} className="h-6 px-1.5 text-[10px]">{n.ready ? "fail" : "recover"}</VizButton>
              </div>
              <ul className="flex min-h-16 flex-col gap-1">
                <AnimatePresence initial={false}>{c.pods.filter((p) => p.node === n.id).map(chip)}</AnimatePresence>
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-2 rounded-lg border border-dashed border-line-strong p-2">
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted">Unscheduled (Pending)</p>
          <ul className="grid min-h-7 gap-1 sm:grid-cols-3">
            <AnimatePresence initial={false}>{pending.map(chip)}</AnimatePresence>
          </ul>
        </div>
      </LayoutGroup>
      <StepNote>{c.note}</StepNote>
      <div className="mt-3"><OpLog title="Events" lines={c.events} /></div>
    </VizFrame>
  );
}
