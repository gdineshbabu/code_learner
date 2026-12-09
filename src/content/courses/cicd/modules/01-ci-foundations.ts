import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Continuous integration principles                                */
/* -------------------------------------------------------------------------- */

const ciPrinciples: Lesson = {
  slug: "ci-principles",
  title: "Continuous Integration Principles: Fast Feedback, Trunk-Based Development and the Test Pyramid",
  level: "beginner",
  minutes: 30,
  summary: "Why teams integrate small changes into a shared trunk many times a day, how a CI server keeps that trunk releasable, and how to keep feedback fast and trustworthy.",
  objectives: [
    "Define continuous integration, continuous delivery and continuous deployment precisely",
    "Explain why small, frequent merges reduce integration risk",
    "Compare trunk-based development with long-lived feature branches",
    "Shape a CI test suite with the test pyramid so feedback stays under ten minutes",
    "Detect and quarantine flaky tests before they erode trust in the pipeline",
  ],
  keyConcepts: ["Continuous integration", "Continuous delivery vs deployment", "Trunk-based development", "Short-lived branches", "Fast feedback", "Test pyramid", "Flaky tests", "Keep main green"],

  what: `**Continuous integration (CI)** is the practice of every developer merging small changes into a shared mainline (the *trunk*, usually \`main\`) **at least daily**, with each change automatically **built and tested** by a CI server before or immediately after it lands.

CI is a *practice* first and a *tool* second. A Jenkins or GitHub Actions server that runs tests on branches that live for three weeks is automation, but it is not continuous integration: the integration still happens rarely, in large, risky batches.

Two related terms build on CI:

- **Continuous delivery**: every change that passes the pipeline produces an artefact that *could* be released to production at the push of a button.
- **Continuous deployment**: every change that passes the pipeline *is* released to production automatically, with no human gate.`,

  why: `Integration pain grows faster than linearly with the size and age of a branch. Two developers who each change 20 lines for a day rarely conflict; two developers who each change 2,000 lines for a month almost always do, and the conflicts are semantic (code compiles but behaves wrongly), not just textual.

CI solves this by making integration **boring and frequent**:

- Bugs are found minutes after they are written, while the author still remembers the change.
- \`main\` is always in a known, working state, so anyone can branch from it, release it or bisect it.
- Small batches make code review faster and rollbacks smaller.
- The DORA research programme has repeatedly found that trunk-based development and fast automated testing predict higher software delivery performance.`,

  how: `A CI loop has four steps that repeat for every change:

1. **Commit small.** A developer makes a change that takes hours, not weeks, often hidden behind a feature flag if the feature is incomplete.
2. **Trigger.** Pushing a branch or opening a pull request sends a webhook to the CI system, which queues a pipeline run for that exact commit SHA.
3. **Build and verify.** A clean, ephemeral runner checks out the commit, installs dependencies, compiles, lints and runs tests: fastest checks first.
4. **Report and integrate.** The result is posted back as a commit status. Branch protection only allows the merge when required checks are green. After merge, the pipeline runs again on \`main\` to prove the *combined* result works.

If \`main\` ever goes red, **fixing it is the team's top priority**: either revert the offending commit or push a fix within minutes. A red trunk blocks everyone.`,

  subtopics: [
    {
      title: "Fast feedback and the ten-minute build",
      body: `Feedback time is the time from \`git push\` to a trustworthy pass/fail signal. Kent Beck and Martin Fowler popularised the **ten-minute build** as a target: long enough to run a meaningful suite, short enough that developers wait for the result instead of context-switching.

When feedback takes 45 minutes, developers stack more changes on top before learning that the first one failed, so failures become harder to attribute. Common levers to keep it fast:

- Run cheap checks (format, lint, type-check, unit tests) first and **fail fast**.
- Cache dependencies and build outputs between runs.
- Split slow suites across parallel runners (sharding).
- Move very slow end-to-end suites to a later stage that runs after merge, or nightly, rather than blocking every pull request.`,
    },
    {
      title: "Trunk-based development and short-lived branches",
      body: `In **trunk-based development** developers either commit directly to trunk (small teams) or use **short-lived feature branches** that live for at most a day or two and are merged via pull request. Releases are cut from trunk (or from short-lived release branches created from it).

Contrast this with **GitFlow**-style long-lived \`develop\` and feature branches, where integration is deferred until a big merge. Long-lived branches are still useful for open-source forks and for maintaining old major versions, but they work against CI.

Incomplete work is merged safely using:

- **Feature flags**: code ships dark and is switched on later (see the *Feature Flags and Dark Launches* lesson).
- **Branch by abstraction**: introduce an interface, build the new implementation behind it, switch over, then delete the old one.`,
    },
    {
      title: "The test pyramid in CI",
      body: `The **test pyramid** describes a healthy ratio of tests: many fast, isolated **unit** tests at the base; fewer **integration/service** tests in the middle (real database, real HTTP between two components); and a small number of slow, brittle **end-to-end/UI** tests at the top.

In CI the pyramid matters because **cost and flakiness grow towards the top**. A suite shaped like an *ice-cream cone* (mostly E2E) is slow, expensive in runner minutes and fails for reasons unrelated to the change, such as timing, test data or third-party sandboxes.

| Layer | Typical duration | Runs on |
|---|---|---|
| Unit | milliseconds each | every push |
| Integration | 100ms to seconds each | every pull request |
| End-to-end | seconds to minutes each | pre-merge for critical journeys, full suite post-merge or nightly |`,
    },
    {
      title: "Flaky tests and quarantine",
      body: `A **flaky test** passes and fails on the *same commit* without any code change. Causes include race conditions, reliance on wall-clock time, shared mutable test data, test ordering dependencies, network calls and under-provisioned runners.

Flakiness compounds: if each of 200 tests independently flakes 0.5% of the time, the whole suite passes only about 37% of the time. Developers learn to click "re-run" and stop trusting red builds, which is when real bugs slip through.

A healthy process:

1. **Detect**: record per-test results by commit; a test that both passed and failed on one SHA is flaky.
2. **Quarantine**: move it to a non-blocking job so it stops blocking merges, but keep running it so data accumulates.
3. **Fix or delete** within an agreed time, tracked like any other bug.

Automatic retries hide flakiness; if you use them, report "passed on retry" as a warning, not as a clean pass.`,
    },
    {
      title: "Keeping main green",
      body: `"Keep main green" means the latest trunk commit always builds and passes its required checks. Techniques:

- **Required status checks** in branch protection or rulesets.
- **Up-to-date or merge-queue checks**: GitHub's *merge queue* tests each pull request combined with everything ahead of it in the queue, so two individually green PRs cannot combine into a red trunk.
- **Revert first, debug second**: reverting a breaking commit restores everyone's flow in minutes; the author then fixes it on a branch.
- **Visible status**: chat notifications and a build radiator make a red trunk impossible to ignore.`,
    },
  ],

  syntax: {
    body: "A minimal CI workflow (GitHub Actions) that verifies every pull request and every push to `main`. Later lessons explain each key in detail.",
    code: {
      language: "yaml",
      filename: ".github/workflows/ci.yml",
      code: `name: CI
on:
  pull_request:
  push:
    branches: [main]

jobs:
  verify:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 24
          cache: npm
      - run: npm ci             # clean, lockfile-exact install
      - run: npm run lint       # cheapest checks first
      - run: npm run typecheck
      - run: npm test -- --ci   # unit + integration`,
    },
  },

  examples: [
    {
      id: "pyramid-cost",
      title: "Cost of each pyramid layer in CI time",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Serial run time of a test suite, layer by layer
const suites = [
  { layer: "unit", count: 1200, msEach: 5 },
  { layer: "integration", count: 150, msEach: 400 },
  { layer: "e2e", count: 20, msEach: 15000 },
];

let total = 0;
for (const s of suites) {
  const seconds = (s.count * s.msEach) / 1000;
  total += seconds;
  console.log(s.layer + ": " + s.count + " tests, " + seconds + "s");
}
console.log("total: " + total + "s");`,
      expectedOutput: `unit: 1200 tests, 6s
integration: 150 tests, 60s
e2e: 20 tests, 300s
total: 366s`,
      explanation: "Twenty end-to-end tests cost fifty times more CI time than 1,200 unit tests. This is the economic argument behind the pyramid: push each behaviour down to the lowest layer that can verify it, and keep E2E tests for critical user journeys only.",
    },
    {
      id: "flake-compounding",
      title: "How small flake rates compound across a suite",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Probability that every test passes when each one flakes
// independently with probability p.
function suitePassRate(testCount, flakeRate) {
  return Math.pow(1 - flakeRate, testCount);
}

for (const n of [50, 200, 1000]) {
  const pct = (suitePassRate(n, 0.005) * 100).toFixed(1);
  console.log(n + " tests at 0.5% flake rate -> green " + pct + "% of runs");
}`,
      expectedOutput: `50 tests at 0.5% flake rate -> green 77.8% of runs
200 tests at 0.5% flake rate -> green 36.7% of runs
1000 tests at 0.5% flake rate -> green 0.7% of runs`,
      explanation: "A 0.5% flake rate sounds harmless per test, but the suite only passes if *every* test passes, so the probabilities multiply. With 1,000 such tests the build would almost never be green. This is why even rare flakiness must be tracked and fixed, not ignored.",
    },
    {
      id: "trunk-flow",
      title: "A short-lived branch workflow",
      level: "intermediate",
      language: "bash",
      code: `# Morning: start from an up-to-date trunk
git switch main && git pull --rebase
git switch -c fix-invoice-rounding

# A few hours of work, small commits
git commit -am "Round invoice totals with banker's rounding"
git push -u origin fix-invoice-rounding
gh pr create --fill          # CI runs on the PR

# After review and green checks, merge the same day
gh pr merge --squash --delete-branch
# CI runs again on main to verify the integrated result`,
      explanation: "The branch exists for hours, so it can only diverge from trunk a little. CI runs twice: once on the pull request (does this change work?) and once on `main` after merge (does it work combined with everything else that landed?). A merge queue removes the gap between the two.",
    },
    {
      id: "detect-flaky",
      title: "Real-world: detecting flaky tests from run history",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Results exported from CI: same test, same commit, different outcomes
const results = [
  { sha: "a1", test: "checkout totals", passed: true },
  { sha: "a1", test: "login redirect", passed: false },
  { sha: "a1", test: "login redirect", passed: true },  // re-run passed
  { sha: "b2", test: "checkout totals", passed: false }, // real failure
  { sha: "b2", test: "search paging", passed: true },
  { sha: "c3", test: "search paging", passed: false },
  { sha: "c3", test: "search paging", passed: true },
];

const outcomes = new Map(); // "sha|test" -> Set of outcomes
for (const r of results) {
  const key = r.sha + "|" + r.test;
  if (!outcomes.has(key)) outcomes.set(key, new Set());
  outcomes.get(key).add(r.passed);
}

const flaky = new Set();
for (const [key, seen] of outcomes) {
  if (seen.size === 2) flaky.add(key.split("|")[1]);
}
console.log([...flaky].sort());`,
      expectedOutput: `[ 'login redirect', 'search paging' ]`,
      explanation: "`checkout totals` failed on commit `b2` but never passed on that commit, so it is a genuine failure, not flakiness. The other two tests produced both outcomes on a single SHA, which is the definition of flaky. Real tools (GitHub's test reports, BuildPulse, Datadog CI Visibility, Gradle Develocity) use the same idea across thousands of runs.",
    },
  ],

  visualization: {
    id: "cicd-pipeline",
    caption: "Trigger a run and watch the cheap stages (lint, unit tests) finish first. Inject a failure in an early stage and notice that the slower stages never start: that is fail-fast feedback.",
  },

  internals: `### What a CI system actually does per push

1. The Git host emits a **webhook** (\`push\`, \`pull_request\`) containing the repository, ref and commit SHA.
2. The CI service matches it against pipeline definitions and creates a **run** with one or more **jobs**.
3. Each job is queued until a **runner** (an ephemeral VM or container) with matching labels is free. Hosted runners start from a clean image, so builds are reproducible and cannot leak state between runs.
4. The runner checks out the exact SHA, so the result describes that commit, not "whatever was on the branch when the job started".
5. The result is reported back through the **Checks/Statuses API**. Branch protection reads those statuses when deciding whether the merge button is enabled.

### Pull request runs test a merge commit

For \`pull_request\` events, GitHub Actions checks out a synthetic **merge commit** (\`refs/pull/N/merge\`) of the PR head into the current base. This catches some integration problems early, but the base keeps moving, which is why merge queues re-test just before merging.

> [!NOTE]
> Continuous integration was described by Grady Booch (1991) and made central by Extreme Programming in the late 1990s. The practice predates every modern CI product.`,

  mistakes: [
    {
      title: "Calling long-lived branches with a CI server 'continuous integration'",
      explanation: "If branches live for weeks, integration still happens rarely and painfully, however many automated checks run on the branch. Measure branch age; aim for merges within a day or two and use feature flags for incomplete work.",
    },
    {
      title: "Blindly re-running failed builds",
      explanation: "Hitting 're-run' until green hides flaky tests and occasionally real race conditions in production code. Record re-runs, quarantine flaky tests, and fix them.",
      wrong: { language: "yaml", code: `- run: npm test || npm test || npm test   # retry until it passes` },
      right: { language: "yaml", code: `- run: npm test -- --reporter=junit --outputFile=reports/junit.xml
- uses: actions/upload-artifact@v4
  if: always()
  with:
    name: test-report
    path: reports/` },
    },
    {
      title: "Leaving main red while debugging",
      explanation: "A broken trunk blocks every other developer and hides new failures behind the existing one. Revert first, then debug on a branch.",
      wrong: { language: "bash", code: `# main has been red for 3 hours, "I'm nearly there"` },
      right: { language: "bash", code: `git revert --no-edit 3f9c2ab   # restore green trunk in minutes
git push origin main` },
    },
    {
      title: "An inverted pyramid (ice-cream cone)",
      explanation: "Testing every edge case through the browser makes the pipeline slow and flaky. Verify business rules with unit tests, wiring with integration tests, and keep a thin layer of E2E tests for the critical paths only.",
    },
  ],

  bestPractices: [
    "Merge to trunk at least daily; keep pull requests small enough to review in under 30 minutes.",
    "Target a pull-request pipeline under ten minutes; order checks from cheapest to most expensive and fail fast.",
    "Make CI the single source of truth: if it is not checked in CI, it is not enforced.",
    "Protect `main` with required status checks and consider a merge queue for busy repositories.",
    "Track flaky tests explicitly: quarantine, assign an owner, and fix or delete within a set time.",
    "Run the same commands locally and in CI (for example `npm run verify`) so failures are reproducible on a laptop.",
  ],

  interview: [
    {
      question: "What is the difference between continuous integration, continuous delivery and continuous deployment?",
      answer: "CI: developers merge small changes to trunk frequently and every change is automatically built and tested. Continuous delivery: every change that passes the pipeline produces a deployable artefact and the system is always releasable, but a human decides when to release. Continuous deployment: every change that passes is released to production automatically.",
      level: "beginner",
    },
    {
      question: "Why does trunk-based development reduce merge conflicts compared with long-lived feature branches?",
      answer: "Conflict probability and size grow with how far branches diverge. Short-lived branches diverge for hours, so conflicts are rare and small, and semantic conflicts are caught by CI on trunk the same day. Incomplete features are hidden behind flags or abstractions instead of being kept on a branch.",
      level: "intermediate",
    },
    {
      question: "Your CI suite takes 50 minutes and developers ignore it. How would you fix it?",
      answer: "Measure first: per-stage and per-test durations. Then: run lint/unit tests first and fail fast; cache dependencies; shard slow suites across parallel runners; push tests down the pyramid (replace E2E checks of business rules with unit tests); move the long tail of E2E tests post-merge or nightly; and fix or quarantine flaky tests so failures are trusted.",
      level: "intermediate",
    },
    {
      question: "How do you identify a flaky test objectively?",
      answer: "A test is flaky if it produces different outcomes for the same commit and environment. Store per-test results keyed by SHA and test id; any test with both pass and fail on one SHA is flaky. Track the flake rate over time and quarantine tests above a threshold.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "find-flaky-tests",
      title: "Flaky test detector",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `findFlakyTests(results)` where `results` is an array of `{ sha, test, passed }`. A test is **flaky** if, for at least one `sha`, it has both a passing and a failing result. Return the flaky test names **sorted alphabetically** and without duplicates.",
      requirements: ["Group results by sha and test name", "A test is flaky only if both outcomes occur on the same sha", "Return a sorted array of unique names"],
      input: `findFlakyTests([
  { sha: "a", test: "t1", passed: true },
  { sha: "a", test: "t1", passed: false },
  { sha: "b", test: "t2", passed: false },
])`,
      expectedOutput: `["t1"]`,
      starter: `function findFlakyTests(results) {
  // Return names of tests that both passed and failed on the same sha.
  return [];
}
`,
      hints: [
        "Build a key from sha and test, e.g. `sha + \"|\" + test`.",
        "Store a Set of outcomes (true/false) per key; size 2 means both happened.",
        "Collect names into a Set to remove duplicates, then spread and sort.",
      ],
      tests: [
        { description: "detects a test that passed and failed on one sha", call: `findFlakyTests([{ sha: "a", test: "t1", passed: true }, { sha: "a", test: "t1", passed: false }, { sha: "b", test: "t2", passed: false }])`, expected: ["t1"] },
        { description: "failures on different shas are not flaky", call: `findFlakyTests([{ sha: "a", test: "t1", passed: true }, { sha: "b", test: "t1", passed: false }])`, expected: [] },
        { description: "empty history", call: `findFlakyTests([])`, expected: [] },
        { description: "sorted and de-duplicated", call: `findFlakyTests([{ sha: "a", test: "zeta", passed: true }, { sha: "a", test: "zeta", passed: false }, { sha: "b", test: "zeta", passed: false }, { sha: "b", test: "zeta", passed: true }, { sha: "c", test: "alpha", passed: false }, { sha: "c", test: "alpha", passed: true }])`, expected: ["alpha", "zeta"], hidden: true },
      ],
      solution: `function findFlakyTests(results) {
  const outcomes = new Map();
  for (const { sha, test, passed } of results) {
    const key = sha + "|" + test;
    if (!outcomes.has(key)) outcomes.set(key, { test, seen: new Set() });
    outcomes.get(key).seen.add(passed);
  }
  const flaky = new Set();
  for (const { test, seen } of outcomes.values()) {
    if (seen.size === 2) flaky.add(test);
  }
  return [...flaky].sort();
}`,
      explanation: "Keying by sha and test isolates runs of identical code. If a Set of outcomes for one key contains both `true` and `false`, the code did not change but the result did, which is the definition of flakiness. Storing the test name alongside the Set avoids splitting the key string, which would break on names containing the separator.",
    },
    {
      kind: "code",
      id: "fast-feedback-order",
      title: "Order checks for fastest failure feedback",
      difficulty: "medium",
      language: "javascript",
      prompt: "Checks run one after another and the pipeline stops at the first failure. Each check has `{ name, seconds, failRate }`. Write `orderChecks(checks)` that returns check **names** ordered to minimise the expected time until the first failure is reported. Use the classic rule: sort by `seconds / failRate` ascending (cheap, likely-to-fail checks first). Checks with `failRate` 0 go last, ordered by `seconds` ascending. Break ties by name.",
      requirements: ["Sort by seconds / failRate ascending", "failRate 0 goes last, by seconds", "Ties broken alphabetically by name", "Do not mutate the input array"],
      input: `orderChecks([
  { name: "e2e", seconds: 600, failRate: 0.1 },
  { name: "lint", seconds: 20, failRate: 0.05 },
  { name: "unit", seconds: 90, failRate: 0.15 },
])`,
      expectedOutput: `["lint", "unit", "e2e"]`,
      starter: `function orderChecks(checks) {
  return checks.map((c) => c.name);
}
`,
      hints: [
        "Compute a score `seconds / failRate` for each check; lower is better.",
        "Treat failRate 0 as an infinite score, then compare seconds among those.",
        "Copy the array with `[...checks]` before calling `sort`.",
      ],
      tests: [
        { description: "basic ordering", call: `orderChecks([{ name: "e2e", seconds: 600, failRate: 0.1 }, { name: "lint", seconds: 20, failRate: 0.05 }, { name: "unit", seconds: 90, failRate: 0.15 }])`, expected: ["lint", "unit", "e2e"] },
        { description: "never-failing checks go last by duration", call: `orderChecks([{ name: "docs", seconds: 30, failRate: 0 }, { name: "build", seconds: 60, failRate: 0.02 }, { name: "audit", seconds: 10, failRate: 0 }])`, expected: ["build", "audit", "docs"] },
        { description: "ties broken by name", call: `orderChecks([{ name: "b", seconds: 10, failRate: 0.1 }, { name: "a", seconds: 20, failRate: 0.2 }])`, expected: ["a", "b"] },
        { description: "does not mutate input", call: `(() => { const c = [{ name: "x", seconds: 100, failRate: 0.1 }, { name: "y", seconds: 1, failRate: 0.1 }]; orderChecks(c); return c[0].name; })()`, expected: "x", hidden: true },
      ],
      solution: `function orderChecks(checks) {
  const score = (c) => (c.failRate === 0 ? Infinity : c.seconds / c.failRate);
  return [...checks]
    .sort((a, b) => {
      const sa = score(a);
      const sb = score(b);
      if (sa !== sb) return sa - sb;
      if (sa === Infinity && a.seconds !== b.seconds) return a.seconds - b.seconds;
      return a.name.localeCompare(b.name);
    })
    .map((c) => c.name);
}`,
      explanation: "Ordering sequential tests by cost divided by failure probability minimises the expected time to detect a failure (a well-known scheduling result). In practice this is why lint and unit tests come first: they are cheap and catch most mistakes. `Infinity - Infinity` is `NaN`, so the solution compares scores with `!==` and handles the infinite case explicitly.",
    },
    {
      kind: "self-check",
      id: "branch-protection-policy",
      title: "Write a 'keep main green' policy",
      difficulty: "easy",
      language: "text",
      prompt: "Your team of eight merges about 25 pull requests a day and `main` breaks twice a week because two PRs that were green individually conflict semantically. Write a short policy (bullet points) describing repository settings and team habits that keep `main` green.",
      requirements: ["Cover repository settings", "Cover what happens when main breaks", "Cover flaky tests"],
      hints: ["Think about what checks must pass before a merge, and against which base.", "GitHub has a feature that tests PRs in the order they will be merged."],
      checklist: [
        "Branch protection or a ruleset on `main` requires named status checks to pass before merging",
        "A merge queue (or 'require branches to be up to date') re-tests each PR combined with the changes ahead of it",
        "When `main` goes red the policy says: revert the breaking commit first, investigate on a branch",
        "Flaky tests are quarantined to a non-blocking job with an owner and a deadline",
        "PRs are small and short-lived (merged within one or two days)",
      ],
      solution: `- Ruleset on main: require PRs, 1 approval, required checks "lint", "unit", "integration".
- Enable the merge queue so each PR is tested on top of the PRs queued before it.
- Red main = stop the line: whoever is on CI duty reverts the breaking commit within 15 minutes.
- Flaky tests: auto-detected from run history, moved to the "quarantine" job (non-blocking), ticket assigned, fixed or deleted within 5 working days.
- PRs should be under ~400 changed lines and merged within 2 days; incomplete features go behind flags.`,
      explanation: "The recurring breakage is caused by testing each PR against a stale base. A merge queue tests the actual combination that will land. The revert-first rule limits the blast radius, and quarantining flaky tests keeps the required checks trustworthy.",
    },
  ],

  quiz: [
    {
      id: "q-ci-definition",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which statement best describes continuous integration?",
      options: [
        "Installing a CI server such as Jenkins",
        "Merging small changes to a shared trunk frequently, with each change automatically built and tested",
        "Deploying every commit to production automatically",
        "Running the full test suite nightly",
      ],
      answer: 1,
      optionNotes: ["A tool alone is not the practice; long-lived branches with a CI server are not CI.", null, "That is continuous deployment.", "Nightly runs give feedback a day late."],
      explanation: "CI is a practice: frequent integration into trunk, verified automatically. Tools support it but do not define it.",
    },
    {
      id: "q-delivery-vs-deployment",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "With continuous delivery, every change that passes the pipeline is automatically released to production.",
      answer: false,
      explanation: "That describes continuous *deployment*. Continuous delivery means every passing change is *releasable*; a human (or business rule) decides when to release.",
    },
    {
      id: "q-flaky-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Roughly what does this print?",
      code: { language: "javascript", code: `console.log((Math.pow(0.99, 100) * 100).toFixed(0) + "%");` },
      options: ["99%", "90%", "37%", "1%"],
      answer: 2,
      explanation: "0.99^100 is about 0.366, so a suite of 100 tests that each flake 1% of the time is fully green only about 37% of the time.",
    },
    {
      id: "q-red-main",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "`main` went red after a merge 10 minutes ago and the author is in a meeting. What should the team do first?",
      options: ["Wait for the author", "Revert the breaking commit so trunk is green again", "Disable the failing test", "Merge other PRs anyway"],
      answer: 1,
      optionNotes: ["Everyone is blocked while waiting.", null, "Disabling a test that caught a real bug hides it.", "New merges pile more changes onto a broken base."],
      explanation: "Reverting restores a known-good trunk immediately; the author can reapply the change with a fix later.",
    },
    {
      id: "q-pyramid",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Why should end-to-end tests be the smallest layer of the pyramid in CI? (Select all that apply)",
      options: ["They are slower per test", "They are more prone to flakiness", "They cannot find real bugs", "They are more expensive in runner minutes"],
      answers: [0, 1, 3],
      explanation: "E2E tests find real bugs, but they are slow, flaky and costly, so they should cover critical journeys while unit and integration tests cover the details.",
    },
    {
      id: "q-merge-queue",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Which GitHub feature tests each pull request combined with the pull requests queued ahead of it before merging? (two words)",
      accepted: ["merge queue", "merge queues"],
      explanation: "A merge queue creates temporary branches containing the base plus queued PRs and runs required checks on them, so the combination that lands has been tested.",
    },
  ],

  recap: [
    "CI is a practice: small changes, merged to trunk at least daily, each verified automatically.",
    "Continuous delivery = always releasable; continuous deployment = automatically released.",
    "Aim for pull-request feedback under ten minutes: cheap checks first, fail fast, cache and parallelise.",
    "Shape tests as a pyramid: many unit, fewer integration, few E2E.",
    "Flaky tests compound across a suite; detect them per SHA, quarantine and fix.",
    "Keep main green with required checks, merge queues and a revert-first culture.",
  ],

  flashcards: [
    { id: "fc-ci", kind: "definition", front: "Continuous integration", back: "Merging small changes into a shared trunk frequently (at least daily), each automatically built and tested." },
    { id: "fc-cd", kind: "concept", front: "Continuous delivery vs continuous deployment", back: "Delivery: every passing change is **releasable** on demand. Deployment: every passing change is **released** automatically." },
    { id: "fc-flaky", kind: "definition", front: "Flaky test", back: "A test that both passes and fails on the same commit and environment." },
    { id: "fc-pyramid", kind: "concept", front: "Test pyramid layers (bottom to top)", back: "Unit (many, fast) → integration (fewer) → end-to-end (few, slow)." },
    { id: "fc-red-main", kind: "mistake", front: "Main is red. First action?", back: "Revert the breaking commit to restore a green trunk, then fix on a branch." },
  ],

  references: [
    { label: "Martin Fowler: Continuous Integration", url: "https://martinfowler.com/articles/continuousIntegration.html" },
    { label: "trunkbaseddevelopment.com", url: "https://trunkbaseddevelopment.com/" },
    { label: "DORA: Trunk-based development capability", url: "https://dora.dev/capabilities/trunk-based-development/" },
    { label: "Martin Fowler: The Practical Test Pyramid", url: "https://martinfowler.com/articles/practical-test-pyramid.html" },
    { label: "GitHub Docs: Managing a merge queue", url: "https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Pipeline design                                                  */
/* -------------------------------------------------------------------------- */

const pipelineDesign: Lesson = {
  slug: "pipeline-design",
  title: "Pipeline Design: Stages, Caching, Artefacts, Parallelism and Matrix Builds",
  level: "intermediate",
  minutes: 35,
  summary: "Structure a pipeline as a dependency graph of stages, make it fast with caching and parallelism, pass immutable artefacts between stages and test many configurations with matrix builds.",
  objectives: [
    "Organise a pipeline into stages that fail fast and build once",
    "Design cache keys that are correct and give high hit rates",
    "Distinguish caches from artefacts and use each correctly",
    "Shorten wall-clock time with parallel jobs and test sharding, and reason about the critical path",
    "Expand matrix builds with include/exclude and control fail-fast behaviour",
  ],
  keyConcepts: ["Stages", "Build once, deploy many", "Cache key", "Restore keys", "Artefacts", "Parallelism", "Sharding", "Critical path", "Matrix builds", "Fail-fast", "Path filters"],

  what: `A **pipeline** is the automated path a commit travels from source code to a verified, deployable artefact (and, in continuous deployment, to production). It is made of **stages** (build, test, package, deploy), each containing one or more **jobs** that run on runners.

Good pipeline design is about three properties:

- **Speed**: the shortest possible wall-clock time to a trustworthy result.
- **Correctness**: every result describes exactly the commit under test, with no stale caches or leaked state.
- **Traceability**: the artefact deployed to production is *the same bytes* that were tested, and can be traced back to a commit.`,

  why: `A naive pipeline runs every step in one long serial job: install, build, lint, test everything, package, deploy. It takes 40 minutes, reinstalls the same dependencies on every run, rebuilds the application separately for staging and production (so production runs bytes that were never tested), and gives no feedback until the end.

Designing the pipeline as a **graph** with caching, parallelism and artefact passing typically cuts wall-clock time by a factor of three to ten, lowers runner cost and removes a whole class of "works in staging, fails in production" bugs caused by rebuilding.`,

  how: `A well-designed pipeline:

1. **Starts with cheap gates**: formatting, lint and type checks run first, in parallel, and stop the run quickly if they fail.
2. **Builds once**: a single build job produces an artefact (a tarball, a container image tagged with the commit SHA). Later stages *download* it rather than rebuilding.
3. **Fans out**: independent jobs (unit tests, integration tests, security scans) run in parallel. Slow suites are **sharded** across N runners.
4. **Fans in**: a packaging or deploy job \`needs\` all the verification jobs and only runs if they all pass.
5. **Promotes**: the same artefact moves through environments (staging → production), with gates such as approvals or automated checks between them.

**Wall-clock time is the critical path**: the longest chain of dependent jobs through the graph. Parallelising jobs that are not on the critical path does not make the pipeline faster.`,

  subtopics: [
    {
      title: "Stages and build once, deploy many",
      body: `Stages group jobs by purpose and order: *verify → build → test → package → deploy*. The most important rule is **build once, deploy many**: compile and package a single immutable artefact, tag it with the commit SHA (or an image digest), and promote that exact artefact through every environment. Environment differences belong in **configuration** (environment variables, config files, secrets), not in separate builds.

Rebuilding per environment means production runs code that was never tested: dependency resolution, compiler versions or base images could have changed between the two builds.`,
    },
    {
      title: "Caching and cache keys",
      body: `A **cache** stores files that are expensive to recreate but safe to reuse across runs, typically dependency directories (\`~/.npm\`, \`~/.cache/pip\`, \`~/.m2\`) or compiler caches.

The **cache key** decides when a cache is valid. Include everything that changes the cached content:

\`\`\`text
npm-<runner OS>-<hash of package-lock.json>
\`\`\`

- Too *broad* a key (just \`npm\`) restores stale dependencies after the lockfile changes.
- Too *narrow* a key (including the commit SHA) never hits.
- **Restore keys** (prefix fallbacks such as \`npm-Linux-\`) restore the most recent partial match, so only the changed packages are downloaded.

In GitHub Actions caches are **immutable once saved** under a key, are scoped by branch (a branch can read caches from its base branch and the default branch), and are evicted when unused for 7 days or when the repository exceeds its storage limit.`,
    },
    {
      title: "Artefacts vs caches",
      body: `They look similar (files stored between jobs) but serve different purposes:

| | Cache | Artefact |
|---|---|---|
| Purpose | Speed up future runs | Pass outputs between jobs or keep results |
| Correctness | Optional: a miss only makes the run slower | Required: later jobs depend on it |
| Scope | Shared across runs by key | Belongs to one workflow run |
| Examples | \`node_modules\` download cache | Build output, test reports, coverage, SBOM |

Never rely on a cache to pass a build output to a deploy job: if the cache was evicted, the deploy has nothing to deploy. Use artefacts (or push an image to a registry) instead.`,
    },
    {
      title: "Parallelism, sharding and the critical path",
      body: `Independent jobs run concurrently on separate runners. For a single slow suite, **sharding** splits tests into N groups (\`--shard=1/4\` … \`--shard=4/4\` in Jest, Vitest and Playwright) so each runner executes a quarter. Good shard balancing uses historical timings rather than file counts.

The pipeline's wall-clock time is the **critical path**: the longest-duration chain of jobs connected by dependencies. If build (3 min) → e2e (12 min) → deploy (2 min) is the longest chain, the run takes at least 17 minutes, however many other jobs run alongside. Optimise the critical path first.

Parallelism has costs: each job pays runner start-up and checkout time, and you pay for runner minutes, not wall-clock minutes.`,
    },
    {
      title: "Matrix builds, fail-fast and path filters",
      body: `A **matrix** generates one job per combination of variables, for example 3 operating systems × 3 Node versions = 9 jobs. \`exclude\` removes combinations; \`include\` adds extra combinations or extra variables to matching ones.

\`strategy.fail-fast\` (default \`true\` in GitHub Actions) cancels in-progress and queued matrix jobs as soon as one fails. Set it to \`false\` when you want a full compatibility report. \`max-parallel\` limits how many matrix jobs run at once.

**Path filters** (\`on.push.paths\`, \`paths-ignore\`) skip whole workflows when only unrelated files change, for example skipping the backend pipeline for documentation-only commits. Beware: a workflow skipped by a path filter does not report a status, which can block merges if it is a required check; use a job-level conditional or a small "changes" job instead.`,
    },
  ],

  syntax: {
    body: "A pipeline graph in GitHub Actions: parallel gates, one build, sharded tests consuming the build artefact, and a fan-in packaging job.",
    code: {
      language: "yaml",
      filename: ".github/workflows/pipeline.yml",
      code: `name: pipeline
on: [push]

jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 24, cache: npm }
      - run: npm ci && npm run lint

  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 24, cache: npm }
      - run: npm ci && npm run build
      - uses: actions/upload-artifact@v4
        with:
          name: dist
          path: dist/
          retention-days: 7

  test:
    needs: build
    runs-on: ubuntu-latest
    strategy:
      matrix:
        shard: [1, 2, 3, 4]
    steps:
      - uses: actions/checkout@v4
      - uses: actions/download-artifact@v4
        with: { name: dist, path: dist/ }
      - run: npm ci
      - run: npx vitest run --shard=\${{ matrix.shard }}/4

  package:
    needs: [lint, test]       # fan-in: waits for every shard
    runs-on: ubuntu-latest
    steps:
      - run: echo "build image app:\${{ github.sha }} from the tested dist/"`,
    },
  },

  examples: [
    {
      id: "cache-key-yaml",
      title: "Explicit cache with a correct key and restore keys",
      level: "basic",
      language: "yaml",
      code: `- name: Cache npm downloads
  uses: actions/cache@v4
  with:
    path: ~/.npm
    key: npm-\${{ runner.os }}-\${{ hashFiles('**/package-lock.json') }}
    restore-keys: |
      npm-\${{ runner.os }}-
- run: npm ci`,
      explanation: "The key changes whenever the lockfile changes or the OS differs, so a hit is always correct. On a miss, the restore key restores the newest cache with the `npm-Linux-` prefix, so `npm ci` only downloads the packages that changed. The cache stores the npm download cache, not `node_modules`, because `npm ci` deletes `node_modules` anyway.",
    },
    {
      id: "critical-path",
      title: "Computing a pipeline's critical path",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Jobs with durations (minutes) and dependencies
const jobs = {
  lint: { minutes: 2, needs: [] },
  build: { minutes: 4, needs: [] },
  unit: { minutes: 5, needs: ["build"] },
  e2e: { minutes: 11, needs: ["build"] },
  scan: { minutes: 3, needs: ["build"] },
  deploy: { minutes: 2, needs: ["lint", "unit", "e2e", "scan"] },
};

const finish = {}; // memoised earliest finish time per job
function finishTime(name) {
  if (finish[name] !== undefined) return finish[name];
  const start = Math.max(0, ...jobs[name].needs.map(finishTime));
  finish[name] = start + jobs[name].minutes;
  return finish[name];
}

for (const name of Object.keys(jobs)) {
  console.log(name.padEnd(7) + "finishes at " + finishTime(name) + " min");
}
const serial = Object.values(jobs).reduce((sum, j) => sum + j.minutes, 0);
console.log("serial: " + serial + " min, parallel: " + finishTime("deploy") + " min");`,
      expectedOutput: `lint   finishes at 2 min
build  finishes at 4 min
unit   finishes at 9 min
e2e    finishes at 15 min
scan   finishes at 7 min
deploy finishes at 17 min
serial: 27 min, parallel: 17 min`,
      explanation: "Each job starts when its slowest dependency finishes. The critical path is build → e2e → deploy (4 + 11 + 2 = 17 minutes). Making `unit` or `scan` faster would not change the total at all; sharding `e2e` into two 5.5-minute halves would bring the pipeline down to 11.5 minutes.",
    },
    {
      id: "matrix-yaml",
      title: "Matrix with exclude, include and fail-fast",
      level: "intermediate",
      language: "yaml",
      code: `test:
  runs-on: \${{ matrix.os }}
  strategy:
    fail-fast: false          # report every combination
    max-parallel: 4
    matrix:
      os: [ubuntu-latest, windows-latest, macos-latest]
      node: [20, 22, 24]
      exclude:
        - os: macos-latest
          node: 20            # not supported on our mac runners
      include:
        - os: ubuntu-latest
          node: 24
          coverage: true      # extra variable added to one existing combo
  steps:
    - uses: actions/checkout@v4
    - uses: actions/setup-node@v4
      with: { node-version: "\${{ matrix.node }}" }
    - run: npm ci && npm test
    - if: \${{ matrix.coverage }}
      run: npm run coverage:upload`,
      explanation: "3 × 3 = 9 combinations minus 1 excluded = 8 jobs. The `include` entry matches the existing `ubuntu-latest`/`24` combination, so instead of adding a ninth job it adds `coverage: true` to that one. Had it named a combination that does not exist, it would have added a new job.",
    },
    {
      id: "matrix-expand",
      title: "Real-world: expanding a matrix like the CI engine does",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function cartesian(matrix) {
  return Object.entries(matrix).reduce(
    (combos, [key, values]) =>
      combos.flatMap((c) => values.map((v) => ({ ...c, [key]: v }))),
    [{}]
  );
}

const matches = (combo, filter) =>
  Object.entries(filter).every(([k, v]) => combo[k] === v);

const combos = cartesian({ os: ["linux", "mac"], node: [22, 24] })
  .filter((c) => !matches(c, { os: "mac", node: 22 }));

console.log(combos.length + " jobs");
for (const c of combos) console.log(c);`,
      expectedOutput: `3 jobs
{ os: 'linux', node: 22 }
{ os: 'linux', node: 24 }
{ os: 'mac', node: 24 }`,
      explanation: "The cartesian product is built one key at a time: each existing partial combination is extended with every value of the next key. Exclusions remove any combination whose values match every key in the filter. This is exactly why matrices explode quickly: adding a third variable with three values triples the job count.",
    },
  ],

  visualization: {
    id: "cicd-pipeline",
    caption: "Look at how jobs fan out after the build stage and fan back in before deploy. Make a test shard fail and observe that the deploy job, which needs every shard, is skipped.",
  },

  internals: `### How caches are stored and restored (GitHub Actions)

- \`actions/cache\` compresses the paths (zstd where available) and uploads them to the cache service under the exact key at the **end of the job**, only if the job succeeded and the key did not already exist (caches are immutable).
- On restore, the service looks for an exact key match in the current branch scope, then the base branch, then the default branch; if there is none, it tries each restore key as a **prefix**, picking the most recently created match.
- Setup actions such as \`actions/setup-node\` with \`cache: npm\` call the same service with a key derived from the lockfile hash.

### How artefacts flow

\`upload-artifact\` streams files to storage attached to the **workflow run**; \`download-artifact\` in a later job fetches them. Since v4, artefacts are immutable per name within a run and are available as soon as the upload finishes. Retention is configurable (default 90 days on public repositories, adjustable by organisation policy).

### How the scheduler runs the graph

The engine evaluates the \`needs\` graph: a job becomes *queued* when all of its dependencies have completed and its \`if\` condition is true. Queued jobs wait for a runner whose labels match \`runs-on\`. Concurrency is limited by your plan's concurrent job limit and by \`max-parallel\`.`,

  mistakes: [
    {
      title: "Rebuilding the application for each environment",
      explanation: "Building separately for staging and production means production runs untested bytes. Build one artefact per commit and promote it; inject configuration at deploy time.",
      wrong: { language: "yaml", code: `deploy-staging:
  steps: [ { run: "npm run build && ./deploy staging" } ]
deploy-prod:
  steps: [ { run: "npm run build && ./deploy prod" } ]  # different bytes` },
      right: { language: "yaml", code: `deploy-prod:
  needs: deploy-staging
  steps:
    - uses: actions/download-artifact@v4
      with: { name: dist }
    - run: ./deploy prod dist/   # the bytes that passed staging` },
    },
    {
      title: "A cache key that ignores the lockfile",
      explanation: "A static key such as `deps` restores the first cache ever saved forever (caches are immutable), so dependency upgrades are silently ignored or builds become inconsistent. Hash the lockfile into the key.",
      wrong: { language: "yaml", code: `key: deps` },
      right: { language: "yaml", code: `key: deps-\${{ runner.os }}-\${{ hashFiles('**/package-lock.json') }}` },
    },
    {
      title: "Using a cache to hand build output to a later job",
      explanation: "Caches are best-effort and can be evicted at any time. If the deploy job relies on a cache hit to find `dist/`, deployments fail randomly. Use artefacts or a registry.",
    },
    {
      title: "Required check behind a workflow-level path filter",
      explanation: "If a required status check's workflow is skipped by `paths`, the check never reports and the PR waits forever ('Expected — Waiting for status to be reported'). Run the workflow always and skip expensive jobs conditionally, or use a filter job that reports success when nothing relevant changed.",
    },
  ],

  bestPractices: [
    "Build once per commit and promote the identical artefact (tagged by SHA or digest) through every environment.",
    "Put cheap, high-signal checks first and run independent jobs in parallel.",
    "Key caches on the lockfile hash plus OS/toolchain version, with prefix restore keys as fallback.",
    "Use artefacts for anything a later job needs; treat caches purely as an optimisation.",
    "Find and shorten the critical path; shard the slowest suite using historical timings.",
    "Set `timeout-minutes` on every job so a hung test cannot burn runner minutes for six hours (the default limit).",
    "Use `fail-fast: false` for compatibility matrices where you need the full picture; keep fail-fast on for gating jobs.",
  ],

  interview: [
    {
      question: "What is the difference between a cache and an artefact in a CI pipeline?",
      answer: "A cache is an optimisation shared across runs, keyed by inputs such as a lockfile hash; a miss only makes the run slower. An artefact is an output of a specific run (build, reports, SBOM) that later jobs or humans depend on; it must exist for correctness. Never use a cache to transfer build outputs to a deploy job.",
      level: "beginner",
    },
    {
      question: "Why 'build once, deploy many'?",
      answer: "So the bytes in production are exactly the bytes that passed testing. Rebuilding per environment can pick up different dependency versions, base images or compiler output. Build one immutable artefact tagged with the commit SHA or image digest and inject environment-specific configuration at deploy time.",
      level: "intermediate",
    },
    {
      question: "You added four more parallel test jobs but the pipeline is not any faster. Why?",
      answer: "Wall-clock time is set by the critical path, the longest chain of dependent jobs. If the new jobs are not on that chain (for example the E2E job after build dominates), adding parallelism elsewhere changes nothing. Measure per-job durations, compute the critical path and optimise that chain, for instance by sharding the E2E suite.",
      level: "intermediate",
    },
    {
      question: "How does `include` behave in a GitHub Actions matrix?",
      answer: "For each include entry, GitHub tries to add its key/value pairs to every existing combination where doing so does not overwrite any of the original matrix values. If it cannot be added to any combination, it is added as a new combination. So include can either decorate existing jobs with extra variables or create additional jobs.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "critical-path-length",
      title: "Pipeline wall-clock time",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `pipelineDuration(jobs)` where `jobs` maps a job name to `{ minutes, needs }`. Assume unlimited runners: each job starts as soon as all jobs it needs have finished. Return the total wall-clock minutes (the finish time of the last job). An empty object returns `0`.",
      requirements: ["A job with no needs starts at 0", "A job starts at the maximum finish time of its needs", "Return the maximum finish time across all jobs", "Use memoisation so shared dependencies are computed once"],
      input: `pipelineDuration({
  build: { minutes: 4, needs: [] },
  test: { minutes: 6, needs: ["build"] },
  lint: { minutes: 1, needs: [] },
})`,
      expectedOutput: "10",
      starter: `function pipelineDuration(jobs) {
  // Sum of all durations is the serial time, not the parallel time.
  return Object.values(jobs).reduce((sum, j) => sum + j.minutes, 0);
}
`,
      hints: [
        "Write a recursive `finish(name)` = max(finish of each need) + own minutes.",
        "`Math.max(0, ...array)` handles jobs with no needs.",
        "Cache results in an object so diamonds are not recomputed, then take the max over all job names.",
      ],
      tests: [
        { description: "simple chain plus parallel job", call: `pipelineDuration({ build: { minutes: 4, needs: [] }, test: { minutes: 6, needs: ["build"] }, lint: { minutes: 1, needs: [] } })`, expected: 10 },
        { description: "empty pipeline", call: `pipelineDuration({})`, expected: 0 },
        { description: "diamond takes the slower branch", call: `pipelineDuration({ a: { minutes: 1, needs: [] }, b: { minutes: 5, needs: ["a"] }, c: { minutes: 2, needs: ["a"] }, d: { minutes: 1, needs: ["b", "c"] } })`, expected: 7 },
        { description: "independent jobs run in parallel", call: `pipelineDuration({ x: { minutes: 3, needs: [] }, y: { minutes: 8, needs: [] } })`, expected: 8, hidden: true },
      ],
      solution: `function pipelineDuration(jobs) {
  const memo = {};
  function finish(name) {
    if (memo[name] !== undefined) return memo[name];
    const start = Math.max(0, ...jobs[name].needs.map(finish));
    memo[name] = start + jobs[name].minutes;
    return memo[name];
  }
  return Math.max(0, ...Object.keys(jobs).map(finish));
}`,
      explanation: "This is the longest-path computation on a directed acyclic graph. Each job's earliest finish is its own duration plus the latest finish among its dependencies. Memoisation makes it linear in the number of edges. The overall duration is the largest finish time, which is the length of the critical path.",
    },
    {
      kind: "code",
      id: "expand-matrix",
      title: "Expand a matrix with exclude and include",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`expandMatrix(matrix)\` that returns the list of job combinations. \`matrix\` has variable keys (arrays of values) and optional \`exclude\` and \`include\` arrays.

Rules (a simplified version of GitHub's algorithm):
1. Build the cartesian product of all variable keys **in key order**, first key varying slowest.
2. Remove every combination that matches **all** key/value pairs of any \`exclude\` entry.
3. For each \`include\` entry: compare it with the combinations produced by steps 1 and 2 (not with entries appended by earlier includes), using only the keys that are original matrix variables. Merge the entry into every combination that agrees on those keys; if none agrees, append a copy of the entry as a new combination.`,
      requirements: ["Cartesian product in key order", "exclude removes fully matching combinations", "include decorates matching combinations or appends a new one", "No matrix variables (only include) returns the include entries"],
      input: `expandMatrix({ os: ["linux", "mac"], node: [22, 24], exclude: [{ os: "mac", node: 22 }] })`,
      expectedOutput: `[{ os: "linux", node: 22 }, { os: "linux", node: 24 }, { os: "mac", node: 24 }]`,
      starter: `function expandMatrix(matrix) {
  const { exclude = [], include = [], ...vars } = matrix;
  // 1. cartesian product of vars
  // 2. apply exclude
  // 3. apply include
  return [];
}
`,
      hints: [
        "Start with `[{}]` and, for each `[key, values]`, flatMap every partial combo into one combo per value.",
        "An exclude entry matches when `Object.entries(entry).every(([k, v]) => combo[k] === v)`.",
        "For include, only compare keys that exist in the original variables; if no combination matches, push a copy of the include entry. If the product is empty because there are no variables, start from an empty list, not `[{}]`.",
      ],
      tests: [
        { description: "cartesian product with exclude", call: `expandMatrix({ os: ["linux", "mac"], node: [22, 24], exclude: [{ os: "mac", node: 22 }] })`, expected: [{ os: "linux", node: 22 }, { os: "linux", node: 24 }, { os: "mac", node: 24 }] },
        { description: "include decorates a matching combination", call: `expandMatrix({ os: ["linux", "mac"], node: [24], include: [{ os: "linux", coverage: true }] })`, expected: [{ os: "linux", node: 24, coverage: true }, { os: "mac", node: 24 }] },
        { description: "include with no match is appended", call: `expandMatrix({ os: ["linux"], node: [22], include: [{ os: "windows", node: 24 }] })`, expected: [{ os: "linux", node: 22 }, { os: "windows", node: 24 }] },
        { description: "exclude by a single key removes several combos", call: `expandMatrix({ os: ["linux", "mac"], node: [20, 22], exclude: [{ node: 20 }] })`, expected: [{ os: "linux", node: 22 }, { os: "mac", node: 22 }] },
        { description: "only include entries", call: `expandMatrix({ include: [{ name: "a" }, { name: "b" }] })`, expected: [{ name: "a" }, { name: "b" }], hidden: true },
      ],
      solution: `function expandMatrix(matrix) {
  const { exclude = [], include = [], ...vars } = matrix;
  const varKeys = Object.keys(vars);
  const matches = (combo, filter) =>
    Object.entries(filter).every(([k, v]) => combo[k] === v);

  let combos = varKeys.length === 0
    ? []
    : varKeys.reduce(
        (acc, key) => acc.flatMap((c) => vars[key].map((v) => ({ ...c, [key]: v }))),
        [{}]
      );

  combos = combos.filter((c) => !exclude.some((e) => matches(c, e)));

  // Only combinations that came from the original variables can be decorated.
  const originalCount = combos.length;
  for (const entry of include) {
    const shared = Object.keys(entry).filter((k) => varKeys.includes(k));
    let merged = false;
    for (let i = 0; i < originalCount; i++) {
      if (shared.every((k) => combos[i][k] === entry[k])) {
        combos[i] = { ...combos[i], ...entry };
        merged = true;
      }
    }
    if (!merged) combos.push({ ...entry });
  }
  return combos;
}`,
      explanation: "The reduce builds the product one variable at a time, which naturally makes the first key vary slowest. Exclusion is a filter using partial matching, so `{ node: 20 }` removes every Node 20 job. Include compares only the keys that belong to the original matrix: if they agree, the extra keys decorate the combination; if nothing agrees, the entry becomes a new job. GitHub's real algorithm adds one subtlety: include values are never allowed to overwrite original matrix values, but values added by earlier includes can be overwritten.",
    },
    {
      kind: "self-check",
      id: "design-pipeline-yaml",
      title: "Restructure a slow serial pipeline",
      difficulty: "medium",
      language: "yaml",
      prompt: "A single job runs: `npm ci` (3 min), lint (1 min), build (4 min), unit tests (6 min), E2E tests (16 min) and `./deploy.sh staging` (2 min): 32 minutes serially. Rewrite it as a GitHub Actions workflow with separate jobs that shortens wall-clock time, builds once, and only deploys from `main` when everything passes.",
      requirements: ["Separate jobs connected with needs", "Build output passed via artefact", "E2E sharded", "Deploy gated on main and all checks"],
      starter: `name: ci
on: [push]
jobs:
  everything:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm ci
      - run: npm run lint
      - run: npm run build
      - run: npm test
      - run: npm run e2e
      - run: ./deploy.sh staging`,
      hints: [
        "Lint and build do not depend on each other.",
        "E2E dominates: split it with a matrix of shard numbers.",
        "Use `if: github.ref == 'refs/heads/main'` on the deploy job.",
      ],
      checklist: [
        "`lint` and `build` are separate jobs that can run in parallel",
        "`build` uploads `dist/` with `actions/upload-artifact`; test and deploy jobs download it instead of rebuilding",
        "E2E uses a matrix (for example `shard: [1, 2, 3, 4]`) and passes the shard to the test runner",
        "Dependency installation uses a cache keyed on the lockfile (`cache: npm` or `actions/cache` with `hashFiles`)",
        "`deploy` has `needs` on every verification job and `if: github.ref == 'refs/heads/main'`",
        "Every job sets `timeout-minutes`",
      ],
      solution: `name: ci
on: [push]
jobs:
  lint:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 24, cache: npm }
      - run: npm ci && npm run lint
  build:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 24, cache: npm }
      - run: npm ci && npm run build
      - uses: actions/upload-artifact@v4
        with: { name: dist, path: dist/ }
  unit:
    needs: build
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 24, cache: npm }
      - run: npm ci && npm test
  e2e:
    needs: build
    runs-on: ubuntu-latest
    timeout-minutes: 15
    strategy:
      matrix: { shard: [1, 2, 3, 4] }
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 24, cache: npm }
      - uses: actions/download-artifact@v4
        with: { name: dist, path: dist/ }
      - run: npm ci && npx playwright test --shard=\${{ matrix.shard }}/4
  deploy:
    needs: [lint, unit, e2e]
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v4
      - uses: actions/download-artifact@v4
        with: { name: dist, path: dist/ }
      - run: ./deploy.sh staging`,
      explanation: "The critical path becomes build (about 4 min plus a cached install) → one E2E shard (about 4 min plus install) → deploy (2 min): roughly 12 to 14 minutes instead of 32. The deploy uses the exact `dist/` that the tests ran against, and runs only on `main` after every check passes.",
    },
  ],

  quiz: [
    {
      id: "q-critical-path",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Jobs: `build` 5 min; `unit` 4 min and `e2e` 10 min both need `build`; `deploy` 1 min needs both. What is the wall-clock time with unlimited runners?",
      options: ["10 min", "15 min", "16 min", "20 min"],
      answer: 2,
      explanation: "Critical path: build (5) → e2e (10) → deploy (1) = 16 minutes. `unit` runs alongside `e2e` and is not on the critical path.",
    },
    {
      id: "q-cache-key",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "What is wrong with this cache configuration?",
      code: { language: "yaml", code: `- uses: actions/cache@v4
  with:
    path: ~/.npm
    key: npm-\${{ github.sha }}` },
      options: ["Nothing", "The key changes on every commit, so the cache never hits on later commits", "`~/.npm` cannot be cached", "The key must be a constant"],
      answer: 1,
      optionNotes: ["The cache would be saved every run and almost never restored.", null, "Caching the npm download directory is the recommended approach.", "A constant key never updates when dependencies change, because caches are immutable."],
      explanation: "Keys should change exactly when the cached content should change: hash the lockfile (`hashFiles('**/package-lock.json')`), not the commit SHA.",
    },
    {
      id: "q-artifact-vs-cache",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "It is safe to pass the compiled `dist/` folder from the build job to the deploy job using `actions/cache`.",
      answer: false,
      explanation: "Caches can be evicted or miss; artefacts are tied to the run and guaranteed to exist for later jobs. Use `upload-artifact`/`download-artifact` (or a registry).",
    },
    {
      id: "q-matrix-count",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "How many jobs does this matrix create?",
      code: { language: "yaml", code: `matrix:
  os: [ubuntu-latest, windows-latest]
  node: [20, 22, 24]
  exclude:
    - os: windows-latest
      node: 20
  include:
    - os: ubuntu-latest
      node: 24
      experimental: true` },
      options: ["5", "6", "7", "4"],
      answer: 0,
      explanation: "2 × 3 = 6, minus 1 excluded = 5. The include matches the existing ubuntu/24 combination and only adds `experimental: true` to it, so no new job is created.",
    },
    {
      id: "q-build-once",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which practices follow 'build once, deploy many'? (Select all that apply)",
      options: [
        "Tag the image with the commit SHA and deploy that tag to staging, then production",
        "Run `npm run build` again in the production deploy job",
        "Inject environment-specific settings through environment variables at deploy time",
        "Deploy by image digest (`app@sha256:...`)",
      ],
      answers: [0, 2, 3],
      explanation: "The artefact is built once and promoted unchanged; only configuration differs between environments. Rebuilding in the deploy job breaks the guarantee.",
    },
    {
      id: "q-fail-fast",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which `strategy` key, when set to `false`, lets all matrix jobs finish even if one fails?",
      accepted: ["fail-fast", "strategy.fail-fast"],
      explanation: "`fail-fast` defaults to `true`, which cancels the remaining matrix jobs after the first failure.",
    },
  ],

  recap: [
    "Design pipelines as a graph: cheap gates first, build once, fan out tests, fan in to deploy.",
    "Promote one immutable artefact (SHA tag or digest) through every environment.",
    "Cache keys must include what changes the content (lockfile hash, OS); restore keys give partial hits.",
    "Caches speed things up; artefacts carry results. Never rely on a cache for correctness.",
    "Wall-clock time equals the critical path; shard the slowest job on it.",
    "Matrices multiply jobs; use exclude/include, fail-fast and max-parallel deliberately.",
  ],

  flashcards: [
    { id: "fc-critical-path", kind: "definition", front: "Critical path of a pipeline", back: "The longest-duration chain of dependent jobs; it sets the minimum wall-clock time." },
    { id: "fc-cache-key", kind: "syntax", front: "A good npm cache key in GitHub Actions", back: "`npm-\${{ runner.os }}-\${{ hashFiles('**/package-lock.json') }}` with restore key `npm-\${{ runner.os }}-`." },
    { id: "fc-artifact", kind: "concept", front: "Cache vs artefact", back: "Cache: optional speed-up shared across runs. Artefact: required output of one run, passed to later jobs or kept for humans." },
    { id: "fc-build-once", kind: "concept", front: "Build once, deploy many", back: "Build a single immutable artefact per commit and promote it unchanged; vary only configuration per environment." },
    { id: "fc-fail-fast", kind: "syntax", front: "Default value of `strategy.fail-fast`", back: "`true`: one failing matrix job cancels the others." },
  ],

  references: [
    { label: "GitHub Docs: Caching dependencies", url: "https://docs.github.com/en/actions/writing-workflows/choosing-what-your-workflow-does/caching-dependencies-to-speed-up-workflows" },
    { label: "GitHub Docs: Storing workflow data as artifacts", url: "https://docs.github.com/en/actions/writing-workflows/choosing-what-your-workflow-does/storing-and-sharing-data-from-a-workflow" },
    { label: "GitHub Docs: Running variations of jobs (matrix)", url: "https://docs.github.com/en/actions/writing-workflows/choosing-what-your-workflow-does/running-variations-of-jobs-in-a-workflow" },
    { label: "Martin Fowler: Deployment Pipeline", url: "https://martinfowler.com/bliki/DeploymentPipeline.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                     */
/* -------------------------------------------------------------------------- */

const ciFoundations: Module = {
  slug: "ci-foundations",
  title: "CI Foundations and Pipeline Design",
  level: "beginner",
  introduction: "This module explains what continuous integration really is (a practice, not a tool), why small and frequent integration beats long-lived branches, and how to design a pipeline that gives fast, trustworthy feedback: stages, caching, artefacts, parallelism and matrix builds.",
  objectives: [
    "Explain CI, continuous delivery and continuous deployment",
    "Apply trunk-based development and the test pyramid to keep feedback fast",
    "Detect and manage flaky tests",
    "Design a pipeline graph with caching, artefacts, sharding and matrices",
    "Reason about wall-clock time using the critical path",
  ],
  lessons: [ciPrinciples, pipelineDesign],
  quiz: [
    {
      id: "m1-trunk",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "In trunk-based development, how long should feature branches typically live?",
      options: ["Until the feature is complete, however long that takes", "At most a day or two", "One sprint", "Branches are forbidden"],
      answer: 1,
      explanation: "Short-lived branches (hours to a couple of days) keep divergence small. Incomplete work is hidden behind feature flags or branch by abstraction.",
    },
    {
      id: "m1-flaky-scenario",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A test fails about once in 30 runs on unchanged code and developers routinely press 're-run'. What is the best next step?",
      options: ["Add an automatic retry and move on", "Quarantine it in a non-blocking job, assign an owner and fix the root cause", "Delete the test immediately", "Increase the runner size"],
      answer: 1,
      explanation: "Quarantine restores trust in the required checks while keeping the signal; the root cause (often a race or shared state) still gets fixed. Silent retries hide the problem.",
    },
    {
      id: "m1-promote",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Building a separate artefact for production from the same commit is equivalent to promoting the tested artefact.",
      answer: false,
      explanation: "A rebuild can pick up different dependencies, base images or compiler output. Only promoting the same artefact guarantees production runs what was tested.",
    },
    {
      id: "m1-shard",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "Pipeline: build 3 min → {unit 4 min, e2e 20 min} → deploy 1 min. You can shard one suite into 4 equal parts (plus 1 min overhead per shard). Which change gives the biggest improvement?",
      options: ["Shard unit tests", "Shard e2e tests", "Shard both equally", "Neither: parallelism never helps"],
      answer: 1,
      explanation: "E2E is on the critical path: 3 + 20 + 1 = 24 min. Sharding it gives 3 + (5 + 1) + 1 = 10 min. Sharding unit tests changes nothing because unit is not on the critical path.",
    },
    {
      id: "m1-pyramid-text",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "What is the name for a test suite dominated by slow end-to-end tests with few unit tests (the inverted pyramid)? (three words, hyphens optional)",
      accepted: ["ice cream cone", "ice-cream cone", "icecream cone"],
      explanation: "The 'ice-cream cone' anti-pattern makes pipelines slow, flaky and expensive.",
    },
  ],
  assignment: {
    title: "Design and measure a pipeline for an existing project",
    brief: "Take a small project you own (or a sample Node.js API) and build a CI workflow that follows the principles of this module. Measure the pipeline before and after your changes.",
    requirements: [
      "Record the baseline: total wall-clock time and per-step durations of a single serial job",
      "Split the pipeline into parallel jobs with a single build job that uploads an artefact",
      "Add dependency caching keyed on the lockfile hash",
      "Shard the slowest test suite across at least two runners",
      "Protect `main` with required checks for the new jobs",
    ],
    acceptanceCriteria: [
      "Pipeline wall-clock time is measurably lower than the baseline and you can name the critical path",
      "The deploy (or package) job uses the downloaded artefact, not a rebuild",
      "A second run with an unchanged lockfile shows a cache hit in the logs",
      "Opening a PR that breaks a unit test blocks the merge button",
    ],
    stretchGoals: [
      "Add a test matrix across two runtime versions with `fail-fast: false`",
      "Export JUnit reports as artefacts and write a script that lists flaky tests from the last 20 runs",
    ],
  },
  summary: [
    "CI is frequent integration into trunk, verified automatically; delivery and deployment build on it.",
    "Fast, trustworthy feedback depends on the test pyramid, fail-fast ordering and fixing flaky tests.",
    "Pipelines are graphs: build once, fan out, fan in, promote the same artefact.",
    "Caches are optional speed-ups; artefacts are required outputs.",
    "The critical path determines wall-clock time; matrices multiply jobs.",
  ],
};

export default ciFoundations;
