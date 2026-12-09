"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Brain, Dumbbell, Layers, ListChecks, Repeat, Shuffle } from "lucide-react";
import type { Difficulty, QuestionCategory } from "@/types/content";
import { useCatalog } from "@/components/layout/catalog-provider";
import { useLearning, useLearningHydrated } from "@/store/learning";
import { usePracticeData } from "@/features/practice/use-practice-data";
import type { PracticeData } from "@/features/practice/types";
import { FlashcardDeck } from "@/components/flashcards/flashcard-deck";
import { QuizRunner } from "@/components/quizzes/quiz-runner";
import { ExerciseCard } from "@/components/exercises/exercise-card";
import { Button, EmptyState, Skeleton } from "@/components/common/ui";
import { cn, shuffle } from "@/lib/utils";

type Mode = "flashcards" | "quiz" | "exercises" | "revision";

const MODES: { id: Mode; label: string; icon: React.ReactNode; blurb: string }[] = [
  { id: "flashcards", label: "Flashcards", icon: <Layers className="size-4" />, blurb: "Flip cards, mark what you know, revisit the rest." },
  { id: "quiz", label: "Mixed quiz", icon: <Brain className="size-4" />, blurb: "A random set of questions drawn from a whole course." },
  { id: "exercises", label: "Coding exercises", icon: <Dumbbell className="size-4" />, blurb: "Every exercise in a course, with tests and hints." },
  { id: "revision", label: "Revision mode", icon: <Repeat className="size-4" />, blurb: "Everything you marked for revision or got wrong." },
];

const ownerCourse = (gid: string) => gid.split("/")[0];

export function PracticeHub() {
  const { courses } = useCatalog();
  const available = courses.filter((c) => c.lessonCount > 0);
  const [mode, setMode] = useState<Mode>("flashcards");
  const [course, setCourse] = useState(available[0]?.slug ?? "");

  return (
    <div className="space-y-6">
      <div role="tablist" aria-label="Practice mode" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {MODES.map((m) => (
          <button key={m.id} role="tab" aria-selected={mode === m.id} type="button" onClick={() => setMode(m.id)} className={cn("rounded-xl border p-4 text-left transition-colors", mode === m.id ? "border-accent bg-accent-soft" : "border-line bg-surface hover:border-line-strong")}>
            <span className={cn("flex items-center gap-2 text-sm font-semibold", mode === m.id ? "text-accent" : "text-fg")}>{m.icon}{m.label}</span>
            <span className="mt-1 block text-xs text-muted">{m.blurb}</span>
          </button>
        ))}
      </div>

      {mode !== "revision" && (
        <label className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-fg-2">Course</span>
          <select value={course} onChange={(e) => setCourse(e.target.value)} className="h-9 rounded-lg border border-line bg-surface px-2 text-fg">
            {available.map((c) => <option key={c.slug} value={c.slug}>{c.title}</option>)}
          </select>
        </label>
      )}

      {mode === "revision" ? <RevisionMode /> : <CourseMode key={`${mode}:${course}`} mode={mode} course={course} />}
    </div>
  );
}

function Loading({ error }: { error?: string }) {
  if (error) return <EmptyState title="Practice data could not be loaded">{error}. Check that the app is running, then reload.</EmptyState>;
  return <div className="space-y-3"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-56 w-full" /></div>;
}

function CourseMode({ mode, course }: { mode: Exclude<Mode, "revision">; course: string }) {
  const { loading, data, error } = usePracticeData(course ? [course] : []);
  if (loading || error || !data[0]) return <Loading error={error} />;
  const bank = data[0];
  if (mode === "flashcards") return bank.cards.length ? <FlashcardDeck cards={bank.cards} /> : <EmptyState title="No flashcards in this course yet" />;
  if (mode === "quiz") return <MixedQuiz bank={bank} />;
  return <ExerciseList bank={bank} />;
}

function MixedQuiz({ bank }: { bank: PracticeData }) {
  const [size, setSize] = useState(10);
  const [difficulty, setDifficulty] = useState<Difficulty | "all">("all");
  const [category, setCategory] = useState<QuestionCategory | "all">("all");
  const [round, setRound] = useState(0);
  const pool = bank.questions.filter((q) => (difficulty === "all" || q.difficulty === difficulty) && (category === "all" || q.category === category));
  // Draw a fresh random set whenever the filters change or a new round starts.
  const questions = useMemo(() => shuffle(pool).slice(0, size), [pool.length, size, difficulty, category, round]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <select value={size} onChange={(e) => setSize(Number(e.target.value))} aria-label="Number of questions" className="h-9 rounded-lg border border-line bg-surface px-2 text-fg">
          {[5, 10, 20, 30].map((n) => <option key={n} value={n}>{n} questions</option>)}
        </select>
        <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty | "all")} aria-label="Difficulty" className="h-9 rounded-lg border border-line bg-surface px-2 text-fg">
          <option value="all">Any difficulty</option><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option><option value="expert">Expert</option>
        </select>
        <select value={category} onChange={(e) => setCategory(e.target.value as QuestionCategory | "all")} aria-label="Question type" className="h-9 rounded-lg border border-line bg-surface px-2 text-fg">
          <option value="all">All question types</option><option value="concept">Concept</option><option value="output">Predict the output</option><option value="bug">Find the bug</option><option value="completion">Complete the code</option><option value="scenario">Scenario</option>
        </select>
        <Button size="sm" onClick={() => setRound((r) => r + 1)}><Shuffle className="size-3.5" />New set</Button>
        <span className="text-muted">{pool.length} questions available</span>
      </div>
      {questions.length === 0 ? <EmptyState title="No questions match these filters" /> : <QuizRunner key={round + questions.map((q) => q.gid).join()} questions={questions} scope={`practice:${bank.course}`} title={`${bank.title} mixed quiz`} />}
    </div>
  );
}

function ExerciseList({ bank }: { bank: PracticeData }) {
  const solved = useLearning((s) => s.exercises);
  const [filter, setFilter] = useState<"all" | "unsolved" | "solved">("unsolved");
  const [difficulty, setDifficulty] = useState<Difficulty | "all">("all");
  const [open, setOpen] = useState<string | null>(null);
  const list = bank.exercises.filter((e) => (difficulty === "all" || e.exercise.difficulty === difficulty) && (filter === "all" || (filter === "solved") === Boolean(solved[e.gid]?.solvedAt)));
  const solvedCount = bank.exercises.filter((e) => solved[e.gid]?.solvedAt).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <select value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} aria-label="Status" className="h-9 rounded-lg border border-line bg-surface px-2 text-fg">
          <option value="unsolved">Unsolved</option><option value="solved">Solved</option><option value="all">All</option>
        </select>
        <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty | "all")} aria-label="Difficulty" className="h-9 rounded-lg border border-line bg-surface px-2 text-fg">
          <option value="all">Any difficulty</option><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option><option value="expert">Expert</option>
        </select>
        <span className="text-muted">{solvedCount}/{bank.exercises.length} solved</span>
      </div>
      {list.length === 0 ? (
        <EmptyState title={filter === "unsolved" ? "Every exercise here is solved" : "No exercises match"} />
      ) : (
        <ul className="space-y-2">
          {list.map((e) => (
            <li key={e.gid}>
              {open === e.gid ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-muted">
                    <Link href={`/learn/${e.lessonKey}#practice`} className="hover:text-accent">{e.source}</Link>
                    <button type="button" onClick={() => setOpen(null)} className="ml-auto hover:text-fg">Close</button>
                  </div>
                  <ExerciseCard exercise={e.exercise} globalId={e.gid} />
                </div>
              ) : (
                <button type="button" onClick={() => setOpen(e.gid)} className="flex w-full items-center gap-3 rounded-xl border border-line bg-surface p-3 text-left hover:border-accent/40">
                  <ListChecks className={cn("size-4 shrink-0", solved[e.gid]?.solvedAt ? "text-success" : "text-muted")} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-fg">{e.exercise.title}</span>
                    <span className="block truncate text-xs text-muted">{e.source}</span>
                  </span>
                  <span className="text-xs capitalize text-muted">{e.exercise.difficulty}</span>
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function RevisionMode() {
  const hydrated = useLearningHydrated();
  const revision = useLearning((s) => s.revision);
  const flashcards = useLearning((s) => s.flashcards);
  const attempts = useLearning((s) => s.quizAttempts);
  const { lessonByKey } = useCatalog();

  const reviewCards = Object.entries(flashcards).filter(([, r]) => r.status === "review").map(([id]) => id);
  // Questions answered wrong in the most recent attempt of each quiz.
  const wrongIds = useMemo(() => {
    const latestByScope = new Map<string, string[]>();
    for (const a of [...attempts].sort((x, y) => x.at.localeCompare(y.at))) latestByScope.set(a.scope, a.wrong ?? []);
    return [...new Set([...latestByScope.values()].flat())];
  }, [attempts]);
  const courses = [...new Set([...Object.keys(revision), ...reviewCards, ...wrongIds].map(ownerCourse).filter((c) => c && !c.startsWith("practice:")))];
  const { loading, data, error } = usePracticeData(hydrated ? courses : []);

  if (!hydrated || (courses.length && (loading || error))) return <Loading error={error} />;

  const cardSet = new Set(reviewCards);
  const wrongSet = new Set(wrongIds);
  const cards = data.flatMap((d) => d.cards.filter((c) => cardSet.has(c.gid)));
  const questions = data.flatMap((d) => d.questions.filter((q) => wrongSet.has(q.gid)));
  const lessons = Object.keys(revision).filter((k) => lessonByKey.has(k));

  if (!lessons.length && !cards.length && !questions.length)
    return (
      <EmptyState icon={<Repeat className="size-6" />} title="Nothing to revise yet">
        Mark lessons with “Revise later”, mark flashcards “Need revision”, or answer quiz questions. Anything you get wrong shows up here.
      </EmptyState>
    );

  return (
    <div className="space-y-8">
      {lessons.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold text-fg">Lessons to revisit ({lessons.length})</h2>
          <ul className="grid gap-2 md:grid-cols-2">
            {lessons.map((k) => {
              const l = lessonByKey.get(k)!;
              return (
                <li key={k}><Link href={`/learn/${k}`} className="block rounded-xl border border-line bg-surface p-3 hover:border-accent/40"><span className="block text-sm font-medium text-fg">{l.lesson.title}</span><span className="text-xs text-muted">{l.course.shortTitle} · {l.module.title}</span></Link></li>
              );
            })}
          </ul>
        </section>
      )}
      {cards.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold text-fg">Flashcards marked for revision ({cards.length})</h2>
          <FlashcardDeck cards={cards} />
        </section>
      )}
      {questions.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold text-fg">Questions you got wrong ({questions.length})</h2>
          <QuizRunner questions={questions.slice(0, 30)} scope="practice:revision" title="Revision quiz" />
        </section>
      )}
    </div>
  );
}
