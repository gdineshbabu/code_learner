"use client";

import { useEffect } from "react";
import { useLearning, useLearningHydrated } from "@/store/learning";

const TICK_SECONDS = 15;
const IDLE_AFTER_MS = 90_000;

/**
 * Records real engagement: marks the lesson visited, adds time only while the
 * tab is visible and the learner interacted recently, and tracks how far
 * they have scrolled.
 */
export function LessonTracker({ lessonKey, title, courseTitle }: { lessonKey: string; title: string; courseTitle: string }) {
  const hydrated = useLearningHydrated();

  useEffect(() => {
    if (!hydrated) return;
    const { visitLesson, addTime, setScroll } = useLearning.getState();
    visitLesson(lessonKey, { title, courseTitle });

    let lastInteraction = Date.now();
    const touch = () => (lastInteraction = Date.now());
    const events = ["pointerdown", "keydown", "scroll", "pointermove", "wheel"] as const;
    events.forEach((e) => window.addEventListener(e, touch, { passive: true }));

    const interval = setInterval(() => {
      if (document.visibilityState === "visible" && Date.now() - lastInteraction < IDLE_AFTER_MS) {
        addTime(lessonKey, TICK_SECONDS);
      }
    }, TICK_SECONDS * 1000);

    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const article = document.getElementById("lesson-article");
        if (!article) return;
        const rect = article.getBoundingClientRect();
        const total = rect.height - window.innerHeight;
        const ratio = total <= 0 ? 1 : Math.min(1, Math.max(0, -rect.top / total));
        setScroll(lessonKey, ratio);
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      clearInterval(interval);
      cancelAnimationFrame(raf);
      events.forEach((e) => window.removeEventListener(e, touch));
      window.removeEventListener("scroll", onScroll);
    };
  }, [hydrated, lessonKey, title, courseTitle]);

  return null;
}
