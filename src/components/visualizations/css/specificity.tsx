"use client";

import { useState } from "react";
import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { CodeTrace, StepNote, VizButton, VizFrame } from "../viz-kit";

type Spec = [number, number, number];
interface Pseudo { name: string; args?: Complex[] }
interface Compound { tag?: string; ids: string[]; classes: string[]; attrs: { name: string; val?: string }[]; pseudos: Pseudo[]; pseudoEl?: string }
type Complex = { parts: Compound[]; combs: (" " | ">")[] };
interface El { tag: string; id?: string; classes: string[]; attrs: Record<string, string>; first: boolean; last: boolean }

// Target: html > body > nav#main.menu > ul > li.item.active (first child) > a#cta.btn.primary[href]
const CHAIN: El[] = [
  { tag: "html", classes: [], attrs: {}, first: true, last: true },
  { tag: "body", classes: [], attrs: {}, first: false, last: true },
  { tag: "nav", id: "main", classes: ["menu"], attrs: {}, first: true, last: false },
  { tag: "ul", classes: [], attrs: {}, first: true, last: true },
  { tag: "li", classes: ["item", "active"], attrs: {}, first: true, last: false },
  { tag: "a", id: "cta", classes: ["btn", "primary"], attrs: { href: "/signup" }, first: true, last: true },
];
const HTML = `<nav id="main" class="menu">
  <ul>
    <li class="item active">
      <a id="cta" class="btn primary" href="/signup">Sign up</a>
    </li>
    <li class="item">…</li>
  </ul>
</nav>`;

function splitTop(s: string, sep: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of s) {
    if (ch === "(" || ch === "[") depth++;
    if (ch === ")" || ch === "]") depth--;
    if (ch === sep && depth === 0) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out.map((x) => x.trim()).filter(Boolean);
}

function parseComplex(sel: string): Complex {
  const parts: Compound[] = [];
  const combs: (" " | ">")[] = [];
  let i = 0;
  const s = sel.trim();
  let pending: " " | ">" | null = null;
  const ident = () => {
    const m = /^[-\w*]+/.exec(s.slice(i));
    i += m ? m[0].length : 1;
    return m ? m[0] : "";
  };
  while (i < s.length) {
    const ch = s[i];
    if (ch === " " || ch === ">") {
      if (ch === ">") pending = ">";
      else if (!pending) pending = " ";
      i++;
      continue;
    }
    if (parts.length && pending) combs.push(pending);
    pending = null;
    const c: Compound = { ids: [], classes: [], attrs: [], pseudos: [] };
    while (i < s.length && s[i] !== " " && s[i] !== ">") {
      const k = s[i];
      if (k === "#") { i++; c.ids.push(ident()); }
      else if (k === ".") { i++; c.classes.push(ident()); }
      else if (k === "[") {
        const end = s.indexOf("]", i);
        const body = s.slice(i + 1, end < 0 ? s.length : end);
        const [name, val] = body.split("=");
        c.attrs.push({ name: name.replace(/[~|^$*]$/, "").trim(), val: val?.replace(/["']/g, "").trim() });
        i = end < 0 ? s.length : end + 1;
      } else if (k === ":") {
        const el = s[i + 1] === ":";
        i += el ? 2 : 1;
        const name = ident().toLowerCase();
        let args: Complex[] | undefined;
        if (s[i] === "(") {
          let depth = 0;
          let j = i;
          for (; j < s.length; j++) {
            if (s[j] === "(") depth++;
            if (s[j] === ")" && --depth === 0) break;
          }
          args = splitTop(s.slice(i + 1, j), ",").map(parseComplex);
          i = j + 1;
        }
        if (el || name === "before" || name === "after") c.pseudoEl = name;
        else c.pseudos.push({ name, args });
      } else {
        const t = ident();
        if (t !== "*") c.tag = t.toLowerCase();
      }
    }
    parts.push(c);
  }
  return { parts, combs };
}

const add = (a: Spec, b: Spec): Spec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const cmp = (a: Spec, b: Spec) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

function specOf(cx: Complex): Spec {
  return cx.parts.reduce<Spec>((acc, c) => {
    let s: Spec = [c.ids.length, c.classes.length + c.attrs.length, (c.tag ? 1 : 0) + (c.pseudoEl ? 1 : 0)];
    for (const p of c.pseudos) {
      if (p.name === "where") continue;
      if (p.args && ["is", "not", "has"].includes(p.name)) s = add(s, p.args.map(specOf).reduce((m, x) => (cmp(x, m) > 0 ? x : m), [0, 0, 0] as Spec));
      else s = add(s, [0, 1, 0]);
    }
    return add(acc, s);
  }, [0, 0, 0]);
}

function matchCompound(c: Compound, el: El, hover: boolean): boolean {
  if (c.pseudoEl) return false;
  if (c.tag && c.tag !== el.tag) return false;
  if (c.ids.some((id) => id !== el.id)) return false;
  if (c.classes.some((k) => !el.classes.includes(k))) return false;
  if (c.attrs.some((a) => !(a.name in el.attrs) || (a.val !== undefined && el.attrs[a.name] !== a.val))) return false;
  return c.pseudos.every((p) => {
    const anyArg = () => (p.args ?? []).some((a) => matchAt(a, CHAIN.indexOf(el), hover));
    if (p.name === "not") return !anyArg();
    if (p.name === "is" || p.name === "where") return anyArg();
    if (p.name === "first-child") return el.first;
    if (p.name === "last-child") return el.last;
    if (p.name === "hover") return hover;
    return false;
  });
}

function matchAt(cx: Complex, idx: number, hover: boolean, part = cx.parts.length - 1): boolean {
  if (idx < 0 || !matchCompound(cx.parts[part], CHAIN[idx], hover)) return false;
  if (part === 0) return true;
  const comb = cx.combs[part - 1];
  if (comb === ">") return matchAt(cx, idx - 1, hover, part - 1);
  for (let j = idx - 1; j >= 0; j--) if (matchAt(cx, j, hover, part - 1)) return true;
  return false;
}

const COLORS = [
  { name: "accent", text: "text-accent", chip: "bg-accent-soft border-accent/40" },
  { name: "teal", text: "text-teal", chip: "bg-teal-soft border-teal/40" },
  { name: "warning", text: "text-warning", chip: "bg-warning-soft border-warning/40" },
  { name: "danger", text: "text-danger", chip: "bg-danger-soft border-danger/40" },
];

interface Rule { sel: string; important: boolean }
const INITIAL: Rule[] = [
  { sel: "nav a", important: false },
  { sel: ".menu .item > .btn", important: false },
  { sel: "a#cta", important: false },
  { sel: ":where(#main) a.btn:not(.ghost)", important: false },
];

export default function Specificity() {
  const reduce = useReducedMotion();
  const [rules, setRules] = useState<Rule[]>(INITIAL);
  const [hover, setHover] = useState(false);
  const target = CHAIN.length - 1;

  const evald = rules.map((r, i) => {
    const list = splitTop(r.sel, ",").map(parseComplex);
    const matching = list.filter((cx) => matchAt(cx, target, hover));
    const specs = (matching.length ? matching : list).map(specOf);
    const spec = specs.reduce((m, x) => (cmp(x, m) > 0 ? x : m), [0, 0, 0] as Spec);
    const pseudoEl = list.some((cx) => cx.parts[cx.parts.length - 1]?.pseudoEl);
    return { ...r, i, spec, matches: matching.length > 0, pseudoEl };
  });
  const ranked = evald
    .filter((r) => r.matches)
    .sort((a, b) => Number(b.important) - Number(a.important) || cmp(b.spec, a.spec) || b.i - a.i);
  const winner = ranked[0];
  const runner = ranked[1];

  let note = "No rule matches the <a>, so it inherits its colour from its parent.";
  if (winner) {
    note = `Rule ${winner.i + 1} wins with (${winner.spec.join(",")}).`;
    if (runner) {
      if (winner.important && !runner.important) note += " !important declarations beat any normal declaration regardless of specificity.";
      else if (cmp(winner.spec, runner.spec) === 0) note += ` It ties rule ${runner.i + 1}, so the later rule in source order wins.`;
      else {
        const col = winner.spec[0] !== runner.spec[0] ? "a (IDs)" : winner.spec[1] !== runner.spec[1] ? "b (classes, attributes, pseudo-classes)" : "c (types, pseudo-elements)";
        note += ` It beats rule ${runner.i + 1} (${runner.spec.join(",")}) at column ${col}; columns compare left to right, never summed.`;
      }
    }
  }

  const setRule = (i: number, patch: Partial<Rule>) => setRules((l) => l.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  return (
    <VizFrame
      title="Selector specificity"
      description="Edit selectors to see their (a, b, c) score and which rule colours the link."
      controls={
        <>
          <VizButton active={hover} onClick={() => setHover((h) => !h)}>
            a:hover {hover ? "on" : "off"}
          </VizButton>
          <VizButton onClick={() => setRules(INITIAL)}>Reset</VizButton>
        </>
      }
      footer={
        <span className="text-xs">
          Rendered link:{" "}
          <span className={cn("font-semibold underline", winner ? COLORS[winner.i].text : "text-fg")}>Sign up</span>
          {winner && <span className="ml-1 font-mono text-muted">color: {COLORS[winner.i].name}</span>}
        </span>
      }
    >
      <div className="grid gap-4 lg:grid-cols-[1fr_minmax(0,280px)]">
        <LayoutGroup>
          <ol className="flex flex-col gap-2">
            {evald.map((r) => (
              <motion.li
                key={r.i}
                layout={!reduce}
                className={cn(
                  "rounded-lg border p-2 transition-colors",
                  winner?.i === r.i ? "border-success bg-success-soft/60" : r.matches ? "border-line-strong bg-surface" : "border-line bg-surface-2/50 opacity-70",
                )}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className={cn("size-3 rounded-full border", COLORS[r.i].chip)} aria-hidden />
                  <label className="sr-only" htmlFor={`spec-rule-${r.i}`}>
                    Selector for rule {r.i + 1}
                  </label>
                  <input
                    id={`spec-rule-${r.i}`}
                    value={r.sel}
                    onChange={(e) => setRule(r.i, { sel: e.target.value })}
                    spellCheck={false}
                    className="min-w-0 flex-1 rounded border border-line bg-bg px-2 py-1 font-mono text-xs text-fg focus:border-accent focus:outline-none"
                  />
                  <span className="flex gap-0.5 font-mono text-xs" aria-label={`Specificity ${r.spec.join(", ")}`}>
                    {r.spec.map((n, k) => (
                      <span key={k} className={cn("rounded px-1.5 py-0.5", n ? "bg-accent-soft text-accent" : "bg-surface-3 text-muted")}>
                        {n}
                      </span>
                    ))}
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] text-muted">
                  <span className={r.matches ? "text-success" : ""}>
                    {r.matches ? "matches <a>" : r.pseudoEl ? "targets a pseudo-element, not <a>" : "does not match"}
                  </span>
                  <label className="flex items-center gap-1">
                    <input type="checkbox" checked={r.important} onChange={(e) => setRule(r.i, { important: e.target.checked })} className="accent-accent" />
                    !important
                  </label>
                  <span className="font-mono">{`{ color: ${COLORS[r.i].name}${r.important ? " !important" : ""} }`}</span>
                  {winner?.i === r.i && <span className="font-semibold text-success">wins</span>}
                </div>
              </motion.li>
            ))}
          </ol>
        </LayoutGroup>
        <div className="flex min-w-0 flex-col gap-2">
          <CodeTrace code={HTML} activeLine={4} />
          <p className="text-[11px] leading-relaxed text-muted">
            a = IDs · b = classes, [attr], :pseudo-classes · c = types, ::pseudo-elements. :is()/:not() take their most specific argument; :where() is always 0.
          </p>
        </div>
      </div>
      <StepNote>{note}</StepNote>
    </VizFrame>
  );
}
