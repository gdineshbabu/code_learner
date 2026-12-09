import type { Exercise, Flashcard, QuizQuestion } from "@/types/content";

export type PracticeCard = Flashcard & { gid: string; source: string; lessonKey: string };
export interface PracticeExercise {
  gid: string;
  lessonKey: string;
  source: string;
  exercise: Exercise;
}
export interface PracticeData {
  course: string;
  title: string;
  questions: (QuizQuestion & { gid: string; source: string; lessonKey?: string })[];
  cards: PracticeCard[];
  exercises: PracticeExercise[];
}
