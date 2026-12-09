"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CodeTrace, Segmented, StepControls, StepNote, VizFrame, useStepper } from "../viz-kit";
import { cn } from "@/lib/utils";
import { Chip, useQuickTransition } from "./_shared";

type StageId = "browser" | "proxy" | "router" | "render" | "payload" | "paint" | "hydrate";
type Scenario = "first" | "redirect" | "nav";

const STAGES: { id: StageId; label: string; where: "client" | "server" }[] = [
  { id: "browser", label: "Browser", where: "client" },
  { id: "proxy", label: "proxy.ts", where: "server" },
  { id: "router", label: "Route match", where: "server" },
  { id: "render", label: "Server Components", where: "server" },
  { id: "payload", label: "RSC payload + HTML", where: "server" },
  { id: "paint", label: "Paint", where: "client" },
  { id: "hydrate", label: "Hydrate", where: "client" },
];

interface Step {
  stage: StageId;
  note: string;
  artifact: string;
}

const SCENARIOS: Record<Scenario, { label: string; skipped: StageId[]; steps: Step[] }> = {
  first: {
    label: "First load",
    skipped: [],
    steps: [
      { stage: "browser", note: "The user types a URL. The browser sends a plain GET request with cookies and headers.", artifact: "GET /dashboard/settings\nCookie: session=abc123\nAccept: text/html" },
      { stage: "proxy", note: "proxy.ts (called Middleware before Next 16) runs before routing. It can rewrite, redirect or set headers. Here the session cookie exists, so it lets the request continue.", artifact: "export function proxy(req: NextRequest) {\n  if (!req.cookies.has('session'))\n    return NextResponse.redirect(new URL('/login', req.url))\n  return NextResponse.next()  // ✓ continue\n}" },
      { stage: "router", note: "The App Router maps the URL onto folders in app/. Each segment contributes its layout, and the leaf contributes page.tsx.", artifact: "app/layout.tsx            ← root layout\napp/dashboard/layout.tsx  ← segment layout\napp/dashboard/settings/page.tsx  ← page" },
      { stage: "render", note: "Layouts and page render as Server Components. They can await data directly; none of their code is sent to the browser. Client Components ('use client') are only referenced, not executed here.", artifact: "<RootLayout>           server\n  <DashboardLayout>    server\n    <SettingsPage>     server  await db.user()\n      <ThemeToggle />  client → reference only" },
      { stage: "payload", note: "React produces the RSC payload (a compact description of the rendered tree plus references to client chunks) and Next.js uses it to render HTML for the first paint. Both stream in one response.", artifact: '0:["$","html",null,{"children":[...]}]\n1:I["chunks/theme-toggle.js","ThemeToggle"]\n2:["$","$L1",null,{"initial":"dark"}]\n\n<html>…<button>Dark</button>…</html>' },
      { stage: "paint", note: "The browser paints the HTML immediately: the page is visible but buttons in Client Components are not interactive yet.", artifact: "HTML parsed → page visible\n<script src=\"chunks/theme-toggle.js\"> downloading…" },
      { stage: "hydrate", note: "React loads the client chunks and hydrates: it attaches event handlers to the existing DOM using the RSC payload, without re-creating the HTML. Now ThemeToggle responds to clicks.", artifact: "hydrateRoot(document, <App payload={rsc} />)\n✓ ThemeToggle interactive" },
    ],
  },
  redirect: {
    label: "Proxy redirect",
    skipped: ["router", "render", "payload", "hydrate"],
    steps: [
      { stage: "browser", note: "Same request, but this visitor has no session cookie.", artifact: "GET /dashboard/settings\nAccept: text/html" },
      { stage: "proxy", note: "proxy.ts runs first and answers directly with a redirect. Routing and rendering never happen for /dashboard/settings, so no server work is wasted.", artifact: "if (!req.cookies.has('session'))\n  return NextResponse.redirect('/login')\n\n← 307 Location: /login" },
      { stage: "browser", note: "The browser follows the Location header and issues a brand new request for /login, which goes through the whole pipeline on its own.", artifact: "GET /login\nAccept: text/html" },
      { stage: "paint", note: "/login is rendered and painted. Keep proxy checks fast and optimistic: it is not meant for slow data fetching or full authorisation.", artifact: "<form action={signIn}>…</form>" },
    ],
  },
  nav: {
    label: "Client <Link>",
    skipped: ["paint"],
    steps: [
      { stage: "browser", note: "The app is already hydrated. Clicking a <Link> to /dashboard/settings is intercepted by the client router; no full page reload happens.", artifact: "<Link href=\"/dashboard/settings\">Settings</Link>\nclick → router.push()" },
      { stage: "proxy", note: "The client router requests only the RSC payload for the new route. proxy.ts still runs for this request.", artifact: "GET /dashboard/settings?_rsc=…\nRSC: 1\nNext-Router-State-Tree: …" },
      { stage: "router", note: "The router compares the current and next route trees. Root and dashboard layouts are shared, so only the changed segment needs rendering.", artifact: "app/layout.tsx            ✓ shared, kept\napp/dashboard/layout.tsx  ✓ shared, kept\napp/dashboard/settings/page.tsx  ← render" },
      { stage: "render", note: "Only the new page segment renders on the server.", artifact: "<SettingsPage>  server  await db.user()" },
      { stage: "payload", note: "The response is the RSC payload only: no HTML document. It is much smaller than a full page.", artifact: '0:["$","div",null,{"children":["Settings", ...]}]\n1:I["chunks/theme-toggle.js","ThemeToggle"]' },
      { stage: "hydrate", note: "React reconciles the payload into the live tree. Layout state (scroll, inputs, open menus) is preserved; this is a re-render, not a fresh hydration.", artifact: "startTransition(() => apply(payload))\n✓ layouts keep their state" },
    ],
  },
};

function Lifecycle({ scenario, onScenario }: { scenario: Scenario; onScenario: (s: Scenario) => void }) {
  const data = SCENARIOS[scenario];
  const stepper = useStepper(data.steps.length, 1800);
  const t = useQuickTransition();
  const current = data.steps[stepper.step];
  const visited = new Set(data.steps.slice(0, stepper.step).map((s) => s.stage));

  return (
    <VizFrame
      title="Next.js request lifecycle"
      description="Follow one request from the browser through proxy, routing and Server Components back to an interactive page."
      controls={
        <>
          <Segmented
            label="Scenario"
            value={scenario}
            onChange={onScenario}
            options={(Object.keys(SCENARIOS) as Scenario[]).map((k) => ({ value: k, label: SCENARIOS[k].label }))}
          />
          <StepControls stepper={stepper} />
        </>
      }
      footer={
        <span className="text-xs">
          Server stages run only on the server; their code never ships. Dimmed stages are skipped in this scenario.
        </span>
      }
    >
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7" aria-label="Pipeline stages">
        {STAGES.map((s, i) => {
          const active = current.stage === s.id;
          const skipped = data.skipped.includes(s.id);
          const done = !active && visited.has(s.id);
          return (
            <li
              key={s.id}
              aria-current={active ? "step" : undefined}
              className={cn(
                "relative rounded-lg border px-2 py-2 text-xs transition-colors",
                active ? "border-accent bg-accent-soft text-fg" : "border-line bg-surface-2/50 text-fg-2",
                skipped && "opacity-40",
              )}
            >
              <span className="block font-mono text-[10px] text-muted">{i + 1}</span>
              <span className="font-medium">{s.label}</span>
              <span className="mt-1 flex gap-1">
                <Chip tone={s.where === "server" ? "teal" : "accent"}>{s.where}</Chip>
                {done && <Chip tone="success">done</Chip>}
              </span>
              {active && (
                <motion.span
                  layoutId="lifecycle-cursor"
                  transition={t}
                  className="absolute inset-x-2 -bottom-px h-0.5 rounded bg-accent"
                />
              )}
            </li>
          );
        })}
      </ol>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={`${scenario}-${stepper.step}`}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={t}
          className="mt-3"
        >
          <CodeTrace code={current.artifact} />
        </motion.div>
      </AnimatePresence>
      <StepNote>{current.note}</StepNote>
    </VizFrame>
  );
}

export default function RequestLifecycle() {
  const [scenario, setScenario] = useState<Scenario>("first");
  return <Lifecycle key={scenario} scenario={scenario} onScenario={setScenario} />;
}
