"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { CodeTrace, Segmented, StepNote, VizFrame } from "../viz-kit";

interface DNode {
  id: number;
  type: "element" | "text";
  tag: string;
  attrs: Record<string, string>;
  text?: string;
  parent: number | null;
  children: number[];
  depth: number;
}

const SNIPPETS = {
  card: `<article class="card" id="post">
  <h2 class="title">Hello</h2>
  <p>Read <a href="/more">more</a></p>
  <button class="btn primary">Like</button>
</article>`,
  list: `<ul id="menu">
  <li class="item active"><a href="/">Home</a></li>
  <li class="item"><a href="/blog">Blog</a></li>
  <li class="item"><a href="/about">About</a></li>
</ul>`,
  form: `<form id="signup">
  <label for="email">Email</label>
  <input id="email" class="field" type="email">
  <div class="row">
    <input class="field" type="password">
    <button class="btn">Go</button>
  </div>
</form>`,
} as const;
type SnippetKey = keyof typeof SNIPPETS;

const VOID = new Set(["input", "br", "img", "hr", "meta", "link"]);

/** Tiny deterministic HTML parser for well-formed snippets. Node 0 is `document`. */
function parse(html: string): DNode[] {
  const nodes: DNode[] = [{ id: 0, type: "element", tag: "#document", attrs: {}, parent: null, children: [], depth: 0 }];
  const stack = [0];
  const re = /<\/?([a-z0-9]+)([^>]*)>|([^<]+)/gi;
  let m: RegExpExecArray | null;
  const push = (n: Omit<DNode, "id" | "parent" | "depth" | "children">) => {
    const parent = stack[stack.length - 1];
    const node: DNode = { ...n, id: nodes.length, parent, children: [], depth: nodes[parent].depth + 1 };
    nodes.push(node);
    nodes[parent].children.push(node.id);
    return node.id;
  };
  while ((m = re.exec(html))) {
    if (m[3] !== undefined) {
      const t = m[3].replace(/\s+/g, " ").trim();
      if (t) push({ type: "text", tag: "#text", attrs: {}, text: t });
    } else if (m[0].startsWith("</")) {
      stack.pop();
    } else {
      const attrs: Record<string, string> = {};
      for (const a of m[2].matchAll(/([\w-]+)(?:="([^"]*)")?/g)) attrs[a[1]] = a[2] ?? "";
      const id = push({ type: "element", tag: m[1].toLowerCase(), attrs });
      if (!VOID.has(m[1].toLowerCase())) stack.push(id);
    }
  }
  return nodes;
}

type Compound = { tag?: string; id?: string; classes: string[] };
function parseSelector(sel: string): { parts: Compound[]; combs: string[] } {
  const tokens = sel.trim().replace(/\s*>\s*/g, " > ").split(/\s+/).filter(Boolean);
  const parts: Compound[] = [];
  const combs: string[] = [];
  for (const t of tokens) {
    if (t === ">") {
      combs[parts.length - 1] = ">";
      continue;
    }
    if (parts.length && combs[parts.length - 1] === undefined) combs[parts.length - 1] = " ";
    const c: Compound = { classes: [] };
    for (const p of t.match(/[#.]?[\w-]+/g) ?? []) {
      if (p[0] === "#") c.id = p.slice(1);
      else if (p[0] === ".") c.classes.push(p.slice(1));
      else c.tag = p.toLowerCase();
    }
    parts.push(c);
  }
  return { parts, combs };
}

function matches(nodes: DNode[], idx: number, sel: ReturnType<typeof parseSelector>, part = sel.parts.length - 1): boolean {
  const n = nodes[idx];
  if (!n || n.type !== "element" || idx === 0 || part < 0) return false;
  const c = sel.parts[part];
  const cls = (n.attrs.class ?? "").split(/\s+/);
  if ((c.tag && c.tag !== n.tag) || (c.id && n.attrs.id !== c.id) || c.classes.some((k) => !cls.includes(k))) return false;
  if (part === 0) return true;
  if (sel.combs[part - 1] === ">") return n.parent !== null && matches(nodes, n.parent, sel, part - 1);
  for (let p = n.parent; p !== null; p = nodes[p].parent) if (matches(nodes, p, sel, part - 1)) return true;
  return false;
}

const label = (n: DNode) =>
  n.type === "text"
    ? `"${n.text}"`
    : n.id === 0
      ? "document"
      : `<${n.tag}${n.attrs.id ? `#${n.attrs.id}` : ""}${n.attrs.class ? "." + n.attrs.class.split(/\s+/).join(".") : ""}>`;

const PRESETS: Record<SnippetKey, string[]> = {
  card: ["p a", ".btn", "article > a", "#post .title"],
  list: ["li a", ".item.active a", "ul > a", "#menu > li"],
  form: [".field", "form > input", ".row .btn", "#signup input"],
};

export default function DomTree() {
  const reduce = useReducedMotion();
  const [snippet, setSnippet] = useState<SnippetKey>("card");
  const [selected, setSelected] = useState(1);
  const [query, setQuery] = useState(PRESETS.card[0]);

  const nodes = parse(SNIPPETS[snippet]);
  const sel = nodes[selected] ?? nodes[1];
  const parent = sel.parent !== null ? nodes[sel.parent] : null;
  const siblings = parent ? parent.children.filter((c) => c !== sel.id) : [];
  const parsed = parseSelector(query);
  const matched = parsed.parts.length ? nodes.filter((n) => matches(nodes, n.id, parsed)).map((n) => n.id) : [];
  const first = matched[0];

  const pick = (k: SnippetKey) => {
    setSnippet(k);
    setSelected(1);
    setQuery(PRESETS[k][0]);
  };

  const relation = (id: number) =>
    id === sel.id ? "self" : id === parent?.id ? "parent" : sel.children.includes(id) ? "child" : siblings.includes(id) ? "sibling" : null;

  const relCls = { self: "border-accent bg-accent-soft text-accent", parent: "border-warning/60 bg-warning-soft text-warning", child: "border-teal/60 bg-teal-soft text-teal", sibling: "border-line-strong bg-surface-3 text-fg" };

  return (
    <VizFrame
      title="HTML → DOM tree"
      description="The browser parses markup into a tree of nodes. Click a node; try selectors."
      controls={
        <Segmented
          label="HTML snippet"
          value={snippet}
          onChange={pick}
          options={[
            { value: "card", label: "Card" },
            { value: "list", label: "List" },
            { value: "form", label: "Form" },
          ]}
        />
      }
      footer={
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
          <span>parentNode: <code className="font-mono text-fg">{parent ? label(parent) : "null"}</code></span>
          <span>children: <code className="font-mono text-fg">{sel.children.length}</code></span>
          <span>siblings: <code className="font-mono text-fg">{siblings.length}</code></span>
        </div>
      }
    >
      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-3">
          <CodeTrace code={SNIPPETS[snippet]} />
          <div className="rounded-lg border border-line bg-surface-2/50 p-3">
            <label htmlFor="dom-query" className="text-xs text-fg-2">
              document.querySelector(…)
            </label>
            <input
              id="dom-query"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              spellCheck={false}
              className="mt-1 w-full rounded border border-line bg-bg px-2 py-1 font-mono text-xs text-fg focus:border-accent focus:outline-none"
            />
            <div className="mt-2 flex flex-wrap gap-1">
              {PRESETS[snippet].map((p) => (
                <button key={p} type="button" onClick={() => setQuery(p)} className="rounded border border-line px-1.5 py-0.5 font-mono text-[11px] text-fg-2 hover:border-accent hover:text-accent">
                  {p}
                </button>
              ))}
            </div>
            <p className="mt-2 font-mono text-[11px] text-muted">
              querySelector → {first !== undefined ? label(nodes[first]) : "null"} · querySelectorAll → {matched.length} node{matched.length === 1 ? "" : "s"}
            </p>
          </div>
        </div>
        <ul className="flex flex-col gap-0.5 overflow-x-auto rounded-lg border border-line bg-bg p-2" aria-label="DOM tree">
          {nodes.map((n) => {
            const rel = relation(n.id);
            const hit = matched.includes(n.id);
            return (
              <li key={`${snippet}-${n.id}`} style={{ paddingLeft: n.depth * 14 }} className="flex items-center gap-1.5">
                <motion.button
                  type="button"
                  initial={reduce ? false : { opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.2, delay: reduce ? 0 : n.id * 0.015 }}
                  onClick={() => setSelected(n.id)}
                  aria-pressed={n.id === sel.id}
                  className={cn(
                    "whitespace-nowrap rounded border px-1.5 py-0.5 font-mono text-[11px] transition-colors",
                    rel ? relCls[rel] : n.type === "text" ? "border-transparent text-muted italic" : "border-line bg-surface text-fg-2 hover:border-line-strong",
                    hit && "ring-2 ring-success",
                  )}
                >
                  {label(n)}
                </motion.button>
                {rel && rel !== "self" && <span className="text-[10px] text-muted">{rel}</span>}
                {n.id === first && <span className="text-[10px] font-semibold text-success">1st match</span>}
              </li>
            );
          })}
        </ul>
      </div>
      <StepNote>
        {`${label(sel)} is a ${sel.type === "text" ? "text node (a leaf: text inside elements becomes its own node)" : "element node"} with ${sel.children.length} child node${sel.children.length === 1 ? "" : "s"}. `}
        {matched.length
          ? `"${query}" is checked right-to-left: the browser finds elements matching the last part, then walks up ancestors. querySelector returns the first match in depth-first document order; querySelectorAll returns all ${matched.length}.`
          : `"${query}" matches nothing, so querySelector returns null.${query.includes(">") ? " > requires a direct parent, not just any ancestor." : ""}`}
      </StepNote>
    </VizFrame>
  );
}
