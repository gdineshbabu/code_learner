import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 5: branch, checkout, switch                                         */
/* -------------------------------------------------------------------------- */

const branches: Lesson = {
  slug: "branch-checkout-switch",
  title: "Branches: git branch, git checkout and git switch",
  level: "beginner",
  minutes: 30,
  summary: "Create, list, rename and delete branches, move between them with switch, and understand what checkout really does to HEAD, the index and your files.",
  objectives: [
    "Create, list, rename and delete branches and explain what each does to refs",
    "Move between branches with `git switch` and explain how it updates the three trees",
    "Explain why `git checkout` was split into `switch` and `restore`",
    "Work safely in and recover from detached HEAD",
  ],
  keyConcepts: ["Branch ref", "git branch", "git switch", "git checkout", "Upstream / tracking branch", "Detached HEAD", "Ahead / behind"],

  what: `A **branch** is a movable pointer to a commit, stored as \`refs/heads/<name>\`. The branch you are "on" is the one HEAD points to; committing moves that branch forward.

- \`git branch\` lists, creates, renames and deletes branch refs. It never changes which branch you are on.
- \`git switch <branch>\` makes HEAD point to another branch and updates the index and working directory to that branch's snapshot.
- \`git checkout\` is the older, overloaded command that does both "switch branches" and "restore files". Since Git 2.23 (2019) its two jobs are split into \`git switch\` and \`git restore\`; \`checkout\` still works and you will see it in older docs and scripts.`,

  why: `Branches let you work on several things in isolation: a feature, an urgent hotfix and a code review of a colleague's branch, without their changes mixing. Because a branch is just a 41-byte file, creating one is instant, so teams create a branch per task and delete it after merging.

Understanding that switching rewrites your working directory explains everyday surprises: why Git refuses to switch when you have uncommitted conflicting changes, why untracked files follow you to the new branch, and why commits made in detached HEAD "disappear".`,

  how: `\`git switch feature\`:

1. Resolves \`feature\` to a commit and reads its tree.
2. Compares that tree with the current HEAD tree. For every path that differs, it updates the index entry and the working file.
3. Files with **uncommitted local changes** are left alone if the target branch has the same version of that file; if the target version differs, Git aborts with *"Your local changes would be overwritten"* rather than destroy your work.
4. Writes \`ref: refs/heads/feature\` into \`.git/HEAD\` and logs the move in the HEAD reflog.

Untracked and ignored files are not part of any commit, so they stay in place across switches.

**Upstream tracking:** a local branch can record an upstream (e.g. \`origin/feature\`) in \`.git/config\`. Git then reports *ahead/behind* counts and lets \`git pull\` / \`git push\` run without arguments.`,

  subtopics: [
    {
      title: "git branch: managing refs",
      body: `- \`git branch\` lists local branches (\`*\` marks the current one); \`-a\` includes remote-tracking refs; \`-vv\` shows upstream and ahead/behind.
- \`git branch <name> [<start>]\` creates a ref at HEAD (or \`<start>\`) **without switching**.
- \`git branch -m old new\` renames; \`-d\` deletes if fully merged into its upstream or HEAD; \`-D\` force-deletes.
- \`git branch --merged main\` / \`--no-merged main\` find branches safe or unsafe to delete; \`--contains <commit>\` finds branches that include a fix.`,
      code: {
        language: "bash",
        code: `$ git branch -vv
  feature/coupons 4c5b6a7 [origin/feature/coupons: ahead 2] feat(cart): apply coupon codes
* main            9f1e2d3 [origin/main] Merge pull request #88
  spike/graphql   1d2e3f4 try graphql schema
$ git branch -d spike/graphql
error: the branch 'spike/graphql' is not fully merged.
If you are sure you want to delete it, run 'git branch -D spike/graphql'
$ git branch --contains 7e8f9a0
  feature/coupons
* main`,
      },
    },
    {
      title: "git switch: changing branches",
      body: `- \`git switch <branch>\`: move to an existing branch. If only \`origin/<branch>\` exists, Git creates a local tracking branch automatically ("DWIM" mode).
- \`git switch -c <new> [<start>]\`: create and switch in one step (old form: \`git checkout -b\`).
- \`git switch -\`: go back to the previous branch.
- \`git switch --detach <commit>\`: inspect an old commit in detached HEAD.
- \`git switch --discard-changes\` / \`-f\`: throw away local changes that block the switch.

If your uncommitted changes conflict with the target branch, commit them, stash them (Module 4) or use \`git switch -m\` to attempt a three-way merge of your local changes.`,
      code: {
        language: "bash",
        code: `$ git switch -c fix/rounding origin/main
branch 'fix/rounding' set up to track 'origin/main'.
Switched to a new branch 'fix/rounding'
$ git switch main
error: Your local changes to the following files would be overwritten by checkout:
	src/cart.js
Please commit your changes or stash them before you switch branches.
Aborting`,
      },
    },
    {
      title: "git checkout: the legacy all-in-one command",
      body: `\`git checkout\` does two unrelated things depending on its arguments, which made it error-prone:

| Old command | Modern equivalent | Effect |
|---|---|---|
| \`git checkout main\` | \`git switch main\` | change branch |
| \`git checkout -b feat\` | \`git switch -c feat\` | create + change branch |
| \`git checkout a1b2c3\` | \`git switch --detach a1b2c3\` | detached HEAD |
| \`git checkout -- file\` | \`git restore file\` | discard working-dir changes (destructive!) |
| \`git checkout HEAD~1 -- file\` | \`git restore --source=HEAD~1 --staged --worktree file\` | restore a file from another commit |

The danger: \`git checkout name\` switches branches if \`name\` is a branch, but **overwrites a file** if \`name\` is a path. \`switch\` and \`restore\` make the intent explicit.`,
    },
    {
      title: "Detached HEAD",
      body: `Checking out a tag, a commit id or a remote-tracking ref directly puts you in **detached HEAD**: HEAD holds a commit id, not a branch name. You can look around, build and even commit. New commits are reachable only from HEAD; once you switch away, only the reflog remembers them, and after the reflog entry expires they are garbage-collected.

To keep work done in detached HEAD, create a branch **before** switching away: \`git switch -c rescue\`. If you already switched away, find the commit in \`git reflog\` and branch from it.`,
      code: {
        language: "bash",
        code: `$ git switch --detach v2.3.0
HEAD is now at 5e6f7a8 chore(release): 2.3.0
$ git commit -am "try hotfix"
[detached HEAD 0b1c2d3] try hotfix
$ git switch main
Warning: you are leaving 1 commit behind, not connected to
any of your branches:

  0b1c2d3 try hotfix

If you want to keep it by creating a new branch, this may be a good time
to do so with:

 git branch <new-branch-name> 0b1c2d3`,
      },
    },
  ],

  syntax: {
    code: {
      language: "bash",
      code: `git branch [-a] [-vv]                    # list
git branch <name> [<start-point>]        # create (no switch)
git branch -m [<old>] <new>              # rename
git branch -d|-D <name>                  # delete (safe | force)
git branch -u origin/<name>              # set upstream
git switch <name>  |  git switch -c <new> [<start>]  |  git switch -
git switch --detach <commit>
git checkout <branch> | -b <new> | -- <path>   # legacy forms`,
    },
  },

  examples: [
    {
      id: "branch-is-pointer",
      title: "Branching and committing, modelled",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const repo = { HEAD: "main", branches: { main: "C2" }, parents: { C1: null, C2: "C1" } };
let n = 2;
const commit = () => {
  const id = "C" + ++n;
  repo.parents[id] = repo.branches[repo.HEAD];
  repo.branches[repo.HEAD] = id;           // only the current branch moves
};
const branch = (name) => { repo.branches[name] = repo.branches[repo.HEAD]; };
const switchTo = (name) => { repo.HEAD = name; };

branch("feature");      // git branch feature
switchTo("feature");    // git switch feature
commit();               // C3 on feature
switchTo("main");
commit();               // C4 on main
console.log(repo.branches);
console.log("C3 parent:", repo.parents.C3, "| C4 parent:", repo.parents.C4);`,
      expectedOutput: `{ main: 'C4', feature: 'C3' }
C3 parent: C2 | C4 parent: C2`,
      explanation: "Creating a branch copies a commit id into a new ref; nothing else happens. Each commit moves only the branch HEAD points at, so `main` and `feature` diverge from their common ancestor `C2`. This divergence is exactly what merge and rebase (next lessons) reconcile.",
    },
    {
      id: "switch-dwim",
      title: "Checking out a colleague's branch",
      level: "intermediate",
      language: "bash",
      code: `$ git fetch origin
From github.com:acme/shop
 * [new branch]      feature/search -> origin/feature/search
$ git switch feature/search
branch 'feature/search' set up to track 'origin/feature/search'.
Switched to a new branch 'feature/search'
$ git status -sb
## feature/search...origin/feature/search`,
      explanation: "`git switch` with a name that only exists as `origin/<name>` creates a local branch at the same commit with upstream configured. `status -sb` shows the branch and its upstream; after you commit, it will show `[ahead 1]`.",
    },
    {
      id: "ahead-behind",
      title: "Computing ahead/behind counts",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const parents = { A: [], B: ["A"], C: ["B"], L1: ["C"], L2: ["L1"], R1: ["C"] };
const reach = (id, s = new Set()) => {
  if (!s.has(id)) { s.add(id); parents[id].forEach((p) => reach(p, s)); }
  return s;
};
const local = reach("L2");     // your feature branch
const upstream = reach("R1");  // origin/feature after a teammate pushed

const ahead = [...local].filter((c) => !upstream.has(c)).length;
const behind = [...upstream].filter((c) => !local.has(c)).length;
console.log(\`[ahead \${ahead}, behind \${behind}]\`);`,
      expectedOutput: `[ahead 2, behind 1]`,
      explanation: "`ahead` is `git rev-list --count origin/feature..feature` and `behind` is the reverse. Both non-zero means the branches have **diverged**: a plain push will be rejected and you must integrate with merge or rebase first.",
    },
    {
      id: "hotfix-context-switch",
      title: "Real-world: pausing a feature for a hotfix",
      level: "real-world",
      language: "bash",
      code: `$ git status -s
 M src/search/index.js
$ git commit -am "wip: search ranking"        # or: git stash
$ git switch -c hotfix/login-500 origin/main
$ # ...fix, test, commit, push, open PR...
$ git switch -                                  # back to feature/search
$ git reset --soft HEAD~1                       # un-commit the wip, keep changes staged
$ git status -s
M  src/search/index.js`,
      explanation: "Branching from `origin/main` (not your feature) keeps the hotfix independent. A temporary WIP commit is a simple way to park changes; `reset --soft` (Module 5) undoes it afterwards. `git switch -` returns to the previous branch, like `cd -`.",
    },
  ],

  visualization: {
    id: "git-graph",
    caption: "Run `branch feature`, `checkout feature`, then `commit` a few times on each branch. Watch only the branch that HEAD points at move, and see the two lines of history diverge from their common ancestor.",
  },

  internals: `### What a branch costs

Creating a branch writes \`.git/refs/heads/<name>\` containing 40 hex characters and a newline (41 bytes). Branch names can contain \`/\`, which becomes a directory (\`refs/heads/feature/search\`); that is why you cannot have both \`feature\` and \`feature/search\` as branches. Many refs may later be moved into \`.git/packed-refs\` by \`git pack-refs\`; newer Git versions also support the **reftable** backend (\`git init --ref-format=reftable\`), a binary format that scales to millions of refs.

### Tracking configuration

\`\`\`text
[branch "feature/search"]
	remote = origin
	merge = refs/heads/feature/search
\`\`\`

This is what \`git branch -u\` and \`git push -u\` write. \`@{upstream}\` (or \`@{u}\`) resolves to the configured upstream, so \`git log @{u}..\` shows unpushed commits.

### Safety checks when switching

Git performs a two-way merge between the current HEAD tree and the target tree (\`git read-tree -m -u HEAD target\`). For each path it considers the index and working-tree state; it only overwrites paths that are clean. This is why switching is always safe without \`-f\`: it either succeeds without losing data or aborts.`,

  mistakes: [
    {
      title: "Using `git checkout <name>` when a file has the same name",
      explanation: "If a branch and a path share a name, `checkout` guesses, and the path form silently discards uncommitted changes. Use `switch` for branches and `restore` for files, or disambiguate with `--`.",
      wrong: { language: "bash", code: `git checkout config     # branch or ./config file?` },
      right: { language: "bash", code: `git switch config        # branch\ngit restore config       # file` },
    },
    {
      title: "Branching from a stale local main",
      explanation: "Creating a feature branch from a `main` you have not updated for a week means starting with old code and guaranteed conflicts. Fetch and branch from the remote-tracking ref.",
      wrong: { language: "bash", code: `git switch main\ngit switch -c feature/x` },
      right: { language: "bash", code: `git fetch origin\ngit switch -c feature/x origin/main` },
    },
    {
      title: "Committing in detached HEAD and switching away",
      explanation: "Those commits are referenced only by the reflog. Create a branch before leaving (`git switch -c name`), or recover via `git reflog` soon after.",
    },
  ],

  bestPractices: [
    "Use `git switch` / `git restore` instead of the overloaded `git checkout` in new scripts and habits.",
    "Name branches by type and purpose: `feature/search-ranking`, `fix/login-500`, `chore/upgrade-node-24`.",
    "Start new work from a freshly fetched `origin/main`.",
    "Delete merged branches locally (`git branch -d`) and on the remote; enable auto-delete of head branches on GitHub.",
    "Check `git status -sb` or `git branch -vv` to see ahead/behind before pushing or pulling.",
  ],

  interview: [
    {
      question: "What happens when you run `git switch other-branch`?",
      answer: "Git resolves the branch to a commit, does a two-way merge between the current and target trees, updates index entries and working files that differ (aborting if local uncommitted changes would be overwritten), leaves untracked files alone, and finally writes `ref: refs/heads/other-branch` into HEAD.",
      level: "intermediate",
    },
    {
      question: "Why were `git switch` and `git restore` introduced?",
      answer: "`git checkout` handled both switching branches and restoring files, with behaviour depending on whether an argument was a branch or a path. Git 2.23 split these into `switch` (branches, HEAD) and `restore` (files in index/worktree) to make intent explicit and avoid accidentally overwriting files.",
      level: "beginner",
    },
    {
      question: "What is detached HEAD, and how do you keep commits made in it?",
      answer: "HEAD contains a commit id rather than a branch name, so new commits move only HEAD. Create a branch at the current position with `git switch -c <name>` before switching away; if you already left, find the commit with `git reflog` and run `git branch <name> <id>`.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "resolve-rev",
      title: "Resolve revision expressions",
      difficulty: "hard",
      language: "javascript",
      prompt: `Implement \`resolve(repo, rev)\` where \`repo = { HEAD, branches, parents }\`. \`HEAD\` is a branch name or (if detached) a commit id; \`branches\` maps names to commit ids; \`parents\` maps commit ids to parent arrays.

Support: \`HEAD\`, branch names, raw commit ids, and any chain of suffixes \`~n\` (n-th first-parent ancestor, \`~\` alone = \`~1\`) and \`^n\` (n-th parent, \`^\` alone = \`^1\`, \`^0\` = the commit itself). Return the commit id, or \`null\` if anything does not exist.`,
      requirements: ["Resolve HEAD through a branch or detached id", "Parse chains like `main~2^2`", "Return null for missing parents or unknown names"],
      input: `resolve({ HEAD: "main", branches: { main: "C" }, parents: { A: [], B: ["A"], C: ["B"] } }, "HEAD~2")`,
      expectedOutput: `"A"`,
      starter: `function resolve(repo, rev) {
  return repo.branches[rev] ?? null;
}
`,
      hints: [
        "Split the base name from the suffixes with a regex such as `/^([^~^]+)(.*)$/`, then match suffixes with `/([~^])(\\d*)/g`.",
        "Resolve the base: `HEAD` → `repo.branches[repo.HEAD] ?? repo.HEAD`; otherwise a branch name or an id present in `parents`.",
        "`~n` repeats \"take parents[0]\" n times; `^n` takes `parents[n - 1]` once (and `^0` changes nothing). Return null as soon as a step is missing.",
      ],
      tests: [
        { description: "HEAD~2", call: `resolve({ HEAD: "main", branches: { main: "C" }, parents: { A: [], B: ["A"], C: ["B"] } }, "HEAD~2")`, expected: "A" },
        { description: "second parent of a merge", call: `resolve({ HEAD: "main", branches: { main: "M" }, parents: { A: [], B: ["A"], F: ["A"], M: ["B", "F"] } }, "main^2")`, expected: "F" },
        { description: "detached HEAD with ^", call: `resolve({ HEAD: "B", branches: { main: "C" }, parents: { A: [], B: ["A"], C: ["B"] } }, "HEAD^")`, expected: "A" },
        { description: "past the root is null", call: `resolve({ HEAD: "main", branches: { main: "B" }, parents: { A: [], B: ["A"] } }, "main~5")`, expected: null },
        { description: "unknown name is null", call: `resolve({ HEAD: "main", branches: { main: "A" }, parents: { A: [] } }, "nope")`, expected: null },
        { description: "chained M^2~1", call: `resolve({ HEAD: "main", branches: { main: "M" }, parents: { A: [], B: ["A"], F1: ["A"], F2: ["F1"], M: ["B", "F2"] } }, "M^2~1")`, expected: "F1", hidden: true },
        { description: "^0 is the commit itself", call: `resolve({ HEAD: "main", branches: { main: "B" }, parents: { A: [], B: ["A"] } }, "main^0")`, expected: "B", hidden: true },
      ],
      solution: `function resolve(repo, rev) {
  const m = rev.match(/^([^~^]+)(.*)$/);
  if (!m) return null;
  const [, base, suffixes] = m;
  let id;
  if (base === "HEAD") id = repo.branches[repo.HEAD] ?? repo.HEAD;
  else if (base in repo.branches) id = repo.branches[base];
  else id = base;
  if (!(id in repo.parents)) return null;

  for (const [, op, digits] of suffixes.matchAll(/([~^])(\\d*)/g)) {
    const n = digits === "" ? 1 : Number(digits);
    if (op === "~") {
      for (let i = 0; i < n; i++) {
        id = repo.parents[id]?.[0];
        if (id === undefined) return null;
      }
    } else if (n > 0) {
      id = repo.parents[id]?.[n - 1];
      if (id === undefined) return null;
    }
  }
  return id;
}`,
      explanation: "`~` walks the first-parent chain, `^` chooses among a single commit's parents. Chaining works left to right on the commit resolved so far, which is exactly how `git rev-parse` evaluates expressions like `HEAD^2~3`.",
    },
    {
      kind: "self-check",
      id: "detached-rescue",
      title: "Lose and rescue a detached-HEAD commit",
      difficulty: "medium",
      language: "bash",
      prompt: "In a practice repository, detach HEAD at an older commit, make a commit there, switch back to `main`, then recover the commit onto a new branch.",
      requirements: ["Create a commit in detached HEAD", "Switch away and observe the warning", "Recover it with a branch"],
      hints: ["`git switch --detach HEAD~1` gets you into detached HEAD.", "`git reflog` lists where HEAD has been; the commit you made is near the top."],
      checklist: [
        "`git status` printed `HEAD detached at <id>` before committing",
        "Switching to `main` printed the \"leaving 1 commit behind\" warning",
        "You located the commit id with `git reflog`",
        "`git branch rescue <id>` (or `git switch -c rescue <id>`) created the branch",
        "`git log --oneline rescue -1` shows your detached commit",
      ],
      solution: `git switch --detach HEAD~1
echo "experiment" >> notes.md && git commit -am "experiment in detached HEAD"
git switch main            # warning: leaving 1 commit behind (e.g. 0b1c2d3)
git reflog -3              # 0b1c2d3 HEAD@{1}: commit: experiment in detached HEAD
git branch rescue 0b1c2d3
git log --oneline rescue -1`,
      explanation: "The commit never disappeared; it just had no ref pointing at it except the HEAD reflog. Creating a branch makes it reachable again, protecting it from garbage collection.",
    },
  ],

  quiz: [
    {
      id: "q-branch-no-switch",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`git branch feature` creates the branch and switches to it.",
      answer: false,
      explanation: "`git branch <name>` only creates the ref. Use `git switch -c <name>` (or `git checkout -b`) to create and switch.",
    },
    {
      id: "q-untracked-follow",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You have an untracked file `notes.txt` on `feature` and run `git switch main`. What happens to `notes.txt`?",
      options: ["It is deleted", "It stays in the working directory", "It is committed to feature automatically", "The switch is refused"],
      answer: 1,
      explanation: "Untracked files are not part of any commit, so switching does not touch them (unless the target branch *tracks* a file at the same path, in which case Git refuses to overwrite it).",
    },
    {
      id: "q-checkout-file",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A teammate ran `git checkout -- src/app.js` intending to switch branches. What actually happened?",
      options: ["They switched to a branch called src/app.js", "Uncommitted changes to src/app.js were discarded", "src/app.js was staged", "Nothing"],
      answer: 1,
      explanation: "`checkout -- <path>` restores the file from the index, overwriting working-directory changes. The modern, explicit form is `git restore src/app.js`.",
    },
    {
      id: "q-delete-d",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which flag force-deletes an unmerged branch: `git branch __ name`?",
      accepted: ["-D", "--delete --force", "-d -f"],
      explanation: "`-d` refuses to delete unmerged branches; `-D` (`--delete --force`) deletes regardless.",
    },
  ],

  recap: [
    "A branch is a ref holding one commit id; committing moves the branch HEAD points to.",
    "`git branch` manages refs without switching; `git switch` moves HEAD and updates index + workdir.",
    "`git checkout` is the legacy combination of `switch` and `restore`.",
    "Switching never destroys uncommitted work: it either preserves it or aborts.",
    "Detached HEAD commits are kept only by the reflog until you create a branch.",
  ],

  flashcards: [
    { id: "fc-switch-c", kind: "syntax", front: "Create and switch to a branch from origin/main?", back: "`git switch -c <name> origin/main`" },
    { id: "fc-switch-dash", kind: "syntax", front: "Go back to the previous branch?", back: "`git switch -` (or `git checkout -`)" },
    { id: "fc-detached", kind: "concept", front: "What makes HEAD detached?", back: "Checking out something that is not a local branch: a commit id, a tag or a remote-tracking ref." },
    { id: "fc-upstream", kind: "definition", front: "What is a branch's upstream?", back: "The remote-tracking branch it is configured to track (`branch.<name>.remote/merge`), used for ahead/behind and argument-less push/pull." },
  ],

  references: [
    { label: "git-scm: git-switch", url: "https://git-scm.com/docs/git-switch" },
    { label: "git-scm: git-branch", url: "https://git-scm.com/docs/git-branch" },
    { label: "Pro Git: Branches in a Nutshell", url: "https://git-scm.com/book/en/v2/Git-Branching-Branches-in-a-Nutshell" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 6: merge                                                            */
/* -------------------------------------------------------------------------- */

const merging: Lesson = {
  slug: "git-merge",
  title: "Merging: Fast-Forward, Three-Way Merges and the Merge Base",
  level: "intermediate",
  minutes: 35,
  summary: "How git merge integrates branches: fast-forwards, true merge commits, merge bases and merge strategies.",
  objectives: [
    "Decide whether a merge will fast-forward or create a merge commit",
    "Find the merge base of two commits and explain its role",
    "Explain how a three-way merge combines changes per file and per hunk",
    "Choose between `--ff-only`, `--no-ff` and `--squash`",
  ],
  keyConcepts: ["Fast-forward", "Three-way merge", "Merge base", "Merge commit", "ort strategy", "--no-ff", "--squash", "Criss-cross merge"],

  what: `\`git merge <branch>\` integrates the history of another branch into the current branch. There are two outcomes:

- **Fast-forward**: if the current branch tip is an *ancestor* of the other branch, there is nothing to combine. Git simply moves the current branch pointer forward to the other tip. No new commit is created.
- **Three-way merge**: if both branches have new commits since they diverged, Git finds their **merge base** (best common ancestor), combines the changes made on each side relative to that base, and records a **merge commit** with two parents.`,

  why: `Merging is how parallel work becomes one product: every pull request ends with some kind of merge. Knowing which kind of merge will happen lets you predict the history shape (linear vs branching), understand why a conflict occurred, and pick team policies such as "always fast-forward" or "always create a merge commit for traceability".

The merge base also explains many "why does Git think…" questions: it is the reference point for conflicts, for pull-request diffs (\`git diff main...feature\`) and for rebase.`,

  how: `Given current branch tip **O** (ours) and other tip **T** (theirs):

1. Compute \`B = merge-base(O, T)\`, the *best* common ancestor: a commit reachable from both tips that is not an ancestor of any other common ancestor.
2. If \`B == T\`: T is already contained in O → *"Already up to date."*
3. If \`B == O\`: O is behind T → **fast-forward**: move the branch to T and update the working tree.
4. Otherwise do a **three-way merge**. For each path, compare its version in B, O and T:
   - unchanged on both sides → keep;
   - changed on one side only → take that side;
   - changed identically on both → take it;
   - changed differently on both → merge the file line by line (hunks that touch different regions combine cleanly; overlapping hunks **conflict**).
5. If there are no conflicts, write the merged tree and a commit with parents \`[O, T]\` (first parent = the branch you were on). Otherwise stop and let you resolve (next lesson).`,

  subtopics: [
    {
      title: "Fast-forward merges",
      body: `When main has not moved since you branched, merging your feature just slides main forward. History stays linear and there is no trace that a branch existed.

\`--ff-only\` refuses to merge unless a fast-forward is possible: a safe default for updating a local branch from its upstream (\`git pull --ff-only\`). \`--no-ff\` forces a merge commit even when a fast-forward is possible, preserving the fact that a group of commits arrived together as one feature.`,
      code: {
        language: "bash",
        code: `$ git switch main
$ git merge feature/coupons
Updating 7e8f9a0..4c5b6a7
Fast-forward
 src/cart/coupons.js | 58 +++++++++++++++++++++++++
 src/cart/index.js   |  9 +++-
 2 files changed, 64 insertions(+), 3 deletions(-)`,
      },
    },
    {
      title: "Three-way merges and merge commits",
      body: `When both branches moved, a two-way comparison of the tips cannot tell "added on one side" from "deleted on the other". The **base** version resolves the ambiguity: if a line exists in base and ours but not theirs, theirs deleted it.

The resulting merge commit has two parents. Its **first parent** is the branch you were on, which is why \`git log --first-parent main\` shows main's own history with one entry per merged feature.`,
      code: {
        language: "bash",
        code: `$ git merge feature/search
Auto-merging src/app.js
Merge made by the 'ort' strategy.
 src/app.js          |  4 +++-
 src/search/index.js | 71 ++++++++++++++++++++++++++++++
 2 files changed, 74 insertions(+), 1 deletion(-)
$ git log --oneline --graph -4
*   d4e5f6a (HEAD -> main) Merge branch 'feature/search'
|\\
| * 8b9c0d1 (feature/search) feat(search): rank by relevance
* | 2a3b4c5 fix(cart): round totals
|/
* 7e8f9a0 fix(api): retry on 503`,
      },
    },
    {
      title: "The merge base",
      body: `\`git merge-base A B\` prints the best common ancestor: a commit reachable from both A and B such that no other common ancestor is a descendant of it. In ordinary histories there is exactly one.

After **criss-cross merges** (both branches merged each other), there can be several best common ancestors. Git's default strategy (**ort**, since Git 2.34; previously **recursive**) handles this by first merging the merge bases together into a virtual base, then using it for the real merge.`,
      code: {
        language: "bash",
        code: `$ git merge-base main feature/search
7e8f9a0c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a
$ git merge-base --all main release   # all best common ancestors
$ git merge-base --is-ancestor main feature && echo "main is contained in feature"`,
      },
    },
    {
      title: "Squash merges and strategies",
      body: `\`git merge --squash feature\` applies the combined changes of the branch to the index **without** creating a merge commit or recording the branch as a parent. You then commit once. History is linear and tidy, but Git no longer knows the branch was merged, so \`git branch -d\` complains and merging the same branch again can conflict.

Strategy options tune the three-way merge: \`-X ours\` / \`-X theirs\` auto-resolve *conflicting hunks* in favour of one side (non-conflicting changes from both sides are still merged). That is very different from \`-s ours\`, a strategy that records a merge but keeps your tree entirely, discarding the other side's changes.`,
    },
  ],

  syntax: {
    code: {
      language: "bash",
      code: `git merge <branch>               # fast-forward if possible, else merge commit
git merge --ff-only <branch>     # refuse unless fast-forward
git merge --no-ff <branch>       # always create a merge commit
git merge --squash <branch>      # stage combined changes, no merge commit
git merge -X theirs <branch>     # prefer their side for conflicting hunks
git merge --abort                # stop and restore pre-merge state
git merge-base [--all] <A> <B>`,
    },
  },

  examples: [
    {
      id: "merge-base-model",
      title: "Finding the merge base",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const parents = { A: [], B: ["A"], C: ["B"], D: ["C"], X: ["B"], Y: ["X"] };
// main = D, feature = Y

function ancestors(id, acc = new Set()) {
  if (!acc.has(id)) { acc.add(id); parents[id].forEach((p) => ancestors(p, acc)); }
  return acc;
}

function mergeBase(a, b) {
  const fromB = ancestors(b);
  const common = [...ancestors(a)].filter((c) => fromB.has(c));
  // keep only common ancestors that are not an ancestor of another common ancestor
  return common.filter((c) => !common.some((o) => o !== c && ancestors(o).has(c)));
}

console.log(mergeBase("D", "Y"));
console.log(mergeBase("D", "B"));`,
      expectedOutput: `[ 'B' ]
[ 'B' ]`,
      explanation: "`A` and `B` are both common ancestors of `D` and `Y`, but `A` is an ancestor of `B`, so `B` is the *best* common ancestor. In the second call, `B` is itself an ancestor of `D`: the base equals one of the tips, so merging `B` into `D` would be \"already up to date\" and merging `D` into `B` would be a fast-forward.",
    },
    {
      id: "ff-vs-3way",
      title: "Predicting the kind of merge",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const parents = { A: [], B: ["A"], C: ["B"], F: ["B"], G: ["F"] };
const anc = (id, s = new Set()) => {
  if (!s.has(id)) { s.add(id); parents[id].forEach((p) => anc(p, s)); }
  return s;
};

function mergeKind(ours, theirs) {
  if (anc(ours).has(theirs)) return "already up to date";
  if (anc(theirs).has(ours)) return "fast-forward";
  return "three-way merge";
}

console.log("main=B, merge G:", mergeKind("B", "G"));
console.log("main=C, merge G:", mergeKind("C", "G"));
console.log("main=G, merge F:", mergeKind("G", "F"));`,
      expectedOutput: `main=B, merge G: fast-forward
main=C, merge G: three-way merge
main=G, merge F: already up to date`,
      explanation: "Only ancestry matters. If our tip is an ancestor of theirs, Git can just move the pointer. Once main gains its own commit (`C`), the histories have diverged and a merge commit is needed. If their tip is already in our history, there is nothing to do.",
    },
    {
      id: "three-way-file",
      title: "Three-way merge of a single value",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function merge3(base, ours, theirs) {
  if (ours === theirs) return ours;          // same change (or no change) on both sides
  if (ours === base) return theirs;          // only they changed it
  if (theirs === base) return ours;          // only we changed it
  return { conflict: { ours, theirs, base } };
}

const base = { port: 3000, host: "localhost", retries: 1 };
const ours = { port: 3000, host: "0.0.0.0", retries: 1 };   // we changed host
const theirs = { port: 8080, host: "localhost", retries: 3 }; // they changed port and retries
const ours2 = { ...ours, retries: 5 };                       // we also changed retries

for (const key of Object.keys(base)) {
  console.log(key, "->", merge3(base[key], ours[key], theirs[key]));
}
console.log("retries ->", merge3(base.retries, ours2.retries, theirs.retries));`,
      expectedOutput: `port -> 8080
host -> 0.0.0.0
retries -> 3
retries -> { conflict: { ours: 5, theirs: 3, base: 1 } }`,
      explanation: "The base is what makes automatic resolution possible: comparing each side with the base tells Git who changed what. Only when both sides changed the same thing differently is human judgement required. Git applies this rule per file and then per hunk of lines.",
    },
    {
      id: "merge-policy",
      title: "Real-world: choosing a merge policy",
      level: "real-world",
      language: "bash",
      code: `# Update local main from origin safely: never create accidental merges
git config --global pull.ff only
git pull                          # fails if you have local commits; then decide

# Integrate a finished feature and keep a record that it was one unit
git switch main && git pull
git merge --no-ff feature/search -m "Merge feature/search: relevance ranking (#91)"
git push origin main

# Mainline history: one line per merged feature
git log --first-parent --oneline main`,
      explanation: "Teams pick one style and enforce it (often on GitHub as the allowed merge methods). `--no-ff` keeps feature boundaries visible and makes reverting a whole feature one `git revert -m 1 <merge>`; squash merging gives a linear history with one commit per PR; rebase merging gives linear history while preserving individual commits.",
    },
  ],

  visualization: {
    id: "git-graph",
    caption: "Try merging a branch whose tip is ahead of main without any new main commits (a fast-forward: the pointer just moves). Then add a commit on main and merge again to see a merge commit with two parents appear.",
  },

  internals: `### Finding merge bases efficiently

Git paints commits from both tips with flags (\`PARENT1\`, \`PARENT2\`) in a date-ordered walk. A commit painted with both flags is a common ancestor; its ancestors are marked \`STALE\` so the walk can stop once only stale commits remain. Generation numbers from the commit-graph file make this walk stop even earlier.

### The ort strategy

\`ort\` ("Ostensibly Recursive's Twin") replaced \`recursive\` as the default in Git 2.34 and became the only implementation behind \`recursive\` in Git 2.50. It performs the merge **in memory** without touching the working tree until the result is known, handles renames far faster, and supports \`git merge-tree --write-tree\` for server-side merges (how hosting platforms test mergeability without a checkout).

### Rename detection during merges

If one side renamed \`a.js\` → \`b.js\` and the other side edited \`a.js\`, \`ort\` detects the rename by similarity and applies the edit to \`b.js\`. Directory rename detection extends this: files added on the other side into a renamed directory follow the rename.

### What gets written

A clean merge writes new blobs for merged files, new trees for changed directories and a commit with two \`parent\` lines. \`.git/ORIG_HEAD\` records where the branch was before the merge, so \`git reset --hard ORIG_HEAD\` undoes a merge that has not been pushed.`,

  mistakes: [
    {
      title: "Accidental merge commits from `git pull`",
      explanation: "If you have local commits and run `git pull` with default settings, Git creates a \"Merge branch 'main' of github.com:…\" commit that clutters history. Configure `pull.ff only` (or `pull.rebase true`) and integrate deliberately.",
      wrong: { language: "bash", code: `git pull      # silently creates a merge commit when diverged` },
      right: { language: "bash", code: `git config --global pull.ff only\ngit pull      # fails if diverged; then choose rebase or merge` },
    },
    {
      title: "Confusing `-X ours` with `-s ours`",
      explanation: "`-X ours` merges normally and only resolves *conflicting* hunks in your favour. `-s ours` discards everything from the other branch while still recording it as merged, which silently loses work.",
    },
    {
      title: "Reusing a branch after a squash merge",
      explanation: "A squash merge does not record the branch as a parent, so Git thinks none of its commits are merged. Continuing to commit on that branch and merging again re-applies old changes and causes confusing conflicts. Start a new branch from the updated main after a squash merge.",
    },
  ],

  bestPractices: [
    "Update your local main with `--ff-only`; integrate features with an explicit, chosen strategy.",
    "Run tests on the merge result (CI on the PR's merge ref does this) rather than only on the branch.",
    "Keep branches short-lived so merge bases are recent and conflicts are small.",
    "Use `--no-ff` or a hosting-level merge commit when you want to revert whole features easily.",
    "Use `git merge --abort` the moment a merge goes wrong; it restores the pre-merge state.",
  ],

  interview: [
    {
      question: "What is the difference between a fast-forward and a three-way merge?",
      answer: "A fast-forward happens when the current branch is an ancestor of the branch being merged: Git just moves the pointer, no new commit. A three-way merge happens when both have diverged: Git uses the merge base and both tips to combine changes and records a merge commit with two parents.",
      level: "beginner",
    },
    {
      question: "Why does Git need the merge base? Why not just compare the two tips?",
      answer: "Comparing two tips cannot tell which side made a change: a line present in ours and absent in theirs could have been added by us or deleted by them. The base version disambiguates: whichever side differs from the base made the change, and only changes by both sides to the same region conflict.",
      level: "intermediate",
    },
    {
      question: "What is a criss-cross merge and how does Git handle multiple merge bases?",
      answer: "When two branches each merge the other, there can be two best common ancestors. The ort (formerly recursive) strategy merges those bases into a virtual merge base and uses that as the base for the final three-way merge, which usually avoids spurious conflicts.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "merge-base",
      title: "Compute merge bases",
      difficulty: "medium",
      language: "javascript",
      prompt: "`parents` maps commit ids to parent arrays. Implement `mergeBase(parents, a, b)` returning **all best common ancestors** of `a` and `b`, sorted alphabetically. A common ancestor is *best* if it is not an ancestor of any other common ancestor. A commit counts as its own ancestor.",
      requirements: ["Compute ancestor sets including the commit itself", "Intersect them", "Remove common ancestors that are ancestors of other common ancestors", "Return a sorted array"],
      input: `mergeBase({ A: [], B: ["A"], C: ["B"], X: ["B"] }, "C", "X")`,
      expectedOutput: `["B"]`,
      starter: `function mergeBase(parents, a, b) {
  // Returns the first parent of a, which is only right by luck.
  return [parents[a][0]];
}
`,
      hints: [
        "Write `ancestors(id)` that returns a Set including `id` and everything reachable through `parents`.",
        "Common = ancestors(a) ∩ ancestors(b).",
        "Keep `c` only if no other common `o` has `ancestors(o).has(c)`; then sort.",
      ],
      tests: [
        { description: "simple divergence", call: `mergeBase({ A: [], B: ["A"], C: ["B"], X: ["B"] }, "C", "X")`, expected: ["B"] },
        { description: "one is ancestor of the other", call: `mergeBase({ A: [], B: ["A"], C: ["B"] }, "C", "A")`, expected: ["A"] },
        { description: "same commit", call: `mergeBase({ A: [], B: ["A"] }, "B", "B")`, expected: ["B"] },
        { description: "after merging main into feature", call: `mergeBase({ A: [], M1: ["A"], M2: ["M1"], F1: ["A"], F2: ["F1", "M1"] }, "M2", "F2")`, expected: ["M1"] },
        { description: "criss-cross gives two bases", call: `mergeBase({ R: [], P: ["R"], Q: ["R"], X: ["P", "Q"], Y: ["Q", "P"] }, "X", "Y")`, expected: ["P", "Q"], hidden: true },
        { description: "unrelated histories", call: `mergeBase({ A: [], Z: [] }, "A", "Z")`, expected: [], hidden: true },
      ],
      solution: `function mergeBase(parents, a, b) {
  const ancestors = (id) => {
    const seen = new Set();
    const stack = [id];
    while (stack.length) {
      const c = stack.pop();
      if (seen.has(c)) continue;
      seen.add(c);
      stack.push(...parents[c]);
    }
    return seen;
  };
  const fromB = ancestors(b);
  const common = [...ancestors(a)].filter((c) => fromB.has(c));
  return common
    .filter((c) => !common.some((o) => o !== c && ancestors(o).has(c)))
    .sort();
}`,
      explanation: "This is the definition `git merge-base --all` implements (with a much faster painting walk). The hidden criss-cross case shows why `--all` exists, and unrelated histories return nothing, which is why Git refuses to merge them without `--allow-unrelated-histories`.",
    },
    {
      kind: "code",
      id: "simulate-merge",
      title: "Simulate git merge",
      difficulty: "hard",
      language: "javascript",
      prompt: `Implement \`merge(repo, branch, newId)\`. \`repo = { HEAD, branches, parents }\` where \`HEAD\` is the current branch name. Merge \`branch\` into the current branch:

- If the other tip is already reachable from ours: return \`"up-to-date"\` and change nothing.
- If our tip is reachable from theirs: move our branch to their tip and return \`"fast-forward"\`.
- Otherwise create commit \`newId\` with parents \`[ourTip, theirTip]\`, move our branch to it and return \`"merge"\`.`,
      requirements: ["Never modify the other branch", "Fast-forward when possible", "Merge commits list our tip as the first parent"],
      starter: `function merge(repo, branch, newId) {
  const ours = repo.branches[repo.HEAD];
  const theirs = repo.branches[branch];
  repo.parents[newId] = [ours, theirs];
  repo.branches[repo.HEAD] = newId;
  return "merge";
}
`,
      hints: [
        "You need an `isAncestor(x, y)` helper: is `x` reachable from `y`?",
        "Check up-to-date first (`isAncestor(theirs, ours)`), then fast-forward (`isAncestor(ours, theirs)`).",
        "Only in the third case add `repo.parents[newId] = [ours, theirs]`.",
      ],
      tests: [
        { description: "fast-forward", call: `(() => { const r = { HEAD: "main", branches: { main: "B", f: "D" }, parents: { A: [], B: ["A"], C: ["B"], D: ["C"] } }; const k = merge(r, "f", "M"); return [k, r.branches.main, "M" in r.parents]; })()`, expected: ["fast-forward", "D", false] },
        { description: "three-way merge", call: `(() => { const r = { HEAD: "main", branches: { main: "C", f: "X" }, parents: { A: [], B: ["A"], C: ["B"], X: ["B"] } }; const k = merge(r, "f", "M"); return [k, r.branches.main, r.parents.M, r.branches.f]; })()`, expected: ["merge", "M", ["C", "X"], "X"] },
        { description: "already up to date", call: `(() => { const r = { HEAD: "main", branches: { main: "C", f: "B" }, parents: { A: [], B: ["A"], C: ["B"] } }; return [merge(r, "f", "M"), r.branches.main]; })()`, expected: ["up-to-date", "C"] },
        { description: "merging a branch into itself", call: `(() => { const r = { HEAD: "main", branches: { main: "B", copy: "B" }, parents: { A: [], B: ["A"] } }; return merge(r, "copy", "M"); })()`, expected: "up-to-date", hidden: true },
      ],
      solution: `function merge(repo, branch, newId) {
  const ours = repo.branches[repo.HEAD];
  const theirs = repo.branches[branch];
  const isAncestor = (x, y) => {
    const stack = [y];
    const seen = new Set();
    while (stack.length) {
      const c = stack.pop();
      if (c === x) return true;
      if (seen.has(c)) continue;
      seen.add(c);
      stack.push(...repo.parents[c]);
    }
    return false;
  };
  if (isAncestor(theirs, ours)) return "up-to-date";
  if (isAncestor(ours, theirs)) {
    repo.branches[repo.HEAD] = theirs;
    return "fast-forward";
  }
  repo.parents[newId] = [ours, theirs];
  repo.branches[repo.HEAD] = newId;
  return "merge";
}`,
      explanation: "The order of checks matters: identical tips are both ancestors of each other and must report up to date. The first parent is always the branch you were on, which is what makes `--first-parent` and `git revert -m 1` meaningful.",
    },
  ],

  quiz: [
    {
      id: "q-ff-commit",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A fast-forward merge creates a new commit.",
      answer: false,
      explanation: "A fast-forward only moves the branch pointer to the other tip. Use `--no-ff` to force a merge commit.",
    },
    {
      id: "q-merge-base",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "History: `A ← B ← C (main)` and `B ← X ← Y (feature)`. What does `git merge-base main feature` print?",
      options: ["A", "B", "C", "X"],
      answer: 1,
      explanation: "Both branches share A and B; B is the most recent common ancestor, so it is the best one.",
    },
    {
      id: "q-first-parent",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "You are on `main` and run `git merge feature`, creating merge commit M. What is `M^1`?",
      options: ["The tip of feature", "The previous tip of main", "The merge base", "M itself"],
      answer: 1,
      explanation: "The first parent of a merge commit is the branch you were on when merging.",
    },
    {
      id: "q-x-theirs",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "What does `git merge -X theirs feature` do?",
      options: [
        "Replaces your entire tree with feature's tree",
        "Performs a normal merge, resolving only conflicting hunks in favour of feature",
        "Discards feature's changes but records the merge",
        "Rebases your branch onto feature",
      ],
      answer: 1,
      optionNotes: ["Non-conflicting changes from your side are kept.", null, "That describes `-s ours` (the strategy).", "Merge does not rebase."],
      explanation: "`-X` passes an option to the merge strategy; `theirs` only affects hunks that would otherwise conflict.",
    },
    {
      id: "q-orig-head",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Which special ref records where your branch pointed before a merge, so you can undo it with `git reset --hard ____`?",
      accepted: ["ORIG_HEAD"],
      explanation: "Merge, rebase and reset record the previous HEAD in `ORIG_HEAD`.",
    },
  ],

  recap: [
    "Fast-forward: our tip is an ancestor of theirs; the pointer moves, no commit.",
    "Three-way merge: diverged branches are combined using the merge base; result is a two-parent commit.",
    "The merge base is the best common ancestor; criss-cross histories can have several.",
    "Per path/hunk: one-sided changes win automatically; different changes to the same region conflict.",
    "`--ff-only`, `--no-ff` and `--squash` choose the history shape; ort is the default strategy.",
  ],

  flashcards: [
    { id: "fc-ff", kind: "definition", front: "Fast-forward merge?", back: "Moving the current branch pointer forward to the other tip because ours is its ancestor. No new commit." },
    { id: "fc-mergebase", kind: "definition", front: "Merge base?", back: "The best common ancestor of two commits: common to both and not an ancestor of another common ancestor." },
    { id: "fc-noff", kind: "syntax", front: "Force a merge commit even if a fast-forward is possible?", back: "`git merge --no-ff <branch>`" },
    { id: "fc-ort", kind: "concept", front: "What is ort?", back: "Git's default merge strategy since 2.34: an in-memory, faster rewrite of the recursive strategy with better rename handling." },
  ],

  references: [
    { label: "git-scm: git-merge", url: "https://git-scm.com/docs/git-merge" },
    { label: "git-scm: git-merge-base", url: "https://git-scm.com/docs/git-merge-base" },
    { label: "Pro Git: Basic Branching and Merging", url: "https://git-scm.com/book/en/v2/Git-Branching-Basic-Branching-and-Merging" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 7: merge conflicts                                                  */
/* -------------------------------------------------------------------------- */

const mergeConflicts: Lesson = {
  slug: "merge-conflicts",
  title: "Merge Conflicts: Why They Happen and How to Resolve Them",
  level: "intermediate",
  minutes: 35,
  summary: "Read conflict markers, use the index stages to inspect each side, resolve confidently and prevent conflicts in the first place.",
  objectives: [
    "Explain exactly when Git reports a conflict",
    "Read conflict markers, including the diff3/zdiff3 base section",
    "Resolve content, delete/modify and rename conflicts and complete or abort the operation",
    "Reduce conflicts with small PRs, frequent integration and rerere",
  ],
  keyConcepts: ["Conflict markers", "ours / theirs", "Index stages 1/2/3", "merge.conflictStyle zdiff3", "git mergetool", "rerere", "Delete/modify conflict"],

  what: `A **merge conflict** happens when Git's three-way merge finds that both sides changed the **same region** of a file differently relative to the merge base (or made incompatible tree changes, such as one side deleting a file the other modified). Git cannot know which result you want, so it stops, writes both versions into the file between **conflict markers**, records the three versions in the index, and asks you to decide.

Conflicts are not errors. They are Git correctly refusing to guess. They occur during \`merge\`, \`rebase\`, \`cherry-pick\`, \`revert\`, \`stash pop\` and \`pull\`.`,

  why: `Conflicts are where bugs sneak in: a hasty resolution can silently drop a teammate's fix or produce code that compiles but is logically wrong (both sides' changes kept, but they no longer make sense together). Resolving conflicts confidently, and knowing how to abort and retry, is a core professional skill.

Understanding *why* conflicts happen also helps you avoid them: small, short-lived branches that integrate frequently rarely conflict, and formatting the whole codebase in an unrelated PR is a reliable way to create dozens.`,

  how: `When a path conflicts, Git:

1. Writes the file to the working directory with markers around each conflicting hunk. Non-conflicting hunks from both sides are already merged in.
2. Stores up to three versions in the index under **stage numbers**: \`1\` = base, \`2\` = ours (HEAD), \`3\` = theirs (the branch being merged). A normal entry is stage \`0\`.
3. Leaves \`MERGE_HEAD\` (the commit being merged) and \`MERGE_MSG\` in \`.git\` so \`git commit\` knows to create a merge commit.

You resolve by editing the file into its final form and running \`git add <file>\`, which replaces stages 1–3 with a single stage-0 entry. When no unmerged paths remain, \`git commit\` (or \`git merge --continue\`) finishes. \`git merge --abort\` restores the pre-merge state at any point.`,

  subtopics: [
    {
      title: "Reading conflict markers",
      body: `With the default style, a conflict shows *ours* (HEAD) above \`=======\` and *theirs* below. Setting \`merge.conflictStyle\` to \`zdiff3\` (Git 2.35+) adds the **base** section between \`|||||||\` and \`=======\`, which tells you what each side started from, and is strongly recommended.

During a **rebase**, "ours" is the branch being rebased *onto* (upstream) and "theirs" is your commit being replayed, the opposite of what many people expect (see the Rebase lesson).`,
      code: {
        language: "text",
        code: `function shippingCost(order) {
<<<<<<< HEAD
  const FREE_SHIPPING_THRESHOLD = 75;
||||||| 7e8f9a0 (merge base)
  const FREE_SHIPPING_THRESHOLD = 50;
=======
  const FREE_SHIPPING_THRESHOLD = 50;
  if (order.country !== "US") return 25;
>>>>>>> feature/international
  return order.total >= FREE_SHIPPING_THRESHOLD ? 0 : 7.5;
}`,
      },
    },
    {
      title: "Inspecting each side",
      body: `\`git status\` lists conflicted paths under *Unmerged paths* with a reason (\`both modified\`, \`deleted by them\`, \`both added\`). \`git diff\` during a conflict shows a *combined diff* against both parents. You can extract any stage directly:

- \`git show :1:path\` base, \`:2:path\` ours, \`:3:path\` theirs
- \`git checkout --ours path\` / \`--theirs path\` replaces the working file with one side entirely
- \`git log --merge -p path\` shows the commits on both sides that touched the file
- \`git mergetool\` opens a configured visual three-way tool (VS Code, IntelliJ, vimdiff, meld)`,
      code: {
        language: "bash",
        code: `$ git status
On branch main
You have unmerged paths.
  (fix conflicts and run "git commit")
  (use "git merge --abort" to abort the merge)

Unmerged paths:
  (use "git add <file>..." to mark resolution)
	both modified:   src/shipping.js
	deleted by them: src/legacy/rates.js
$ git ls-files -u
100644 3a1f... 1	src/shipping.js
100644 9b2e... 2	src/shipping.js
100644 c4d7... 3	src/shipping.js
100644 5e6f... 1	src/legacy/rates.js
100644 7a8b... 2	src/legacy/rates.js`,
      },
    },
    {
      title: "Tree-level conflicts",
      body: `Not all conflicts are inside files:

- **modify/delete**: one side edited a file the other deleted. Decide: keep it (\`git add path\`) or delete it (\`git rm path\`).
- **rename/rename**: both sides renamed the same file to different names.
- **add/add**: both sides created a file at the same path with different contents (shows as a content conflict with an empty base).
- **binary files**: no markers are possible; choose a side with \`--ours\` / \`--theirs\` or regenerate the file (e.g. lockfiles: take one side, then re-run the package manager).`,
    },
    {
      title: "Preventing and automating conflict resolution",
      body: `- Integrate often: rebase or merge main into long-running branches regularly, or better, keep branches short.
- Separate formatting and mass renames into their own PRs, coordinated with the team.
- Use \`.gitattributes\` merge drivers, e.g. \`CHANGELOG.md merge=union\` to keep both sides' lines.
- Enable **rerere** ("reuse recorded resolution"): \`git config --global rerere.enabled true\`. Git remembers how you resolved a conflict hunk and reapplies it automatically when the same conflict reappears, which is invaluable when repeatedly rebasing a long branch.`,
    },
  ],

  syntax: {
    code: {
      language: "bash",
      code: `git config --global merge.conflictStyle zdiff3
git status                       # list unmerged paths
git diff                         # combined diff of conflicts
git show :1:<path> | :2:<path> | :3:<path>   # base | ours | theirs
git checkout --ours|--theirs <path>          # take one side completely
git add <path>  |  git rm <path>             # mark resolved
git merge --continue  |  git commit          # finish
git merge --abort                            # give up, restore pre-merge state
git mergetool                                # visual three-way tool`,
    },
  },

  examples: [
    {
      id: "resolve-flow",
      title: "Resolving a content conflict end to end",
      level: "basic",
      language: "bash",
      code: `$ git merge feature/international
Auto-merging src/shipping.js
CONFLICT (content): Merge conflict in src/shipping.js
Automatic merge failed; fix conflicts and then commit the result.
$ code src/shipping.js           # edit: keep threshold 75 AND the non-US rule
$ grep -n '<<<<<<<\\|>>>>>>>' src/shipping.js || echo "no markers left"
no markers left
$ npm test                        # verify the combined behaviour
$ git add src/shipping.js
$ git merge --continue
[main 6c7d8e9] Merge branch 'feature/international'`,
      explanation: "The correct resolution here combines both intents: our new threshold and their international rule. Always search for leftover markers and run tests before marking a file resolved; `git diff --check` also flags leftover markers.",
    },
    {
      id: "line-merge-model",
      title: "Where conflicts come from: a line-level three-way merge",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Simplified: files have the same number of lines (only in-place edits).
function mergeLines(base, ours, theirs) {
  const out = [];
  let conflicts = 0;
  for (let i = 0; i < base.length; i++) {
    const [b, o, t] = [base[i], ours[i], theirs[i]];
    if (o === t || t === b) out.push(o);
    else if (o === b) out.push(t);
    else {
      conflicts++;
      out.push("<<<<<<< ours", o, "=======", t, ">>>>>>> theirs");
    }
  }
  return { out, conflicts };
}

const base = ["port=3000", "host=localhost", "debug=false"];
const ours = ["port=3000", "host=0.0.0.0", "debug=true"];
const theirs = ["port=8080", "host=localhost", "debug=verbose"];
const { out, conflicts } = mergeLines(base, ours, theirs);
console.log(out.join("\\n"));
console.log("conflicts:", conflicts);`,
      expectedOutput: `port=8080
host=0.0.0.0
<<<<<<< ours
debug=true
=======
debug=verbose
>>>>>>> theirs
conflicts: 1`,
      explanation: "Line 1 changed only on their side and line 2 only on ours, so both merge cleanly. Line 3 changed on both sides to different values: a conflict. Real Git works on hunks of a line diff (insertions and deletions shift line numbers), but the decision rule per region is exactly this.",
    },
    {
      id: "modify-delete",
      title: "Resolving a modify/delete conflict",
      level: "advanced",
      language: "bash",
      code: `$ git merge cleanup/remove-legacy
CONFLICT (modify/delete): src/legacy/rates.js deleted in cleanup/remove-legacy
and modified in HEAD. Version HEAD of src/legacy/rates.js left in tree.
Automatic merge failed; fix conflicts and then commit the result.
$ git log --merge --oneline -- src/legacy/rates.js
a9b8c7d (HEAD -> main) fix(rates): correct EU VAT
5f4e3d2 (cleanup/remove-legacy) chore: remove legacy rates module
$ # The VAT fix must be ported to the new module, then delete the old file
$ git rm src/legacy/rates.js
$ git commit -m "Merge cleanup/remove-legacy; port EU VAT fix to src/rates/eu.js"`,
      explanation: "`--merge` limits the log to commits from both sides that touched the conflicted path, explaining *why* the conflict happened. The right resolution is a decision, not a mechanical choice: here the fix is carried over and the deletion accepted.",
    },
    {
      id: "rerere",
      title: "Real-world: rerere on a long-running branch",
      level: "real-world",
      language: "bash",
      code: `$ git config --global rerere.enabled true
$ git rebase origin/main
CONFLICT (content): Merge conflict in src/config.ts
Recorded preimage for 'src/config.ts'
$ # resolve, git add, git rebase --continue
Recorded resolution for 'src/config.ts'.

# A week later, rebasing again hits the same conflict:
$ git rebase origin/main
CONFLICT (content): Merge conflict in src/config.ts
Resolved 'src/config.ts' using previous resolution.
$ git diff                       # verify the replayed resolution
$ git add src/config.ts && git rebase --continue`,
      explanation: "rerere stores conflict *preimages* and your *postimages* in `.git/rr-cache`. When an identical conflict hunk appears again, it applies your earlier resolution to the working tree. It still leaves the file for you to review and `git add`, unless `rerere.autoUpdate` is set.",
    },
  ],

  internals: `### Index stages

A conflicted path has up to three index entries with the same path but stage 1, 2 or 3. Stage 1 is missing for add/add conflicts (no base), stage 3 is missing when theirs deleted the file, and so on. Commands that need a single version (\`git commit\`, \`git write-tree\`) refuse to run while any stage > 0 exists, which is how Git stops you from committing an unresolved merge.

### State files

\`\`\`text
.git/MERGE_HEAD   commit(s) being merged (one per line for octopus merges)
.git/MERGE_MSG    prepared merge commit message, listing conflicts
.git/MERGE_MODE   options such as no-ff
.git/ORIG_HEAD    where HEAD was before the merge
.git/AUTO_MERGE   (2.42+) tree of the auto-merged result, for git diff AUTO_MERGE
\`\`\`

\`git merge --abort\` essentially runs \`git reset --merge ORIG_HEAD\`: it restores HEAD, index and tracked files while keeping unrelated uncommitted changes when possible.

### How the conflicting region is chosen

Git computes diffs base→ours and base→theirs, then walks both lists of hunks. Hunks that do not overlap (and are not adjacent) apply cleanly. Overlapping or touching hunks become a conflict. Because adjacency counts, two people editing *neighbouring* lines can conflict even though they did not touch the same line. The diff algorithm (\`diff.algorithm=histogram\`) can change hunk boundaries and therefore sometimes the conflicts reported.`,

  mistakes: [
    {
      title: "Committing leftover conflict markers",
      explanation: "Running `git add` only marks the file as resolved; it does not check content. Markers committed into source code break builds or, worse, configs.",
      wrong: { language: "bash", code: `git add -A && git commit --no-edit   # markers still in a file` },
      right: { language: "bash", code: `git diff --check            # reports leftover conflict markers\nnpm test\ngit add src/shipping.js && git commit --no-edit` },
    },
    {
      title: "Blindly taking one side",
      explanation: "`git checkout --theirs .` resolves everything instantly and silently discards every conflicting change from your side. Only take a whole side when you have verified the other side's change is obsolete.",
    },
    {
      title: "Panicking mid-merge",
      explanation: "If a merge or rebase goes wrong, you can always return to the starting point with `git merge --abort` (or `git rebase --abort`). Nothing is lost by aborting and retrying with a clearer head.",
    },
  ],

  bestPractices: [
    "Set `merge.conflictStyle=zdiff3` so you always see the base version.",
    "Understand both sides' intent (read the commits with `git log --merge`) before editing.",
    "Run the test suite on the resolved result before completing the merge.",
    "Enable `rerere` if you rebase long-lived branches repeatedly.",
    "Keep PRs small and integrate main frequently to keep conflicts rare and small.",
  ],

  interview: [
    {
      question: "When exactly does Git report a merge conflict?",
      answer: "When both sides changed the same or adjacent region of a file differently relative to the merge base, or made incompatible tree-level changes (modify/delete, rename/rename, add/add with different content). One-sided changes and identical changes on both sides merge automatically.",
      level: "intermediate",
    },
    {
      question: "What are index stages 1, 2 and 3?",
      answer: "During a conflict the index holds the base (1), ours/HEAD (2) and theirs (3) versions of the path. You can view them with `git show :N:path`. `git add` replaces them with a single stage-0 entry, marking the path resolved.",
      level: "advanced",
    },
    {
      question: "How do you undo a merge that went wrong?",
      answer: "If it is still in progress: `git merge --abort`. If it was committed but not pushed: `git reset --hard ORIG_HEAD` (or the pre-merge commit from the reflog). If it was pushed: `git revert -m 1 <merge-commit>` to create a commit that undoes it without rewriting shared history.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "merge3-lines",
      title: "Line-based three-way merge with grouped conflicts",
      difficulty: "hard",
      language: "javascript",
      prompt: `Implement \`merge3(base, ours, theirs)\` for three arrays of lines **of equal length** (only in-place edits). For each index: take the common value if both sides agree, the changed side if only one side changed, otherwise it is a conflict.

**Consecutive** conflicting lines must be grouped into a single block:

\`\`\`text
<<<<<<< ours
...our lines...
=======
...their lines...
>>>>>>> theirs
\`\`\`

Return \`{ lines, conflicts }\` where \`conflicts\` is the number of blocks.`,
      requirements: ["Resolve one-sided changes automatically", "Group consecutive conflicting lines into one block", "Count conflict blocks, not lines"],
      input: `merge3(["a", "b"], ["a", "B"], ["A", "b"])`,
      expectedOutput: `{ lines: ["A", "B"], conflicts: 0 }`,
      starter: `function merge3(base, ours, theirs) {
  const lines = [];
  let conflicts = 0;
  for (let i = 0; i < base.length; i++) {
    lines.push(ours[i]);
  }
  return { lines, conflicts };
}
`,
      hints: [
        "Classify each index as resolved (with a value) or conflicting.",
        "Keep a pending block `{ o: [], t: [] }`; while indices conflict, push into it.",
        "When a resolved line arrives (or at the end), flush the pending block with markers and increment `conflicts`.",
      ],
      tests: [
        { description: "clean merge of one-sided edits", call: `merge3(["a", "b"], ["a", "B"], ["A", "b"])`, expected: { lines: ["A", "B"], conflicts: 0 } },
        { description: "identical change on both sides", call: `merge3(["x"], ["y"], ["y"])`, expected: { lines: ["y"], conflicts: 0 } },
        { description: "single conflict", call: `merge3(["a", "b"], ["a", "1"], ["a", "2"])`, expected: { lines: ["a", "<<<<<<< ours", "1", "=======", "2", ">>>>>>> theirs"], conflicts: 1 } },
        { description: "consecutive conflicts grouped", call: `merge3(["a", "b", "c"], ["1", "2", "c"], ["x", "y", "c"])`, expected: { lines: ["<<<<<<< ours", "1", "2", "=======", "x", "y", ">>>>>>> theirs", "c"], conflicts: 1 } },
        { description: "two separate blocks", call: `merge3(["a", "b", "c"], ["1", "b", "3"], ["x", "b", "z"]).conflicts`, expected: 2, hidden: true },
        { description: "empty files", call: `merge3([], [], [])`, expected: { lines: [], conflicts: 0 }, hidden: true },
      ],
      solution: `function merge3(base, ours, theirs) {
  const lines = [];
  let conflicts = 0;
  let pending = null;
  const flush = () => {
    if (!pending) return;
    lines.push("<<<<<<< ours", ...pending.o, "=======", ...pending.t, ">>>>>>> theirs");
    conflicts++;
    pending = null;
  };
  for (let i = 0; i < base.length; i++) {
    const b = base[i], o = ours[i], t = theirs[i];
    if (o === t || t === b) { flush(); lines.push(o); }
    else if (o === b) { flush(); lines.push(t); }
    else {
      if (!pending) pending = { o: [], t: [] };
      pending.o.push(o);
      pending.t.push(t);
    }
  }
  flush();
  return { lines, conflicts };
}`,
      explanation: "Grouping adjacent conflicting lines mirrors how Git reports one conflict per overlapping hunk rather than per line. The decision rule (same → keep, one side changed → take it, both changed differently → conflict) is the heart of every three-way merge tool.",
    },
    {
      kind: "self-check",
      id: "practice-conflict",
      title: "Create, inspect and resolve a conflict",
      difficulty: "medium",
      language: "bash",
      prompt: "In a practice repository, deliberately create a conflict on the same line from two branches, inspect it with the index stages, resolve it by combining both intents, and complete the merge. Then repeat and abort instead.",
      requirements: ["Configure zdiff3 first", "Use `git show :1:` / `:2:` / `:3:`", "Complete one merge and abort another"],
      hints: ["Branch from a commit, change line 1 on both branches differently, merge.", "`git ls-files -u` lists the stages."],
      checklist: [
        "`git config merge.conflictStyle` prints `zdiff3`",
        "The conflicted file shows a `|||||||` base section",
        "`git show :1:file`, `:2:file` and `:3:file` print base, ours and theirs respectively",
        "After resolving, `git diff --check` reports nothing and `git log --graph` shows a merge commit with two parents",
        "In the second attempt, `git merge --abort` returns `git status` to a clean state on the original commit",
      ],
      solution: `git config --global merge.conflictStyle zdiff3
echo "timeout=30" > app.conf && git add app.conf && git commit -m "add config"
git switch -c tune && echo "timeout=60" > app.conf && git commit -am "raise timeout"
git switch main && echo "timeout=45" > app.conf && git commit -am "tune timeout"
git merge tune                         # CONFLICT (content)
git ls-files -u                        # stages 1, 2, 3
git show :1:app.conf; git show :2:app.conf; git show :3:app.conf
printf "timeout=60\\n" > app.conf      # decided: 60 wins after discussion
git diff --check && git add app.conf && git commit --no-edit
git log --oneline --graph -4
git reset --hard HEAD~1 && git merge tune && git merge --abort && git status`,
      explanation: "Seeing the three stages makes the abstract model concrete: the file in your editor is just a convenience view; the index holds the real state of the conflict until you `git add` a resolution.",
    },
  ],

  quiz: [
    {
      id: "q-conflict-when",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which situations produce a conflict during a three-way merge? (Select all that apply)",
      options: [
        "Both sides changed line 10 to different values",
        "Only one side changed line 10",
        "One side deleted a file the other side modified",
        "Both sides made the identical change to line 10",
      ],
      answers: [0, 2],
      explanation: "Different edits to the same region and modify/delete conflict. One-sided and identical changes resolve automatically.",
    },
    {
      id: "q-stage-numbers",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "During a merge conflict, what does `git show :3:src/app.js` print?",
      options: ["The merge base version", "Our (HEAD) version", "Their (incoming) version", "The working-directory version"],
      answer: 2,
      explanation: "Stage 1 = base, 2 = ours, 3 = theirs.",
    },
    {
      id: "q-mark-resolved",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "After editing a conflicted file, which command marks it as resolved? (`git ___ <file>`)",
      accepted: ["add", "git add"],
      explanation: "`git add` collapses stages 1–3 into a single resolved stage-0 entry.",
    },
    {
      id: "q-abort",
      format: "boolean",
      category: "scenario",
      difficulty: "easy",
      prompt: "`git merge --abort` returns the branch, index and tracked files to their state before the merge started.",
      answer: true,
      explanation: "It resets to `ORIG_HEAD` using a merge-safe reset, so you can retry cleanly.",
    },
  ],

  recap: [
    "Conflicts arise when both sides change the same (or adjacent) region differently, or make incompatible tree changes.",
    "Markers show ours / (base with zdiff3) / theirs; the index holds stages 1, 2, 3.",
    "Resolve by editing to the intended result, testing, then `git add` and `--continue`/commit.",
    "`--abort` always gets you back to the starting point.",
    "Prevent conflicts with small, short-lived branches; automate repeats with rerere.",
  ],

  flashcards: [
    { id: "fc-markers", kind: "syntax", front: "Order of sections in a zdiff3 conflict?", back: "`<<<<<<<` ours, `|||||||` base, `=======` theirs, `>>>>>>>`." },
    { id: "fc-stages", kind: "definition", front: "Index stages 1, 2, 3?", back: "Base, ours (HEAD), theirs (incoming)." },
    { id: "fc-rerere", kind: "concept", front: "What does rerere do?", back: "Records how you resolved a conflict hunk and reapplies that resolution when the same conflict appears again." },
    { id: "fc-diff-check", kind: "mistake", front: "How do you catch leftover conflict markers before committing?", back: "`git diff --check` (and a pre-commit hook or CI lint)." },
  ],

  references: [
    { label: "git-scm: git-merge (How conflicts are presented)", url: "https://git-scm.com/docs/git-merge#_how_conflicts_are_presented" },
    { label: "Pro Git: Advanced Merging", url: "https://git-scm.com/book/en/v2/Git-Tools-Advanced-Merging" },
    { label: "git-scm: git-rerere", url: "https://git-scm.com/docs/git-rerere" },
  ],
};

const branchingAndMerging: Module = {
  slug: "branching-and-merging",
  title: "Branching and Merging",
  level: "intermediate",
  introduction: `Branches let work happen in parallel; merging brings it back together. This module covers creating and switching branches (and why \`checkout\` was split into \`switch\` and \`restore\`), how Git decides between a fast-forward and a three-way merge using the merge base, and how to resolve the conflicts that occur when both sides change the same code.`,
  objectives: [
    "Create, switch, rename and delete branches safely",
    "Predict fast-forward vs three-way merge outcomes",
    "Compute and explain merge bases",
    "Resolve and prevent merge conflicts",
  ],
  lessons: [branches, merging, mergeConflicts],
  quiz: [
    {
      id: "m3-switch-checkout",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which pair of commands replaces the two jobs of `git checkout`?",
      options: ["branch and merge", "switch and restore", "reset and revert", "fetch and pull"],
      answer: 1,
      explanation: "Since Git 2.23, `switch` changes branches and `restore` restores files.",
    },
    {
      id: "m3-ff",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "`main` has not changed since you created `feature` and added 3 commits. What does `git switch main && git merge feature` do by default?",
      options: ["Creates a merge commit with two parents", "Fast-forwards main to feature's tip", "Squashes the 3 commits", "Reports a conflict"],
      answer: 1,
      explanation: "main is an ancestor of feature, so Git simply moves main forward.",
    },
    {
      id: "m3-base-role",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Without a merge base, Git could not tell whether a line missing on one side was deleted by that side or added by the other.",
      answer: true,
      explanation: "The base disambiguates who changed what, which is what makes automatic three-way merging possible.",
    },
    {
      id: "m3-conflict-side",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "In a merge conflict on `main` while merging `feature`, the section between `<<<<<<< HEAD` and `=======` (or `|||||||`) is…",
      options: ["feature's version", "main's version", "the merge base", "the final resolution"],
      answer: 1,
      explanation: "HEAD is the branch you are on (main), so the first section is ours.",
    },
    {
      id: "m3-delete-unmerged",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does `git branch -d spike` do if `spike` has commits not merged anywhere?",
      options: ["Deletes it", "Refuses with \"not fully merged\"", "Merges it first", "Moves it to the reflog"],
      answer: 1,
      explanation: "`-d` is the safe delete; `-D` forces it.",
    },
  ],
  assignment: {
    title: "Run a three-branch integration exercise",
    brief: "Simulate a small team: from one base commit create `feature/a`, `feature/b` and `hotfix`, each touching overlapping parts of a small config-driven app, then integrate them into main using different merge styles and resolve the resulting conflicts.",
    requirements: [
      "Produce at least one fast-forward merge and one true merge commit",
      "Produce and resolve at least one content conflict and one modify/delete conflict",
      "Use `git merge-base` to explain each merge's outcome before running it",
      "Configure `merge.conflictStyle zdiff3` and show the base section in one conflict",
    ],
    acceptanceCriteria: [
      "`git log --graph --oneline --all` shows the intended shape (one linear segment from a fast-forward, at least one two-parent commit)",
      "No conflict markers remain (`git grep -n '<<<<<<<'` returns nothing) and the app's tests pass",
      "A short write-up explains each conflict's cause and the reasoning behind the resolution",
    ],
    stretchGoals: ["Create a criss-cross merge and show `git merge-base --all` returning two commits."],
  },
  summary: [
    "Branches are cheap pointers; switching updates HEAD, the index and the working tree safely.",
    "Merges fast-forward when possible and otherwise create two-parent commits using the merge base.",
    "Conflicts are Git refusing to guess; resolve them with understanding, tests and `--abort` as a safety net.",
    "Small, short-lived branches are the best conflict prevention.",
  ],
};

export default branchingAndMerging;
