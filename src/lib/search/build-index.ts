import { getCourses } from "@/lib/content/catalog";
import { lessonHref } from "@/lib/content/catalog";
import { PROJECTS } from "@/content/projects";
import { slugify } from "@/lib/utils";
import type { SearchEntry } from "./types";

const clip = (s: string, n = 160) => (s.length > n ? s.slice(0, n) : s);
const plain = (s: string) => s.replace(/[`*_>#[\]()|]/g, " ").replace(/\s+/g, " ").trim();

/** Builds the global search index from course content (runs at build time). */
export function buildSearchIndex(): SearchEntry[] {
  const out: SearchEntry[] = [];
  for (const course of getCourses()) {
    out.push({ id: `c:${course.slug}`, kind: "course", title: course.title, context: "Course", href: `/courses/${course.slug}`, text: course.tagline });
    for (const mod of course.modules) {
      out.push({
        id: `m:${course.slug}/${mod.slug}`,
        kind: "module",
        title: mod.title,
        context: course.shortTitle,
        href: `/learn/${course.slug}/${mod.slug}`,
        text: clip(plain(mod.introduction)),
      });
      for (const lesson of mod.lessons) {
        const href = lessonHref(course.slug, mod.slug, lesson.slug);
        const ctx = `${course.shortTitle} › ${mod.title}`;
        out.push({ id: `l:${href}`, kind: "lesson", title: lesson.title, context: ctx, href, text: `${lesson.summary} ${lesson.keyConcepts.join(" ")}` });
        for (const sub of lesson.subtopics) {
          out.push({ id: `t:${href}:${sub.title}`, kind: "topic", title: sub.title, context: `${ctx} › ${lesson.title}`, href: `${href}#topic-${slugify(sub.title)}` });
        }
        for (const ex of lesson.examples) {
          out.push({ id: `e:${href}:${ex.id}`, kind: "example", title: ex.title, context: `${course.shortTitle} › ${lesson.title}`, href: `${href}#example-${ex.id}`, text: ex.language });
        }
        for (const ex of lesson.exercises) {
          out.push({ id: `x:${href}:${ex.id}`, kind: "exercise", title: ex.title, context: `${course.shortTitle} › ${lesson.title} · ${ex.difficulty}`, href: `${href}#exercise-${ex.id}`, text: clip(plain(ex.prompt), 120) });
        }
      }
    }
  }
  for (const p of PROJECTS) {
    out.push({ id: `p:${p.slug}`, kind: "project", title: p.title, context: `Project · ${p.tier}`, href: `/projects/${p.slug}`, text: `${p.summary} ${p.technologies.join(" ")}` });
  }
  return out;
}
