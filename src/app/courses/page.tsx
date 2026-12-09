import type { Metadata } from "next";
import { CourseCatalog } from "@/components/courses/course-catalog";
import { PageHeader } from "@/components/common/ui";

export const metadata: Metadata = { title: "Courses" };

export default function CoursesPage() {
  return (
    <div className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:py-8">
      <PageHeader
        title="Courses"
        description="Every course follows the same structure: modules → lessons → subtopics, with runnable examples, visualisations, exercises, quizzes and flashcards. Open anything; prerequisites are recommendations, not locks."
      />
      <CourseCatalog />
    </div>
  );
}
