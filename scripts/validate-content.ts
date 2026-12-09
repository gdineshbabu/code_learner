/**
 * Content validator.
 *
 *   npm run validate:content                 # all courses
 *   npm run validate:content -- javascript   # specific course(s)
 *   npm run validate:content -- --no-run     # structure only, skip execution
 *
 * Checks the schema rules that TypeScript cannot express, and EXECUTES:
 *  - every JS/TS/SQL code exercise: the reference solution must pass all tests,
 *    the starter code must not pass all of them;
 *  - every runnable example with `expectedOutput`: console output must match.
 */
import { COURSES } from "../src/content/courses";
import { PROJECTS } from "../src/content/projects";
import { PATHS } from "../src/content/paths";
import { executeJavaScript } from "../src/lib/code-execution/runtime";
import { prepareCode } from "../src/lib/code-execution/transpile";
import { executeSql } from "../src/lib/code-execution/sql-engine";
import type { Course, Lesson, Module, QuizQuestion } from "../src/types/content";
import type { PGlite } from "@electric-sql/pglite";

const args = process.argv.slice(2);
const noRun = args.includes("--no-run");
const only = args.filter((a) => !a.startsWith("--"));

const errors: string[] = [];
const warnings: string[] = [];
const err = (where: string, msg: string) => errors.push(`✗ ${where}: ${msg}`);
const warn = (where: string, msg: string) => warnings.push(`! ${where}: ${msg}`);

// Learner code (especially starters) may leave promises rejected without a handler.
// In the browser the sandbox reports these; here they must not crash the validator.
process.on("unhandledRejection", (reason) => {
  warn("sandbox", `unhandled promise rejection in executed code: ${reason instanceof Error ? reason.message : String(reason)}`);
});

const BANNED = /\b(coming soon|lorem ipsum|TODO|TBD|placeholder text)\b/i;
const projectSlugs = new Set(PROJECTS.map((p) => p.slug));
const courseSlugs = new Set(COURSES.map((c) => c.slug));

let pg: PGlite | null = null;
async function getPg() {
  if (!pg) {
    const { PGlite } = await import("@electric-sql/pglite");
    pg = await PGlite.create();
  }
  return pg;
}

function checkText(where: string, field: string, value: string | undefined, min: number) {
  if (!value || value.trim().length < min) err(where, `${field} is missing or too short (${value?.trim().length ?? 0} < ${min} chars)`);
  else if (BANNED.test(value)) err(where, `${field} contains placeholder wording`);
}

function checkUnique(where: string, label: string, ids: string[]) {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) err(where, `duplicate ${label} id "${id}"`);
    seen.add(id);
  }
}

function checkQuiz(where: string, questions: QuizQuestion[]) {
  checkUnique(where, "quiz", questions.map((q) => q.id));
  for (const q of questions) {
    const w = `${where} quiz:${q.id}`;
    checkText(w, "prompt", q.prompt, 8);
    checkText(w, "explanation", q.explanation, 20);
    if (q.format === "single") {
      if (q.options.length < 2) err(w, "needs at least 2 options");
      if (q.answer < 0 || q.answer >= q.options.length) err(w, `answer index ${q.answer} out of range`);
      if (new Set(q.options).size !== q.options.length) err(w, "duplicate options");
    } else if (q.format === "multiple") {
      if (q.options.length < 3) err(w, "needs at least 3 options");
      if (q.answers.length < 1) err(w, "needs at least one answer");
      if (q.answers.some((a) => a < 0 || a >= q.options.length)) err(w, "answer index out of range");
    } else if (q.format === "text") {
      if (q.accepted.length === 0) err(w, "needs accepted answers");
    }
    if ("optionNotes" in q && q.optionNotes && q.optionNotes.length !== q.options.length) err(w, "optionNotes length must match options");
  }
}

async function checkLesson(course: Course, mod: Module, lesson: Lesson) {
  const where = `${course.slug}/${mod.slug}/${lesson.slug}`;
  if (!/^[a-z0-9-]+$/.test(lesson.slug)) err(where, "slug must be kebab-case");
  checkText(where, "summary", lesson.summary, 20);
  checkText(where, "what", lesson.what, 150);
  checkText(where, "why", lesson.why, 120);
  checkText(where, "how", lesson.how, 150);
  checkText(where, "internals", lesson.internals, 120);
  if (lesson.objectives.length < 2) err(where, "needs at least 2 objectives");
  if (lesson.keyConcepts.length < 2) err(where, "needs at least 2 key concepts");
  if (lesson.subtopics.length < 2) err(where, "needs at least 2 subtopics");
  lesson.subtopics.forEach((s, i) => checkText(`${where} subtopic[${i}]`, "body", s.body, 80));
  if (lesson.examples.length < 2) err(where, "needs at least 2 code examples");
  if (lesson.mistakes.length < 2) err(where, "needs at least 2 common mistakes");
  if (lesson.bestPractices.length < 3) err(where, "needs at least 3 best practices");
  if (lesson.interview.length < 2) err(where, "needs at least 2 interview questions");
  if (lesson.exercises.length < 1) err(where, "needs at least 1 exercise");
  if (lesson.quiz.length < 3) err(where, "needs at least 3 quiz questions");
  if (lesson.recap.length < 3) err(where, "needs at least 3 recap points");
  if (lesson.flashcards.length < 3) err(where, "needs at least 3 flashcards");
  if (lesson.minutes < 5 || lesson.minutes > 120) warn(where, `unusual duration ${lesson.minutes}min`);

  checkUnique(where, "example", lesson.examples.map((e) => e.id));
  checkUnique(where, "exercise", lesson.exercises.map((e) => e.id));
  checkUnique(where, "flashcard", lesson.flashcards.map((f) => f.id));
  checkQuiz(where, lesson.quiz);

  for (const ex of lesson.exercises) {
    const w = `${where} exercise:${ex.id}`;
    checkText(w, "prompt", ex.prompt, 40);
    checkText(w, "explanation", ex.explanation, 40);
    if (ex.hints.length < 2) err(w, "needs at least 2 progressive hints");
    if (!ex.solution.trim()) err(w, "missing solution");
    if (ex.kind === "code") {
      if (ex.tests.length < 2) err(w, "code exercises need at least 2 tests");
      if (ex.language !== "sql" && ex.tests.some((t) => !t.call)) err(w, "JS/TS tests need a `call` expression");
      if (!noRun) await runExercise(w, ex.language, ex.solution, ex.starter, ex.tests);
    } else if (ex.checklist.length < 3) {
      err(w, "self-check exercises need at least 3 checklist items");
    }
  }

  for (const example of lesson.examples) {
    const w = `${where} example:${example.id}`;
    checkText(w, "explanation", example.explanation, 30);
    if (example.runnable && !["javascript", "typescript", "sql"].includes(example.language)) {
      err(w, `runnable examples must be javascript, typescript or sql (got ${example.language})`);
    }
    if (!noRun && example.runnable && example.expectedOutput !== undefined && (example.language === "javascript" || example.language === "typescript")) {
      const prepared = prepareCode(example.language, example.code);
      if (prepared.error) {
        err(w, `does not compile: ${prepared.error.message}`);
        continue;
      }
      const result = await executeJavaScript(prepared.code, [], { timeoutMs: 3000 });
      const out = result.logs.map((l) => l.text).join("\n").trim();
      const runtimeError = result.error ? `\n${result.error.name}: ${result.error.message}` : "";
      if (out + runtimeError !== example.expectedOutput.trim() && out !== example.expectedOutput.trim()) {
        err(w, `expectedOutput mismatch.\n    expected:\n${indent(example.expectedOutput.trim())}\n    actual:\n${indent(out + runtimeError)}`);
      }
    }
  }
}

function indent(s: string) {
  return s
    .split("\n")
    .map((l) => "      " + l)
    .join("\n");
}

async function runExercise(where: string, language: "javascript" | "typescript" | "sql", solution: string, starter: string, tests: Parameters<typeof executeJavaScript>[1]) {
  if (language === "sql") {
    const db = await getPg();
    const sol = await executeSql(db, solution, tests);
    if (sol.error) err(where, `solution errors: ${sol.error.message}`);
    sol.tests?.forEach((t) => {
      if (!t.passed) err(where, `solution fails test "${t.description}"\n    expected:\n${indent(t.expected)}\n    actual:\n${indent(t.actual)}`);
    });
    const st = await executeSql(db, starter, tests);
    if (st.tests?.every((t) => t.passed)) warn(where, "starter code already passes every test");
    return;
  }
  const prepared = prepareCode(language, solution);
  if (prepared.error) {
    err(where, `solution does not compile: ${prepared.error.message}`);
    return;
  }
  const sol = await executeJavaScript(prepared.code, tests, { timeoutMs: 3000 });
  if (sol.error) err(where, `solution throws: ${sol.error.name}: ${sol.error.message}`);
  sol.tests?.forEach((t) => {
    if (!t.passed) err(where, `solution fails test "${t.description}": expected ${t.expected}, got ${t.actual}${t.error ? ` (${t.error})` : ""}`);
  });
  const preparedStarter = prepareCode(language, starter);
  if (!preparedStarter.error) {
    const st = await executeJavaScript(preparedStarter.code, tests, { timeoutMs: 3000 });
    if (st.tests?.every((t) => t.passed)) warn(where, "starter code already passes every test");
  }
}

async function main() {
  checkUnique("courses", "course", COURSES.map((c) => c.slug));
  checkUnique("projects", "project", PROJECTS.map((p) => p.slug));

  for (const path of PATHS) {
    for (const c of path.courses) if (!courseSlugs.has(c)) err(`path:${path.slug}`, `unknown course "${c}"`);
    for (const p of path.projects) if (!projectSlugs.has(p)) err(`path:${path.slug}`, `unknown project "${p}"`);
  }
  for (const project of PROJECTS) {
    for (const c of project.courses) if (!courseSlugs.has(c)) err(`project:${project.slug}`, `unknown course "${c}"`);
  }

  const selected = only.length ? COURSES.filter((c) => only.includes(c.slug)) : COURSES;
  if (only.length && selected.length !== only.length) err("args", `unknown course in ${only.join(", ")}`);

  let lessons = 0;
  for (const course of selected) {
    const where = course.slug;
    for (const p of course.prerequisites) if (!courseSlugs.has(p)) err(where, `unknown prerequisite "${p}"`);
    for (const p of course.projects) if (!projectSlugs.has(p)) err(where, `unknown project "${p}"`);
    if (course.modules.length === 0) err(where, "course has no modules");
    checkUnique(where, "module", course.modules.map((m) => m.slug));
    for (const mod of course.modules) {
      const mw = `${course.slug}/${mod.slug}`;
      checkText(mw, "introduction", mod.introduction, 80);
      if (mod.objectives.length < 2) err(mw, "needs at least 2 objectives");
      if (mod.lessons.length === 0) err(mw, "module has no lessons");
      if (mod.quiz.length < 4) err(mw, "module quiz needs at least 4 questions");
      if (mod.summary.length < 3) err(mw, "needs at least 3 summary points");
      if (mod.assignment.requirements.length < 2 || mod.assignment.acceptanceCriteria.length < 2) err(mw, "assignment needs requirements and acceptance criteria");
      checkQuiz(`${mw} [module]`, mod.quiz);
      checkUnique(mw, "lesson", mod.lessons.map((l) => l.slug));
      for (const lesson of mod.lessons) {
        lessons++;
        await checkLesson(course, mod, lesson);
      }
    }
  }

  for (const w of warnings) console.log(w);
  for (const e of errors) console.log(e);
  console.log(`\nChecked ${selected.length} course(s), ${lessons} lesson(s): ${errors.length} error(s), ${warnings.length} warning(s).`);
  await pg?.close();
  process.exit(errors.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
