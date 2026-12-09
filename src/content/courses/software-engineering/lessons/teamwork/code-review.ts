import type { Lesson } from "@/types/content";

const codeReview: Lesson = {
  slug: "code-review",
  title: "Code Review: Small Changes, Useful Feedback and Pairing",
  level: "intermediate",
  minutes: 40,
  summary: "Why teams review code, how to make changes easy to review, what reviewers should look for, how to give and receive feedback, and how automation and pair or mob programming fit in.",
  objectives: [
    "Explain the goals of code review beyond finding bugs",
    "Prepare small, well-described pull requests that are fast to review",
    "Review a change in a deliberate order: design, correctness, tests, readability, security",
    "Write clear, kind and actionable review comments with explicit severity",
    "Decide what to automate and when pair or mob programming replaces asynchronous review",
  ],
  keyConcepts: ["Code review goals", "PR size", "Review checklist", "Comment severity labels", "Conventional Comments", "Automation first", "Review turnaround", "Pair programming", "Mob programming"],

  what: `**Code review** is the practice of having one or more teammates read a change before it is merged. On most teams today it happens in a pull request: the author describes the change, CI runs automated checks, and reviewers comment on the diff until they approve it.

Review is a **conversation about a change**, not an exam for the author. Its outputs are a better change, a shared understanding of the code, and over time a shared sense of the team's standards. **Pair programming** and **mob (ensemble) programming** achieve the same goals synchronously: the review happens while the code is being written.`,

  why: `A single developer cannot see all their own blind spots. Review catches defects that tests miss (wrong requirement understanding, race conditions, missing authorisation checks), but studies at Microsoft and Google found its biggest benefits are **knowledge transfer** and **maintainability**: more than one person understands every part of the system, so nobody is a bottleneck and the bus factor goes up.

Review also has a cost: a PR waiting two days for review blocks the author, encourages bigger batches, and slows delivery. Good teams therefore optimise review for **speed and signal**: small changes, automated checks for everything mechanical, and human attention reserved for design and correctness.`,

  how: `A healthy review loop works like this:

1. **Author prepares**: a small, focused PR (ideally under ~400 changed lines), a description with what/why/how-tested, a self-review of the diff, and green CI.
2. **Automation filters**: formatters, linters, type checks, tests, coverage and security scanners run first, so humans never comment on spacing or import order.
3. **Reviewer reads deliberately**: understand the intent from the description, check the overall design, then correctness and edge cases, then tests, then readability. Comments are labelled by severity so the author knows what blocks merging.
4. **Author responds**: answers questions, pushes fixes, explains disagreements; the reviewer re-checks and approves.
5. **Merge** once required approvals and checks pass. Lessons from recurring comments become lint rules or checklist items.`,

  subtopics: [
    {
      title: "Goals of code review",
      body: `Google's engineering practices state the primary purpose: make sure the **overall health of the codebase improves over time**. A reviewer should approve a change once it definitely improves code health, even if it is not perfect: there is no perfect code, only better code.

Concrete goals, roughly in order of value:

- **Knowledge sharing**: reviewers learn the change; authors learn idioms and context.
- **Maintainability and design**: does it fit the architecture, is it simple enough, will the next person understand it?
- **Defect detection**: logic errors, missed edge cases, security holes.
- **Consistency**: shared conventions across the codebase.

Review is *not* for gatekeeping style preferences, rewriting the change the way you would have, or catching what a linter could catch.`,
    },
    {
      title: "Small pull requests",
      body: `PR size is the single biggest lever on review quality. A widely cited SmartBear/Cisco study found reviewers' defect-finding ability drops sharply beyond 200-400 lines and after about 60 minutes of reviewing. Large PRs get skimmed and rubber-stamped ("LGTM"), small ones get real attention and are merged faster.

Techniques to keep PRs small:

- **Separate refactoring from behaviour changes** (prepare the code in one PR, change behaviour in the next).
- **Stack PRs**: PR 2 targets the branch of PR 1.
- **Vertical slices** behind a feature flag rather than a full feature in one go.
- Exclude generated files and lockfiles from the mental budget; mark them as generated so the platform collapses them.

A good description answers: what changed, why, how it was tested, what to focus on, and includes screenshots for UI changes.`,
    },
    {
      title: "What reviewers look for",
      body: `Review in order of impact, so you do not spend your energy on naming before noticing that the whole approach is wrong:

1. **Design**: does this belong here? Is it over-engineered or does it duplicate something that exists? Does it fit the module boundaries (Module 3 and Module 6)?
2. **Correctness**: edge cases (empty, null, large inputs), error handling, concurrency, off-by-one errors, backwards compatibility of APIs and database migrations.
3. **Tests**: do they test behaviour rather than implementation, cover the edge cases, and fail if the code is broken (Module 4)?
4. **Security and privacy**: input validation, authorisation checks on every endpoint, secrets in code, injection, sensitive data in logs.
5. **Readability**: names, function size, comments explaining *why*, consistency with the codebase (Module 2).
6. **Operability**: logging, metrics, feature flags, rollback plan for risky changes.`,
    },
    {
      title: "Giving and receiving feedback",
      body: `Comments should be about the **code, not the person**, and should make severity explicit. A common convention is [Conventional Comments](https://conventionalcomments.org/): a label prefix such as \`nit:\`, \`suggestion:\`, \`question:\`, \`issue:\` or \`praise:\`, optionally with \`(blocking)\` or \`(non-blocking)\`.

| Instead of | Write |
|---|---|
| "This is wrong." | "issue (blocking): \`items\` can be empty here (see \`loadCart\`), so \`items[0].price\` throws. Could we return 0 early?" |
| "Why did you do it like this??" | "question: what made you choose polling over the webhook? I may be missing a constraint." |
| "Rename this." | "nit: \`d\` → \`daysUntilExpiry\` would make the condition read naturally." |

Explain the *why*, offer a concrete suggestion, ask questions when unsure, and call out good work with \`praise:\`. As an **author**, assume good intent, do not take comments personally, reply to every comment (fixed, or why not), and move long debates to a call, recording the outcome in the PR.`,
    },
    {
      title: "Automation first and review checklists",
      body: `Every comment a machine could have made is a waste of a human's attention and a source of friction. Automate:

- **Formatting** (Prettier) and **linting** (ESLint) as pre-commit hooks and CI checks.
- **Type checking** (\`tsc --noEmit\`), **tests** and **coverage thresholds** as required status checks.
- **Security**: dependency audit (\`npm audit\`, Dependabot/Renovate), secret scanning, static analysis (CodeQL, Semgrep).
- **Ownership**: a \`CODEOWNERS\` file automatically requests review from the owning team.

A short **review checklist** (in the PR template) covers what automation cannot: "migrations are backwards compatible", "new endpoints check authorisation", "user-facing errors are actionable", "feature flag added for risky changes". When the same human comment appears three times, turn it into a lint rule or a checklist item.`,
      code: {
        language: "text",
        code: `## What & why
Adds coupon codes to the cart (PAY-210). Discounts were applied manually by support.

## How tested
- Unit tests for discount rules (percentage, fixed, expired)
- Manually applied SPRING10 in staging (screenshot below)

## Reviewer focus
Rounding in applyDiscount(): we round per line item, not on the total.

## Checklist
- [x] Migration is backwards compatible
- [x] Behind flag \`coupons\`
- [ ] Docs updated`,
      },
    },
    {
      title: "Turnaround time, pair and mob programming",
      body: `Slow reviews are a top source of developer frustration and a hidden queue in your delivery pipeline. Google's guideline is to respond within **one business day** at most, ideally within a few hours; respond quickly even if the full review comes later. Some teams set an SLA and review before starting new work ("stop starting, start finishing").

**Pair programming** puts two developers on one task: a *driver* types while a *navigator* reviews, thinks ahead and spots mistakes, swapping roles regularly. **Mob (ensemble) programming** puts the whole team on one task at one keyboard with frequent rotation. Both give continuous review, so many teams allow pair-written code to merge with a lighter or no additional review. They cost more person-hours per task but reduce rework, waiting and knowledge silos; they shine for complex, risky or onboarding work, less so for routine changes.`,
    },
  ],

  syntax: {
    body: "Conventional Comments structure: `label (decorations): subject` followed by optional discussion.",
    code: {
      language: "text",
      code: `praise: Nice use of a lookup table here, much easier to extend.

nit (non-blocking): \`tmp\` could be \`pendingOrders\`.

suggestion: Extract the retry loop into withRetry() so the
payment and email clients can share it.

issue (blocking): The endpoint does not check that the order
belongs to req.user, so any user can cancel any order.

question: Do we need to support the old CSV format, or can
we drop it with this change?`,
    },
  },

  examples: [
    {
      id: "pr-size-label",
      title: "Labelling a PR by size (ignoring generated files)",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const IGNORED = [/package-lock\\.json$/, /pnpm-lock\\.yaml$/, /\\.snap$/, /^dist\\//];

function prSize(files) {
  const lines = files
    .filter((f) => !IGNORED.some((re) => re.test(f.path)))
    .reduce((sum, f) => sum + f.additions + f.deletions, 0);
  const label = lines <= 10 ? "XS" : lines <= 100 ? "S" : lines <= 400 ? "M" : lines <= 1000 ? "L" : "XL";
  return { lines, label };
}

console.log(prSize([
  { path: "src/cart.js", additions: 40, deletions: 12 },
  { path: "src/cart.test.js", additions: 55, deletions: 0 },
  { path: "package-lock.json", additions: 900, deletions: 300 },
]));
console.log(prSize([{ path: "src/api.js", additions: 820, deletions: 410 }]));`,
      expectedOutput: `{ lines: 107, label: 'M' }
{ lines: 1230, label: 'XL' }`,
      explanation: "Bots such as a size-labelling GitHub Action do exactly this so the team sees at a glance which PRs need splitting. Lockfiles and snapshots are excluded because nobody reviews them line by line; counting them would make every dependency bump look huge.",
    },
    {
      id: "comment-severity",
      title: "Summarising review comments by severity",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function parseComment(text) {
  const m = /^(\\w+)(?: \\(([\\w-]+)\\))?:\\s*(.*)$/.exec(text);
  if (!m) return { label: "comment", blocking: false, text };
  const [, label, decoration, rest] = m;
  const blocking = decoration ? decoration === "blocking" : label === "issue";
  return { label, blocking, text: rest };
}

const comments = [
  "nit: rename d to daysLeft",
  "issue: order ownership is not checked",
  "suggestion (blocking): use a transaction for both inserts",
  "question (non-blocking): do we still need the CSV export?",
  "Looks good overall",
];

const parsed = comments.map(parseComment);
const blockers = parsed.filter((c) => c.blocking).map((c) => c.text);
console.log(parsed[0]);
console.log("blocking:", blockers.length, blockers);
console.log("can merge:", blockers.length === 0);`,
      expectedOutput: `{ label: 'nit', blocking: false, text: 'rename d to daysLeft' }
blocking: 2 [ 'order ownership is not checked', 'use a transaction for both inserts' ]
can merge: false`,
      explanation: "Explicit labels remove ambiguity: the author knows the nit is optional and the two blocking items must be resolved before merge. The rule used here (an explicit decoration wins, otherwise `issue` defaults to blocking) mirrors how many teams interpret Conventional Comments.",
    },
    {
      id: "auto-review-checks",
      title: "A tiny automated pre-review check",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Mechanical checks a bot can post so humans never have to.
const RULES = [
  { id: "no-console", test: (line) => /console\\.log\\(/.test(line), message: "Remove debug console.log" },
  { id: "no-only", test: (line) => /\\b(it|test|describe)\\.only\\(/.test(line), message: "Focused test (.only) skips the rest of the suite" },
  { id: "no-secret", test: (line) => /(api[_-]?key|secret)\\s*[:=]\\s*["'][^"']{8,}["']/i.test(line), message: "Possible hard-coded secret" },
];

function review(diff) {
  const findings = [];
  diff.split("\\n").forEach((line, i) => {
    if (!line.startsWith("+")) return; // only check added lines
    for (const rule of RULES) {
      if (rule.test(line)) findings.push("line " + (i + 1) + " [" + rule.id + "] " + rule.message);
    }
  });
  return findings;
}

const diff = [
  "+const apiKey = 'sk_live_abcdef123456';",
  " function total(items) {",
  "+  console.log(items);",
  "-  return 0;",
  "+  return items.reduce((s, i) => s + i.price, 0);",
  "+it.only('totals items', () => {});",
].join("\\n");

review(diff).forEach((f) => console.log(f));`,
      expectedOutput: `line 1 [no-secret] Possible hard-coded secret
line 3 [no-console] Remove debug console.log
line 6 [no-only] Focused test (.only) skips the rest of the suite`,
      explanation: "Real projects use ESLint (`no-console`, `no-only-tests` plugins) and secret scanners (GitHub secret scanning, gitleaks) instead of hand-written regexes, but the principle is the same: anything detectable by a rule should be a failing CI check, freeing reviewers to discuss design and correctness.",
    },
    {
      id: "review-in-practice",
      title: "Real-world: reviewing a small change",
      level: "real-world",
      language: "javascript",
      code: `// PR: "feat(orders): allow customers to cancel orders"
app.post("/orders/:id/cancel", async (req, res) => {
  const order = await db.orders.findById(req.params.id);
  order.status = "cancelled";
  await db.orders.save(order);
  res.json(order);
});

// Review comments:
// issue (blocking): any logged-in user can cancel any order: check
//   order.customerId === req.user.id (or an admin role) and return 404 otherwise.
// issue (blocking): findById can return null for unknown ids -> TypeError 500.
// question: can shipped orders be cancelled? If not, return 409 Conflict.
// suggestion: no test covers the cancel path; add one for owner, non-owner, missing id.
// praise: nice, small and focused PR.`,
      explanation: "The diff is only six lines, yet a deliberate reviewer finds an authorisation hole (an OWASP Top 10 issue), a crash on missing data, an unclear business rule and a missing test. None of these would be caught by a linter; this is where human review earns its cost.",
    },
  ],

  internals: `### Why review works (and when it does not)

- **Cognitive limits.** Reviewers hold a limited model of the code in working memory. Defect detection rates fall after roughly 400 lines or an hour of continuous reviewing, which is why size limits are not bureaucracy but a consequence of how attention works.
- **Queueing.** Every PR waiting for review is work in progress. By Little's Law, average lead time = WIP / throughput, so a queue of waiting reviews directly lengthens delivery time. Fast turnaround and small batches shrink the queue.
- **Platform mechanics.** Branch protection rules make merges conditional on *required reviewers* (often resolved from \`CODEOWNERS\` path patterns) and *required status checks*. A new push can dismiss stale approvals so a reviewer re-checks changed code. Merge queues (GitHub merge queue, GitLab merge trains) re-run CI on the combination of queued PRs so two individually green PRs cannot break \`main\` together.
- **Social dynamics.** Rubber-stamp approvals ("LGTM" on a 2,000-line diff) give false confidence; overly harsh reviews make authors batch changes to avoid pain. Psychological safety and explicit severity labels keep reviews honest and fast.`,

  mistakes: [
    {
      title: "Huge PRs that cannot be reviewed",
      explanation: "A 2,000-line PR mixing refactoring and features gets skimmed and approved without real review. Split preparatory refactors, mechanical changes and behaviour changes into separate PRs.",
    },
    {
      title: "Commenting on what a tool should enforce",
      explanation: "Debates about quotes, spacing or import order waste time and create friction. Configure a formatter and linter in CI and never discuss style in review again.",
      wrong: { language: "text", code: `nit: use single quotes\nnit: missing semicolon\nnit: add blank line here` },
      right: { language: "bash", code: `# package.json scripts run in CI as required checks\nnpm run format:check && npm run lint` },
    },
    {
      title: "Vague or personal comments",
      explanation: "\"This is bad\" or \"why would you do this?\" gives the author nothing to act on and puts them on the defensive. Describe the problem, explain the impact and offer an alternative.",
      wrong: { language: "text", code: `This is wrong, redo it.` },
      right: { language: "text", code: `issue (blocking): this loop issues one query per order (N+1). With 500 orders the\npage takes ~4s. Could we load them with a single WHERE id IN (...) query?` },
    },
    {
      title: "Letting PRs wait for days",
      explanation: "Slow reviews force context switching and encourage larger, riskier batches. Agree on a turnaround target (for example, first response within one working day) and prioritise reviews over starting new work.",
    },
    {
      title: "Reviewing only the diff, not the context",
      explanation: "A change can be locally correct but wrong in context (a duplicated helper, a missed caller, a broken invariant elsewhere). Open the surrounding file, search for other callers, and run the branch when behaviour is non-trivial.",
    },
  ],

  bestPractices: [
    "Keep PRs small and focused (aim for under ~400 changed lines) and separate refactoring from behaviour changes.",
    "Write a PR description with what, why, how tested and where to focus; self-review the diff before requesting review.",
    "Automate formatting, linting, type checks, tests and secret scanning as required checks; humans review design and correctness.",
    "Label comments by severity (`nit:`, `issue (blocking):`, `question:`), explain why, and suggest a concrete fix.",
    "Respond to review requests within one working day; prefer finishing reviews over starting new work.",
    "Approve when the change improves code health, even if it is not how you would have written it.",
    "Use pairing or mobbing for complex, risky or onboarding work, and treat it as continuous review.",
  ],

  interview: [
    {
      question: "What do you look for when reviewing a pull request?",
      answer: "I start with the description to understand intent, then review in order of impact: whether the design fits (right place, not over-engineered, no duplication), correctness and edge cases (nulls, empty inputs, errors, concurrency, API and migration compatibility), whether tests cover the behaviour and edge cases, security (authorisation, validation, secrets), and finally readability. Style is left to automated tools. I label comments by severity and approve once the change improves overall code health.",
      level: "intermediate",
    },
    {
      question: "How would you handle a disagreement with a reviewer?",
      answer: "First make sure I understand their concern and explain my reasoning with data or references rather than preference. If it is a style preference not covered by the team's guidelines, the author's choice usually stands. If it is substantive and we cannot agree in a couple of comments, move to a short call, involve a tech lead or the code owner if needed, record the decision in the PR, and, if it is a recurring topic, add it to the team's guidelines.",
      level: "intermediate",
    },
    {
      question: "Why do small PRs matter so much?",
      answer: "Review quality drops sharply on large diffs, so defects slip through and reviewers rubber-stamp. Small PRs are reviewed faster, have fewer merge conflicts, are easier to revert, and reduce work in progress, which shortens lead time. They also force better decomposition of the work.",
      level: "beginner",
    },
    {
      question: "Can pair programming replace code review?",
      answer: "Often yes, because the navigator reviews continuously while the code is written, so many teams allow paired code to merge with a lighter or no further review. It costs two people's time but reduces rework and knowledge silos. For high-risk areas (security, payments), teams may still require an independent review by an owner.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "merge-readiness",
      title: "Decide whether a PR is ready to merge",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`mergeStatus(pr)\` that returns an array of reasons why a PR cannot be merged yet (an empty array means it is ready).

\`pr\` has: \`checks\` (array of \`{ name, status }\` where status is \`"success"\`, \`"failure"\` or \`"pending"\`), \`approvals\` (number), \`requiredApprovals\` (number) and \`comments\` (array of strings using Conventional Comments).

Reasons, in this order:
1. \`"check failed: <name>"\` for each failed check,
2. \`"check pending: <name>"\` for each pending check,
3. \`"needs N more approval(s)"\` if approvals are missing (N = missing count),
4. \`"unresolved blocking comments: N"\` if any comment starts with \`issue:\` or contains \`(blocking)\` in its label (\`issue (non-blocking):\` does not block).`,
      requirements: ["Return reasons in the specified order", "Return [] for a ready PR", "Respect (non-blocking) on issue comments"],
      input: `mergeStatus({ checks: [{ name: "test", status: "failure" }], approvals: 0, requiredApprovals: 1, comments: [] })`,
      expectedOutput: `[ 'check failed: test', 'needs 1 more approval(s)' ]`,
      starter: `function mergeStatus(pr) {
  return [];
}
`,
      hints: [
        "Build the result in passes: failed checks, pending checks, approvals, then comments.",
        "Parse the label with `/^(\\w+)(?: \\(([\\w-]+)\\))?:/` and treat it as blocking when the decoration is `blocking`, or when the label is `issue` and there is no decoration.",
      ],
      tests: [
        { description: "ready PR", call: `mergeStatus({ checks: [{ name: "test", status: "success" }], approvals: 1, requiredApprovals: 1, comments: ["nit: typo"] })`, expected: [] },
        { description: "failed check and missing approval", call: `mergeStatus({ checks: [{ name: "test", status: "failure" }], approvals: 0, requiredApprovals: 1, comments: [] })`, expected: ["check failed: test", "needs 1 more approval(s)"] },
        { description: "pending and blocking comments", call: `mergeStatus({ checks: [{ name: "lint", status: "success" }, { name: "e2e", status: "pending" }], approvals: 2, requiredApprovals: 2, comments: ["issue: no auth check", "suggestion (blocking): use a transaction", "issue (non-blocking): could cache this"] })`, expected: ["check pending: e2e", "unresolved blocking comments: 2"] },
        { description: "order of reasons", call: `mergeStatus({ checks: [{ name: "a", status: "pending" }, { name: "b", status: "failure" }], approvals: 0, requiredApprovals: 2, comments: ["issue: x"] })`, expected: ["check failed: b", "check pending: a", "needs 2 more approval(s)", "unresolved blocking comments: 1"], hidden: true },
      ],
      solution: `function mergeStatus(pr) {
  const reasons = [];
  for (const c of pr.checks) if (c.status === "failure") reasons.push("check failed: " + c.name);
  for (const c of pr.checks) if (c.status === "pending") reasons.push("check pending: " + c.name);
  const missing = pr.requiredApprovals - pr.approvals;
  if (missing > 0) reasons.push("needs " + missing + " more approval(s)");
  const blocking = pr.comments.filter((text) => {
    const m = /^(\\w+)(?: \\(([\\w-]+)\\))?:/.exec(text);
    if (!m) return false;
    return m[2] ? m[2] === "blocking" : m[1] === "issue";
  }).length;
  if (blocking > 0) reasons.push("unresolved blocking comments: " + blocking);
  return reasons;
}`,
      explanation: "This models branch protection: required checks and approvals are enforced by the platform, while blocking comments are a team convention made explicit by labels. Returning all reasons at once (instead of the first) tells the author everything they need to fix in one go.",
    },
    {
      kind: "self-check",
      id: "write-review",
      title: "Review this pull request",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write review comments (Conventional Comments style) for this PR titled "feat: export users as CSV":

\`\`\`js
app.get("/admin/export", async (req, res) => {
  const users = await db.query("SELECT * FROM users WHERE team = '" + req.query.team + "'");
  let csv = "";
  for (var i = 0; i <= users.length; i++) {
    csv += users[i].name + "," + users[i].email + "," + users[i].password_hash + "\\n";
  }
  res.send(csv);
});
\`\`\``,
      requirements: ["Label each comment with a severity", "Explain the impact and propose a fix", "Include at least one non-blocking comment"],
      hints: ["Look at how the query is built and who can call the endpoint.", "Check the loop bounds and which columns are exported."],
      checklist: [
        "Flags SQL injection via string concatenation as blocking, suggesting a parameterised query",
        "Flags the missing authorisation (admin) check as blocking",
        "Flags the off-by-one `<=` loop that reads past the end as blocking",
        "Flags exporting `password_hash` (data minimisation / privacy) as blocking",
        "Mentions CSV escaping of commas/quotes or `var` vs `const` as a non-blocking item, and asks for tests",
      ],
      solution: `issue (blocking): SQL injection: req.query.team is concatenated into the query.
Use a parameterised query: db.query("SELECT name, email FROM users WHERE team = $1", [team]).

issue (blocking): /admin/export has no authorisation check; any logged-in user
(or anonymous caller) can download every user. Add the requireAdmin middleware.

issue (blocking): \`i <= users.length\` reads one past the end and throws
"Cannot read properties of undefined". Use \`<\` or for...of.

issue (blocking): password_hash must never leave the database layer. Export only
the columns support needs (name, email).

suggestion: names containing commas or quotes will break the CSV; quote and escape
fields (or use a CSV library) and set Content-Type: text/csv.

nit (non-blocking): prefer const/let and for...of over var with an index.

question: should this stream for large teams instead of building one string?

suggestion: please add tests for non-admin access (403) and an empty team.`,
      explanation: "A focused human review finds problems no formatter would: injection, missing authorisation, a crash and a privacy leak. Labelling them as blocking makes it unambiguous what must change before merge, while nits and questions stay optional.",
    },
  ],

  quiz: [
    {
      id: "q-review-goal",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "According to Google's engineering practices, when should a reviewer approve a change?",
      options: ["Only when it is perfect", "When it definitely improves the overall code health, even if not perfect", "When the reviewer would have written it the same way", "As soon as CI is green"],
      answer: 1,
      explanation: "There is no perfect code. Blocking on perfection slows the team; approving changes that improve code health keeps it moving in the right direction.",
    },
    {
      id: "q-pr-size",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Reviewers find proportionally fewer defects per line in very large pull requests than in small ones.",
      answer: true,
      explanation: "Attention is limited: beyond a few hundred lines reviewers skim, so defect detection per line drops. That is why small PRs get better reviews.",
    },
    {
      id: "q-automate",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which of these should be enforced by automation rather than by human reviewers? (Select all that apply)",
      options: ["Code formatting", "Whether the feature solves the user's problem", "Leftover `.only` in tests", "Type errors", "Whether the module boundary is the right one"],
      answers: [0, 2, 3],
      explanation: "Formatting, focused tests and type errors are mechanical and detectable by tools. Product fit and architectural judgement need humans.",
    },
    {
      id: "q-comment",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which review comment is the most effective?",
      options: [
        "\"This won't scale.\"",
        "\"issue (blocking): this runs one query per row (N+1); for 1,000 rows that is 1,000 round trips. Could we fetch them with a single IN query?\"",
        "\"Why didn't you use a JOIN like a normal person?\"",
        "\"LGTM\"",
      ],
      answer: 1,
      optionNotes: ["True perhaps, but not actionable.", null, "Personal and hostile; puts the author on the defensive.", "Approves without engaging with the problem."],
      explanation: "Good comments state severity, explain the concrete impact and propose a fix.",
    },
    {
      id: "q-turnaround",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Why does slow review turnaround lengthen delivery time even when reviews are thorough?",
      options: ["Reviews make code slower", "Waiting PRs are work in progress; lead time grows with WIP (Little's Law) and authors batch more work per PR", "CI only runs after approval", "Git branches expire"],
      answer: 1,
      explanation: "Lead time = WIP / throughput. A review queue adds waiting time to every change and pushes authors to larger, riskier PRs.",
    },
    {
      id: "q-nit",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which Conventional Comments label marks a trivial, preference-level remark that should not block merging?",
      accepted: ["nit", "nit:", "nitpick"],
      explanation: "`nit:` (nitpick) signals a minor, optional suggestion. Adding `(non-blocking)` makes it explicit.",
    },
  ],

  recap: [
    "Code review's main value is knowledge sharing and long-term code health, not only bug catching.",
    "Small PRs with a clear what/why/how-tested description are reviewed faster and better.",
    "Review in order: design, correctness, tests, security, readability; leave style to tools.",
    "Label comments by severity, explain impact, suggest fixes; authors respond to every comment.",
    "Automate everything mechanical as required checks; turn repeated comments into rules.",
    "Fast turnaround keeps WIP low; pair and mob programming provide continuous review.",
  ],

  flashcards: [
    { id: "fc-review-purpose", kind: "concept", front: "Primary purpose of code review (Google)", back: "Ensure the overall health of the codebase improves over time; approve when a change definitely improves it." },
    { id: "fc-conventional-comments", kind: "syntax", front: "Conventional Comments format", back: "`label (decorations): subject`, e.g. `issue (blocking): order ownership is not checked`." },
    { id: "fc-pr-size", kind: "interview", front: "Rule of thumb for PR size", back: "Under roughly 400 changed lines and reviewable in under an hour; split refactors from behaviour changes." },
    { id: "fc-style-review", kind: "mistake", front: "Arguing about formatting in review", back: "Use a formatter and linter as required CI checks; humans review design and correctness." },
    { id: "fc-pairing", kind: "definition", front: "Pair programming", back: "Two developers on one task: the driver types, the navigator reviews and plans; roles rotate. Provides continuous review." },
  ],

  references: [
    { label: "Google Engineering Practices: Code Review", url: "https://google.github.io/eng-practices/review/" },
    { label: "Conventional Comments", url: "https://conventionalcomments.org/" },
    { label: "GitHub Docs: About code owners", url: "https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners" },
    { label: "GitHub Docs: About protected branches", url: "https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches" },
    { label: "OWASP Code Review Guide", url: "https://owasp.org/www-project-code-review-guide/" },
  ],
};

export default codeReview;
