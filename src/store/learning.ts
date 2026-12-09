"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { createSafeStorage } from "@/lib/storage/persist";
import { dayKey } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Persisted learning state (progress + personal library)             */
/* ------------------------------------------------------------------ */

export interface LessonProgress {
  firstVisitedAt: string;
  visitedAt: string;
  completedAt?: string;
  /** Active, visible time spent on the lesson page. */
  seconds: number;
  /** Furthest reading position, 0–1. */
  scroll: number;
}

export interface ExerciseRecord {
  attempts: number;
  solvedAt?: string;
  hintsUsed: number;
  viewedSolution?: boolean;
  /** Last code the learner ran (capped). */
  lastCode?: string;
  /** Self-check checklist state. */
  checked?: number[];
}

export interface QuizAttempt {
  id: string;
  /** lesson key, module key (`course/module`) or `practice:<course|all>` */
  scope: string;
  title: string;
  score: number;
  total: number;
  at: string;
  /** Global ids of questions answered incorrectly. */
  wrong: string[];
}

export interface FlashcardRecord {
  status: "known" | "review";
  reviewedAt: string;
  reviews: number;
}

export interface DayActivity {
  lessons: number;
  exercises: number;
  quizzes: number;
  cards: number;
  seconds: number;
}

export interface Bookmark {
  id: string;
  kind: "lesson" | "code";
  lessonKey: string;
  title: string;
  lessonTitle: string;
  code?: string;
  language?: string;
  createdAt: string;
}

export interface Note {
  text: string;
  updatedAt: string;
}

export interface LearningData {
  lessons: Record<string, LessonProgress>;
  exercises: Record<string, ExerciseRecord>;
  quizAttempts: QuizAttempt[];
  flashcards: Record<string, FlashcardRecord>;
  activity: Record<string, DayActivity>;
  lastLesson?: { key: string; title: string; courseTitle: string; at: string };
  bookmarks: Bookmark[];
  notes: Record<string, Note>;
  /** Lessons marked for revision → date marked. */
  revision: Record<string, string>;
  recentSearches: string[];
}

interface LearningActions {
  visitLesson: (key: string, meta: { title: string; courseTitle: string }) => void;
  addTime: (key: string, seconds: number) => void;
  setScroll: (key: string, scroll: number) => void;
  setLessonComplete: (key: string, done: boolean) => void;
  recordExerciseRun: (id: string, passed: boolean, code?: string) => void;
  recordHint: (id: string, count: number) => void;
  viewSolution: (id: string) => void;
  setChecklist: (id: string, checked: number[], complete: boolean) => void;
  recordQuiz: (attempt: Omit<QuizAttempt, "id" | "at">) => void;
  reviewCard: (id: string, status: FlashcardRecord["status"]) => void;
  toggleBookmark: (b: Omit<Bookmark, "createdAt">) => void;
  removeBookmark: (id: string) => void;
  setNote: (key: string, text: string) => void;
  toggleRevision: (key: string) => void;
  addSearch: (query: string) => void;
  clearSearches: () => void;
  replaceAll: (data: LearningData) => void;
  resetAll: () => void;
}

export type LearningState = LearningData & LearningActions & { hydrated: boolean };

export const LEARNING_STORAGE_KEY = "code-learner:learning";
export const LEARNING_SCHEMA_VERSION = 1;

const MAX_CODE_LENGTH = 20_000;
const MAX_QUIZ_ATTEMPTS = 500;

export const emptyLearningData = (): LearningData => ({
  lessons: {},
  exercises: {},
  quizAttempts: [],
  flashcards: {},
  activity: {},
  bookmarks: [],
  notes: {},
  revision: {},
  recentSearches: [],
});

const emptyDay = (): DayActivity => ({ lessons: 0, exercises: 0, quizzes: 0, cards: 0, seconds: 0 });

function bump(activity: Record<string, DayActivity>, field: keyof DayActivity, by = 1): Record<string, DayActivity> {
  const today = dayKey();
  const day = activity[today] ?? emptyDay();
  return { ...activity, [today]: { ...day, [field]: day[field] + by } };
}

const nowIso = () => new Date().toISOString();

export const useLearning = create<LearningState>()(
  persist(
    (set) => ({
      ...emptyLearningData(),
      hydrated: false,

      visitLesson: (key, meta) =>
        set((s) => {
          const prev = s.lessons[key];
          const at = nowIso();
          return {
            lessons: { ...s.lessons, [key]: { ...prev, firstVisitedAt: prev?.firstVisitedAt ?? at, seconds: prev?.seconds ?? 0, scroll: prev?.scroll ?? 0, visitedAt: at } },
            lastLesson: { key, title: meta.title, courseTitle: meta.courseTitle, at },
          };
        }),

      addTime: (key, seconds) =>
        set((s) => {
          const prev = s.lessons[key];
          if (!prev || seconds <= 0) return {};
          return {
            lessons: { ...s.lessons, [key]: { ...prev, seconds: prev.seconds + seconds } },
            activity: bump(s.activity, "seconds", seconds),
          };
        }),

      setScroll: (key, scroll) =>
        set((s) => {
          const prev = s.lessons[key];
          if (!prev || scroll <= prev.scroll + 0.02) return {};
          return { lessons: { ...s.lessons, [key]: { ...prev, scroll: Math.min(1, scroll) } } };
        }),

      setLessonComplete: (key, done) =>
        set((s) => {
          const at = nowIso();
          const prev = s.lessons[key] ?? { firstVisitedAt: at, visitedAt: at, seconds: 0, scroll: 0 };
          const wasDone = Boolean(prev.completedAt);
          if (done === wasDone) return {};
          return {
            lessons: { ...s.lessons, [key]: { ...prev, completedAt: done ? at : undefined } },
            activity: done ? bump(s.activity, "lessons") : s.activity,
          };
        }),

      recordExerciseRun: (id, passed, code) =>
        set((s) => {
          const prev = s.exercises[id] ?? { attempts: 0, hintsUsed: 0 };
          const firstSolve = passed && !prev.solvedAt;
          return {
            exercises: {
              ...s.exercises,
              [id]: {
                ...prev,
                attempts: prev.attempts + 1,
                solvedAt: prev.solvedAt ?? (passed ? nowIso() : undefined),
                lastCode: code !== undefined ? code.slice(0, MAX_CODE_LENGTH) : prev.lastCode,
              },
            },
            activity: firstSolve ? bump(s.activity, "exercises") : s.activity,
          };
        }),

      recordHint: (id, count) =>
        set((s) => {
          const prev = s.exercises[id] ?? { attempts: 0, hintsUsed: 0 };
          return { exercises: { ...s.exercises, [id]: { ...prev, hintsUsed: Math.max(prev.hintsUsed, count) } } };
        }),

      viewSolution: (id) =>
        set((s) => {
          const prev = s.exercises[id] ?? { attempts: 0, hintsUsed: 0 };
          return { exercises: { ...s.exercises, [id]: { ...prev, viewedSolution: true } } };
        }),

      setChecklist: (id, checked, complete) =>
        set((s) => {
          const prev = s.exercises[id] ?? { attempts: 0, hintsUsed: 0 };
          const firstSolve = complete && !prev.solvedAt;
          return {
            exercises: {
              ...s.exercises,
              [id]: { ...prev, checked, solvedAt: complete ? (prev.solvedAt ?? nowIso()) : prev.solvedAt },
            },
            activity: firstSolve ? bump(s.activity, "exercises") : s.activity,
          };
        }),

      recordQuiz: (attempt) =>
        set((s) => ({
          quizAttempts: [{ ...attempt, id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, at: nowIso() }, ...s.quizAttempts].slice(0, MAX_QUIZ_ATTEMPTS),
          activity: bump(s.activity, "quizzes"),
        })),

      reviewCard: (id, status) =>
        set((s) => {
          const prev = s.flashcards[id];
          return {
            flashcards: { ...s.flashcards, [id]: { status, reviewedAt: nowIso(), reviews: (prev?.reviews ?? 0) + 1 } },
            activity: bump(s.activity, "cards"),
          };
        }),

      toggleBookmark: (b) =>
        set((s) =>
          s.bookmarks.some((x) => x.id === b.id)
            ? { bookmarks: s.bookmarks.filter((x) => x.id !== b.id) }
            : { bookmarks: [{ ...b, code: b.code?.slice(0, MAX_CODE_LENGTH), createdAt: nowIso() }, ...s.bookmarks] },
        ),

      removeBookmark: (id) => set((s) => ({ bookmarks: s.bookmarks.filter((x) => x.id !== id) })),

      setNote: (key, text) =>
        set((s) => {
          const notes = { ...s.notes };
          if (text.trim()) notes[key] = { text, updatedAt: nowIso() };
          else delete notes[key];
          return { notes };
        }),

      toggleRevision: (key) =>
        set((s) => {
          const revision = { ...s.revision };
          if (revision[key]) delete revision[key];
          else revision[key] = nowIso();
          return { revision };
        }),

      addSearch: (query) =>
        set((s) => {
          const q = query.trim();
          if (q.length < 2) return {};
          return { recentSearches: [q, ...s.recentSearches.filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 8) };
        }),

      clearSearches: () => set({ recentSearches: [] }),

      replaceAll: (data) => set({ ...emptyLearningData(), ...data }),

      resetAll: () => set({ ...emptyLearningData() }),
    }),
    {
      name: LEARNING_STORAGE_KEY,
      version: LEARNING_SCHEMA_VERSION,
      storage: createSafeStorage<LearningData>(),
      partialize: (s): LearningData => ({
        lessons: s.lessons,
        exercises: s.exercises,
        quizAttempts: s.quizAttempts,
        flashcards: s.flashcards,
        activity: s.activity,
        lastLesson: s.lastLesson,
        bookmarks: s.bookmarks,
        notes: s.notes,
        revision: s.revision,
        recentSearches: s.recentSearches,
      }),
      migrate: (persisted, version) => migrateLearningData(persisted, version),
      merge: (persisted, current) => ({ ...current, ...sanitizeLearningData(persisted) }),
      onRehydrateStorage: () => () => {
        useLearning.setState({ hydrated: true });
      },
    },
  ),
);

/** Upgrade older stored shapes. Add a case for every schema version bump. */
export function migrateLearningData(persisted: unknown, version: number): LearningData {
  switch (version) {
    case 1:
    default:
      return sanitizeLearningData(persisted);
  }
}

/** Defensive normalisation of untrusted data (storage or imports). */
export function sanitizeLearningData(input: unknown): LearningData {
  const base = emptyLearningData();
  if (!input || typeof input !== "object") return base;
  const o = input as Record<string, unknown>;
  const obj = <T>(v: unknown, fallback: T): T => (v && typeof v === "object" && !Array.isArray(v) ? (v as T) : fallback);
  const arr = <T>(v: unknown, fallback: T[]): T[] => (Array.isArray(v) ? (v as T[]) : fallback);
  return {
    lessons: obj(o.lessons, base.lessons),
    exercises: obj(o.exercises, base.exercises),
    quizAttempts: arr<QuizAttempt>(o.quizAttempts, base.quizAttempts).filter((a) => a && typeof a.score === "number" && typeof a.total === "number"),
    flashcards: obj(o.flashcards, base.flashcards),
    activity: obj(o.activity, base.activity),
    lastLesson: o.lastLesson && typeof o.lastLesson === "object" ? (o.lastLesson as LearningData["lastLesson"]) : undefined,
    bookmarks: arr<Bookmark>(o.bookmarks, base.bookmarks).filter((b) => b && typeof b.id === "string"),
    notes: obj(o.notes, base.notes),
    revision: obj(o.revision, base.revision),
    recentSearches: arr<string>(o.recentSearches, base.recentSearches).filter((s) => typeof s === "string"),
  };
}

/** Wait for the persisted state to load before trusting progress numbers. */
export const useLearningHydrated = () => useLearning((s) => s.hydrated);
