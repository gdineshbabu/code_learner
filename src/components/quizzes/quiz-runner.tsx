"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, ListRestart, RotateCcw, XCircle, Trophy, Filter } from "lucide-react";
import type { QuizQuestion } from "@/types/content";
import { grade, isAnswered, correctAnswerText, type Answer } from "@/features/quizzes/grade";
import { Markdown } from "@/components/content/markdown";
import { CodeBlock } from "@/components/code/code-block";
import { Badge, Button, DifficultyBadge } from "@/components/common/ui";
import { useLearning } from "@/store/learning";
import { cn } from "@/lib/utils";

export type ScopedQuestion = QuizQuestion & { gid: string; source?: string };

const CATEGORY_LABEL = { concept: "Concept", output: "Predict the output", bug: "Find the bug", completion: "Complete the code", scenario: "Scenario" } as const;

interface QuizRunnerProps {
  questions: ScopedQuestion[];
  scope: string;
  title: string;
  /** Called after the final question is checked. */
  onFinished?: (score: number, total: number) => void;
}

/**
 * Knowledge-check engine: instant feedback per question with explanations,
 * final score (persisted as a real attempt), retry and review-incorrect.
 */
export function QuizRunner({ questions, scope, title, onFinished }: QuizRunnerProps) {
  const recordQuiz = useLearning((s) => s.recordQuiz);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [onlyWrong, setOnlyWrong] = useState(false);
  const [round, setRound] = useState(0);
  const [recorded, setRecorded] = useState(false);

  const results = useMemo(() => {
    const r: Record<string, boolean> = {};
    for (const q of questions) if (checked[q.gid]) r[q.gid] = grade(q, answers[q.gid] ?? null);
    return r;
  }, [questions, answers, checked]);

  const checkedCount = Object.keys(checked).length;
  const score = Object.values(results).filter(Boolean).length;
  const finished = questions.length > 0 && checkedCount === questions.length;
  const wrong = questions.filter((q) => checked[q.gid] && !results[q.gid]);

  function check(q: ScopedQuestion) {
    if (!isAnswered(q, answers[q.gid] ?? null) || checked[q.gid]) return;
    const nextChecked = { ...checked, [q.gid]: true };
    setChecked(nextChecked);
    if (Object.keys(nextChecked).length === questions.length && !recorded) {
      const finalResults = questions.map((x) => (x.gid === q.gid ? grade(q, answers[q.gid] ?? null) : grade(x, answers[x.gid] ?? null)));
      const finalScore = finalResults.filter(Boolean).length;
      recordQuiz({ scope, title, score: finalScore, total: questions.length, wrong: questions.filter((_, i) => !finalResults[i]).map((x) => x.gid) });
      setRecorded(true);
      onFinished?.(finalScore, questions.length);
    }
  }

  function retry(onlyIncorrect: boolean) {
    if (onlyIncorrect) {
      const keep = new Set(wrong.map((q) => q.gid));
      setAnswers((a) => Object.fromEntries(Object.entries(a).filter(([k]) => !keep.has(k))));
      setChecked((c) => Object.fromEntries(Object.entries(c).filter(([k]) => !keep.has(k))));
      setOnlyWrong(true);
    } else {
      setAnswers({});
      setChecked({});
      setOnlyWrong(false);
    }
    setRecorded(false);
    setRound((r) => r + 1);
  }

  const visible = onlyWrong ? questions.filter((q) => !checked[q.gid] || !results[q.gid]) : questions;

  if (questions.length === 0) return <p className="text-sm text-muted">No questions available.</p>;

  return (
    <div className="space-y-4" key={round}>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="text-muted">
          {checkedCount}/{questions.length} answered
        </span>
        {checkedCount > 0 && (
          <span className="tabular-nums text-fg-2">
            Score: <strong className="text-fg">{score}</strong>/{checkedCount}
          </span>
        )}
        {onlyWrong && <Badge tone="warning"><Filter className="size-3" />Reviewing incorrect answers</Badge>}
      </div>

      <ol className="space-y-4">
        {visible.map((q) => (
          <QuestionCard
            key={q.gid}
            index={questions.indexOf(q) + 1}
            question={q}
            answer={answers[q.gid] ?? null}
            onAnswer={(a) => !checked[q.gid] && setAnswers((s) => ({ ...s, [q.gid]: a }))}
            checked={Boolean(checked[q.gid])}
            correct={results[q.gid]}
            onCheck={() => check(q)}
          />
        ))}
      </ol>

      <AnimatePresence>
        {finished && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={cn("rounded-xl border p-5", score === questions.length ? "border-success/40 bg-success-soft" : "border-line bg-surface-2")} role="status">
            <div className="flex flex-wrap items-center gap-4">
              <motion.span initial={{ scale: 0.6, rotate: -10 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 300, damping: 15 }} className={cn("inline-flex size-12 items-center justify-center rounded-full", score === questions.length ? "bg-success text-white dark:text-bg" : "bg-accent-soft text-accent")}>
                <Trophy className="size-5" />
              </motion.span>
              <div className="flex-1">
                <p className="text-lg font-semibold text-fg">
                  {score}/{questions.length} correct ({Math.round((score / questions.length) * 100)}%)
                </p>
                <p className="text-sm text-muted">{score === questions.length ? "Perfect score. This attempt is saved to your progress." : `${wrong.length} to review. Read the explanations above, then retry.`}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {wrong.length > 0 && (
                  <Button size="sm" onClick={() => retry(true)}>
                    <ListRestart className="size-3.5" />
                    Retry incorrect
                  </Button>
                )}
                <Button size="sm" variant="primary" onClick={() => retry(false)}>
                  <RotateCcw className="size-3.5" />
                  Retake quiz
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function QuestionCard({ index, question: q, answer, onAnswer, checked, correct, onCheck }: { index: number; question: ScopedQuestion; answer: Answer; onAnswer: (a: Answer) => void; checked: boolean; correct?: boolean; onCheck: () => void }) {
  const name = `q-${q.gid}`;
  const options = q.format === "boolean" ? ["True", "False"] : q.format === "text" ? [] : q.options;
  const selected = (i: number) => (q.format === "multiple" ? Array.isArray(answer) && answer.includes(i) : q.format === "boolean" ? answer === (i === 0) : answer === i);
  const isCorrectOption = (i: number) => (q.format === "single" ? q.answer === i : q.format === "multiple" ? q.answers.includes(i) : q.format === "boolean" ? q.answer === (i === 0) : false);
  const notes = "optionNotes" in q ? q.optionNotes : undefined;

  function choose(i: number) {
    if (q.format === "multiple") {
      const cur = Array.isArray(answer) ? answer : [];
      onAnswer(cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i]);
    } else if (q.format === "boolean") onAnswer(i === 0);
    else onAnswer(i);
  }

  return (
    <li className={cn("rounded-xl border bg-surface p-4 transition-colors sm:p-5", checked ? (correct ? "border-success/40" : "border-danger/40") : "border-line")}>
      <fieldset>
        <legend className="mb-2 flex w-full flex-wrap items-center gap-2 text-xs text-muted">
          <span className="font-semibold text-fg-2">Q{index}</span>
          <Badge>{CATEGORY_LABEL[q.category]}</Badge>
          <DifficultyBadge difficulty={q.difficulty} />
          {q.format === "multiple" && <span>Select all that apply</span>}
          {q.source && <span className="ml-auto truncate">{q.source}</span>}
        </legend>
        <Markdown source={q.prompt} className="text-fg" />
        {q.code && <CodeBlock code={q.code.code} language={q.code.language} className="mt-3" />}

        {q.format === "text" ? (
          <input
            type="text"
            value={typeof answer === "string" ? answer : ""}
            onChange={(e) => onAnswer(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && onCheck()}
            disabled={checked}
            aria-label="Your answer"
            placeholder="Type your answer"
            className="mt-3 h-9 w-full max-w-sm rounded-lg border border-line bg-surface px-3 font-mono text-sm text-fg outline-none focus:border-accent disabled:opacity-80"
          />
        ) : (
          <div className="mt-3 grid gap-2" role={q.format === "multiple" ? "group" : "radiogroup"}>
            {options.map((opt, i) => {
              const sel = selected(i);
              const right = checked && isCorrectOption(i);
              const wrongPick = checked && sel && !isCorrectOption(i);
              return (
                <label
                  key={i}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 text-sm transition-colors",
                    checked && "cursor-default",
                    right ? "border-success/50 bg-success-soft" : wrongPick ? "border-danger/50 bg-danger-soft" : sel ? "border-accent bg-accent-soft" : "border-line hover:border-line-strong",
                  )}
                >
                  <input type={q.format === "multiple" ? "checkbox" : "radio"} name={name} checked={sel} onChange={() => choose(i)} disabled={checked} className="mt-1 accent-[var(--accent)]" />
                  <span className="flex-1">
                    <OptionText text={opt} />
                    {checked && notes?.[i] && (sel || isCorrectOption(i)) && <span className="mt-1 block text-xs text-muted">{notes[i]}</span>}
                  </span>
                  {right && <CheckCircle2 className="size-4 shrink-0 text-success" aria-label="Correct answer" />}
                  {wrongPick && <XCircle className="size-4 shrink-0 text-danger" aria-label="Your incorrect choice" />}
                </label>
              );
            })}
          </div>
        )}
      </fieldset>

      {!checked ? (
        <Button size="sm" variant="primary" className="mt-3" onClick={onCheck} disabled={!isAnswered(q, answer)}>
          Check answer
        </Button>
      ) : (
        <motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className={cn("mt-3 rounded-lg border px-4 py-3", correct ? "border-success/30 bg-success-soft/60" : "border-danger/30 bg-danger-soft/60")} role="status">
          <p className={cn("mb-1 flex items-center gap-1.5 text-sm font-semibold", correct ? "text-success" : "text-danger")}>
            {correct ? <CheckCircle2 className="size-4" /> : <XCircle className="size-4" />}
            {correct ? "Correct" : "Not quite"}
          </p>
          {!correct && (
            <p className="mb-2 text-sm text-fg-2">
              Correct answer: <strong className="text-fg">{correctAnswerText(q)}</strong>
            </p>
          )}
          <Markdown source={q.explanation} />
        </motion.div>
      )}
    </li>
  );
}

/** Options may contain inline code; render minimal inline markdown. */
function OptionText({ text }: { text: string }) {
  return <Markdown source={text} className="[&_p]:text-fg [&>*+*]:mt-1" />;
}
