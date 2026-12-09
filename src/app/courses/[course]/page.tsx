import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BookOpenCheck, Briefcase, CheckCircle2, ExternalLink, Target } from "lucide-react";
import { getCourse, getCourses } from "@/lib/content/catalog";
import { PROJECTS } from "@/content/projects";
import { Markdown } from "@/components/content/markdown";
import { CourseIconTile } from "@/components/common/course-icon";
import { Badge, Card, DifficultyBadge, LevelBadge, SectionTitle } from "@/components/common/ui";
import { CourseProgressSummary, ModuleOutline } from "@/components/courses/course-outline";
import { InterviewPrep } from "@/components/courses/interview-prep";
import { lessonKey, moduleKey } from "@/lib/content/keys";
import type { Level } from "@/types/content";
import { Suspense } from "react";
import { CourseSkeleton } from "@/components/common/page-skeletons";

export function generateStaticParams() {
  return getCourses().map((c) => ({ course: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/courses/[course]">): Promise<Metadata> {
  const { course } = await params;
  const c = getCourse(course);
  return { title: c?.title ?? "Course", description: c?.tagline };
}

const LEVELS: Level[] = ["beginner", "intermediate", "advanced", "expert"];
const LEVEL_TITLE: Record<Level, string> = { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced", expert: "Expert" };

async function CourseView({ params }: Pick<PageProps<"/courses/[course]">, "params">) {
  const { course: slug } = await params;
  const course = getCourse(slug);
  if (!course) notFound();

  const allCourses = getCourses();
  const lessons = course.modules.flatMap((m) => m.lessons.map((l) => ({ m, l })));
  const firstLesson = lessons[0];
  const projects = course.projects.map((p) => PROJECTS.find((x) => x.slug === p)).filter((p): p is NonNullable<typeof p> => Boolean(p));
  const interview = course.modules.map((m) => ({
    module: m.title,
    items: m.lessons.flatMap((l) => l.interview.map((q) => ({ ...q, lesson: l.title, href: `/learn/${course.slug}/${m.slug}/${l.slug}` }))),
  }));
  const totalMinutes = lessons.reduce((n, x) => n + x.l.minutes, 0);
  const exerciseCount = lessons.reduce((n, x) => n + x.l.exercises.length, 0);
  const quizCount = lessons.reduce((n, x) => n + x.l.quiz.length, 0) + course.modules.reduce((n, m) => n + m.quiz.length, 0);

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6 lg:py-8">
      <nav aria-label="Breadcrumb" className="mb-4 text-xs text-muted">
        <Link href="/courses" className="hover:text-fg">Courses</Link> <span aria-hidden>/</span> <span className="text-fg-2">{course.shortTitle}</span>
      </nav>

      <header className="mb-8 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div>
          <div className="flex items-center gap-3">
            <CourseIconTile name={course.icon} size="lg" />
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-fg">{course.title}</h1>
              <p className="text-sm text-muted">{course.tagline}</p>
            </div>
          </div>
          <Markdown source={course.description} className="mt-5" />
          <div className="mt-4 flex flex-wrap gap-2 text-xs text-muted">
            <Badge>{course.modules.length} modules</Badge>
            <Badge>{lessons.length} lessons</Badge>
            <Badge>{exerciseCount} exercises</Badge>
            <Badge>{quizCount} quiz questions</Badge>
            <Badge>~{Math.max(1, Math.round(totalMinutes / 60))} hours</Badge>
          </div>
        </div>
        <CourseProgressSummary
          courseSlug={course.slug}
          lessonKeys={lessons.map((x) => lessonKey(course.slug, x.m.slug, x.l.slug))}
          startHref={firstLesson ? `/learn/${course.slug}/${firstLesson.m.slug}/${firstLesson.l.slug}` : undefined}
        />
      </header>

      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-8">
          <section aria-labelledby="intro">
            <SectionTitle id="intro">Introduction</SectionTitle>
            <Markdown source={course.introduction} />
          </section>

          <section aria-labelledby="curriculum">
            <SectionTitle id="curriculum">Curriculum</SectionTitle>
            {course.modules.length === 0 ? (
              <p className="text-sm text-muted">This course has no modules yet.</p>
            ) : (
              <div className="space-y-6">
                {LEVELS.map((level) => {
                  const mods = course.modules.map((m, i) => ({ m, i })).filter(({ m }) => m.level === level);
                  if (!mods.length) return null;
                  return (
                    <div key={level}>
                      <h3 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted">
                        {LEVEL_TITLE[level]} <span className="h-px flex-1 bg-line" />
                      </h3>
                      <div className="space-y-2">
                        {mods.map(({ m, i }) => (
                          <ModuleOutline
                            key={m.slug}
                            index={i + 1}
                            href={`/learn/${course.slug}/${m.slug}`}
                            moduleKey={moduleKey(course.slug, m.slug)}
                            title={m.title}
                            level={m.level}
                            lessons={m.lessons.map((l) => ({ key: lessonKey(course.slug, m.slug, l.slug), title: l.title, minutes: l.minutes, href: `/learn/${course.slug}/${m.slug}/${l.slug}`, level: l.level }))}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {interview.some((g) => g.items.length) && (
            <section aria-labelledby="interview">
              <SectionTitle id="interview">Interview preparation</SectionTitle>
              <InterviewPrep groups={interview.filter((g) => g.items.length)} />
            </section>
          )}

          {projects.length > 0 && (
            <section aria-labelledby="projects">
              <SectionTitle id="projects">Final projects</SectionTitle>
              <ul className="grid gap-3 sm:grid-cols-2">
                {projects.map((p) => (
                  <li key={p.slug}>
                    <Link href={`/projects/${p.slug}`} className="flex h-full flex-col rounded-xl border border-line bg-surface p-4 hover:border-accent/40">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2 text-sm font-medium text-fg"><Briefcase className="size-4 text-muted" />{p.title}</span>
                        <DifficultyBadge difficulty={p.difficulty} />
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-muted">{p.summary}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="space-y-4">
          <Card className="p-4">
            <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-fg"><Target className="size-4 text-accent" />Learning objectives</h2>
            <ul className="space-y-1.5 text-sm text-fg-2">
              {course.objectives.map((o) => (
                <li key={o} className="flex gap-2"><CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-success" />{o}</li>
              ))}
            </ul>
          </Card>
          <Card className="p-4">
            <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-fg"><BookOpenCheck className="size-4 text-accent" />Prerequisites</h2>
            {course.prerequisites.length === 0 ? (
              <p className="text-sm text-muted">None: start here.</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {course.prerequisites.map((p) => {
                  const c = allCourses.find((x) => x.slug === p);
                  return (
                    <li key={p}>
                      {c ? <Link href={`/courses/${c.slug}`} className="inline-flex items-center gap-1 text-accent hover:underline">{c.title}<ArrowRight className="size-3" /></Link> : <span className="text-fg-2">{p}</span>}
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="mt-2 text-xs text-muted">Recommended, not required: every lesson is open.</p>
          </Card>
          <Card className="p-4">
            <h2 className="mb-2 text-sm font-semibold text-fg">Practical applications</h2>
            <ul className="list-disc space-y-1 pl-4 text-sm text-fg-2 marker:text-muted">
              {course.applications.map((a) => <li key={a}>{a}</li>)}
            </ul>
          </Card>
          <Card className="p-4">
            <h2 className="mb-2 text-sm font-semibold text-fg">Levels covered</h2>
            <div className="flex flex-wrap gap-1.5">
              {LEVELS.filter((l) => course.modules.some((m) => m.level === l)).map((l) => <LevelBadge key={l} level={l} />)}
            </div>
          </Card>
          {course.references.length > 0 && (
            <Card className="p-4">
              <h2 className="mb-2 text-sm font-semibold text-fg">Official references</h2>
              <ul className="space-y-1 text-sm">
                {course.references.map((r) => (
                  <li key={r.url}><a href={r.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-accent hover:underline">{r.label}<ExternalLink className="size-3" /></a></li>
                ))}
              </ul>
            </Card>
          )}
        </aside>
      </div>
    </div>
  );
}

/** Reads params inside Suspense so every link to this route can share one prefetched App Shell. */
export default function CoursePage({ params }: PageProps<"/courses/[course]">) {
  return (
    <Suspense fallback={<CourseSkeleton />}>
      <CourseView params={params} />
    </Suspense>
  );
}
