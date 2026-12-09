"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Segmented, StepControls, StepNote, VizFrame, useStepper } from "../viz-kit";
import { cn } from "@/lib/utils";
import { Chip, KV, useQuickTransition, type Tone } from "./_shared";

type Strategy = "ssg" | "isr" | "ssr" | "csr" | "stream";

const EVENTS = ["Build", "Request A", "Price changes in DB", "Request B (2 min later)", "Request C"];

interface Frame {
  stored: string; // what the server/CDN holds after this event
  html?: string; // where HTML came from for this request
  ttfb?: number; // ms, for requests only
  view?: { shell: boolean; content: "v1" | "v2"; contentAt?: number };
  note: string;
}

const db = (e: number) => (e >= 2 ? "v2 ($12)" : "v1 ($10)");

const STRATEGIES: Record<Strategy, { label: string; tagline: string; frames: Frame[]; summary: [string, string, string] }> = {
  ssg: {
    label: "SSG",
    tagline: "HTML rendered once at build time",
    summary: ["build", "fastest", "stale until rebuild"],
    frames: [
      { stored: "HTML v1 on CDN", note: "next build renders the page with today's data (v1) and writes static HTML." },
      { stored: "HTML v1 on CDN", html: "CDN file", ttfb: 30, view: { shell: true, content: "v1" }, note: "Served straight from the CDN: no server work, very low TTFB." },
      { stored: "HTML v1 on CDN", note: "The price changes in the database, but nothing re-renders the page." },
      { stored: "HTML v1 on CDN", html: "CDN file", ttfb: 30, view: { shell: true, content: "v1" }, note: "Still v1. A fully static page only changes on the next build or deploy." },
      { stored: "HTML v1 on CDN", html: "CDN file", ttfb: 30, view: { shell: true, content: "v1" }, note: "Every visitor sees the same stale HTML. Great for docs and marketing pages." },
    ],
  },
  isr: {
    label: "ISR",
    tagline: "static, regenerated in the background (revalidate: 60s)",
    summary: ["build + background", "fastest", "stale-while-revalidate"],
    frames: [
      { stored: "HTML v1 (fresh 60s)", note: "Rendered at build time like SSG, but with a revalidate window of 60 seconds." },
      { stored: "HTML v1 (fresh 60s)", html: "cache", ttfb: 30, view: { shell: true, content: "v1" }, note: "Within the window: served from cache, fast." },
      { stored: "HTML v1 (fresh 60s)", note: "The price changes. The cached page does not know yet." },
      { stored: "HTML v2 (regenerated)", html: "cache (stale)", ttfb: 30, view: { shell: true, content: "v1" }, note: "The window has passed. Request B still gets the stale v1 instantly, and this request triggers a background re-render that stores v2." },
      { stored: "HTML v2 (fresh 60s)", html: "cache", ttfb: 30, view: { shell: true, content: "v2" }, note: "The next visitor gets the regenerated v2, still fast. Fresh within roughly one window." },
    ],
  },
  ssr: {
    label: "SSR",
    tagline: "HTML rendered on every request",
    summary: ["each request", "slower", "always fresh"],
    frames: [
      { stored: "server code only", note: "The build only produces server code. No HTML exists until someone asks." },
      { stored: "server code only", html: "rendered now", ttfb: 420, view: { shell: true, content: "v1" }, note: "The server queries the DB and renders HTML for this request. TTFB includes the data wait." },
      { stored: "server code only", note: "The price changes in the database." },
      { stored: "server code only", html: "rendered now", ttfb: 420, view: { shell: true, content: "v2" }, note: "Rendered again from scratch: v2 immediately. Fresh, but every request pays the server cost." },
      { stored: "server code only", html: "rendered now", ttfb: 420, view: { shell: true, content: "v2" }, note: "Same cost again. Needed for per-user or per-request content (cookies, headers)." },
    ],
  },
  csr: {
    label: "CSR",
    tagline: "empty HTML; the browser fetches data with JavaScript",
    summary: ["in browser", "fast shell, late content", "fresh, poor SEO"],
    frames: [
      { stored: "empty shell + JS", note: "The build emits a near-empty HTML shell plus a JavaScript bundle." },
      { stored: "empty shell + JS", html: "static shell", ttfb: 30, view: { shell: true, content: "v1", contentAt: 900 }, note: "The shell arrives fast but has no product data. JS downloads, runs, then fetches /api/price: content appears at about 900 ms. Crawlers see an empty page." },
      { stored: "empty shell + JS", note: "The price changes in the database." },
      { stored: "empty shell + JS", html: "static shell", ttfb: 30, view: { shell: true, content: "v2", contentAt: 900 }, note: "The client fetch gets v2, so data is fresh, but users wait on a spinner each time." },
      { stored: "empty shell + JS", html: "static shell", ttfb: 30, view: { shell: true, content: "v2", contentAt: 900 }, note: "Fine for dashboards behind login where SEO does not matter." },
    ],
  },
  stream: {
    label: "Streaming",
    tagline: "static shell now, dynamic parts streamed (Cache Components)",
    summary: ["build shell + request holes", "fast shell", "dynamic parts fresh"],
    frames: [
      { stored: "static shell (with <Suspense> fallback)", note: "With Cache Components the build prerenders a static shell. The price is uncached, so its <Suspense> fallback is part of the shell." },
      { stored: "static shell", html: "shell + stream", ttfb: 30, view: { shell: true, content: "v1", contentAt: 400 }, note: "The shell is sent immediately (low TTFB). The price renders on the server and streams into the same response at about 400 ms." },
      { stored: "static shell", note: "The price changes in the database." },
      { stored: "static shell", html: "shell + stream", ttfb: 30, view: { shell: true, content: "v2", contentAt: 400 }, note: "Shell from cache, fresh v2 streamed in. Fast first paint and fresh data together." },
      { stored: "static shell", html: "shell + stream", ttfb: 30, view: { shell: true, content: "v2", contentAt: 400 }, note: "Only the dynamic hole costs server work per request." },
    ],
  },
};

function ttfbTone(ms: number): Tone {
  return ms < 100 ? "success" : ms < 300 ? "warning" : "danger";
}

function Strategies({ strategy, onStrategy }: { strategy: Strategy; onStrategy: (s: Strategy) => void }) {
  const s = STRATEGIES[strategy];
  const stepper = useStepper(EVENTS.length, 1600);
  const t = useQuickTransition();
  const f = s.frames[stepper.step];
  const v = f.view;

  return (
    <VizFrame
      title="Rendering strategies"
      description={`${s.label}: ${s.tagline}.`}
      controls={
        <>
          <Segmented
            label="Strategy"
            value={strategy}
            onChange={onStrategy}
            options={(Object.keys(STRATEGIES) as Strategy[]).map((k) => ({ value: k, label: STRATEGIES[k].label }))}
          />
          <StepControls stepper={stepper} />
        </>
      }
      footer={
        <div className="overflow-x-auto">
          <table className="w-full min-w-[420px] text-left text-xs">
            <thead className="text-muted">
              <tr>
                <th className="py-1 pr-2 font-medium">Strategy</th>
                <th className="py-1 pr-2 font-medium">HTML generated</th>
                <th className="py-1 pr-2 font-medium">TTFB</th>
                <th className="py-1 font-medium">Freshness</th>
              </tr>
            </thead>
            <tbody>
              {(Object.keys(STRATEGIES) as Strategy[]).map((k) => (
                <tr key={k} className={cn(k === strategy ? "text-fg" : "text-muted")}>
                  <td className="py-0.5 pr-2 font-mono">{STRATEGIES[k].label}</td>
                  {STRATEGIES[k].summary.map((c) => (
                    <td key={c} className="py-0.5 pr-2">{c}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      }
    >
      <ol className="flex flex-wrap gap-1.5" aria-label="Timeline">
        {EVENTS.map((e, i) => (
          <li key={e}>
            <button
              type="button"
              onClick={() => stepper.goTo(i)}
              aria-current={i === stepper.step ? "step" : undefined}
              className={cn(
                "rounded-md border px-2 py-1 text-xs transition-colors",
                i === stepper.step ? "border-accent bg-accent-soft text-fg" : i < stepper.step ? "border-line bg-surface-2 text-fg-2" : "border-line text-muted",
              )}
            >
              {e}
            </button>
          </li>
        ))}
      </ol>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-line bg-surface-2/50 p-3">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted">Server / CDN</p>
          <KV k="Database">{db(stepper.step)}</KV>
          <KV k="Stored output">{f.stored}</KV>
          <KV k="This response">{f.html ?? "—"}</KV>
          <KV k="TTFB">{f.ttfb !== undefined ? <Chip tone={ttfbTone(f.ttfb)}>{f.ttfb} ms</Chip> : "—"}</KV>
        </div>

        <div className="rounded-lg border border-line bg-surface p-3">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted">What the visitor sees</p>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${strategy}-${stepper.step}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={t}
              className="min-h-24 rounded-md border border-line bg-bg p-3 text-xs"
            >
              {!v ? (
                <p className="text-muted">No request in this step.</p>
              ) : (
                <>
                  <p className="font-semibold text-fg">Product page</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                      {v.contentAt ? <Chip tone="warning">skeleton until ~{v.contentAt} ms</Chip> : null}
                      <span className="text-fg-2">{v.contentAt ? "then price:" : "price:"}</span>
                      <Chip tone={v.content === "v1" && stepper.step >= 2 ? "danger" : "success"}>
                        {v.content === "v1" ? "$10" : "$12"}
                      </Chip>
                      {v.content === "v1" && stepper.step >= 2 && <span className="text-danger">stale</span>}
                  </div>
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <StepNote>
        <span className="font-medium text-fg">{EVENTS[stepper.step]}:</span> {f.note}
      </StepNote>
    </VizFrame>
  );
}

export default function RenderingStrategies() {
  const [strategy, setStrategy] = useState<Strategy>("ssg");
  return <Strategies strategy={strategy} onStrategy={setStrategy} />;
}
