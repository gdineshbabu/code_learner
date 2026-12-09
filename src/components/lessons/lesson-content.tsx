import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, ExternalLink, Sparkles, Target, XCircle } from "lucide-react";
import type { Lesson } from "@/types/content";
import { Markdown } from "@/components/content/markdown";
import { CodeBlock } from "@/components/code/code-block";
import { Playground } from "@/components/code-editor/playground";
import { VisualizationHost } from "@/components/visualizations/visualization-host";
import { ExerciseCard } from "@/components/exercises/exercise-card";
import { QuizRunner } from "@/components/quizzes/quiz-runner";
import { FlashcardDeck } from "@/components/flashcards/flashcard-deck";
import { Badge } from "@/components/common/ui";
import { SaveSnippetButton } from "./save-snippet-button";
import { InterviewList } from "./interview-list";
import { itemKey } from "@/lib/content/keys";
import { slugify } from "@/lib/utils";

export interface TocItem {
  id: string;
  title: string;
  depth?: 1 | 2;
}

const EXAMPLE_LEVEL_LABEL = { basic: "Basic", intermediate: "Intermediate", advanced: "Advanced", "real-world": "Real-world" } as const;

/** Table of contents for a lesson (same ids as rendered sections). */
export function lessonToc(lesson: Lesson): TocItem[] {
  const toc: TocItem[] = [
    { id: "what", title: "What is it?" },
    { id: "why", title: "Why do we need it?" },
    { id: "how", title: "How does it work?" },
  ];
  for (const s of lesson.subtopics) toc.push({ id: `topic-${slugify(s.title)}`, title: s.title, depth: 2 });
  if (lesson.syntax) toc.push({ id: "syntax", title: "Syntax and structure" });
  if (lesson.examples.length) toc.push({ id: "examples", title: "Code examples" });
  if (lesson.visualization) toc.push({ id: "visual", title: "Visual explanation" });
  toc.push({ id: "internals", title: "Internal working" });
  if (lesson.mistakes.length) toc.push({ id: "mistakes", title: "Common mistakes" });
  if (lesson.bestPractices.length) toc.push({ id: "best-practices", title: "Best practices" });
  if (lesson.interview.length) toc.push({ id: "interview", title: "Interview questions" });
  if (lesson.exercises.length) toc.push({ id: "practice", title: "Practice tasks" });
  if (lesson.quiz.length) toc.push({ id: "quiz", title: "Knowledge check" });
  if (lesson.flashcards.length) toc.push({ id: "flashcards", title: "Flashcards" });
  toc.push({ id: "summary", title: "Summary" });
  return toc;
}

function Section({ id, n, title, children, lead }: { id: string; n?: number; title: string; children: ReactNode; lead?: string }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-24 border-t border-line pt-8" data-lesson-section>
      <h2 id={`${id}-h`} className="mb-1 flex items-baseline gap-2.5 text-lg font-semibold tracking-tight text-fg">
        {n !== undefined && <span className="font-mono text-xs font-medium text-muted">{String(n).padStart(2, "0")}</span>}
        {title}
      </h2>
      {lead && <p className="mb-4 text-sm text-muted">{lead}</p>}
      <div className={lead ? "" : "mt-3"}>{children}</div>
    </section>
  );
}

export function LessonContent({ lesson, lessonKey, lessonTitle }: { lesson: Lesson; lessonKey: string; lessonTitle: string }) {
  return (
    <div className="space-y-8">
      {/* Objectives */}
      <div className="rounded-xl border border-line bg-surface p-5">
        <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-fg">
          <Target className="size-4 text-accent" />
          In this lesson you will
        </p>
        <ul className="grid gap-1.5 text-sm text-fg-2 sm:grid-cols-2">
          {lesson.objectives.map((o) => (
            <li key={o} className="flex gap-2">
              <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-teal" />
              {o}
            </li>
          ))}
        </ul>
      </div>

      <Section id="what" n={1} title="What is it?">
        <Markdown source={lesson.what} />
      </Section>
      <Section id="why" n={2} title="Why do we need it?">
        <Markdown source={lesson.why} />
      </Section>
      <Section id="how" n={3} title="How does it work?">
        <Markdown source={lesson.how} />
        <div className="mt-8 space-y-8">
          {lesson.subtopics.map((s) => (
            <div key={s.title} id={`topic-${slugify(s.title)}`} className="scroll-mt-24" data-lesson-section>
              <h3 className="mb-2 text-[15px] font-semibold text-fg">{s.title}</h3>
              <Markdown source={s.body} />
              {s.code && <ExampleCode code={s.code.code} language={s.code.language} filename={s.code.filename} runnable={s.code.runnable} lessonKey={lessonKey} lessonTitle={lessonTitle} snippetId={`sub-${slugify(s.title)}`} title={s.title} />}
            </div>
          ))}
        </div>
      </Section>

      {lesson.syntax && (
        <Section id="syntax" n={4} title="Syntax and structure">
          {lesson.syntax.body && <Markdown source={lesson.syntax.body} className="mb-4" />}
          <ExampleCode code={lesson.syntax.code.code} language={lesson.syntax.code.language} filename={lesson.syntax.code.filename} runnable={lesson.syntax.code.runnable} lessonKey={lessonKey} lessonTitle={lessonTitle} snippetId="syntax" title="Syntax" />
        </Section>
      )}

      {lesson.examples.length > 0 && (
        <Section id="examples" n={5} title="Code examples" lead="Runnable examples execute in an isolated sandbox. Edit them freely; Reset restores the original.">
          <div className="space-y-8">
            {lesson.examples.map((ex) => (
              <div key={ex.id} id={`example-${ex.id}`} className="scroll-mt-24">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <h3 className="text-[15px] font-semibold text-fg">{ex.title}</h3>
                  <Badge tone={ex.level === "real-world" ? "teal" : ex.level === "advanced" ? "warning" : ex.level === "intermediate" ? "accent" : "neutral"}>{EXAMPLE_LEVEL_LABEL[ex.level]}</Badge>
                </div>
                <ExampleCode code={ex.code} language={ex.language} filename={ex.filename} runnable={ex.runnable} expectedOutput={ex.expectedOutput} lessonKey={lessonKey} lessonTitle={lessonTitle} snippetId={ex.id} title={ex.title} />
                {!ex.runnable && ex.expectedOutput && (
                  <div className="mt-2 rounded-lg border border-line bg-surface-2/60 px-3 py-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Output</p>
                    <pre className="mt-1 whitespace-pre-wrap font-mono text-[12.5px] text-fg-2">{ex.expectedOutput}</pre>
                  </div>
                )}
                <Markdown source={ex.explanation} className="mt-3" />
              </div>
            ))}
          </div>
        </Section>
      )}

      {lesson.visualization && (
        <Section id="visual" n={6} title="Visual explanation">
          <Markdown source={lesson.visualization.caption} className="mb-4" />
          <VisualizationHost id={lesson.visualization.id} />
        </Section>
      )}

      <Section id="internals" n={7} title="Internal working">
        <Markdown source={lesson.internals} />
      </Section>

      {lesson.mistakes.length > 0 && (
        <Section id="mistakes" n={8} title="Common mistakes">
          <div className="space-y-5">
            {lesson.mistakes.map((m) => (
              <div key={m.title} className="rounded-xl border border-line bg-surface p-4">
                <h3 className="mb-1.5 flex items-center gap-2 text-sm font-semibold text-fg">
                  <AlertTriangle className="size-4 text-warning" />
                  {m.title}
                </h3>
                <Markdown source={m.explanation} />
                {(m.wrong || m.right) && (
                  <div className="mt-3 grid gap-3 lg:grid-cols-2">
                    {m.wrong && (
                      <div>
                        <p className="mb-1 flex items-center gap-1 text-xs font-semibold text-danger"><XCircle className="size-3.5" />Avoid</p>
                        <CodeBlock code={m.wrong.code} language={m.wrong.language} />
                      </div>
                    )}
                    {m.right && (
                      <div>
                        <p className="mb-1 flex items-center gap-1 text-xs font-semibold text-success"><CheckCircle2 className="size-3.5" />Prefer</p>
                        <CodeBlock code={m.right.code} language={m.right.language} />
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </Section>
      )}

      {lesson.bestPractices.length > 0 && (
        <Section id="best-practices" n={9} title="Best practices">
          <ul className="space-y-2">
            {lesson.bestPractices.map((b, i) => (
              <li key={i} className="flex gap-3 rounded-lg border border-line bg-surface px-4 py-3">
                <Sparkles className="mt-1 size-4 shrink-0 text-teal" />
                <Markdown source={b} />
              </li>
            ))}
          </ul>
        </Section>
      )}

      {lesson.interview.length > 0 && (
        <Section id="interview" n={10} title="Interview questions" lead="Try answering out loud before revealing each answer.">
          <InterviewList items={lesson.interview} />
        </Section>
      )}

      {lesson.exercises.length > 0 && (
        <Section id="practice" n={11} title="Practice tasks" lead="Solve these in order. Hints unlock one at a time; the solution unlocks after you try.">
          <div className="space-y-6">
            {lesson.exercises.map((ex) => (
              <ExerciseCard key={ex.id} exercise={ex} globalId={itemKey(lessonKey, ex.id)} />
            ))}
          </div>
        </Section>
      )}

      {lesson.quiz.length > 0 && (
        <Section id="quiz" n={12} title="Knowledge check" lead="Instant feedback with explanations. Your score is saved when you finish.">
          <QuizRunner questions={lesson.quiz.map((q) => ({ ...q, gid: itemKey(lessonKey, q.id) }))} scope={lessonKey} title={lessonTitle} />
        </Section>
      )}

      {lesson.flashcards.length > 0 && (
        <Section id="flashcards" title="Flashcards" lead="Mark cards you need to revise; they appear in Practice → Flashcards.">
          <FlashcardDeck cards={lesson.flashcards.map((c) => ({ ...c, gid: itemKey(lessonKey, c.id) }))} compact />
        </Section>
      )}

      <Section id="summary" n={13} title="Summary">
        <ul className="space-y-2 rounded-xl border border-teal/25 bg-teal-soft/50 p-5">
          {lesson.recap.map((r, i) => (
            <li key={i} className="flex gap-2.5">
              <CheckCircle2 className="mt-1 size-4 shrink-0 text-teal" />
              <Markdown source={r} />
            </li>
          ))}
        </ul>
        {lesson.references && lesson.references.length > 0 && (
          <div className="mt-6">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">References</p>
            <ul className="space-y-1 text-sm">
              {lesson.references.map((r) => (
                <li key={r.url}>
                  <a href={r.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-accent hover:underline">
                    {r.label}
                    <ExternalLink className="size-3" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Section>
    </div>
  );
}

function ExampleCode(props: { code: string; language: Lesson["examples"][number]["language"]; filename?: string; runnable?: boolean; expectedOutput?: string; lessonKey: string; lessonTitle: string; snippetId: string; title: string }) {
  const save = <SaveSnippetButton id={`${props.lessonKey}#${props.snippetId}`} lessonKey={props.lessonKey} lessonTitle={props.lessonTitle} title={props.title} code={props.code} language={props.language} />;
  if (props.runnable && (props.language === "javascript" || props.language === "typescript" || props.language === "sql")) {
    return <Playground initialCode={props.code} language={props.language} title={props.filename ?? props.title} expectedOutput={props.expectedOutput} actions={save} />;
  }
  return <CodeBlock code={props.code} language={props.language} filename={props.filename} className="mt-3" actions={save} />;
}

