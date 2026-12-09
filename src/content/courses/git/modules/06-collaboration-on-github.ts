import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 12: remotes, pull requests and code review                          */
/* -------------------------------------------------------------------------- */

const pullRequestsAndReview: Lesson = {
  slug: "pull-requests-and-code-review",
  title: "Remotes, Pull Requests and Code Review",
  level: "intermediate",
  minutes: 40,
  summary: "Synchronise with remotes, open focused pull requests, review code effectively and choose a merge method.",
  objectives: [
    "Use fetch, pull and push correctly and explain how they move refs and objects",
    "Open a pull request from a branch or a fork with a clear description",
    "Give and receive code review that improves quality without blocking flow",
    "Choose between merge commit, squash and rebase merge methods, and use CODEOWNERS",
  ],
  keyConcepts: ["git fetch", "git pull", "git push", "Fork", "Pull request", "Draft PR", "Code review", "CODEOWNERS", "Merge methods", "Merge queue"],

  what: `A **pull request** (PR; GitLab calls it a *merge request*) is a hosting-platform feature, not a Git command: a proposal to merge one branch (the *head*) into another (the *base*), with a discussion thread, line comments, review approvals and automated checks attached.

PRs sit on top of Git's remote commands:

- \`git fetch\` downloads new objects and updates remote-tracking refs (\`origin/*\`). It never touches your branches or files.
- \`git pull\` = \`fetch\` + integrate the upstream into the current branch (merge by default, or rebase / fast-forward only, depending on configuration).
- \`git push\` uploads objects and asks the remote to move its branch ref, which it allows only as a fast-forward unless forced.

**Code review** is the human part: teammates read the change, ask questions and approve before it reaches the main branch.`,

  why: `Pull requests are the quality gate of nearly every professional team:

- **Shared understanding**: at least two people know every change.
- **Defect prevention**: reviewers catch bugs, security issues and missing tests; CI runs the test suite on the proposed merge result.
- **Documentation**: the PR description, discussion and linked issue explain *why* a change was made, forever linked from the merge commit.
- **Governance**: branch protection can require approvals and passing checks before anything lands on \`main\` (next lesson).

Done badly, PRs become a bottleneck: 2,000-line PRs sit for days and get rubber-stamped. Done well, small PRs are reviewed within hours.`,

  how: `**The PR lifecycle (GitHub flow)**:

1. \`git fetch\` and branch from \`origin/main\`; commit focused changes.
2. \`git push -u origin feature/x\` publishes the branch and sets its upstream.
3. Open a PR (web UI or \`gh pr create\`), possibly as a **draft** while work continues.
4. CI runs on the PR. GitHub tests the *merge result* via a hidden ref \`refs/pull/<n>/merge\`, and the branch itself via \`refs/pull/<n>/head\`.
5. Reviewers comment, request changes or approve. You push more commits (or fixup + force-push-with-lease) to address feedback.
6. When required checks and approvals pass, the PR is merged with the repository's allowed method (merge commit, squash, or rebase), optionally through a **merge queue**.
7. The head branch is deleted; everyone else picks up the change on their next \`fetch\`.

**Forks**: contributors without write access fork the repository, push to their fork and open a PR across repositories. Convention: \`origin\` = your fork, \`upstream\` = the original.`,

  subtopics: [
    {
      title: "fetch, pull and push",
      body: `\`git fetch\` is always safe: it only updates \`refs/remotes/*\`. Inspect before integrating: \`git log HEAD..origin/main\`.

\`git pull\` integrates according to config: \`pull.rebase=true\` (rebase local commits on top), \`pull.ff=only\` (refuse unless fast-forward), or merge. Since Git 2.27 Git warns if you have not chosen, because surprise merge commits are a common source of noise.

\`git push\` is rejected as **non-fast-forward** if the remote branch has commits you do not have: fetch and integrate first. \`--force-with-lease\` is the safe way to update a branch you deliberately rewrote. \`git push origin --delete feature/x\` deletes a remote branch; \`git fetch --prune\` removes stale remote-tracking refs.`,
      code: {
        language: "bash",
        code: `$ git push
To github.com:acme/shop.git
 ! [rejected]        feature/search -> feature/search (fetch first)
error: failed to push some refs to 'github.com:acme/shop.git'
hint: Updates were rejected because the remote contains work that you do not
hint: have locally. ...
$ git pull --rebase
Successfully rebased and updated refs/heads/feature/search.
$ git push
   8b9c0d1..3e4f5a6  feature/search -> feature/search`,
      },
    },
    {
      title: "Writing a good pull request",
      body: `- **Small and focused**: one concern per PR; aim for a size a reviewer can read in 15–30 minutes (often under ~400 changed lines). Split refactors from behaviour changes.
- **Title**: what changes, in the imperative (often a Conventional Commit header, since squash merges use it as the commit message).
- **Description**: *why* (link the issue), *what* changed, *how to test*, screenshots for UI, risks and rollout notes.
- **Self-review first**: read your own diff on the platform before requesting review; you will catch half the comments yourself.
- Use **draft PRs** for early feedback and PR templates (\`.github/pull_request_template.md\`) for consistency.
- Link issues with closing keywords (\`Closes #142\`) so they close on merge.`,
      code: {
        language: "bash",
        code: `$ gh pr create --draft --base main \\
    --title "feat(search): rank results by relevance" \\
    --body "Closes #142. Ranks by BM25 instead of recency. Test: npm test; try /search?q=shoes"
Creating draft pull request for feature/search into main in acme/shop
https://github.com/acme/shop/pull/91
$ gh pr checks 91
✓ ci / test (ubuntu-latest, 24)   1m42s
✓ ci / lint                       38s`,
      },
    },
    {
      title: "Reviewing code effectively",
      body: `Review priorities, in order: **correctness and security** (does it work, including edge cases and failure modes? any injection, auth or data-exposure issue?), **design** (does it fit the architecture, is it the simplest thing?), **tests** (do they cover the behaviour, would they catch a regression?), **readability** (names, comments, complexity). Formatting and style should be automated by linters, not reviewed by humans.

Good review comments are specific, kind and actionable, and label their weight: *"nit:"* (optional), *"question:"*, *"suggestion:"*, *"blocking:"*. GitHub **suggested changes** let the author apply a fix with one click. Review states: **Comment**, **Approve**, **Request changes**.

As an author, respond to every comment, do not take feedback personally, and resolve conversations when addressed.`,
      code: {
        language: "text",
        code: `blocking: \`amount\` comes straight from the request body and is passed to
the SQL string on line 42. Please use a parameterised query ($1) to avoid
SQL injection.

question: what happens if \`items\` is empty? \`reduce\` without an initial
value throws a TypeError here.

nit: \`calc\` could be \`calculateShippingCost\` for consistency with the
other helpers.`,
      },
    },
    {
      title: "CODEOWNERS and merge methods",
      body: `A **CODEOWNERS** file (in \`.github/\`, the root, or \`docs/\`) maps path patterns to users or teams. Owners are automatically requested for review, and branch protection can *require* their approval. The **last matching pattern wins**.

GitHub offers three **merge methods** (each can be enabled or disabled per repository):

| Method | Result on base branch |
|---|---|
| Create a merge commit | All PR commits + a merge commit (\`--no-ff\`) |
| Squash and merge | One new commit containing the whole PR |
| Rebase and merge | PR commits replayed individually (new ids), no merge commit |

A **merge queue** serialises merges on busy repositories: each PR is tested together with the ones ahead of it in the queue, so \`main\` is never broken by two individually-green PRs that conflict semantically.`,
      code: {
        language: "text",
        code: `# .github/CODEOWNERS
*                   @acme/maintainers
*.js                @acme/frontend
/infra/             @acme/platform
/src/payments/      @acme/payments @grace
docs/               @acme/docs`,
      },
    },
  ],

  syntax: {
    code: {
      language: "bash",
      code: `git remote add upstream https://github.com/original/project.git
git fetch [--prune] [<remote>]
git pull [--rebase | --ff-only]
git push [-u] <remote> <branch>
git push --force-with-lease
git push <remote> --delete <branch>
gh pr create [--draft] --base main --title "..." --body "..."
gh pr checkout 91    |    gh pr review 91 --approve    |    gh pr merge 91 --squash`,
    },
  },

  examples: [
    {
      id: "fetch-vs-pull",
      title: "fetch updates remote-tracking refs only",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const remote = { main: "C5" };
const local = { branches: { main: "C3" }, remoteTracking: { "origin/main": "C3" } };

function fetch() {
  for (const [name, id] of Object.entries(remote)) local.remoteTracking["origin/" + name] = id;
}
function pullFastForward() {
  fetch();
  local.branches.main = local.remoteTracking["origin/main"]; // assumes ff is possible
}

fetch();
console.log("after fetch:", local);
pullFastForward();
console.log("after pull :", local.branches);`,
      expectedOutput: `after fetch: { branches: { main: 'C3' }, remoteTracking: { 'origin/main': 'C5' } }
after pull : { main: 'C5' }`,
      explanation: "Fetch only moves `origin/main`; your `main` and your files are untouched, so it is always safe to run. Pull is fetch followed by an integration step that moves *your* branch (here a fast-forward; merge or rebase when histories diverged).",
    },
    {
      id: "fork-workflow",
      title: "Contributing through a fork",
      level: "intermediate",
      language: "bash",
      code: `$ gh repo fork expressjs/express --clone
✓ Created fork ada/express
✓ Cloned fork
$ cd express && git remote -v
origin    git@github.com:ada/express.git (fetch)
origin    git@github.com:ada/express.git (push)
upstream  https://github.com/expressjs/express.git (fetch)
upstream  https://github.com/expressjs/express.git (push)
$ git switch -c fix/router-trailing-slash upstream/master
$ # ...commit...
$ git push -u origin fix/router-trailing-slash
$ gh pr create --repo expressjs/express --base master \\
    --title "fix(router): handle trailing slash in mounted paths"`,
      explanation: "Without write access you push to your fork (`origin`) and open a cross-repository PR to `upstream`. Keep your fork current by fetching `upstream` and branching from `upstream/<default-branch>`; never commit to your fork's main.",
    },
    {
      id: "codeowners-model",
      title: "Last matching CODEOWNERS rule wins",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const rules = [
  { pattern: "*", owners: ["@acme/maintainers"] },
  { pattern: "*.js", owners: ["@acme/frontend"] },
  { pattern: "/src/payments/", owners: ["@acme/payments"] },
];

function matches(pattern, path) {
  if (pattern === "*") return true;
  if (pattern.startsWith("*.")) return path.endsWith(pattern.slice(1));
  if (pattern.startsWith("/") && pattern.endsWith("/")) return path.startsWith(pattern.slice(1));
  return path === pattern;
}

function ownersOf(path) {
  let owners = [];
  for (const r of rules) if (matches(r.pattern, path)) owners = r.owners; // later rules override
  return owners;
}

console.log(ownersOf("README.md"));
console.log(ownersOf("src/app.js"));
console.log(ownersOf("src/payments/charge.js"));`,
      expectedOutput: `[ '@acme/maintainers' ]
[ '@acme/frontend' ]
[ '@acme/payments' ]`,
      explanation: "Rules are evaluated top to bottom and the **last** match wins; owners are not merged. `charge.js` matches all three rules, so payments owns it. Put broad defaults first and specific paths last. (Real CODEOWNERS supports more gitignore-style patterns; you will implement a few in the exercise.)",
    },
    {
      id: "review-loop",
      title: "Real-world: addressing review feedback",
      level: "real-world",
      language: "bash",
      code: `# Reviewer requested changes on two commits of PR #91
$ git switch feature/search && git pull --ff-only
$ # fix the bug in the index builder
$ git commit --fixup=1d2e3f4
$ # rename per the nit
$ git commit -m "refactor(search): rename calc to calculateScore"
$ git push                              # reviewers can see exactly what changed
$ gh pr review 91 --comment -b "Addressed all comments; fixup will be squashed before merge."
$ # after approval:
$ git rebase -i --autosquash origin/main && git push --force-with-lease
$ gh pr merge 91 --squash --delete-branch`,
      explanation: "Pushing new commits during review lets reviewers see only the delta (\"changes since last review\"). Squash away fixups just before merging, or let the squash-merge method do it. Some teams forbid force pushes during review because they reset review context; agree on a convention.",
    },
  ],

  internals: `### What push actually does

The client and server exchange ref advertisements, the client computes which objects the server lacks (commits not reachable from the server's refs), sends them as a **packfile**, then requests ref updates (\`old-id new-id refname\`). The server checks each update is a fast-forward (unless forced and allowed), runs server-side hooks (\`pre-receive\`, \`update\`) where branch protection is enforced, then moves the refs. Atomicity is per ref unless \`--atomic\` is used.

### Fetch refspecs

\`remote.origin.fetch = +refs/heads/*:refs/remotes/origin/*\` maps every remote branch to a remote-tracking ref; the \`+\` allows non-fast-forward updates (remote branches may be force-pushed). You can add refspecs, e.g. \`+refs/pull/*/head:refs/remotes/origin/pr/*\` to fetch every PR's head from GitHub.

### Pull request refs

GitHub exposes \`refs/pull/<n>/head\` (the PR branch tip) and \`refs/pull/<n>/merge\` (a test merge of head into base, recomputed when either changes). CI for \`pull_request\` events checks out the merge ref by default, so tests run against what \`main\` would look like after merging.

### Squash merge and branch reuse

Squash merging creates a brand-new commit on main; the PR's commits are not ancestors of main. Git therefore considers the head branch unmerged, which is why GitHub offers to delete it and why continuing to use it causes conflicts (see the Merge lesson).`,

  mistakes: [
    {
      title: "Huge pull requests",
      explanation: "Review quality drops sharply with size; large PRs get superficial approval and are risky to deploy and revert. Split by layer or by step (refactor first, behaviour change second), or use stacked PRs and feature flags.",
    },
    {
      title: "Running `git pull` on autopilot",
      explanation: "With diverged history and no configuration, pull creates merge commits; with conflicts, it leaves you mid-merge. Fetch, look, then integrate deliberately, or configure `pull.rebase`/`pull.ff`.",
      wrong: { language: "bash", code: `git pull   # "Merge branch 'main' of github.com:acme/shop" again` },
      right: { language: "bash", code: `git fetch\ngit log --oneline HEAD..origin/main\ngit rebase origin/main   # or: git merge --ff-only origin/main` },
    },
    {
      title: "Reviewing style instead of substance",
      explanation: "Dozens of formatting comments bury the one comment about a security bug. Automate formatting and linting in CI and pre-commit hooks; spend human attention on correctness, design and tests.",
    },
  ],

  bestPractices: [
    "Keep PRs small, focused and described (why, what, how to test, risk).",
    "Self-review the diff before requesting review; mark the PR as draft until it is ready.",
    "Review within one working day; label comment severity (nit / question / blocking).",
    "Automate style with linters/formatters; require CI to pass before review.",
    "Use CODEOWNERS for areas needing expert review, and a merge queue on busy repositories.",
  ],

  interview: [
    {
      question: "What is the difference between `git fetch` and `git pull`?",
      answer: "`fetch` downloads objects and updates remote-tracking refs only; it never changes your branches or working tree. `pull` runs fetch and then integrates the upstream into the current branch by merge, rebase or fast-forward depending on configuration.",
      level: "beginner",
    },
    {
      question: "What do you look for when reviewing a pull request?",
      answer: "In priority order: correctness (logic, edge cases, error handling), security (input validation, authZ, secrets, injection), design and fit with the architecture, tests that would catch regressions, operability (logging, metrics, migrations, rollback), then readability. Style should be enforced by tooling, not reviewers.",
      level: "intermediate",
    },
    {
      question: "Compare GitHub's merge methods.",
      answer: "Merge commit keeps all commits plus a two-parent merge commit (full history, easy to revert a whole PR with -m 1). Squash creates one commit per PR (clean linear main, loses individual commits, branch appears unmerged to Git). Rebase merge replays commits individually for a linear history without merge commits (commit ids change).",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "codeowners",
      title: "Resolve CODEOWNERS for a path",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`owners(codeowners, path)\`. \`codeowners\` is the file text; each non-empty line not starting with \`#\` is \`<pattern> <owner> [<owner>…]\`. Supported patterns:

- \`*\`: every file
- \`*.ext\`: files whose name ends with \`.ext\` anywhere
- \`/dir/\`: files under \`dir/\` at the repository root
- \`dir/\` (no leading slash): files under a directory named \`dir\` at **any** depth
- anything else: an exact path (a leading \`/\` is ignored)

The **last** matching line wins. Return its owners array, or \`[]\` if nothing matches. \`path\` never starts with \`/\`.`,
      requirements: ["Ignore comments and blank lines", "Support the five pattern kinds", "Last match wins"],
      input: `owners("*  @a\\n/src/  @b", "src/x.js")`,
      expectedOutput: `["@b"]`,
      starter: `function owners(codeowners, path) {
  const first = codeowners.split("\\n")[0].trim().split(/\\s+/);
  return first.slice(1);
}
`,
      hints: [
        "Split into lines, trim, skip empty lines and lines starting with `#`, then split each on whitespace.",
        "Write `matches(pattern, path)` with one branch per pattern kind. For `dir/` at any depth: `path.startsWith(dir) || path.includes(\"/\" + dir)`.",
        "Loop over all rules and overwrite the result on every match, so the last one wins.",
      ],
      tests: [
        { description: "root directory rule overrides default", call: `owners("*  @a\\n/src/  @b", "src/x.js")`, expected: ["@b"] },
        { description: "extension rule", call: `owners("*.md @docs\\n*.js @fe @lead", "lib/util.js")`, expected: ["@fe", "@lead"] },
        { description: "comments and no match", call: `owners("# owners\\n\\n*.md @docs", "src/app.ts")`, expected: [] },
        { description: "unanchored dir matches at any depth", call: `owners("* @a\\ndocs/ @docs", "packages/ui/docs/intro.md")`, expected: ["@docs"] },
        { description: "anchored dir does not match deeper", call: `owners("* @a\\n/docs/ @docs", "packages/ui/docs/intro.md")`, expected: ["@a"], hidden: true },
        { description: "exact path with leading slash", call: `owners("* @a\\n/package.json @deps", "package.json")`, expected: ["@deps"], hidden: true },
        { description: "order matters", call: `owners("/src/ @b\\n* @a", "src/x.js")`, expected: ["@a"], hidden: true },
      ],
      solution: `function owners(codeowners, path) {
  const matches = (pattern, p) => {
    if (pattern === "*") return true;
    if (pattern.startsWith("*.")) return p.endsWith(pattern.slice(1));
    if (pattern.endsWith("/")) {
      if (pattern.startsWith("/")) return p.startsWith(pattern.slice(1));
      return p.startsWith(pattern) || p.includes("/" + pattern);
    }
    return p === pattern.replace(/^\\//, "");
  };
  let result = [];
  for (const raw of codeowners.split("\\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const [pattern, ...who] = line.split(/\\s+/);
    if (matches(pattern, path)) result = who;
  }
  return result;
}`,
      explanation: "GitHub evaluates CODEOWNERS like this: gitignore-style patterns, last match wins, owners are not accumulated. The hidden \"order matters\" test shows the classic bug: a catch-all `*` at the bottom silently overrides every specific rule above it.",
    },
    {
      kind: "self-check",
      id: "review-a-pr",
      title: "Write a PR description and review comments",
      difficulty: "medium",
      language: "text",
      prompt: `You are given this diff in a PR titled "update shipping":

\`\`\`js
- export function shipping(total) { return total > 50 ? 0 : 7.5; }
+ export function shipping(order) {
+   const t = order.items.reduce((s, i) => s + i.price * i.qty);
+   if (order.country != "US") return 25
+   return t > 75 ? 0 : 7.5;
+ }
\`\`\`

(1) Rewrite the PR title and write a description. (2) Write at least four review comments, labelled by severity.`,
      requirements: ["A conventional, specific title", "Description with why / what / how to test / risk", "At least four labelled review comments"],
      hints: ["Look at `reduce` without an initial value, the changed function signature (a breaking change for callers), `!=` and the missing tests.", "Severity labels: blocking / question / suggestion / nit."],
      checklist: [
        "Title like `feat(shipping)!: charge international orders and raise free-shipping threshold`",
        "Description explains why the threshold changed, links an issue, lists test steps and notes that callers must now pass an order (breaking)",
        "Blocking comment: `reduce` without an initial value throws on an empty `items` array",
        "Comment on the signature change from `total` to `order` breaking existing callers",
        "Comment asking for unit tests covering US/non-US and threshold boundaries (75 vs 75.01)",
        "Nit/suggestion: use `!==`, add the missing semicolon, name `t` more clearly",
      ],
      solution: `Title: feat(shipping)!: flat international rate and $75 free-shipping threshold

Description:
Why: Closes #210. Finance raised the free-shipping threshold to $75 and international orders need a flat $25 rate.
What: shipping() now takes an order (items + country) instead of a total.
How to test: npm test; checkout with a US cart of $74.99 / $75.01 and a DE cart.
Risk: BREAKING for callers of shipping(total); all 3 call sites updated in this PR.

Review comments:
blocking: items.reduce(...) has no initial value; an empty cart throws "Reduce of empty array with no initial value". Use reduce(fn, 0).
question: "> 75" means exactly $75.00 still pays shipping. Is that the intended rule? The ticket says "orders of $75 or more".
blocking: please add unit tests for US vs non-US and the threshold boundary.
suggestion: use !== and rename t to subtotal.
nit: missing semicolon after "return 25".`,
      explanation: "A good review finds the runtime bug, the contract change and the missing tests before style. A good description lets reviewers verify the intent (\"$75 or more\") against the implementation (\"> 75\").",
    },
  ],

  quiz: [
    {
      id: "q-fetch-safe",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`git fetch` can modify files in your working directory.",
      answer: false,
      explanation: "Fetch only downloads objects and updates remote-tracking refs.",
    },
    {
      id: "q-push-rejected",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "`git push` is rejected with \"fetch first\". What is the right next step?",
      options: ["git push --force", "Fetch and integrate (e.g. git pull --rebase), then push", "Delete the remote branch", "Clone again"],
      answer: 1,
      explanation: "The remote has commits you lack. Integrate them, then your push will be a fast-forward. Forcing would delete someone's work.",
    },
    {
      id: "q-codeowners-last",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "CODEOWNERS contains `/api/ @backend` on line 1 and `* @leads` on line 2. Who owns `api/users.js`?",
      options: ["@backend", "@leads", "Both", "Nobody"],
      answer: 1,
      explanation: "The last matching pattern wins, and `*` matches everything. Put the catch-all first.",
    },
    {
      id: "q-merge-ref",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "For a `pull_request` event, what does GitHub Actions check out by default?",
      options: ["The base branch tip", "The PR head commit", "A merge commit of the PR head into the base (refs/pull/N/merge)", "The default branch of the fork"],
      answer: 2,
      explanation: "CI tests the result of merging, so it catches problems that only appear when combined with the latest base.",
    },
    {
      id: "q-review-priority",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which issues should a human reviewer prioritise? (Select all that apply)",
      options: ["A missing authorization check", "Inconsistent indentation", "An unhandled empty-array case", "Missing tests for new behaviour"],
      answers: [0, 2, 3],
      explanation: "Security, correctness and tests matter most. Indentation should be fixed automatically by a formatter.",
    },
  ],

  recap: [
    "fetch updates `origin/*` only; pull = fetch + merge/rebase/ff; push moves the remote ref if it is a fast-forward.",
    "A PR proposes merging head into base, with discussion, reviews and checks; forks enable outside contributions.",
    "Small, well-described PRs with self-review get faster and better reviews.",
    "Review for correctness, security, design and tests; automate style.",
    "CODEOWNERS (last match wins) routes reviews; merge methods and merge queues shape main's history.",
  ],

  flashcards: [
    { id: "fc-fetch-pull", kind: "concept", front: "fetch vs pull?", back: "fetch: download + update remote-tracking refs. pull: fetch + integrate into current branch." },
    { id: "fc-push-u", kind: "syntax", front: "Push a new branch and set its upstream?", back: "`git push -u origin <branch>`" },
    { id: "fc-codeowners", kind: "definition", front: "CODEOWNERS precedence?", back: "The last matching pattern in the file wins; owners are not combined." },
    { id: "fc-merge-methods", kind: "concept", front: "GitHub's three merge methods?", back: "Merge commit, squash and merge, rebase and merge." },
  ],

  references: [
    { label: "GitHub Docs: About pull requests", url: "https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/about-pull-requests" },
    { label: "GitHub Docs: About code owners", url: "https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners" },
    { label: "Google Engineering Practices: Code Review", url: "https://google.github.io/eng-practices/review/" },
    { label: "Pro Git: Working with Remotes", url: "https://git-scm.com/book/en/v2/Git-Basics-Working-with-Remotes" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 13: GitHub Actions and branch protection                            */
/* -------------------------------------------------------------------------- */

const actionsAndProtection: Lesson = {
  slug: "github-actions-and-branch-protection",
  title: "GitHub Actions Basics, Branch Protection and Rulesets",
  level: "intermediate",
  minutes: 40,
  summary: "Automate checks on every push and pull request with GitHub Actions, and enforce them on main with branch protection rules and rulesets.",
  objectives: [
    "Read and write a basic GitHub Actions workflow: events, jobs, steps, runners",
    "Use secrets, permissions and caching safely",
    "Configure branch protection or rulesets requiring reviews and status checks",
    "Explain how required checks, approvals and merge queues interact",
  ],
  keyConcepts: ["Workflow", "Event / trigger", "Job", "Step", "Runner", "Action", "GITHUB_TOKEN", "Secrets", "Branch protection rule", "Ruleset", "Required status check"],

  what: `**GitHub Actions** is GitHub's built-in automation platform. A **workflow** is a YAML file in \`.github/workflows/\` that runs **jobs** on **runners** (virtual machines hosted by GitHub or self-hosted) when **events** happen, such as a push, a pull request, a schedule or a manual trigger. Each job is a sequence of **steps**, which either run shell commands (\`run:\`) or use reusable **actions** (\`uses:\`).

**Branch protection rules** and the newer **rulesets** are repository (or organisation) settings that restrict what can happen to important branches: for example "changes to \`main\` require a pull request with one approval and a passing \`ci / test\` check, and nobody may force-push".

Together they turn team conventions into guarantees. (CI/CD pipelines in depth are covered in the CI/CD course; this lesson covers the essentials every Git user needs.)`,

  why: `Conventions that rely on memory fail: someone pushes directly to \`main\` on a Friday evening, a PR is merged with failing tests, or a force push wipes a colleague's commits. Automation and enforcement fix that:

- CI runs the same tests, linting and builds on every change, on a clean machine, before merge.
- Required status checks make "green CI" a precondition, not a suggestion.
- Required reviews guarantee a second pair of eyes; CODEOWNERS reviews guarantee the *right* eyes.
- Blocking force pushes and deletions protects shared history.`,

  how: `**Workflow execution**:

1. An event occurs (e.g. \`pull_request\` opened). GitHub finds workflows whose \`on:\` section matches (event type, branches, paths).
2. Jobs without \`needs:\` start **in parallel**, each on a fresh runner; \`needs:\` creates dependencies (a DAG).
3. Each job's steps run in order in the same runner: typically \`actions/checkout\` to get the code, a setup action (Node, Python…), then build/test commands. A failing step fails the job (unless \`continue-on-error\`).
4. Each job reports a **check run** on the commit (\`<workflow> / <job>\`), visible on the PR.

**Enforcement**: when someone tries to update a protected branch (pushing directly or merging a PR), GitHub evaluates the applicable rules: required PR and approvals, required check runs successful on the head commit, branch up to date if required, signed commits, linear history and so on. If any rule fails, the merge button is disabled and pushes are rejected (\`GH006: Protected branch update failed\` / \`GH013: Repository rule violations found\`).`,

  subtopics: [
    {
      title: "Anatomy of a workflow",
      body: `Key parts:

- \`on:\`: triggers (\`push\`, \`pull_request\`, \`workflow_dispatch\`, \`schedule\` with cron, \`release\`…), with filters like \`branches\` and \`paths\`.
- \`permissions:\`: scopes of the automatic \`GITHUB_TOKEN\`; grant the minimum (e.g. \`contents: read\`).
- \`jobs.<id>.runs-on\`: runner label, e.g. \`ubuntu-latest\`.
- \`strategy.matrix\`: run the job for several combinations (Node versions, OSes).
- \`steps\`: \`uses: owner/repo@ref\` for actions, \`run:\` for shell, \`with:\` for inputs, \`env:\` for variables.
- \`concurrency:\`: cancel outdated runs for the same branch.`,
      code: {
        language: "yaml",
        code: `# .github/workflows/ci.yml
name: ci
on:
  pull_request:
  push:
    branches: [main]
permissions:
  contents: read
concurrency:
  group: ci-\${{ github.ref }}
  cancel-in-progress: true
jobs:
  test:
    runs-on: ubuntu-latest
    strategy:
      matrix:
        node: [22, 24]
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: \${{ matrix.node }}
          cache: npm
      - run: npm ci
      - run: npm test
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 24, cache: npm }
      - run: npm ci && npm run lint`,
      },
    },
    {
      title: "Secrets, tokens and security",
      body: `- **Secrets** (repository, environment or organisation level) are injected with \`\${{ secrets.NAME }}\` and masked in logs. Never echo or write them to artifacts.
- **\`GITHUB_TOKEN\`** is created per run, scoped to the repository and expires when the job ends. Set \`permissions:\` explicitly; new repositories default to read-only contents.
- **Pull requests from forks** run \`pull_request\` workflows with a read-only token and **no secrets**, so untrusted code cannot exfiltrate them. \`pull_request_target\` runs in the base repository's context *with* secrets: never check out and run the PR's code in it.
- **Pin actions**: third-party actions run with your token. Pin to a full commit SHA (or at least a major version from a trusted publisher) and keep them updated with Dependabot.
- Prefer **OIDC** (\`id-token: write\`) to long-lived cloud credentials for deployments.`,
    },
    {
      title: "Branch protection rules",
      body: `Classic branch protection rules (Settings → Branches) apply to branches matching a name pattern (e.g. \`main\`, \`release/*\`). The most important options:

- **Require a pull request before merging**, with N required approvals, dismissal of stale approvals when new commits are pushed, and required review from Code Owners.
- **Require status checks to pass**, choosing specific checks (e.g. \`ci / test (24)\`), and optionally **require branches to be up to date** before merging.
- **Require conversation resolution**, **signed commits**, **linear history** (blocks merge commits), **merge queue**, **deployments to succeed**.
- **Do not allow bypassing** the above (by default admins can bypass), **block force pushes** and **block deletions**.`,
    },
    {
      title: "Rulesets",
      body: `**Repository rulesets** (generally available since 2023) are the newer model and are recommended for new setups:

- Several rulesets can apply to the same branch; they **layer**, and the most restrictive outcome of each rule wins (unlike classic rules, where only one rule pattern applies to a branch).
- Each has an **enforcement status**: *Active*, *Disabled*, or *Evaluate* (dry-run, reports what would be blocked; available on GitHub Enterprise).
- An explicit **bypass list** (roles, teams, GitHub Apps) instead of an "include administrators" checkbox.
- Can target **branches and tags** (e.g. protect \`v*\` tags from deletion) and be defined at **organisation level** for many repositories.
- Anyone with read access can see which rules apply, so contributors know why a push was rejected.`,
      code: {
        language: "bash",
        code: `$ git push origin main
remote: error: GH013: Repository rule violations found for refs/heads/main.
remote: Review all repository rules at https://github.com/acme/shop/rules?ref=refs%2Fheads%2Fmain
remote:
remote: - Changes must be made through a pull request.
remote: - Required status check "ci / test (24)" is expected.
To github.com:acme/shop.git
 ! [remote rejected] main -> main (push declined due to repository rule violations)`,
      },
    },
  ],

  syntax: {
    code: {
      language: "yaml",
      code: `on: { push: { branches: [main] }, pull_request: {}, workflow_dispatch: {} }
permissions: { contents: read }
jobs:
  <job-id>:
    runs-on: ubuntu-latest
    needs: [<other-job>]          # optional dependency
    if: github.event_name == 'push'
    env: { NODE_ENV: test }
    steps:
      - uses: actions/checkout@v4
      - name: Run tests
        run: npm test
        env:
          API_KEY: \${{ secrets.API_KEY }}`,
    },
  },

  examples: [
    {
      id: "job-order",
      title: "Jobs form a dependency graph",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// jobs and their "needs", as in a workflow file
const jobs = { lint: [], test: [], build: ["lint", "test"], deploy: ["build"] };

// Group jobs into waves that can run in parallel
const done = new Set();
const waves = [];
while (done.size < Object.keys(jobs).length) {
  const ready = Object.keys(jobs).filter((j) => !done.has(j) && jobs[j].every((n) => done.has(n)));
  if (ready.length === 0) throw new Error("cycle in needs");
  waves.push(ready);
  ready.forEach((j) => done.add(j));
}
waves.forEach((w, i) => console.log("wave", i + 1 + ":", w.join(", ")));`,
      expectedOutput: `wave 1: lint, test
wave 2: build
wave 3: deploy`,
      explanation: "Jobs without `needs` start immediately and in parallel on separate runners; a job starts only when every job it needs has succeeded. If `test` fails, `build` and `deploy` are skipped. This is why splitting lint and test into separate jobs speeds up feedback.",
    },
    {
      id: "merge-gate",
      title: "Evaluating merge requirements",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const rules = { approvals: 1, checks: ["ci / test", "ci / lint"], dismissStale: true };
const pr = {
  head: "c9",
  reviews: [{ user: "grace", state: "APPROVED", commit: "c7" }],
  checks: { "ci / test": "success", "ci / lint": "failure" },
};

const reasons = [];
const approvals = pr.reviews.filter(
  (r) => r.state === "APPROVED" && (!rules.dismissStale || r.commit === pr.head),
);
if (approvals.length < rules.approvals) reasons.push("needs approval on latest commit");
for (const c of rules.checks) if (pr.checks[c] !== "success") reasons.push(c + " is " + (pr.checks[c] ?? "missing"));
console.log(reasons.length ? "blocked: " + reasons.join("; ") : "mergeable");`,
      expectedOutput: `blocked: needs approval on latest commit; ci / lint is failure`,
      explanation: "With \"dismiss stale approvals\", an approval given on commit `c7` no longer counts after new commits (`c9`) are pushed, so a reviewer must look again. Each required check must report success on the head commit. You will build a fuller version of this gate in the exercise.",
    },
    {
      id: "deploy-workflow",
      title: "Deploying only from main after CI",
      level: "advanced",
      language: "yaml",
      code: `name: deploy
on:
  push:
    branches: [main]
permissions:
  contents: read
  id-token: write              # OIDC token for the cloud provider
jobs:
  test:
    uses: ./.github/workflows/ci.yml      # reuse the CI workflow (workflow_call)
  deploy:
    needs: test
    runs-on: ubuntu-latest
    environment: production               # can require manual approval
    concurrency: { group: production, cancel-in-progress: false }
    steps:
      - uses: actions/checkout@v4
      - run: ./scripts/deploy.sh
        env:
          DEPLOY_REGION: eu-west-1`,
      explanation: "A reusable workflow (`uses: ./.github/workflows/ci.yml`, which must declare `on: workflow_call`) avoids duplicating CI. The `production` environment can require reviewers and holds production-only secrets; the concurrency group ensures only one deployment runs at a time without cancelling a deployment midway.",
    },
    {
      id: "ruleset-api",
      title: "Real-world: protecting main as code",
      level: "real-world",
      language: "bash",
      code: `$ cat ruleset.json
{
  "name": "protect-main",
  "target": "branch",
  "enforcement": "active",
  "conditions": { "ref_name": { "include": ["~DEFAULT_BRANCH"], "exclude": [] } },
  "rules": [
    { "type": "deletion" },
    { "type": "non_fast_forward" },
    { "type": "pull_request", "parameters": {
        "required_approving_review_count": 1,
        "dismiss_stale_reviews_on_push": true,
        "require_code_owner_review": true,
        "require_last_push_approval": false,
        "required_review_thread_resolution": true } },
    { "type": "required_status_checks", "parameters": {
        "strict_required_status_checks_policy": true,
        "required_status_checks": [ { "context": "ci / test (24)" }, { "context": "ci / lint" } ] } }
  ],
  "bypass_actors": []
}
$ gh api -X POST repos/acme/shop/rulesets --input ruleset.json --jq '.id'
4815162`,
      explanation: "Rulesets can be managed through the REST API (or Terraform's GitHub provider), so protection is reviewable and reproducible across repositories. `non_fast_forward` blocks force pushes; `strict_required_status_checks_policy` is \"require branches to be up to date\". The exact JSON schema is in the REST API docs for rulesets.",
    },
  ],

  visualization: {
    id: "cicd-pipeline",
    caption: "Follow a commit through the pipeline: triggered by a push or PR, jobs run (some in parallel), and only when every required stage is green can the change be merged or deployed.",
  },

  internals: `### Where workflows come from

For \`push\` events, the workflow file is read from the pushed commit. For \`pull_request\`, it is read from the PR's merge commit, so a PR can change CI and see the effect, but with a read-only token for forks. For \`pull_request_target\` and \`workflow_run\`, the workflow file comes from the base branch, which is why those events get secrets.

### Check runs and required checks

Each job creates a **check run** attached to a commit SHA. A required status check is matched by name (the check's context). If a required check never reports (e.g. the workflow was skipped by a \`paths\` filter), the PR waits forever on "Expected: waiting for status to be reported", a frequent gotcha: required checks should come from workflows that always run, or use a lightweight job that always reports.

### Runner lifecycle

GitHub-hosted runners are fresh VMs per job: nothing persists between jobs except through artifacts (\`actions/upload-artifact\`) and caches (\`actions/cache\` or the setup actions' \`cache:\` input, keyed by lockfile hash).

### Enforcement point

Branch rules are enforced server-side when refs are updated: both for pushes (pre-receive) and for merges through the UI/API. Local hooks cannot bypass them, and \`--force\` is rejected when force pushes are blocked.`,

  mistakes: [
    {
      title: "Workflows with excessive permissions",
      explanation: "Leaving the token with write-all permissions lets any compromised step (or third-party action) push code or create releases. Declare minimal `permissions:` at the workflow or job level.",
      wrong: { language: "yaml", code: `permissions: write-all` },
      right: { language: "yaml", code: `permissions:\n  contents: read\n  pull-requests: write   # only if the job comments on PRs` },
    },
    {
      title: "Running untrusted PR code with secrets",
      explanation: "`pull_request_target` + checking out `github.event.pull_request.head.sha` + `npm install` runs attacker-controlled code with your secrets. Use `pull_request` for building and testing contributions.",
    },
    {
      title: "Protection rules that admins silently bypass",
      explanation: "Classic rules historically let admins bypass by default. Enable \"Do not allow bypassing the above settings\" or use rulesets with an explicit, minimal bypass list.",
    },
  ],

  bestPractices: [
    "Run CI on `pull_request` and on pushes to `main`; make the important jobs required checks.",
    "Set least-privilege `permissions:` and pin third-party actions (full SHA or trusted major version).",
    "Use caching and concurrency groups to keep feedback fast and cancel superseded runs.",
    "Protect `main` (and release branches/tags): PRs, approvals, required checks, no force push or deletion.",
    "Prefer rulesets for new setups; manage them as code via the API or Terraform.",
  ],

  interview: [
    {
      question: "Explain workflows, jobs, steps and runners in GitHub Actions.",
      answer: "A workflow is a YAML file triggered by events. It contains jobs, which run in parallel by default (or in order via `needs`) each on its own runner (a VM or container host). A job is a sequence of steps executed on that runner; a step runs a shell command or a reusable action.",
      level: "beginner",
    },
    {
      question: "Why are secrets not available to workflows triggered by pull requests from forks?",
      answer: "The PR's code is untrusted: if secrets were exposed, anyone could open a PR that prints or exfiltrates them. GitHub runs `pull_request` workflows from forks with a read-only GITHUB_TOKEN and no secrets. `pull_request_target` does have secrets, so it must never execute the PR's code.",
      level: "intermediate",
    },
    {
      question: "How do rulesets differ from classic branch protection rules?",
      answer: "Rulesets can layer (multiple apply, most restrictive wins), have enforcement states including evaluate mode, use explicit bypass lists, can target tags as well as branches, can be defined at organisation level, and are visible to anyone with read access. Classic rules apply one matching pattern per branch and are repository-only.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "merge-gate-ex",
      title: "Implement a branch-protection merge gate",
      difficulty: "hard",
      language: "javascript",
      prompt: `Implement \`canMerge(pr, rules)\` returning \`{ allowed, reasons }\` (\`reasons\` in the order listed below).

\`rules\`: \`{ requiredApprovals, requiredChecks: string[], dismissStale, requireUpToDate, requireCodeOwner }\`.
\`pr\`: \`{ author, head, behindBase, reviews: [{ user, state, commit, codeOwner }], checks: { [name]: status } }\`.

Rules:
1. Each reviewer's **latest** review (last in the array for that user) is the one that counts. Reviews by the PR author never count.
2. An approval counts only if \`state === "APPROVED"\` and (when \`dismissStale\`) \`commit === pr.head\`.
3. Any counting reviewer whose latest state is \`"CHANGES_REQUESTED"\` blocks with reason \`"changes requested by <user>"\`.
4. Fewer counting approvals than \`requiredApprovals\` → \`"needs <n> approval(s)"\` (n = required count).
5. \`requireCodeOwner\` and no counting approval with \`codeOwner: true\` → \`"needs code owner approval"\`.
6. For each required check (in order) not \`"success"\` → \`"<name>: <status or 'missing'>"\`.
7. \`requireUpToDate\` and \`behindBase > 0\` → \`"branch is out of date"\`.`,
      requirements: ["Latest review per user wins", "Author's own reviews ignored", "Stale approvals dismissed when configured", "Reasons in the specified order"],
      starter: `function canMerge(pr, rules) {
  const reasons = [];
  const approvals = pr.reviews.filter((r) => r.state === "APPROVED").length;
  if (approvals < rules.requiredApprovals) reasons.push("needs " + rules.requiredApprovals + " approval(s)");
  return { allowed: reasons.length === 0, reasons };
}
`,
      hints: [
        "Build a Map from user to their latest review, skipping `pr.author`.",
        "Compute the counting approvals with the stale rule, and the list of users with CHANGES_REQUESTED.",
        "Push reasons in exactly the order 3 → 4 → 5 → 6 → 7, then `allowed = reasons.length === 0`.",
      ],
      tests: [
        {
          description: "all green",
          call: `canMerge({ author: "ada", head: "c2", behindBase: 0, reviews: [{ user: "grace", state: "APPROVED", commit: "c2", codeOwner: true }], checks: { test: "success" } }, { requiredApprovals: 1, requiredChecks: ["test"], dismissStale: true, requireUpToDate: true, requireCodeOwner: true })`,
          expected: { allowed: true, reasons: [] },
        },
        {
          description: "stale approval dismissed",
          call: `canMerge({ author: "ada", head: "c3", behindBase: 0, reviews: [{ user: "grace", state: "APPROVED", commit: "c2", codeOwner: false }], checks: { test: "success" } }, { requiredApprovals: 1, requiredChecks: ["test"], dismissStale: true, requireUpToDate: false, requireCodeOwner: false })`,
          expected: { allowed: false, reasons: ["needs 1 approval(s)"] },
        },
        {
          description: "latest review wins and changes requested blocks",
          call: `canMerge({ author: "ada", head: "c2", behindBase: 0, reviews: [{ user: "grace", state: "APPROVED", commit: "c2", codeOwner: false }, { user: "grace", state: "CHANGES_REQUESTED", commit: "c2", codeOwner: false }], checks: {} }, { requiredApprovals: 0, requiredChecks: [], dismissStale: false, requireUpToDate: false, requireCodeOwner: false })`,
          expected: { allowed: false, reasons: ["changes requested by grace"] },
        },
        {
          description: "author cannot approve own PR; checks and freshness reported",
          call: `canMerge({ author: "ada", head: "c2", behindBase: 3, reviews: [{ user: "ada", state: "APPROVED", commit: "c2", codeOwner: true }], checks: { test: "failure" } }, { requiredApprovals: 1, requiredChecks: ["test", "lint"], dismissStale: false, requireUpToDate: true, requireCodeOwner: true })`,
          expected: { allowed: false, reasons: ["needs 1 approval(s)", "needs code owner approval", "test: failure", "lint: missing", "branch is out of date"] },
        },
        {
          description: "re-approval after changes requested",
          call: `canMerge({ author: "ada", head: "c4", behindBase: 0, reviews: [{ user: "lin", state: "CHANGES_REQUESTED", commit: "c3", codeOwner: true }, { user: "lin", state: "APPROVED", commit: "c4", codeOwner: true }], checks: { test: "success" } }, { requiredApprovals: 1, requiredChecks: ["test"], dismissStale: true, requireUpToDate: true, requireCodeOwner: true })`,
          expected: { allowed: true, reasons: [] },
          hidden: true,
        },
      ],
      solution: `function canMerge(pr, rules) {
  const reasons = [];
  const latest = new Map();
  for (const r of pr.reviews) {
    if (r.user === pr.author) continue;
    latest.set(r.user, r);
  }
  const reviews = [...latest.values()];
  const approvals = reviews.filter(
    (r) => r.state === "APPROVED" && (!rules.dismissStale || r.commit === pr.head),
  );
  for (const r of reviews) {
    if (r.state === "CHANGES_REQUESTED") reasons.push("changes requested by " + r.user);
  }
  if (approvals.length < rules.requiredApprovals) {
    reasons.push("needs " + rules.requiredApprovals + " approval(s)");
  }
  if (rules.requireCodeOwner && !approvals.some((r) => r.codeOwner)) {
    reasons.push("needs code owner approval");
  }
  for (const name of rules.requiredChecks) {
    const status = pr.checks[name];
    if (status !== "success") reasons.push(name + ": " + (status ?? "missing"));
  }
  if (rules.requireUpToDate && pr.behindBase > 0) reasons.push("branch is out of date");
  return { allowed: reasons.length === 0, reasons };
}`,
      explanation: "This mirrors how GitHub evaluates a protected branch: only each reviewer's most recent review state counts, authors cannot approve their own PRs, approvals can be dismissed by new pushes, every required check must be green on the head commit, and \"require up to date\" forces the branch to contain the latest base.",
    },
    {
      kind: "self-check",
      id: "write-ci",
      title: "Write a CI workflow and protect main",
      difficulty: "medium",
      language: "yaml",
      prompt: "For a Node.js 24 project with `npm test` and `npm run lint`, write `.github/workflows/ci.yml` that runs on pull requests and pushes to main, then describe the ruleset or branch protection settings you would apply to `main`.",
      requirements: ["Separate lint and test jobs", "Least-privilege permissions", "npm caching", "Cancel superseded runs", "A protection configuration that requires the checks"],
      hints: ["Start from the anatomy example; `actions/setup-node` has a `cache: npm` input.", "Required checks are named `<workflow name> / <job name>`."],
      checklist: [
        "`on:` includes `pull_request` and `push` with `branches: [main]`",
        "`permissions: contents: read` at the top level",
        "Two jobs (`lint`, `test`), each with checkout, setup-node (node-version 24, cache npm) and `npm ci`",
        "A `concurrency` group keyed by `github.ref` with `cancel-in-progress: true`",
        "Protection requires a PR, ≥ 1 approval, dismisses stale approvals and requires `ci / lint` and `ci / test`",
        "Force pushes and deletion of `main` are blocked, with no (or a minimal, explicit) bypass list",
      ],
      solution: `name: ci
on:
  pull_request:
  push:
    branches: [main]
permissions:
  contents: read
concurrency:
  group: ci-\${{ github.ref }}
  cancel-in-progress: true
jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 24, cache: npm }
      - run: npm ci
      - run: npm run lint
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 24, cache: npm }
      - run: npm ci
      - run: npm test

# Ruleset "protect-main" (target: default branch, enforcement: active, no bypass):
# - Require a pull request: 1 approval, dismiss stale approvals, require conversation resolution
# - Require status checks: "ci / lint", "ci / test"; require branches to be up to date
# - Block force pushes; restrict deletions`,
      explanation: "Separate jobs run in parallel and give clearer signals; least-privilege permissions limit damage from compromised actions; the ruleset turns a passing pipeline and a review into hard preconditions for changing `main`.",
    },
  ],

  quiz: [
    {
      id: "q-jobs-parallel",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Jobs in a GitHub Actions workflow run sequentially by default.",
      answer: false,
      explanation: "Jobs run in parallel unless `needs:` declares a dependency. Steps within a job run sequentially.",
    },
    {
      id: "q-fork-secrets",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "A contributor opens a PR from a fork. In the `pull_request` workflow, what is true?",
      options: ["Secrets are available as usual", "Secrets are not passed and GITHUB_TOKEN is read-only", "The workflow does not run at all", "The workflow runs with admin permissions"],
      answer: 1,
      explanation: "Fork PRs are untrusted, so secrets are withheld and the token is read-only.",
    },
    {
      id: "q-stale-review",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "\"Dismiss stale pull request approvals when new commits are pushed\" is enabled. The author pushes a typo fix after approval. What happens?",
      options: ["The PR can still be merged", "The approval is dismissed; a new approval is needed", "The new commit is rejected", "The PR is closed"],
      answer: 1,
      explanation: "Any new commit dismisses existing approvals so reviewers see the final code.",
    },
    {
      id: "q-required-check-skipped",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "A required check comes from a workflow with `paths: [\"src/**\"]`. A docs-only PR is stuck on \"Expected: waiting for status to be reported\". Why?",
      options: [
        "GitHub is down",
        "The workflow never ran for this PR, so the required check never reported",
        "Docs changes always need admin approval",
        "The check name is case-sensitive",
      ],
      answer: 1,
      explanation: "Path filters skip the whole workflow, so no check run is created and the requirement can never be satisfied. Make required checks always run (filter inside the job) or report a passing status.",
    },
    {
      id: "q-workflow-dir",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "In which directory must workflow files live? (path from the repository root)",
      accepted: [".github/workflows", ".github/workflows/"],
      explanation: "GitHub only loads workflows from `.github/workflows/*.yml` or `*.yaml`.",
    },
  ],

  recap: [
    "Workflows (YAML in `.github/workflows`) run jobs on runners in response to events; jobs are parallel unless `needs` orders them.",
    "Use least-privilege `permissions`, pinned actions and secrets carefully; fork PRs get no secrets.",
    "Branch protection/rulesets enforce PRs, approvals, required checks, up-to-date branches and block force pushes.",
    "Rulesets layer, support evaluate mode, explicit bypass lists, tags and org-wide scope.",
    "Required checks must always report, or PRs wait forever.",
  ],

  flashcards: [
    { id: "fc-workflow", kind: "definition", front: "GitHub Actions workflow?", back: "A YAML file in `.github/workflows/` defining triggers (`on`) and jobs made of steps that run on runners." },
    { id: "fc-needs", kind: "syntax", front: "Make job `deploy` wait for `test`?", back: "`deploy: { needs: test, ... }`" },
    { id: "fc-ruleset", kind: "concept", front: "Rulesets vs branch protection?", back: "Rulesets layer (most restrictive wins), have enforcement states and bypass lists, cover tags and can be org-wide." },
    { id: "fc-permissions", kind: "mistake", front: "Why set `permissions:` in workflows?", back: "To give GITHUB_TOKEN least privilege, limiting damage from compromised steps or actions." },
  ],

  references: [
    { label: "GitHub Docs: Understanding GitHub Actions", url: "https://docs.github.com/en/actions/about-github-actions/understanding-github-actions" },
    { label: "GitHub Docs: Workflow syntax", url: "https://docs.github.com/en/actions/writing-workflows/workflow-syntax-for-github-actions" },
    { label: "GitHub Docs: About protected branches", url: "https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches" },
    { label: "GitHub Docs: About rulesets", url: "https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 14: conventional commits and workflows                              */
/* -------------------------------------------------------------------------- */

const commitsAndWorkflows: Lesson = {
  slug: "conventional-commits-and-git-workflows",
  title: "Conventional Commits and Team Workflows: Trunk-Based, GitHub Flow and Gitflow",
  level: "advanced",
  minutes: 40,
  summary: "Write machine-readable commit messages that drive changelogs and semantic versions, and choose a branching workflow that fits how your team ships.",
  objectives: [
    "Write and validate Conventional Commits, including scopes and breaking changes",
    "Derive the next semantic version from a set of commits",
    "Compare trunk-based development, GitHub flow and Gitflow",
    "Choose and justify a workflow for a given team and release model",
  ],
  keyConcepts: ["Conventional Commits", "type(scope)!: description", "BREAKING CHANGE footer", "Semantic Versioning", "Trunk-based development", "Feature flags", "GitHub flow", "Gitflow", "Release branch"],

  what: `**Conventional Commits** (specification 1.0.0) is a lightweight convention for commit messages:

\`\`\`text
<type>[optional scope][!]: <description>

[optional body]

[optional footer(s)]
\`\`\`

for example \`feat(cart): add discount codes\` or \`fix(api)!: return 404 for unknown orders\`. Because the structure is machine-readable, tools can generate changelogs and compute **semantic version** bumps automatically.

A **Git workflow** (branching strategy) is a team agreement about which branches exist, how long they live, how changes reach the main line and how releases are cut. The three most common are **trunk-based development**, **GitHub flow** and **Gitflow**.`,

  why: `Consistent messages make history searchable (\`git log --grep "^fix(payments)"\`), make reviews faster (the type tells you what to expect), and remove toil: release notes and version numbers can be produced by tools like semantic-release, release-please or changesets instead of by hand.

Workflow choice determines how often you integrate, how painful merges are and how fast you can ship. Long-lived branches mean big, risky merges; very short-lived branches need strong CI and feature flags. Picking a workflow that matches your release model (continuous deployment of a web app vs. versioned releases of an installable product) avoids both chaos and needless ceremony.`,

  how: `**Conventional Commits → SemVer** (MAJOR.MINOR.PATCH):

- \`fix:\` → **PATCH** bump (bug fix).
- \`feat:\` → **MINOR** bump (new backwards-compatible feature).
- Any type with \`!\` after the type/scope, or a footer \`BREAKING CHANGE: <description>\` (or \`BREAKING-CHANGE:\`) → **MAJOR** bump.
- Other types (\`docs\`, \`refactor\`, \`perf\`, \`test\`, \`build\`, \`ci\`, \`chore\`, \`style\`, common in the Angular convention) do not bump the version unless breaking.

A release tool reads the commits since the last tag (\`git log v1.4.2..HEAD\`), takes the **highest** bump required, tags the new version and writes the changelog.

**Workflows** differ in branch lifetime:

- **Trunk-based**: everyone integrates into \`main\` (the trunk) at least daily via tiny PRs or direct commits; incomplete features hide behind **feature flags**; releases are cut from trunk (tags or short release branches).
- **GitHub flow**: \`main\` is always deployable; each change is a short-lived branch + PR, deployed and merged after review and CI.
- **Gitflow**: long-lived \`main\` (production releases, tagged) and \`develop\` (integration), plus \`feature/*\`, \`release/*\` and \`hotfix/*\` branches with defined merge paths.`,

  subtopics: [
    {
      title: "Conventional Commits in detail",
      body: `- **type**: \`feat\` and \`fix\` are defined by the spec; others are allowed (the common set comes from Angular: \`build\`, \`chore\`, \`ci\`, \`docs\`, \`perf\`, \`refactor\`, \`revert\`, \`style\`, \`test\`).
- **scope**: optional noun in parentheses describing the area: \`feat(parser):\`.
- **!**: marks a breaking change in the header.
- **description**: short imperative summary, no trailing period by convention.
- **body**: free text after a blank line explaining motivation and contrast with previous behaviour.
- **footers**: \`Token: value\` or \`Token #value\` lines in git-trailer style (\`Refs: #123\`, \`Reviewed-by: Z\`). \`BREAKING CHANGE\` is the one token allowed to contain a space.

Enforce it with a \`commit-msg\` hook (commitlint + Husky) and in CI (lint the PR title when you squash-merge, because the PR title becomes the commit message).`,
      code: {
        language: "text",
        code: `feat(api)!: require API version header

Clients must now send X-API-Version. Requests without it receive 400
instead of silently using v1 behaviour.

BREAKING CHANGE: requests without X-API-Version are rejected.
Refs: #318`,
      },
    },
    {
      title: "Trunk-based development",
      body: `Developers merge small changes into \`main\` very frequently (at least daily); branches, if used, live hours, not weeks. Requirements: a fast, reliable CI suite, comprehensive automated tests, **feature flags** to ship incomplete work dark, and the discipline to keep \`main\` releasable at all times.

Benefits: merge conflicts stay tiny, integration problems appear immediately, and it enables continuous delivery. It is the practice most strongly associated with high delivery performance in the DORA research. Larger teams often combine it with a **merge queue**.`,
    },
    {
      title: "GitHub flow",
      body: `A simple branch-per-change model: create a descriptively named branch from \`main\`, commit, open a PR, discuss and review, deploy (often a preview or staging environment, sometimes production from the branch), then merge to \`main\`, which is always deployable. There are no \`develop\` or release branches.

It suits web applications and services deployed continuously. It is essentially trunk-based development with PR-based branches; the difference is mostly how long branches are allowed to live.`,
    },
    {
      title: "Gitflow",
      body: `Introduced by Vincent Driessen in 2010:

- \`main\`: only release commits, each tagged (\`v2.4.0\`).
- \`develop\`: integration branch for the next release.
- \`feature/*\`: branch from and merge back into \`develop\`.
- \`release/*\`: branch from \`develop\` to stabilise a release; merged into \`main\` (tagged) and back into \`develop\`.
- \`hotfix/*\`: branch from \`main\` for urgent fixes; merged into \`main\` and \`develop\`.

It fits software with **explicit, versioned releases** and multiple supported versions (desktop apps, libraries, firmware). For continuously delivered web apps, its long-lived branches add overhead and merge pain; in 2020 the original author added a note recommending simpler workflows such as GitHub flow for such teams.`,
      code: {
        language: "bash",
        code: `git switch -c release/2.5.0 develop        # stabilise
git commit -am "chore(release): 2.5.0"
git switch main && git merge --no-ff release/2.5.0 && git tag -a v2.5.0 -m "2.5.0"
git switch develop && git merge --no-ff release/2.5.0
git branch -d release/2.5.0`,
      },
    },
  ],

  syntax: {
    code: {
      language: "text",
      code: `<type>[(<scope>)][!]: <description>
                                        ← blank line
[body: why, what changed, contrast with before]
                                        ← blank line
[BREAKING CHANGE: <what breaks and how to migrate>]
[Refs: #123]

Version bump:  BREAKING → MAJOR   feat → MINOR   fix → PATCH   others → none`,
    },
  },

  examples: [
    {
      id: "parse-header",
      title: "Parsing a Conventional Commit header",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const HEADER = /^(\\w+)(?:\\(([^)]+)\\))?(!)?: (.+)$/;

for (const msg of ["feat(cart): add discount codes", "fix!: drop Node 20 support", "Updated stuff"]) {
  const m = msg.match(HEADER);
  console.log(m ? { type: m[1], scope: m[2] ?? null, breaking: !!m[3], description: m[4] } : "invalid: " + msg);
}`,
      expectedOutput: `{ type: 'feat', scope: 'cart', breaking: false, description: 'add discount codes' }
{ type: 'fix', scope: null, breaking: true, description: 'drop Node 20 support' }
invalid: Updated stuff`,
      explanation: "One regular expression captures type, optional scope, the optional `!` and the description. Tools like commitlint use a richer parser (body, footers, configurable type lists), but the header grammar is exactly this.",
    },
    {
      id: "semver-bump",
      title: "Computing the next version from commits",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function bump(version, commits) {
  let [major, minor, patch] = version.split(".").map(Number);
  const level = commits.reduce((lvl, msg) => {
    const breaking = /^\\w+(\\([^)]+\\))?!:/.test(msg) || /^BREAKING[ -]CHANGE: /m.test(msg);
    if (breaking) return Math.max(lvl, 3);
    if (msg.startsWith("feat")) return Math.max(lvl, 2);
    if (msg.startsWith("fix")) return Math.max(lvl, 1);
    return lvl;
  }, 0);
  if (level === 3) return \`\${major + 1}.0.0\`;
  if (level === 2) return \`\${major}.\${minor + 1}.0\`;
  if (level === 1) return \`\${major}.\${minor}.\${patch + 1}\`;
  return version;
}

console.log(bump("1.4.2", ["fix(api): retry", "docs: typo"]));
console.log(bump("1.4.2", ["fix(api): retry", "feat(cart): coupons"]));
console.log(bump("1.4.2", ["feat(api): v2 orders\\n\\nBREAKING CHANGE: v1 removed"]));
console.log(bump("1.4.2", ["chore: deps", "ci: cache"]));`,
      expectedOutput: `1.4.3
1.5.0
2.0.0
1.4.2`,
      explanation: "The highest required bump wins, and lower components reset to zero. Commits that are neither fixes, features nor breaking changes produce no release. (Before 1.0.0, many tools treat breaking changes as a minor bump, since SemVer considers 0.x unstable.)",
    },
    {
      id: "commitlint-setup",
      title: "Enforcing the convention locally and in CI",
      level: "advanced",
      language: "bash",
      code: `$ npm install --save-dev @commitlint/cli @commitlint/config-conventional husky
$ echo "export default { extends: ['@commitlint/config-conventional'] };" > commitlint.config.js
$ npx husky init
$ echo 'npx --no -- commitlint --edit "$1"' > .husky/commit-msg
$ git commit -m "Updated stuff"
⧗   input: Updated stuff
✖   subject may not be empty [subject-empty]
✖   type may not be empty [type-empty]
✖   found 2 problems, 0 warnings
husky - commit-msg script failed (code 1)
$ git commit -m "fix(search): handle empty query"
[feature/search 5a6b7c8] fix(search): handle empty query`,
      explanation: "The `commit-msg` hook rejects non-conforming messages before the commit exists. Hooks can be skipped with `--no-verify`, so also lint in CI: for squash-merging repositories, lint the PR title (e.g. with a small workflow step), since that is what lands on main.",
    },
    {
      id: "choose-workflow",
      title: "Real-world: matching workflow to release model",
      level: "real-world",
      language: "text",
      code: `Team A: SaaS web app, 12 engineers, deploys to production 10x/day
  → Trunk-based / GitHub flow: branches < 1 day, PR + CI + merge queue,
    feature flags for unfinished work, automatic deploy from main.

Team B: open-source library, versioned releases, supports 3.x and 4.x
  → GitHub flow on main for 4.x + long-lived maintenance branch 3.x;
    fixes land on main first and are cherry-picked (-x) to 3.x;
    release-please or semantic-release computes versions from Conventional Commits.

Team C: firmware with quarterly certified releases and QA hardening phase
  → Gitflow-style release branches: release/2025.4 stabilises while develop
    moves on; hotfix branches from main for field issues.`,
      explanation: "No workflow is universally best. The deciding factors are how often you release, how many versions you support, how strong your automated tests are and how expensive a broken main branch is. Most web teams today use trunk-based development or GitHub flow; Gitflow remains reasonable for scheduled, versioned releases.",
    },
  ],

  visualization: {
    id: "git-graph",
    caption: "Model each workflow: for GitHub flow create short branches from main and merge them back quickly; for Gitflow keep a long-lived develop branch, cut a release branch and merge it into both main and develop. Compare how far branches drift apart.",
  },

  internals: `### How release tools use history

semantic-release and similar tools find the latest version tag reachable from HEAD (\`git describe --tags --abbrev=0\`), list commits since then (\`git log <tag>..HEAD\`), parse each message, compute the bump, create the tag, push it and publish a changelog/release. This only works if history is trustworthy: squash merges need the **PR title** to follow the convention, and rebase merges need every commit to.

### Trailers

Footers are Git **trailers**, which Git itself understands: \`git interpret-trailers\` parses and adds them, and \`git log --format="%(trailers:key=Refs)"\` extracts them. \`Signed-off-by\` (added by \`git commit -s\`) and \`Co-authored-by\` (recognised by GitHub) are trailers too.

### Feature flags in trunk-based development

Unfinished features are merged but disabled at runtime by a flag (configuration or a flag service). This decouples **deploy** (code reaches production) from **release** (users see it), allowing tiny merges, gradual rollouts and instant rollback by flipping the flag. Flags need hygiene: remove them once a feature is fully launched.

> [!NOTE]
> DORA's research (the *Accelerate* book and annual State of DevOps reports) associates trunk-based development, small batches and fast feedback with higher delivery performance and stability.`,

  mistakes: [
    {
      title: "Hiding breaking changes in a `feat` without `!`",
      explanation: "Release tools then publish a minor version that breaks consumers relying on SemVer ranges like `^1.4.0`. Mark breaking changes with `!` and/or a `BREAKING CHANGE:` footer explaining migration.",
      wrong: { language: "text", code: `feat(api): rename userId to accountId` },
      right: { language: "text", code: `feat(api)!: rename userId to accountId\n\nBREAKING CHANGE: the userId field is now accountId in all responses.` },
    },
    {
      title: "Using Gitflow for a continuously deployed web app",
      explanation: "A `develop` branch and release branches add days of delay and repeated merges for software that is deployed many times a day. Prefer GitHub flow or trunk-based development with feature flags.",
    },
    {
      title: "Long-lived feature branches in any workflow",
      explanation: "A branch that lives for weeks accumulates conflicts and integration risk regardless of the named workflow. Break work into small, mergeable increments behind flags.",
    },
  ],

  bestPractices: [
    "Adopt Conventional Commits with commitlint in a `commit-msg` hook and in CI (PR titles for squash merges).",
    "Use `!` and a `BREAKING CHANGE:` footer with migration instructions for every breaking change.",
    "Automate versioning and changelogs (semantic-release, release-please, changesets).",
    "Default to trunk-based development or GitHub flow; keep branches short-lived and main releasable.",
    "Use release/maintenance branches only when you genuinely ship and support versioned releases.",
  ],

  interview: [
    {
      question: "How do Conventional Commits map to Semantic Versioning?",
      answer: "`fix` → PATCH, `feat` → MINOR, and any commit marked breaking (`!` in the header or a `BREAKING CHANGE:` footer) → MAJOR. Other types do not trigger a release on their own. A release takes the highest bump among commits since the last tag.",
      level: "beginner",
    },
    {
      question: "Compare trunk-based development, GitHub flow and Gitflow.",
      answer: "Trunk-based: everyone integrates into main at least daily with tiny changes and feature flags; enables continuous delivery. GitHub flow: short-lived branch per change, PR, review, deploy, merge; main always deployable. Gitflow: long-lived main and develop plus feature, release and hotfix branches; suited to scheduled versioned releases but heavy for continuously deployed services.",
      level: "intermediate",
    },
    {
      question: "How do you ship an unfinished feature in trunk-based development?",
      answer: "Merge it behind a feature flag that is off by default (or on only for internal users). The code is deployed but not released. Turn the flag on gradually when ready, and remove the flag and dead code afterwards.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "parse-conventional",
      title: "Parse and validate a Conventional Commit",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`parseCommit(message)\`. The first line is the header \`type(scope)!: description\` (scope and \`!\` optional). Return \`null\` if the header is invalid or the type is not one of: \`feat, fix, docs, style, refactor, perf, test, build, ci, chore, revert\`.

Otherwise return \`{ type, scope, breaking, description, footers }\` where:

- \`scope\` is \`null\` when absent,
- \`footers\` is an object built from lines **after the first blank line** that match \`Token: value\` (token = letters/digits/hyphens, or exactly \`BREAKING CHANGE\`),
- \`breaking\` is true if the header has \`!\` or a \`BREAKING CHANGE\` / \`BREAKING-CHANGE\` footer exists.`,
      requirements: ["Validate header and type", "Optional scope and !", "Collect footers", "Detect breaking changes from header or footer"],
      input: `parseCommit("feat(cart): add coupons")`,
      expectedOutput: `{ type: "feat", scope: "cart", breaking: false, description: "add coupons", footers: {} }`,
      starter: `function parseCommit(message) {
  const [type, description] = message.split(": ");
  return { type, scope: null, breaking: false, description, footers: {} };
}
`,
      hints: [
        "Header regex: `/^(\\w+)(?:\\(([^)]+)\\))?(!)?: (.+)$/` applied to `message.split(\"\\n\")[0]`.",
        "Everything after the first `\\n\\n` is body + footers; test each line with `/^(BREAKING CHANGE|[A-Za-z0-9-]+): (.+)$/`.",
        "`breaking = !!bang || \"BREAKING CHANGE\" in footers || \"BREAKING-CHANGE\" in footers`.",
      ],
      tests: [
        { description: "type and scope", call: `parseCommit("feat(cart): add coupons")`, expected: { type: "feat", scope: "cart", breaking: false, description: "add coupons", footers: {} } },
        { description: "bang without scope", call: `parseCommit("fix!: drop Node 20")`, expected: { type: "fix", scope: null, breaking: true, description: "drop Node 20", footers: {} } },
        { description: "invalid header", call: `parseCommit("Updated stuff")`, expected: null },
        { description: "unknown type", call: `parseCommit("feature: add x")`, expected: null },
        { description: "footers and BREAKING CHANGE", call: `parseCommit("feat(api): v2\\n\\nNew endpoint.\\n\\nBREAKING CHANGE: v1 removed\\nRefs: #12")`, expected: { type: "feat", scope: "api", breaking: true, description: "v2", footers: { "BREAKING CHANGE": "v1 removed", Refs: "#12" } } },
        { description: "BREAKING-CHANGE synonym", call: `parseCommit("refactor: x\\n\\nBREAKING-CHANGE: y").breaking`, expected: true, hidden: true },
        { description: "missing space after colon is invalid", call: `parseCommit("fix:no space")`, expected: null, hidden: true },
      ],
      solution: `const TYPES = ["feat", "fix", "docs", "style", "refactor", "perf", "test", "build", "ci", "chore", "revert"];

function parseCommit(message) {
  const lines = message.split("\\n");
  const m = lines[0].match(/^(\\w+)(?:\\(([^)]+)\\))?(!)?: (.+)$/);
  if (!m || !TYPES.includes(m[1])) return null;
  const footers = {};
  const blank = lines.indexOf("");
  if (blank !== -1) {
    for (const line of lines.slice(blank + 1)) {
      const f = line.match(/^(BREAKING CHANGE|[A-Za-z0-9-]+): (.+)$/);
      if (f) footers[f[1]] = f[2];
    }
  }
  const breaking = !!m[3] || "BREAKING CHANGE" in footers || "BREAKING-CHANGE" in footers;
  return { type: m[1], scope: m[2] ?? null, breaking, description: m[4], footers };
}`,
      explanation: "The header grammar is strict on purpose (`: ` with a space, known types) so tooling can rely on it. Footers follow git-trailer syntax; `BREAKING CHANGE` is special-cased because it is the only token allowed to contain a space. A real parser also treats only the *last* paragraph as footers; this version accepts footer-shaped lines anywhere after the header, which is fine for typical messages.",
    },
    {
      kind: "code",
      id: "next-version",
      title: "Compute the next semantic version",
      difficulty: "medium",
      language: "javascript",
      prompt: "Implement `nextVersion(current, messages)` where `current` is `\"MAJOR.MINOR.PATCH\"` and `messages` are commit messages since the last release. Breaking (header `!` or `BREAKING CHANGE:`/`BREAKING-CHANGE:` footer line) → major; `feat` → minor; `fix` → patch; otherwise no change. Reset lower components to 0. **Special rule for 0.x:** when MAJOR is 0, a breaking change bumps MINOR instead of MAJOR.",
      requirements: ["Highest bump wins", "Reset lower components", "0.x breaking changes bump minor", "Return current if nothing releasable"],
      input: `nextVersion("1.4.2", ["feat: a", "fix: b"])`,
      expectedOutput: `"1.5.0"`,
      starter: `function nextVersion(current, messages) {
  const [major, minor, patch] = current.split(".").map(Number);
  return major + "." + minor + "." + (patch + 1);
}
`,
      hints: [
        "Compute a numeric level per message (0 none, 1 patch, 2 minor, 3 major) and take the maximum.",
        "Detect the header type with `/^(\\w+)(\\([^)]+\\))?(!)?:/` and breaking footers with `/^BREAKING[ -]CHANGE: /m`.",
        "For 0.x, map level 3 to the minor bump.",
      ],
      tests: [
        { description: "feature wins over fix", call: `nextVersion("1.4.2", ["feat: a", "fix: b"])`, expected: "1.5.0" },
        { description: "fix only", call: `nextVersion("1.4.2", ["fix(api): b", "docs: c"])`, expected: "1.4.3" },
        { description: "breaking via !", call: `nextVersion("1.4.2", ["refactor(core)!: rename"])`, expected: "2.0.0" },
        { description: "nothing releasable", call: `nextVersion("1.4.2", ["chore: deps", "ci: cache"])`, expected: "1.4.2" },
        { description: "breaking footer on 0.x bumps minor", call: `nextVersion("0.9.3", ["feat: x\\n\\nBREAKING CHANGE: y"])`, expected: "0.10.0", hidden: true },
        { description: "empty list", call: `nextVersion("2.0.0", [])`, expected: "2.0.0", hidden: true },
      ],
      solution: `function nextVersion(current, messages) {
  let [major, minor, patch] = current.split(".").map(Number);
  let level = 0;
  for (const msg of messages) {
    const m = msg.match(/^(\\w+)(\\([^)]+\\))?(!)?:/);
    if (!m) continue;
    let l = 0;
    if (m[3] || /^BREAKING[ -]CHANGE: /m.test(msg)) l = 3;
    else if (m[1] === "feat") l = 2;
    else if (m[1] === "fix") l = 1;
    level = Math.max(level, l);
  }
  if (level === 3 && major === 0) level = 2;
  if (level === 3) return (major + 1) + ".0.0";
  if (level === 2) return major + "." + (minor + 1) + ".0";
  if (level === 1) return major + "." + minor + "." + (patch + 1);
  return current;
}`,
      explanation: "This is the core of semantic-release's commit analyzer. SemVer says anything may change in 0.x, so many tools (and this exercise) treat breaking changes there as a minor bump to avoid jumping to 1.0.0 accidentally; 1.0.0 should be a deliberate decision.",
    },
    {
      kind: "self-check",
      id: "workflow-proposal",
      title: "Propose a workflow for your team",
      difficulty: "hard",
      language: "text",
      prompt: "A 20-person team ships a web API continuously but also publishes a versioned TypeScript SDK to npm with two supported major versions. Write a one-page workflow proposal covering branches, PR rules, commit conventions, release process and hotfixes for both the API and the SDK.",
      requirements: ["Branching model with branch lifetimes", "Protection and review rules", "Commit convention and versioning", "Release and hotfix process"],
      hints: ["The API and SDK have different release models; you can use different processes in the same repository or separate repositories.", "Think about where a fix lands first and how it reaches older SDK versions."],
      checklist: [
        "API uses trunk-based/GitHub flow: short-lived branches, PRs, required CI, automatic deploys from main, feature flags",
        "SDK uses Conventional Commits with automated versioning (e.g. release-please) and a maintenance branch for the previous major (e.g. `sdk/v3`)",
        "Fixes land on main first and are cherry-picked with `-x` to the maintenance branch",
        "main is protected by a ruleset: PR required, ≥ 1 approval (+ CODEOWNERS for the SDK), required checks, no force pushes",
        "Hotfix path for the API described (fix on main or revert, fast-tracked review, deploy) with rollback via revert or feature flag",
        "Explicit statement of why Gitflow is not used for the API",
      ],
      solution: `API: GitHub flow / trunk-based. Branches < 2 days from origin/main; squash-merge PRs; PR titles follow Conventional Commits; ruleset on main (PR, 1 approval, CODEOWNERS for /src/payments, required ci/test + ci/lint, up-to-date, no force push). Merge queue during business hours. Every merge deploys to staging, then production after smoke tests. Incomplete features behind flags. Incident: revert the PR (git revert -m 1 or the squash commit) and deploy; follow-up fix via normal PR.

SDK: same main branch; release-please opens a release PR computing the version from Conventional Commits (feat → minor, fix → patch, ! → major). Maintenance branch sdk/v3 for the previous major: fixes land on main first, then cherry-pick -x to sdk/v3 and release 3.x.y from there. Tags v4.2.0 / v3.9.1 protected by a tag ruleset.

Why not Gitflow for the API: deploys many times per day; develop/release branches add delay and merge overhead without benefit.`,
      explanation: "Different artefacts in one organisation can legitimately use different release processes. The common foundation is short-lived branches, enforced checks and machine-readable commits.",
    },
  ],

  quiz: [
    {
      id: "q-cc-valid",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which headers are valid Conventional Commits? (Select all that apply)",
      options: ["feat(auth): add OAuth login", "Fix: crash on start", "refactor!: drop legacy config", "docs(readme) update install steps"],
      answers: [0, 2],
      optionNotes: [null, "Types are lowercase nouns like `fix` by convention, and commitlint's conventional config rejects `Fix`.", null, "Missing the `: ` separator after the scope."],
      explanation: "The header needs `type`, optional `(scope)`, optional `!`, then `: ` and a description.",
    },
    {
      id: "q-semver",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Current version 3.2.7. Commits since: `fix: a`, `feat(ui): b`, `chore: c`. Next version?",
      options: ["3.2.8", "3.3.0", "4.0.0", "3.3.8"],
      answer: 1,
      explanation: "The highest bump is minor (feat), and patch resets to 0.",
    },
    {
      id: "q-gitflow-fit",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which project is the best fit for Gitflow?",
      options: [
        "A SaaS dashboard deployed 20 times a day",
        "A desktop application with quarterly, versioned releases and a QA stabilisation phase",
        "A personal blog",
        "A microservice with continuous deployment",
      ],
      answer: 1,
      explanation: "Gitflow's release branches support stabilisation of scheduled, versioned releases. Continuously deployed services are better served by trunk-based development or GitHub flow.",
    },
    {
      id: "q-feature-flags",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Feature flags let trunk-based teams merge unfinished features into main without exposing them to users.",
      answer: true,
      explanation: "Flags decouple deployment from release, which is what makes frequent integration of incomplete work safe.",
    },
    {
      id: "q-breaking-footer",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Besides `!` in the header, which footer token marks a breaking change? (two words)",
      accepted: ["BREAKING CHANGE", "BREAKING CHANGE:", "BREAKING-CHANGE"],
      explanation: "`BREAKING CHANGE: <description>` (or the synonym `BREAKING-CHANGE`) in the footer marks a breaking change.",
    },
  ],

  recap: [
    "Conventional Commits: `type(scope)!: description`, optional body and footers; machine-readable history.",
    "fix → PATCH, feat → MINOR, breaking (`!` or `BREAKING CHANGE:`) → MAJOR; highest bump wins.",
    "Enforce with commitlint hooks and CI (PR titles when squash-merging); automate releases.",
    "Trunk-based and GitHub flow: short-lived branches, main always releasable, feature flags.",
    "Gitflow: develop + release/hotfix branches for scheduled versioned releases; heavy for continuous delivery.",
  ],

  flashcards: [
    { id: "fc-cc-format", kind: "syntax", front: "Conventional Commit header format?", back: "`<type>[(scope)][!]: <description>`" },
    { id: "fc-cc-semver", kind: "concept", front: "Which commits bump MAJOR?", back: "Any with `!` after type/scope or a `BREAKING CHANGE:` footer." },
    { id: "fc-tbd", kind: "definition", front: "Trunk-based development?", back: "All developers integrate small changes into main at least daily, using feature flags for unfinished work and strong CI." },
    { id: "fc-gitflow", kind: "definition", front: "Gitflow's long-lived branches?", back: "`main` (tagged releases) and `develop` (integration), plus feature/*, release/*, hotfix/*." },
  ],

  references: [
    { label: "Conventional Commits 1.0.0", url: "https://www.conventionalcommits.org/en/v1.0.0/" },
    { label: "Semantic Versioning 2.0.0", url: "https://semver.org/" },
    { label: "Trunk Based Development", url: "https://trunkbaseddevelopment.com/" },
    { label: "GitHub Docs: GitHub flow", url: "https://docs.github.com/en/get-started/using-github/github-flow" },
    { label: "A successful Git branching model (Gitflow)", url: "https://nvie.com/posts/a-successful-git-branching-model/" },
  ],
};

const collaborationOnGitHub: Module = {
  slug: "collaboration-on-github",
  title: "Collaboration: Pull Requests, Automation and Workflows",
  level: "advanced",
  introduction: `Git becomes a team tool through a hosting platform. This module covers synchronising with remotes, pull requests and code review, automating checks with GitHub Actions, enforcing quality with branch protection and rulesets, writing machine-readable Conventional Commits that drive semantic versioning, and choosing a branching workflow (trunk-based, GitHub flow or Gitflow) that fits how your team ships.`,
  objectives: [
    "Use fetch/pull/push and run a pull-request workflow end to end",
    "Review code effectively and route reviews with CODEOWNERS",
    "Write CI workflows and protect branches with required checks and reviews",
    "Adopt Conventional Commits and choose a team workflow",
  ],
  lessons: [pullRequestsAndReview, actionsAndProtection, commitsAndWorkflows],
  quiz: [
    {
      id: "m6-pull",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "`git pull` is equivalent to…",
      options: ["git push + git fetch", "git fetch + integrating the upstream (merge/rebase/ff)", "git clone", "git fetch --all only"],
      answer: 1,
      explanation: "Pull fetches and then integrates the upstream into the current branch according to configuration.",
    },
    {
      id: "m6-protection",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Your team wants to guarantee that `main` always has passing tests and reviewed code. Which settings help? (Select all that apply)",
      options: ["Require a pull request with 1 approval", "Require status checks (ci / test) to pass", "Block force pushes", "Allow admins to bypass by default"],
      answers: [0, 1, 2],
      explanation: "Requiring PRs, approvals and checks plus blocking force pushes enforces the guarantee; bypass permissions weaken it.",
    },
    {
      id: "m6-semver",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "From 2.3.1 with commits `feat: x` and `fix!: y`, what is the next version?",
      options: ["2.3.2", "2.4.0", "3.0.0", "2.4.1"],
      answer: 2,
      explanation: "`fix!` is breaking, which requires a major bump regardless of the other commits.",
    },
    {
      id: "m6-workflow",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A team deploys a web service continuously and suffers from week-long feature branches with painful merges. What should they adopt?",
      options: ["Gitflow with a develop branch", "Trunk-based development with short-lived branches and feature flags", "Longer code freezes", "Merging only once per sprint"],
      answer: 1,
      explanation: "Frequent small integration with flags removes the long-lived branch problem.",
    },
    {
      id: "m6-actions-files",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "GitHub Actions workflows are YAML files stored in the repository under `.github/workflows/`.",
      answer: true,
      explanation: "Workflows live alongside the code, so changes to CI are reviewed like any other change.",
    },
  ],
  assignment: {
    title: "Set up a production-grade repository",
    brief: "Create a small Node.js project on GitHub and configure it the way a professional team would: CI, protection, review routing, commit conventions and an automated release, then exercise the whole flow with a teammate (or a second account).",
    requirements: [
      "CI workflow with separate lint and test jobs, least-privilege permissions, caching and concurrency",
      "A ruleset on main: PR required, 1 approval, dismiss stale approvals, required checks, no force pushes or deletions",
      "CODEOWNERS file and a pull-request template",
      "commitlint with a Husky `commit-msg` hook, plus PR title linting if you squash-merge",
      "At least three PRs merged through the full flow, one of which receives requested changes before approval",
    ],
    acceptanceCriteria: [
      "A direct `git push origin main` is rejected with a rule violation",
      "A PR with a failing test cannot be merged; after fixing it, it can",
      "`git log --oneline main` shows only Conventional Commit messages",
      "Your write-up states which workflow (trunk-based, GitHub flow or Gitflow) you chose and why",
    ],
    stretchGoals: ["Add release-please or semantic-release so merging to main opens a release PR with a computed version and changelog."],
  },
  summary: [
    "fetch is always safe; pull integrates; push moves remote refs only by fast-forward unless forced.",
    "Small PRs, clear descriptions and focused reviews keep quality high and flow fast.",
    "GitHub Actions automates checks; branch protection and rulesets make them mandatory.",
    "Conventional Commits power automated versioning; trunk-based and GitHub flow suit continuous delivery, Gitflow suits versioned releases.",
  ],
};

export default collaborationOnGitHub;
