"use client";

import type { ReactNode } from "react";
import { LessonShell } from "./lesson-shell";
import { LessonRail } from "./lesson-rail";
import type { TocItem } from "./lesson-content";

interface LessonLayoutProps {
  courseSlug: string;
  lessonKey: string;
  title: string;
  courseTitle: string;
  toc: TocItem[];
  keyConcepts: string[];
  children: ReactNode;
}

/** Client wrapper so the server page can pass plain data (not render functions) to the shell. */
export function LessonLayout({ courseSlug, lessonKey, title, courseTitle, toc, keyConcepts, children }: LessonLayoutProps) {
  return (
    <LessonShell
      courseSlug={courseSlug}
      currentKey={lessonKey}
      rail={(close) => <LessonRail lessonKey={lessonKey} title={title} courseTitle={courseTitle} toc={toc} keyConcepts={keyConcepts} onNavigate={close} />}
    >
      {children}
    </LessonShell>
  );
}

/** Module overview layout: course navigation plus a simple contents rail. */
export function ModuleLayout({ courseSlug, moduleKey, toc, children }: { courseSlug: string; moduleKey: string; toc: TocItem[]; children: ReactNode }) {
  return (
    <LessonShell
      courseSlug={courseSlug}
      currentKey={`${moduleKey}/`}
      rail={(close) => (
        <nav aria-label="On this page" className="p-4">
          <p className="mb-2 text-xs font-semibold text-fg">On this page</p>
          <ul className="space-y-0.5 border-l border-line">
            {toc.map((t) => (
              <li key={t.id}>
                <a href={`#${t.id}`} onClick={close} className="-ml-px block border-l border-transparent py-1 pl-3 text-[12.5px] text-muted hover:text-fg">
                  {t.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
    >
      {children}
    </LessonShell>
  );
}
