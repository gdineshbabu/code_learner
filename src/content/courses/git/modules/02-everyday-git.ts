import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 3: init, clone, add, commit                                         */
/* -------------------------------------------------------------------------- */

const recordingChanges: Lesson = {
  slug: "init-clone-add-commit",
  title: "Creating Repositories and Recording Changes: init, clone, add, commit",
  level: "beginner",
  minutes: 30,
  summary: "Start or copy a repository, configure your identity, stage changes and write good commits.",
  objectives: [
    "Create a repository with `git init` and copy one with `git clone`",
    "Configure user identity, default branch and line-ending settings",
    "Stage new, modified, deleted and renamed files with `git add` and `git rm`/`git mv`",
    "Write commits with clear messages and amend the last commit safely",
  ],
  keyConcepts: ["git init", "git clone", "origin", "Remote-tracking branch", "git add", "git commit", "--amend", "git config"],

  what: `These four commands start every Git workflow:

- \`git init\` turns a directory into a repository by creating an empty \`.git\` folder.
- \`git clone <url>\` copies an existing repository: all objects, all branches (as remote-tracking refs) and a checked-out working directory.
- \`git add <paths>\` copies the current content of files into the index (staging area).
- \`git commit\` records the index as a new commit on the current branch.

Together with \`git status\` (previous lesson), they form the edit → stage → commit loop you will run hundreds of times a day.`,

  why: `A commit is the unit of history. Every later operation (review, revert, cherry-pick, bisect, blame) works on commits, so **how you commit** determines how useful your history is. Small, focused commits with clear messages let a teammate (or you, in six months) understand *why* a line exists, revert a broken change without collateral damage and bisect a regression to one commit.

Cloning correctly matters too: knowing that \`origin/main\` is a *local snapshot* of the remote, not the remote itself, explains why your view can be stale and why \`git fetch\` exists.`,

  how: `**\`git init\`** creates \`.git/\` with \`HEAD\` pointing at \`refs/heads/<init.defaultBranch>\` (an *unborn* branch: the ref file does not exist until the first commit), plus empty \`objects/\` and \`refs/\` directories.

**\`git clone <url>\`**:

1. Runs \`git init\` in a new directory.
2. Adds a remote named \`origin\` with the URL and a fetch refspec \`+refs/heads/*:refs/remotes/origin/*\`.
3. Fetches every object reachable from the remote's branches and tags (as a packfile).
4. Creates remote-tracking refs \`origin/main\`, \`origin/feature-x\`, ….
5. Creates a local \`main\` that *tracks* \`origin/main\` and checks it out.

**\`git commit\`**:

1. Writes tree objects from the index (reusing cached tree ids for unchanged directories).
2. Writes a commit object: tree, parent = current HEAD commit, author/committer from config, message.
3. Moves the branch that HEAD points to (\`refs/heads/main\`) to the new commit and appends a reflog entry.`,

  subtopics: [
    {
      title: "git init and first-time configuration",
      body: `Configure your identity once per machine; every commit embeds it. Settings live at three levels: \`--system\` (all users), \`--global\` (\`~/.gitconfig\`) and \`--local\` (\`.git/config\`, the default); more specific levels win.

Since Git 2.28 you can choose the initial branch name with \`init.defaultBranch\`; most hosting services now default to \`main\`.`,
      code: {
        language: "bash",
        code: `git config --global user.name "Ada Lovelace"
git config --global user.email "ada@example.com"
git config --global init.defaultBranch main
git config --global core.autocrlf input   # macOS/Linux; use "true" on Windows
git config --global pull.rebase false     # or true; be explicit
git config --list --show-origin           # where each setting comes from

mkdir shop && cd shop
git init
# Initialized empty Git repository in /home/ada/shop/.git/`,
      },
    },
    {
      title: "git clone and remotes",
      body: `\`git clone\` accepts HTTPS (\`https://github.com/org/repo.git\`) and SSH (\`git@github.com:org/repo.git\`) URLs. SSH uses your SSH key; HTTPS uses a credential helper or personal access token.

Useful options:

- \`--depth 1\`: **shallow clone** with only the latest commit (fast CI checkouts; limited history operations).
- \`--filter=blob:none\`: **partial clone**: full commit history, but file contents are downloaded on demand.
- \`--branch <name>\`: check out a specific branch or tag.
- \`--bare\` / \`--mirror\`: no working directory (servers, backups).`,
      code: {
        language: "bash",
        code: `$ git clone git@github.com:acme/shop.git
Cloning into 'shop'...
remote: Enumerating objects: 1532, done.
remote: Counting objects: 100% (412/412), done.
remote: Compressing objects: 100% (201/201), done.
remote: Total 1532 (delta 260), reused 330 (delta 198), pack-reused 1120
Receiving objects: 100% (1532/1532), 2.31 MiB | 8.40 MiB/s, done.
Resolving deltas: 100% (912/912), done.
$ cd shop && git branch -a
* main
  remotes/origin/HEAD -> origin/main
  remotes/origin/feature/checkout
  remotes/origin/main
$ git remote -v
origin  git@github.com:acme/shop.git (fetch)
origin  git@github.com:acme/shop.git (push)`,
      },
    },
    {
      title: "git add, git rm and git mv",
      body: `\`git add\` stages new and modified files. \`git add -A\` (or \`git add .\` at the root, since Git 2.0) also stages deletions. \`git rm <file>\` deletes the file and stages the deletion; \`git mv old new\` is shorthand for move + \`git rm old\` + \`git add new\`.

Git does not record renames. \`git mv\` and a manual move followed by \`git add -A\` produce *identical* commits; \`git log --follow\` and \`git diff -M\` detect renames afterwards by content similarity (50% by default).`,
    },
    {
      title: "git commit and amending",
      body: `\`git commit\` opens your editor for a message; \`-m\` supplies it inline (use two \`-m\` flags for subject and body). \`git commit -a\` stages modifications to **tracked** files first (never new files).

\`git commit --amend\` replaces the last commit with a new one built from the current index (and optionally a new message). It creates a **new commit id**: the old commit is still in the reflog. Only amend commits you have not pushed to a shared branch, or you will force collaborators to reconcile diverged history.`,
      code: {
        language: "bash",
        code: `git commit -m "feat(cart): add discount codes" -m "Codes are validated server-side; see #142."
git add forgotten-file.js
git commit --amend --no-edit     # fold it into the previous commit
git commit --amend -m "feat(cart): support percentage discount codes"`,
      },
    },
  ],

  syntax: {
    code: {
      language: "bash",
      code: `git init [dir] [--initial-branch=main]
git clone <url> [dir] [--depth 1] [--filter=blob:none] [--branch <name>]
git add <pathspec>…   |  git add -A  |  git add -p
git rm [--cached] <path>     git mv <old> <new>
git commit [-m "subject" [-m "body"]] [-a] [--amend [--no-edit]]
git config [--global|--local] <key> <value>`,
    },
  },

  examples: [
    {
      id: "first-repo",
      title: "From empty folder to first commit",
      level: "basic",
      language: "bash",
      code: `$ mkdir notes-api && cd notes-api
$ git init
Initialized empty Git repository in /home/ada/notes-api/.git/
$ git status
On branch main

No commits yet

nothing to commit (create/copy files and use "git add" to track)
$ printf "node_modules/\\n.env\\n" > .gitignore
$ echo "# Notes API" > README.md
$ git add .gitignore README.md
$ git commit -m "chore: initial commit"
[main (root-commit) 3f2c1d4] chore: initial commit
 2 files changed, 3 insertions(+)
 create mode 100644 .gitignore
 create mode 100644 README.md`,
      explanation: "`(root-commit)` marks a commit with no parent. Before it, `main` was *unborn*: HEAD pointed at `refs/heads/main`, but that ref did not exist yet, which is why `git log` fails with \"does not have any commits yet\" in a fresh repository.",
    },
    {
      id: "commit-model",
      title: "What git commit does to refs",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const repo = {
  HEAD: "ref: refs/heads/main",
  refs: { "refs/heads/main": "c1" },
  commits: { c1: { parent: null, message: "init" } },
};
let counter = 1;

function commit(repo, message) {
  const id = "c" + ++counter;
  const isSymbolic = repo.HEAD.startsWith("ref: ");
  const current = isSymbolic ? repo.refs[repo.HEAD.slice(5)] ?? null : repo.HEAD;
  repo.commits[id] = { parent: current, message };
  if (isSymbolic) repo.refs[repo.HEAD.slice(5)] = id; // move the branch
  else repo.HEAD = id;                                 // detached: move HEAD
  return id;
}

commit(repo, "add cart");
console.log(repo.refs["refs/heads/main"], repo.commits.c2.parent);
repo.HEAD = "c1";                    // detach at c1
commit(repo, "experiment");
console.log(repo.HEAD, repo.refs["refs/heads/main"]);`,
      expectedOutput: `c2 c1
c3 c2`,
      explanation: "With a symbolic HEAD, committing moves the *branch*, and HEAD follows automatically. With a detached HEAD, only HEAD moves: `c3` is not on any branch, and switching back to `main` would leave it reachable only through the reflog.",
    },
    {
      id: "amend-new-id",
      title: "Amend creates a new commit",
      level: "advanced",
      language: "bash",
      code: `$ git log --oneline -1
a1b2c3d feat: add login form
$ git add src/login.css
$ git commit --amend --no-edit
[main e4f5a6b] feat: add login form
 2 files changed, 48 insertions(+)
$ git reflog -3
e4f5a6b HEAD@{0}: commit (amend): feat: add login form
a1b2c3d HEAD@{1}: commit: feat: add login form
9d8c7b6 HEAD@{2}: checkout: moving from feature to main`,
      explanation: "Amending never edits a commit (objects are immutable): it writes a new commit with the same parent and moves the branch to it. If `a1b2c3d` was already pushed, the remote branch and your local branch have now diverged, and pushing requires `--force-with-lease`.",
    },
    {
      id: "ci-clone",
      title: "Real-world: fast clones in CI and monorepos",
      level: "real-world",
      language: "bash",
      code: `# CI only needs the latest snapshot of one branch
git clone --depth 1 --branch release/2.4 https://github.com/acme/shop.git

# Huge monorepo: full history, file contents on demand, only some directories
git clone --filter=blob:none --sparse git@github.com:acme/monorepo.git
cd monorepo
git sparse-checkout set services/payments libs/shared

# Later need more history in a shallow clone (e.g. for a changelog)
git fetch --unshallow`,
      explanation: "Shallow clones are ideal for builds but break operations that need history, such as computing merge bases or changelogs; `actions/checkout` uses `fetch-depth: 1` by default for this reason, and you set `fetch-depth: 0` when you need full history. Partial clones keep history but fetch blobs lazily.",
    },
  ],

  internals: `### What the first commit creates

\`\`\`text
.git/objects/  3 blobs/trees + 1 commit (loose, zlib-compressed)
.git/refs/heads/main            ← created now (was unborn)
.git/logs/HEAD                  ← reflog entry "commit (initial): ..."
.git/logs/refs/heads/main
.git/index                      ← already up to date from git add
\`\`\`

### Author vs committer

A commit records two identities with timestamps. The **author** wrote the change; the **committer** last applied it. They differ after \`rebase\`, \`cherry-pick\` or \`git am\` of a patch: the original author is preserved while the committer and commit date update. GitHub shows both when they differ.

### Commit ids are not reproducible across machines

The commit object includes timestamps and identities, so the same tree committed twice gets two different ids. That is why "copying" a commit with cherry-pick or rebase always creates a new id even if the content is identical.

### Hooks

Before and after committing, Git runs optional scripts from \`.git/hooks/\` (or \`core.hooksPath\`): \`pre-commit\` (lint, format, block secrets), \`commit-msg\` (validate the message, e.g. Conventional Commits) and \`post-commit\`. Hooks are not cloned, so teams share them through tools such as Husky or pre-commit, and enforce the same checks again in CI.`,

  mistakes: [
    {
      title: "Committing with the wrong identity",
      explanation: "If `user.email` is unset or a work email is used on a personal project, commits are attributed to the wrong account and may not link to your GitHub profile. Set it globally and override per repository when needed.",
      right: { language: "bash", code: `git config --local user.email "ada@personal.dev"   # this repo only\ngit commit --amend --reset-author --no-edit         # fix the last commit` },
    },
    {
      title: "Amending a commit that others already pulled",
      explanation: "Amend rewrites the commit id. If teammates based work on the old commit, their history now diverges from yours. Amend only local, unpublished commits; otherwise add a new commit.",
    },
    {
      title: "Giant \"WIP\" commits",
      explanation: "One commit mixing a refactor, a feature and formatting changes is hard to review and impossible to revert cleanly. Commit each logical change separately.",
      wrong: { language: "bash", code: `git add -A\ngit commit -m "stuff"` },
      right: { language: "bash", code: `git add -p\ngit commit -m "refactor(cart): extract price calculation"\ngit add -p\ngit commit -m "feat(cart): apply discount codes"` },
    },
  ],

  bestPractices: [
    "Set `user.name`, `user.email` and `init.defaultBranch` before your first commit on a new machine.",
    "Write a short imperative subject (≤ 50–72 chars), a blank line, then a body explaining *why*.",
    "Commit one logical change at a time; each commit should build and pass tests.",
    "Add `.gitignore` in the very first commit so dependencies and secrets never enter history.",
    "Use `--depth 1` or `--filter=blob:none` for CI and huge repositories; use full clones for day-to-day development.",
  ],

  interview: [
    {
      question: "What does git clone do beyond copying files?",
      answer: "It initialises a repository, adds the `origin` remote with a fetch refspec, downloads all reachable objects as a packfile, creates remote-tracking refs (`origin/*`), creates a local branch tracking the remote's default branch, and checks it out.",
      level: "beginner",
    },
    {
      question: "What is the difference between `git commit -a` and `git add -A && git commit`?",
      answer: "`commit -a` automatically stages modifications and deletions of **tracked** files only; new untracked files are not included. `git add -A` stages everything, including new files.",
      level: "intermediate",
    },
    {
      question: "Why does `git commit --amend` change the commit id even if you only fix a typo in the message?",
      answer: "Objects are immutable and the id is a hash of the commit's content, which includes the message, tree, parents, identities and timestamps. Any change yields a new object with a new id; the branch is moved to it and the old commit remains in the reflog.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "parse-remote",
      title: "Parse a Git remote URL",
      difficulty: "easy",
      language: "javascript",
      prompt: "Implement `parseRemote(url)` that understands HTTPS URLs (`https://github.com/acme/shop.git`) and SCP-like SSH URLs (`git@github.com:acme/shop.git`). Return `{ protocol, host, owner, repo }` where `protocol` is `\"https\"` or `\"ssh\"` and `repo` has no `.git` suffix. Return `null` for anything else.",
      requirements: ["Support https:// URLs with or without `.git`", "Support `git@host:owner/repo(.git)`", "Strip the `.git` suffix", "Return null for unsupported input"],
      input: `parseRemote("git@github.com:acme/shop.git")`,
      expectedOutput: `{ protocol: "ssh", host: "github.com", owner: "acme", repo: "shop" }`,
      starter: `function parseRemote(url) {
  // Try an https pattern, then an scp-like ssh pattern.
  return null;
}
`,
      hints: [
        "Two regular expressions are enough: one for `https://host/owner/repo` and one for `git@host:owner/repo`.",
        "Make the `.git` suffix optional with `(?:\\.git)?$`.",
        "Use capture groups for host, owner and repo, e.g. `/^git@([^:]+):([^/]+)\\/(.+?)(?:\\.git)?$/`.",
      ],
      tests: [
        { description: "ssh URL", call: `parseRemote("git@github.com:acme/shop.git")`, expected: { protocol: "ssh", host: "github.com", owner: "acme", repo: "shop" } },
        { description: "https URL", call: `parseRemote("https://gitlab.com/team/api.git")`, expected: { protocol: "https", host: "gitlab.com", owner: "team", repo: "api" } },
        { description: "https without .git", call: `parseRemote("https://github.com/acme/web")`, expected: { protocol: "https", host: "github.com", owner: "acme", repo: "web" } },
        { description: "unsupported", call: `parseRemote("ftp://example.com/x")`, expected: null },
        { description: "repo name containing dots", call: `parseRemote("git@github.com:acme/my.site.git")`, expected: { protocol: "ssh", host: "github.com", owner: "acme", repo: "my.site" }, hidden: true },
      ],
      solution: `function parseRemote(url) {
  let m = url.match(/^https:\\/\\/([^/]+)\\/([^/]+)\\/(.+?)(?:\\.git)?$/);
  if (m) return { protocol: "https", host: m[1], owner: m[2], repo: m[3] };
  m = url.match(/^git@([^:]+):([^/]+)\\/(.+?)(?:\\.git)?$/);
  if (m) return { protocol: "ssh", host: m[1], owner: m[2], repo: m[3] };
  return null;
}`,
      explanation: "The lazy `(.+?)` followed by an optional `.git` and `$` makes the suffix strip correctly while keeping dots inside the name. Tools such as the GitHub CLI do exactly this to figure out which repository a clone belongs to from `git remote get-url origin`.",
    },
    {
      kind: "code",
      id: "commit-sim",
      title: "Simulate git commit",
      difficulty: "medium",
      language: "javascript",
      prompt: `A repository is \`{ HEAD, refs, commits }\`. \`HEAD\` is either \`"ref: refs/heads/<name>"\` or a raw commit id. Implement \`commit(repo, id, message)\` that adds \`commits[id] = { parent, message }\` and moves the right pointer, then returns \`repo\`.

- On a branch, \`parent\` is the branch's current commit (or \`null\` if the branch is unborn) and the **branch ref** moves.
- In detached HEAD, \`parent\` is HEAD's commit and **HEAD** itself moves.`,
      requirements: ["Handle symbolic and detached HEAD", "Handle an unborn branch (first commit)", "Never change HEAD when it is symbolic"],
      starter: `function commit(repo, id, message) {
  repo.commits[id] = { parent: null, message };
  return repo;
}
`,
      hints: [
        "Check `repo.HEAD.startsWith(\"ref: \")` to know whether HEAD is symbolic.",
        "The ref name is `repo.HEAD.slice(5)`; its current value may be `undefined` for an unborn branch, so use `?? null`.",
        "On a branch, set `repo.refs[name] = id`; otherwise set `repo.HEAD = id`.",
      ],
      tests: [
        { description: "first commit on unborn main", call: `(() => { const r = commit({ HEAD: "ref: refs/heads/main", refs: {}, commits: {} }, "a", "init"); return [r.refs["refs/heads/main"], r.commits.a.parent, r.HEAD]; })()`, expected: ["a", null, "ref: refs/heads/main"] },
        { description: "second commit has parent", call: `(() => { const r = { HEAD: "ref: refs/heads/main", refs: { "refs/heads/main": "a" }, commits: { a: { parent: null, message: "init" } } }; commit(r, "b", "next"); return [r.refs["refs/heads/main"], r.commits.b.parent]; })()`, expected: ["b", "a"] },
        { description: "detached HEAD moves HEAD only", call: `(() => { const r = { HEAD: "a", refs: { "refs/heads/main": "b" }, commits: { a: { parent: null, message: "x" } } }; commit(r, "c", "exp"); return [r.HEAD, r.refs["refs/heads/main"], r.commits.c.parent]; })()`, expected: ["c", "b", "a"] },
        { description: "commits on feature branch leave main alone", call: `(() => { const r = { HEAD: "ref: refs/heads/feat", refs: { "refs/heads/main": "a", "refs/heads/feat": "a" }, commits: { a: { parent: null, message: "x" } } }; commit(r, "f1", "f"); return r.refs; })()`, expected: { "refs/heads/main": "a", "refs/heads/feat": "f1" }, hidden: true },
      ],
      solution: `function commit(repo, id, message) {
  if (repo.HEAD.startsWith("ref: ")) {
    const name = repo.HEAD.slice(5);
    repo.commits[id] = { parent: repo.refs[name] ?? null, message };
    repo.refs[name] = id;
  } else {
    repo.commits[id] = { parent: repo.HEAD, message };
    repo.HEAD = id;
  }
  return repo;
}`,
      explanation: "This is the last step of `git commit` (`update-ref` on whatever HEAD resolves to). It also explains detached HEAD: with no branch to move, HEAD itself moves, so the new commits are referenced by nothing else once you switch away.",
    },
    {
      kind: "self-check",
      id: "setup-and-commit",
      title: "Configure Git and make three meaningful commits",
      difficulty: "easy",
      language: "bash",
      prompt: "On your machine, configure Git, create a new project repository and make three focused commits (ignore file, initial code, one feature), then amend the last one to include a forgotten file.",
      requirements: ["Global identity and default branch configured", "A .gitignore in the first commit", "Use --amend once"],
      hints: ["`git config --global --list` shows what is set.", "Check `git log --stat` to confirm what each commit contains."],
      checklist: [
        "`git config --global user.name`, `user.email` and `init.defaultBranch` all print values",
        "`git log --oneline` shows exactly three commits with imperative subjects",
        "`git show --stat HEAD~2` lists `.gitignore`",
        "`git reflog` shows a `commit (amend)` entry",
        "`git status` reports a clean working tree",
      ],
      solution: `git config --global user.name "Ada Lovelace"
git config --global user.email "ada@example.com"
git config --global init.defaultBranch main
git init notes-app && cd notes-app
printf "node_modules/\\n.env\\n" > .gitignore && git add .gitignore && git commit -m "chore: add gitignore"
echo "console.log('notes');" > index.js && git add index.js && git commit -m "feat: add entry point"
echo "export const add = (n) => n;" > notes.js && git add notes.js && git commit -m "feat: add notes module"
echo "# Notes" > README.md && git add README.md && git commit --amend --no-edit
git log --oneline && git reflog -2`,
      explanation: "The amend replaced the third commit with a new one that also contains README.md; the reflog keeps the replaced commit reachable for recovery.",
    },
  ],

  quiz: [
    {
      id: "q-clone-branches",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "After `git clone`, how many *local* branches do you usually have?",
      options: ["One per branch on the remote", "One: the remote's default branch", "None until you run git checkout", "Two: main and origin"],
      answer: 1,
      explanation: "Clone creates remote-tracking refs for every remote branch (`origin/*`) but only one local branch, tracking the remote's default branch. `git switch feature-x` later creates a local branch from `origin/feature-x` automatically.",
    },
    {
      id: "q-commit-a",
      format: "boolean",
      category: "bug",
      difficulty: "medium",
      prompt: "`git commit -a -m \"Add feature\"` will include a brand-new file `feature.js` that has never been added.",
      answer: false,
      explanation: "`-a` only stages changes to already tracked files. New files must be added with `git add` first.",
    },
    {
      id: "q-amend",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You pushed commit `a1b2` to a shared branch, then ran `git commit --amend`. What happens on `git push`?",
      options: ["It succeeds normally", "It is rejected as non-fast-forward because history diverged", "Git merges the two commits automatically", "The remote commit is edited in place"],
      answer: 1,
      explanation: "The amended commit replaces `a1b2` locally, so the remote tip is no longer an ancestor of your tip. The push is rejected unless forced; forcing rewrites shared history.",
    },
    {
      id: "q-shallow",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the command to clone only the latest commit: `git clone --_____ 1 <url>`",
      accepted: ["depth", "--depth"],
      explanation: "`--depth 1` creates a shallow clone with history truncated to one commit.",
    },
  ],

  recap: [
    "`git init` creates `.git/` with an unborn default branch; `git clone` copies all objects and sets up `origin`.",
    "Remote-tracking refs (`origin/main`) are your local snapshot of the remote's branches.",
    "`git add` stages new/modified files; `git rm` and `git mv` stage deletions and moves; renames are detected, not stored.",
    "`git commit` writes trees and a commit from the index, then moves the current branch.",
    "`--amend` replaces the last commit with a new id; avoid it on pushed commits.",
  ],

  flashcards: [
    { id: "fc-unborn", kind: "concept", front: "What is an unborn branch?", back: "A branch HEAD points to whose ref file does not exist yet (before the first commit in a new repository)." },
    { id: "fc-origin", kind: "definition", front: "What is `origin`?", back: "The default name `git clone` gives the remote you cloned from." },
    { id: "fc-commit-a", kind: "mistake", front: "Does `git commit -a` include new files?", back: "No. It only stages changes to tracked files." },
    { id: "fc-amend", kind: "syntax", front: "Add a forgotten file to the last commit without changing the message?", back: "`git add file && git commit --amend --no-edit`" },
  ],

  references: [
    { label: "git-scm: git-clone", url: "https://git-scm.com/docs/git-clone" },
    { label: "git-scm: git-commit", url: "https://git-scm.com/docs/git-commit" },
    { label: "Pro Git: Getting a Git Repository", url: "https://git-scm.com/book/en/v2/Git-Basics-Getting-a-Git-Repository" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 4: log and diff                                                     */
/* -------------------------------------------------------------------------- */

const logAndDiff: Lesson = {
  slug: "log-and-diff",
  title: "Inspecting History: git log, Revision Syntax and git diff",
  level: "beginner",
  minutes: 35,
  summary: "Walk the commit graph with git log, name commits with revision syntax and ranges, and read diffs between any two snapshots.",
  objectives: [
    "Filter and format `git log` output to answer real questions",
    "Use revision syntax: `HEAD~2`, `HEAD^2`, `main..feature`, `A...B`",
    "Explain that log lists commits *reachable* from the given refs",
    "Read unified diff output and choose the right `git diff` form",
  ],
  keyConcepts: ["Reachability", "git log", "Revision syntax", "Two-dot range", "Three-dot range", "Unified diff", "Hunk", "git diff --staged"],

  what: `\`git log\` lists commits by walking the commit graph backwards from one or more starting points (HEAD by default), following parent links. \`git diff\` compares two snapshots (two commits, or a commit and the index, or the index and the working directory) and prints the differences as a **unified diff**.

Together with **revision syntax** (ways to name commits such as \`HEAD~3\` or \`main..feature\`), these commands let you answer questions like "what changed in the last release?", "which commits are on my branch but not on main?" and "who changed this function and why?".`,

  why: `Debugging, code review, release notes and incident response all start with history:

- "What changed between the last good deploy and now?" → \`git log v2.3.0..v2.4.0\`
- "What will my pull request contain?" → \`git diff main...feature\`
- "When was this config value introduced?" → \`git log -S "maxRetries" -p\`
- "Who touched the payment module recently?" → \`git log --since=2.weeks -- src/payments\`

Fluency with these commands is the difference between guessing and knowing.`,

  how: `**Log is a graph walk.** \`git log X\` starts at commit X, outputs it, then visits its parents, and so on, using a priority queue ordered by commit date (so output is newest first, interleaving branches). A commit is printed once even if reachable via several paths.

**Ranges are set operations on reachability**:

- \`A..B\` = commits reachable from B **but not** from A (e.g. "what is on feature that main doesn't have").
- \`A...B\` = commits reachable from either but **not both** (the symmetric difference).
- \`^A B\` is the same as \`A..B\`; \`--not\` negates several refs.

**Diff compares trees.** For two commits Git compares their root trees: identical sub-tree ids are skipped instantly (the payoff of content addressing), and only differing blobs are diffed line by line with the Myers algorithm (default) to produce hunks.`,

  subtopics: [
    {
      title: "git log: formatting and filtering",
      body: `The most useful options:

- \`--oneline --graph --decorate --all\`: compact graph of every branch.
- \`-p\` (patch) and \`--stat\`: show what each commit changed.
- \`-n 5\`, \`--since\`, \`--until\`, \`--author\`: limit by count, date or author.
- \`--grep=<regex>\`: search commit messages.
- \`-S <string>\` ("pickaxe"): commits that changed the number of occurrences of a string; \`-G <regex>\` matches changed lines.
- \`-- <path>\`: only commits touching that path; add \`--follow\` for a single file across renames.
- \`--first-parent\`: follow only first parents, showing the mainline of a merge-based history.`,
      code: {
        language: "bash",
        code: `$ git log --oneline --graph --decorate -6
* 9f1e2d3 (HEAD -> main, origin/main) Merge pull request #88 from acme/feat/coupons
|\\
| * 4c5b6a7 feat(cart): apply coupon codes
| * 1a2b3c4 refactor(cart): extract pricing module
|/
* 7e8f9a0 fix(api): retry on 503
* 2d3e4f5 chore(deps): bump express to 5.1.0
* 0a9b8c7 docs: add API examples`,
      },
    },
    {
      title: "Revision syntax: naming commits",
      body: `- \`HEAD~n\`: the n-th **first-parent** ancestor (\`HEAD~1\` = parent, \`HEAD~2\` = grandparent).
- \`HEAD^n\`: the n-th **parent** of a merge commit (\`HEAD^1\` first parent, \`HEAD^2\` the merged-in branch). \`HEAD^\` = \`HEAD^1\` = \`HEAD~1\`.
- \`main@{yesterday}\`, \`HEAD@{3}\`: reflog-based positions (local only).
- \`v1.2.0^{tree}\`, \`HEAD:src/app.js\`: the tree of a commit, a file at a commit.
- \`:/fix login\`: the youngest commit whose message matches.

\`git rev-parse <rev>\` resolves any of these to a full id.`,
      code: {
        language: "text",
        code: `G   H   I   J
 \\ /     \\ /
  D   E   F
   \\  |  / \\
    \\ | /   |
     \\|/    |
      B     C
       \\   /
        \\ /
         A          (diagram from the gitrevisions manual; parents are listed left to right)

A^  = A^1 = A~1 = B        A^2 = C
A^^ = A~2 = D              B^2 = E        B^3 = F
A~3 = G                    D^2 = H        F^ = I        F^2 = J`,
      },
    },
    {
      title: "Ranges: two dots and three dots",
      body: `For **log**, \`main..feature\` shows commits on feature not yet on main (what a PR would add). \`main...feature\` shows commits on either side since they diverged.

For **diff** the meaning differs and confuses many people: \`git diff A..B\` is the same as \`git diff A B\` (compare two snapshots), while \`git diff A...B\` compares the **merge base** of A and B with B. That is what a pull request page shows: only the changes introduced on the branch, ignoring what landed on main meanwhile.`,
      code: {
        language: "bash",
        code: `git log main..feature          # commits the PR adds
git log feature..main          # commits main gained since you branched
git log --left-right main...feature   # < for main-only, > for feature-only
git diff main...feature        # what the PR changes (from merge base)
git diff main feature          # full snapshot difference (includes main's new work, reversed)`,
      },
    },
    {
      title: "git diff: which trees are compared",
      body: `| Command | Compares |
|---|---|
| \`git diff\` | index → working directory (unstaged) |
| \`git diff --staged\` | HEAD → index (staged) |
| \`git diff HEAD\` | HEAD → working directory (all uncommitted) |
| \`git diff A B\` | commit A → commit B |
| \`git diff A...B\` | merge-base(A,B) → B |
| \`git diff --stat\`, \`--name-only\`, \`--word-diff\` | summary / file names / word-level |

A unified diff hunk header \`@@ -10,6 +10,7 @@\` means: in the old file the hunk starts at line 10 and spans 6 lines; in the new file it starts at line 10 and spans 7. Lines start with a space (context), \`-\` (removed) or \`+\` (added).`,
    },
  ],

  syntax: {
    code: {
      language: "bash",
      code: `git log [<rev>…] [--oneline] [--graph] [--all] [-p|--stat] [-n N]
        [--author=<re>] [--grep=<re>] [-S <str>] [--since=<date>] [-- <path>]
git log A..B   |   git log A...B --left-right   |   git log --first-parent
git show <rev>[:<path>]
git diff [--staged] [<A> [<B>]] [-- <path>]   |   git diff A...B
git blame -L 40,60 src/cart.js`,
    },
  },

  examples: [
    {
      id: "log-reachable",
      title: "git log as a graph walk",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Each commit lists its parents (first parent first) and a timestamp.
const commits = {
  A: { parents: [], time: 1 },
  B: { parents: ["A"], time: 2 },
  C: { parents: ["B"], time: 3 },   // main
  F: { parents: ["B"], time: 4 },   // feature
  M: { parents: ["C", "F"], time: 5 }, // merge on main
};

function log(start) {
  const seen = new Set();
  const queue = [start];
  const out = [];
  while (queue.length) {
    queue.sort((a, b) => commits[b].time - commits[a].time); // newest first
    const id = queue.shift();
    if (seen.has(id)) continue;
    seen.add(id);
    out.push(id);
    queue.push(...commits[id].parents);
  }
  return out;
}

console.log(log("M").join(" "));
console.log(log("F").join(" "));`,
      expectedOutput: `M F C B A
F B A`,
      explanation: "Starting at the merge `M`, the walk visits both parents and prints each commit once, newest first, which is exactly `git log`'s default order. From `F` the main-only commits `C` and `M` are not reachable, so they do not appear: a branch's history is simply what is reachable from its tip.",
    },
    {
      id: "range-model",
      title: "Two-dot and three-dot ranges as set operations",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const parents = { A: [], B: ["A"], C: ["B"], D: ["C"], X: ["B"], Y: ["X"] };
// main = D, feature = Y; they diverged after B

function reachable(id, acc = new Set()) {
  if (acc.has(id)) return acc;
  acc.add(id);
  for (const p of parents[id]) reachable(p, acc);
  return acc;
}

const main = reachable("D");
const feature = reachable("Y");
const twoDot = [...feature].filter((c) => !main.has(c));            // main..feature
const threeDot = [...new Set([...main, ...feature])]
  .filter((c) => !(main.has(c) && feature.has(c)));                 // main...feature

console.log("main..feature :", twoDot);
console.log("main...feature:", threeDot);`,
      expectedOutput: `main..feature : [ 'Y', 'X' ]
main...feature: [ 'D', 'C', 'Y', 'X' ]`,
      explanation: "`main..feature` keeps commits reachable from feature minus those reachable from main: the commits your pull request adds. `main...feature` is the symmetric difference: everything either side has that the other lacks since the common ancestor `B`.",
    },
    {
      id: "pickaxe",
      title: "Finding when a line was introduced",
      level: "advanced",
      language: "bash",
      code: `$ git log -S "MAX_RETRIES" --oneline -- src/
7e8f9a0 fix(api): retry on 503
$ git show 7e8f9a0 -- src/api/client.js
commit 7e8f9a0c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a
Author: Grace Hopper <grace@example.com>
Date:   Tue Nov 18 14:02:11 2025 +0000

    fix(api): retry on 503

    The payments provider returns 503 during deploys.

diff --git a/src/api/client.js b/src/api/client.js
index 3f4e5d6..8a9b0c1 100644
--- a/src/api/client.js
+++ b/src/api/client.js
@@ -1,4 +1,6 @@
 import { fetchJson } from "./http.js";
+
+const MAX_RETRIES = 3;

 export async function charge(order) {
$ git blame -L 3,3 src/api/client.js
7e8f9a0c (Grace Hopper 2025-11-18 14:02:11 +0000 3) const MAX_RETRIES = 3;`,
      explanation: "`-S` finds commits where the count of a string changed (added or removed), `git show` displays the commit with its diff, and `git blame` attributes each current line to the last commit that touched it. The commit body explains *why*, which is exactly why good messages matter.",
    },
    {
      id: "release-notes",
      title: "Real-world: release notes and PR previews",
      level: "real-world",
      language: "bash",
      code: `# Commits between two release tags, merges excluded, as a bullet list
$ git log v2.3.0..v2.4.0 --no-merges --pretty=format:"- %s (%an, %h)"
- feat(cart): apply coupon codes (Ada Lovelace, 4c5b6a7)
- refactor(cart): extract pricing module (Ada Lovelace, 1a2b3c4)
- fix(api): retry on 503 (Grace Hopper, 7e8f9a0)

# Files a pull request touches, relative to where it branched from main
$ git fetch origin
$ git diff --stat origin/main...HEAD
 src/cart/pricing.js | 42 ++++++++++++++++++++++++++
 src/cart/index.js   | 17 +++--------
 2 files changed, 47 insertions(+), 12 deletions(-)`,
      explanation: "Range syntax plus `--pretty=format` turns history into release notes. The three-dot diff against `origin/main` mirrors what GitHub shows in the *Files changed* tab. Always fetch first: `origin/main` is only as fresh as your last fetch.",
    },
  ],

  visualization: {
    id: "git-graph",
    caption: "Create a couple of branches and commits, then trace which commits are reachable from each branch tip. Everything `git log <branch>` shows is exactly that reachable set.",
  },

  internals: `### Commit ordering

By default \`git log\` uses a date-ordered priority queue over the frontier of unvisited commits. \`--topo-order\` guarantees no parent is shown before all its children and keeps branch lines together; \`--date-order\` does the same but sorts by commit date; \`--reverse\` flips the output.

### The commit-graph file

Walking millions of commits by parsing each commit object is slow. Git maintains \`.git/objects/info/commit-graph\`, a compact binary file storing each commit's parents, root tree, commit date and **generation number** (its distance from a root). Generation numbers let Git stop walks early: if a commit's generation is lower than every commit you are looking for, none of its ancestors can be them. \`git log --graph\`, \`merge-base\` and \`branch --contains\` all benefit. It is updated by \`git gc\` and \`git maintenance\`.

### How diffs are computed

Tree-to-tree comparison recurses only into sub-trees whose ids differ. For changed blobs, Git runs a line-based diff (Myers by default; \`--patience\` and \`--histogram\` often give more readable hunks for moved code). Rename detection (\`-M\`) pairs deleted and added files whose contents are at least 50% similar.

> [!NOTE]
> Diffs are *views*, not stored data. Two tools (or two diff algorithms) can show the same change as different hunks; the underlying snapshots are identical.`,

  mistakes: [
    {
      title: "Using two dots with git diff when you mean the PR changes",
      explanation: "`git diff main..feature` compares the two tips, so changes merged into main after you branched show up as reversed edits. Use three dots to compare against the merge base.",
      wrong: { language: "bash", code: `git diff main..feature   # includes main's newer work, reversed` },
      right: { language: "bash", code: `git diff main...feature  # only what feature introduced` },
    },
    {
      title: "Reading a stale origin/main",
      explanation: "`origin/main` is updated only by `fetch`/`pull`. Comparing against it without fetching gives answers about the remote as it was at your last fetch.",
      right: { language: "bash", code: `git fetch origin && git log --oneline HEAD..origin/main` },
    },
    {
      title: "Confusing `HEAD~2` and `HEAD^2`",
      explanation: "`HEAD~2` is the grandparent along first parents. `HEAD^2` is the *second parent* of a merge, and fails on a non-merge commit with `unknown revision`.",
    },
  ],

  bestPractices: [
    "Create an alias such as `git config --global alias.lg \"log --oneline --graph --decorate --all\"`.",
    "Use `git diff --staged` before committing and `git diff origin/main...HEAD` before opening a PR.",
    "Search history with `-S`/`-G` and `--grep` instead of scrolling.",
    "Use `--first-parent` on a merge-based main branch to see one entry per merged PR.",
    "Run `git maintenance start` on large repositories to keep the commit-graph and packs fresh.",
  ],

  interview: [
    {
      question: "What is the difference between `git log main..feature` and `git log main...feature`?",
      answer: "Two dots: commits reachable from feature but not from main (what feature adds). Three dots: the symmetric difference, commits reachable from exactly one of them (both sides' unique work since the merge base). With `--left-right`, each commit is marked with which side it came from.",
      level: "intermediate",
    },
    {
      question: "Why does a pull request diff use the merge base rather than the tip of main?",
      answer: "Reviewers want only the changes the branch introduces. Diffing against main's tip would also show (reversed) everything merged into main since the branch was created. `git diff main...feature` diffs merge-base(main, feature) against feature.",
      level: "intermediate",
    },
    {
      question: "How would you find the commit that introduced a particular function call?",
      answer: "Use the pickaxe: `git log -S 'callName(' -p` lists commits that changed the number of occurrences, oldest one being the introduction (add `--reverse`). `git log -L :funcName:file.js` traces a function's history, and `git blame` shows the last commit per line. For behavioural regressions, `git bisect` binary-searches history.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "git-log",
      title: "Implement git log",
      difficulty: "medium",
      language: "javascript",
      prompt: "`commits` maps ids to `{ parents: string[], time: number }`. Implement `log(commits, start)` returning the ids reachable from `start` (including it), **each exactly once**, sorted newest first by `time` (ties broken by id ascending). Return `[]` if `start` is not in `commits`.",
      requirements: ["Follow all parents, not just the first", "Visit each commit once even if reachable via several paths", "Sort by time descending, then id ascending"],
      input: `log({ A: { parents: [], time: 1 }, B: { parents: ["A"], time: 2 } }, "B")`,
      expectedOutput: `["B", "A"]`,
      starter: `function log(commits, start) {
  const out = [];
  let id = start;
  while (id) {
    out.push(id);
    id = commits[id].parents[0];
  }
  return out;
}
`,
      hints: [
        "The starter only follows first parents. A merge has several parents, so you need a stack or queue.",
        "Keep a `Set` of visited ids so diamond-shaped histories do not produce duplicates.",
        "Collect everything first, then sort with `(a, b) => commits[b].time - commits[a].time || (a < b ? -1 : 1)`.",
      ],
      tests: [
        { description: "linear history", call: `log({ A: { parents: [], time: 1 }, B: { parents: ["A"], time: 2 } }, "B")`, expected: ["B", "A"] },
        { description: "merge commit visits both sides once", call: `log({ A: { parents: [], time: 1 }, B: { parents: ["A"], time: 2 }, C: { parents: ["A"], time: 3 }, M: { parents: ["B", "C"], time: 4 } }, "M")`, expected: ["M", "C", "B", "A"] },
        { description: "unknown start", call: `log({ A: { parents: [], time: 1 } }, "Z")`, expected: [] },
        { description: "side branch not reachable", call: `log({ A: { parents: [], time: 1 }, B: { parents: ["A"], time: 2 }, X: { parents: ["A"], time: 3 } }, "B")`, expected: ["B", "A"], hidden: true },
        { description: "ties sorted by id", call: `log({ R: { parents: [], time: 1 }, b: { parents: ["R"], time: 5 }, a: { parents: ["R"], time: 5 }, M: { parents: ["b", "a"], time: 9 } }, "M")`, expected: ["M", "a", "b", "R"], hidden: true },
      ],
      solution: `function log(commits, start) {
  if (!(start in commits)) return [];
  const seen = new Set();
  const stack = [start];
  while (stack.length) {
    const id = stack.pop();
    if (seen.has(id)) continue;
    seen.add(id);
    for (const p of commits[id].parents) stack.push(p);
  }
  return [...seen].sort((a, b) => commits[b].time - commits[a].time || (a < b ? -1 : 1));
}`,
      explanation: "Reachability is a plain graph traversal with a visited set; the order is a separate concern. Real Git combines both with a date-ordered priority queue so it can stream output without visiting the whole graph first, and uses generation numbers to stop early.",
    },
    {
      kind: "code",
      id: "git-range",
      title: "Implement main..feature",
      difficulty: "medium",
      language: "javascript",
      prompt: "`parents` maps each commit id to an array of parent ids. Implement `range(parents, from, to)` returning the commits reachable from `to` but **not** from `from` (Git's `from..to`), sorted alphabetically.",
      requirements: ["Compute both reachable sets", "Return the difference", "Sort the result"],
      input: `range({ A: [], B: ["A"], C: ["B"], X: ["B"] }, "C", "X")`,
      expectedOutput: `["X"]`,
      starter: `function range(parents, from, to) {
  return [to];
}
`,
      hints: [
        "Write a helper `reach(id)` that returns a Set of all ancestors including `id`.",
        "Filter `reach(to)` by `!reach(from).has(c)`.",
      ],
      tests: [
        { description: "feature adds one commit", call: `range({ A: [], B: ["A"], C: ["B"], X: ["B"] }, "C", "X")`, expected: ["X"] },
        { description: "nothing new when to is an ancestor", call: `range({ A: [], B: ["A"], C: ["B"] }, "C", "A")`, expected: [] },
        { description: "after merging main into feature, main's commits are excluded", call: `range({ A: [], M1: ["A"], F1: ["A"], F2: ["F1", "M1"] }, "M1", "F2")`, expected: ["F1", "F2"] },
        { description: "reverse direction", call: `range({ A: [], B: ["A"], C: ["B"], X: ["B"] }, "X", "C")`, expected: ["C"], hidden: true },
      ],
      solution: `function range(parents, from, to) {
  const reach = (id) => {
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
  const excluded = reach(from);
  return [...reach(to)].filter((c) => !excluded.has(c)).sort();
}`,
      explanation: "`A..B` is defined purely by reachability, which is why merging main into your feature branch does not make main's commits appear in `main..feature`: they are reachable from main and therefore excluded.",
    },
  ],

  quiz: [
    {
      id: "q-tilde-caret",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "HEAD is a merge commit. Which revision names the tip of the branch that was merged in?",
      options: ["HEAD~2", "HEAD^2", "HEAD^^", "HEAD@{2}"],
      answer: 1,
      optionNotes: ["`~2` follows first parents twice: the grandparent on the mainline.", null, "`^^` is the first parent's first parent, the same as `~2`.", "That is a reflog position, not a parent."],
      explanation: "`^2` selects the second parent of a merge, which is the tip of the branch that was merged into the current one.",
    },
    {
      id: "q-diff-three-dot",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You want to see only the changes your branch introduced, ignoring work merged into `main` since you branched. Which command?",
      options: ["git diff main feature", "git diff main..feature", "git diff main...feature", "git log main feature"],
      answer: 2,
      explanation: "Three dots in `git diff` compares the merge base with the second argument.",
    },
    {
      id: "q-log-merge",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`git log` on a merge commit shows commits from both merged branches.",
      answer: true,
      explanation: "Log follows all parents, so commits from both sides of the merge are reachable and listed (use `--first-parent` to follow only the mainline).",
    },
    {
      id: "q-diff-default",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "You staged all your changes with `git add -A` and made no further edits. What does plain `git diff` print?",
      options: ["All your changes", "Nothing", "The diff of the last commit", "An error"],
      answer: 1,
      explanation: "Plain `git diff` compares the index with the working directory. After staging everything, they are identical. Use `git diff --staged` to see the staged changes.",
    },
    {
      id: "q-hunk",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "In the hunk header `@@ -10,6 +10,7 @@`, how many lines does the hunk span in the **new** file? (number)",
      accepted: ["7"],
      explanation: "`+10,7` means the hunk starts at line 10 of the new file and spans 7 lines (one more than the old 6, so one net line was added).",
    },
  ],

  recap: [
    "`git log` walks parent links from the given refs; a branch's history is whatever is reachable from its tip.",
    "`~n` follows first parents; `^n` picks the n-th parent of a merge.",
    "`A..B` = reachable from B not A; `A...B` = symmetric difference (log) or merge-base→B (diff).",
    "`git diff` = index→workdir, `--staged` = HEAD→index, `A B` = commit→commit.",
    "`-S`, `--grep`, `-- path`, `blame` and `--first-parent` turn history into answers.",
  ],

  flashcards: [
    { id: "fc-two-dot", kind: "syntax", front: "`git log main..feature` shows?", back: "Commits reachable from feature but not from main: what the branch adds." },
    { id: "fc-three-dot-diff", kind: "syntax", front: "`git diff main...feature` compares?", back: "merge-base(main, feature) with feature." },
    { id: "fc-caret2", kind: "definition", front: "`HEAD^2`?", back: "The second parent of a merge commit (the merged-in branch tip)." },
    { id: "fc-pickaxe", kind: "syntax", front: "Find commits that added or removed a string?", back: "`git log -S \"string\"` (pickaxe); `-G <regex>` for changed lines matching a regex." },
  ],

  references: [
    { label: "git-scm: git-log", url: "https://git-scm.com/docs/git-log" },
    { label: "git-scm: gitrevisions", url: "https://git-scm.com/docs/gitrevisions" },
    { label: "git-scm: git-diff", url: "https://git-scm.com/docs/git-diff" },
  ],
};

const everydayGit: Module = {
  slug: "everyday-git",
  title: "Everyday Git: Recording and Inspecting History",
  level: "beginner",
  introduction: `This module turns the model from Module 1 into daily habits: creating and cloning repositories, staging and committing focused changes, and then reading history back with \`git log\`, revision syntax and \`git diff\`. By the end you can answer "what changed, when, by whom and why" for any line in a project.`,
  objectives: [
    "Initialise, clone and configure repositories",
    "Create focused commits and amend them safely",
    "Navigate history with log, revision syntax and ranges",
    "Read and choose the right form of git diff",
  ],
  lessons: [recordingChanges, logAndDiff],
  quiz: [
    {
      id: "m2-clone-remote",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "After cloning, where does `origin/main` live?",
      options: ["Only on the server", "In your local repository as a remote-tracking ref", "In the index", "In `.gitignore`"],
      answer: 1,
      explanation: "`refs/remotes/origin/main` is a local ref that records where `main` was on the remote at your last fetch.",
    },
    {
      id: "m2-log-range",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which command lists commits that `origin/main` has and your local `main` does not?",
      options: ["git log origin/main..main", "git log main..origin/main", "git diff main origin/main", "git log --all"],
      answer: 1,
      explanation: "`main..origin/main` = reachable from origin/main but not main: what you would get by pulling.",
    },
    {
      id: "m2-amend",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`git commit --amend` modifies the existing commit object in place.",
      answer: false,
      explanation: "Objects are immutable. Amend writes a new commit and moves the branch; the old one remains reachable through the reflog.",
    },
    {
      id: "m2-diffs",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which commands show changes that are not yet committed? (Select all that apply)",
      options: ["git diff", "git diff --staged", "git diff HEAD", "git show HEAD"],
      answers: [0, 1, 2],
      explanation: "`git diff` shows unstaged, `--staged` shows staged, `git diff HEAD` shows both. `git show HEAD` shows the last *committed* change.",
    },
  ],
  assignment: {
    title: "Investigate a real open-source repository",
    brief: "Clone a mid-sized open-source project (for example `expressjs/express`) and use log, revision syntax and diff to answer concrete questions about its history.",
    requirements: [
      "Clone with full history and list the 10 most recent commits as a graph",
      "Find the commits between the two most recent release tags and produce release notes with `--pretty=format`",
      "Use `-S` or `--grep` to find when a specific function or option was introduced",
      "Show a three-dot diff between two branches or tags and explain what it contains",
    ],
    acceptanceCriteria: [
      "Every answer includes the exact command used and its (trimmed) output",
      "You explain the difference between the two-dot and three-dot results you obtained",
      "You identify the author, date and motivation (from the message) of the commit you located with the pickaxe",
    ],
    stretchGoals: ["Use `git log -L :functionName:path` to trace the evolution of one function."],
  },
  summary: [
    "init/clone create repositories; add/commit record focused snapshots.",
    "Amend rewrites the last commit with a new id; keep it to unpublished work.",
    "Log is reachability plus ordering; ranges are set operations on reachable commits.",
    "Diff compares two trees; choose index, HEAD, commit or merge-base as the base deliberately.",
  ],
};

export default everydayGit;
