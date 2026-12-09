import type { Metadata } from "next";
import { MAIN_ROADMAP, PATHS } from "@/content/paths";
import { PROJECTS } from "@/content/projects";
import { PageHeader } from "@/components/common/ui";
import { RoadmapView } from "@/components/roadmap/roadmap-view";

export const metadata: Metadata = { title: "Roadmap", description: "Learning paths for frontend, backend, full-stack, cloud, AI and software engineering roles." };

export default function RoadmapPage() {
  const paths = PATHS.map((p) => ({
    slug: p.slug,
    title: p.title,
    description: p.description,
    icon: p.icon,
    courses: p.courses,
    milestones: p.milestones,
    projects: p.projects.map((slug) => ({ slug, title: PROJECTS.find((x) => x.slug === slug)?.title ?? slug })),
  }));
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <PageHeader title="Learning roadmap" description="Follow the complete roadmap or a role-focused path. Progress comes from the lessons you complete." />
      <RoadmapView main={MAIN_ROADMAP} paths={paths} />
    </div>
  );
}
