import type { QuizQuestion } from "@/types/content";

export type Answer = number | number[] | boolean | string | null;

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ").replace(/[.;]+$/, "").replace(/^[`'"]|[`'"]$/g, "");

export function isAnswered(q: QuizQuestion, a: Answer): boolean {
  if (a === null || a === undefined) return false;
  if (q.format === "multiple") return Array.isArray(a) && a.length > 0;
  if (q.format === "text") return typeof a === "string" && a.trim().length > 0;
  return true;
}

export function grade(q: QuizQuestion, a: Answer): boolean {
  switch (q.format) {
    case "single":
      return a === q.answer;
    case "boolean":
      return a === q.answer;
    case "multiple": {
      if (!Array.isArray(a)) return false;
      const want = [...q.answers].sort();
      const got = [...a].sort();
      return want.length === got.length && want.every((v, i) => v === got[i]);
    }
    case "text":
      return typeof a === "string" && q.accepted.some((acc) => norm(acc) === norm(a));
  }
}

export function correctAnswerText(q: QuizQuestion): string {
  switch (q.format) {
    case "single":
      return q.options[q.answer];
    case "multiple":
      return q.answers.map((i) => q.options[i]).join(", ");
    case "boolean":
      return q.answer ? "True" : "False";
    case "text":
      return q.accepted[0];
  }
}
