import type { Course } from "@/types/content";
import gitFoundations from "./modules/01-git-foundations";
import everydayGit from "./modules/02-everyday-git";
import branchingAndMerging from "./modules/03-branching-and-merging";
import rewritingHistory from "./modules/04-rewriting-history";
import undoingChanges from "./modules/05-undoing-changes";
import collaborationOnGitHub from "./modules/06-collaboration-on-github";
import advancedGit from "./modules/07-advanced-git";

// Modules are imported in order. Each module lives in ./modules/NN-<slug>.ts
// and default-exports a `Module`.

const course: Course = {
  slug: "git",
  title: "Git and GitHub",
  shortTitle: "Git",
  icon: "git-branch",
  category: "tools",
  tagline: "Version control internals, branching, rewriting history and collaboration.",
  description: "Git is a distributed version control system that stores your project as a graph of snapshots. Understanding that graph makes merges, rebases and recovery straightforward.",
  prerequisites: [],
  objectives: [
      "Explain Git's object model: blobs, trees, commits and refs",
      "Use the working tree, index and repository confidently",
      "Branch, merge, rebase and resolve conflicts",
      "Undo safely with reset, revert, restore and reflog",
      "Collaborate with pull requests, reviews and GitHub Actions",
      "Debug history with bisect and blame, and scale repositories with hooks, LFS and sparse-checkout"
  ],
  introduction: "A visual branching playground lets you run commit, branch, checkout, merge and rebase and watch the commit graph change.",
  applications: ["Every software team","Open-source collaboration","Infrastructure and documentation versioning"],
  modules: [gitFoundations, everydayGit, branchingAndMerging, rewritingHistory, undoingChanges, collaborationOnGitHub, advancedGit],
  projects: ["personal-portfolio"],
  references: [{"label":"Pro Git","url":"https://git-scm.com/book/en/v2"},{"label":"GitHub Docs","url":"https://docs.github.com/"}],
};

export default course;
