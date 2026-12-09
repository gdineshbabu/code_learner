import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, ClipboardList, Clock, Target } from "lucide-react";
import { allModuleParams, getModule } from "@/lib/content/catalog";
import { ModuleLayout } from "@/components/lessons/lesson-layout";
import { Markdown } from "@/components/content/markdown";
import { QuizRunner } from "@/components/quizzes/quiz-runner";
import { LevelBadge } from "@/components/common/ui";
import { ModuleLessonList } from "@/components/lessons/module-lesson-list";
import { lessonKey, moduleKey } from "@/lib/content/keys";
import { Suspense } from "react";
import { ArticleSkeleton } from "@/components/common/page-skeletons";

export function generateStaticParams() {
  const params = allModuleParams();
  return params.length ? params : [{ course: "javascript", module: "introduction" }];
}

export async function generateMetadata({ params }: PageProps<"/learn/[course]/[module]">): Promise<Metadata> {
  const { course, module } = await params;
  const found = getModule(course, module);
  return { title: found ? `${found.module.title} · ${found.course.shortTitle}` : "Module" };
}

const TOC = [
  { id: "overview", title: "Overview" },
  { id: "lessons", title: "Lessons" },
  { id: "module-quiz", title: "Module quiz" },
  { id: "assignment", title: "Assignment" },
  { id: "summary", title: "Summary" },
];

async function ModuleView({ params }: Pick<PageProps<"/learn/[course]/[module]">, "params">) {
  const { course: courseSlug, module: moduleSlug } = await params;
  const found = getModule(courseSlug, moduleSlug);
  if (!found) notFound();
  const { course, module, index } = found;
  const mKey = moduleKey(course.slug, module.slug);
  const minutes = module.lessons.reduce((s, l) => s + l.minutes, 0);
  const toc = TOC.filter((t) => t.id !== "module-quiz" || module.quiz.length > 0);

  return (
    <ModuleLayout courseSlug={course.slug} moduleKey={mKey} toc={toc}>
      <article className="mx-auto max-w-3xl space-y-10">
        <div>
          <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap items-center gap-1 text-xs text-muted">
            <Link href="/courses" className="hover:text-fg">Courses</Link>
            <span aria-hidden>/</span>
            <Link href={`/courses/${course.slug}`} className="hover:text-fg">{course.shortTitle}</Link>
          </nav>
          <p className="text-xs font-semibold uppercase tracking-wide text-accent">Module {index + 1} of {course.modules.length}</p>
          <h1 className="mt-1 text-[1.65rem] font-semibold leading-tight tracking-tight text-fg">{module.title}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-muted">
            <LevelBadge level={module.level} />
            <span className="inline-flex items-center gap-1"><Clock className="size-3.5" />{minutes} min</span>
            <span>{module.lessons.length} lessons</span>
          </div>
        </div>

        <section id="overview" className="scroll-mt-24 space-y-5">
          <Markdown source={module.introduction} />
          <div className="rounded-xl border border-line bg-surface p-5">
            <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-fg"><Target className="size-4 text-accent" />Module objectives</p>
            <ul className="space-y-1.5 text-sm text-fg-2">
              {module.objectives.map((o) => (
                <li key={o} className="flex gap-2"><CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-teal" />{o}</li>
              ))}
            </ul>
          </div>
        </section>

        <section id="lessons" className="scroll-mt-24">
          <h2 className="mb-3 text-lg font-semibold text-fg">Lessons</h2>
          <ModuleLessonList
            lessons={module.lessons.map((l) => ({ key: lessonKey(course.slug, module.slug, l.slug), title: l.title, summary: l.summary, minutes: l.minutes, level: l.level }))}
          />
        </section>

        {module.quiz.length > 0 && (
          <section id="module-quiz" className="scroll-mt-24">
            <h2 className="mb-1 text-lg font-semibold text-fg">Module quiz</h2>
            <p className="mb-4 text-sm text-muted">Questions span every lesson in this module. Your score is saved when you finish.</p>
            <QuizRunner questions={module.quiz.map((q) => ({ ...q, gid: `${mKey}#${q.id}` }))} scope={mKey} title={`${module.title} module quiz`} />
          </section>
        )}

        <section id="assignment" className="scroll-mt-24">
          <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold text-fg"><ClipboardList className="size-5 text-accent" />Assignment: {module.assignment.title}</h2>
          <div className="space-y-4 rounded-xl border border-line bg-surface p-5">
            <Markdown source={module.assignment.brief} />
            <List title="Requirements" items={module.assignment.requirements} />
            <List title="Acceptance criteria" items={module.assignment.acceptanceCriteria} />
            {module.assignment.stretchGoals?.length ? <List title="Stretch goals" items={module.assignment.stretchGoals} /> : null}
          </div>
        </section>

        <section id="summary" className="scroll-mt-24">
          <h2 className="mb-3 text-lg font-semibold text-fg">Summary</h2>
          <ul className="space-y-2 rounded-xl border border-teal/25 bg-teal-soft/50 p-5">
            {module.summary.map((s, i) => (
              <li key={i} className="flex gap-2.5"><CheckCircle2 className="mt-1 size-4 shrink-0 text-teal" /><Markdown source={s} /></li>
            ))}
          </ul>
        </section>
      </article>
    </ModuleLayout>
  );
}

function List({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">{title}</p>
      <ul className="list-disc space-y-1 pl-5 text-sm text-fg-2">
        {items.map((i) => (
          <li key={i}><Markdown source={i} className="[&_p]:text-fg-2" /></li>
        ))}
      </ul>
    </div>
  );
}

/** Reads params inside Suspense so every link to this route can share one prefetched App Shell. */
export default function ModulePage({ params }: PageProps<"/learn/[course]/[module]">) {
  return (
    <Suspense fallback={<ArticleSkeleton />}>
      <ModuleView params={params} />
    </Suspense>
  );
}
