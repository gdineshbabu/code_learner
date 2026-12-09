import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Clock, Flag, Layers, ListChecks, Mountain, TestTube2 } from "lucide-react";
import { Suspense, type ReactNode } from "react";
import { PROJECTS } from "@/content/projects";
import { getCourse } from "@/lib/content/catalog";
import { Markdown } from "@/components/content/markdown";
import { Badge, DifficultyBadge } from "@/components/common/ui";
import { CourseIconTile } from "@/components/common/course-icon";
import { ArticleSkeleton } from "@/components/common/page-skeletons";

export function generateStaticParams() {
  return PROJECTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/projects/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const p = PROJECTS.find((x) => x.slug === slug);
  return { title: p ? `${p.title} · Projects` : "Project", description: p?.summary };
}

function Block({ id, icon, title, children }: { id: string; icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 border-t border-line pt-6">
      <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold text-fg">{icon}{title}</h2>
      {children}
    </section>
  );
}

function Checklist({ items }: { items: string[] }) {
  return (
    <ul className="space-y-1.5">
      {items.map((i) => (
        <li key={i} className="flex gap-2 text-sm text-fg-2"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-teal" /><Markdown source={i} className="[&_p]:text-fg-2" /></li>
      ))}
    </ul>
  );
}

async function ProjectView({ params }: Pick<PageProps<"/projects/[slug]">, "params">) {
  const { slug } = await params;
  const p = PROJECTS.find((x) => x.slug === slug);
  if (!p) notFound();
  const courses = p.courses.map((c) => getCourse(c)).filter((c) => c !== undefined);

  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_280px]">
      <article className="min-w-0 space-y-6">
        <div>
          <nav aria-label="Breadcrumb" className="mb-3 text-xs text-muted"><Link href="/projects" className="hover:text-fg">Projects</Link> / {p.tier[0].toUpperCase() + p.tier.slice(1)}</nav>
          <h1 className="text-2xl font-semibold tracking-tight text-fg">{p.title}</h1>
          <p className="mt-2 text-muted">{p.summary}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
            <DifficultyBadge difficulty={p.difficulty} />
            <span className="inline-flex items-center gap-1"><Clock className="size-3.5" />~{p.estimatedHours} hours</span>
            {p.technologies.map((t) => <Badge key={t}>{t}</Badge>)}
          </div>
        </div>
        <Markdown source={p.description} />
        <Block id="objectives" icon={<Flag className="size-5 text-accent" />} title="Learning objectives"><Checklist items={p.objectives} /></Block>
        <Block id="features" icon={<ListChecks className="size-5 text-accent" />} title="Features to build"><Checklist items={p.features} /></Block>
        <Block id="steps" icon={<Layers className="size-5 text-accent" />} title="Step-by-step plan">
          <ol className="space-y-4">
            {p.steps.map((s, i) => (
              <li key={s.title} className="flex gap-3">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-fg">{s.title}</p>
                  <Markdown source={s.detail} className="mt-1" />
                </div>
              </li>
            ))}
          </ol>
        </Block>
        <Block id="starter" icon={<Layers className="size-5 text-accent" />} title="Starter structure"><Markdown source={p.starter} /></Block>
        <Block id="architecture" icon={<Layers className="size-5 text-accent" />} title="Architecture"><Markdown source={p.architecture} /></Block>
        <Block id="testing" icon={<TestTube2 className="size-5 text-accent" />} title="Testing guidance"><Checklist items={p.testing} /></Block>
        <Block id="acceptance" icon={<CheckCircle2 className="size-5 text-accent" />} title="Acceptance criteria"><Checklist items={p.acceptanceCriteria} /></Block>
        <Block id="challenges" icon={<Mountain className="size-5 text-accent" />} title="Extension challenges"><Checklist items={p.challenges} /></Block>
      </article>
      <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="mb-3 text-sm font-semibold text-fg">Courses this project uses</p>
          <ul className="space-y-2">
            {courses.map((c) => (
              <li key={c.slug}>
                <Link href={`/courses/${c.slug}`} className="flex items-center gap-2 text-sm text-fg-2 hover:text-accent">
                  <CourseIconTile name={c.icon} size="sm" />{c.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <nav aria-label="On this page" className="rounded-xl border border-line bg-surface p-4 text-sm">
          <p className="mb-2 font-semibold text-fg">On this page</p>
          {[["objectives", "Objectives"], ["features", "Features"], ["steps", "Steps"], ["starter", "Starter"], ["architecture", "Architecture"], ["testing", "Testing"], ["acceptance", "Acceptance criteria"], ["challenges", "Challenges"]].map(([id, label]) => (
            <a key={id} href={`#${id}`} className="block py-0.5 text-muted hover:text-fg">{label}</a>
          ))}
        </nav>
      </aside>
    </div>
  );
}

/** Reads params inside Suspense so every link to this route can share one prefetched App Shell. */
export default function ProjectPage({ params }: PageProps<"/projects/[slug]">) {
  return (
    <Suspense fallback={<ArticleSkeleton wide />}>
      <ProjectView params={params} />
    </Suspense>
  );
}
