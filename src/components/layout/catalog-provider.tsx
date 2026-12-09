"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { Catalog, CatalogCourse, CatalogLesson, CatalogModule } from "@/types/catalog";

interface CatalogContextValue extends Catalog {
  bySlug: Map<string, CatalogCourse>;
  lessonByKey: Map<string, { course: CatalogCourse; module: CatalogModule; lesson: CatalogLesson }>;
}

const CatalogContext = createContext<CatalogContextValue | null>(null);

export function CatalogProvider({ catalog, children }: { catalog: Catalog; children: ReactNode }) {
  const value = useMemo<CatalogContextValue>(() => {
    const bySlug = new Map(catalog.courses.map((c) => [c.slug, c]));
    const lessonByKey: CatalogContextValue["lessonByKey"] = new Map();
    for (const course of catalog.courses)
      for (const mod of course.modules) for (const lesson of mod.lessons) lessonByKey.set(lesson.key, { course, module: mod, lesson });
    return { ...catalog, bySlug, lessonByKey };
  }, [catalog]);
  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export function useCatalog(): CatalogContextValue {
  const ctx = useContext(CatalogContext);
  if (!ctx) throw new Error("useCatalog must be used inside <CatalogProvider>");
  return ctx;
}
