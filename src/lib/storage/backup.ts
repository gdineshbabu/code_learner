import { getStorageAdapter } from "./adapters";
import { LEARNING_SCHEMA_VERSION, sanitizeLearningData, type LearningData } from "@/store/learning";
import { sanitizeSettings, type SettingsData } from "@/store/settings";

/** Portable backup file format. */
export interface BackupFile {
  app: "code-learner";
  format: 1;
  schemaVersion: number;
  exportedAt: string;
  settings: SettingsData;
  learning: LearningData;
}

export interface BackupSummary {
  completedLessons: number;
  visitedLessons: number;
  solvedExercises: number;
  quizAttempts: number;
  flashcards: number;
  bookmarks: number;
  notes: number;
  activeDays: number;
}

const SAFETY_KEY = "code-learner:safety-backup";

export function buildBackup(settings: SettingsData, learning: LearningData): BackupFile {
  return { app: "code-learner", format: 1, schemaVersion: LEARNING_SCHEMA_VERSION, exportedAt: new Date().toISOString(), settings, learning };
}

export function summarize(learning: LearningData): BackupSummary {
  const lessons = Object.values(learning.lessons);
  return {
    completedLessons: lessons.filter((l) => l.completedAt).length,
    visitedLessons: lessons.length,
    solvedExercises: Object.values(learning.exercises).filter((e) => e.solvedAt).length,
    quizAttempts: learning.quizAttempts.length,
    flashcards: Object.keys(learning.flashcards).length,
    bookmarks: learning.bookmarks.length,
    notes: Object.keys(learning.notes).length,
    activeDays: Object.keys(learning.activity).length,
  };
}

/** Parse and validate an uploaded backup. Throws a readable Error when invalid. */
export function parseBackup(text: string): BackupFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("This file is not valid JSON.");
  }
  if (!raw || typeof raw !== "object") throw new Error("This file does not contain a backup.");
  const o = raw as Partial<BackupFile>;
  if (o.app !== "code-learner") throw new Error("This file is not a Code Learner backup.");
  if (typeof o.schemaVersion === "number" && o.schemaVersion > LEARNING_SCHEMA_VERSION) throw new Error("This backup was made by a newer version of the app and cannot be imported.");
  if (!o.learning || typeof o.learning !== "object") throw new Error("The backup is missing learning data.");
  return {
    app: "code-learner",
    format: 1,
    schemaVersion: LEARNING_SCHEMA_VERSION,
    exportedAt: typeof o.exportedAt === "string" ? o.exportedAt : new Date().toISOString(),
    settings: sanitizeSettings(o.settings),
    learning: sanitizeLearningData(o.learning),
  };
}

export function downloadBackup(backup: BackupFile, prefix = "code-learner-backup") {
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${prefix}-${backup.exportedAt.slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Keep one automatic backup before destructive actions (import/reset). Returns false if it could not be stored. */
export async function saveSafetyBackup(backup: BackupFile): Promise<boolean> {
  try {
    const adapter = await getStorageAdapter();
    if (!adapter.persistent) return false;
    await adapter.setItem(SAFETY_KEY, JSON.stringify(backup));
    return true;
  } catch {
    return false;
  }
}

export async function loadSafetyBackup(): Promise<BackupFile | null> {
  try {
    const adapter = await getStorageAdapter();
    const raw = await adapter.getItem(SAFETY_KEY);
    return raw ? parseBackup(raw) : null;
  } catch {
    return null;
  }
}

export async function clearSafetyBackup() {
  try {
    await (await getStorageAdapter()).removeItem(SAFETY_KEY);
  } catch {
    /* ignore */
  }
}
