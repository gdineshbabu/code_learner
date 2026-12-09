import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 10: reset, revert, restore                                          */
/* -------------------------------------------------------------------------- */

const resetRevertRestore: Lesson = {
  slug: "reset-revert-restore",
  title: "Undoing Changes: reset (soft, mixed, hard), revert and restore",
  level: "intermediate",
  minutes: 40,
  summary: "Choose the right undo tool: restore for files, reset for moving branches and the index, revert for safely undoing published commits.",
  objectives: [
    "Explain exactly which of HEAD, index and working directory each reset mode changes",
    "Use `git restore` to discard or unstage file changes, including from other commits",
    "Undo published commits (including merges) safely with `git revert`",
    "Pick the right undo command for a given situation",
  ],
  keyConcepts: ["git reset --soft", "git reset --mixed", "git reset --hard", "git restore", "--source", "git revert", "revert -m 1", "ORIG_HEAD"],

  what: `Git has three main "undo" commands, each operating on different things:

- **\`git restore\`** changes **files** in the working directory and/or index. It never moves branches. Use it to discard edits or unstage.
- **\`git reset <commit>\`** **moves the current branch** (and HEAD) to another commit, and depending on the mode also overwrites the index (\`--mixed\`, the default) and the working directory (\`--hard\`). It rewrites history from the branch's point of view.
- **\`git revert <commit>\`** **adds a new commit** that applies the inverse of an earlier commit's change. History is preserved, so it is safe on shared branches.`,

  why: `"How do I undo X?" is the most common Git question, and the wrong answer can destroy work or break teammates' clones:

- \`reset --hard\` on uncommitted changes deletes them permanently (they were never in a commit).
- \`reset\` on a pushed branch forces everyone else to recover from rewritten history.
- \`revert\` on a merge without understanding \`-m\` can undo the wrong side.

Knowing precisely which of the three trees each command touches lets you undo anything with confidence, including undoing the undo.`,

  how: `**Reset** performs up to three steps, stopping according to the mode:

1. **Move the branch** HEAD points to so it points at \`<commit>\` (\`--soft\` stops here).
2. **Make the index match** \`<commit>\`'s tree (\`--mixed\`, the default, stops here).
3. **Make the working directory match** the index (\`--hard\`).

| Mode | Branch/HEAD | Index | Working dir | Typical use |
|---|---|---|---|---|
| \`--soft\` | moved | unchanged | unchanged | squash last N commits into one |
| \`--mixed\` | moved | reset | unchanged | un-commit and un-stage, keep edits |
| \`--hard\` | moved | reset | reset | throw everything away |

With a **path** (\`git reset <commit> -- file\`) reset skips step 1 and only updates that file's index entry: this is the old way to unstage, now \`git restore --staged\`.

**Revert** computes the change \`commit → parent\` (the inverse diff), three-way merges it onto HEAD (base = the commit, theirs = its parent) and records a new commit "Revert "…"" referencing the original id.`,

  subtopics: [
    {
      title: "git restore: files only",
      body: `\`git restore\` (Git 2.23+) copies file content between trees without moving any branch:

- \`git restore <path>\`: index → working dir (discard unstaged edits). **Destructive**: the discarded edits were never committed.
- \`git restore --staged <path>\`: HEAD → index (unstage; working dir untouched).
- \`git restore --staged --worktree <path>\`: HEAD → index and working dir.
- \`git restore --source=<commit> <path>\`: take the file from any commit (e.g. \`--source=HEAD~3\`, \`--source=main\`).
- \`git restore -p <path>\`: interactively discard hunks.

To remove **untracked** files, use \`git clean\` (\`-n\` dry run first, \`-f\` to force, \`-d\` for directories, \`-x\` to include ignored files).`,
      code: {
        language: "bash",
        code: `$ git status -s
MM src/cart.js
 M src/api.js
$ git restore --staged src/cart.js      # unstage (keep edits)
$ git restore src/api.js                # discard edits in api.js
$ git restore --source=v2.3.0 -- src/pricing.js   # bring back the old version
$ git clean -nd
Would remove tmp/
Would remove debug.log`,
      },
    },
    {
      title: "git reset: moving the branch",
      body: `Common recipes:

- **Undo the last commit, keep changes staged**: \`git reset --soft HEAD~1\`
- **Undo the last commit, keep changes unstaged**: \`git reset HEAD~1\` (mixed)
- **Squash the last 3 commits**: \`git reset --soft HEAD~3 && git commit\`
- **Throw away local commits and changes to match the remote**: \`git reset --hard origin/main\`
- **Undo a reset/merge/rebase**: \`git reset --hard ORIG_HEAD\` (or a reflog entry)

\`--keep\` is a safer alternative to \`--hard\`: it moves the branch and updates files but aborts if a file with local changes would be overwritten.`,
      code: {
        language: "bash",
        code: `$ git log --oneline -3
c3c3c3c (HEAD -> main) wip 3
b2b2b2b wip 2
a1a1a1a feat: base
$ git reset --soft HEAD~2
$ git status -s
M  src/search.js
$ git commit -m "feat(search): add ranking"
[main d4d4d4d] feat(search): add ranking`,
      },
    },
    {
      title: "git revert: undoing published commits",
      body: `\`git revert <commit>\` is the only undo that is safe on shared branches, because it **adds** history instead of removing it. You can revert several commits (\`git revert A..B\`), or use \`--no-commit\` to combine reverts into one commit.

**Reverting a merge** requires \`-m <parent>\` to say which parent is the mainline: \`git revert -m 1 <merge>\` undoes everything the merged branch brought in, relative to the first parent.

> [!WARNING]
> After reverting a merge, Git still considers that branch's commits merged. If you later fix the branch and merge it again, only the *new* commits come in. To bring back the original changes you must **revert the revert** first.`,
      code: {
        language: "bash",
        code: `$ git revert 7e8f9a0
[main 8f9a0b1] Revert "fix(api): retry on 503"
 1 file changed, 2 insertions(+), 12 deletions(-)
$ git log -1 --format=%B
Revert "fix(api): retry on 503"

This reverts commit 7e8f9a0c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a.

$ git revert -m 1 d4e5f6a          # undo a merged pull request
[main 0c1d2e3] Revert "Merge pull request #91 from acme/feature/search"`,
      },
    },
    {
      title: "Choosing the right undo",
      body: `| Situation | Command |
|---|---|
| Discard unstaged edits to a file | \`git restore <file>\` |
| Unstage a file | \`git restore --staged <file>\` |
| Fix the last commit (not pushed) | \`git commit --amend\` |
| Undo last commit(s), keep the work (not pushed) | \`git reset --soft HEAD~n\` or \`git reset HEAD~n\` |
| Throw away local commits and changes | \`git reset --hard <commit>\` (check \`git status\` first!) |
| Undo a commit that is already pushed/shared | \`git revert <commit>\` |
| Undo a merged PR | \`git revert -m 1 <merge-commit>\` |
| Undo any of the above | \`git reflog\` + \`git reset --hard <entry>\` (next lesson) |`,
    },
  ],

  syntax: {
    code: {
      language: "bash",
      code: `git restore [--source=<rev>] [--staged] [--worktree] [-p] <pathspec>…
git clean -n | -f [-d] [-x]
git reset [--soft | --mixed | --hard | --keep] [<commit>]
git reset [<commit>] -- <path>          # index-only, per path
git revert [--no-commit] [-m <parent>] <commit>…
git revert --continue | --abort`,
    },
  },

  examples: [
    {
      id: "reset-modes-model",
      title: "The three reset modes on the three trees",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const commits = { C1: "v1", C2: "v2", C3: "v3" };
const start = () => ({ branch: "C3", index: "v3+staged", workdir: "v3+staged+edits" });

function reset(state, mode, target) {
  const s = { ...state, branch: target };                // 1. move branch (all modes)
  if (mode === "mixed" || mode === "hard") s.index = commits[target];  // 2. index
  if (mode === "hard") s.workdir = commits[target];      // 3. working directory
  return s;
}

for (const mode of ["soft", "mixed", "hard"]) {
  console.log(mode.padEnd(5), reset(start(), mode, "C1"));
}`,
      expectedOutput: `soft  { branch: 'C1', index: 'v3+staged', workdir: 'v3+staged+edits' }
mixed { branch: 'C1', index: 'v1', workdir: 'v3+staged+edits' }
hard  { branch: 'C1', index: 'v1', workdir: 'v1' }`,
      explanation: "Each mode does one more step than the previous one. `--soft` keeps everything you had staged (now showing as staged changes relative to C1), `--mixed` keeps your files but unstages them, and `--hard` makes everything match C1, discarding the staged and unstaged work, which is unrecoverable if it was never committed.",
    },
    {
      id: "revert-model",
      title: "Revert applies the inverse change",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// A commit changed retries 1 -> 3. Later commits changed timeout.
const parent = { retries: 1, timeout: 30 };
const bad = { retries: 3, timeout: 30 };
const head = { retries: 3, timeout: 45 };   // current state after more work

function revert(parent, commit, current) {
  const result = { ...current };
  for (const k of Object.keys({ ...parent, ...commit })) {
    if (parent[k] === commit[k]) continue;           // not touched by the commit
    if (current[k] === commit[k]) result[k] = parent[k];
    else return { conflict: k };
  }
  return result;
}

console.log(revert(parent, bad, head));
console.log(revert(parent, bad, { retries: 5, timeout: 45 }));`,
      expectedOutput: `{ retries: 1, timeout: 45 }
{ conflict: 'retries' }`,
      explanation: "Revert undoes only what that commit changed (`retries`) and keeps later work (`timeout: 45`). If a later commit modified the same value, the inverse change no longer applies cleanly and Git reports a conflict, the same three-way logic as cherry-pick but in reverse.",
    },
    {
      id: "revert-merge",
      title: "Reverting a merged pull request (and bringing it back)",
      level: "advanced",
      language: "bash",
      code: `$ git log --oneline --first-parent -3
d4e5f6a Merge pull request #91 from acme/feature/search
2a3b4c5 fix(cart): round totals
7e8f9a0 fix(api): retry on 503
$ git revert -m 1 d4e5f6a
[main 0c1d2e3] Revert "Merge pull request #91 from acme/feature/search"
$ git push

# ...later, the search bug is fixed on the branch and you want it back:
$ git revert 0c1d2e3                 # revert the revert: restores the original changes
$ git merge feature/search           # brings in only the new fix commits`,
      explanation: "`-m 1` treats the first parent (main before the merge) as the mainline, so the revert removes exactly what the feature brought in. Because the original feature commits remain \"merged\" in history, re-merging alone would not restore them: you revert the revert first.",
    },
    {
      id: "undo-decisions",
      title: "Real-world: undoing safely under pressure",
      level: "real-world",
      language: "bash",
      code: `# Production is broken by the last deploy (commit a9b8c7d on main, already pushed).
$ git switch main && git pull --ff-only
$ git revert a9b8c7d --no-edit
$ git push                            # CI deploys the revert: service restored

# Meanwhile, locally you committed two experiments on main by mistake (not pushed):
$ git status -sb
## main...origin/main [ahead 2]
$ git branch experiments              # keep them somewhere first
$ git reset --hard origin/main        # local main matches the remote again
$ git switch experiments`,
      explanation: "Published history is fixed forward with `revert`; private history can be rewritten with `reset`. Creating a branch before a hard reset is a cheap insurance policy: the commits stay reachable and nothing depends on the reflog.",
    },
  ],

  internals: `### What reset really writes

- Step 1 is \`git update-ref HEAD <commit>\` through the symbolic ref (so the *branch* moves) plus a reflog entry \`reset: moving to <rev>\`. The previous tip is saved in \`ORIG_HEAD\`.
- Step 2 is \`git read-tree <commit>\`: rebuilding the index from the commit's tree.
- Step 3 is a checkout of the index into the working directory, overwriting tracked files. Untracked files are **not** removed by \`reset --hard\`; that is \`git clean\`'s job.

### Why --hard loses data

Committed work is never lost by reset: it is still in the object database and in the reflog. But uncommitted **working-directory** edits were never written as objects, so \`reset --hard\` deletes them for good. Staged content *was* written as blobs by \`git add\`, so \`git fsck --lost-found\` can sometimes recover it, without file names.

### Revert of a merge

A merge has two parents, so "the change this commit introduced" is ambiguous: relative to parent 1 it is the feature, relative to parent 2 it is everything main gained. \`-m N\` picks parent N as the base for the inverse diff.

### restore vs checkout vs reset (paths)

\`git restore --staged f\` = \`git reset -- f\` = old \`git reset HEAD f\`. \`git restore f\` = old \`git checkout -- f\`. \`git restore --source=X --staged --worktree f\` = old \`git checkout X -- f\`.`,

  mistakes: [
    {
      title: "`git reset --hard` with uncommitted work you wanted",
      explanation: "Working-directory changes that were never committed or staged cannot be recovered after a hard reset. Check `git status` and stash or commit first, or use `--keep`.",
      wrong: { language: "bash", code: `git reset --hard HEAD~1   # also wipes today's uncommitted edits` },
      right: { language: "bash", code: `git stash push -u -m "safety"\ngit reset --hard HEAD~1\n# or: git reset --keep HEAD~1` },
    },
    {
      title: "Resetting a pushed branch",
      explanation: "Moving a shared branch backwards and force-pushing removes commits from everyone's history. Use `git revert` on shared branches.",
      wrong: { language: "bash", code: `git reset --hard HEAD~1 && git push --force   # on main` },
      right: { language: "bash", code: `git revert HEAD && git push` },
    },
    {
      title: "Re-merging a branch after reverting its merge",
      explanation: "After `git revert -m 1 <merge>`, merging the same branch again does not restore its original changes because they are already part of history. Revert the revert first.",
    },
  ],

  bestPractices: [
    "Use `restore` for files, `reset` for local history, `revert` for shared history.",
    "Run `git status` before any `--hard` operation, and prefer `--keep` when unsure.",
    "Create a safety branch (`git branch backup`) before destructive operations on important work.",
    "Use `git clean -n` (dry run) before `git clean -f`.",
    "Document the reason in revert commit messages (the default body references the reverted commit; add *why*).",
  ],

  interview: [
    {
      question: "Explain the difference between `git reset --soft`, `--mixed` and `--hard`.",
      answer: "All three move the current branch to the target commit. `--soft` stops there (index and working directory unchanged, so the undone commits' changes appear staged). `--mixed` (default) also resets the index to the target (changes appear unstaged). `--hard` also resets the working directory, discarding all uncommitted changes.",
      level: "intermediate",
    },
    {
      question: "When would you use revert instead of reset?",
      answer: "When the commit has been pushed or shared. Revert adds a new commit that undoes the change, so other people's history stays valid. Reset rewrites the branch and would require a force push that breaks collaborators' clones.",
      level: "beginner",
    },
    {
      question: "How do you revert a merge commit, and what is the gotcha?",
      answer: "`git revert -m 1 <merge>` undoes the changes the merge introduced relative to the first parent. Afterwards Git still considers the branch's commits merged, so re-merging the branch later will not reintroduce them; you must revert the revert commit first.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "reset-modes",
      title: "Apply reset modes to the three trees",
      difficulty: "medium",
      language: "javascript",
      prompt: `\`commits\` maps commit ids to snapshots (objects of path → content). \`state = { head, index, workdir }\` where \`head\` is a commit id and \`index\`/\`workdir\` are snapshots.

Implement \`reset(commits, state, mode, target)\` returning a **new** state (do not mutate the input) for \`mode\` in \`"soft" | "mixed" | "hard"\`. Snapshots in the result must be copies, not shared references to \`commits[target]\`. Throw an \`Error\` for an unknown mode or target.`,
      requirements: ["soft moves only head", "mixed also resets index", "hard also resets workdir", "Do not mutate inputs; copy snapshots"],
      starter: `function reset(commits, state, mode, target) {
  state.head = target;
  return state;
}
`,
      hints: [
        "Start from `{ head: target, index: { ...state.index }, workdir: { ...state.workdir } }`.",
        "For mixed and hard, set `index` to `{ ...commits[target] }`; for hard, also `workdir`.",
        "Validate with `if (!(target in commits)) throw new Error(...)`.",
      ],
      tests: [
        { description: "soft keeps index and workdir", call: `reset({ C1: { a: "1" }, C2: { a: "2" } }, { head: "C2", index: { a: "3" }, workdir: { a: "4" } }, "soft", "C1")`, expected: { head: "C1", index: { a: "3" }, workdir: { a: "4" } } },
        { description: "mixed resets index", call: `reset({ C1: { a: "1" }, C2: { a: "2" } }, { head: "C2", index: { a: "3" }, workdir: { a: "4" } }, "mixed", "C1")`, expected: { head: "C1", index: { a: "1" }, workdir: { a: "4" } } },
        { description: "hard resets everything", call: `reset({ C1: { a: "1" }, C2: { a: "2" } }, { head: "C2", index: { a: "3" }, workdir: { a: "4", b: "new" } }, "hard", "C1")`, expected: { head: "C1", index: { a: "1" }, workdir: { a: "1" } } },
        { description: "input not mutated", call: `(() => { const s = { head: "C2", index: { a: "2" }, workdir: { a: "2" } }; reset({ C1: { a: "1" }, C2: { a: "2" } }, s, "hard", "C1"); return s.head; })()`, expected: "C2" },
        { description: "result snapshot is a copy", call: `(() => { const c = { C1: { a: "1" } }; const r = reset(c, { head: "C1", index: {}, workdir: {} }, "hard", "C1"); r.workdir.a = "x"; return c.C1.a; })()`, expected: "1", hidden: true },
        { description: "unknown mode throws", call: `(() => { try { reset({ C1: {} }, { head: "C1", index: {}, workdir: {} }, "medium", "C1"); return "ok"; } catch (e) { return "error"; } })()`, expected: "error", hidden: true },
      ],
      solution: `function reset(commits, state, mode, target) {
  if (!(target in commits)) throw new Error("unknown revision " + target);
  if (!["soft", "mixed", "hard"].includes(mode)) throw new Error("unknown mode " + mode);
  const next = { head: target, index: { ...state.index }, workdir: { ...state.workdir } };
  if (mode === "mixed" || mode === "hard") next.index = { ...commits[target] };
  if (mode === "hard") next.workdir = { ...commits[target] };
  return next;
}`,
      explanation: "Each reset mode is a strict superset of the previous one: move HEAD's branch, then the index, then the working tree. Note the hard reset in test 3 dropped the untracked-looking `b` only because our model treats the working directory as a plain snapshot; real `reset --hard` leaves untracked files alone (that is `git clean`).",
    },
    {
      kind: "code",
      id: "restore-sim",
      title: "Implement git restore",
      difficulty: "medium",
      language: "javascript",
      prompt: `Using the same model plus \`commits\`, implement \`restore(commits, state, path, opts)\` where \`opts = { staged?: boolean, worktree?: boolean, source?: string }\`:

- If neither flag is given, \`worktree\` defaults to \`true\`.
- The default source is the **index** when only \`worktree\` is restored, and **HEAD** when \`staged\` is set. An explicit \`source\` (a commit id) overrides both.
- Copy the path's content from the source into each selected tree. If the source does not contain the path, **delete** the path from the selected trees.
- Never change \`head\`. Return a new state.`,
      requirements: ["Default to --worktree", "Default source depends on --staged", "--source overrides", "Missing in source means delete"],
      starter: `function restore(commits, state, path, opts = {}) {
  return state;
}
`,
      hints: [
        "Compute `const staged = !!opts.staged; const worktree = opts.worktree ?? !staged;`.",
        "Source snapshot: `opts.source ? commits[opts.source] : staged ? commits[state.head] : state.index`.",
        "Write a helper `put(tree)` that copies the tree and sets or deletes `path`.",
      ],
      tests: [
        { description: "discard unstaged edits (index → workdir)", call: `restore({ H: { f: "1" } }, { head: "H", index: { f: "2" }, workdir: { f: "3" } }, "f")`, expected: { head: "H", index: { f: "2" }, workdir: { f: "2" } } },
        { description: "unstage (HEAD → index)", call: `restore({ H: { f: "1" } }, { head: "H", index: { f: "2" }, workdir: { f: "3" } }, "f", { staged: true })`, expected: { head: "H", index: { f: "1" }, workdir: { f: "3" } } },
        { description: "both trees from an older commit", call: `restore({ H: { f: "2" }, OLD: { f: "0" } }, { head: "H", index: { f: "2" }, workdir: { f: "2" } }, "f", { source: "OLD", staged: true, worktree: true })`, expected: { head: "H", index: { f: "0" }, workdir: { f: "0" } } },
        { description: "unstage a newly added file removes it from the index", call: `restore({ H: {} }, { head: "H", index: { n: "x" }, workdir: { n: "x" } }, "n", { staged: true })`, expected: { head: "H", index: {}, workdir: { n: "x" } }, hidden: true },
      ],
      solution: `function restore(commits, state, path, opts = {}) {
  const staged = !!opts.staged;
  const worktree = opts.worktree ?? !staged;
  const source = opts.source ? commits[opts.source] : staged ? commits[state.head] : state.index;
  const put = (tree) => {
    const copy = { ...tree };
    if (path in source) copy[path] = source[path];
    else delete copy[path];
    return copy;
  };
  return {
    head: state.head,
    index: staged ? put(state.index) : { ...state.index },
    workdir: worktree ? put(state.workdir) : { ...state.workdir },
  };
}`,
      explanation: "These are the documented defaults of `git restore`: without `--staged` it restores the working tree from the index; with `--staged` it restores the index from HEAD; `--source` changes where content comes from. The hidden test shows why unstaging a new file makes it untracked again.",
    },
    {
      kind: "self-check",
      id: "undo-drill",
      title: "Undo drill: one situation, one command",
      difficulty: "easy",
      language: "bash",
      prompt: "For each situation, write the single command (or short sequence) you would use, then try it in a practice repository: (1) discard edits to `a.js`; (2) unstage `b.js`; (3) undo the last two local commits but keep their changes staged; (4) undo a pushed commit `c0ffee1`; (5) undo a merged PR merge commit `d4e5f6a`; (6) restore `config.yml` as it was in tag `v1.0.0` without moving any branch.",
      requirements: ["Six answers", "Each tried in a repository", "Verify with git status / git log"],
      hints: ["Map each to restore, reset or revert first, then choose the flags.", "Only (4) and (5) involve shared history."],
      checklist: [
        "(1) `git restore a.js`",
        "(2) `git restore --staged b.js`",
        "(3) `git reset --soft HEAD~2`",
        "(4) `git revert c0ffee1`",
        "(5) `git revert -m 1 d4e5f6a`",
        "(6) `git restore --source=v1.0.0 config.yml` (add `--staged --worktree` to also stage it)",
      ],
      solution: `git restore a.js
git restore --staged b.js
git reset --soft HEAD~2
git revert c0ffee1
git revert -m 1 d4e5f6a
git restore --source=v1.0.0 --staged --worktree config.yml`,
      explanation: "Files → restore; local commits → reset; shared commits → revert. Internalising that mapping prevents almost every Git disaster.",
    },
  ],

  quiz: [
    {
      id: "q-mixed-default",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is the default mode of `git reset <commit>`?",
      options: ["--soft", "--mixed", "--hard", "--keep"],
      answer: 1,
      explanation: "Without a flag, reset moves the branch and resets the index but leaves the working directory alone.",
    },
    {
      id: "q-soft-status",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "You run `git reset --soft HEAD~1` right after committing changes to `app.js`. What does `git status -s` show?",
      options: ["Nothing", "` M app.js`", "`M  app.js`", "`?? app.js`"],
      answer: 2,
      explanation: "The branch moved back but the index still has the committed content, so the change shows as staged (left column).",
    },
    {
      id: "q-revert-shared",
      format: "boolean",
      category: "scenario",
      difficulty: "easy",
      prompt: "To undo a commit that teammates have already pulled, `git revert` is safer than `git reset`.",
      answer: true,
      explanation: "Revert adds a new commit; reset rewrites history and would need a force push.",
    },
    {
      id: "q-hard-untracked",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "After `git reset --hard origin/main`, a stray `debug.log` (never tracked) is still in the folder. Why?",
      options: ["The reset failed", "reset --hard never touches untracked files; use git clean", "debug.log is in .gitignore so it is protected", "It will disappear on the next commit"],
      answer: 1,
      explanation: "`reset --hard` resets tracked files to match the index. Untracked files are left alone; remove them with `git clean -f` (after a dry run with `-n`).",
    },
    {
      id: "q-revert-m",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete the command to revert a merge relative to its first parent: `git revert __ 1 d4e5f6a`",
      accepted: ["-m", "--mainline"],
      explanation: "`-m 1` (`--mainline 1`) tells revert which parent is the mainline.",
    },
  ],

  recap: [
    "restore = files (workdir/index); reset = move the branch (+ index, + workdir); revert = new inverse commit.",
    "`--soft` keeps index and files, `--mixed` (default) keeps files, `--hard` discards everything uncommitted.",
    "Never reset shared branches; revert instead. Revert merges with `-m 1`.",
    "Re-merging after reverting a merge requires reverting the revert.",
    "`reset --hard` keeps untracked files; `git clean` removes them.",
  ],

  flashcards: [
    { id: "fc-reset-soft", kind: "syntax", front: "Undo the last commit but keep its changes staged?", back: "`git reset --soft HEAD~1`" },
    { id: "fc-unstage", kind: "syntax", front: "Unstage a file (modern command)?", back: "`git restore --staged <file>`" },
    { id: "fc-revert-merge", kind: "concept", front: "Undo a pushed merge commit?", back: "`git revert -m 1 <merge>`; to re-merge later, revert the revert first." },
    { id: "fc-hard-loss", kind: "mistake", front: "What does `reset --hard` permanently destroy?", back: "Uncommitted working-directory changes to tracked files (they were never stored as objects)." },
  ],

  references: [
    { label: "Pro Git: Reset Demystified", url: "https://git-scm.com/book/en/v2/Git-Tools-Reset-Demystified" },
    { label: "git-scm: git-restore", url: "https://git-scm.com/docs/git-restore" },
    { label: "git-scm: git-revert", url: "https://git-scm.com/docs/git-revert" },
    { label: "git-scm: How to revert a faulty merge", url: "https://github.com/git/git/blob/master/Documentation/howto/revert-a-faulty-merge.adoc" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 11: reflog and recovery                                             */
/* -------------------------------------------------------------------------- */

const reflogRecovery: Lesson = {
  slug: "reflog-and-recovery",
  title: "The Reflog: Recovering Lost Commits and Branches",
  level: "advanced",
  minutes: 30,
  summary: "Use the reflog and git fsck to recover from bad resets, rebases, deleted branches and dropped stashes, and understand when data is truly gone.",
  objectives: [
    "Explain what the reflog records and where it is stored",
    "Recover from a bad reset, rebase, amend or branch deletion",
    "Find dangling commits with `git fsck` when no reflog entry exists",
    "Explain reflog expiry and garbage collection timing",
  ],
  keyConcepts: ["Reflog", "HEAD@{n}", "branch@{n}", "@{-1}", "Dangling commit", "git fsck", "gc.reflogExpire", "Garbage collection"],

  what: `The **reflog** ("reference log") is a local journal of every position a ref has had. Each time HEAD or a branch moves (commit, reset, rebase, checkout, merge, amend, pull), Git appends a line recording the old id, the new id, who, when and why.

Because Git never deletes commits immediately, the reflog is a **safety net**: almost any "lost" commit can be found in it and restored by pointing a branch at it again. It is purely local: it is not pushed, not cloned, and differs per repository.`,

  why: `Everyone eventually runs \`git reset --hard\` on the wrong commit, deletes a branch they still needed, or botches an interactive rebase. Without the reflog these commits would be unreachable and invisible. With it, recovery is a two-command fix: find the old position, reset or branch to it.

Understanding the limits matters as much: uncommitted work is not in the reflog, reflog entries expire, and \`git gc\` eventually deletes unreachable objects. Knowing this tells you when to act quickly.`,

  how: `Reflogs are plain text files under \`.git/logs/\`:

- \`.git/logs/HEAD\`: every movement of HEAD (including switching branches),
- \`.git/logs/refs/heads/<branch>\`: every movement of that branch.

Each line holds \`<old-id> <new-id> <name> <email> <timestamp> <tz>\\t<message>\`. \`git reflog\` (= \`git reflog show HEAD\`) prints them newest first and names entries \`HEAD@{0}\`, \`HEAD@{1}\`, …. Any command accepting a revision accepts these names, including time-based ones such as \`main@{yesterday}\` or \`HEAD@{2.hours.ago}\`.

Reflog entries keep objects **reachable** for garbage collection. Defaults: entries pointing at commits still reachable from the ref expire after **90 days** (\`gc.reflogExpire\`); entries for commits no longer reachable from the ref expire after **30 days** (\`gc.reflogExpireUnreachable\`). After that, \`git gc\` may prune the objects (loose unreachable objects are pruned after \`gc.pruneExpire\`, default 2 weeks).`,

  subtopics: [
    {
      title: "Reading the reflog",
      body: `Entries are newest first. The message tells you what moved the ref. Use \`git log -g\` (walk reflogs) with formatting for more detail, or \`git reflog show <branch>\` for one branch's history (which survives switching).

\`@{-1}\` means "the branch checked out before the current one", which is what \`git switch -\` uses.`,
      code: {
        language: "bash",
        code: `$ git reflog -8
3e4f5a6 (HEAD -> feature/search) HEAD@{0}: rebase (finish): returning to refs/heads/feature/search
3e4f5a6 (HEAD -> feature/search) HEAD@{1}: rebase (pick): feat(search): rank by relevance
6b7c8d9 HEAD@{2}: rebase (pick): feat(search): add index builder
2a3b4c5 (origin/main, main) HEAD@{3}: rebase (start): checkout main
8b9c0d1 HEAD@{4}: commit: feat(search): rank by relevance
1d2e3f4 HEAD@{5}: commit: feat(search): add index builder
7e8f9a0 HEAD@{6}: checkout: moving from main to feature/search
7e8f9a0 HEAD@{7}: pull --ff-only: Fast-forward`,
      },
    },
    {
      title: "Recovery recipes",
      body: `- **Undo a bad reset/rebase/merge/amend**: find the entry *before* it and \`git reset --hard HEAD@{n}\` (or \`ORIG_HEAD\` right after the operation).
- **Recover a deleted branch**: \`git branch -D\` prints the tip id (\`Deleted branch x (was 4e1c2ab)\`); otherwise search the HEAD reflog for the last commit made on it, then \`git branch x <id>\`.
- **Recover a single file from a lost commit**: \`git restore --source=HEAD@{3} -- path\`.
- **Inspect before acting**: \`git show HEAD@{4}\`, \`git log --oneline HEAD@{4} -5\`, or \`git diff HEAD HEAD@{4}\`.

Tip: \`git reset --hard\` is itself recorded in the reflog, so a wrong recovery attempt is recoverable too.`,
      code: {
        language: "bash",
        code: `$ git reset --hard HEAD~3          # oops, wrong count
HEAD is now at 7e8f9a0 fix(api): retry on 503
$ git reflog -2
7e8f9a0 HEAD@{0}: reset: moving to HEAD~3
8b9c0d1 HEAD@{1}: commit: feat(search): rank by relevance
$ git reset --hard HEAD@{1}
HEAD is now at 8b9c0d1 feat(search): rank by relevance`,
      },
    },
    {
      title: "When the reflog cannot help: git fsck",
      body: `Some objects never had a reflog entry: dropped stashes (their reflog entry was the thing you dropped), commits made with plumbing, objects in a freshly cloned repository (clones start with an empty reflog), or entries that expired.

\`git fsck --lost-found\` (or \`--unreachable\`, \`--dangling\`) scans the object database for objects not reachable from any ref, index or reflog. Dangling commits can be inspected with \`git show\` and rescued with \`git branch\`. Dangling blobs (e.g. content staged then discarded) are written to \`.git/lost-found/other/\` without file names.`,
      code: {
        language: "bash",
        code: `$ git fsck --no-reflogs --unreachable | grep commit
unreachable commit 4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c
$ git show --stat 4b5c6d7
commit 4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c
Merge: 2a3b4c5 9c8b7a6
Author: Ada Lovelace <ada@example.com>
    On feature/search: search: half-done ranking
$ git stash apply 4b5c6d7      # it was a dropped stash`,
      },
    },
  ],

  syntax: {
    code: {
      language: "bash",
      code: `git reflog [show [<ref>]] [-n N]     # HEAD by default
git log -g --oneline <ref>           # walk a reflog with log formatting
git show HEAD@{n} | main@{2.days.ago} | @{-1}
git reset --hard HEAD@{n}            # go back to an earlier position
git branch <name> HEAD@{n}           # or keep it on a new branch
git fsck --lost-found | --unreachable [--no-reflogs]
git reflog expire --expire=now --all && git gc --prune=now   # purge (irreversible!)`,
    },
  },

  examples: [
    {
      id: "reflog-model",
      title: "A reflog is a journal of ref movements",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const reflog = []; // newest first
let head = null;
function move(to, why) {
  reflog.unshift({ from: head, to, why });
  head = to;
}

move("a1", "commit (initial): init");
move("b2", "commit: add cart");
move("c3", "commit: add search");
move("a1", "reset: moving to HEAD~2");          // the mistake

reflog.forEach((e, i) => console.log(\`\${e.to} HEAD@{\${i}}: \${e.why}\`));
const beforeReset = reflog.find((e) => e.why.startsWith("reset")).from;
console.log("recover with: git reset --hard", beforeReset);`,
      expectedOutput: `a1 HEAD@{0}: reset: moving to HEAD~2
c3 HEAD@{1}: commit: add search
b2 HEAD@{2}: commit: add cart
a1 HEAD@{3}: commit (initial): init
recover with: git reset --hard c3`,
      explanation: "The reset did not delete `b2` or `c3`; it only moved the pointer. Every movement, including the reset, was journaled with the previous value, so the position before the mistake (`c3`, `HEAD@{1}`) is one lookup away.",
    },
    {
      id: "recover-branch",
      title: "Recovering a force-deleted branch",
      level: "intermediate",
      language: "bash",
      code: `$ git branch -D spike/graphql
Deleted branch spike/graphql (was 1d2e3f4).
$ # ...two days later: "I needed that!"
$ git reflog | grep -m1 "spike/graphql"
9f1e2d3 HEAD@{14}: checkout: moving from spike/graphql to main
$ git reflog | sed -n '16p'
1d2e3f4 HEAD@{15}: commit: try graphql schema
$ git branch spike/graphql 1d2e3f4
$ git log --oneline -1 spike/graphql
1d2e3f4 try graphql schema`,
      explanation: "Deleting a branch also deletes *its* reflog, but HEAD's reflog remembers the commits you made while it was checked out. The entry just before \"moving from spike/graphql\" is that branch's last tip. If you still have the terminal output, the `(was 1d2e3f4)` message is even faster.",
    },
    {
      id: "undo-rebase",
      title: "Undoing a botched interactive rebase",
      level: "advanced",
      language: "bash",
      code: `$ git rebase -i origin/main        # accidentally dropped a commit
Successfully rebased and updated refs/heads/feature/search.
$ git reflog show feature/search -3
3e4f5a6 feature/search@{0}: rebase (finish): refs/heads/feature/search onto 2a3b4c5
8b9c0d1 feature/search@{1}: commit: feat(search): rank by relevance
1d2e3f4 feature/search@{2}: commit: feat(search): add index builder
$ git reset --hard feature/search@{1}     # or ORIG_HEAD, if nothing else ran since
HEAD is now at 8b9c0d1 feat(search): rank by relevance`,
      explanation: "The *branch* reflog has a single entry for the whole rebase, which makes the pre-rebase tip easy to spot (`@{1}`). The HEAD reflog has one entry per picked commit, which is noisier but useful for recovering intermediate states.",
    },
    {
      id: "secrets-purge",
      title: "Real-world: when you WANT data gone",
      level: "real-world",
      language: "bash",
      code: `# A secret was committed and then removed from history with git filter-repo.
# The old commits are still in reflogs and the object store locally:
$ git reflog expire --expire=now --all
$ git gc --prune=now --aggressive
$ git count-objects -v | grep -E "count|size-pack"
count: 0
size-pack: 812

# On GitHub, rewritten history also requires a force push, contacting support
# to purge cached views, and above all: ROTATE THE SECRET. Assume it leaked.`,
      explanation: "The same safety net that saves you also keeps sensitive data around. Purging requires expiring reflogs and pruning, on every clone. Because forks, caches and other clones may still have it, rotating the credential is the only real fix.",
    },
  ],

  internals: `### File format

\`\`\`text
.git/logs/refs/heads/main:
7e8f9a0... 2a3b4c5... Ada Lovelace <ada@example.com> 1733650000 +0000	commit: fix(cart): round totals
2a3b4c5... 7e8f9a0... Ada Lovelace <ada@example.com> 1733650300 +0000	reset: moving to HEAD~1
\`\`\`

Old and new ids, identity, Unix timestamp, timezone, a tab, then the message. \`HEAD@{n}\` counts lines from the end; \`HEAD@{<date>}\` finds the entry in effect at that time.

### Reachability and gc

\`git gc\` treats reflog entries as roots, alongside refs and the index. An object is deleted only when it is unreachable from **all** roots and older than the prune expiry. That is why recovering soon is reliable and recovering months later is not. \`git gc\` runs automatically (\`gc.auto\`) after some commands, so expiry is not purely calendar-based.

### What is never recoverable

- Working-directory changes that were never staged or committed.
- Objects after their reflog entries expired and \`gc\` pruned them.
- Anything only in another person's clone: reflogs are local; the server does not store yours.

> [!TIP]
> \`core.logAllRefUpdates\` is true by default in non-bare repositories. Bare repositories (typical on servers) do not keep reflogs unless you enable it.`,

  mistakes: [
    {
      title: "Panicking and making things worse",
      explanation: "Running more destructive commands (another reset, `gc`, re-cloning) after a mistake can hide or destroy the evidence. Stop, run `git reflog`, and read it before acting.",
    },
    {
      title: "Expecting the reflog to contain uncommitted work",
      explanation: "The reflog tracks ref movements, which only involve commits. Commit or stash early (even WIP commits on a branch) so the safety net applies to your work.",
      wrong: { language: "bash", code: `# hours of edits, never committed\ngit reset --hard   # gone; reflog cannot help` },
      right: { language: "bash", code: `git commit -am "wip: checkpoint"   # now recoverable from the reflog\ngit reset --hard HEAD~1            # still recoverable` },
    },
    {
      title: "Looking for your reflog on the server or a fresh clone",
      explanation: "Reflogs are per repository and never transferred. A fresh clone has none of your history of ref movements, so recover in the original clone.",
    },
  ],

  bestPractices: [
    "After any surprising result, run `git reflog` before anything else.",
    "Prefer `git branch rescue <id>` over an immediate `reset --hard`: it preserves both states.",
    "Commit early and often on branches so the reflog protects your work.",
    "Use the branch-specific reflog (`git reflog show <branch>`) to see one entry per rebase.",
    "Treat purge operations (`reflog expire --expire=now`, `gc --prune=now`) as irreversible and rare.",
  ],

  interview: [
    {
      question: "You ran `git reset --hard` and lost three commits. How do you get them back?",
      answer: "Run `git reflog`, find the entry just before the reset (e.g. `HEAD@{1}`), verify with `git log HEAD@{1}`, then `git reset --hard HEAD@{1}` or create a branch at it. Right after the reset, `ORIG_HEAD` also points to the previous tip.",
      level: "intermediate",
    },
    {
      question: "Is the reflog shared when you push?",
      answer: "No. Reflogs are local journals stored in `.git/logs/`, never transferred by push, fetch or clone. Each clone has its own, and bare server repositories usually have none.",
      level: "beginner",
    },
    {
      question: "How long can you recover lost commits, and what decides it?",
      answer: "As long as some root (ref, index or reflog entry) reaches them, or until gc prunes them. Reflog entries for commits no longer reachable from the ref expire after 30 days by default (90 for reachable ones), and gc then prunes unreachable loose objects older than two weeks. After that, `git fsck` cannot find them either.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "before-reset",
      title: "Find the commit before the last reset",
      difficulty: "easy",
      language: "javascript",
      prompt: "`reflog` is an array of strings in `git reflog` format, newest first, e.g. `\"a1b2c3d HEAD@{0}: reset: moving to HEAD~2\"`. Implement `beforeLastReset(reflog)` returning the commit id HEAD pointed to **just before** the most recent `reset:` entry (that is the id on the following line). Return `null` if there is no reset or no older entry.",
      requirements: ["Find the newest line whose action starts with `reset:`", "Return the id of the next (older) line", "Return null when not applicable"],
      input: `beforeLastReset(["a1 HEAD@{0}: reset: moving to HEAD~2", "c3 HEAD@{1}: commit: add search"])`,
      expectedOutput: `"c3"`,
      starter: `function beforeLastReset(reflog) {
  return reflog[0].split(" ")[0];
}
`,
      hints: [
        "Use `findIndex` with a regex like `/HEAD@\\{\\d+\\}: reset:/`.",
        "The answer is the first token of `reflog[i + 1]`.",
      ],
      tests: [
        { description: "simple", call: `beforeLastReset(["a1 HEAD@{0}: reset: moving to HEAD~2", "c3 HEAD@{1}: commit: add search"])`, expected: "c3" },
        { description: "newest reset wins", call: `beforeLastReset(["x9 HEAD@{0}: commit: more", "a1 HEAD@{1}: reset: moving to HEAD~1", "b2 HEAD@{2}: commit: b", "a0 HEAD@{3}: reset: moving to HEAD~5", "z1 HEAD@{4}: commit: z"])`, expected: "b2" },
        { description: "no reset", call: `beforeLastReset(["b2 HEAD@{0}: commit: b"])`, expected: null },
        { description: "commit message mentioning reset is not a reset", call: `beforeLastReset(["d4 HEAD@{0}: commit: docs: explain reset: modes", "c3 HEAD@{1}: commit: c"])`, expected: null, hidden: true },
        { description: "reset is the oldest entry", call: `beforeLastReset(["a1 HEAD@{0}: reset: moving to HEAD"])`, expected: null, hidden: true },
      ],
      solution: `function beforeLastReset(reflog) {
  const i = reflog.findIndex((line) => /HEAD@\\{\\d+\\}: reset:/.test(line));
  if (i === -1 || i + 1 >= reflog.length) return null;
  return reflog[i + 1].split(" ")[0];
}`,
      explanation: "Each reflog line records the *new* position; the previous position is the id on the next (older) line. Anchoring the regex to the action field avoids matching commit messages that merely contain the word \"reset\".",
    },
    {
      kind: "code",
      id: "dangling",
      title: "Find dangling commits like git fsck",
      difficulty: "hard",
      language: "javascript",
      prompt: "`parents` maps every commit id in the object database to its parent ids. `roots` is an array of ids referenced by refs **and** reflog entries. Implement `dangling(parents, roots)` returning the sorted list of **dangling** commits: unreachable from every root *and* not the parent of any other unreachable commit (i.e. the tips of lost lines of history, which is what `git fsck` reports as dangling).",
      requirements: ["Compute everything reachable from all roots", "Collect unreachable commits", "Report only tips: unreachable commits that no other unreachable commit points to", "Sort the result"],
      starter: `function dangling(parents, roots) {
  return Object.keys(parents).filter((id) => !roots.includes(id)).sort();
}
`,
      hints: [
        "First compute the reachable set with a stack-based traversal from all roots.",
        "Unreachable = all ids not in that set.",
        "Build a Set of every parent id referenced by unreachable commits; dangling = unreachable ids not in that Set.",
      ],
      tests: [
        { description: "one lost line of two commits", call: `dangling({ A: [], B: ["A"], X: ["B"], Y: ["X"] }, ["B"])`, expected: ["Y"] },
        { description: "nothing lost", call: `dangling({ A: [], B: ["A"] }, ["B"])`, expected: [] },
        { description: "two separate lost tips", call: `dangling({ A: [], B: ["A"], P: ["A"], Q: ["B"] }, ["B"])`, expected: ["P", "Q"] },
        { description: "reflog roots keep commits alive", call: `dangling({ A: [], B: ["A"], X: ["B"] }, ["B", "X"])`, expected: [], hidden: true },
        { description: "lost merge commit hides its lost parents", call: `dangling({ A: [], L1: ["A"], L2: ["A"], M: ["L1", "L2"] }, ["A"])`, expected: ["M"], hidden: true },
      ],
      solution: `function dangling(parents, roots) {
  const reachable = new Set();
  const stack = [...roots];
  while (stack.length) {
    const c = stack.pop();
    if (reachable.has(c) || !(c in parents)) continue;
    reachable.add(c);
    stack.push(...parents[c]);
  }
  const unreachable = Object.keys(parents).filter((c) => !reachable.has(c));
  const pointedTo = new Set(unreachable.flatMap((c) => parents[c]));
  return unreachable.filter((c) => !pointedTo.has(c)).sort();
}`,
      explanation: "This is the essence of `git fsck --unreachable` vs `--dangling`: unreachable is everything no root can reach; dangling narrows that to the tips, since recovering a tip with `git branch` makes its whole lost line reachable again.",
    },
  ],

  quiz: [
    {
      id: "q-reflog-local",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Your reflog is uploaded to GitHub when you push.",
      answer: false,
      explanation: "Reflogs are local to each repository and are never transferred.",
    },
    {
      id: "q-reflog-uncommitted",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which of these can the reflog help you recover?",
      options: [
        "Unsaved editor changes",
        "Uncommitted edits wiped by `reset --hard`",
        "Commits removed from a branch by `reset --hard HEAD~3`",
        "A teammate's local branch",
      ],
      answer: 2,
      explanation: "The reflog records ref movements, so commits that the branch used to point at are listed. Uncommitted work was never a commit; teammates' refs are in their own repositories.",
    },
    {
      id: "q-reflog-name",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "In reflog syntax, the position HEAD had one movement ago is `HEAD@{_}`.",
      accepted: ["1"],
      explanation: "`HEAD@{0}` is the current position, `HEAD@{1}` the previous one.",
    },
    {
      id: "q-dropped-stash",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "You dropped a stash an hour ago and lost the printed id. Which tool finds it?",
      options: ["git reflog", "git fsck --unreachable", "git log --all", "git stash list"],
      answer: 1,
      optionNotes: ["The stash's reflog entry is exactly what `drop` removed; HEAD's reflog never contained it.", null, "Logs only show reachable commits.", "The entry is gone from the list."],
      explanation: "The WIP commit is now unreachable; `git fsck --unreachable | grep commit` lists it until gc prunes it.",
    },
  ],

  recap: [
    "The reflog journals every movement of HEAD and each branch, locally, with old and new ids.",
    "Recover with `git reset --hard HEAD@{n}` or `git branch name HEAD@{n}` after inspecting.",
    "`ORIG_HEAD` points at the pre-operation tip after reset, merge and rebase.",
    "`git fsck --unreachable/--lost-found` finds objects with no reflog entry (e.g. dropped stashes).",
    "Entries expire (30/90 days by default) and gc prunes unreachable objects; uncommitted work is never covered.",
  ],

  flashcards: [
    { id: "fc-reflog", kind: "definition", front: "What is the reflog?", back: "A local log of every position HEAD and each branch has had, stored under `.git/logs/`." },
    { id: "fc-undo-reset", kind: "syntax", front: "Undo a mistaken `reset --hard` immediately?", back: "`git reset --hard HEAD@{1}` (or `ORIG_HEAD`)." },
    { id: "fc-fsck", kind: "syntax", front: "Find commits not referenced by anything?", back: "`git fsck --unreachable` (add `--no-reflogs` to ignore reflog roots) or `--lost-found`." },
    { id: "fc-expire", kind: "concept", front: "Default reflog expiry?", back: "90 days for entries still reachable from the ref, 30 days for unreachable ones (`gc.reflogExpire`, `gc.reflogExpireUnreachable`)." },
  ],

  references: [
    { label: "git-scm: git-reflog", url: "https://git-scm.com/docs/git-reflog" },
    { label: "git-scm: git-fsck", url: "https://git-scm.com/docs/git-fsck" },
    { label: "Pro Git: Maintenance and Data Recovery", url: "https://git-scm.com/book/en/v2/Git-Internals-Maintenance-and-Data-Recovery" },
  ],
};

const undoingChanges: Module = {
  slug: "undoing-and-recovery",
  title: "Undoing Changes and Recovering Work",
  level: "advanced",
  introduction: `Every Git user eventually needs to undo something. This module maps each kind of undo to the right tool (\`restore\` for files, \`reset\` and its modes for local history, \`revert\` for shared history) and then shows how the reflog and \`git fsck\` make almost any mistake recoverable, as long as the work was committed.`,
  objectives: [
    "Explain reset --soft/--mixed/--hard in terms of the three trees",
    "Use restore and clean to manage files safely",
    "Revert commits and merges on shared branches",
    "Recover lost commits, branches and stashes",
  ],
  lessons: [resetRevertRestore, reflogRecovery],
  quiz: [
    {
      id: "m5-which-undo",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A bad commit was deployed from `main` an hour ago and 5 people have pulled since. How do you undo it?",
      options: ["git reset --hard HEAD~1 && git push --force", "git revert <commit> && git push", "git restore --source=HEAD~1 .", "Delete main and recreate it"],
      answer: 1,
      explanation: "Shared history should be fixed forward with revert, which needs no force push and does not disrupt collaborators.",
    },
    {
      id: "m5-modes",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which reset modes change the index? (Select all that apply)",
      options: ["--soft", "--mixed", "--hard"],
      answers: [1, 2],
      explanation: "`--soft` only moves the branch; `--mixed` and `--hard` also reset the index; only `--hard` touches the working directory.",
    },
    {
      id: "m5-orig-head",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Immediately after a `git reset --hard HEAD~2`, `git reset --hard ORIG_HEAD` restores the previous tip.",
      answer: true,
      explanation: "Reset saves the previous HEAD in `ORIG_HEAD`.",
    },
    {
      id: "m5-restore-default",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "`git status -s` shows `MM app.js`. You run `git restore app.js`. What does it show now?",
      options: ["Nothing", "`M  app.js`", "` M app.js`", "`?? app.js`"],
      answer: 1,
      explanation: "Without `--staged`, restore copies the index version into the working directory, discarding only the unstaged edits. The staged change remains.",
    },
  ],
  assignment: {
    title: "Disaster-recovery kata",
    brief: "In a practice repository with a few branches, deliberately cause six common accidents and recover from each one using only the techniques in this module, recording the commands.",
    requirements: [
      "Accidents: hard reset too far; delete an unmerged branch; drop a stash; botched interactive rebase; amend the wrong commit; revert a merge then need it back",
      "Recover each using reflog, ORIG_HEAD, fsck or revert-of-revert as appropriate",
      "For each, record the reflog/fsck output you used to locate the lost state",
    ],
    acceptanceCriteria: [
      "After each recovery, `git log` shows the original commits (same ids where history was not rewritten)",
      "The write-up states which tree(s) each command touched",
      "At least one recovery uses `git fsck` because no reflog entry existed",
    ],
    stretchGoals: ["Show a case where data is truly unrecoverable (uncommitted edits + reset --hard) and explain why."],
  },
  summary: [
    "restore changes files; reset moves the branch (and optionally index/workdir); revert adds an inverse commit.",
    "Fix shared history forward with revert; rewrite only private history.",
    "The reflog and ORIG_HEAD make committed work recoverable; fsck finds objects without reflog entries.",
    "Uncommitted working-directory changes are the one thing Git cannot bring back.",
  ],
};

export default undoingChanges;
