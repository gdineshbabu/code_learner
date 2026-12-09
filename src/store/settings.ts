"use client";

import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";

export type ThemePreference = "light" | "dark" | "system";

export interface DailyGoals {
  lessons: number;
  exercises: number;
  quizzes: number;
  cards: number;
}

export interface SettingsData {
  theme: ThemePreference;
  name: string;
  goals: DailyGoals;
  editorFontSize: number;
  /** Override the OS reduced-motion setting. */
  reduceMotion: "system" | "on" | "off";
  focusMode: boolean;
}

interface SettingsActions {
  setTheme: (t: ThemePreference) => void;
  setName: (n: string) => void;
  setGoals: (g: Partial<DailyGoals>) => void;
  setEditorFontSize: (n: number) => void;
  setReduceMotion: (v: SettingsData["reduceMotion"]) => void;
  setFocusMode: (v: boolean) => void;
  replaceSettings: (s: Partial<SettingsData>) => void;
}

export const SETTINGS_STORAGE_KEY = "code-learner:settings";
export const DEFAULT_GOALS: DailyGoals = { lessons: 1, exercises: 3, quizzes: 1, cards: 5 };

export const defaultSettings = (): SettingsData => ({
  theme: "system",
  name: "",
  goals: { ...DEFAULT_GOALS },
  editorFontSize: 14,
  reduceMotion: "system",
  focusMode: false,
});

/**
 * Settings live in localStorage (synchronous) so the theme can be applied by
 * an inline script before first paint, avoiding a light/dark flash.
 */
const safeLocalStorage: StateStorage = {
  getItem: (name) => {
    try {
      return window.localStorage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    try {
      window.localStorage.setItem(name, value);
    } catch {
      /* Settings fall back to in-memory for this session. */
    }
  },
  removeItem: (name) => {
    try {
      window.localStorage.removeItem(name);
    } catch {
      /* ignore */
    }
  },
};

const clampInt = (n: unknown, min: number, max: number, fallback: number) =>
  typeof n === "number" && Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;

export function sanitizeSettings(input: unknown): SettingsData {
  const d = defaultSettings();
  if (!input || typeof input !== "object") return d;
  const o = input as Partial<SettingsData>;
  const goals = (o.goals ?? {}) as Partial<DailyGoals>;
  return {
    theme: o.theme === "light" || o.theme === "dark" || o.theme === "system" ? o.theme : d.theme,
    name: typeof o.name === "string" ? o.name.slice(0, 60) : d.name,
    goals: {
      lessons: clampInt(goals.lessons, 0, 20, d.goals.lessons),
      exercises: clampInt(goals.exercises, 0, 50, d.goals.exercises),
      quizzes: clampInt(goals.quizzes, 0, 20, d.goals.quizzes),
      cards: clampInt(goals.cards, 0, 200, d.goals.cards),
    },
    editorFontSize: clampInt(o.editorFontSize, 11, 22, d.editorFontSize),
    reduceMotion: o.reduceMotion === "on" || o.reduceMotion === "off" ? o.reduceMotion : "system",
    focusMode: Boolean(o.focusMode),
  };
}

export const useSettings = create<SettingsData & SettingsActions>()(
  persist(
    (set) => ({
      ...defaultSettings(),
      setTheme: (theme) => set({ theme }),
      setName: (name) => set({ name: name.slice(0, 60) }),
      setGoals: (g) => set((s) => ({ goals: sanitizeSettings({ goals: { ...s.goals, ...g } }).goals })),
      setEditorFontSize: (n) => set({ editorFontSize: clampInt(n, 11, 22, 14) }),
      setReduceMotion: (reduceMotion) => set({ reduceMotion }),
      setFocusMode: (focusMode) => set({ focusMode }),
      replaceSettings: (s) => set(sanitizeSettings({ ...defaultSettings(), ...s })),
    }),
    {
      name: SETTINGS_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => safeLocalStorage),
      partialize: (s) => sanitizeSettings(s),
      merge: (persisted, current) => ({ ...current, ...sanitizeSettings(persisted) }),
    },
  ),
);

/** Inline script (runs before React) that applies the stored theme. */
export const THEME_INIT_SCRIPT = `(function(){try{var s=JSON.parse(localStorage.getItem(${JSON.stringify(SETTINGS_STORAGE_KEY)})||"{}");var t=(s.state&&s.state.theme)||"system";var d=t==="dark"||(t==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);}catch(e){}})();`;
