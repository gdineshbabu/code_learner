"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { Lane, Segmented, StepNote, VizButton, VizFrame } from "../viz-kit";

type Key = "user:1" | "user:2" | "user:3";
type Row = { name: string; v: number };
type Entry = { value: Row; expiresAt: number };
type Hop = "app-cache" | "cache-app" | "app-db" | "db-app";
type Event = { id: number; t: number; text: string; tone: "hit" | "miss" | "write" | "info" };

const KEYS: Key[] = ["user:1", "user:2", "user:3"];
const NAMES: Record<Key, string[]> = {
  "user:1": ["Ada", "Ada L.", "Ada Lovelace"],
  "user:2": ["Linus", "Linus T.", "Linus Torvalds"],
  "user:3": ["Grace", "Grace H.", "Grace Hopper"],
};
const INITIAL_DB: Record<Key, Row> = { "user:1": { name: "Ada", v: 1 }, "user:2": { name: "Linus", v: 1 }, "user:3": { name: "Grace", v: 1 } };
const BURST = 5;

type S = {
  now: number;
  cache: Partial<Record<Key, Entry>>;
  db: Record<Key, Row>;
  hits: number;
  misses: number;
  dbReads: number;
  log: Event[];
  seq: number;
  hops: Hop[];
  note: string;
};
const INITIAL: S = {
  now: 0, cache: {}, db: INITIAL_DB, hits: 0, misses: 0, dbReads: 0, log: [], seq: 0, hops: [],
  note: "The cache starts empty. GET a key: the app checks Redis first, and on a miss reads the database and fills the cache with a TTL.",
};

const TONE: Record<Event["tone"], string> = { hit: "text-success", miss: "text-warning", write: "text-accent", info: "text-muted" };

export default function RedisCacheAside() {
  const [s, setS] = useState<S>(INITIAL);
  const [ttl, setTtl] = useState<"5" | "10" | "30">("10");
  const [invalidate, setInvalidate] = useState(true);
  const [singleFlight, setSingleFlight] = useState(false);
  const reduce = useReducedMotion();

  const push = (st: S, text: string, tone: Event["tone"]): S => ({
    ...st,
    seq: st.seq + 1,
    log: [{ id: st.seq, t: st.now, text, tone }, ...st.log].slice(0, 8),
  });
  const live = (st: S, k: Key) => {
    const e = st.cache[k];
    return e && e.expiresAt > st.now ? e : undefined;
  };

  const get = (k: Key) =>
    setS((st) => {
      const e = live(st, k);
      if (e) {
        const stale = e.value.v !== st.db[k].v;
        const next = push({ ...st, hits: st.hits + 1, hops: ["app-cache", "cache-app"] }, `GET ${k} → HIT "${e.value.name}"${stale ? " (stale)" : ""} · ~1 ms`, "hit");
        return {
          ...next,
          note: stale
            ? `Cache hit, but the value is stale: the DB has "${st.db[k].name}". Without invalidation the cache serves old data until the TTL expires.`
            : `Cache hit: served from Redis in about 1 ms. The entry expires in ${e.expiresAt - st.now}s.`,
        };
      }
      const expired = st.cache[k] !== undefined;
      const row = st.db[k];
      const next = push(
        { ...st, misses: st.misses + 1, dbReads: st.dbReads + 1, cache: { ...st.cache, [k]: { value: row, expiresAt: st.now + Number(ttl) } }, hops: ["app-cache", "cache-app", "app-db", "db-app"] },
        `GET ${k} → MISS${expired ? " (expired)" : ""} → DB → SET EX ${ttl} · ~50 ms`,
        "miss",
      );
      return { ...next, note: `${expired ? "The entry's TTL ran out, so Redis treats it as missing." : "Not in the cache."} The app reads the DB (slow), then SETs the key with a ${ttl}s TTL so later reads hit.` };
    });

  const write = (k: Key) =>
    setS((st) => {
      const v = st.db[k].v + 1;
      const db = { ...st.db, [k]: { name: NAMES[k][(v - 1) % 3], v } };
      const cache = { ...st.cache };
      if (invalidate) delete cache[k];
      const next = push({ ...st, db, cache, hops: invalidate ? ["app-db", "app-cache"] : ["app-db"] }, `UPDATE ${k} in DB${invalidate ? `, then DEL ${k}` : " (cache untouched)"}`, "write");
      return {
        ...next,
        note: invalidate
          ? "Write the database first, then delete the cache key. The next read misses and loads the fresh row."
          : "Only the database changed. Any cached copy is now stale until its TTL expires.",
      };
    });

  const tick = (sec: number) =>
    setS((st) => {
      const now = st.now + sec;
      const expired = KEYS.filter((k) => st.cache[k] && st.cache[k]!.expiresAt > st.now && st.cache[k]!.expiresAt <= now);
      const next = push({ ...st, now, hops: [] }, `clock +${sec}s${expired.length ? `, ${expired.join(", ")} expired` : ""}`, "info");
      return { ...next, note: expired.length ? `TTL reached for ${expired.join(", ")}. Expired keys behave as missing on the next GET.` : `Simulated clock is now t = ${now}s.` };
    });

  const stampede = () =>
    setS((st) => {
      const k: Key = "user:1";
      const cache = { ...st.cache };
      delete cache[k];
      const reads = singleFlight ? 1 : BURST;
      const next = push(
        { ...st, cache: { ...cache, [k]: { value: st.db[k], expiresAt: st.now + Number(ttl) } }, misses: st.misses + BURST, dbReads: st.dbReads + reads, hops: ["app-cache", "cache-app", "app-db", "db-app"] },
        `${BURST} concurrent GET ${k} on a cold key → ${reads} DB quer${reads === 1 ? "y" : "ies"}`,
        "miss",
      );
      return {
        ...next,
        note: singleFlight
          ? `Single-flight: the first miss takes a lock and queries the DB; the other ${BURST - 1} requests wait for that result. 1 DB query instead of ${BURST}.`
          : `Stampede: all ${BURST} requests miss at once and each queries the DB (${BURST} identical queries). With a hot key and many servers this can overload the database.`,
      };
    });

  const total = s.hits + s.misses;
  const dur = reduce ? 0 : 0.25;

  return (
    <VizFrame
      title="Redis cache-aside"
      description="App → Redis → DB with a simulated clock. Reads fill the cache, writes invalidate it."
      controls={
        <>
          <Segmented label="TTL in seconds" value={ttl} onChange={setTtl} options={[{ value: "5", label: "TTL 5s" }, { value: "10", label: "10s" }, { value: "30", label: "30s" }]} />
          <VizButton onClick={() => setS(INITIAL)}>Reset</VizButton>
        </>
      }
      footer={
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs">
          <span>t = <b className="font-mono text-fg">{s.now}s</b></span>
          <span>Hits <b className="font-mono text-success">{s.hits}</b></span>
          <span>Misses <b className="font-mono text-warning">{s.misses}</b></span>
          <span>Hit ratio <b className="font-mono text-fg">{total ? Math.round((s.hits / total) * 100) : 0}%</b></span>
          <span>DB reads <b className="font-mono text-danger">{s.dbReads}</b></span>
        </div>
      }
    >
      <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
        <span className="text-muted">Read</span>
        {KEYS.map((k) => (
          <VizButton key={k} onClick={() => get(k)} aria-label={`GET ${k}`}>GET {k}</VizButton>
        ))}
        <span className="ml-2 text-muted">Write</span>
        {KEYS.map((k) => (
          <VizButton key={k} onClick={() => write(k)} aria-label={`Update ${k}`}>SET {k.slice(5)}</VizButton>
        ))}
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
        <span className="text-muted">Clock</span>
        <VizButton onClick={() => tick(1)}>+1s</VizButton>
        <VizButton onClick={() => tick(5)}>+5s</VizButton>
        <VizButton active={invalidate} onClick={() => setInvalidate((x) => !x)}>Invalidate on write</VizButton>
        <VizButton active={singleFlight} onClick={() => setSingleFlight((x) => !x)}>Single-flight</VizButton>
        <VizButton variant="primary" onClick={stampede}>Burst {BURST}× cold user:1</VizButton>
      </div>

      <div className="grid gap-3 md:grid-cols-[auto_1fr_1fr]">
        <Lane title="App" hint="cache-aside logic">
          <Pipe label="→ Redis" on={s.hops.includes("app-cache")} dur={dur} />
          <Pipe label="← Redis" on={s.hops.includes("cache-app")} dur={dur} />
          <Pipe label="→ DB" on={s.hops.includes("app-db")} dur={dur} />
          <Pipe label="← DB" on={s.hops.includes("db-app")} dur={dur} />
        </Lane>
        <Lane title="Redis" hint="~1 ms">
          {KEYS.map((k) => {
            const e = s.cache[k];
            const left = e ? e.expiresAt - s.now : 0;
            const alive = e && left > 0;
            const stale = alive && e.value.v !== s.db[k].v;
            return (
              <div key={k} className={cn("rounded-md border px-2 py-1 text-xs", alive ? (stale ? "border-warning bg-warning-soft" : "border-line bg-surface") : "border-dashed border-line text-muted")}>
                <div className="flex justify-between gap-2 font-mono">
                  <span>{k}</span>
                  <span>{!e ? "(none)" : alive ? `${e.value.name}${stale ? " · stale" : ""}` : "expired"}</span>
                </div>
                {alive && (
                  <div className="mt-1 h-1 overflow-hidden rounded bg-surface-3" aria-label={`TTL ${left} seconds left`}>
                    <motion.div className="h-full bg-teal" initial={false} animate={{ width: `${Math.min(100, (left / Number(ttl)) * 100)}%` }} transition={{ duration: dur }} />
                  </div>
                )}
              </div>
            );
          })}
        </Lane>
        <Lane title="Database" hint="~50 ms">
          {KEYS.map((k) => (
            <div key={k} className="flex justify-between gap-2 rounded-md border border-line bg-surface px-2 py-1 font-mono text-xs">
              <span>{k}</span>
              <span className="text-fg">
                {s.db[k].name} <span className="text-muted">v{s.db[k].v}</span>
              </span>
            </div>
          ))}
        </Lane>
      </div>

      <ul className="mt-3 space-y-0.5 font-mono text-[11px]" aria-label="Event log">
        <AnimatePresence initial={false}>
          {s.log.map((e) => (
            <motion.li key={e.id} initial={reduce ? false : { opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: dur }} className="flex gap-2">
              <span className="w-10 shrink-0 text-muted">t={e.t}s</span>
              <span className={TONE[e.tone]}>{e.text}</span>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>

      <StepNote>{s.note}</StepNote>
    </VizFrame>
  );
}

function Pipe({ label, on, dur }: { label: string; on: boolean; dur: number }) {
  return (
    <motion.div
      initial={false}
      animate={{ opacity: on ? 1 : 0.35 }}
      transition={{ duration: dur }}
      className={cn("rounded-md border px-2 py-0.5 font-mono text-[11px]", on ? "border-accent bg-accent-soft text-accent" : "border-line text-muted")}
    >
      {label}
    </motion.div>
  );
}
