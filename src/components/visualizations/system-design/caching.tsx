"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { VizButton, VizFrame, Segmented, StepNote } from "../viz-kit";
import { Badge, Stat, mulberry32 } from "./_shared";
import { cn } from "@/lib/utils";

type LayerId = "browser" | "cdn" | "app" | "db";
type Policy = "aside" | "through" | "back";
const LAYERS: { id: LayerId; name: string; cost: number; cap: number }[] = [
  { id: "browser", name: "Browser cache", cost: 1, cap: 2 },
  { id: "cdn", name: "CDN edge", cost: 20, cap: 4 },
  { id: "app", name: "App cache (Redis)", cost: 40, cap: 3 },
  { id: "db", name: "Database", cost: 80, cap: 0 },
];
const KEYS = ["home", "post:1", "post:2", "user:7", "post:3", "tag:js", "post:4", "user:9"];
// Zipf-like popularity: a few keys are requested far more often.
const WEIGHTS = KEYS.map((_, i) => 1 / (i + 1));
const WSUM = WEIGHTS.reduce((a, b) => a + b, 0);

interface Entry { key: string; v: number; dirty?: boolean }
interface State {
  on: Record<LayerId, boolean>;
  caches: Record<"browser" | "cdn" | "app", Entry[]>; // index 0 = most recently used
  db: Record<string, number>;
  truth: Record<string, number>;
  hits: Record<LayerId, number>;
  lookups: Record<LayerId, number>;
  reqs: number;
  totalMs: number;
  stale: number;
  path: { id: LayerId; hit: boolean }[];
  note: string;
  seq: number;
}

const zero = () => ({ browser: 0, cdn: 0, app: 0, db: 0 });
const initial = (): State => ({
  on: { browser: true, cdn: true, app: true, db: true },
  caches: { browser: [], cdn: [], app: [] },
  db: Object.fromEntries(KEYS.map((k) => [k, 1])),
  truth: Object.fromEntries(KEYS.map((k) => [k, 1])),
  hits: zero(),
  lookups: zero(),
  reqs: 0,
  totalMs: 0,
  stale: 0,
  path: [],
  note: "Send reads to watch them fall through the layers. Popular keys stay cached; rarer keys travel to the database.",
  seq: 0,
});

function put(list: Entry[], e: Entry, cap: number, onEvict?: (e: Entry) => void): Entry[] {
  const next = [e, ...list.filter((x) => x.key !== e.key)];
  if (next.length > cap) next.slice(cap).forEach((x) => onEvict?.(x));
  return next.slice(0, cap);
}

function read(s: State, key: string): State {
  const n: State = { ...s, caches: { ...s.caches }, db: { ...s.db }, hits: { ...s.hits }, lookups: { ...s.lookups }, seq: s.seq + 1 };
  const path: State["path"] = [];
  let ms = 0;
  let found: Entry | null = null;
  let servedBy: LayerId = "db";
  for (const L of LAYERS) {
    if (L.id !== "db" && L.id !== "app" && !n.on[L.id]) continue;
    ms += L.cost;
    if (L.id === "db") {
      found = { key, v: n.db[key] };
      n.lookups.db++; n.hits.db++;
      path.push({ id: "db", hit: true });
      break;
    }
    if (!n.on[L.id]) continue; // app server still on the path, but no cache lookup
    const c = L.id as "browser" | "cdn" | "app";
    n.lookups[c]++;
    const hit = n.caches[c].find((e) => e.key === key);
    path.push({ id: c, hit: !!hit });
    if (hit) { found = hit; servedBy = c; n.hits[c]++; n.caches[c] = put(n.caches[c], hit, L.cap); break; }
  }
  const v = found!.v;
  // fill every enabled cache layer above the one that answered
  for (const L of LAYERS) {
    if (L.id === servedBy) break;
    const c = L.id as "browser" | "cdn" | "app";
    if (n.on[c]) n.caches[c] = put(n.caches[c], { key, v }, L.cap, (ev) => { if (ev.dirty) n.db[ev.key] = ev.v; });
  }
  const isStale = v < n.truth[key];
  return {
    ...n, path, reqs: n.reqs + 1, totalMs: n.totalMs + ms, stale: n.stale + (isStale ? 1 : 0),
    note: `GET ${key}: served by ${LAYERS.find((l) => l.id === servedBy)!.name} in ${ms} ms${isStale ? ` — but it returned v${v} while the latest is v${n.truth[key]}: a stale read` : ""}.`,
  };
}

function write(s: State, key: string, policy: Policy): State {
  const v = s.truth[key] + 1;
  const n: State = { ...s, caches: { ...s.caches }, db: { ...s.db }, truth: { ...s.truth, [key]: v }, seq: s.seq + 1, path: [] };
  const app = LAYERS[2];
  let ms = 40;
  let how = "";
  if (policy === "aside" || !n.on.app) {
    n.db[key] = v; ms += 80;
    n.caches.app = n.caches.app.filter((e) => e.key !== key);
    how = "cache-aside: write the DB, then delete the cache key so the next read reloads it";
  } else if (policy === "through") {
    n.db[key] = v; ms += 2 + 80;
    n.caches.app = put(n.caches.app, { key, v }, app.cap, (ev) => { if (ev.dirty) n.db[ev.key] = ev.v; });
    how = "write-through: update cache and DB together before acknowledging (slower write, cache always fresh)";
  } else {
    ms += 2;
    n.caches.app = put(n.caches.app, { key, v, dirty: true }, app.cap, (ev) => { if (ev.dirty) n.db[ev.key] = ev.v; });
    how = "write-back: update only the cache and mark it dirty; the DB catches up on flush or eviction (fast, but a cache crash loses it)";
  }
  const edge = [n.on.browser && n.caches.browser.some((e) => e.key === key), n.on.cdn && n.caches.cdn.some((e) => e.key === key)].some(Boolean);
  return { ...n, note: `PUT ${key} → v${v} in ${ms} ms via ${how}.${edge ? " Browser/CDN copies are not invalidated, so they will serve stale data until evicted." : ""}` };
}

function pickKey(seed: number) {
  let r = mulberry32(seed)() * WSUM;
  for (let i = 0; i < KEYS.length; i++) { r -= WEIGHTS[i]; if (r <= 0) return KEYS[i]; }
  return KEYS[0];
}

export default function Caching() {
  const reduce = useReducedMotion();
  const [policy, setPolicy] = useState<Policy>("aside");
  const [s, setS] = useState<State>(initial);

  const readN = (count: number) =>
    setS((p) => {
      let n = p;
      for (let i = 0; i < count; i++) n = read(n, pickKey(n.seq * 2654435761 + 17));
      return count > 1 ? { ...n, note: `${count} reads sent. Last: ${n.note}` } : n;
    });
  const doWrite = () => setS((p) => write(p, pickKey(p.seq * 40503 + 3), policy));
  const flush = () =>
    setS((p) => {
      const db = { ...p.db };
      const dirty = p.caches.app.filter((e) => e.dirty);
      dirty.forEach((e) => (db[e.key] = e.v));
      return { ...p, db, caches: { ...p.caches, app: p.caches.app.map((e) => ({ key: e.key, v: e.v })) }, note: `Flushed ${dirty.length} dirty entr${dirty.length === 1 ? "y" : "ies"} to the database.` };
    });
  const toggle = (id: LayerId) =>
    setS((p) => {
      const lost = id === "app" && p.on.app ? p.caches.app.filter((e) => e.dirty).length : 0;
      const name = LAYERS.find((l) => l.id === id)!.name;
      const note = p.on[id]
        ? `${name} disabled; requests now pass straight through.${lost ? ` ${lost} dirty write-back entr${lost === 1 ? "y was" : "ies were"} never flushed and are lost — the classic write-back risk.` : ""}`
        : `${name} enabled (starts cold).`;
      return { ...p, on: { ...p.on, [id]: !p.on[id] }, caches: { ...p.caches, [id]: [] }, note };
    });

  const avg = s.reqs ? (s.totalMs / s.reqs).toFixed(1) : "–";

  return (
    <VizFrame
      title="Multi-layer caching"
      description="Browser → CDN → app cache → database. Latency adds up for every layer a request has to pass."
      controls={<Segmented label="Write policy" value={policy} onChange={setPolicy} options={[{ value: "aside", label: "Cache-aside" }, { value: "through", label: "Write-through" }, { value: "back", label: "Write-back" }]} />}
      footer={
        <div className="flex flex-wrap gap-2">
          <Stat label="Requests" value={s.reqs} />
          <Stat label="Avg latency" value={`${avg} ms`} tone="accent" />
          <Stat label="Stale reads" value={s.stale} tone={s.stale ? "warning" : "neutral"} />
          <Stat label="Dirty (unflushed)" value={s.caches.app.filter((e) => e.dirty).length} tone={s.caches.app.some((e) => e.dirty) ? "danger" : "neutral"} />
        </div>
      }
    >
      <div className="mb-3 flex flex-wrap gap-1.5">
        <VizButton variant="primary" onClick={() => readN(1)}>Read 1</VizButton>
        <VizButton onClick={() => readN(20)}>Read ×20</VizButton>
        <VizButton onClick={doWrite}>Write a key</VizButton>
        {policy === "back" && <VizButton onClick={flush}>Flush dirty</VizButton>}
        <VizButton onClick={() => setS(initial())}>Reset</VizButton>
      </div>
      <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {LAYERS.map((L, i) => {
          const step = s.path.find((p) => p.id === L.id);
          const ratio = s.lookups[L.id] ? s.hits[L.id] / s.lookups[L.id] : 0;
          const items = L.id === "db" ? KEYS.map((k) => ({ key: k, v: s.db[k] })) : s.caches[L.id as "browser" | "cdn" | "app"];
          return (
            <li key={L.id} className={cn("rounded-lg border p-2.5 transition-colors duration-200", step ? (step.hit ? "border-success bg-success-soft/40" : "border-warning/60 bg-warning-soft/40") : "border-line bg-surface-2/50", !s.on[L.id] && "opacity-60")}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-fg">{i + 1}. {L.name}</span>
                {L.id !== "db" && (
                  <label className="flex items-center gap-1 text-[10px] text-muted">
                    <input type="checkbox" checked={s.on[L.id]} onChange={() => toggle(L.id)} className="accent-accent" aria-label={`Enable ${L.name}`} />
                    on
                  </label>
                )}
              </div>
              <p className="mt-0.5 font-mono text-[10px] text-muted">+{L.cost} ms{L.cap ? ` · holds ${L.cap} (LRU)` : ""}</p>
              <div className="mt-2 flex min-h-6 flex-wrap gap-1">
                <AnimatePresence initial={false}>
                  {items.map((e) => {
                    const stale = e.v < s.truth[e.key];
                    return (
                      <motion.span key={e.key} layout={!reduce} initial={reduce ? false : { opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                        <Badge tone={"dirty" in e && e.dirty ? "danger" : stale ? "warning" : L.id === "db" ? "neutral" : "teal"}>{e.key} v{e.v}</Badge>
                      </motion.span>
                    );
                  })}
                </AnimatePresence>
              </div>
              {L.id !== "db" && (
                <div className="mt-2">
                  <div className="flex justify-between font-mono text-[10px] text-muted"><span>hit ratio</span><span>{s.lookups[L.id] ? `${Math.round(ratio * 100)}% (${s.hits[L.id]}/${s.lookups[L.id]})` : "–"}</span></div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-3">
                    <motion.div className="h-full rounded-full bg-success" animate={{ width: `${ratio * 100}%` }} transition={{ duration: reduce ? 0 : 0.25 }} />
                  </div>
                </div>
              )}
              {step && <p className="mt-1.5 text-[10px] font-semibold uppercase tracking-wide text-fg-2">{step.hit ? "hit — served here" : "miss — go deeper"}</p>}
            </li>
          );
        })}
      </ol>
      <p className="mt-2 text-[11px] text-muted">
        Chips: <span className="text-teal">cached</span>, <span className="text-warning">stale (older than latest write)</span>, <span className="text-danger">dirty (newer than DB)</span>.
      </p>
      <StepNote>{s.note}</StepNote>
    </VizFrame>
  );
}
