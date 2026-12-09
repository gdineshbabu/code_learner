/**
 * Course content schema.
 *
 * Hierarchy: Course → Module → Lesson (a "topic") → Subtopic.
 *
 * All prose fields typed as `Md` are rendered with the built-in Markdown
 * renderer (see `src/components/content/markdown.tsx`). Supported syntax:
 *   - paragraphs, `### headings` (h3/h4 only), **bold**, *italic*, `inline code`, [links](url)
 *   - bullet lists (`- `) and numbered lists (`1. `)
 *   - fenced code blocks with a language: ```js / ```ts / ```sql / ```bash ...
 *   - callouts: a paragraph starting with `> [!NOTE]`, `> [!TIP]`, `> [!WARNING]`, `> [!INFO]`
 *   - GitHub-style pipe tables
 *
 * Course content is pure data: no React, no imports from components.
 */

export type Md = string;

export type Level = "beginner" | "intermediate" | "advanced" | "expert";
export type Difficulty = "easy" | "medium" | "hard" | "expert";

/** Languages the static highlighter understands. */
export type CodeLanguage =
  | "javascript"
  | "typescript"
  | "jsx"
  | "tsx"
  | "json"
  | "html"
  | "css"
  | "sql"
  | "python"
  | "bash"
  | "yaml"
  | "dockerfile"
  | "graphql"
  | "text";

/** Languages that can be executed in the in-browser sandbox. */
export type RunnableLanguage = "javascript" | "typescript" | "sql";

export interface CodeSnippet {
  language: CodeLanguage;
  code: string;
  /** Optional file name shown in the code block header. */
  filename?: string;
  /**
   * If true and the language is runnable, the snippet is rendered in an
   * editable playground with a Run button.
   */
  runnable?: boolean;
}

export type ExampleLevel = "basic" | "intermediate" | "advanced" | "real-world";

export interface CodeExample extends CodeSnippet {
  id: string;
  title: string;
  level: ExampleLevel;
  /** What the example demonstrates and how to read it. */
  explanation: Md;
  /** Expected console output for runnable examples (shown after running). */
  expectedOutput?: string;
}

/** Ids of interactive visualizations registered in `src/components/visualizations/registry.ts`. */
export type VisualizationId =
  // JavaScript
  | "js-event-loop"
  | "js-call-stack"
  | "js-closure"
  | "js-hoisting"
  | "js-promise"
  | "js-prototype-chain"
  | "js-scope-chain"
  | "js-array-methods"
  | "js-reference-vs-value"
  | "js-debounce-throttle"
  | "js-event-propagation"
  // React
  | "react-render-tree"
  | "react-state-updates"
  | "react-props-flow"
  | "react-use-effect"
  | "react-reconciliation"
  | "react-context"
  | "react-memo-compare"
  | "react-stale-closure"
  // Next.js
  | "next-request-lifecycle"
  | "next-rendering-strategies"
  | "next-server-client"
  | "next-caching"
  | "next-streaming"
  // Node / backend
  | "node-event-loop"
  | "node-middleware-pipeline"
  | "node-streams"
  | "http-request-lifecycle"
  | "nest-request-pipeline"
  // CSS / HTML
  | "css-box-model"
  | "css-flexbox"
  | "css-grid"
  | "css-positioning"
  | "css-animation"
  | "css-specificity"
  | "html-dom-tree"
  // Data & algorithms
  | "dsa-big-o"
  | "dsa-sorting"
  | "dsa-binary-search"
  | "dsa-bst"
  | "dsa-graph-traversal"
  | "dsa-linked-list"
  | "dsa-stack-queue"
  | "dsa-hash-table"
  | "dsa-sliding-window"
  // Databases
  | "sql-joins"
  | "db-index-btree"
  | "db-transactions"
  | "redis-cache-aside"
  // System design & cloud
  | "sd-load-balancer"
  | "sd-caching"
  | "sd-consistent-hashing"
  | "sd-cap-theorem"
  | "sd-message-queue"
  | "sd-rate-limiter"
  | "aws-vpc"
  | "aws-serverless"
  | "aws-architecture"
  // DevOps
  | "git-graph"
  | "docker-layers"
  | "k8s-cluster"
  | "cicd-pipeline"
  // AI
  | "ai-tokenizer"
  | "ai-embeddings"
  | "ai-rag-pipeline"
  | "ai-attention"
  | "ai-sampling";

export interface VisualizationRef {
  id: VisualizationId;
  /** Explains what to look for while interacting with the visualization. */
  caption: Md;
}

export interface Subtopic {
  title: string;
  body: Md;
  code?: CodeSnippet;
}

export interface CommonMistake {
  title: string;
  explanation: Md;
  /** Code showing the mistake. */
  wrong?: CodeSnippet;
  /** Code showing the fix. */
  right?: CodeSnippet;
}

export interface InterviewQuestion {
  question: string;
  answer: Md;
  level?: Level;
}

/* ----------------------------- Exercises ----------------------------- */

/**
 * A test case for a code exercise.
 *
 * - javascript / typescript: `call` is an expression evaluated after the
 *   learner's code, e.g. `sum([1, 2, 3])`. `expected` is a JSON-serialisable
 *   value compared with deep equality.
 * - sql: `call` is unused; the learner's query result rows are compared with
 *   `expected` (an array of row objects). Set `orderMatters` when ORDER BY is required.
 */
export interface TestCase {
  description: string;
  call?: string;
  expected: unknown;
  orderMatters?: boolean;
  /** Hidden tests do not reveal their input/expected values until passed. */
  hidden?: boolean;
}

export interface BaseExercise {
  id: string;
  title: string;
  difficulty: Difficulty;
  prompt: Md;
  requirements: string[];
  /** Example input, described in prose or code. */
  input?: string;
  /** Example expected output. */
  expectedOutput?: string;
  /** Progressive hints, revealed one at a time. */
  hints: string[];
  solution: string;
  /** Why the solution works. */
  explanation: Md;
}

export interface CodeExercise extends BaseExercise {
  kind: "code";
  language: RunnableLanguage;
  starter: string;
  tests: TestCase[];
}

/**
 * For topics where in-browser execution is not possible (Python, shell,
 * YAML, architecture, design). The learner writes an answer and compares
 * it against a checklist and the reference solution.
 */
export interface SelfCheckExercise extends BaseExercise {
  kind: "self-check";
  language: CodeLanguage;
  starter?: string;
  /** Concrete, verifiable criteria the learner checks off. */
  checklist: string[];
}

export type Exercise = CodeExercise | SelfCheckExercise;

/* ------------------------------ Quizzes ------------------------------ */

export type QuestionCategory =
  | "concept"
  | "output"
  | "bug"
  | "completion"
  | "scenario";

interface BaseQuestion {
  id: string;
  category: QuestionCategory;
  difficulty: Difficulty;
  prompt: Md;
  code?: CodeSnippet;
  /** Explanation shown after answering (covers why the right answer is right). */
  explanation: Md;
}

export interface SingleChoiceQuestion extends BaseQuestion {
  format: "single";
  options: string[];
  answer: number;
  /** Optional per-option explanation of why a wrong option is wrong. */
  optionNotes?: (string | null)[];
}

export interface MultipleChoiceQuestion extends BaseQuestion {
  format: "multiple";
  options: string[];
  answers: number[];
  optionNotes?: (string | null)[];
}

export interface TrueFalseQuestion extends BaseQuestion {
  format: "boolean";
  answer: boolean;
}

/** Short free-text answer; compared case-insensitively, whitespace-normalised. */
export interface TextQuestion extends BaseQuestion {
  format: "text";
  accepted: string[];
}

export type QuizQuestion =
  | SingleChoiceQuestion
  | MultipleChoiceQuestion
  | TrueFalseQuestion
  | TextQuestion;

/* ----------------------------- Flashcards ---------------------------- */

export type FlashcardKind =
  | "definition"
  | "concept"
  | "interview"
  | "syntax"
  | "mistake";

export interface Flashcard {
  id: string;
  kind: FlashcardKind;
  front: Md;
  back: Md;
}

/* ------------------------------ Lessons ------------------------------ */

export interface Reference {
  label: string;
  url: string;
}

/**
 * A lesson ("topic"). It follows the 13-part lesson structure:
 * what → why → how → syntax → examples → visual → internals → mistakes →
 * best practices → interview → practice → knowledge check → summary.
 */
export interface Lesson {
  slug: string;
  title: string;
  level: Level;
  /** Estimated reading + practice time in minutes. */
  minutes: number;
  /** One-sentence description for cards and search. */
  summary: string;
  objectives: string[];
  keyConcepts: string[];

  /** 1. What is it? */
  what: Md;
  /** 2. Why do we need it? */
  why: Md;
  /** 3. How does it work? */
  how: Md;
  /** Detailed subtopics covered by this lesson. */
  subtopics: Subtopic[];
  /** 4. Syntax and structure. */
  syntax?: { body?: Md; code: CodeSnippet };
  /** 5. Code examples (basic → real-world). */
  examples: CodeExample[];
  /** 6. Visual explanation. */
  visualization?: VisualizationRef;
  /** 7. Internal working. */
  internals: Md;
  /** 8. Common mistakes. */
  mistakes: CommonMistake[];
  /** 9. Best practices. */
  bestPractices: Md[];
  /** 10. Interview questions. */
  interview: InterviewQuestion[];
  /** 11. Practice tasks. */
  exercises: Exercise[];
  /** 12. Knowledge check. */
  quiz: QuizQuestion[];
  /** 13. Summary / revision notes. */
  recap: Md[];

  flashcards: Flashcard[];
  references?: Reference[];
}

/* ------------------------------ Modules ------------------------------ */

export interface Assignment {
  title: string;
  brief: Md;
  requirements: string[];
  acceptanceCriteria: string[];
  stretchGoals?: string[];
}

export interface Module {
  slug: string;
  title: string;
  level: Level;
  introduction: Md;
  objectives: string[];
  lessons: Lesson[];
  /** Module-level quiz (in addition to per-lesson knowledge checks). */
  quiz: QuizQuestion[];
  assignment: Assignment;
  summary: Md[];
}

/* ------------------------------ Courses ------------------------------ */

export type CourseCategory =
  | "languages"
  | "frontend"
  | "backend"
  | "databases"
  | "cs-fundamentals"
  | "architecture"
  | "cloud-devops"
  | "ai"
  | "tools";

export interface Course {
  slug: string;
  title: string;
  shortTitle: string;
  /** Lucide icon name, see `src/components/common/course-icon.tsx`. */
  icon: CourseIconName;
  category: CourseCategory;
  tagline: string;
  description: Md;
  /** Course slugs (or free text) the learner should know first. */
  prerequisites: string[];
  objectives: string[];
  /** Who this course is for and how it is organised. */
  introduction: Md;
  /** Real-world uses of the technology. */
  applications: string[];
  modules: Module[];
  /** Slugs from the project library. */
  projects: string[];
  references: Reference[];
}

export type CourseIconName =
  | "braces"
  | "file-type"
  | "file-code"
  | "palette"
  | "atom"
  | "layers"
  | "server"
  | "route"
  | "boxes"
  | "network"
  | "share-2"
  | "database"
  | "table"
  | "zap"
  | "git-branch"
  | "binary"
  | "workflow"
  | "cloud"
  | "container"
  | "ship"
  | "infinity"
  | "terminal"
  | "brain"
  | "code"
  | "graduation-cap";

/* ------------------------------ Projects ----------------------------- */

export interface Project {
  slug: string;
  title: string;
  difficulty: Difficulty;
  tier: "beginner" | "intermediate" | "advanced" | "expert";
  summary: string;
  description: Md;
  technologies: string[];
  /** Course slugs this project exercises. */
  courses: string[];
  objectives: string[];
  features: string[];
  steps: { title: string; detail: Md }[];
  starter: Md;
  acceptanceCriteria: string[];
  testing: string[];
  architecture: Md;
  challenges: string[];
  estimatedHours: number;
}

/* --------------------------- Learning paths --------------------------- */

export interface PathMilestone {
  title: string;
  description: string;
  courses: string[];
}

export interface LearningPath {
  slug: string;
  title: string;
  description: string;
  icon: CourseIconName;
  courses: string[];
  milestones: PathMilestone[];
  projects: string[];
}
