"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CodeTrace, Lane, StepNote, VizButton, VizFrame } from "../viz-kit";
import { cn } from "@/lib/utils";
import { Chip, KV, useQuickTransition, type Tone } from "./_shared";

const CODE = `async function getPosts() {
  'use cache'
  cacheLife('hours')   // stale 5m · revalidate 1h · expire 1d
  cacheTag('posts')
  return db.posts.findMany()
}

async function createPost(form: FormData) {
  'use server'
  await db.posts.create(...)
  updateTag('posts')          // or revalidateTag('posts', 'max')
}`;

const STALE = 5; // client router cache, minutes
const REVALIDATE = 60;
const EXPIRE = 1440;

interface ServerEntry { v: number; at: number; marked: boolean }
interface ClientEntry { v: number; at: number }
interface Sim {
  now: number;
  db: number;
  server: ServerEntry | null;
  client: ClientEntry | null;
  screen: number | null;
  note: string;
  status: { label: string; tone: Tone } | null;
}

const INITIAL: Sim = {
  now: 0,
  db: 3,
  server: null,
  client: null,
  screen: null,
  note: "Nothing cached yet. Visit /posts to fill the caches, then advance time or mutate data.",
  status: null,
};

function fmt(min: number) {
  return min >= 60 ? `${Math.floor(min / 60)}h ${min % 60}m` : `${min}m`;
}

/** Ask the server for /posts and apply 'use cache' semantics to getPosts(). */
function serverRequest(s: Sim, how: string): Sim {
  const age = s.server ? s.now - s.server.at : Infinity;
  if (!s.server || age >= EXPIRE) {
    return {
      ...s,
      server: { v: s.db, at: s.now, marked: false },
      client: { v: s.db, at: s.now },
      screen: s.db,
      status: { label: "server MISS", tone: "warning" },
      note: `${how}: no usable cache entry, so getPosts() runs against the database and the request waits. Result (${s.db} posts) is stored under tag 'posts'.`,
    };
  }
  if (s.server.marked || age >= REVALIDATE) {
    const why = s.server.marked ? "marked stale by revalidateTag" : `older than revalidate (${fmt(age)} ≥ 1h)`;
    return {
      ...s,
      server: { v: s.db, at: s.now, marked: false },
      client: { v: s.server.v, at: s.now },
      screen: s.server.v,
      status: { label: "server STALE", tone: "warning" },
      note: `${how}: the entry is ${why}. Stale-while-revalidate: you get the old ${s.server.v} posts instantly while getPosts() re-runs in the background. The next request sees ${s.db}.`,
    };
  }
  return {
    ...s,
    client: { v: s.server.v, at: s.now },
    screen: s.server.v,
    status: { label: "server HIT", tone: "success" },
    note: `${how}: the server cache entry is fresh (age ${fmt(age)}), so the page renders without touching the database.`,
  };
}

const ACTIONS: { id: string; label: string; run: (s: Sim) => Sim }[] = [
  {
    id: "link",
    label: "Navigate to /posts (<Link>)",
    run: (s) => {
      if (s.client && s.now - s.client.at < STALE) {
        return {
          ...s,
          screen: s.client.v,
          status: { label: "client HIT", tone: "teal" },
          note: `Client router cache hit: the entry is ${fmt(s.now - s.client.at)} old, under the ${STALE}m 'stale' time, so the browser shows it with no network request at all.`,
        };
      }
      return serverRequest(s, s.client ? "Client entry is past its stale time, so the router asks the server" : "Client navigation");
    },
  },
  { id: "reload", label: "Full reload", run: (s) => serverRequest(s, "Full reload (client router cache bypassed)") },
  { id: "t3", label: "+3 min", run: (s) => ({ ...s, now: s.now + 3, status: null, note: `Time passes: now ${fmt(s.now + 3)}.` }) },
  { id: "t60", label: "+1 hour", run: (s) => ({ ...s, now: s.now + 60, status: null, note: `Time passes: now ${fmt(s.now + 60)}. Entries age; nothing is recomputed until a request arrives.` }) },
  {
    id: "update",
    label: "Create post → updateTag",
    run: (s) => ({
      ...s,
      db: s.db + 1,
      server: { v: s.db + 1, at: s.now, marked: false },
      client: { v: s.db + 1, at: s.now },
      screen: s.db + 1,
      status: { label: "expired now", tone: "accent" },
      note: "updateTag('posts') expires the tagged entries immediately, re-renders the current route in the Server Action's response and clears the client router cache. You read your own write at once.",
    }),
  },
  {
    id: "revalidate",
    label: "Create post → revalidateTag(…,'max')",
    run: (s) => ({
      ...s,
      db: s.db + 1,
      server: s.server ? { ...s.server, marked: true } : null,
      status: { label: "marked stale", tone: "warning" },
      note: "revalidateTag('posts', 'max') only marks the entry stale. No re-render, and the client router cache is untouched, so you still see the old list. The next server request serves stale and refreshes in the background.",
    }),
  },
];

export default function Caching() {
  const [sim, setSim] = useState<Sim>(INITIAL);
  const t = useQuickTransition();
  const serverAge = sim.server ? sim.now - sim.server.at : null;
  const clientAge = sim.client ? sim.now - sim.client.at : null;

  return (
    <VizFrame
      title="Caching in Next.js 16"
      description="'use cache' + cacheLife + cacheTag on the server, a router cache in the browser, and tag-based invalidation after mutations."
      controls={
        <VizButton onClick={() => setSim(INITIAL)} aria-label="Reset simulation">
          Reset
        </VizButton>
      }
      footer={<span className="text-xs">Clock: <span className="font-mono text-fg">{fmt(sim.now)}</span> · profile &apos;hours&apos; → client stale 5m, server revalidate 1h, expire 1d</span>}
    >
      <div className="grid gap-4 lg:grid-cols-[1fr_1.3fr]">
        <CodeTrace code={CODE} className="text-[11.5px]" />
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Actions">
            {ACTIONS.map((a) => (
              <VizButton key={a.id} onClick={() => setSim((s) => a.run(s))}>
                {a.label}
              </VizButton>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Lane title="Database">
              <KV k="posts">{sim.db}</KV>
            </Lane>
            <Lane title="Server cache" hint="tag: posts">
              {sim.server ? (
                <>
                  <KV k="value">{sim.server.v} posts</KV>
                  <KV k="age">{fmt(serverAge ?? 0)}</KV>
                  <KV k="state">
                    <Chip tone={sim.server.marked || (serverAge ?? 0) >= REVALIDATE ? "warning" : "success"}>
                      {sim.server.marked || (serverAge ?? 0) >= REVALIDATE ? "stale" : "fresh"}
                    </Chip>
                  </KV>
                </>
              ) : (
                <p className="text-xs text-muted">empty</p>
              )}
            </Lane>
            <Lane title="Client router cache" hint="browser">
              {sim.client ? (
                <>
                  <KV k="/posts">{sim.client.v} posts</KV>
                  <KV k="age">{fmt(clientAge ?? 0)}</KV>
                  <KV k="state">
                    <Chip tone={(clientAge ?? 0) < STALE ? "teal" : "muted"}>{(clientAge ?? 0) < STALE ? "reusable" : "past stale"}</Chip>
                  </KV>
                </>
              ) : (
                <p className="text-xs text-muted">empty</p>
              )}
            </Lane>
            <Lane title="Screen" hint="/posts">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.p
                  key={sim.screen ?? "none"}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={t}
                  className={cn("text-xs", sim.screen === null ? "text-muted" : "font-mono text-fg")}
                >
                  {sim.screen === null ? "not visited" : `${sim.screen} posts shown`}
                </motion.p>
              </AnimatePresence>
              {sim.screen !== null && sim.screen < sim.db && <Chip tone="danger">behind DB by {sim.db - sim.screen}</Chip>}
            </Lane>
          </div>
        </div>
      </div>
      <StepNote>
        {sim.status && <Chip tone={sim.status.tone} className="mr-2">{sim.status.label}</Chip>}
        {sim.note}
      </StepNote>
    </VizFrame>
  );
}
