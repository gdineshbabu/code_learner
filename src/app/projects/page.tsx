import type { Metadata } from "next";
import { PROJECTS } from "@/content/projects";
import { getCourses } from "@/lib/content/catalog";
import { PageHeader } from "@/components/common/ui";
import { ProjectLibrary } from "@/components/projects/project-library";

export const metadata: Metadata = { title: "Projects", description: "Real-world projects from beginner to expert, with steps, architecture and acceptance criteria." };

export default function ProjectsPage() {
  const courseTitles = Object.fromEntries(getCourses().map((c) => [c.slug, c.shortTitle]));
  const projects = PROJECTS.map(({ slug, title, summary, tier, difficulty, technologies, courses, estimatedHours }) => ({ slug, title, summary, tier, difficulty, technologies, courses, estimatedHours }));
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <PageHeader title="Project library" description="Build real applications to cement what you learn. Each project has a brief, step-by-step plan, architecture notes, testing guidance and acceptance criteria." />
      <ProjectLibrary projects={projects} courseTitles={courseTitles} />
    </div>
  );
}
