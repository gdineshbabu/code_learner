"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { StepNote, VizButton, VizFrame } from "../viz-kit";
import { LabeledSelect, OpLog } from "./_shared";

interface Commit {
  id: string;
  parents: string[];
  lane: number;
  seq: number;
}
type Head = { kind: "branch"; name: string } | { kind: "detached"; id: string };
interface Repo {
  commits: Record<string, Commit>;
  order: string[];
  branches: Record<string, string>;
  lanes: Record<string, number>;
  head: Head;
  seq: number;
  log: string[];
  note: string;
}

const NEW_BRANCHES = ["feature", "bugfix", "experiment", "hotfix"];

function initial(): Repo {
  return {
    commits: { c1: { id: "c1", parents: [], lane: 0, seq: 1 }, c2: { id: "c2", parents: ["c1"], lane: 0, seq: 2 } },
    order: ["c1", "c2"],
    branches: { main: "c2" },
    lanes: { main: 0 },
    head: { kind: "branch", name: "main" },
    seq: 2,
    log: ["git init", 'git commit -m "c1"', 'git commit -m "c2"'],
    note: "A repository with two commits on main. HEAD points to the branch main, which points to commit c2.",
  };
}

const headCommit = (r: Repo) => (r.head.kind === "branch" ? r.branches[r.head.name] : r.head.id);

function ancestors(r: Repo, id: string): Set<string> {
  const seen = new Set<string>();
  const stack = [id];
  while (stack.length) {
    const c = stack.pop()!;
    if (seen.has(c)) continue;
    seen.add(c);
    stack.push(...r.commits[c].parents);
  }
  return seen;
}

function mergeBase(r: Repo, a: string, b: string): string {
  const A = ancestors(r, a);
  let best = "";
  for (const id of ancestors(r, b)) if (A.has(id) && (!best || r.commits[id].seq > r.commits[best].seq)) best = id;
  return best;
}

/** Move HEAD (and the checked-out branch, if any) to commit id. */
function moveHead(r: Repo, id: string): Pick<Repo, "branches" | "head"> {
  if (r.head.kind === "branch") return { branches: { ...r.branches, [r.head.name]: id }, head: r.head };
  return { branches: r.branches, head: { kind: "detached", id } };
}

function addCommit(r: Repo, id: string, parents: string[], lane: number, seq: number): Record<string, Commit> {
  return { ...r.commits, [id]: { id, parents, lane, seq } };
}

const curLane = (r: Repo) => (r.head.kind === "branch" ? r.lanes[r.head.name] : r.commits[r.head.id].lane);

export default function GitGraph() {
  const [repo, setRepo] = useState<Repo>(initial);
  const [target, setTarget] = useState("main");
  const [noFf, setNoFf] = useState(false);
  const reduce = useReducedMotion();

  const current = repo.head.kind === "branch" ? repo.head.name : null;
  const others = Object.keys(repo.branches).filter((b) => b !== current);
  const tgt = others.includes(target) ? target : (others[0] ?? "");
  // Event handlers compute the next repo from the current one (no updater side effects).
  const run = (fn: (r: Repo) => Repo) => setRepo(fn(repo));

  const commit = () =>
    run((r) => {
      const seq = r.seq + 1;
      const id = `c${seq}`;
      const parent = headCommit(r);
      const commits = addCommit(r, id, [parent], curLane(r), seq);
      const where = r.head.kind === "branch" ? `branch ${r.head.name} moves` : "detached HEAD moves (no branch tracks it!)";
      return { ...r, ...moveHead(r, id), commits, order: [...r.order, id], seq, log: [...r.log, `git commit -m "${id}"`], note: `New commit ${id} with parent ${parent}; ${where} to ${id}.` };
    });

  const branch = () =>
    run((r) => {
      const name = NEW_BRANCHES.find((n) => !(n in r.branches));
      if (!name) return { ...r, note: "All demo branch names are used — reset the playground to start over." };
      const at = headCommit(r);
      const lane = Math.max(...Object.values(r.lanes)) + 1;
      setTarget(r.head.kind === "branch" ? r.head.name : "main");
      return { ...r, branches: { ...r.branches, [name]: at }, lanes: { ...r.lanes, [name]: lane }, head: { kind: "branch", name }, log: [...r.log, `git switch -c ${name}`], note: `Created branch ${name} at ${at} and switched to it. A branch is just a movable pointer — no commits were copied.` };
    });

  const switchTo = () =>
    run((r) => {
      if (!tgt) return r;
      setTarget(current ?? "main");
      return { ...r, head: { kind: "branch", name: tgt }, log: [...r.log, `git switch ${tgt}`], note: `HEAD now points to ${tgt} (${r.branches[tgt]}). The working tree is updated to that snapshot.` };
    });

  const detach = () =>
    run((r) => {
      const p = r.commits[headCommit(r)].parents[0];
      if (!p) return { ...r, note: "The root commit has no parent." };
      return { ...r, head: { kind: "detached", id: p }, log: [...r.log, `git checkout HEAD~1`], note: `Detached HEAD at ${p}. New commits here belong to no branch and become unreachable once you switch away.` };
    });

  const merge = () =>
    run((r) => {
      if (r.head.kind !== "branch" || !tgt) return { ...r, note: "Switch to a branch before merging." };
      const ours = r.branches[r.head.name];
      const theirs = r.branches[tgt];
      const cmd = `git merge ${noFf ? "--no-ff " : ""}${tgt}`;
      if (ancestors(r, ours).has(theirs)) return { ...r, log: [...r.log, cmd], note: `Already up to date: ${tgt} (${theirs}) is already contained in ${r.head.name}.` };
      if (ancestors(r, theirs).has(ours) && !noFf)
        return { ...r, ...moveHead(r, theirs), log: [...r.log, cmd], note: `Fast-forward: ${r.head.name} had no new commits since ${tgt} branched off, so its pointer simply moves to ${theirs}. No merge commit.` };
      const base = mergeBase(r, ours, theirs);
      const seq = r.seq + 1;
      const id = `c${seq}`;
      const commits = addCommit(r, id, [ours, theirs], r.lanes[r.head.name], seq);
      return { ...r, ...moveHead(r, id), commits, order: [...r.order, id], seq, log: [...r.log, cmd], note: `Three-way merge of ${ours} and ${theirs} using merge base ${base}. Merge commit ${id} has two parents.` };
    });

  const rebase = () =>
    run((r) => {
      if (r.head.kind !== "branch" || !tgt) return { ...r, note: "Rebase needs a checked-out branch." };
      const ours = r.branches[r.head.name];
      const onto = r.branches[tgt];
      const cmd = `git rebase ${tgt}`;
      if (ancestors(r, onto).has(ours)) return { ...r, ...moveHead(r, onto), log: [...r.log, cmd], note: `${r.head.name} was behind ${tgt}; rebase just fast-forwards it to ${onto}.` };
      const theirs = ancestors(r, onto);
      const toReplay = [...ancestors(r, ours)].filter((c) => !theirs.has(c) && r.commits[c].parents.length < 2).sort((a, b) => r.commits[a].seq - r.commits[b].seq);
      if (!toReplay.length) return { ...r, log: [...r.log, cmd], note: `${r.head.name} is already based on ${tgt}.` };
      let commits = r.commits;
      let order = r.order;
      let tip = onto;
      let seq = r.seq;
      const lane = r.lanes[r.head.name];
      for (const c of toReplay) {
        seq += 1;
        let id = `${c}'`;
        while (commits[id]) id += "'";
        commits = { ...commits, [id]: { id, parents: [tip], lane, seq } };
        order = [...order, id];
        tip = id;
      }
      return { ...r, ...moveHead(r, tip), commits, order, seq, log: [...r.log, cmd], note: `Replayed ${toReplay.join(", ")} on top of ${onto} as new commits (${toReplay.map((c) => c + "'").join(", ")}). New ids because the parent changed; the originals are now unreachable (faded).` };
    });

  const reset = () =>
    run((r) => {
      const h = headCommit(r);
      const p = r.commits[h].parents[0];
      if (!p) return { ...r, note: "The root commit has no parent to reset to." };
      const who = r.head.kind === "branch" ? `${r.head.name} moves` : "HEAD moves";
      return { ...r, ...moveHead(r, p), log: [...r.log, "git reset --hard HEAD~1"], note: `${who} back from ${h} to ${p}. ${h} still exists but is unreachable from any branch (recoverable via reflog until garbage collected).` };
    });

  // ----- layout -----
  const reachable = new Set<string>();
  for (const id of [...Object.values(repo.branches), headCommit(repo)]) for (const a of ancestors(repo, id)) reachable.add(a);
  const maxLane = Math.max(...repo.order.map((id) => repo.commits[id].lane));
  const DX = 56;
  const DY = 46;
  const PADX = 30;
  const PADY = 34;
  const pos = (id: string) => ({ x: PADX + repo.order.indexOf(id) * DX, y: PADY + repo.commits[id].lane * DY });
  const width = PADX * 2 + (repo.order.length - 1) * DX + 40;
  const height = PADY + maxLane * DY + 34;
  const labelsAt: Record<string, string[]> = {};
  for (const [b, id] of Object.entries(repo.branches)) (labelsAt[id] ??= []).push(b);
  const hc = headCommit(repo);

  return (
    <VizFrame
      title="Git branching playground"
      description="Commits form a DAG; branches and HEAD are just pointers into it."
      controls={
        <VizButton onClick={() => { setRepo(initial()); setTarget("main"); }} aria-label="Reset playground">
          Reset
        </VizButton>
      }
      footer={
        <span>
          HEAD → <span className="font-mono text-fg">{repo.head.kind === "branch" ? `${repo.head.name} (${hc})` : `${hc} (detached)`}</span>
        </span>
      }
    >
      <div className="flex flex-wrap items-center gap-2" role="toolbar" aria-label="Git commands">
        <VizButton variant="primary" onClick={commit}>commit</VizButton>
        <VizButton onClick={branch}>switch -c (new branch)</VizButton>
        <VizButton onClick={detach}>checkout HEAD~1</VizButton>
        <VizButton onClick={reset}>reset --hard HEAD~1</VizButton>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2" role="toolbar" aria-label="Commands using another branch">
        <LabeledSelect label="other branch" value={tgt} onChange={setTarget} disabled={!others.length} options={others.map((b) => ({ value: b, label: b }))} />
        <VizButton onClick={switchTo} disabled={!tgt}>switch</VizButton>
        <VizButton onClick={merge} disabled={!tgt || !current}>merge</VizButton>
        <VizButton onClick={rebase} disabled={!tgt || !current}>rebase onto</VizButton>
        <label className="inline-flex items-center gap-1 text-xs text-muted">
          <input type="checkbox" checked={noFf} onChange={(e) => setNoFf(e.target.checked)} className="accent-accent" /> --no-ff
        </label>
      </div>

      <div className="mt-3 overflow-x-auto rounded-lg border border-line bg-surface-2/40">
        <svg viewBox={`0 0 ${width} ${height}`} style={{ minWidth: Math.min(width, 640) }} className="block h-auto w-full" role="img" aria-label="Commit graph">
          {repo.order.map((id) =>
            repo.commits[id].parents.map((p) => {
              const a = pos(p);
              const b = pos(id);
              const mx = (a.x + b.x) / 2;
              return (
                <path key={`${p}-${id}`} d={`M${a.x},${a.y} C${mx},${a.y} ${mx},${b.y} ${b.x},${b.y}`} fill="none" strokeWidth={2} className={reachable.has(id) ? "stroke-line-strong" : "stroke-line"} strokeDasharray={reachable.has(id) ? undefined : "4 3"} />
              );
            }),
          )}
          {repo.order.map((id) => {
            const { x, y } = pos(id);
            const live = reachable.has(id);
            const isHead = id === hc;
            const labels = labelsAt[id] ?? [];
            return (
              <motion.g key={id} initial={reduce ? false : { opacity: 0, scale: 0.6 }} animate={{ opacity: live ? 1 : 0.35, scale: 1 }} transition={{ duration: 0.25 }} style={{ transformOrigin: `${x}px ${y}px` }}>
                <circle cx={x} cy={y} r={isHead ? 11 : 9} strokeWidth={2} className={isHead ? "fill-accent stroke-accent" : repo.commits[id].parents.length > 1 ? "fill-teal-soft stroke-teal" : "fill-surface stroke-accent"} />
                <text x={x} y={y + 24} textAnchor="middle" className="fill-muted font-mono text-[10px]">{id}</text>
                {labels.map((b, i) => {
                  const active = repo.head.kind === "branch" && repo.head.name === b;
                  return (
                    <text key={b} x={x} y={y - 15 - i * 12} textAnchor="middle" className={`font-mono text-[10px] ${active ? "fill-accent font-semibold" : "fill-teal"}`}>
                      {active ? `HEAD→${b}` : b}
                    </text>
                  );
                })}
                {repo.head.kind === "detached" && isHead && (
                  <text x={x} y={y - 15 - labels.length * 12} textAnchor="middle" className="fill-warning font-mono text-[10px] font-semibold">HEAD</text>
                )}
              </motion.g>
            );
          })}
        </svg>
      </div>

      <StepNote>{repo.note}</StepNote>
      <div className="mt-3">
        <OpLog title="Operation log" lines={repo.log.slice(-12)} />
      </div>
    </VizFrame>
  );
}
