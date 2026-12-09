import type { Lesson } from "@/types/content";

const versionControlWorkflows: Lesson = {
  slug: "version-control-workflows",
  title: "Version Control Workflows: Commits, Branching, Pull Requests and Releases",
  level: "intermediate",
  minutes: 45,
  summary: "How teams use version control day to day: atomic commits with useful messages, Conventional Commits, branching strategies and their trade-offs, pull requests, semantic versioning and changelogs.",
  objectives: [
    "Explain why version control is the backbone of team software development",
    "Write atomic commits with messages that explain why, following Conventional Commits",
    "Compare trunk-based development, GitHub flow and GitFlow and pick one for a given team",
    "Apply semantic versioning and derive a release version and changelog from commit history",
    "Describe the trade-offs between a monorepo and multiple repositories",
  ],
  keyConcepts: ["Commit as snapshot", "Atomic commit", "Conventional Commits", "Trunk-based development", "GitHub flow", "GitFlow", "Pull request", "Semantic versioning", "Changelog", "Monorepo"],

  what: `**Version control** is a system that records every change to a set of files so you can see who changed what, when and why, go back to any earlier state, and let many people work on the same code without overwriting each other. Git is the de facto standard today; the \`git\` course covers its commands in depth.

A **workflow** is the set of team conventions layered on top of the tool: how big a commit should be, how messages are written, how branches are named and how long they live, how changes are reviewed and merged (pull requests), and how merged work becomes a **versioned release**. The tool is the same for every team; the workflow is what makes a team of ten feel like a team rather than ten people fighting merge conflicts.`,

  why: `Without shared conventions, history becomes an unreadable list of "fix", "wip" and "more changes", long-lived branches drift apart and end in multi-day merge marathons, and nobody can answer "what changed between the version in production and the one we tested?".

A good workflow solves concrete production problems: \`git bisect\` can pinpoint the commit that introduced a bug only if commits are small and each one builds; a hotfix can be shipped in minutes only if the main branch is always releasable; consumers of a library can upgrade safely only if version numbers communicate breaking changes; and release notes can be generated automatically only if commit messages follow a parseable format.`,

  how: `Git stores history as a chain of **commits**. Each commit is a snapshot of the whole project tree plus metadata (author, timestamp, message) and a pointer to its parent commit(s). A **branch** is just a movable name pointing at one commit, so creating branches is cheap; the expensive part is **integrating** them again.

A workflow controls integration:

1. A developer creates a short-lived branch (or works directly on trunk behind a feature flag) and makes small, atomic commits.
2. They open a **pull request** (PR): a proposal to merge the branch, where CI runs tests and teammates review the diff.
3. After approval the PR is merged (merge commit, squash or rebase) into the main branch, which must stay green.
4. A release process tags a commit with a **semantic version** (\`v2.3.0\`) and publishes a changelog, often generated from Conventional Commit messages.`,

  subtopics: [
    {
      title: "Why version control, and commits as snapshots",
      body: `Version control gives a team four capabilities: **history** (every change is recorded with an author and reason), **undo** (revert a single bad change without losing later work), **parallel work** (branches isolate unfinished changes) and **traceability** (link a production bug to the exact commit, PR and ticket).

Git commits are **snapshots, not diffs**: each commit references a complete tree of files (unchanged files are shared, so it is still cheap). The diff you see in a PR is computed on the fly by comparing two snapshots. Commits are identified by a hash of their content and parent, so history cannot be silently altered: rewriting one commit changes every hash after it. That is why you never rewrite history that others have already pulled (for example force-pushing \`main\`).`,
    },
    {
      title: "Atomic commits and good commit messages",
      body: `An **atomic commit** contains exactly one logical change and leaves the project in a working state. "Rename \`getUsr\` to \`getUser\`" and "Add retry to the payment client" are two commits, not one. Atomic commits make review easier, make \`git revert\` safe, and make \`git bisect\` precise.

A good message has a short **subject line** (about 50 characters, imperative mood: "Add", not "Added"), a blank line, then a **body** that explains *why* the change was needed and any non-obvious consequences. The diff already shows *what* changed; only the message can record the reason.

\`\`\`text
Add retry with backoff to payment client

The payment provider returns 503 during its nightly maintenance
window. Retrying up to 3 times with exponential backoff removes
~40 failed checkouts per night. Retries are limited to idempotent
requests (we send an Idempotency-Key header).

Refs: PAY-182
\`\`\``,
    },
    {
      title: "Conventional Commits",
      body: `[Conventional Commits](https://www.conventionalcommits.org/) is a lightweight specification for commit subjects: \`type(scope)!: description\`.

- **type**: \`feat\` (new feature), \`fix\` (bug fix), and commonly \`docs\`, \`refactor\`, \`perf\`, \`test\`, \`build\`, \`ci\`, \`chore\`.
- **scope** (optional): the area changed, e.g. \`feat(cart): ...\`.
- **!** or a \`BREAKING CHANGE:\` footer marks a breaking change.

Because the format is machine-readable, tools such as semantic-release, release-please and commitlint can enforce it in CI, compute the next version number and generate the changelog. The mapping to Semantic Versioning is direct: \`fix\` → PATCH, \`feat\` → MINOR, breaking change → MAJOR.`,
      code: {
        language: "text",
        code: `feat(search): support quoted phrases
fix(auth): refresh token before it expires
docs: explain local setup on Windows
refactor(orders)!: rename status "done" to "completed"

BREAKING CHANGE: API clients must send "completed" instead of "done".`,
      },
    },
    {
      title: "Branching strategies: trunk-based, GitHub flow and GitFlow",
      body: `| Strategy | How it works | Fits | Costs |
|---|---|---|---|
| **Trunk-based development** | Everyone integrates into \`main\` at least daily, via very short-lived branches (hours) or direct commits; unfinished work hides behind feature flags | Teams practising continuous delivery, strong CI and tests | Requires discipline, flags and fast pipelines |
| **GitHub flow** | Branch from \`main\`, open a PR, review, merge, deploy; \`main\` is always deployable | Most web apps and SaaS teams | Branches can drift if PRs stay open for days |
| **GitFlow** | Long-lived \`develop\` and \`main\`, plus \`feature/*\`, \`release/*\`, \`hotfix/*\` branches | Software shipped in versioned releases with several supported versions (installed apps, firmware) | Heavy ceremony, long-lived branches, painful merges; its author now recommends simpler flows for continuously deployed software |

The key variable is **branch lifetime**. Research summarised in *Accelerate* and the DORA reports links short-lived branches (merged within a day) and trunk-based development with higher delivery performance. The longer a branch lives, the more it diverges and the riskier the merge.`,
    },
    {
      title: "Pull requests and merge strategies",
      body: `A **pull request** (GitLab: merge request) bundles a branch's commits with a description, CI results and review discussion. A good PR description states **what** changed, **why**, **how it was tested**, and anything reviewers should focus on; link the ticket.

When merging you choose how history looks:

- **Merge commit**: keeps every branch commit and adds a merge commit. Full history, noisier graph.
- **Squash and merge**: the whole PR becomes one commit on \`main\`. Clean linear history; the PR title becomes the commit message, so make it a Conventional Commit.
- **Rebase and merge**: replays each commit on top of \`main\`. Linear and keeps individual commits, so they must each be atomic.

Protect \`main\` with branch protection rules: required reviews, required passing checks, and no force-pushes.`,
    },
    {
      title: "Semantic versioning and changelogs",
      body: `[Semantic Versioning](https://semver.org/) (SemVer 2.0.0) formats versions as \`MAJOR.MINOR.PATCH\`:

- **MAJOR** when you make incompatible API changes,
- **MINOR** when you add functionality in a backward-compatible way,
- **PATCH** for backward-compatible bug fixes.

Pre-releases add a suffix (\`2.0.0-beta.1\`), which sorts *before* \`2.0.0\`. Version \`0.y.z\` is for initial development: anything may change, and many tools treat a breaking change in \`0.x\` as a minor bump. Package managers rely on SemVer ranges (npm's \`^1.4.0\` means \`>=1.4.0 <2.0.0\`), so a breaking change shipped as a minor version breaks every consumer on their next install.

A **changelog** (see keepachangelog.com) lists notable changes per version, grouped as Added / Changed / Fixed / Removed, written for users, not developers. Generating it from Conventional Commits keeps it honest.`,
    },
    {
      title: "Monorepo vs polyrepo",
      body: `A **monorepo** keeps many projects (services, libraries, apps) in one repository; a **polyrepo** setup gives each its own repository.

- **Monorepo** pros: atomic cross-project changes in one PR, one set of tooling, easy code sharing, a single source of truth for versions. Cons: needs build tooling that only builds/tests what changed (Nx, Turborepo, Bazel, pnpm workspaces), larger clones, CODEOWNERS to keep ownership clear.
- **Polyrepo** pros: clear ownership and independent release cadence, simpler per-repo CI. Cons: cross-repo changes need coordinated PRs and versioned releases of shared libraries; dependency drift between repos.

Neither is universally better: monorepos shine when projects change together; polyrepos when teams and release cycles are truly independent.`,
    },
  ],

  syntax: {
    body: "The everyday trunk-based / GitHub-flow loop. Command details are covered in the Git course.",
    code: {
      language: "bash",
      code: `git switch main && git pull --rebase       # start from the latest trunk
git switch -c feat/coupon-codes            # short-lived branch
# ...edit, then stage only the related change
git add -p
git commit -m "feat(cart): add coupon code field"
git push -u origin feat/coupon-codes       # open a PR from this branch
# after review + green CI: squash-merge, delete the branch
git tag -a v1.5.0 -m "v1.5.0"              # release tag (often done by CI)`,
    },
  },

  examples: [
    {
      id: "parse-conventional-commit",
      title: "Parsing a Conventional Commit message",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const HEADER = /^(\\w+)(?:\\(([\\w-]+)\\))?(!)?: (.+)$/;

function parseCommit(message) {
  const [header, ...rest] = message.split("\\n");
  const match = HEADER.exec(header);
  if (!match) return null;
  const body = rest.join("\\n");
  return {
    type: match[1],
    scope: match[2] ?? null,
    breaking: match[3] === "!" || /^BREAKING CHANGE: /m.test(body),
    subject: match[4],
  };
}

console.log(parseCommit("feat(cart): add coupon codes"));
console.log(parseCommit("fix!: reject expired tokens"));
console.log(parseCommit("refactor: drop v1 API\\n\\nBREAKING CHANGE: /v1 removed").breaking);
console.log(parseCommit("updated stuff"));`,
      expectedOutput: `{ type: 'feat', scope: 'cart', breaking: false, subject: 'add coupon codes' }
{ type: 'fix', scope: null, breaking: true, subject: 'reject expired tokens' }
true
null`,
      explanation: "The header regex captures type, optional scope, optional `!` and the description. A breaking change can be signalled either by `!` or by a `BREAKING CHANGE:` footer in the body. A message that does not follow the format returns `null`; a commit-msg hook (commitlint) would reject it before it ever reaches the repository.",
    },
    {
      id: "semver-bump",
      title: "Computing the next semantic version from commits",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const RANK = { none: 0, patch: 1, minor: 2, major: 3 };

function bumpFor(commit) {
  if (commit.breaking) return "major";
  if (commit.type === "feat") return "minor";
  if (commit.type === "fix" || commit.type === "perf") return "patch";
  return "none"; // docs, chore, test, ci... do not trigger a release
}

function nextVersion(version, commits) {
  const bump = commits.map(bumpFor).reduce((a, b) => (RANK[b] > RANK[a] ? b : a), "none");
  const [major, minor, patch] = version.split(".").map(Number);
  if (bump === "major") return (major + 1) + ".0.0";
  if (bump === "minor") return major + "." + (minor + 1) + ".0";
  if (bump === "patch") return major + "." + minor + "." + (patch + 1);
  return version;
}

const since = [
  { type: "fix", breaking: false },
  { type: "docs", breaking: false },
  { type: "feat", breaking: false },
];

console.log(nextVersion("1.4.2", since));
console.log(nextVersion("1.4.2", [{ type: "fix", breaking: false }]));
console.log(nextVersion("1.4.2", [{ type: "chore", breaking: false }]));
console.log(nextVersion("1.4.2", [...since, { type: "refactor", breaking: true }]));`,
      expectedOutput: `1.5.0
1.4.3
1.4.2
2.0.0`,
      explanation: "The release bump is the *highest* bump among all commits since the last tag. Lower parts reset to zero when a higher part increases (`1.4.2` + feat → `1.5.0`, not `1.5.2`). This is exactly what semantic-release and release-please do; they add handling for `0.x` versions and pre-release channels.",
    },
    {
      id: "changelog",
      title: "Generating a grouped changelog",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const commits = [
  "feat(cart): add coupon codes",
  "fix(auth): refresh token before expiry",
  "chore: bump eslint",
  "feat(search): support quoted phrases",
  "fix!: reject negative quantities",
];

const SECTIONS = { feat: "Features", fix: "Bug Fixes", perf: "Performance" };

function changelog(version, messages) {
  const groups = {};
  const breaking = [];
  for (const msg of messages) {
    const m = /^(\\w+)(?:\\(([\\w-]+)\\))?(!)?: (.+)$/.exec(msg);
    if (!m) continue;
    const [, type, scope, bang, subject] = m;
    const line = "- " + (scope ? "**" + scope + ":** " : "") + subject;
    if (bang) breaking.push(line);
    if (!SECTIONS[type]) continue; // chore, docs... are left out of user-facing notes
    (groups[SECTIONS[type]] ??= []).push(line);
  }
  const out = ["## " + version];
  if (breaking.length) out.push("### BREAKING CHANGES", ...breaking);
  for (const [title, lines] of Object.entries(groups)) out.push("### " + title, ...lines);
  return out.join("\\n");
}

console.log(changelog("2.0.0", commits));`,
      expectedOutput: `## 2.0.0
### BREAKING CHANGES
- reject negative quantities
### Features
- **cart:** add coupon codes
- **search:** support quoted phrases
### Bug Fixes
- **auth:** refresh token before expiry
- reject negative quantities`,
      explanation: "Because commit subjects follow a grammar, release notes become a pure function of history. Internal changes (`chore`) are excluded, breaking changes are highlighted first, and each entry keeps its scope. In practice a release tool runs this in CI on merge to `main`, tags the commit and publishes the notes.",
    },
    {
      id: "trunk-feature-flag",
      title: "Real-world: merging unfinished work to trunk behind a flag",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Trunk-based development: the new checkout is merged daily but hidden
// until it is complete. The flag (not a long-lived branch) controls release.
const flags = { newCheckout: { enabled: true, allowList: ["qa-team", "u-42"] } };

function isEnabled(name, userId) {
  const flag = flags[name];
  return Boolean(flag?.enabled && flag.allowList.includes(userId));
}

function checkout(userId, cart) {
  if (isEnabled("newCheckout", userId)) return "new checkout for " + cart.length + " items";
  return "legacy checkout for " + cart.length + " items";
}

console.log(checkout("u-42", ["book", "pen"]));
console.log(checkout("u-7", ["book"]));
flags.newCheckout.enabled = false; // kill switch: no revert, no redeploy of code
console.log(checkout("u-42", ["book", "pen"]));`,
      expectedOutput: `new checkout for 2 items
legacy checkout for 1 items
legacy checkout for 2 items`,
      explanation: "Feature flags decouple **deploy** (code reaches production) from **release** (users see it). That is what makes trunk-based development safe: half-finished work is integrated and tested continuously but stays dark. Flags are technical debt, so remove them once the feature is fully rolled out.",
    },
  ],

  visualization: {
    id: "git-graph",
    caption: "Watch how branches are just pointers to commits. Compare a short-lived branch merged back quickly with a long-lived one: the longer it lives, the more commits land on main and the bigger the eventual merge.",
  },

  internals: `### What actually happens on merge

- A commit object stores a **tree** hash (the snapshot), parent hash(es), author, committer and message. Its own id is the hash of that content (SHA-1 by default; Git also supports SHA-256 repositories). Changing anything changes the id, which is why history is tamper-evident.
- A **branch** is a file containing one commit id; committing moves it forward. \`HEAD\` points at the current branch.
- A **three-way merge** finds the *merge base* (the best common ancestor) and combines the changes from both sides relative to it. A conflict occurs only when both sides changed the same lines differently. Divergence (commits on both sides since the merge base) is what grows with branch lifetime, and conflict probability grows with it.
- **Squash merge** creates a brand-new commit whose tree equals the merged result but with a single parent, so the branch commits are not ancestors of \`main\`. That is why deleting the branch after a squash merge is expected, and why continuing work on a squashed branch causes confusing conflicts.
- Hosting platforms implement PRs outside Git: the PR is a database record pointing at two refs, and CI runs against a temporary merge of the two (e.g. GitHub's \`refs/pull/N/merge\`), so tests check the result *after* merging, not just the branch.`,

  mistakes: [
    {
      title: "Giant mixed commits",
      explanation: "A commit that reformats files, renames a function and fixes a bug cannot be reviewed, reverted or bisected cleanly. Split by intent; `git add -p` stages hunks selectively.",
      wrong: { language: "text", code: `fix stuff + cleanup\n\n 48 files changed, 2,310 insertions(+), 1,985 deletions(-)` },
      right: { language: "text", code: `style: apply prettier to src/orders\nrefactor(orders): rename calcTot to calculateTotal\nfix(orders): include shipping in order total` },
    },
    {
      title: "Messages that describe what instead of why",
      explanation: "\"Change timeout to 30\" repeats the diff. Future readers need the reason, otherwise someone will change it back.",
      wrong: { language: "text", code: `change timeout to 30` },
      right: { language: "text", code: `fix(reports): raise export timeout to 30s\n\nLarge tenants (>50k rows) exceeded the 10s limit and got empty files.` },
    },
    {
      title: "Long-lived feature branches",
      explanation: "A branch that lives for weeks diverges from `main`, produces huge merge conflicts and delays feedback. Slice work smaller, merge daily, and hide unfinished features behind flags.",
    },
    {
      title: "Shipping a breaking change as a minor or patch release",
      explanation: "Consumers using `^1.2.0` automatically receive `1.3.0`. If it removes a function, their builds break without warning. Any incompatible change to the public API requires a MAJOR bump (or deprecate first, remove in the next major).",
    },
    {
      title: "Force-pushing shared branches",
      explanation: "Rewriting history others have pulled makes their copies diverge and can silently drop commits. Only rewrite your own unshared branches; use `git push --force-with-lease`, which refuses if the remote moved, and protect `main`.",
    },
  ],

  bestPractices: [
    "Keep branches short-lived: aim to merge within a day or two; slice features vertically and use feature flags for unfinished work.",
    "Make each commit atomic and buildable; write imperative subjects and explain *why* in the body.",
    "Adopt Conventional Commits and enforce them with a commit-msg hook or a CI check on PR titles when you squash-merge.",
    "Protect `main`: required reviews, required status checks, no force-push, linear history if your team prefers it.",
    "Version public packages and APIs with SemVer; automate tagging and changelog generation from commit history.",
    "Never commit secrets or generated artefacts; maintain a `.gitignore` and use secret scanning.",
  ],

  interview: [
    {
      question: "Compare trunk-based development with GitFlow. When would you pick each?",
      answer: "Trunk-based development integrates small changes into `main` at least daily, relying on CI, automated tests and feature flags; it minimises merge pain and suits continuous delivery of web services. GitFlow uses long-lived `develop`/`main` plus release and hotfix branches; it suits products released as discrete versions with several versions maintained in parallel (desktop or embedded software). For most continuously deployed services, trunk-based or GitHub flow is the better default because branch lifetime drives integration risk.",
      level: "intermediate",
    },
    {
      question: "What does each part of a semantic version mean, and what happens with `^1.4.0` in npm?",
      answer: "MAJOR changes for incompatible API changes, MINOR for backward-compatible features, PATCH for backward-compatible fixes. `^1.4.0` accepts any version `>=1.4.0 <2.0.0`, so consumers automatically get new minors and patches, which is only safe if the publisher follows SemVer. For `0.x` versions the caret is stricter (`^0.4.0` means `<0.5.0`) because 0.x allows breaking changes in minors.",
      level: "beginner",
    },
    {
      question: "Squash merge vs rebase merge vs merge commit: what are the trade-offs?",
      answer: "Merge commits preserve all commits and the true branch topology but clutter history. Squash merge gives one clean commit per PR (easy revert, readable `main`) but loses intermediate commits and makes the branch unusable afterwards. Rebase merge gives linear history with each commit preserved, but every commit must be clean and buildable. Many teams squash by default and use the PR title as a Conventional Commit.",
      level: "intermediate",
    },
    {
      question: "Why are atomic commits valuable beyond tidiness?",
      answer: "They make code review focused, allow `git revert` of one change without collateral damage, let `git bisect` identify the exact change that introduced a bug, and make cherry-picking a fix onto a release branch possible.",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "release-version",
      title: "Compute the next release version",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`releaseVersion(current, messages)\` where \`current\` is a version like \`"1.4.2"\` and \`messages\` is an array of commit subject lines since the last release.

Rules: a message is breaking if its type is followed by \`!\` (e.g. \`feat!:\` or \`fix(api)!:\`) → MAJOR. Otherwise \`feat\` → MINOR, \`fix\` or \`perf\` → PATCH. Other types and non-conventional messages do not trigger a release. Return the new version string, or \`null\` if nothing should be released.`,
      requirements: ["Use the highest bump found", "Reset lower parts to 0", "Return null when no release is needed"],
      input: `releaseVersion("1.4.2", ["fix: typo in error", "feat(cart): coupons"])`,
      expectedOutput: `"1.5.0"`,
      starter: `function releaseVersion(current, messages) {
  return current;
}
`,
      hints: [
        "Parse each message with a regex like `/^(\\w+)(\\([^)]*\\))?(!)?: /`.",
        "Give bumps a numeric rank (patch 1, minor 2, major 3) and keep the maximum.",
        "Split the version with `current.split(\".\").map(Number)` and rebuild it.",
      ],
      tests: [
        { description: "feat + fix gives minor", call: `releaseVersion("1.4.2", ["fix: typo in error", "feat(cart): coupons"])`, expected: "1.5.0" },
        { description: "only fix gives patch", call: `releaseVersion("1.4.2", ["fix(auth): token refresh"])`, expected: "1.4.3" },
        { description: "breaking with scope gives major", call: `releaseVersion("1.4.2", ["fix(api)!: remove v1 route", "feat: x"])`, expected: "2.0.0" },
        { description: "nothing releasable", call: `releaseVersion("1.4.2", ["docs: readme", "chore: deps", "wip"])`, expected: null },
        { description: "perf gives patch", call: `releaseVersion("0.9.9", ["perf: cache lookups"])`, expected: "0.9.10", hidden: true },
      ],
      solution: `function releaseVersion(current, messages) {
  const RANK = { patch: 1, minor: 2, major: 3 };
  let best = 0;
  for (const msg of messages) {
    const m = /^(\\w+)(\\([^)]*\\))?(!)?: /.exec(msg);
    if (!m) continue;
    let rank = 0;
    if (m[3]) rank = RANK.major;
    else if (m[1] === "feat") rank = RANK.minor;
    else if (m[1] === "fix" || m[1] === "perf") rank = RANK.patch;
    best = Math.max(best, rank);
  }
  if (best === 0) return null;
  const [major, minor, patch] = current.split(".").map(Number);
  if (best === 3) return \`\${major + 1}.0.0\`;
  if (best === 2) return \`\${major}.\${minor + 1}.0\`;
  return \`\${major}.\${minor}.\${patch + 1}\`;
}`,
      explanation: "The release bump is the maximum over all commits, so ranking bumps numerically keeps the logic simple. Version parts are numbers, not strings: `9 + 1` must give `10`, which is why `0.9.9` becomes `0.9.10` (SemVer versions do not roll over). Real tools add handling for `BREAKING CHANGE:` footers, `0.x` versions and pre-release identifiers.",
    },
    {
      kind: "self-check",
      id: "rewrite-history",
      title: "Turn a messy branch into reviewable commits",
      difficulty: "easy",
      language: "text",
      prompt: `A branch contains this single commit:

\`\`\`text
updates

- ran prettier on src/
- renamed fetchUsr to fetchUser everywhere
- fixed crash when the user list is empty
- added a test for the empty list
\`\`\`

Describe how you would split it into atomic commits and write each commit message (Conventional Commits, with a body where useful).`,
      requirements: ["One logical change per commit", "Conventional Commit subjects", "Bodies explain why where it is not obvious"],
      hints: ["Count the independent intents: formatting, renaming, bug fix (with its test).", "The test belongs with the fix it verifies so each commit builds and passes."],
      checklist: [
        "Formatting is its own commit (`style:`) so reviewers can skip it",
        "The rename is a separate `refactor:` commit with no behaviour change",
        "The fix and its test are in the same `fix:` commit",
        "Each subject is imperative and under about 50-72 characters",
        "The fix commit body explains the cause of the crash",
      ],
      solution: `style: apply prettier to src

refactor(users): rename fetchUsr to fetchUser

fix(users): handle empty user list in dashboard

The dashboard read users[0].name without checking the list length,
which threw a TypeError for new tenants with no users yet.
Adds a regression test for the empty list.`,
      explanation: "Separating mechanical changes (formatting, renames) from behaviour changes lets reviewers focus on the risky part and lets you revert the fix alone if needed. Keeping the test with the fix means every commit builds and passes, which keeps `git bisect` reliable.",
    },
    {
      kind: "self-check",
      id: "choose-strategy",
      title: "Choose a branching strategy",
      difficulty: "medium",
      language: "text",
      prompt: `For each team, recommend a branching strategy and justify it in 2-3 sentences:

1. A 6-person team deploying a SaaS web app to production several times a day, with good test coverage.
2. A team shipping a desktop application with yearly major versions, supporting the last two versions with security fixes.
3. A 25-person team whose PRs currently stay open for 1-2 weeks and regularly end in painful merges.`,
      requirements: ["One recommendation per team", "Justify with branch lifetime, release model and CI maturity"],
      hints: ["Ask: is the software continuously deployed or released as versions?", "For team 3, the problem is branch lifetime, not the tool."],
      checklist: [
        "Team 1: trunk-based development or GitHub flow, citing continuous deployment and strong CI",
        "Team 2: release branches (GitFlow-style or trunk + release branches) to patch old versions",
        "Team 3: shorten branch lifetime (smaller PRs, feature flags, daily integration) rather than adding more branch types",
        "Each answer mentions a concrete trade-off",
      ],
      solution: `1. Trunk-based development (or GitHub flow with same-day merges). Continuous deployment needs main to be always releasable; short branches and feature flags keep integration cheap, and the test suite gives the confidence to merge often.

2. Trunk + long-lived release branches (release/5.x, release/6.x), or GitFlow. Fixes land on main first and are cherry-picked to supported release branches. The ceremony is justified because several versions live in parallel.

3. Move towards trunk-based development: break work into PRs under ~400 changed lines, merge at least daily, hide unfinished features behind flags, and set a review turnaround target. Adding GitFlow would make the long-branch problem worse.`,
      explanation: "The choice follows from the release model (continuous vs versioned) and from branch lifetime. Most merge pain is caused by divergence, which only shorter-lived branches reduce.",
    },
  ],

  quiz: [
    {
      id: "q-semver-feat",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "A library at `3.2.5` adds a new optional parameter to a function and fixes a bug. What is the next version?",
      options: ["3.2.6", "3.3.0", "4.0.0", "3.3.6"],
      answer: 1,
      optionNotes: ["A new feature requires at least a MINOR bump.", null, "Nothing is incompatible, so MAJOR is not needed.", "PATCH resets to 0 when MINOR increases."],
      explanation: "A backward-compatible feature is a MINOR bump, and lower parts reset: `3.3.0`. The bug fix is included in the same release.",
    },
    {
      id: "q-snapshot",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Git stores each commit as a list of line differences from its parent.",
      answer: false,
      explanation: "A commit points to a snapshot (tree) of the whole project; unchanged files are shared. Diffs are computed when you ask for them. (Packfiles do compress objects using deltas internally, but that is a storage optimisation, not the data model.)",
    },
    {
      id: "q-cc-breaking",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which commit messages signal a breaking change under Conventional Commits? (Select all that apply)",
      options: ["`feat(api)!: remove v1 endpoints`", "`fix: handle null` with footer `BREAKING CHANGE: returns undefined now`", "`major: rewrite auth`", "`refactor: rename internal helper`"],
      answers: [0, 1],
      explanation: "A `!` after the type/scope or a `BREAKING CHANGE:` footer marks a breaking change. `major` is not a standard type, and an internal rename is not a public API change.",
    },
    {
      id: "q-long-branch",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Your team's feature branches live for three weeks and merges take a day to resolve. What is the most effective change?",
      options: ["Switch to GitFlow", "Merge smaller slices to main daily and hide unfinished work behind feature flags", "Require two more reviewers per PR", "Rebase the branch once at the end"],
      answer: 1,
      optionNotes: ["GitFlow adds branch types but does not shorten branch lifetime.", null, "More reviewers make PRs wait longer.", "A single rebase at the end produces the same conflicts."],
      explanation: "Conflict risk grows with divergence. Integrating small changes frequently (trunk-based development) is the remedy.",
    },
    {
      id: "q-caret",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "npm's `^2.3.1` allows versions up to but not including which version? (write it as X.Y.Z)",
      accepted: ["3.0.0"],
      explanation: "The caret allows changes that do not modify the left-most non-zero part, so `^2.3.1` means `>=2.3.1 <3.0.0`.",
    },
    {
      id: "q-squash",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "After a PR is squash-merged, why should the feature branch be deleted rather than reused?",
      options: ["Git cannot store branches after a squash", "The branch's commits are not ancestors of main, so further work on it will conflict with its own squashed copy", "Squash merges delete files on the branch", "CI stops running on squashed branches"],
      answer: 1,
      explanation: "Squash creates a new single-parent commit with the combined changes. The original commits remain unrelated to `main`, so Git sees them as different changes and reports conflicts.",
    },
  ],

  recap: [
    "Version control provides history, undo, parallel work and traceability; commits are snapshots identified by content hashes.",
    "Atomic commits with imperative subjects and a why-focused body make review, revert and bisect work.",
    "Conventional Commits (`type(scope)!: subject`) make history machine-readable: fix → PATCH, feat → MINOR, breaking → MAJOR.",
    "Branch lifetime drives merge pain: trunk-based and GitHub flow keep branches short; GitFlow suits versioned, multi-version products.",
    "SemVer communicates compatibility to consumers; automate tags and changelogs from commit history.",
    "Monorepos ease cross-project changes but need smart build tooling; polyrepos favour independent ownership and releases.",
  ],

  flashcards: [
    { id: "fc-atomic", kind: "definition", front: "Atomic commit", back: "A commit containing exactly one logical change that leaves the project building and passing tests." },
    { id: "fc-cc", kind: "syntax", front: "Conventional Commit header format", back: "`type(scope)!: description`, e.g. `feat(cart)!: remove legacy coupons`." },
    { id: "fc-semver", kind: "concept", front: "SemVer MAJOR.MINOR.PATCH", back: "MAJOR: incompatible API change. MINOR: backward-compatible feature. PATCH: backward-compatible fix." },
    { id: "fc-trunk", kind: "interview", front: "What makes trunk-based development safe?", back: "Fast CI, good automated tests, small changes merged at least daily, and feature flags to hide unfinished work." },
    { id: "fc-force", kind: "mistake", front: "Force-pushing `main`", back: "Rewrites shared history and can drop teammates' commits. Protect `main`; use `--force-with-lease` only on your own branches." },
  ],

  references: [
    { label: "Pro Git book (git-scm.com)", url: "https://git-scm.com/book/en/v2" },
    { label: "Conventional Commits 1.0.0", url: "https://www.conventionalcommits.org/en/v1.0.0/" },
    { label: "Semantic Versioning 2.0.0", url: "https://semver.org/" },
    { label: "Keep a Changelog", url: "https://keepachangelog.com/en/1.1.0/" },
    { label: "Trunk Based Development", url: "https://trunkbaseddevelopment.com/" },
    { label: "npm docs: semver ranges", url: "https://docs.npmjs.com/cli/v11/configuring-npm/package-json#dependencies" },
  ],
};

export default versionControlWorkflows;
