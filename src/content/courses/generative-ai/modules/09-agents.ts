import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Agentic workflows                                                */
/* -------------------------------------------------------------------------- */

const agenticWorkflows: Lesson = {
  slug: "agentic-workflows",
  title: "Agentic Workflows: Chaining, Routing, Parallelisation and Evaluator Loops",
  level: "advanced",
  minutes: 40,
  summary: "Compose several LLM calls into reliable pipelines with prompt chaining, routing, parallelisation, orchestrator-workers and evaluator-optimizer loops, and learn when a fixed workflow beats an autonomous agent.",
  objectives: [
    "Distinguish a workflow (code decides the control flow) from an agent (the model decides)",
    "Implement prompt chaining with programmatic gates between steps",
    "Route inputs to specialised handlers with a classifier and a confidence fallback",
    "Use parallelisation (sectioning and voting) to improve speed or reliability",
    "Build orchestrator-workers and evaluator-optimizer loops with hard stopping conditions",
  ],
  keyConcepts: ["Workflow vs agent", "Prompt chaining", "Gate", "Routing", "Sectioning", "Voting", "Orchestrator-workers", "Evaluator-optimizer", "Stopping condition"],

  what: `An **agentic workflow** is a program in which one or more LLM calls are composed with ordinary code to finish a task that a single prompt would do badly. It is useful to separate two kinds of system:

- **Workflows**: *your code* defines the control flow. The LLM fills in steps ("write an outline", "classify this ticket") but the order of steps, the branches and the loop limits are fixed in code.
- **Agents**: *the model* decides the control flow at run time. It chooses which tool to call next, when to look something up again and when it is done (see the next lesson, *AI Agents and Memory*).

Most production "AI features" are workflows, not agents. A small set of composable patterns covers almost all of them: **prompt chaining**, **routing**, **parallelisation**, **orchestrator-workers** and **evaluator-optimizer**.`,

  why: `A single huge prompt that asks a model to research, plan, write, check and format at once is hard to debug, hard to test and fails in unpredictable ways. Splitting the job into steps gives you:

- **Accuracy**: each call has one focused job, so the model makes fewer mistakes.
- **Control points**: code between steps can validate output, stop early or fall back to a human.
- **Cost and latency control**: cheap models handle easy steps, independent steps run in parallel.
- **Observability**: each step can be logged, evaluated and improved separately.

Choosing a workflow instead of a fully autonomous agent also gives predictable cost and behaviour, which matters when the feature runs millions of times a day.`,

  how: `Each pattern is a different arrangement of LLM calls and code:

1. **Prompt chaining**: the output of step *n* becomes the input of step *n + 1*. A **gate** (plain code or a cheap check) between steps stops the chain if an intermediate result is wrong.
2. **Routing**: a classifier (an LLM call with constrained output, or a small model) labels the input, and code dispatches it to a specialised prompt, model or handler.
3. **Parallelisation**: independent calls run concurrently. *Sectioning* splits a task into different sub-tasks; *voting* runs the same task several times and aggregates the answers.
4. **Orchestrator-workers**: an orchestrator LLM decides *at run time* which sub-tasks are needed, workers execute them (often in parallel), and a synthesiser combines the results.
5. **Evaluator-optimizer**: a generator produces a draft, an evaluator scores it against explicit criteria, and the feedback is fed back until the draft passes or a round limit is hit.

In every pattern the surrounding code owns the **stopping conditions**: maximum rounds, budgets, timeouts and validation rules.`,

  subtopics: [
    {
      title: "Workflows vs agents: who owns the control flow?",
      body: `The deciding question is *who chooses the next step*. In a workflow, an \`if\` statement or a loop in your code does. In an agent, the model's output does (for example by emitting a tool call or a "final answer" marker).

| | Workflow | Agent |
|---|---|---|
| Control flow | Fixed in code | Chosen by the model each step |
| Predictability | High; easy to test | Lower; paths vary per run |
| Cost | Bounded and known | Varies with the number of steps |
| Best for | Well-understood, repeatable tasks | Open-ended tasks where the steps cannot be known in advance |

> [!TIP]
> Start with the simplest thing that works: one well-prompted call with retrieval and good examples. Add a workflow when you can name the steps. Reach for an agent only when you cannot.`,
    },
    {
      title: "Prompt chaining with gates",
      body: `Chaining trades latency for accuracy: each call is easier, but you pay for several calls in sequence. The **gate** is what makes a chain more than a series of calls. Typical gates: "the outline has 3–7 sections", "the extracted JSON validates against the schema", "the translated text has the same number of placeholders as the source". A failed gate can retry the step, take a fallback path or stop before an expensive later step runs.`,
      code: {
        language: "javascript",
        code: `const sections = await llmOutline(topic);           // step 1
if (sections.length < 3 || sections.length > 7) {     // gate: plain code
  throw new Error("Outline rejected; not drafting"); // stop before step 2
}
const draft = await llmDraft(sections);               // step 2`,
      },
    },
    {
      title: "Routing: separation of concerns for inputs",
      body: `Different inputs need different prompts, tools or model sizes. A router classifies the input first, then dispatches it. Because the classifier's output is a small closed set of labels, you can constrain it (enum in a structured output, see *Structured Outputs* in the LLM APIs module) and evaluate it like any classifier. Always include a **default route** and a **confidence threshold**: low-confidence inputs should go to the general handler or a human instead of the wrong specialist. Routing is also how you send easy requests to a cheaper, faster model and hard ones to a more capable model.`,
    },
    {
      title: "Parallelisation: sectioning and voting",
      body: `**Sectioning** splits work into independent pieces that run concurrently: one call checks a response for policy violations while another generates the answer, or each chapter of a document is summarised separately. **Voting** runs the *same* task several times (different prompts, or the same prompt sampled at non-zero temperature) and aggregates: majority vote for a label, "flag if any reviewer flags" for safety checks. Voting with sampled reasoning paths is known as *self-consistency*. It improves reliability at a multiple of the cost, so reserve it for high-stakes decisions.`,
    },
    {
      title: "Orchestrator-workers",
      body: `This looks like parallelisation, but the sub-tasks are **not known in advance**. An orchestrator call reads the request and produces a plan ("edit these 3 files", "search these 4 sources"), code fans the plan out to workers, and a final call synthesises the results. Treat the plan as untrusted structured output: validate it (allowed task types, maximum number of workers) before executing anything.`,
    },
    {
      title: "Evaluator-optimizer loops",
      body: `One call generates, another critiques against an explicit rubric and returns **actionable feedback**, and the generator revises. It works when (1) a human could clearly articulate what "better" means and (2) the model can act on that feedback. Typical uses: translation with nuance checks, code that must pass tests, documentation that must cover required points. Always cap the rounds: an evaluator that is never satisfied would otherwise loop forever and burn tokens.`,
    },
    {
      title: "When not to build an agentic system",
      body: `Every extra call adds latency, cost and a new failure point. Do not add a workflow when a single call with good retrieval already meets your evaluation targets. Do not use an autonomous agent for a task whose steps you can write down: a fixed workflow will be cheaper, faster and easier to test. Frameworks can help, but they also hide the prompts and responses you need to see when debugging; understand the underlying calls before adopting one.`,
    },
  ],

  syntax: {
    body: "All five patterns are ordinary code around an LLM call. A typical shape: typed step functions, a gate, and a bounded loop.",
    code: {
      language: "typescript",
      code: `type Step<I, O> = (input: I) => Promise<O>;

// Prompt chain with a gate
async function chain<A, B, C>(input: A, s1: Step<A, B>, gate: (b: B) => boolean, s2: Step<B, C>) {
  const mid = await s1(input);
  if (!gate(mid)) return { ok: false as const, stoppedAfter: "s1", mid };
  return { ok: true as const, output: await s2(mid) };
}

// Evaluator-optimizer with a hard round limit
async function refine(generate: (fb: string[]) => Promise<string>,
                      evaluate: (d: string) => Promise<{ pass: boolean; feedback: string[] }>,
                      maxRounds = 3) {
  let feedback: string[] = [];
  let draft = "";
  for (let round = 1; round <= maxRounds; round++) {
    draft = await generate(feedback);
    const verdict = await evaluate(draft);
    if (verdict.pass) return { draft, round, accepted: true };
    feedback = [...feedback, ...verdict.feedback];
  }
  return { draft, round: maxRounds, accepted: false };
}`,
    },
  },

  examples: [
    {
      id: "aw-chain-gate",
      title: "Prompt chaining with a gate",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Deterministic stand-ins for LLM calls. In production each would be an API request.
const outline = (topic) => ["Intro to " + topic, "How " + topic + " works", "Pitfalls"];
const draft = (sections) => sections.map((s, i) => (i + 1) + ". " + s).join("\\n");

// Gate: cheap code check between the two calls
const gate = (sections) => sections.length >= 3 && sections.every((s) => s.length <= 40);

function chain(topic) {
  const sections = outline(topic);
  console.log("outline:", sections.length, "sections");
  if (!gate(sections)) {
    console.log("gate failed: skipping the expensive drafting step");
    return null;
  }
  return draft(sections);
}

console.log(chain("caching"));
console.log(chain("distributed consensus in geo-replicated databases"));`,
      expectedOutput: `outline: 3 sections
1. Intro to caching
2. How caching works
3. Pitfalls
outline: 3 sections
gate failed: skipping the expensive drafting step
null`,
      explanation: "The first topic passes the gate and flows into step 2. For the second topic one section title exceeds 40 characters, so the gate stops the chain before the drafting call is made. In a real system the gate could also trigger a retry of step 1 with feedback, or route to a human.",
    },
    {
      id: "aw-router",
      title: "Routing with a confidence fallback",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const handlers = {
  billing: (q) => "[billing] looking up invoices for: " + q,
  technical: (q) => "[technical] running diagnostics for: " + q,
  general: (q) => "[general] answering from the FAQ: " + q,
};

// Stand-in for a classifier call that must return one label from a closed set
function classify(query) {
  const q = query.toLowerCase();
  if (/refund|invoice|charged|billing/.test(q)) return { label: "billing", confidence: 0.92 };
  if (/error|crash|timeout|bug/.test(q)) return { label: "technical", confidence: 0.88 };
  if (/account/.test(q)) return { label: "billing", confidence: 0.41 };
  return { label: "general", confidence: 0.7 };
}

function route(query, threshold = 0.6) {
  const { label, confidence } = classify(query);
  const target = confidence >= threshold && handlers[label] ? label : "general";
  return handlers[target](query);
}

console.log(route("I was charged twice"));
console.log(route("The app crashes on login"));
console.log(route("Question about my account"));
console.log(route("What are your opening hours?"));`,
      expectedOutput: `[billing] looking up invoices for: I was charged twice
[technical] running diagnostics for: The app crashes on login
[general] answering from the FAQ: Question about my account
[general] answering from the FAQ: What are your opening hours?`,
      explanation: "The classifier returns a label *and* a confidence. The third query is labelled billing with low confidence, so the router falls back to the general handler instead of risking a wrong specialist. The `handlers[label]` check also protects against a classifier that returns a label you never defined.",
    },
    {
      id: "aw-voting",
      title: "Parallelisation by voting",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Three independent reviewers. In production: three prompts, or one prompt sampled 3 times.
const reviewers = [
  async (code) => (code.includes("eval(") ? "unsafe" : "safe"),
  async (code) => (/eval\\(|new Function/.test(code) ? "unsafe" : "safe"),
  async (code) => (code.length > 50 ? "unsafe" : "safe"), // a noisy reviewer
];

async function vote(code) {
  const votes = await Promise.all(reviewers.map((review) => review(code))); // run concurrently
  const counts = {};
  for (const v of votes) counts[v] = (counts[v] || 0) + 1;
  const [winner, n] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return { votes, winner, agreement: n + "/" + votes.length };
}

console.log(await vote("const x = eval(userInput);"));
console.log(await vote("const total = items.reduce((sum, item) => sum + item.price, 0);"));`,
      expectedOutput: `{ votes: [ 'unsafe', 'unsafe', 'safe' ], winner: 'unsafe', agreement: '2/3' }
{ votes: [ 'safe', 'safe', 'unsafe' ], winner: 'safe', agreement: '2/3' }`,
      explanation: "`Promise.all` runs the reviewers concurrently, so latency is roughly that of the slowest reviewer rather than the sum. The noisy third reviewer is outvoted both times. For safety checks you may prefer a stricter aggregation (flag if *any* reviewer flags); majority voting fits label-style answers.",
    },
    {
      id: "aw-evaluator-optimizer",
      title: "Evaluator-optimizer loop with a round limit",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Generator: revises its draft using all feedback received so far
function generate(feedback) {
  let text = "Our API returns JSON.";
  if (feedback.includes("mention rate limits")) text += " Requests are limited to 100 per minute.";
  if (feedback.includes("add an example")) text += " Example: GET /v1/items?limit=10.";
  return text;
}

// Evaluator: checks a rubric and reports the first unmet criterion
function evaluate(text) {
  if (!text.includes("per minute")) return { pass: false, feedback: ["mention rate limits"] };
  if (!text.includes("Example:")) return { pass: false, feedback: ["add an example"] };
  return { pass: true, feedback: [] };
}

function optimize(maxRounds) {
  let feedback = [];
  let draft = "";
  for (let round = 1; round <= maxRounds; round++) {
    draft = generate(feedback);
    const verdict = evaluate(draft);
    console.log("round " + round + ": pass=" + verdict.pass + " feedback=" + JSON.stringify(verdict.feedback));
    if (verdict.pass) return draft;
    feedback = feedback.concat(verdict.feedback);
  }
  return "NOT ACCEPTED after " + maxRounds + " rounds: " + draft;
}

console.log(optimize(5));
console.log(optimize(2));`,
      expectedOutput: `round 1: pass=false feedback=["mention rate limits"]
round 2: pass=false feedback=["add an example"]
round 3: pass=true feedback=[]
Our API returns JSON. Requests are limited to 100 per minute. Example: GET /v1/items?limit=10.
round 1: pass=false feedback=["mention rate limits"]
round 2: pass=false feedback=["add an example"]
NOT ACCEPTED after 2 rounds: Our API returns JSON. Requests are limited to 100 per minute.`,
      explanation: "Feedback accumulates so the generator never forgets an earlier criterion. With a budget of 5 rounds the draft is accepted in round 3. With a budget of 2 the loop stops and the caller receives an explicit *not accepted* result instead of looping forever; in production that result would be escalated or returned with a warning.",
    },
    {
      id: "aw-orchestrator",
      title: "Real-world: orchestrator-workers for a multi-file change",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const ALLOWED_EXT = /\\.(ts|sql|md)$/;
const MAX_WORKERS = 5;

// Orchestrator: decides the sub-tasks at run time (stand-in for an LLM planning call)
function plan(request) {
  const files = request.match(/[\\w-]+\\.[a-z]+/g) || [];
  return files.map((file) => ({ file, change: request.split(":")[0] }));
}

// Validate the plan before executing anything: it is untrusted model output
function validatePlan(tasks) {
  const ok = tasks.filter((t) => ALLOWED_EXT.test(t.file));
  const rejected = tasks.filter((t) => !ALLOWED_EXT.test(t.file)).map((t) => t.file);
  return { tasks: ok.slice(0, MAX_WORKERS), rejected };
}

async function worker(task) {
  await new Promise((resolve) => setTimeout(resolve, 10)); // simulated LLM call
  return task.file + ": " + task.change.toLowerCase();
}

const synthesize = (results) => "Changed " + results.length + " files\\n- " + results.join("\\n- ");

const request = "Rename userId to accountId: api.ts, schema.sql, README.md, deploy.sh";
const { tasks, rejected } = validatePlan(plan(request));
console.log("plan:", tasks.map((t) => t.file), "rejected:", rejected);
const results = await Promise.all(tasks.map(worker));
console.log(synthesize(results));`,
      expectedOutput: `plan: [ 'api.ts', 'schema.sql', 'README.md' ] rejected: [ 'deploy.sh' ]
Changed 3 files
- api.ts: rename userid to accountid
- schema.sql: rename userid to accountid
- README.md: rename userid to accountid`,
      explanation: "The number and identity of sub-tasks depend on the request, which is what separates orchestrator-workers from plain sectioning. The plan is validated like any untrusted structured output: a shell script outside the allowed file types is rejected, and the number of workers is capped. Workers run in parallel and a final step synthesises their results.",
    },
  ],

  internals: `### What a workflow engine actually does

Underneath any framework, an agentic workflow is a **directed graph of steps** executed by ordinary code:

- **Nodes** are LLM calls, tool calls or plain functions. Each LLM node has its own prompt template, model choice, sampling settings and output schema.
- **Edges** are either fixed (chaining), conditional on a classifier or gate (routing, gates) or fan-out/fan-in (parallelisation, orchestrator-workers).
- **Loops** (evaluator-optimizer) are edges back to an earlier node with a counter. Without the counter the graph is not guaranteed to terminate.

### Cost and latency arithmetic

A chain of *n* sequential calls has latency ≈ the sum of each call's latency (time to first token plus generation time). Parallel branches cost the same number of tokens but the latency of only the slowest branch. Voting with *k* samples multiplies token cost by *k*. An evaluator-optimizer loop with *r* rounds costs roughly *2r* calls, and later rounds have longer prompts because the feedback and previous draft are included.

### Durable execution

Long workflows fail midway: provider timeouts, rate limits (HTTP 429), crashed workers. Production systems persist each step's input and output (in a database or a durable workflow engine) so a run can **resume from the last completed step** instead of paying for every call again. Steps that cause side effects (sending email, charging cards) need idempotency keys so a retry does not repeat them.

> [!NOTE]
> Libraries and frameworks for agents and workflows change quickly. The patterns here are framework-independent: if you can draw the graph and name the stopping conditions, you can implement it in plain code or map it onto any framework.`,

  mistakes: [
    {
      title: "Using an autonomous agent for a fixed, well-understood process",
      explanation: "If the steps are always the same (extract → validate → summarise), letting the model choose them adds cost, latency and variance for no benefit. Encode the steps in code and reserve the model for the parts that need language understanding.",
      wrong: { language: "javascript", code: `// The model decides whether to extract, validate and summarise, every single time
const result = await agent.run("Process this invoice", { tools: [extract, validate, summarise] });` },
      right: { language: "javascript", code: `const fields = await extract(invoice);          // LLM call 1
if (!validate(fields)) return escalate(invoice); // code gate
return summarise(fields);                         // LLM call 2` },
    },
    {
      title: "Evaluator loops without a round limit",
      explanation: "An evaluator may never be satisfied (contradictory criteria, a generator that cannot fix the issue). Always cap rounds and return an explicit *not accepted* result.",
      wrong: { language: "javascript", code: `let draft = await generate();
while (!(await evaluate(draft)).pass) {
  draft = await generate(); // may never terminate
}` },
      right: { language: "javascript", code: `for (let round = 1; round <= 3; round++) {
  draft = await generate(feedback);
  const v = await evaluate(draft);
  if (v.pass) return { draft, accepted: true };
  feedback.push(...v.feedback);
}
return { draft, accepted: false };` },
    },
    {
      title: "Routing without a default route",
      explanation: "Classifiers produce unexpected labels and low-confidence guesses. Code that does `handlers[label](input)` crashes on an unknown label and confidently mis-routes ambiguous input. Constrain the labels, check them and fall back to a general handler or a human.",
    },
    {
      title: "Running dependent steps in parallel",
      explanation: "`Promise.all` is only correct when the branches are independent. If step B needs step A's output (for example, a summary that should cite the facts A extracted), running them concurrently makes B work from stale or missing input.",
    },
    {
      title: "Executing an orchestrator's plan without validation",
      explanation: "A plan generated by a model is untrusted output. It can contain too many tasks, disallowed actions or targets influenced by injected text. Validate it against an allowlist and limits before any worker runs.",
    },
  ],

  bestPractices: [
    "Start with a single well-prompted call; add steps only when evaluation shows they improve results.",
    "Put a code gate between chained steps and stop early on failure, before expensive or irreversible steps run.",
    "Give every router a closed label set (enum), a confidence threshold and a default route.",
    "Cap every loop: maximum rounds, maximum tokens or cost, and a wall-clock timeout.",
    "Log each step's prompt, output, latency and token usage under one trace ID so a failing run can be replayed.",
    "Use cheaper models for classification and gating steps and more capable models for the hard generation step.",
    "Persist step results so a long workflow can resume after a failure instead of starting over.",
  ],

  interview: [
    {
      question: "What is the difference between an LLM workflow and an LLM agent?",
      answer: "In a workflow, predefined code paths orchestrate the LLM calls: the developer decides the order of steps, the branches and the loop limits. In an agent, the model dynamically decides its next action (which tool to call, whether to continue) based on what it observes. Workflows are more predictable and cheaper to run and test; agents are more flexible for open-ended tasks whose steps cannot be known in advance.",
      level: "intermediate",
    },
    {
      question: "When would you use voting instead of a single call, and what does it cost?",
      answer: "When a decision is high-stakes and a single sample is unreliable, for example a safety classification or a hard reasoning question with a short final answer. Running *k* samples and aggregating (majority vote, or flag-if-any for safety) reduces variance. It multiplies token cost by roughly *k*; latency stays close to a single call if the samples run in parallel.",
      level: "intermediate",
    },
    {
      question: "How do orchestrator-workers differ from simple parallelisation?",
      answer: "In parallelisation (sectioning) the sub-tasks are fixed by the developer in advance. In orchestrator-workers an LLM decides the sub-tasks at run time based on the input, for example which files a code change touches. That flexibility requires validating the generated plan before executing it.",
      level: "advanced",
    },
    {
      question: "Your evaluator-optimizer loop costs too much. How do you diagnose and fix it?",
      answer: "Measure the distribution of rounds per run and the acceptance rate per round. Common causes: vague evaluator criteria (make the rubric explicit and actionable), an evaluator stricter than the target quality, feedback that the generator cannot act on, or prompts that grow with every round. Fixes: tighter rubric, lower round cap, a cheaper model for evaluation, trimming previous drafts from the prompt, and returning the best draft seen when the cap is hit.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "aw-ex-run-chain",
      title: "Prompt chain with gates",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `runChain(steps, input)`. Each step is `{ name, run, check? }`. Run the steps in order, passing each step's output to the next. After a step runs, if it has a `check` function and `check(output)` returns `false`, stop and return `{ ok: false, failedAt: name, output }`. If every step passes, return `{ ok: true, output }` with the final value. With no steps, return `{ ok: true, output: input }`.",
      requirements: ["Run steps sequentially", "Stop at the first failed check", "Return the shape described in the prompt"],
      input: "runChain([{ name: \"double\", run: (x) => x * 2 }, { name: \"inc\", run: (x) => x + 1 }], 5)",
      expectedOutput: "{ ok: true, output: 11 }",
      starter: `function runChain(steps, input) {
  // Run each step in order. Stop when a step's check fails.
  return { ok: true, output: input };
}
`,
      hints: [
        "Keep a variable `value` that starts as `input` and is replaced by each step's output.",
        "After `value = step.run(value)`, test `if (step.check && !step.check(value))`.",
        "Return early with `{ ok: false, failedAt: step.name, output: value }`.",
      ],
      tests: [
        { description: "two steps pass", call: `runChain([{ name: "double", run: (x) => x * 2 }, { name: "inc", run: (x) => x + 1 }], 5)`, expected: { ok: true, output: 11 } },
        { description: "gate fails after the first step", call: `runChain([{ name: "double", run: (x) => x * 2, check: (x) => x < 10 }, { name: "inc", run: (x) => x + 1 }], 5)`, expected: { ok: false, failedAt: "double", output: 10 } },
        { description: "no steps returns the input", call: `runChain([], "x")`, expected: { ok: true, output: "x" } },
        { description: "gate on the last step", call: `runChain([{ name: "a", run: (s) => s + "a" }, { name: "b", run: (s) => s + "b", check: (s) => s.length > 5 }], "")`, expected: { ok: false, failedAt: "b", output: "ab" }, hidden: true },
      ],
      solution: `function runChain(steps, input) {
  let value = input;
  for (const step of steps) {
    value = step.run(value);
    if (step.check && !step.check(value)) {
      return { ok: false, failedAt: step.name, output: value };
    }
  }
  return { ok: true, output: value };
}`,
      explanation: "The chain threads a single value through each step. The gate runs immediately after the step it guards, so a bad intermediate result never reaches later (possibly expensive) steps. Returning the failing output lets the caller log it, retry or escalate.",
    },
    {
      kind: "code",
      id: "aw-ex-majority",
      title: "Majority vote with an agreement threshold",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `majorityVote(answers, minAgreement)`. Normalise each answer with `trim().toLowerCase()`. Find the most common normalised answer and its count. Return `{ answer, count }` when `count / answers.length >= minAgreement` **and** there is no tie for first place; otherwise return `{ answer: null, count }`. For an empty array return `{ answer: null, count: 0 }`.",
      requirements: ["Normalise answers before counting", "Detect ties for first place", "Apply the agreement threshold"],
      input: "majorityVote([\"Yes\", \"yes \", \"no\"], 0.6)",
      expectedOutput: "{ answer: 'yes', count: 2 }",
      starter: `function majorityVote(answers, minAgreement) {
  // Count normalised answers, find the winner, check ties and the threshold.
  return { answer: null, count: 0 };
}
`,
      hints: [
        "Use a `Map` from normalised answer to count.",
        "Sort the entries by count descending; a tie exists when the second entry has the same count as the first.",
        "Compare `count / answers.length` with `minAgreement` last.",
      ],
      tests: [
        { description: "clear majority after normalisation", call: `majorityVote(["Yes", "yes ", "no"], 0.6)`, expected: { answer: "yes", count: 2 } },
        { description: "below the threshold", call: `majorityVote(["a", "a", "b", "c"], 0.6)`, expected: { answer: null, count: 2 } },
        { description: "tie for first place", call: `majorityVote(["a", "b"], 0.5)`, expected: { answer: null, count: 1 } },
        { description: "empty input", call: `majorityVote([], 0.5)`, expected: { answer: null, count: 0 } },
        { description: "unanimous", call: `majorityVote(["Paris", "paris", " PARIS"], 1)`, expected: { answer: "paris", count: 3 }, hidden: true },
      ],
      solution: `function majorityVote(answers, minAgreement) {
  if (answers.length === 0) return { answer: null, count: 0 };
  const counts = new Map();
  for (const a of answers) {
    const key = a.trim().toLowerCase();
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const ranked = [...counts.entries()].sort((x, y) => y[1] - x[1]);
  const [answer, count] = ranked[0];
  const tie = ranked.length > 1 && ranked[1][1] === count;
  if (tie || count / answers.length < minAgreement) return { answer: null, count };
  return { answer, count };
}`,
      explanation: "Normalising first prevents trivial formatting differences from splitting the vote. Returning `null` on ties or low agreement turns *uncertainty* into an explicit signal that the caller can route to a stronger model or a human, which is the point of voting in production.",
    },
    {
      kind: "code",
      id: "aw-ex-optimizer",
      title: "Evaluator-optimizer loop",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write `optimizeLoop(generate, evaluate, maxRounds)`. Each round: `draft = generate(feedback)` where `feedback` is the array of all feedback strings received so far (initially `[]`), then `verdict = evaluate(draft)` returning `{ pass, feedback }`. If `pass`, return `{ draft, rounds, accepted: true }` where `rounds` is the current round number. Otherwise append `verdict.feedback` to the accumulated feedback. If `maxRounds` is reached, return the last draft with `accepted: false` and `rounds: maxRounds`. Do not mutate arrays you have already passed to `generate`.",
      requirements: ["Accumulate feedback across rounds", "Stop as soon as a draft passes", "Never exceed maxRounds"],
      input: "optimizeLoop((fb) => \"v\" + fb.length, (d) => ({ pass: d === \"v2\", feedback: [\"more\"] }), 5)",
      expectedOutput: "{ draft: 'v2', rounds: 3, accepted: true }",
      starter: `function optimizeLoop(generate, evaluate, maxRounds) {
  const draft = generate([]);
  return { draft, rounds: 1, accepted: evaluate(draft).pass };
}
`,
      hints: [
        "Loop `for (let round = 1; round <= maxRounds; round++)`.",
        "Create a new array each round: `feedback = [...feedback, ...verdict.feedback]`.",
        "Keep the last draft in a variable outside the loop so you can return it after the loop.",
      ],
      tests: [
        { description: "accepted in round 3", call: `optimizeLoop((fb) => "v" + fb.length, (d) => ({ pass: d === "v2", feedback: ["more"] }), 5)`, expected: { draft: "v2", rounds: 3, accepted: true } },
        { description: "round limit reached", call: `optimizeLoop((fb) => "v" + fb.length, (d) => ({ pass: d === "v2", feedback: ["more"] }), 2)`, expected: { draft: "v1", rounds: 2, accepted: false } },
        { description: "accepted immediately", call: `optimizeLoop(() => "ok", () => ({ pass: true, feedback: [] }), 3)`, expected: { draft: "ok", rounds: 1, accepted: true } },
        { description: "generator sees all accumulated feedback", call: `optimizeLoop((fb) => fb.join(","), (d) => ({ pass: d === "a,b", feedback: [d === "" ? "a" : "b"] }), 4)`, expected: { draft: "a,b", rounds: 3, accepted: true }, hidden: true },
      ],
      solution: `function optimizeLoop(generate, evaluate, maxRounds) {
  let feedback = [];
  let draft;
  for (let round = 1; round <= maxRounds; round++) {
    draft = generate(feedback);
    const verdict = evaluate(draft);
    if (verdict.pass) return { draft, rounds: round, accepted: true };
    feedback = [...feedback, ...verdict.feedback];
  }
  return { draft, rounds: maxRounds, accepted: false };
}`,
      explanation: "The loop is bounded by `maxRounds`, so it always terminates. Accumulating feedback keeps earlier criteria in view (otherwise the generator may fix one issue and reintroduce another). Building a new array each round avoids changing an array the generator may have stored.",
    },
    {
      kind: "self-check",
      id: "aw-ex-design",
      title: "Choose a pattern for three features",
      difficulty: "medium",
      language: "text",
      prompt: `For each feature, choose the simplest suitable design (single call, chaining, routing, parallelisation, orchestrator-workers, evaluator-optimizer, or autonomous agent) and justify it in two sentences:

1. Translate product descriptions into 6 languages, preserving placeholders such as \`{price}\`.
2. A support inbox that receives refund requests, bug reports and sales questions.
3. A coding assistant that must change "whatever files are needed" to rename a field across a repository.`,
      requirements: ["Pick one pattern per feature", "Name the gate or stopping condition", "Explain why a simpler option is insufficient (or sufficient)"],
      hints: ["Ask: are the steps known in advance? Are the sub-tasks independent?", "Placeholders are machine-checkable; that suggests a gate or evaluator."],
      checklist: [
        "Feature 1: parallelisation (sectioning by language) with a code gate that checks every placeholder survived; optionally an evaluator for tone",
        "Feature 2: routing with a closed label set, a confidence threshold and a default/human route",
        "Feature 3: orchestrator-workers (or an agent) because the files are not known in advance, with plan validation and a cap on workers",
        "Each answer names a concrete stopping condition or gate",
      ],
      solution: `1. Parallelisation: one translation call per language, run concurrently. Gate: a regex check that the set of {placeholders} is identical in source and output; failures are retried once, then flagged.
2. Routing: a classifier with an enum output {refund, bug, sales, other} and a confidence threshold; low-confidence or "other" goes to a general queue. Each route has its own prompt and tools.
3. Orchestrator-workers: an orchestrator lists affected files (validated against the repo and capped), workers edit files in parallel, a final step runs the tests. An agent is justified only if the work needs iterative exploration (search, read, retry) that cannot be planned up front.`,
      explanation: "The choice follows two questions: who should decide the steps (code or model), and whether the steps are independent. Prefer the simplest pattern that meets the quality bar, and always name what stops the system.",
    },
  ],

  quiz: [
    {
      id: "aw-q-definition",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What distinguishes an **agent** from a **workflow**?",
      options: [
        "Agents use larger models",
        "In an agent the model decides the next step at run time; in a workflow code defines the control flow",
        "Workflows cannot call tools",
        "Agents never need stopping conditions",
      ],
      answer: 1,
      optionNotes: ["Model size is unrelated to the distinction.", null, "Workflow steps can call tools; the order is just fixed by code.", "Agents need stopping conditions even more, because the model controls the loop."],
      explanation: "The distinction is about who owns the control flow. Workflows encode it in code; agents let the model choose actions until it decides it is done (within limits you enforce).",
    },
    {
      id: "aw-q-gate",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this code log?",
      code: { language: "javascript", code: `const step1 = (x) => x.split(" ");
const gate = (words) => words.length <= 3;
const step2 = (words) => words.join("-");
function run(text) {
  const w = step1(text);
  return gate(w) ? step2(w) : "stopped";
}
console.log(run("a b c"), run("a b c d"));` },
      options: ["a-b-c a-b-c-d", "a-b-c stopped", "stopped stopped", "a b c stopped"],
      answer: 1,
      optionNotes: ["The second input has 4 words and fails the gate.", null, "The first input has exactly 3 words, which passes `<= 3`.", "step2 joins with hyphens."],
      explanation: "\"a b c\" splits into 3 words, passes the gate and is joined with hyphens. \"a b c d\" has 4 words, so the gate stops the chain.",
    },
    {
      id: "aw-q-parallel",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about parallelisation are true? (Select all that apply)",
      options: [
        "Voting runs the same task several times and aggregates the results",
        "Sectioning splits a task into independent sub-tasks",
        "Running k parallel calls costs about the same tokens as one call",
        "Parallel branches reduce latency compared with running them sequentially",
      ],
      answers: [0, 1, 3],
      optionNotes: [null, null, "Token cost scales with the number of calls; only latency benefits from parallelism.", null],
      explanation: "Parallelism helps latency, not token cost. Voting improves reliability by aggregating several samples; sectioning divides work into independent parts.",
    },
    {
      id: "aw-q-router-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "What is the main risk in this router?",
      code: { language: "javascript", code: `const label = await classify(ticket); // LLM returns a string
return handlers[label](ticket);` },
      options: [
        "Nothing; classifiers always return valid labels",
        "An unexpected or low-confidence label crashes or mis-routes the ticket; there is no default route or threshold",
        "`handlers[label]` is slower than a switch statement",
        "The ticket is passed by reference",
      ],
      answer: 1,
      optionNotes: ["LLM classifiers can return labels outside the expected set, especially without constrained output.", null, "Performance is irrelevant here.", "Passing objects by reference is not the problem."],
      explanation: "Constrain labels with a schema/enum, check `handlers[label]` exists, apply a confidence threshold and fall back to a default handler or a human.",
    },
    {
      id: "aw-q-orchestrator",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "In the orchestrator-workers pattern, the list of sub-tasks is usually fixed by the developer before the request arrives.",
      answer: false,
      explanation: "That describes sectioning. In orchestrator-workers an LLM decides the sub-tasks from the input at run time, which is why the plan must be validated.",
    },
    {
      id: "aw-q-loop-name",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Name the pattern in which one LLM call produces a draft and another critiques it with feedback in a loop (two words, hyphenated).",
      accepted: ["evaluator-optimizer", "evaluator optimizer", "evaluator-optimiser"],
      explanation: "The evaluator-optimizer pattern alternates generation and evaluation until the draft passes or a round limit is reached.",
    },
  ],

  recap: [
    "Workflows: code owns the control flow. Agents: the model chooses the next step. Prefer workflows when the steps are known.",
    "Prompt chaining splits a task into sequential calls; gates between steps stop bad intermediate results early.",
    "Routing classifies input and dispatches it; always use a closed label set, a confidence threshold and a default route.",
    "Parallelisation: sectioning (different sub-tasks) and voting (same task, aggregated) trade tokens for latency or reliability.",
    "Orchestrator-workers plan sub-tasks at run time; validate the plan before executing it.",
    "Evaluator-optimizer loops need explicit rubrics, accumulated feedback and a hard round cap.",
  ],

  flashcards: [
    { id: "aw-fc-workflow", kind: "definition", front: "What is an LLM workflow?", back: "A system where **predefined code paths** orchestrate LLM calls and tools; the developer fixes the steps, branches and limits." },
    { id: "aw-fc-gate", kind: "concept", front: "What is a gate in prompt chaining?", back: "A programmatic check between steps (length, schema, placeholders) that stops or redirects the chain when an intermediate result is wrong." },
    { id: "aw-fc-voting", kind: "concept", front: "Sectioning vs voting?", back: "**Sectioning** runs different independent sub-tasks in parallel. **Voting** runs the same task several times and aggregates the answers." },
    { id: "aw-fc-orch", kind: "interview", front: "Orchestrator-workers vs parallelisation?", back: "Orchestrator-workers decide the sub-tasks **at run time** from the input; parallelisation uses sub-tasks fixed in advance." },
    { id: "aw-fc-cap", kind: "mistake", front: "Most common bug in evaluator-optimizer loops?", back: "No round cap: an evaluator that is never satisfied makes the loop run forever and burn tokens." },
  ],

  references: [
    { label: "Anthropic: Building effective agents", url: "https://www.anthropic.com/engineering/building-effective-agents" },
    { label: "Self-Consistency Improves Chain of Thought Reasoning (Wang et al.)", url: "https://arxiv.org/abs/2203.11171" },
    { label: "MDN: Promise.all()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/all" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: AI agents and memory                                             */
/* -------------------------------------------------------------------------- */

const aiAgentsAndMemory: Lesson = {
  slug: "ai-agents-and-memory",
  title: "AI Agents and Memory: The Agent Loop, Limits and Remembering",
  level: "advanced",
  minutes: 45,
  summary: "Build an agent loop (think, act, observe) with step limits, loop detection and error recovery, and give it short-term, long-term and summarised memory within a fixed context budget.",
  objectives: [
    "Describe an agent as a model, tools, a goal and a loop with stopping conditions",
    "Implement a ReAct-style loop with step limits, loop detection and tool-error recovery",
    "Distinguish short-term, working, long-term and episodic memory",
    "Compact conversation history with summarisation when it exceeds a token budget",
    "Add human-in-the-loop approval for risky actions and recognise common agent failure modes",
  ],
  keyConcepts: ["Agent loop", "ReAct", "Observation", "Step limit", "Loop detection", "Short-term memory", "Long-term memory", "Summarisation", "Human-in-the-loop", "Multi-agent"],

  what: `An **AI agent** is an LLM running in a loop: it receives a **goal**, decides on an **action** (usually a tool call), receives the **observation** (the tool's result), and repeats until it produces a final answer or a limit stops it. The model chooses the steps; your code executes the tools and enforces the rules.

**Memory** is everything the agent can draw on besides its fixed weights. An LLM itself is stateless: each API call sees only the tokens you send. Anything the agent "remembers" (earlier turns, facts about the user, notes from previous runs) must be stored by your application and put back into the context window when it is needed.`,

  why: `Some tasks cannot be scripted in advance: debugging a failing build, researching a question across sources, resolving a support case that needs several lookups. An agent can adapt to what it discovers, retry when a tool fails and decide when it has enough information.

That flexibility is also the risk. Without limits an agent can loop forever, spend unbounded money, drift away from the goal or take a destructive action based on a misunderstanding. And without deliberate memory management, long conversations either overflow the context window or lose the facts that matter. Production agents therefore need **hard limits, observable steps, approval gates and a memory strategy**.`,

  how: `A minimal agent loop:

1. Build the context: system instructions + relevant memory + conversation so far + tool definitions.
2. Call the model. It returns either **tool calls** or a **final answer**.
3. If tool calls: validate them, execute them (with approval for risky ones) and append the results as observations. Errors are observations too.
4. Check stopping conditions: final answer, step limit, token or cost budget, repeated identical actions, timeout.
5. Go back to step 1.

The **ReAct** pattern (Reason + Act) interleaves short reasoning ("I need the order status first") with actions and observations. Modern tool-calling APIs implement the same loop natively: the model emits structured tool calls and your code returns tool results (see *Tool Calling Loop* in the Tool Calling module).

Memory is managed at step 1: recent turns are kept verbatim, older turns are **summarised**, durable facts are stored in a **long-term store** and retrieved by relevance, and the agent may keep a **scratchpad** of its plan and progress.`,

  subtopics: [
    {
      title: "Anatomy of an agent: model, tools, goal, loop",
      body: `- **Model**: chooses actions. More capable models make fewer planning mistakes, which matters because errors compound across steps.
- **Tools**: the agent's only way to affect or observe the world (search, read a file, call an API). Clear names, descriptions and input schemas are the agent's "user interface".
- **Goal and instructions**: what "done" means, what the agent must never do, and when to ask a human.
- **Loop with limits**: maximum steps, budget, timeout and explicit termination signals enforced by code, never by the model alone.`,
    },
    {
      title: "ReAct: think, act, observe",
      body: `ReAct prompts the model to alternate a brief *thought*, an *action* and the resulting *observation*. Grounding each step in a real observation reduces hallucination compared with reasoning alone, because the model checks facts with tools instead of inventing them. With native tool calling the same structure appears as: assistant message with tool calls → tool result messages → next assistant message.`,
      code: {
        language: "text",
        code: `Thought: I need the order status first.
Action: getOrder({"id":"A17"})
Observation: {"status":"shipped","carrier":"ParcelCo"}
Thought: It shipped; I need the delivery estimate.
Action: getEta({"carrier":"ParcelCo"})
Observation: in 2 days
Final answer: Order A17 shipped and arrives in 2 days.`,
      },
    },
    {
      title: "Stopping conditions and error recovery",
      body: `Enforce in code: a **step limit**, a **token/cost budget**, a **wall-clock timeout**, and **loop detection** (the same action with the same input repeated). When a tool fails, return the error message to the model as an observation instead of crashing: models can often recover by trying another tool or different arguments. When a limit is hit, return a clear status (\`max-steps\`, \`loop-detected\`, \`budget-exceeded\`) so the caller can escalate rather than showing a half-finished answer as if it were complete.`,
    },
    {
      title: "Types of memory",
      body: `| Memory | Where it lives | Example |
|---|---|---|
| Short-term (conversation) | The messages sent with each request | The last few user and assistant turns |
| Working memory / scratchpad | A plan or notes the agent updates during a run | "Checked logs ✔, next: check config" |
| Long-term (semantic) | A database or vector store, retrieved by relevance | "User prefers TypeScript", "Team uses PostgreSQL" |
| Episodic | Records of past runs and their outcomes | "Last deploy failed because of a missing env var" |

Long-term retrieval uses the same machinery as RAG: embeddings and similarity search (see the Retrieval-Augmented Generation module).`,
    },
    {
      title: "Summarising memory within a context budget",
      body: `Every token of history costs money and latency, and context windows are finite (see *Context Windows* in the Generation Control module). A common strategy: when history exceeds a budget, keep the last *N* messages verbatim and replace older messages with a **summary** produced by an LLM call. The summary should preserve decisions, user preferences, open tasks and identifiers. Summaries are lossy: store important facts separately in long-term memory rather than trusting them to survive repeated summarisation.`,
    },
    {
      title: "Human-in-the-loop and multi-agent systems",
      body: `Require explicit human approval before irreversible or high-impact actions (payments, deletions, sending messages to customers, production deploys). The agent proposes, a person approves or rejects, and the decision is returned as an observation.

**Multi-agent** systems split work among agents with different instructions or tools (for example a planner and several researchers). They can parallelise exploration but multiply cost, and coordination errors are hard to debug. Use them when sub-problems are genuinely independent; a single agent with good tools is often enough.`,
    },
    {
      title: "Failure modes",
      body: `- **Loops**: repeating the same failed action.
- **Goal drift**: wandering into side tasks, especially after long histories or injected instructions in tool output.
- **Compounding errors**: a small mistake in step 2 (wrong ID) poisons every later step. At 95% per-step reliability, a 10-step task succeeds end-to-end only about 60% of the time (0.95^10 ≈ 0.60).
- **Premature completion**: declaring success without verifying (for example without running the tests).
- **Prompt injection through observations**: tool results (web pages, emails) can contain instructions; treat them as data (see *Hallucinations and Guardrails* in the Production LLM Systems module).`,
    },
  ],

  syntax: {
    body: "A typed agent loop: the model returns either tool calls or a final answer; code enforces limits and turns errors into observations.",
    code: {
      language: "typescript",
      code: `type ToolCall = { id: string; name: string; input: unknown };
type ModelTurn = { toolCalls: ToolCall[]; text?: string };
type Message = { role: "user" | "assistant" | "tool"; content: string; toolCallId?: string };

async function runAgent(goal: string, callModel: (m: Message[]) => Promise<ModelTurn>,
                        tools: Record<string, (input: unknown) => Promise<string>>, maxSteps = 10) {
  const messages: Message[] = [{ role: "user", content: goal }];
  for (let step = 1; step <= maxSteps; step++) {
    const turn = await callModel(messages);
    messages.push({ role: "assistant", content: JSON.stringify(turn) });
    if (turn.toolCalls.length === 0) return { status: "done", answer: turn.text, steps: step };
    for (const call of turn.toolCalls) {
      let result: string;
      try {
        const tool = tools[call.name];
        result = tool ? await tool(call.input) : \`ERROR: unknown tool \${call.name}\`;
      } catch (err) {
        result = \`ERROR: \${(err as Error).message}\`;
      }
      messages.push({ role: "tool", content: result, toolCallId: call.id });
    }
  }
  return { status: "max-steps", steps: maxSteps };
}`,
    },
  },

  examples: [
    {
      id: "am-react-loop",
      title: "A ReAct-style agent loop with a scripted model",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Scripted fake model: picks the next action from the observations so far
function fakeModel(messages) {
  const obs = messages.filter((m) => m.role === "tool");
  if (obs.length === 0) {
    return { thought: "I need the order status.", action: { tool: "getOrder", input: { id: "A17" } } };
  }
  if (obs.length === 1) {
    const carrier = JSON.parse(obs[0].content).carrier;
    return { thought: "Shipped; check the carrier ETA.", action: { tool: "getEta", input: { carrier } } };
  }
  return { thought: "I have enough to answer.", final: "Order A17 shipped and arrives " + obs[1].content + "." };
}

const tools = {
  getOrder: ({ id }) => JSON.stringify({ id, status: "shipped", carrier: "ParcelCo" }),
  getEta: ({ carrier }) => (carrier === "ParcelCo" ? "in 2 days" : "unknown"),
};

function runAgent(goal, maxSteps = 5) {
  const messages = [{ role: "user", content: goal }];
  for (let step = 1; step <= maxSteps; step++) {
    const out = fakeModel(messages);
    console.log("step " + step + " thought: " + out.thought);
    if (out.final) return out.final;
    const result = tools[out.action.tool](out.action.input);
    console.log("  act: " + out.action.tool + JSON.stringify(out.action.input) + " -> " + result);
    messages.push({ role: "assistant", content: JSON.stringify(out.action) });
    messages.push({ role: "tool", content: result });
  }
  return "Stopped: step limit reached";
}

console.log(runAgent("Where is my order A17?"));`,
      expectedOutput: `step 1 thought: I need the order status.
  act: getOrder{"id":"A17"} -> {"id":"A17","status":"shipped","carrier":"ParcelCo"}
step 2 thought: Shipped; check the carrier ETA.
  act: getEta{"carrier":"ParcelCo"} -> in 2 days
step 3 thought: I have enough to answer.
Order A17 shipped and arrives in 2 days.`,
      explanation: "The model never runs tools itself: it emits an action, the loop executes it and appends the observation to the message list, and the next model call sees that observation. The step-2 action uses information (the carrier) that only existed after step 1, which is exactly what a fixed workflow could not plan in advance.",
    },
    {
      id: "am-limits",
      title: "Loop detection and recovering from tool errors",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const tools = {
  search: () => { throw new Error("index unavailable"); },
  readCache: () => "$4.2M",
};

function runAgent(model, { maxSteps = 6, maxRepeats = 2 } = {}) {
  const history = [];
  const seen = new Map();
  for (let step = 1; step <= maxSteps; step++) {
    const { action, final } = model(history);
    if (final) return { status: "done", answer: final, steps: step };
    const key = action.tool + JSON.stringify(action.input);
    seen.set(key, (seen.get(key) || 0) + 1);
    if (seen.get(key) > maxRepeats) return { status: "loop-detected", steps: step, tool: action.tool };
    let observation;
    try {
      observation = tools[action.tool](action.input);
    } catch (err) {
      observation = "ERROR: " + err.message; // errors become observations
    }
    console.log("step " + step + ": " + action.tool + " -> " + observation);
    history.push({ action, observation });
  }
  return { status: "max-steps", steps: maxSteps };
}

// A stuck model repeats the same failing action
const stuckModel = () => ({ action: { tool: "search", input: { q: "revenue" } } });
console.log(runAgent(stuckModel));

// An adaptive model reads the error and switches strategy
const adaptiveModel = (history) => {
  const last = history[history.length - 1];
  if (!last) return { action: { tool: "search", input: { q: "revenue" } } };
  if (last.observation.startsWith("ERROR")) return { action: { tool: "readCache", input: { key: "revenue" } } };
  return { final: "Revenue (from cache): " + last.observation };
};
console.log(runAgent(adaptiveModel));`,
      expectedOutput: `step 1: search -> ERROR: index unavailable
step 2: search -> ERROR: index unavailable
{ status: 'loop-detected', steps: 3, tool: 'search' }
step 1: search -> ERROR: index unavailable
step 2: readCache -> $4.2M
{ status: 'done', answer: 'Revenue (from cache): $4.2M', steps: 3 }`,
      explanation: "The loop detector counts identical (tool, input) pairs and stops on the third repetition with a clear status instead of burning the whole step budget. Catching the tool exception and returning it as an observation lets a capable model recover, as the adaptive model does by falling back to the cache.",
    },
    {
      id: "am-summarise",
      title: "Compacting conversation history with a summary",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Rough stand-in for a tokenizer: count whitespace-separated words
const countTokens = (text) => text.split(/\\s+/).filter(Boolean).length;
const total = (msgs) => msgs.reduce((n, m) => n + countTokens(m.content), 0);

// Stand-in for an LLM summarisation call: keeps what the user told us
function summarise(messages) {
  const facts = messages.filter((m) => m.role === "user").map((m) => m.content);
  return "Summary of earlier turns. User said: " + facts.join(" / ");
}

function compact(history, budget, keepLast) {
  if (total(history) <= budget) return history;
  const old = history.slice(0, -keepLast);
  const recent = history.slice(-keepLast);
  return [{ role: "system", content: summarise(old) }, ...recent];
}

const history = [
  { role: "user", content: "My name is Priya and I work on the billing team" },
  { role: "assistant", content: "Nice to meet you Priya. How can I help you today?" },
  { role: "user", content: "Please answer as short bullet lists" },
  { role: "assistant", content: "Understood. I will keep answers short and use bullet lists from now on." },
  { role: "user", content: "How do I export last month's invoices?" },
];

console.log("before:", history.length, "messages,", total(history), "tokens");
const compacted = compact(history, 40, 1);
console.log("after:", compacted.length, "messages,", total(compacted), "tokens");
console.log(compacted[0].content);`,
      expectedOutput: `before: 5 messages, 48 tokens
after: 2 messages, 31 tokens
Summary of earlier turns. User said: My name is Priya and I work on the billing team / Please answer as short bullet lists`,
      explanation: "History exceeds the 40-token budget, so everything except the latest message is replaced by one summary message. The summary keeps the user's name, team and formatting preference but drops the assistant's pleasantries. A real summariser is an LLM call with instructions such as *preserve names, decisions, preferences and open tasks*; the budget check and the keep-last rule stay in code.",
    },
    {
      id: "am-long-term",
      title: "Long-term memory: store facts, recall by relevance",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `class MemoryStore {
  constructor() { this.items = []; }
  remember(text) {
    const words = new Set(text.toLowerCase().match(/[a-z]+/g));
    this.items.push({ id: this.items.length + 1, text, words });
  }
  // Keyword overlap stands in for embedding similarity
  recall(query, k = 2) {
    const q = new Set(query.toLowerCase().match(/[a-z]+/g));
    return this.items
      .map((item) => ({ item, score: [...q].filter((w) => item.words.has(w)).length }))
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score || a.item.id - b.item.id)
      .slice(0, k)
      .map((r) => r.score + " | " + r.item.text);
  }
}

const memory = new MemoryStore();
memory.remember("User prefers TypeScript over JavaScript");
memory.remember("User deploys to Kubernetes on AWS");
memory.remember("The billing team stores data in PostgreSQL");
memory.remember("User dislikes long explanations");

console.log(memory.recall("Which database does the billing team use?"));
console.log(memory.recall("how should the deploy be explained to the user"));`,
      expectedOutput: `[ '3 | The billing team stores data in PostgreSQL' ]
[ '2 | User deploys to Kubernetes on AWS', '1 | User prefers TypeScript over JavaScript' ]`,
      explanation: "Only relevant memories are injected into the context, not the whole store. The second query shows why real systems use **embeddings** instead of keyword overlap: \"deploy\" does not match \"deploys\", and \"explained\" does not match \"explanations\", so the most relevant memory (the user dislikes long explanations) is missed. The first query's score of 3 also includes the stop word \"the\", another weakness of raw keyword overlap. Semantic similarity would catch both (see *Embeddings* and the RAG module).",
    },
    {
      id: "am-approval",
      title: "Real-world: human approval for risky actions",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const RISKY = new Set(["refund", "deleteRecords", "sendEmail"]);

async function execute(action, approve) {
  if (RISKY.has(action.tool)) {
    const approved = await approve(action);
    if (!approved) return { tool: action.tool, status: "rejected" }; // returned to the model as an observation
  }
  return { tool: action.tool, status: "executed" };
}

// Simulated reviewer policy: approve small refunds only
const reviewer = async (action) => action.tool === "refund" && action.input.amount < 100;

const proposed = [
  { tool: "lookupOrder", input: { id: 9 } },
  { tool: "refund", input: { amount: 40 } },
  { tool: "refund", input: { amount: 900 } },
  { tool: "deleteRecords", input: { table: "orders" } },
];

for (const action of proposed) {
  console.log(await execute(action, reviewer));
}`,
      expectedOutput: `{ tool: 'lookupOrder', status: 'executed' }
{ tool: 'refund', status: 'executed' }
{ tool: 'refund', status: 'rejected' }
{ tool: 'deleteRecords', status: 'rejected' }`,
      explanation: "Read-only tools run freely; tools with side effects pass through an approval gate implemented in code, so the model cannot skip it. In a real product `approve` would pause the run, notify a person and resume when they decide; the rejection is fed back to the model so it can explain or choose another path.",
    },
  ],

  internals: `### What happens on every agent step

Each iteration is a **full, stateless model call**. The provider does not remember the previous step; your code resends the system prompt, tool definitions and the growing message history every time. Consequences:

- **Cost grows roughly quadratically** with the number of steps if history is never compacted: step *n* re-sends the tokens of all previous steps. Prompt caching (offered by major providers for repeated prompt prefixes) reduces the cost and latency of the unchanged prefix, which is why stable content (system prompt, tool definitions) should come first.
- **Attention dilutes over long contexts.** Models are generally less reliable at using information buried in the middle of a very long context, so a compact, relevant context often beats a complete one.

### How memory systems are usually built

- **Summaries** are produced by an extra LLM call, triggered by a token threshold, and stored with the conversation.
- **Long-term facts** are extracted ("write down anything worth remembering") and stored as text plus an embedding; on each turn the top-*k* most similar facts are retrieved and inserted into the system prompt.
- Some systems give the agent explicit memory tools (\`saveMemory\`, \`searchMemory\`) so the model decides what to store, an approach explored in research such as MemGPT. Others write memory files the agent reads at the start of each run.

### Reliability maths

If each step succeeds independently with probability *p*, an *n*-step run succeeds with probability *pⁿ*. This is why agents benefit from verification steps (run the tests, re-read the record) and from shortening tasks: going from 10 steps to 5 at *p* = 0.95 raises end-to-end success from about 60% to about 77%.

> [!WARNING]
> Agents are non-deterministic: the same goal can produce different action sequences across runs. Test them with many runs per scenario and measure success rates rather than relying on one passing demo.`,

  mistakes: [
    {
      title: "No step limit or budget",
      explanation: "Relying on the model to decide when to stop means a confused agent can loop indefinitely, multiplying cost. Enforce limits in code.",
      wrong: { language: "javascript", code: `while (true) {
  const turn = await callModel(messages);
  if (turn.final) return turn.final;
  messages.push(...(await runTools(turn)));
}` },
      right: { language: "javascript", code: `for (let step = 1; step <= MAX_STEPS; step++) {
  if (spentTokens > TOKEN_BUDGET) return { status: "budget-exceeded" };
  const turn = await callModel(messages);
  if (turn.final) return { status: "done", answer: turn.final };
  messages.push(...(await runTools(turn)));
}
return { status: "max-steps" };` },
    },
    {
      title: "Crashing on tool errors instead of reporting them",
      explanation: "An unhandled exception ends the run and wastes the work done so far. Return the error text as the tool result so the model can retry with different input or choose another tool. Keep messages informative but free of secrets and stack traces.",
      wrong: { language: "javascript", code: `const result = await tools[call.name](call.input); // throws → whole run fails` },
      right: { language: "javascript", code: `let result;
try {
  result = await tools[call.name](call.input);
} catch (err) {
  result = "ERROR: " + err.message; // the model sees it and can adapt
}` },
    },
    {
      title: "Keeping the entire history forever",
      explanation: "Unbounded history eventually exceeds the context window, and long before that it raises cost and latency and dilutes attention. Summarise or trim older turns and move durable facts to long-term memory.",
    },
    {
      title: "Trusting summaries as the only copy of important facts",
      explanation: "Each summarisation pass is lossy, and repeated summaries of summaries drift. Store identifiers, decisions and user preferences explicitly (structured memory or a database) instead of hoping they survive.",
    },
    {
      title: "Letting the model approve its own risky actions",
      explanation: "An instruction like \"ask the user before deleting\" in the prompt is not a control: the model can ignore it or be manipulated by injected text. Enforce approval for side-effecting tools in the code that executes them.",
    },
  ],

  bestPractices: [
    "Enforce maximum steps, a token or cost budget and a timeout in code, and return an explicit status when a limit is hit.",
    "Return tool errors as observations; detect repeated identical actions and stop or change strategy.",
    "Design tools for the model: clear names, precise descriptions, strict input schemas and concise, relevant outputs.",
    "Keep stable content (system prompt, tool definitions) at the start of the context so provider prompt caching can reuse it.",
    "Keep recent turns verbatim, summarise older ones, and store durable facts in a structured long-term store.",
    "Require human approval for irreversible or high-impact actions, enforced by the tool executor.",
    "Trace every step (input, tool calls, observations, tokens, latency) and evaluate agents on many runs per scenario.",
  ],

  interview: [
    {
      question: "Describe the core loop of an LLM agent.",
      answer: "Build the context (instructions, memory, history, tool definitions), call the model, and inspect the response. If it contains tool calls, validate and execute them (with approval for risky ones), append the results as observations and loop. If it is a final answer, stop. Code enforces stopping conditions: step limit, budget, timeout and loop detection.",
      level: "intermediate",
    },
    {
      question: "LLMs are stateless. How does an agent remember things?",
      answer: "The application stores state and re-injects it into each request. Short-term memory is the recent message history; older history is summarised; durable facts are stored in a database or vector store and retrieved by relevance; working memory can be a scratchpad the agent updates; episodic memory records past runs. All of it competes for the context window, so it must be selected and compacted.",
      level: "intermediate",
    },
    {
      question: "Why do long agent tasks fail more often than short ones, and what can you do about it?",
      answer: "Errors compound: with per-step success probability p, an n-step task succeeds with roughly pⁿ. Long contexts also dilute attention and increase drift. Mitigations: shorter tasks or decomposition into workflows, verification steps (run tests, re-read results), better tools that do more per call, history compaction, loop detection and human checkpoints.",
      level: "advanced",
    },
    {
      question: "When would you choose a multi-agent design over a single agent?",
      answer: "When the problem splits into genuinely independent sub-problems that benefit from parallel exploration or very different instructions/tools, such as broad research across many sources. Otherwise a single agent with good tools is cheaper and easier to debug; multi-agent systems multiply tokens and introduce coordination failures.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "am-ex-run-agent",
      title: "Agent loop with limits and error observations",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `runAgent(model, tools, maxSteps)`. `model(history)` returns either `{ final }` or `{ tool, input }`. On each step: if the model returns `final`, return `{ status: \"done\", answer: final, steps: step }`. Otherwise run `tools[tool](input)` and push `{ tool, input, observation }` to `history`. If the tool is missing, the observation is `\"ERROR: unknown tool <name>\"`; if it throws, the observation is `\"ERROR: \" + err.message`. If `maxSteps` steps pass without a final answer, return `{ status: \"max-steps\", steps: maxSteps }`.",
      requirements: ["Count steps starting at 1", "Turn missing tools and exceptions into ERROR observations", "Never exceed maxSteps model calls"],
      input: "runAgent((h) => h.length ? { final: \"sum=\" + h[0].observation } : { tool: \"add\", input: [2, 3] }, { add: (xs) => xs[0] + xs[1] }, 5)",
      expectedOutput: "{ status: 'done', answer: 'sum=5', steps: 2 }",
      starter: `function runAgent(model, tools, maxSteps) {
  const history = [];
  // Loop: call the model, return on final, otherwise run the tool and record the observation.
  return { status: "max-steps", steps: maxSteps };
}
`,
      hints: [
        "Use `for (let step = 1; step <= maxSteps; step++)` and call `model(history)` once per iteration.",
        "Check `if (!tools[out.tool])` before calling it; wrap the call in try/catch.",
        "Push `{ tool: out.tool, input: out.input, observation }` after computing the observation.",
      ],
      tests: [
        { description: "immediate final answer", call: `runAgent(() => ({ final: "hi" }), {}, 3)`, expected: { status: "done", answer: "hi", steps: 1 } },
        { description: "one tool call then answer", call: `runAgent((h) => h.length ? { final: "sum=" + h[0].observation } : { tool: "add", input: [2, 3] }, { add: (xs) => xs[0] + xs[1] }, 5)`, expected: { status: "done", answer: "sum=5", steps: 2 } },
        { description: "step limit", call: `runAgent(() => ({ tool: "noop", input: null }), { noop: () => "ok" }, 3)`, expected: { status: "max-steps", steps: 3 } },
        { description: "tool exception becomes an observation", call: `runAgent((h) => h.length ? { final: h[0].observation } : { tool: "boom", input: null }, { boom: () => { throw new Error("down"); } }, 3)`, expected: { status: "done", answer: "ERROR: down", steps: 2 } },
        { description: "unknown tool", call: `runAgent((h) => h.length ? { final: h[0].observation } : { tool: "nope", input: 1 }, {}, 2)`, expected: { status: "done", answer: "ERROR: unknown tool nope", steps: 2 }, hidden: true },
      ],
      solution: `function runAgent(model, tools, maxSteps) {
  const history = [];
  for (let step = 1; step <= maxSteps; step++) {
    const out = model(history);
    if (out.final !== undefined) return { status: "done", answer: out.final, steps: step };
    let observation;
    if (!tools[out.tool]) {
      observation = "ERROR: unknown tool " + out.tool;
    } else {
      try {
        observation = tools[out.tool](out.input);
      } catch (err) {
        observation = "ERROR: " + err.message;
      }
    }
    history.push({ tool: out.tool, input: out.input, observation });
  }
  return { status: "max-steps", steps: maxSteps };
}`,
      explanation: "The loop is bounded by `maxSteps`, so it always terminates. Missing tools and exceptions are converted into observations, giving the model a chance to recover instead of crashing the run. The returned status tells the caller whether the answer is complete.",
    },
    {
      kind: "code",
      id: "am-ex-compact",
      title: "Compact history to a token budget",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `compactHistory(messages, budget, keepLast)`. Count tokens as whitespace-separated words across all `content` strings. If the total is `<= budget`, return `messages` unchanged. Otherwise keep the last `keepLast` messages verbatim and replace all earlier messages with a single message `{ role: \"system\", content: \"Summary: \" + <earlier user contents joined with \"; \"> }`. If there are no earlier messages, return the messages unchanged.",
      requirements: ["Count words, not characters", "Keep the last keepLast messages verbatim", "Summarise only earlier user messages"],
      input: "compactHistory([{ role: \"user\", content: \"I like tea\" }, { role: \"assistant\", content: \"Noted, tea it is\" }, { role: \"user\", content: \"Recommend a cafe\" }], 5, 1)",
      expectedOutput: "[ { role: 'system', content: 'Summary: I like tea' }, { role: 'user', content: 'Recommend a cafe' } ]",
      starter: `function compactHistory(messages, budget, keepLast) {
  return messages;
}
`,
      hints: [
        "Word count: `text.split(/\\s+/).filter(Boolean).length`.",
        "`messages.slice(0, -keepLast)` and `messages.slice(-keepLast)` split old and recent, but be careful when `keepLast` is 0 or larger than the array.",
        "Use `Math.max(0, messages.length - keepLast)` as the split index.",
      ],
      tests: [
        { description: "under budget: unchanged", call: `compactHistory([{ role: "user", content: "hi there" }], 10, 1)`, expected: [{ role: "user", content: "hi there" }] },
        { description: "over budget: summary plus last message", call: `compactHistory([{ role: "user", content: "I like tea" }, { role: "assistant", content: "Noted, tea it is" }, { role: "user", content: "Recommend a cafe" }], 5, 1)`, expected: [{ role: "system", content: "Summary: I like tea" }, { role: "user", content: "Recommend a cafe" }] },
        { description: "joins several user messages", call: `compactHistory([{ role: "user", content: "a b" }, { role: "user", content: "c d" }, { role: "assistant", content: "e f" }, { role: "user", content: "g" }], 3, 2)`, expected: [{ role: "system", content: "Summary: a b; c d" }, { role: "assistant", content: "e f" }, { role: "user", content: "g" }] },
        { description: "nothing older to summarise", call: `compactHistory([{ role: "user", content: "one two three" }], 1, 3)`, expected: [{ role: "user", content: "one two three" }], hidden: true },
      ],
      solution: `function compactHistory(messages, budget, keepLast) {
  const count = (text) => text.split(/\\s+/).filter(Boolean).length;
  const total = messages.reduce((n, m) => n + count(m.content), 0);
  if (total <= budget) return messages;
  const split = Math.max(0, messages.length - keepLast);
  const old = messages.slice(0, split);
  if (old.length === 0) return messages;
  const recent = messages.slice(split);
  const summary = old.filter((m) => m.role === "user").map((m) => m.content).join("; ");
  return [{ role: "system", content: "Summary: " + summary }, ...recent];
}`,
      explanation: "The budget check avoids paying for a summarisation call when it is not needed. Computing the split index with `Math.max` handles `keepLast` values larger than the history. In production the summary would come from an LLM call, but the decision of *when* and *what* to compact lives in code like this.",
    },
    {
      kind: "code",
      id: "am-ex-loop",
      title: "Detect a repeating action",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `detectLoop(actions, maxRepeats)`. Each action is `{ tool, input }`. Two actions are identical when `tool` and `JSON.stringify(input)` are equal. Return the index of the first action whose occurrence count (including itself) exceeds `maxRepeats`, or `-1` if none does.",
      requirements: ["Compare tool name and serialised input", "Return the index of the first violation", "Return -1 when there is no loop"],
      input: "detectLoop([{ tool: \"a\", input: 1 }, { tool: \"a\", input: 1 }, { tool: \"a\", input: 1 }], 2)",
      expectedOutput: "2",
      starter: `function detectLoop(actions, maxRepeats) {
  return -1;
}
`,
      hints: ["Build a string key such as `tool + \"|\" + JSON.stringify(input)`.", "Keep counts in a `Map` and check after incrementing."],
      tests: [
        { description: "third repeat with limit 2", call: `detectLoop([{ tool: "a", input: 1 }, { tool: "a", input: 1 }, { tool: "a", input: 1 }], 2)`, expected: 2 },
        { description: "different inputs are not a loop", call: `detectLoop([{ tool: "a", input: 1 }, { tool: "a", input: 2 }, { tool: "a", input: 3 }], 1)`, expected: -1 },
        { description: "interleaved repeats", call: `detectLoop([{ tool: "s", input: { q: "x" } }, { tool: "r", input: null }, { tool: "s", input: { q: "x" } }], 1)`, expected: 2 },
        { description: "empty list", call: `detectLoop([], 1)`, expected: -1, hidden: true },
      ],
      solution: `function detectLoop(actions, maxRepeats) {
  const counts = new Map();
  for (let i = 0; i < actions.length; i++) {
    const key = actions[i].tool + "|" + JSON.stringify(actions[i].input);
    const n = (counts.get(key) || 0) + 1;
    counts.set(key, n);
    if (n > maxRepeats) return i;
  }
  return -1;
}`,
      explanation: "Serialising the input gives a cheap identity for an action. Note that `JSON.stringify` depends on property order, so `{a:1,b:2}` and `{b:2,a:1}` differ; production code may canonicalise keys first. Detecting the repeat early saves the remaining step budget.",
    },
  ],

  quiz: [
    {
      id: "am-q-stateless",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "An LLM API remembers previous requests from the same API key, so an agent only needs to send the newest message each step.",
      answer: false,
      explanation: "Model calls are stateless. The application must resend instructions, tool definitions and relevant history on every call (some providers offer server-side conversation state as a convenience, but it is still your history being replayed into the context).",
    },
    {
      id: "am-q-errors",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A tool used by your agent occasionally throws a timeout error. What is the best default handling?",
      options: [
        "Let the exception crash the run so a developer notices",
        "Return the error message to the model as the tool result and keep the loop running within its limits",
        "Silently return an empty string",
        "Remove the tool from the agent",
      ],
      answer: 1,
      optionNotes: ["Crashing discards all progress and gives the model no chance to recover.", null, "An empty result hides the failure and may lead the model to wrong conclusions.", "Removing the tool is an overreaction to a transient error."],
      explanation: "Errors as observations let the model retry or switch strategy, while step limits and loop detection prevent endless retries. Also log the error for monitoring.",
    },
    {
      id: "am-q-compound",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Each step of an agent succeeds independently with probability 0.9. Approximately how likely is a 5-step run to succeed end to end?",
      options: ["90%", "about 59%", "about 45%", "50%"],
      answer: 1,
      optionNotes: ["That is the per-step success rate, not the run's.", null, "0.9^5 is about 0.59, not 0.45.", "There is no reason for exactly 50%."],
      explanation: "0.9⁵ ≈ 0.59. Small per-step error rates compound, which is why verification steps and shorter tasks improve agent reliability.",
    },
    {
      id: "am-q-memory",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are reasonable places to keep an agent's memory? (Select all that apply)",
      options: [
        "Recent messages sent with every request",
        "A summary that replaces older turns",
        "A vector store of facts retrieved by similarity",
        "The model's weights, updated after every conversation",
      ],
      answers: [0, 1, 2],
      optionNotes: [null, null, null, "Inference does not update weights; fine-tuning is a separate, offline process."],
      explanation: "Short-term memory, summaries and long-term retrieval stores are all application-managed. The weights are fixed during inference.",
    },
    {
      id: "am-q-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this log?",
      code: { language: "javascript", code: `let step = 0;
const model = () => ({ tool: "search" });
for (step = 1; step <= 3; step++) {
  if (model().final) break;
}
console.log(step);` },
      options: ["3", "4", "1", "undefined"],
      answer: 1,
      optionNotes: ["The loop increments `step` once more before the condition `step <= 3` fails.", null, "The model never returns `final`, so the loop never breaks early.", "`step` is declared and assigned numbers."],
      explanation: "The model never returns a final answer, so the loop runs for step 1, 2 and 3; after the third iteration `step` becomes 4, the condition fails and 4 is logged. This is the kind of off-by-one detail to handle when reporting \"steps used\".",
    },
    {
      id: "am-q-approval",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "A team enforces human approval for refunds by adding \"Always ask the user before issuing a refund\" to the system prompt. What is wrong?",
      options: [
        "Nothing; models always follow system prompts",
        "The instruction is not enforced: the model can skip it or be manipulated, so approval must be implemented in the tool executor",
        "System prompts cannot mention tools",
        "Refunds should never be automated",
      ],
      answer: 1,
      optionNotes: ["Models usually follow instructions but not reliably, and injected content can override them.", null, "System prompts frequently describe tool usage.", "Automating refunds with controls is common; the issue is where the control lives."],
      explanation: "Prompts guide behaviour; code enforces policy. Gate side-effecting tools in the executor so no model output can bypass the approval step.",
    },
  ],

  recap: [
    "An agent is a model choosing actions in a loop; code executes tools and enforces limits.",
    "ReAct interleaves reasoning, actions and observations; native tool calling implements the same loop.",
    "Enforce step limits, budgets, timeouts and loop detection; return explicit statuses.",
    "Tool errors should become observations so the model can recover.",
    "Memory is application-managed: short-term history, summaries, scratchpads, long-term and episodic stores.",
    "Summarise old turns under a token budget, but store critical facts explicitly.",
    "Gate risky actions with human approval in code; errors compound across steps, so verify.",
  ],

  flashcards: [
    { id: "am-fc-agent", kind: "definition", front: "What is an AI agent?", back: "An LLM that repeatedly chooses actions (tool calls), observes results and decides when it is done, inside a loop with code-enforced limits." },
    { id: "am-fc-react", kind: "concept", front: "What does ReAct stand for?", back: "**Re**asoning + **Act**ing: interleaving thoughts, actions and observations so reasoning is grounded in tool results." },
    { id: "am-fc-stateless", kind: "concept", front: "Where does agent memory live?", back: "In your application: message history, summaries, scratchpads and long-term stores re-injected into each request. The model is stateless." },
    { id: "am-fc-compound", kind: "interview", front: "Why do long agent runs fail more?", back: "Errors compound: success ≈ pⁿ for n steps with per-step success p. 0.95¹⁰ ≈ 0.60." },
    { id: "am-fc-approval", kind: "mistake", front: "Where should human approval for risky tools be enforced?", back: "In the code that executes tools, not only in the prompt." },
  ],

  references: [
    { label: "ReAct: Synergizing Reasoning and Acting in Language Models (Yao et al.)", url: "https://arxiv.org/abs/2210.03629" },
    { label: "MemGPT: Towards LLMs as Operating Systems (Packer et al.)", url: "https://arxiv.org/abs/2310.08560" },
    { label: "Anthropic: Building effective agents", url: "https://www.anthropic.com/engineering/building-effective-agents" },
    { label: "Anthropic docs: Tool use", url: "https://docs.anthropic.com/en/docs/build-with-claude/tool-use/overview" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                     */
/* -------------------------------------------------------------------------- */

const agents: Module = {
  slug: "agents",
  title: "Agentic Workflows and AI Agents",
  level: "advanced",
  introduction: `Single LLM calls answer questions; real products often need several calls, tools and decisions chained together. This module starts with **agentic workflows** (code-controlled patterns: chaining, routing, parallelisation, orchestrator-workers, evaluator-optimizer), then moves to **autonomous agents** that choose their own actions in a loop, and the **memory** systems that let them work across long tasks and conversations. Every pattern is simulated with deterministic fake models so you can run and test it locally.`,
  objectives: [
    "Choose between a single call, a workflow and an autonomous agent for a given problem",
    "Implement the five core workflow patterns with gates and stopping conditions",
    "Build an agent loop with step limits, loop detection, error recovery and approval gates",
    "Design a memory strategy combining recent history, summaries and long-term retrieval",
  ],
  lessons: [agenticWorkflows, aiAgentsAndMemory],
  quiz: [
    {
      id: "ag-mq-choose",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You must extract fields from invoices, validate totals and write a one-line summary. The steps never change. What should you build?",
      options: ["An autonomous agent with three tools", "A prompt chain with a validation gate", "A multi-agent system", "Voting with five samples for every step"],
      answer: 1,
      optionNotes: ["The steps are known; letting a model choose them adds cost and variance.", null, "Far more complexity than needed.", "Voting multiplies cost; use it only where a single sample is unreliable and stakes are high."],
      explanation: "Known, fixed steps are a workflow. A chain with a code gate (totals add up) is predictable, cheap and testable.",
    },
    {
      id: "ag-mq-limits",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which stopping conditions should an agent loop enforce in code? (Select all that apply)",
      options: ["Maximum number of steps", "Token or cost budget", "Repeated identical actions", "The model saying it is confident"],
      answers: [0, 1, 2],
      optionNotes: [null, null, null, "Self-reported confidence is not a reliable control."],
      explanation: "Steps, budget, loop detection (and timeouts) are enforced by code. A final answer from the model is a normal termination signal, but confidence claims are not a safety limit.",
    },
    {
      id: "ag-mq-memory",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Why do agents summarise older conversation turns?",
      options: [
        "To update the model's weights",
        "To keep the context within a token budget while preserving important information",
        "Because APIs reject more than 10 messages",
        "To make responses deterministic",
      ],
      answer: 1,
      optionNotes: ["Inference never updates weights.", null, "Limits are about tokens, not a fixed message count.", "Summarisation does not make sampling deterministic."],
      explanation: "History grows every turn. Summaries keep cost, latency and context usage bounded while retaining key facts.",
    },
    {
      id: "ag-mq-voting",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Running three LLM calls in parallel with `Promise.all` reduces the total number of tokens billed compared with running them sequentially.",
      answer: false,
      explanation: "Parallelism reduces wall-clock latency, not tokens. Each call is billed separately.",
    },
    {
      id: "ag-mq-orchestrator",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "An orchestrator LLM returns a list of shell commands, and workers execute each command directly. What is the most serious problem?",
      options: [
        "Workers should run sequentially",
        "The plan is untrusted model output executed without validation or an allowlist",
        "Shell commands are slower than API calls",
        "The orchestrator should use a smaller model",
      ],
      answer: 1,
      optionNotes: ["Ordering is secondary to safety here.", null, "Speed is not the main concern.", "Model size does not fix the missing control."],
      explanation: "Model output, including plans, can be wrong or manipulated by injected content. Validate it against allowed actions and limits, and require approval for dangerous operations.",
    },
  ],
  assignment: {
    title: "Build a support triage workflow with an escalation agent",
    brief: "Implement, with deterministic fake model functions, a support system that routes incoming tickets and hands complex cases to a small agent with tools and memory.",
    requirements: [
      "A router that classifies tickets into billing, technical or general with a confidence threshold and a default route",
      "A billing chain (extract amount → validate with a code gate → draft reply) that stops when the gate fails",
      "An agent for technical tickets with at least two tools, a step limit, loop detection and error observations",
      "History compaction that summarises older turns when a word-count budget is exceeded",
      "Approval gating for a `refund` tool, enforced in the tool executor",
    ],
    acceptanceCriteria: [
      "Running the script prints a trace for each ticket showing route, steps and final status",
      "A ticket that makes the agent repeat a failing tool ends with status `loop-detected`",
      "A refund over the approval limit is rejected and the rejection is visible in the trace",
      "History passed to the model never exceeds the configured budget",
    ],
    stretchGoals: [
      "Add an evaluator-optimizer pass that checks drafted replies against a tone rubric",
      "Persist long-term facts per customer and recall the top 2 by keyword overlap",
    ],
  },
  summary: [
    "Prefer the simplest design: single call → workflow → agent, adding complexity only when evaluation justifies it.",
    "Workflow patterns: chaining with gates, routing, parallelisation (sectioning/voting), orchestrator-workers, evaluator-optimizer.",
    "Agents loop over think → act → observe; code enforces steps, budgets, loop detection and approvals.",
    "LLMs are stateless; memory is recent history, summaries and retrieved long-term facts managed by your application.",
    "Errors compound across steps, so verify results, shorten tasks and test agents over many runs.",
  ],
};

export default agents;
