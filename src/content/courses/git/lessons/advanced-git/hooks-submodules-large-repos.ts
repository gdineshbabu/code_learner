import type { Lesson } from "@/types/content";

const hooksSubmodulesLargeRepos: Lesson = {
  slug: "hooks-submodules-large-repos",
  title: "Hooks, Submodules, Large Files and Monorepos at Scale",
  level: "advanced",
  minutes: 50,
  summary: "Automate local checks with Git hooks, embed other repositories with submodules or subtrees, store large binaries with Git LFS, purge mistakes from history, and keep huge monorepos fast with partial clone, sparse checkout and background maintenance.",
  objectives: [
    "Write and share client-side hooks with `core.hooksPath` or Husky, and know which hooks exist on the server side",
    "Add, clone and update submodules, and choose between submodules, subtrees and a package registry",
    "Track large binaries with Git LFS and explain the pointer-file mechanism",
    "Remove a large file or leaked secret from history with git filter-repo, and know what else must happen",
    "Speed up very large repositories with partial clone, sparse-checkout and `git maintenance`",
  ],
  keyConcepts: ["Client-side hooks", "core.hooksPath", "Husky", "Server-side hooks", "Submodule", "gitlink", "git subtree", "Git LFS", "Pointer file", ".gitattributes", "git filter-repo", "Partial clone", "Sparse-checkout", "git maintenance", "Monorepo"],

  what: `This lesson covers how Git is extended and scaled beyond a small single-project repository:

- **Hooks** are scripts Git runs at fixed points (before a commit, after a checkout, before a push...). They automate linting, message checks and safety guards.
- **Submodules** embed another repository at a pinned commit inside yours; **subtrees** copy another project's history into a subdirectory instead.
- **Git LFS** (Large File Storage) replaces big binary files in your commits with small text *pointer files* and stores the real content on a separate LFS server.
- **History surgery** with \`git filter-repo\` removes a file (a 2 GB dump or a leaked \`.env\`) from every commit.
- **Scaling features** such as **partial clone**, **sparse-checkout** and **\`git maintenance\`** keep monorepos with millions of files and years of history usable.`,

  why: `Every growing team hits these problems. Someone commits a 300 MB video and every clone from then on downloads it forever. A shared design-system repository needs to be used by three apps. A secret key is pushed and must be removed. CI spends four minutes just cloning. Developers forget to run the linter and CI fails ten minutes later on something a hook could have caught in two seconds.

Knowing the right tool, and its trade-offs, avoids expensive mistakes: submodules confuse people who do not understand them, LFS must be set up *before* the binaries are committed, and rewriting history to remove a secret does not un-leak it.`,

  how: `**Hooks** are executables named after an event (\`pre-commit\`, \`commit-msg\`, \`pre-push\`...) in \`.git/hooks/\`, or in the directory named by \`core.hooksPath\`. A non-zero exit from a "pre-" hook aborts the operation. The \`.git\` directory is never cloned, so teams share hooks by committing them to a tracked directory and pointing \`core.hooksPath\` at it, which is exactly what Husky automates.

**Submodules**: the parent repository stores a special tree entry, a *gitlink* (mode \`160000\`), containing only the commit id of the child repository, plus a \`.gitmodules\` file mapping the path to a URL. Cloning the parent does not fetch the child until you run \`git submodule update --init\`.

**LFS** uses Git's *clean/smudge filters*, configured through \`.gitattributes\`: on \`git add\` the clean filter stores the real file in \`.git/lfs/objects\` and stages a ~130-byte pointer; on checkout the smudge filter swaps the pointer for the real content, downloading it from the LFS server if needed.

**Partial clone** asks the server to omit some objects (\`--filter=blob:none\` omits file contents until they are needed); **sparse-checkout** limits which directories are written to the working tree. Together they make a huge monorepo feel small.`,

  subtopics: [
    {
      title: "Git hooks and sharing them with a team",
      body: `Common **client-side** hooks: \`pre-commit\` (lint/format staged files), \`prepare-commit-msg\` (pre-fill a template or ticket id), \`commit-msg\` (validate the message, for example Conventional Commits), \`pre-push\` (run fast tests), \`post-checkout\` and \`post-merge\` (reinstall dependencies when the lockfile changed). \`git commit --no-verify\` and \`git push --no-verify\` skip the pre-commit, commit-msg and pre-push hooks, so hooks are a convenience, never a security control: CI and branch protection are the real gate.

**Server-side** hooks (\`pre-receive\`, \`update\`, \`post-receive\`) run on the server during a push and *can* reject it. You can use them on a self-hosted Git server or GitHub Enterprise Server; on GitHub.com you get the equivalent through rulesets, required status checks, push protection and webhooks or Actions.

In JavaScript projects **Husky** (v9) is the usual way to share hooks: \`npx husky init\` adds a \`"prepare": "husky"\` script (which sets \`core.hooksPath\` to \`.husky/_\` on \`npm install\`) and creates \`.husky/pre-commit\`. Pair it with **lint-staged** so only staged files are checked, keeping the hook fast.`,
      code: {
        language: "bash",
        code: `$ npm install --save-dev husky lint-staged
$ npx husky init                      # creates .husky/pre-commit and the prepare script
$ echo "npx lint-staged" > .husky/pre-commit

# package.json
#   "lint-staged": { "*.{ts,tsx,js}": ["eslint --fix", "prettier --write"] }

# Without Husky: commit hooks to a folder and point Git at it
$ git config core.hooksPath .githooks
$ chmod +x .githooks/pre-push`,
      },
    },
    {
      title: "Submodules and subtrees",
      body: `\`git submodule add <url> <path>\` clones the child, records its current commit as a gitlink and writes \`.gitmodules\`. Collaborators must clone with \`git clone --recurse-submodules\` or run \`git submodule update --init --recursive\` afterwards. A submodule is checked out at the **exact pinned commit** in detached HEAD; to upgrade it, update the child (\`git submodule update --remote <path>\` or a manual checkout inside it) and commit the new gitlink in the parent. Setting \`git config submodule.recurse true\` makes checkout, pull and switch update submodules automatically.

**git subtree** (a contrib command shipped with most Git distributions) is the alternative: \`git subtree add --prefix=vendor/ui <url> main --squash\` copies the other project's files into a normal directory. Consumers need no special commands, at the cost of a bigger repository and more complex upstream contributions (\`git subtree push\`).

For JavaScript code shared between apps, a **package registry** (private npm packages) or a **monorepo with workspaces** is usually simpler than either. Submodules fit best for large, independently-versioned dependencies such as firmware SDKs, vendored C libraries or a docs theme.`,
      code: {
        language: "bash",
        code: `$ git submodule add https://github.com/acme/design-tokens.git packages/tokens
$ cat .gitmodules
[submodule "packages/tokens"]
	path = packages/tokens
	url = https://github.com/acme/design-tokens.git
$ git ls-tree HEAD packages/tokens
160000 commit 5e1c2a9f7b...  packages/tokens       # a gitlink: just a commit id

# Teammates
$ git clone --recurse-submodules git@github.com:acme/web.git
# Upgrade the pinned version
$ git submodule update --remote packages/tokens
$ git commit -am "chore(deps): bump design-tokens submodule"`,
      },
    },
    {
      title: "Large files: Git LFS and the hosting limits",
      body: `Git stores every version of every file forever and every clone downloads all of it, so large binaries that change often (PSDs, videos, datasets, game assets) make repositories huge. GitHub warns on files over **50 MiB** and **rejects** pushes containing a file over **100 MiB**.

With LFS, run \`git lfs install\` once per machine, then \`git lfs track "*.psd"\` per repository; this writes a line to \`.gitattributes\` that must be committed. From then on matching files are stored as pointers in Git, and the content is uploaded to the LFS server on push and downloaded on checkout. LFS storage and bandwidth on hosted platforms have quotas, and LFS does **not** change files that were already committed: converting existing history needs \`git lfs migrate import --include="*.psd" --everything\`, which rewrites commits.

Prefer keeping generated artefacts (build output, \`node_modules\`, database dumps) out of Git entirely with \`.gitignore\` and storing them in an artefact store or object storage instead.`,
      code: {
        language: "bash",
        code: `$ git lfs install
$ git lfs track "*.psd" "assets/video/**"
$ cat .gitattributes
*.psd filter=lfs diff=lfs merge=lfs -text
assets/video/** filter=lfs diff=lfs merge=lfs -text
$ git add .gitattributes assets/hero.psd && git commit -m "chore: track design files with LFS"
$ git show HEAD:assets/hero.psd          # what Git actually stores
version https://git-lfs.github.com/spec/v1
oid sha256:4d7a214614ab2935c943f9e0ff69d22eadbb8f32b1258daaa5e2ca24d17e2393
size 91226112`,
      },
    },
    {
      title: "Removing files and secrets from history",
      body: `\`git rm\` only removes a file from *future* commits; old commits still contain it. To erase it from all history use **git filter-repo** (the tool recommended by the Git project; \`git filter-branch\` is slow and its own documentation warns against it). Rewriting changes every later commit id, so coordinate: everyone must re-clone or hard-reset, open PRs must be rebased, and you need to force-push all branches and tags.

For a **leaked secret** the order matters: **rotate or revoke the credential first**, because it may already be copied by forks, clones, CI logs or scrapers within minutes. Then clean history if needed and ask the host to purge cached views (GitHub support can remove cached PR refs). GitHub **push protection** for secret scanning blocks many known token formats at push time, which prevents most leaks in the first place.`,
      code: {
        language: "bash",
        code: `# 1. Rotate the leaked key in the provider's console FIRST.
# 2. Rewrite history on a fresh mirror clone
$ git clone --mirror git@github.com:acme/shop.git && cd shop.git
$ git filter-repo --invert-paths --path config/.env --path data/dump.sql
$ git push --force --mirror origin
# 3. Teammates: re-clone (or fetch and hard-reset every branch)`,
      },
    },
    {
      title: "Scaling monorepos: partial clone, sparse-checkout and maintenance",
      body: `A **monorepo** keeps many projects in one repository: atomic cross-project changes and one CI setup, at the cost of size. Git has grown features to cope:

- **Partial clone** \`git clone --filter=blob:none\` downloads all commits and trees but fetches file contents lazily on checkout. It is the best default for developers. \`--filter=tree:0\` is even lighter and suits short-lived CI jobs. A **shallow clone** \`--depth=1\` drops history entirely; fine for a build, bad for \`blame\`, \`bisect\` or merge-base calculations.
- **Sparse-checkout** \`git sparse-checkout set apps/web packages/ui\` (cone mode, the default since Git 2.37) writes only those directories to disk, so status, checkout and your editor stay fast.
- **\`git maintenance start\`** registers background tasks (prefetch, commit-graph, loose-object packing, incremental repack) so foreground commands stay quick. **Scalar** (\`scalar clone\`, bundled with Git since 2.38) combines partial clone, sparse-checkout, maintenance and the file-system monitor (\`core.fsmonitor\`) in one command.

On the collaboration side, monorepos use per-path **CODEOWNERS**, CI that runs only affected projects (\`on.pull_request.paths\` filters or tools such as Nx and Turborepo) and package-manager **workspaces**.`,
      code: {
        language: "bash",
        code: `$ git clone --filter=blob:none --sparse git@github.com:acme/platform.git
$ cd platform
$ git sparse-checkout set apps/web packages/ui
$ git sparse-checkout list
apps/web
packages/ui
$ git maintenance start            # schedule background optimisation`,
      },
    },
  ],

  syntax: {
    body: "Reference for the commands and files in this lesson:",
    code: {
      language: "bash",
      code: `git config core.hooksPath <dir>          # shared hooks directory
git commit --no-verify                   # skip pre-commit and commit-msg hooks

git submodule add <url> <path>
git submodule update --init --recursive
git submodule update --remote [<path>]
git clone --recurse-submodules <url>
git subtree add --prefix=<dir> <url> <ref> [--squash]

git lfs install ; git lfs track "<pattern>" ; git lfs ls-files
git lfs migrate import --include="<pattern>" --everything

git filter-repo --invert-paths --path <file>

git clone --filter=blob:none | --filter=tree:0 | --depth=1 <url>
git sparse-checkout set <dir>... ; git sparse-checkout disable
git maintenance start | stop`,
    },
  },

  examples: [
    {
      id: "size-guard",
      title: "The logic of a large-file pre-commit guard",
      level: "basic",
      language: "javascript",
      runnable: true,
      explanation: "A pre-commit hook can refuse files GitHub would reject anyway, before they ever enter history. This simulates the core check with GitHub's limits: warn over 50 MiB, block over 100 MiB. In a real hook the list comes from `git diff --cached --name-only` and file sizes from the file system.",
      code: `const MiB = 1024 * 1024;
const staged = [
  { path: "src/app.ts", size: 4_210 },
  { path: "assets/hero.psd", size: 87 * MiB },
  { path: "data/dump.sql", size: 140 * MiB },
  { path: "README.md", size: 1_024 },
];

function sizeReport(files) {
  const blocked = files.filter((f) => f.size > 100 * MiB).map((f) => f.path);
  const warned = files
    .filter((f) => f.size > 50 * MiB && f.size <= 100 * MiB)
    .map((f) => f.path);
  return { blocked, warned };
}

const report = sizeReport(staged);
console.log(report);
console.log(report.blocked.length > 0 ? "pre-commit: rejected" : "pre-commit: ok");`,
      expectedOutput: `{ blocked: [ 'data/dump.sql' ], warned: [ 'assets/hero.psd' ] }
pre-commit: rejected`,
    },
    {
      id: "commit-msg-hook",
      title: "A plain shell commit-msg hook",
      level: "intermediate",
      language: "bash",
      filename: ".githooks/commit-msg",
      explanation: "Git passes the path of the message file as `$1`. Exiting non-zero aborts the commit and keeps the message in `.git/COMMIT_EDITMSG` so it can be fixed. Commit this file, make it executable and run `git config core.hooksPath .githooks`.",
      code: `#!/bin/sh
# Enforce Conventional Commit headers: type(scope)!: subject
pattern='^(feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert)(\\([a-z0-9-]+\\))?!?: .{1,72}$'
header=$(head -n 1 "$1")

if ! printf '%s' "$header" | grep -Eq "$pattern"; then
  echo "commit-msg: '$header' is not a Conventional Commit header" >&2
  echo "example: feat(cart): add coupon codes" >&2
  exit 1
fi`,
    },
    {
      id: "post-merge-install",
      title: "Reinstall dependencies when the lockfile changes",
      level: "advanced",
      language: "bash",
      filename: ".husky/post-merge",
      explanation: "`post-merge` runs after a successful `git pull` or `git merge`. `ORIG_HEAD` is the commit before the merge, so the diff shows exactly which files the pull changed. Post-hooks cannot abort anything; they only automate follow-up work.",
      code: `#!/bin/sh
if git diff --name-only ORIG_HEAD HEAD | grep -q '^package-lock.json$'; then
  echo "package-lock.json changed, running npm ci"
  npm ci
fi`,
    },
    {
      id: "ci-fast-clone",
      title: "Fast, sparse checkout in CI for one app of a monorepo",
      level: "real-world",
      language: "yaml",
      filename: ".github/workflows/web.yml",
      explanation: "`paths` makes the workflow run only when the web app or its shared packages change. `actions/checkout` supports blob filters and sparse-checkout, so the job downloads a fraction of the repository. Keep `fetch-depth: 0` only for jobs that need full history (for example changelog generation).",
      code: `name: web
on:
  pull_request:
    paths: ["apps/web/**", "packages/ui/**", "package-lock.json"]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          filter: blob:none
          sparse-checkout: |
            apps/web
            packages/ui
      - uses: actions/setup-node@v4
        with: { node-version: 24, cache: npm }
      - run: npm ci
      - run: npm test --workspace apps/web`,
    },
  ],

  internals: `Hooks are run by Git itself with the repository root as the working directory and with environment variables such as \`GIT_DIR\` and \`GIT_INDEX_FILE\` set. \`pre-push\` receives the remote name and URL as arguments and the refs being pushed on stdin; \`pre-receive\` on the server receives \`<old> <new> <ref>\` lines on stdin and can reject the whole push.

A submodule's own repository lives in the parent's \`.git/modules/<path>\`, and the submodule directory contains a \`.git\` file pointing there. The parent's tree holds only the gitlink, which is why \`git diff\` on a submodule shows \`-Subproject commit abc...\` / \`+Subproject commit def...\`.

LFS is implemented entirely with standard extension points: \`.gitattributes\` assigns \`filter=lfs\`, and \`git lfs install\` registers \`filter.lfs.clean\`, \`filter.lfs.smudge\` and \`filter.lfs.process\` in your config plus a \`pre-push\` hook that uploads LFS objects. Objects are addressed by the SHA-256 of their content, so identical files are stored once.

With a partial clone the remote is recorded as a *promisor*; when Git needs an object that is missing locally it fetches it on demand. The **commit-graph** file written by maintenance caches commit parents and generation numbers so that \`log --graph\`, merge-base and reachability queries avoid parsing every commit object.`,

  mistakes: [
    {
      title: "Committing hooks into .git/hooks and expecting teammates to get them",
      explanation: "`.git/` is never cloned or pushed, so a hook written there exists only on your machine. Commit hooks to a tracked directory and set `core.hooksPath` (or use Husky's `prepare` script, which does it on `npm install`).",
      wrong: { language: "bash", code: `$ cp lint.sh .git/hooks/pre-commit
$ git add .git/hooks/pre-commit      # nothing happens: .git is not part of the work tree` },
      right: { language: "bash", code: `$ mkdir -p .githooks && cp lint.sh .githooks/pre-commit && chmod +x .githooks/pre-commit
$ git add .githooks && git commit -m "chore: add shared pre-commit hook"
$ git config core.hooksPath .githooks` },
    },
    {
      title: "Deleting a big or secret file with git rm and assuming it is gone",
      explanation: "The file is still in every earlier commit, so clones stay huge and the secret is still readable with `git show <old-commit>:path`. Rotate secrets immediately, then rewrite history with `git filter-repo` and force-push.",
      wrong: { language: "bash", code: `$ git rm config/.env && git commit -m "remove secrets" && git push` },
      right: { language: "bash", code: `# rotate the credentials, then:
$ git filter-repo --invert-paths --path config/.env
$ git push --force --all && git push --force --tags` },
    },
    {
      title: "Cloning a repository with submodules and getting empty folders",
      explanation: "A plain clone records the gitlinks but does not clone the child repositories, so the submodule directories are empty and builds fail with missing files.",
      wrong: { language: "bash", code: `$ git clone git@github.com:acme/web.git && cd web && npm run build
Error: Cannot find module './packages/tokens/dist/index.js'` },
      right: { language: "bash", code: `$ git clone --recurse-submodules git@github.com:acme/web.git
# or, in an existing clone:
$ git submodule update --init --recursive` },
    },
    {
      title: "Tracking files with LFS after they were already committed",
      explanation: "`git lfs track` affects files added from now on. Existing blobs remain in normal history and the repository stays large. Configure LFS before adding binaries, or migrate history deliberately.",
      right: { language: "bash", code: `$ git lfs migrate import --include="*.psd" --everything
$ git push --force --all` },
    },
  ],

  bestPractices: [
    "Keep hooks fast (seconds) and focused on staged files; run the full test suite in CI, which is the real enforcement point.",
    "Share hooks via a tracked directory and `core.hooksPath` or Husky, never by asking people to copy files into `.git/hooks`.",
    "Set up `.gitattributes` with LFS patterns before the first binary is committed, and keep build artefacts out of Git entirely.",
    "Prefer packages or workspaces over submodules for shared JavaScript code; if you use submodules, document `--recurse-submodules` and set `submodule.recurse true`.",
    "If a secret leaks, revoke it first and clean history second; enable secret-scanning push protection to prevent repeats.",
    "In large repositories default to `--filter=blob:none` plus sparse-checkout, and run `git maintenance start`.",
  ],

  interview: [
    {
      question: "Can a pre-commit hook enforce a team policy?",
      answer: "Not on its own. Client-side hooks live on each developer's machine, can be skipped with `--no-verify` and are only installed if the developer runs the setup. They give fast feedback; enforcement belongs on the server: CI required checks, branch rulesets, push protection or server-side `pre-receive` hooks on self-hosted servers.",
      level: "intermediate",
    },
    {
      question: "How does Git LFS work under the hood?",
      answer: "It registers clean and smudge filters for patterns listed in `.gitattributes`. On `git add` the clean filter stores the real file in `.git/lfs/objects` keyed by its SHA-256 and gives Git a small pointer file (version, oid, size) to commit. A `pre-push` hook uploads the real objects to the LFS server; on checkout the smudge filter replaces pointers with content, downloading it if needed. Git history therefore stays small.",
      level: "advanced",
    },
    {
      question: "Submodule, subtree or package: how do you choose?",
      answer: "Use a versioned package (npm, Maven...) when the dependency has its own release cycle and a registry exists: it is the simplest for consumers. Use a submodule to pin an exact commit of a large, independently developed repository without copying it, accepting extra commands for everyone. Use a subtree when consumers should get the code as ordinary files with no extra steps, accepting a larger repository and more effort to send changes upstream. Inside one organisation, a monorepo with workspaces often removes the need for all three.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "parse-lfs-pointer",
      title: "Parse a Git LFS pointer file",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`parseLfsPointer(text)\`. A valid pointer has the first line \`version https://git-lfs.github.com/spec/v1\`, a line \`oid sha256:<64 lowercase hex chars>\` and a line \`size <digits>\` (lines separated by \`\\n\`, a trailing newline is allowed). Return \`{ oid, size }\` with \`oid\` as the hex string (without \`sha256:\`) and \`size\` as a number. Return \`null\` for anything that is not a valid pointer, such as the real file content.`,
      requirements: ["Require the exact version line first", "Validate the oid as 64 lowercase hex characters", "Parse size as a number", "Return null for invalid input"],
      input: `parseLfsPointer("version https://git-lfs.github.com/spec/v1\\noid sha256:" + "a".repeat(64) + "\\nsize 42\\n")`,
      expectedOutput: `{ oid: "aaaa...aaaa", size: 42 }`,
      starter: `function parseLfsPointer(text) {
  // Split into lines and validate each key.
  return null;
}
`,
      hints: [
        "Trim the trailing newline and split on `\\n`; check that the first line is exactly the version line.",
        "Search the remaining lines for keys `oid` and `size` with regular expressions.",
        "Use `/^oid sha256:([0-9a-f]{64})$/` and `/^size (\\d+)$/`; return null if either is missing.",
      ],
      tests: [
        { description: "valid pointer", call: `parseLfsPointer("version https://git-lfs.github.com/spec/v1\\noid sha256:4d7a214614ab2935c943f9e0ff69d22eadbb8f32b1258daaa5e2ca24d17e2393\\nsize 12345\\n")`, expected: { oid: "4d7a214614ab2935c943f9e0ff69d22eadbb8f32b1258daaa5e2ca24d17e2393", size: 12345 } },
        { description: "real file content", call: `parseLfsPointer("hello world\\n")`, expected: null },
        { description: "missing version line", call: `parseLfsPointer("oid sha256:" + "b".repeat(64) + "\\nsize 7")`, expected: null },
        { description: "no trailing newline", call: `parseLfsPointer("version https://git-lfs.github.com/spec/v1\\noid sha256:" + "c".repeat(64) + "\\nsize 7")`, expected: { oid: "c".repeat(64), size: 7 } },
        { description: "oid too short", call: `parseLfsPointer("version https://git-lfs.github.com/spec/v1\\noid sha256:abc\\nsize 7\\n")`, expected: null, hidden: true },
        { description: "missing size", call: `parseLfsPointer("version https://git-lfs.github.com/spec/v1\\noid sha256:" + "d".repeat(64) + "\\n")`, expected: null, hidden: true },
      ],
      solution: `function parseLfsPointer(text) {
  const lines = text.replace(/\\n$/, "").split("\\n");
  if (lines[0] !== "version https://git-lfs.github.com/spec/v1") return null;
  let oid = null;
  let size = null;
  for (const line of lines.slice(1)) {
    const o = line.match(/^oid sha256:([0-9a-f]{64})$/);
    if (o) oid = o[1];
    const s = line.match(/^size (\\d+)$/);
    if (s) size = Number(s[1]);
  }
  return oid !== null && size !== null ? { oid, size } : null;
}`,
      explanation: "The pointer is a tiny key/value text file; tools such as `git lfs ls-files` and the smudge filter recognise pointers exactly this way before downloading content. Checking the version line first rejects ordinary files cheaply, and strict oid validation avoids treating a corrupted pointer as valid.",
    },
    {
      kind: "self-check",
      id: "harden-monorepo",
      title: "Harden and speed up a monorepo",
      difficulty: "hard",
      language: "bash",
      prompt: "Your team's monorepo (`apps/web`, `apps/api`, `packages/ui`, `design/`) has three problems: clones take 6 minutes because of 2 GB of PSD files in `design/` committed over two years; a `config/prod.env` with a database password was pushed last week; and developers often push code that fails lint. Write the plan and the commands to fix all three, including what teammates must do afterwards.",
      requirements: ["Handle the leaked secret in the correct order", "Move PSDs to LFS including history", "Add a shared, fast pre-commit hook", "Give developers a faster clone command"],
      hints: [
        "Rotation comes before any history rewrite.",
        "`git lfs migrate import` and `git filter-repo` both rewrite history; do them in one coordinated window and force-push once.",
        "Husky + lint-staged for the hook; `--filter=blob:none` plus sparse-checkout for clones.",
      ],
      checklist: [
        "Rotates the database password before rewriting history",
        "Uses `git filter-repo --invert-paths --path config/prod.env` and adds the file to `.gitignore`",
        "Uses `git lfs track \"*.psd\"` and `git lfs migrate import --include=\"*.psd\" --everything`, committing `.gitattributes`",
        "Force-pushes all branches and tags once, and tells teammates to re-clone",
        "Adds Husky with lint-staged in `.husky/pre-commit` and keeps CI lint as a required check",
        "Recommends `git clone --filter=blob:none --sparse` and `git sparse-checkout set` for developers",
      ],
      solution: `# 1. Secret: rotate first (database console), then clean history
git clone --mirror git@github.com:acme/platform.git && cd platform.git
git filter-repo --invert-paths --path config/prod.env
# 2. Move PSDs to LFS across all history
git lfs migrate import --include="*.psd" --everything
git push --force --mirror origin
cd .. && rm -rf platform.git

# 3. Shared hook (in a normal clone)
git clone --filter=blob:none git@github.com:acme/platform.git && cd platform
echo "config/*.env" >> .gitignore
npm install --save-dev husky lint-staged
npx husky init
echo "npx lint-staged" > .husky/pre-commit
# package.json: "lint-staged": { "*.{ts,tsx,js}": "eslint --fix" }
git add -A && git commit -m "chore: add pre-commit lint and ignore env files"

# Team announcement:
# - delete old clones and re-clone (old clones still contain the secret and PSDs)
# - fast clone: git clone --filter=blob:none --sparse <url>
#               git sparse-checkout set apps/web packages/ui
# - CI lint stays a required status check on main`,
      explanation: "Rotation neutralises the leak regardless of who already copied it. Doing both rewrites in one mirror clone means a single force-push and a single re-clone for the team. The hook gives fast feedback but CI remains the enforcement point. Partial clone plus sparse-checkout makes day-to-day work fast even as the repository keeps growing.",
    },
  ],

  quiz: [
    {
      id: "l14-no-verify",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`git commit --no-verify` skips the `pre-commit` and `commit-msg` hooks.",
      answer: true,
      explanation: "That is why client-side hooks are a convenience rather than enforcement; CI and branch rules are the gate.",
    },
    {
      id: "l14-gitlink",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What does the parent repository store for a submodule?",
      options: ["A full copy of the submodule's files", "A gitlink tree entry with the child's commit id, plus the URL in `.gitmodules`", "A symlink to another directory", "A branch name that is always followed"],
      answer: 1,
      optionNotes: ["That is what a subtree does.", null, "Gitlinks are not symlinks.", "Submodules pin an exact commit, not a branch tip."],
      explanation: "The gitlink (mode 160000) pins an exact commit; `.gitmodules` says where to clone it from.",
    },
    {
      id: "l14-lfs-pointer",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "After cloning, a teammate opens `hero.psd` and sees three lines of text starting with `version https://git-lfs.github.com/spec/v1`. What is the most likely cause?",
      options: ["The file is corrupted on GitHub", "Git LFS is not installed on their machine, so the smudge filter did not run", "They need `git submodule update`", "The file is larger than 100 MiB"],
      answer: 1,
      explanation: "Without `git lfs install` Git checks out the pointer as-is. Installing LFS and running `git lfs pull` replaces pointers with the content.",
    },
    {
      id: "l14-partial-vs-shallow",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which statements about `git clone --filter=blob:none` are true?",
      options: ["It downloads every commit and tree", "It fetches file contents on demand when they are needed", "`git log` and `git bisect` still see the full history", "It is the same as `--depth=1`"],
      answers: [0, 1, 2],
      optionNotes: [null, null, null, "A shallow clone truncates history; a blobless partial clone keeps all commits."],
      explanation: "A blobless clone keeps full history (commits and trees) but defers blobs; it is a better developer default than a shallow clone.",
    },
    {
      id: "l14-secret",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "An API key was pushed to a public repository an hour ago. What should you do first?",
      options: ["Run git filter-repo and force-push", "Revoke or rotate the key", "Delete the repository", "Add the file to .gitignore"],
      answer: 1,
      explanation: "The key must be assumed compromised; rewriting history cannot recall copies that already exist. Rotate first, clean up afterwards.",
    },
  ],

  recap: [
    "Hooks automate local checks; share them via `core.hooksPath`/Husky, and remember they can be skipped, so enforce in CI and rulesets.",
    "Submodules pin another repository's commit via a gitlink; clone with `--recurse-submodules`. Subtrees copy files instead; packages or workspaces are often simpler.",
    "Git LFS swaps large files for pointer files using clean/smudge filters configured in `.gitattributes`; set it up before committing binaries.",
    "Removing a file from history needs `git filter-repo` and a coordinated force-push; leaked secrets must be rotated first.",
    "Partial clone, sparse-checkout, `git maintenance` and Scalar keep monorepos fast.",
  ],

  flashcards: [
    { id: "fc-hookspath", kind: "syntax", front: "How do you make Git use hooks from a committed directory?", back: "`git config core.hooksPath .githooks` (Husky sets this for you via its `prepare` script)." },
    { id: "fc-submodule-clone", kind: "syntax", front: "Clone a repository including its submodules", back: "`git clone --recurse-submodules <url>` or afterwards `git submodule update --init --recursive`." },
    { id: "fc-lfs", kind: "concept", front: "What does Git store for an LFS-tracked file?", back: "A small pointer: version line, `oid sha256:<hash>` and `size <bytes>`; the content lives on the LFS server." },
    { id: "fc-filter-repo", kind: "mistake", front: "`git rm secret.env` and push: is the secret gone?", back: "No. It is still in older commits. Rotate it, then rewrite history with `git filter-repo --invert-paths --path secret.env`." },
    { id: "fc-blobless", kind: "definition", front: "Blobless partial clone", back: "`git clone --filter=blob:none`: full commit and tree history, file contents fetched lazily when needed." },
  ],

  references: [
    { label: "Pro Git: Git Hooks", url: "https://git-scm.com/book/en/v2/Customizing-Git-Git-Hooks" },
    { label: "githooks documentation", url: "https://git-scm.com/docs/githooks" },
    { label: "Pro Git: Submodules", url: "https://git-scm.com/book/en/v2/Git-Tools-Submodules" },
    { label: "Git LFS", url: "https://git-lfs.com/" },
    { label: "git filter-repo", url: "https://github.com/newren/git-filter-repo" },
    { label: "git-sparse-checkout documentation", url: "https://git-scm.com/docs/git-sparse-checkout" },
    { label: "GitHub Docs: About large files on GitHub", url: "https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github" },
  ],
};

export default hooksSubmodulesLargeRepos;
