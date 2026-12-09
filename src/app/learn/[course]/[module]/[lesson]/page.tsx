import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Clock } from "lucide-react";
import { allLessonParams, getLesson, getNeighbors } from "@/lib/content/catalog";
import { LessonLayout } from "@/components/lessons/lesson-layout";
import { LessonContent, lessonToc } from "@/components/lessons/lesson-content";
import { LessonTracker } from "@/components/lessons/lesson-tracker";
import { LessonActions } from "@/components/lessons/lesson-actions";
import { LevelBadge } from "@/components/common/ui";
import { Suspense } from "react";
import { ArticleSkeleton } from "@/components/common/page-skeletons";

export function generateStaticParams() {
  const params = allLessonParams();
  // Cache Components requires at least one param; content always has lessons.
  return params.length ? params : [{ course: "javascript", module: "introduction", lesson: "how-javascript-executes" }];
}

export async function generateMetadata({ params }: PageProps<"/learn/[course]/[module]/[lesson]">): Promise<Metadata> {
  const { course, module, lesson } = await params;
  const loc = getLesson(course, module, lesson);
  return { title: loc ? `${loc.lesson.title} · ${loc.course.shortTitle}` : "Lesson", description: loc?.lesson.summary };
}

async function LessonView({ params }: Pick<PageProps<"/learn/[course]/[module]/[lesson]">, "params">) {
  const { course, module, lesson } = await params;
  const loc = getLesson(course, module, lesson);
  if (!loc) notFound();
  const { prev, next } = getNeighbors(loc);
  const toc = lessonToc(loc.lesson);

  return (
    <LessonLayout courseSlug={loc.course.slug} lessonKey={loc.key} title={loc.lesson.title} courseTitle={loc.course.shortTitle} toc={toc} keyConcepts={loc.lesson.keyConcepts}>
      <LessonTracker lessonKey={loc.key} title={loc.lesson.title} courseTitle={loc.course.shortTitle} />
      <article id="lesson-article" className="mx-auto max-w-3xl">
        <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap items-center gap-1 text-xs text-muted">
          <Link href="/courses" className="hover:text-fg">Courses</Link>
          <span aria-hidden>/</span>
          <Link href={`/courses/${loc.course.slug}`} className="hover:text-fg">{loc.course.shortTitle}</Link>
          <span aria-hidden>/</span>
          <Link href={`/learn/${loc.course.slug}/${loc.module.slug}`} className="hover:text-fg">
            Module {loc.moduleIndex + 1}: {loc.module.title}
          </Link>
        </nav>
        <header className="mb-8">
          <h1 className="text-[1.65rem] font-semibold leading-tight tracking-tight text-fg">{loc.lesson.title}</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-muted">{loc.lesson.summary}</p>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-muted">
            <LevelBadge level={loc.lesson.level} />
            <span className="inline-flex items-center gap-1"><Clock className="size-3.5" />{loc.lesson.minutes} min</span>
            <span>Lesson {loc.lessonIndex + 1} of {loc.module.lessons.length}</span>
            <span>{loc.lesson.exercises.length} exercises · {loc.lesson.quiz.length} questions</span>
          </div>
        </header>
        <LessonContent lesson={loc.lesson} lessonKey={loc.key} lessonTitle={loc.lesson.title} />
        <LessonActions lessonKey={loc.key} prev={prev} next={next} />
      </article>
    </LessonLayout>
  );
}

/** Reads params inside Suspense so every link to this route can share one prefetched App Shell. */
export default function LessonPage({ params }: PageProps<"/learn/[course]/[module]/[lesson]">) {
  return (
    <Suspense fallback={<ArticleSkeleton />}>
      <LessonView params={params} />
    </Suspense>
  );
}
