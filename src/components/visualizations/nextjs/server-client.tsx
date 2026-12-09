"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Segmented, StepNote, VizButton, VizFrame } from "../viz-kit";
import { cn } from "@/lib/utils";
import { Chip, useQuickTransition } from "./_shared";

type NodeId = "root" | "header" | "logo" | "search" | "page" | "list" | "card" | "cart";

interface TreeNode {
  id: NodeId;
  name: string;
  parent: NodeId | null;
  kb: number;
  uses: string;
  lockedClient?: boolean;
  serverOnly?: string;
}

const NODES: TreeNode[] = [
  { id: "root", name: "RootLayout", parent: null, kb: 1, uses: "<html>, fonts" },
  { id: "header", name: "Header", parent: "root", kb: 2, uses: "static markup" },
  { id: "logo", name: "Logo", parent: "header", kb: 1, uses: "SVG" },
  { id: "search", name: "SearchBar", parent: "header", kb: 6, uses: "useState, onChange", lockedClient: true },
  { id: "page", name: "ProductsPage", parent: "root", kb: 2, uses: "await params" },
  { id: "list", name: "ProductList", parent: "page", kb: 3, uses: "await db.products()", serverOnly: "db driver + DATABASE_URL secret" },
  { id: "card", name: "ProductCard", parent: "list", kb: 2, uses: "formatting" },
  { id: "cart", name: "AddToCart", parent: "card", kb: 3, uses: "onClick, useOptimistic" },
];
const byId = Object.fromEntries(NODES.map((n) => [n.id, n])) as Record<NodeId, TreeNode>;
const depth = (n: TreeNode): number => (n.parent ? 1 + depth(byId[n.parent]) : 0);

type PropKind = "data" | "fn" | "action" | "class";
const PROPS: Record<PropKind, { label: string; code: string; ok: boolean; why: string }> = {
  data: { label: "Plain data", code: "<AddToCart product={{ id: 7, price: 12 }} />", ok: true, why: "Plain objects, arrays, strings, numbers, Dates, Maps and Promises are serialisable into the RSC payload." },
  fn: { label: "Function", code: "<AddToCart onAdd={() => cart.add(7)} />", ok: false, why: "A function closure cannot be serialised: it lives on the server and the browser could never call it. Next.js throws 'Functions cannot be passed directly to Client Components'." },
  action: { label: "Server Action", code: "<AddToCart onAdd={addToCart} />  // 'use server'", ok: true, why: "A Server Action is sent as a reference ID. Calling it in the browser makes a POST back to the server, where the real code runs." },
  class: { label: "Class instance", code: "<AddToCart price={new Money(12)} />", ok: false, why: "Class instances lose their prototype in serialisation, so React rejects them. Pass plain values instead." },
};

const RUNTIME_KB = 45;

export default function ServerClient() {
  const [own, setOwn] = useState<Record<NodeId, boolean>>({
    root: false, header: false, logo: false, search: true, page: false, list: false, card: false, cart: true,
  });
  const [prop, setProp] = useState<PropKind>("data");
  const [last, setLast] = useState<string>("Toggle 'use client' on a component to move the boundary.");
  const t = useQuickTransition();

  const isClient = (id: NodeId): boolean => {
    const n = byId[id];
    return own[id] || (n.parent ? isClient(n.parent) : false);
  };
  const clientNodes = NODES.filter((n) => isClient(n.id));
  const leaked = clientNodes.filter((n) => n.serverOnly);
  const bundle = clientNodes.length ? RUNTIME_KB + clientNodes.reduce((s, n) => s + n.kb + (n.serverOnly ? 180 : 0), 0) : 0;
  const crossesBoundary = !isClient("card") && isClient("cart");
  const propError = crossesBoundary && !PROPS[prop].ok;

  function toggle(n: TreeNode) {
    if (n.lockedClient) return;
    const next = !own[n.id];
    setOwn((o) => ({ ...o, [n.id]: next }));
    const inheritedKids = NODES.filter((c) => c.parent === n.id).map((c) => c.name);
    setLast(
      next
        ? `${n.name} is now a Client Component. Everything it imports (${inheritedKids.join(", ") || "nothing"}) joins the client bundle too, because a 'use client' file marks an entry point into the browser module graph.`
        : `${n.name} renders on the server again; its code stays off the browser.`,
    );
  }

  return (
    <VizFrame
      title="Server and Client Components"
      description="Components are Server Components by default. 'use client' marks the boundary where code starts shipping to the browser."
      footer={
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
          <span>
            JS sent to browser: <span className="font-mono text-fg">{bundle} kB</span>
          </span>
          <span className="text-muted">({clientNodes.map((n) => n.name).join(", ") || "none"} + React runtime)</span>
        </div>
      }
    >
      <div className="grid gap-4 md:grid-cols-[1.2fr_1fr]">
        <ul className="space-y-1" aria-label="Component tree">
          {NODES.map((n) => {
            const client = isClient(n.id);
            const inherited = client && !own[n.id];
            return (
              <li key={n.id} style={{ paddingLeft: `${depth(n) * 14}px` }}>
                <div
                  className={cn(
                    "flex flex-wrap items-center gap-2 rounded-md border px-2 py-1.5 text-xs transition-colors",
                    client ? "border-accent/40 bg-accent-soft/50" : "border-teal/30 bg-teal-soft/40",
                  )}
                >
                  <span className="font-mono font-medium text-fg">{`<${n.name}>`}</span>
                  <motion.span layout transition={t}>
                    <Chip tone={client ? "accent" : "teal"}>{client ? (inherited ? "client (imported)" : "client") : "server"}</Chip>
                  </motion.span>
                  <span className="hidden text-muted sm:inline">{n.uses}</span>
                  <VizButton
                    className="ml-auto"
                    active={own[n.id]}
                    disabled={n.lockedClient}
                    onClick={() => toggle(n)}
                    aria-label={`Toggle 'use client' on ${n.name}`}
                    title={n.lockedClient ? "Uses useState, so it must be a Client Component" : undefined}
                  >
                    {"'use client'"}
                  </VizButton>
                </div>
              </li>
            );
          })}
        </ul>

        <div className="space-y-3">
          <div className="rounded-lg border border-line bg-surface-2/50 p-3">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted">Prop from ProductCard → AddToCart</p>
            <Segmented
              label="Prop type"
              value={prop}
              onChange={setProp}
              options={(Object.keys(PROPS) as PropKind[]).map((k) => ({ value: k, label: PROPS[k].label }))}
            />
            <pre className="mt-2 overflow-x-auto rounded-md border border-code-line bg-code px-2 py-1.5 font-mono text-[11.5px] text-code-fg">
              {PROPS[prop].code}
            </pre>
            <AnimatePresence mode="wait" initial={false}>
              <motion.p
                key={`${prop}-${crossesBoundary}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={t}
                className={cn("mt-2 rounded-md px-2 py-1.5 text-xs", propError ? "bg-danger-soft text-danger" : "bg-success-soft text-success")}
              >
                {crossesBoundary
                  ? `${PROPS[prop].ok ? "✓ Serialisable." : "✗ Error."} ${PROPS[prop].why}`
                  : "✓ No boundary here: both components are on the same side, so any prop works (plain JS call)."}
              </motion.p>
            </AnimatePresence>
          </div>

          {leaked.length > 0 && (
            <p className="rounded-md bg-danger-soft px-2 py-1.5 text-xs text-danger" role="alert">
              ✗ {leaked.map((n) => n.name).join(", ")} now runs in the browser: its {leaked[0].serverOnly} would ship to every visitor
              (and async data access fails there). Keep data fetching in Server Components.
            </p>
          )}
        </div>
      </div>
      <StepNote>{last}</StepNote>
    </VizFrame>
  );
}
