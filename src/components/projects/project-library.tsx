"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Clock, Search } from "lucide-react";
import type { Difficulty, Project } from "@/types/content";
import { Badge, DifficultyBadge, EmptyState } from "@/components/common/ui";
import { cn } from "@/lib/utils";

export type ProjectSummary = Pick<Project, "slug" | "title" | "summary" | "tier" | "difficulty" | "technologies" | "courses" | "estimatedHours">;

const TIERS: { id: Project["tier"]; label: string }[] = [
  { id: "beginner", label: "Beginner" },
  { id: "intermediate", label: "Intermediate" },
  { id: "advanced", label: "Advanced" },
  { id: "expert", label: "Expert" },
];

export function ProjectLibrary({ projects, courseTitles }: { projects: ProjectSummary[]; courseTitles: Record<string, string> }) {
  const [tier, setTier] = useState<Project["tier"] | "all">("all");
  const [course, setCourse] = useState("all");
  const [q, setQ] = useState("");

  const usedCourses = useMemo(() => [...new Set(projects.flatMap((p) => p.courses))].sort((a, b) => (courseTitles[a] ?? a).localeCompare(courseTitles[b] ?? b)), [projects, courseTitles]);
  const filtered = projects.filter((p) => {
    const text = `${p.title} ${p.summary} ${p.technologies.join(" ")}`.toLowerCase();
    return (tier === "all" || p.tier === tier) && (course === "all" || p.courses.includes(course)) && (!q.trim() || text.includes(q.trim().toLowerCase()));
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1 rounded-lg border border-line bg-surface p-1" role="group" aria-label="Filter by tier">
          {[{ id: "all" as const, label: "All" }, ...TIERS].map((t) => (
            <button key={t.id} type="button" onClick={() => setTier(t.id)} aria-pressed={tier === t.id} className={cn("h-7 rounded-md px-3 text-[13px] font-medium", tier === t.id ? "bg-accent-soft text-accent" : "text-muted hover:text-fg")}>
              {t.label}
            </button>
          ))}
        </div>
        <select value={course} onChange={(e) => setCourse(e.target.value)} aria-label="Filter by course" className="h-9 rounded-lg border border-line bg-surface px-2 text-sm text-fg">
          <option value="all">All technologies</option>
          {usedCourses.map((c) => <option key={c} value={c}>{courseTitles[c] ?? c}</option>)}
        </select>
        <label className="relative ml-auto">
          <span className="sr-only">Search projects</span>
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search projects" className="h-9 w-56 rounded-lg border border-line bg-surface pl-8 pr-3 text-sm text-fg outline-none focus:border-accent" />
        </label>
      </div>
      <p className="text-sm text-muted" aria-live="polite">{filtered.length} of {projects.length} projects</p>
      {filtered.length === 0 ? (
        <EmptyState title="No projects match these filters" />
      ) : (
        TIERS.filter((t) => filtered.some((p) => p.tier === t.id)).map((t) => (
          <section key={t.id}>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">{t.label}</h2>
            <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {filtered.filter((p) => p.tier === t.id).map((p) => (
                <li key={p.slug}>
                  <Link href={`/projects/${p.slug}`} className="group flex h-full flex-col rounded-xl border border-line bg-surface p-4 transition-colors hover:border-accent/40">
                    <div className="mb-2 flex items-center gap-2">
                      <DifficultyBadge difficulty={p.difficulty as Difficulty} />
                      <span className="ml-auto inline-flex items-center gap-1 text-xs text-muted"><Clock className="size-3" />~{p.estimatedHours}h</span>
                    </div>
                    <h3 className="font-semibold text-fg group-hover:text-accent">{p.title}</h3>
                    <p className="mt-1 flex-1 text-sm text-muted">{p.summary}</p>
                    <div className="mt-3 flex flex-wrap gap-1">
                      {p.technologies.slice(0, 5).map((tech) => <Badge key={tech}>{tech}</Badge>)}
                      {p.technologies.length > 5 && <Badge>+{p.technologies.length - 5}</Badge>}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
