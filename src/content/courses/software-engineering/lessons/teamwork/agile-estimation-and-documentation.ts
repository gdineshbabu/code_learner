import type { Lesson } from "@/types/content";

const agileEstimationAndDocumentation: Lesson = {
  slug: "agile-estimation-and-documentation",
  title: "Agile Delivery, Estimation and Documentation",
  level: "intermediate",
  minutes: 50,
  summary: "How teams plan and deliver iteratively with Scrum and Kanban, write user stories with testable acceptance criteria, estimate with ranges instead of promises, and keep the right documentation (READMEs, ADRs, API docs, runbooks) close to the code.",
  objectives: [
    "Explain the Agile Manifesto values and how Scrum and Kanban put them into practice",
    "Write user stories with acceptance criteria in Given/When/Then form",
    "Estimate with story points, t-shirt sizes and three-point (PERT) estimates and communicate uncertainty as ranges",
    "Recognise velocity anti-patterns and forecast from historical throughput",
    "Choose the right kind of documentation and keep it current with docs-as-code and ADRs",
  ],
  keyConcepts: ["Agile Manifesto", "Scrum", "Kanban", "WIP limit", "User story", "Acceptance criteria", "Story points", "Planning poker", "PERT", "Velocity", "#NoEstimates", "README", "ADR", "Runbook", "Docs as code", "C4 model"],

  what: `**Agile** is a family of ways of working that deliver software in small increments, get feedback early, and adapt the plan as you learn, instead of fixing all requirements up front. **Scrum** and **Kanban** are the two most common frameworks: Scrum organises work in fixed-length sprints with defined roles and events; Kanban manages a continuous flow of work with explicit limits on work in progress.

Around these frameworks sit three everyday team skills covered in this lesson: **describing work** (user stories and acceptance criteria), **estimating** it honestly (relative sizing and ranges, not single-number promises), and **documenting** decisions and systems so the knowledge outlives any one person (READMEs, Architecture Decision Records, API docs, runbooks).`,

  why: `Software projects fail far more often from unclear requirements, overcommitment and lost knowledge than from hard algorithms. A plan written six months up front is wrong by the time it ships; a stakeholder who hears "two weeks" treats it as a commitment even if it was a guess; and a system whose only documentation lives in one engineer's head stops when that engineer goes on holiday.

Iterative delivery reduces the cost of being wrong, acceptance criteria turn vague wishes into testable behaviour, range-based estimates let the business make trade-offs with realistic expectations, and lightweight documentation (written alongside the code and reviewed in the same PRs) keeps onboarding, incidents and future decisions fast.`,

  how: `The loop most teams run:

1. A **product backlog** holds ordered items, typically written as user stories with acceptance criteria. The Product Owner (or product manager) keeps it ordered by value.
2. The team **refines** upcoming items: splits large ones, clarifies criteria, and sizes them relatively (story points or t-shirt sizes), often with planning poker.
3. Work flows either in **sprints** (Scrum: plan a sprint goal, daily scrum, sprint review, retrospective) or **continuously** (Kanban: pull the next item when capacity frees up, respecting WIP limits).
4. Historical data (velocity or throughput and cycle time) feeds **forecasts** expressed as ranges.
5. Decisions and system knowledge are captured as **docs in the repository**: README for getting started, ADRs for significant decisions, generated API references, and runbooks for operations; they change through the same PR process as the code.`,

  subtopics: [
    {
      title: "The Agile Manifesto",
      body: `The [Manifesto for Agile Software Development](https://agilemanifesto.org/) (2001) states four values:

- **Individuals and interactions** over processes and tools
- **Working software** over comprehensive documentation
- **Customer collaboration** over contract negotiation
- **Responding to change** over following a plan

"While there is value in the items on the right, we value the items on the left more." It does *not* say "no documentation" or "no plan"; it says what wins when they conflict. Twelve principles follow, including delivering working software frequently, welcoming changing requirements, sustainable pace, and regular reflection to improve. Agile is a mindset; Scrum and Kanban are concrete frameworks for it.`,
    },
    {
      title: "Scrum: roles, events and artifacts",
      body: `The [Scrum Guide](https://scrumguides.org/) (2020 edition) defines a small framework:

| Category | Elements |
|---|---|
| **Accountabilities** | Product Owner (maximises value, orders the Product Backlog), Scrum Master (coaches the team and removes impediments), Developers (build the increment); together one Scrum Team, typically 10 or fewer people |
| **Events** | The Sprint (fixed length, one month or less, commonly two weeks), Sprint Planning, Daily Scrum (15 minutes), Sprint Review (inspect the increment with stakeholders), Sprint Retrospective (improve how the team works) |
| **Artifacts** | Product Backlog (with the Product Goal), Sprint Backlog (with the Sprint Goal), Increment (with the Definition of Done) |

The **Definition of Done** is a shared quality bar (reviewed, tested, deployed to staging, documented...) that every increment must meet, so "done" means the same thing to everyone. Note that story points and velocity are *not* part of the Scrum Guide; they are common complementary practices.`,
    },
    {
      title: "Kanban: visualise flow and limit work in progress",
      body: `Kanban (from Toyota's production system, adapted to knowledge work by David J. Anderson) has no sprints or prescribed roles. Its core practices are: **visualise the workflow** on a board (columns such as Ready → In progress → Review → Done), **limit work in progress** (WIP) per column, **manage flow**, make policies explicit, and improve continuously.

WIP limits are the key idea. By Little's Law, *average cycle time = average WIP / average throughput*: with the same throughput, halving WIP halves the time each item takes. Limits also expose bottlenecks: when Review is full, developers stop starting new work and help review. Kanban metrics are **cycle time** (start to done), **throughput** (items finished per week) and **cumulative flow**.

Scrum suits teams that benefit from a regular cadence and planning boundary; Kanban suits interrupt-driven or operations work. Many teams blend them ("Scrumban").`,
    },
    {
      title: "User stories and acceptance criteria",
      body: `A **user story** describes a need from the user's perspective: *"As a <role>, I want <capability> so that <benefit>."* It is a placeholder for a conversation, not a specification. Good stories follow **INVEST**: Independent, Negotiable, Valuable, Estimable, Small, Testable.

**Acceptance criteria** make a story testable. The Given/When/Then format (from Behaviour-Driven Development) states preconditions, an action and the observable outcome, and maps directly onto automated tests (Module 4):

\`\`\`text
Story: As a shopper, I want to apply a coupon code so that I pay the discounted price.

Scenario: valid percentage coupon
  Given a cart totalling 50.00
  And an active coupon "SPRING10" for 10% off
  When I apply "SPRING10"
  Then the total is 45.00
  And the coupon is shown in the order summary

Scenario: expired coupon
  Given a coupon "WINTER5" that expired yesterday
  When I apply "WINTER5"
  Then I see "This coupon has expired"
  And the total is unchanged
\`\`\`

Split big stories **vertically** (a thin slice through UI, API and database that delivers value) rather than horizontally ("backend story", "frontend story").`,
    },
    {
      title: "Estimation techniques",
      body: `Humans are poor at absolute estimates but decent at **relative** ones ("this is about twice that"). Common techniques:

- **Story points**: a relative unit combining effort, complexity and uncertainty, usually on a Fibonacci-like scale (1, 2, 3, 5, 8, 13). The gaps grow because uncertainty grows with size; anything above 13 should be split.
- **T-shirt sizes** (XS-XL): coarse sizing for roadmaps and early backlog grooming.
- **Planning poker**: everyone reveals a card simultaneously (avoiding anchoring on the first voice); the highest and lowest estimators explain their reasoning, then the team re-votes. The discussion, which surfaces hidden work, is worth more than the number.
- **Three-point (PERT) estimates**: give optimistic (O), most likely (M) and pessimistic (P) durations. Expected value E = (O + 4M + P) / 6, standard deviation ≈ (P - O) / 6. For several independent tasks, add the expectations and add the *variances* (not the standard deviations).
- **#NoEstimates**: a movement arguing that if work is sliced into similarly small items, *counting* items and measuring throughput forecasts as well as estimating them, with less effort.`,
    },
    {
      title: "Velocity, forecasting and their pitfalls",
      body: `**Velocity** is the number of story points a team completes per sprint. It is a *planning* tool for that team only. Common pitfalls:

- **Comparing teams' velocity**: points are relative to each team, so comparisons are meaningless.
- **Using velocity as a performance target**: by Goodhart's law ("when a measure becomes a target, it ceases to be a good measure"), teams inflate estimates and velocity "rises" with no extra value delivered.
- **Treating a forecast as a commitment**: a forecast from an average is a 50% guess. Give a **range** using the slowest and fastest recent sprints, or run a Monte Carlo simulation over historical throughput to state "85% likely by date X".
- **Counting partially done work**: only work meeting the Definition of Done counts.

Communicate estimates with their uncertainty: "between 3 and 5 sprints, most likely 4", and re-forecast as you learn (the cone of uncertainty narrows as the project progresses).`,
    },
    {
      title: "Documentation that stays useful",
      body: `Different readers need different documents. The [Diátaxis](https://diataxis.fr/) framework separates **tutorials** (learning), **how-to guides** (tasks), **reference** (facts, e.g. API docs) and **explanation** (why). Essentials for most projects:

- **README**: what the project is, how to install, run, test and deploy it, and where to find more. The first thing a new teammate reads.
- **ADRs (Architecture Decision Records)**: short Markdown files (Michael Nygard's template: Title, Status, Context, Decision, Consequences) recording *why* a significant decision was made. Numbered, immutable once accepted; a new ADR supersedes an old one.
- **API docs**: generated from the source of truth (OpenAPI for REST, GraphQL schema, TSDoc/JSDoc for libraries) so they cannot drift.
- **Runbooks**: step-by-step procedures for operating the system and responding to alerts ("disk usage > 90%: do X, check Y, escalate to Z").
- **Architecture diagrams**: the **C4 model** describes software at four zoom levels: System Context, Containers (apps, databases), Components and Code. Most teams only need the first two. Diagrams-as-code (Mermaid, Structurizr) live in the repo.

**Docs as code** means documentation is stored in the repository as plain text, reviewed in PRs, linted and published by CI, so updating docs is part of the Definition of Done for a change.`,
      code: {
        language: "text",
        code: `docs/adr/0007-use-postgresql-for-orders.md

# 7. Use PostgreSQL for the orders service

Status: Accepted (2026-03-14). Supersedes ADR 3.

## Context
Orders need multi-row transactions (order + items + stock) and ad-hoc
reporting queries. The current document store requires application-level
compensation logic that caused two incidents this quarter.

## Decision
Store orders in PostgreSQL 17 using the existing managed cluster.

## Consequences
+ ACID transactions and SQL reporting; one less bespoke consistency mechanism.
- Schema migrations are now required (we will use the existing migration tool).
- Data must be migrated from the document store (one-off job, see runbook).`,
      },
    },
  ],

  syntax: {
    body: "Templates for the three artefacts you will write most often.",
    code: {
      language: "text",
      code: `USER STORY
As a <role>, I want <capability> so that <benefit>.
Acceptance criteria:
  Given <context>  When <action>  Then <observable outcome>

THREE-POINT ESTIMATE
E  = (O + 4M + P) / 6
SD = (P - O) / 6          total SD = sqrt(sum of SD²)

ADR (Nygard)
# <number>. <title>
Status: Proposed | Accepted | Superseded by ADR n
## Context      ## Decision      ## Consequences`,
    },
  },

  examples: [
    {
      id: "pert-estimate",
      title: "Three-point (PERT) estimate for a feature",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const tasks = [
  { name: "API endpoint", o: 2, m: 4, p: 12 },
  { name: "UI form", o: 1, m: 2, p: 3 },
  { name: "Payment integration", o: 3, m: 5, p: 13 },
];

const round1 = (n) => Math.round(n * 10) / 10;

let expected = 0;
let variance = 0;
for (const t of tasks) {
  const e = (t.o + 4 * t.m + t.p) / 6;
  const sd = (t.p - t.o) / 6;
  expected += e;
  variance += sd * sd; // variances add, standard deviations do not
  console.log(t.name + ": " + round1(e) + " days");
}

const sd = Math.sqrt(variance);
console.log("expected:", round1(expected), "days, sd:", round1(sd));
console.log("~95% range:", round1(expected - 2 * sd), "to", round1(expected + 2 * sd), "days");`,
      expectedOutput: `API endpoint: 5 days
UI form: 2 days
Payment integration: 6 days
expected: 13 days, sd: 2.4
~95% range: 8.2 to 17.8 days`,
      explanation: "Note how the most likely values add up to only 11 days, but the expected total is 13: pessimistic tails pull the expectation up, which is why single \"most likely\" estimates are systematically optimistic. Reporting \"13 days, very likely between 8 and 18\" gives stakeholders an honest picture. The ±2 SD range assumes roughly normal, independent tasks, which is an approximation.",
    },
    {
      id: "velocity-forecast",
      title: "Forecasting a range from past velocity",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function forecastSprints(remainingPoints, velocities) {
  const avg = velocities.reduce((a, b) => a + b, 0) / velocities.length;
  return {
    optimistic: Math.ceil(remainingPoints / Math.max(...velocities)),
    likely: Math.ceil(remainingPoints / avg),
    pessimistic: Math.ceil(remainingPoints / Math.min(...velocities)),
  };
}

const lastSprints = [21, 34, 25, 28];
console.log(forecastSprints(120, lastSprints));

// A "commitment" based on the best sprint ignores most of the history:
console.log("best-case promise:", Math.ceil(120 / 34), "sprints");`,
      expectedOutput: `{ optimistic: 4, likely: 5, pessimistic: 6 }
best-case promise: 4 sprints`,
      explanation: "Using the fastest, average and slowest recent sprints turns one number into a range: \"4 to 6 sprints, most likely 5\". Promising 4 would be correct only if every sprint matched the team's best. Re-run the forecast every sprint as velocity data and remaining scope change.",
    },
    {
      id: "wip-cycle-time",
      title: "Little's Law: why WIP limits shorten cycle time",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Average cycle time = average WIP / average throughput (Little's Law)
function cycleTimeDays(wip, throughputPerWeek) {
  return (wip / throughputPerWeek) * 5; // 5 working days per week
}

const throughput = 10; // items finished per week, the same in both cases
console.log("WIP 20 ->", cycleTimeDays(20, throughput), "days per item");
console.log("WIP 8  ->", cycleTimeDays(8, throughput), "days per item");

// A simple board policy check
const board = { ready: 6, inProgress: 5, review: 4, done: 31 };
const limits = { inProgress: 4, review: 3 };
const violations = Object.entries(limits)
  .filter(([col, limit]) => board[col] > limit)
  .map(([col, limit]) => col + " " + board[col] + "/" + limit);
console.log(violations);`,
      expectedOutput: `WIP 20 -> 10 days per item
WIP 8  -> 4 days per item
[ 'inProgress 5/4', 'review 4/3' ]`,
      explanation: "With throughput unchanged, more items in progress simply means each one waits longer. Lowering WIP from 20 to 8 cuts average cycle time from 10 to 4 days without anyone working faster. The board check shows how a team makes the WIP policy explicit; when Review exceeds its limit, people swarm on reviews instead of starting new items.",
    },
    {
      id: "acceptance-tests",
      title: "Real-world: acceptance criteria become executable checks",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// The story's Given/When/Then scenarios, encoded as data-driven checks.
function applyCoupon(total, coupon, today) {
  if (coupon.expires < today) return { total, error: "This coupon has expired" };
  return { total: Math.round(total * (100 - coupon.percent)) / 100, error: null };
}

const scenarios = [
  {
    name: "valid percentage coupon",
    given: { total: 50, coupon: { code: "SPRING10", percent: 10, expires: "2026-12-31" } },
    when: "2026-06-01",
    then: { total: 45, error: null },
  },
  {
    name: "expired coupon",
    given: { total: 50, coupon: { code: "WINTER5", percent: 5, expires: "2026-02-28" } },
    when: "2026-06-01",
    then: { total: 50, error: "This coupon has expired" },
  },
];

for (const s of scenarios) {
  const result = applyCoupon(s.given.total, s.given.coupon, s.when);
  const pass = JSON.stringify(result) === JSON.stringify(s.then);
  console.log((pass ? "PASS " : "FAIL ") + s.name, result);
}`,
      expectedOutput: `PASS valid percentage coupon { total: 45, error: null }
PASS expired coupon { total: 50, error: 'This coupon has expired' }`,
      explanation: "Well-written acceptance criteria are already test cases: each Given/When/Then maps onto arrange/act/assert. Tools like Cucumber run Gherkin text directly; most teams simply translate scenarios into unit or integration tests. ISO date strings compare correctly as strings, which keeps the example deterministic.",
    },
  ],

  internals: `### Why estimates go wrong, and how the techniques compensate

- **Skewed distributions.** Task durations are right-skewed: a task can finish at most a little early but can run several times late. The mean is therefore larger than the mode ("most likely"), and summing most-likely values systematically underestimates totals. PERT's weighting (O + 4M + P) / 6 approximates the mean of a Beta distribution to correct for this.
- **Variance adds, not standard deviation.** For independent tasks, Var(total) = Σ Var(task). Summing standard deviations would overstate total uncertainty; ignoring it understates it. In reality tasks are correlated (the same unknowns affect several), so real ranges are wider still.
- **Anchoring and the planning fallacy.** People anchor on the first number they hear and imagine best-case scenarios for their own work. Planning poker's simultaneous reveal removes the anchor; reference-class forecasting (looking at how long similar past work took) counters the planning fallacy.
- **Queues dominate lead time.** In most teams an item spends far more time waiting (for review, QA, deployment) than being worked on; "flow efficiency" is often below 20%. Little's Law explains why limiting WIP, not working harder, shortens lead time.
- **Documentation decay.** Docs drift whenever they live apart from the code. Keeping them in the repo means a PR diff shows when code changed but docs did not, CI can check links and generated references, and \`CODEOWNERS\` can require doc owners' review.`,

  mistakes: [
    {
      title: "Treating estimates as commitments",
      explanation: "A single number given in refinement becomes a deadline in a stakeholder's head. Communicate ranges with confidence levels and re-forecast regularly.",
      wrong: { language: "text", code: `"The search feature will take 2 weeks."` },
      right: { language: "text", code: `"Most likely 2 weeks; 85% confident within 3. The unknown is the\nrelevance tuning; we will know more after the spike on Thursday."` },
    },
    {
      title: "Using velocity as a productivity target",
      explanation: "Rewarding higher velocity inflates points (Goodhart's law) and destroys the metric's value for planning. Measure outcomes (delivered value, lead time, change failure rate) instead, and never compare velocity across teams.",
    },
    {
      title: "Acceptance criteria that cannot be tested",
      explanation: "Criteria such as \"the page should be fast\" or \"search works well\" cannot be verified. State observable, measurable outcomes.",
      wrong: { language: "text", code: `- Search should be fast and relevant` },
      right: { language: "text", code: `Given 100k products\nWhen I search "red shoes"\nThen results appear within 300 ms (p95)\nAnd products whose title contains both words rank first` },
    },
    {
      title: "Splitting stories horizontally",
      explanation: "\"Build the database tables\", \"build the API\", \"build the UI\" deliver no value until all three are done and hide integration risk until the end. Slice vertically: a minimal end-to-end path first, then enrich it.",
    },
    {
      title: "Documentation outside the repository that nobody updates",
      explanation: "A wiki page last edited two years ago is worse than none: it is confidently wrong. Keep READMEs, ADRs and runbooks next to the code, update them in the same PR, and generate API references from source.",
    },
  ],

  bestPractices: [
    "Deliver in small vertical slices and get feedback from real users each iteration.",
    "Write acceptance criteria as observable Given/When/Then scenarios and turn them into automated tests.",
    "Estimate relatively (points or sizes), discuss the outliers, and split anything too large to estimate confidently.",
    "Communicate forecasts as ranges with confidence, based on historical velocity or throughput, and update them as you learn.",
    "Limit work in progress; finish and review before starting new work.",
    "Keep a README that gets a new teammate running in under an hour, and record significant decisions as ADRs.",
    "Treat docs as code: in the repo, reviewed in PRs, generated where possible, part of the Definition of Done.",
  ],

  interview: [
    {
      question: "What are story points, and why not estimate in hours?",
      answer: "Story points are a relative measure of size combining effort, complexity and uncertainty, calibrated against reference stories the team knows. People are better at relative than absolute estimates, points do not depend on who does the work, and they avoid the false precision of hours. Their only legitimate use is the team's own planning via velocity: they are not comparable across teams and should not be a performance metric. Some teams skip them entirely and count similarly sized items instead (#NoEstimates).",
      level: "beginner",
    },
    {
      question: "Your manager asks when a feature will be done. How do you answer?",
      answer: "With a range and a confidence level rather than a single date, based on data: break the work down, use the team's historical velocity or throughput (fastest/average/slowest sprints, or a Monte Carlo forecast), and call out the main risks and assumptions. Then agree when we will re-forecast, for example after a technical spike, and offer scope options (what could ship by the earlier date).",
      level: "intermediate",
    },
    {
      question: "Compare Scrum and Kanban.",
      answer: "Scrum uses fixed-length sprints with a Sprint Goal, defined accountabilities (Product Owner, Scrum Master, Developers) and events (planning, daily scrum, review, retrospective); scope is planned per sprint. Kanban has no iterations or prescribed roles: it visualises the workflow, limits work in progress per stage and optimises continuous flow, measured with cycle time and throughput. Scrum suits product teams needing a planning cadence; Kanban suits interrupt-driven or operational work. Both share inspect-and-adapt.",
      level: "intermediate",
    },
    {
      question: "What is an ADR and when would you write one?",
      answer: "An Architecture Decision Record is a short, numbered document in the repository capturing a significant decision: its context, the decision, and its consequences (including the downsides accepted). Write one when a decision is hard to reverse or will puzzle future developers: choosing a database, an API style, an authentication approach, a module boundary. ADRs are immutable once accepted; changing your mind means writing a new ADR that supersedes the old one, which preserves the history of reasoning.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "pert-total",
      title: "Three-point estimate for a whole feature",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`pert(tasks)\` where each task is \`{ o, m, p }\` (optimistic, most likely, pessimistic, in days). Return \`{ expected, sd, high }\` where:

- \`expected\` is the sum of each task's (o + 4m + p) / 6,
- \`sd\` is the square root of the sum of each task's variance ((p - o) / 6)²,
- \`high\` is \`expected + 2 * sd\` (a roughly 95% upper bound).

Round all three to one decimal place (\`Math.round(x * 10) / 10\`) **at the end** only. Return \`{ expected: 0, sd: 0, high: 0 }\` for an empty list.`,
      requirements: ["Sum variances, not standard deviations", "Round only the final values", "Handle an empty list"],
      input: "pert([{ o: 2, m: 4, p: 12 }, { o: 1, m: 2, p: 3 }])",
      expectedOutput: "{ expected: 7, sd: 1.7, high: 10.4 }",
      starter: `function pert(tasks) {
  let expected = 0;
  let sd = 0;
  for (const t of tasks) {
    expected += t.m;
    sd += (t.p - t.o) / 6;
  }
  return { expected, sd, high: expected + 2 * sd };
}
`,
      hints: [
        "The starter uses the most likely value and adds standard deviations; both are the classic mistakes.",
        "Accumulate `variance += ((p - o) / 6) ** 2`, then `sd = Math.sqrt(variance)`.",
        "Compute `high` from the unrounded values, then round all three.",
      ],
      tests: [
        { description: "two tasks", call: "pert([{ o: 2, m: 4, p: 12 }, { o: 1, m: 2, p: 3 }])", expected: { expected: 7, sd: 1.7, high: 10.4 } },
        { description: "three tasks", call: "pert([{ o: 2, m: 4, p: 12 }, { o: 1, m: 2, p: 3 }, { o: 3, m: 5, p: 13 }])", expected: { expected: 13, sd: 2.4, high: 17.8 } },
        { description: "certain task", call: "pert([{ o: 3, m: 3, p: 3 }])", expected: { expected: 3, sd: 0, high: 3 } },
        { description: "empty list", call: "pert([])", expected: { expected: 0, sd: 0, high: 0 }, hidden: true },
      ],
      solution: `function pert(tasks) {
  let expected = 0;
  let variance = 0;
  for (const { o, m, p } of tasks) {
    expected += (o + 4 * m + p) / 6;
    variance += ((p - o) / 6) ** 2;
  }
  const sd = Math.sqrt(variance);
  const round1 = (n) => Math.round(n * 10) / 10;
  return { expected: round1(expected), sd: round1(sd), high: round1(expected + 2 * sd) };
}`,
      explanation: "For independent tasks the variances add, so the total standard deviation grows with the square root of the number of tasks rather than linearly. Rounding only at the end avoids accumulating rounding errors. The expected total (7) is larger than the sum of most likely values (6) because pessimistic tails are long.",
    },
    {
      kind: "code",
      id: "forecast-range",
      title: "Forecast delivery as a range",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`forecast(remaining, velocities)\` returning a string like \`"4-6 sprints (most likely 5)"\`.

- best = ceil(remaining / highest velocity)
- worst = ceil(remaining / lowest velocity)
- likely = ceil(remaining / average velocity)

If best equals worst, return \`"N sprints"\`. If \`velocities\` is empty, return \`"no data"\`.`,
      requirements: ["Use ceil for every value", "Collapse equal bounds", "Handle missing data"],
      input: "forecast(120, [21, 34, 25, 28])",
      expectedOutput: `"4-6 sprints (most likely 5)"`,
      starter: `function forecast(remaining, velocities) {
  const avg = velocities.reduce((a, b) => a + b, 0) / velocities.length;
  return Math.round(remaining / avg) + " sprints";
}
`,
      hints: ["`Math.max(...velocities)` and `Math.min(...velocities)` give the extremes.", "Check for the empty array before dividing by its length."],
      tests: [
        { description: "range", call: "forecast(120, [21, 34, 25, 28])", expected: "4-6 sprints (most likely 5)" },
        { description: "stable velocity", call: "forecast(40, [20, 20])", expected: "2 sprints" },
        { description: "no history", call: "forecast(40, [])", expected: "no data" },
        { description: "partial sprint rounds up", call: "forecast(41, [20, 10])", expected: "3-5 sprints (most likely 3)", hidden: true },
      ],
      solution: `function forecast(remaining, velocities) {
  if (velocities.length === 0) return "no data";
  const avg = velocities.reduce((a, b) => a + b, 0) / velocities.length;
  const best = Math.ceil(remaining / Math.max(...velocities));
  const worst = Math.ceil(remaining / Math.min(...velocities));
  const likely = Math.ceil(remaining / avg);
  if (best === worst) return best + " sprints";
  return best + "-" + worst + " sprints (most likely " + likely + ")";
}`,
      explanation: "A partially used sprint is still a sprint, so every value rounds up. Presenting the full range makes the uncertainty visible; the single average-based number is only the middle of it.",
    },
    {
      kind: "self-check",
      id: "story-and-adr",
      title: "Write a story with acceptance criteria and an ADR",
      difficulty: "medium",
      language: "text",
      prompt: `Your team is adding "password reset by email" to a web app, and has decided to use signed, single-use tokens that expire after 30 minutes rather than sending temporary passwords.

1. Write the user story with at least three Given/When/Then scenarios (including two failure cases).
2. Write a short ADR (Nygard format) for the token decision.`,
      requirements: ["Story in As a / I want / so that form", "At least three testable scenarios", "ADR with Status, Context, Decision and Consequences"],
      hints: ["Think about expired tokens, reused tokens, and unknown email addresses.", "In the ADR, list at least one negative consequence you are accepting."],
      checklist: [
        "The story names a role, a capability and a benefit",
        "Scenarios have observable outcomes (messages, state changes), not implementation details",
        "Failure scenarios cover an expired or already-used token",
        "The unknown-email scenario does not reveal whether the account exists",
        "The ADR has a number, title, status, context, decision and both positive and negative consequences",
      ],
      solution: `Story: As a registered user, I want to reset my password by email
so that I can regain access when I forget it.

Scenario: successful reset
  Given I requested a reset link 5 minutes ago
  When I open the link and submit a new valid password
  Then my password is changed and I am signed in
  And the link can no longer be used

Scenario: expired link
  Given I requested a reset link 31 minutes ago
  When I open the link
  Then I see "This link has expired" and an option to request a new one

Scenario: reused link
  Given I already reset my password with a link
  When I open the same link again
  Then I see "This link has already been used"

Scenario: unknown email
  When I request a reset for an address with no account
  Then I see "If an account exists, we sent an email" (same as for known addresses)

# 12. Use single-use expiring tokens for password reset
Status: Accepted
## Context
Users need self-service password reset. Emailing temporary passwords exposes a
working credential in mailboxes and logs.
## Decision
Email a link containing a random 256-bit token; store only its hash with
user id, expiry (30 min) and used flag. Invalidate on use or new request.
## Consequences
+ No credential is ever sent by email; leaked old links are useless.
+ Easy to audit and revoke.
- Requires a token table and a cleanup job for expired rows.
- Users with slow email delivery may need to request a new link.`,
      explanation: "Each scenario can become an automated test, and the unknown-email case encodes a security requirement (no account enumeration) that might otherwise be forgotten. The ADR records why temporary passwords were rejected, which saves the next team from re-litigating the decision.",
    },
  ],

  quiz: [
    {
      id: "q-manifesto",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which statement correctly reflects the Agile Manifesto?",
      options: ["Agile teams should not write documentation", "Working software is valued more than comprehensive documentation, though documentation still has value", "Plans are forbidden in Agile", "Processes and tools are more important than people"],
      answer: 1,
      optionNotes: ["The manifesto explicitly says the items on the right still have value.", null, "Responding to change is valued *over* following a plan, not instead of planning.", "It is the reverse: individuals and interactions over processes and tools."],
      explanation: "The manifesto ranks values; it does not eliminate documentation, plans, contracts or tools.",
    },
    {
      id: "q-pert-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "javascript", code: `const o = 2, m = 5, p = 14;\nconsole.log((o + 4 * m + p) / 6, (p - o) / 6);` },
      options: ["5 2", "6 2", "7 2", "6 12"],
      answer: 1,
      explanation: "(2 + 20 + 14) / 6 = 36 / 6 = 6, and (14 - 2) / 6 = 2. The expected value (6) exceeds the most likely value (5) because the pessimistic tail is long.",
    },
    {
      id: "q-wip",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A Kanban team finishes 5 items per week and has 15 items in progress. Using Little's Law, what is the average cycle time?",
      options: ["1 week", "3 weeks", "5 weeks", "15 weeks"],
      answer: 1,
      explanation: "Cycle time = WIP / throughput = 15 / 5 = 3 weeks. Reducing WIP to 5 would bring it to 1 week with the same throughput.",
    },
    {
      id: "q-velocity",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Comparing story-point velocity between two teams is a good way to tell which team is more productive.",
      answer: false,
      explanation: "Points are a relative scale calibrated per team, so velocities are not comparable. Using velocity as a target also triggers point inflation.",
    },
    {
      id: "q-ac",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Which acceptance criterion is a problem?",
      options: [
        "Given an empty cart, when I open checkout, then I am redirected to the cart page",
        "The checkout should be user-friendly",
        "Given an expired card, when I pay, then I see \"Card expired\" and no order is created",
        "Given 3 items, when I remove one, then the total updates to the sum of the remaining 2",
      ],
      answer: 1,
      explanation: "\"User-friendly\" is not observable or testable. Rewrite it as concrete outcomes, e.g. completion within N steps or specific error messages.",
    },
    {
      id: "q-docs",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which practices keep documentation accurate over time? (Select all that apply)",
      options: ["Storing docs in the repository and updating them in the same PR as the code", "Generating API reference from OpenAPI or TSDoc", "Editing old ADRs when a decision changes", "Including documentation in the Definition of Done"],
      answers: [0, 1, 3],
      explanation: "Docs-as-code, generated references and a Definition of Done that includes docs keep them current. Accepted ADRs are immutable: a new ADR supersedes the old one, preserving the reasoning history.",
    },
  ],

  recap: [
    "Agile values working software, collaboration and responding to change; Scrum and Kanban are frameworks that put it into practice.",
    "Scrum: Product Owner, Scrum Master and Developers; sprints with planning, daily scrum, review and retrospective; a shared Definition of Done.",
    "Kanban: visualise the flow and limit WIP; by Little's Law, lower WIP means shorter cycle time.",
    "User stories capture needs; Given/When/Then acceptance criteria make them testable; slice vertically.",
    "Estimate relatively, use PERT for ranges, sum variances, and forecast from history as ranges, never as promises.",
    "Keep docs in the repo: README, ADRs, generated API docs, runbooks and C4 context/container diagrams.",
  ],

  flashcards: [
    { id: "fc-pert", kind: "syntax", front: "PERT expected value and standard deviation", back: "E = (O + 4M + P) / 6, SD = (P - O) / 6. Totals: add E, add variances (SD²)." },
    { id: "fc-littles-law", kind: "concept", front: "Little's Law", back: "Average cycle time = average WIP / average throughput. Lower WIP, shorter cycle time." },
    { id: "fc-dod", kind: "definition", front: "Definition of Done", back: "A shared, explicit quality bar every increment must meet (reviewed, tested, deployed, documented) before it counts as done." },
    { id: "fc-adr", kind: "definition", front: "Architecture Decision Record", back: "A short, numbered, immutable record of a significant decision: Context, Decision, Consequences. Superseded, never edited." },
    { id: "fc-goodhart", kind: "mistake", front: "Making velocity a performance target", back: "Goodhart's law: teams inflate points and the metric stops being useful for planning." },
    { id: "fc-scrum-vs-kanban", kind: "interview", front: "Scrum vs Kanban in one line each", back: "Scrum: fixed sprints, roles and events, planned increments. Kanban: continuous flow, WIP limits, cycle-time metrics." },
  ],

  references: [
    { label: "Manifesto for Agile Software Development", url: "https://agilemanifesto.org/" },
    { label: "The Scrum Guide (2020)", url: "https://scrumguides.org/scrum-guide.html" },
    { label: "Architecture Decision Records (adr.github.io)", url: "https://adr.github.io/" },
    { label: "The C4 model for visualising software architecture", url: "https://c4model.com/" },
    { label: "Diátaxis documentation framework", url: "https://diataxis.fr/" },
    { label: "Kanban Guide (kanbanguides.org)", url: "https://kanbanguides.org/" },
  ],
};

export default agileEstimationAndDocumentation;
