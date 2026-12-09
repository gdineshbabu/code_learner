import type { Lesson } from "@/types/content";

const tddAndTestDesign: Lesson = {
  slug: "tdd-and-test-design",
  title: "TDD and Test Design: Boundaries, Properties and Flaky Tests",
  level: "advanced",
  minutes: 45,
  summary: "Test-driven development with the red-green-refactor cycle, systematic test case design with equivalence partitioning and boundary values, table-driven and property-based tests, naming, flaky tests and mutation testing.",
  objectives: [
    "Apply the red-green-refactor cycle to grow a function test by test",
    "Choose test inputs systematically with equivalence partitioning and boundary value analysis",
    "Write table-driven tests and explain the idea behind property-based testing",
    "Diagnose and fix the common causes of flaky tests",
    "Explain what mutation testing measures and why it complements coverage",
  ],
  keyConcepts: ["Test-driven development", "Red-green-refactor", "Equivalence partitioning", "Boundary value analysis", "Table-driven tests", "Property-based testing", "Shrinking", "Flaky test", "Mutation testing", "Test naming"],

  what: `**Test-driven development (TDD)** is a workflow in which you write a small failing test *before* the code that makes it pass. Kent Beck described it as a short loop:

1. **Red**: write one test for the next small piece of behaviour and watch it fail.
2. **Green**: write the simplest code that makes it pass.
3. **Refactor**: clean up the code (and the tests) while all tests stay green.

**Test design** is the separate skill of choosing *which* test cases to write. Techniques such as **equivalence partitioning**, **boundary value analysis**, **table-driven tests** and **property-based testing** turn "try a few values" into a systematic search for the inputs most likely to expose bugs. **Mutation testing** then measures whether the resulting tests actually detect bugs.`,

  why: `Writing tests after the fact tends to produce tests shaped by the code you already wrote, including its blind spots, and code that is hard to test because nobody needed to test it while designing it. TDD forces you to state the expected behaviour first, keeps the design testable (small functions, injected dependencies), and gives a regression suite as a side effect.

Independently of TDD, most bugs cluster at **edges**: empty lists, the last valid value, off-by-one comparisons, combinations of flags. Random "happy path" examples rarely hit them. Systematic test design finds them with few tests. And **flaky tests**, which pass and fail without code changes, destroy trust in a suite: once developers learn to click "re-run", real failures get ignored too. Knowing their causes is essential to keeping CI useful.`,

  how: `**TDD in practice.** Start from a list of examples ("0 seconds → \`0s\`", "61 → \`1m 1s\`", ...), ordered from simplest to hardest. Take one, write the test, see it fail for the *right reason* (the assertion, not a typo), make it pass with minimal code, refactor, repeat. Each step takes a minute or two, so you are never far from working code.

**Designing inputs.**

- **Equivalence partitioning** splits the input domain into classes the specification treats the same way (for example weight 0-1 kg, 1-5 kg, 5-20 kg, invalid). One representative per class is enough.
- **Boundary value analysis** then tests at and on both sides of every boundary (\`1\`, \`1.01\`, \`5\`, \`5.01\` ...), because \`<\` vs \`<=\` mistakes live there.
- **Table-driven tests** express those cases as data rows run by one loop, so adding a case is one line.
- **Property-based testing** generates hundreds of random inputs and checks *properties* that must always hold ("output is sorted", "decode(encode(x)) equals x"), then **shrinks** a failing input to the smallest counterexample.`,

  subtopics: [
    {
      title: "Red-green-refactor",
      body: `The cycle has rules that make it work:

- **Write only enough test to fail.** One behaviour at a time. A test that fails because a function does not exist yet counts as red.
- **Write only enough code to pass.** Even hard-coding a return value is allowed; the next test forces generalisation ("triangulation").
- **Refactor on green only.** Remove duplication, rename, extract functions (Module 2), with the tests as a safety net.
- **See every test fail once.** A test you never saw fail might not be able to fail, for example because it asserts on the wrong variable.

TDD is a design tool as much as a testing tool: writing the test first makes you use the API before it exists, which exposes awkward signatures and hidden dependencies early. It works best for logic with clear inputs and outputs; for exploratory UI work or spikes many teams write tests right after instead, then keep the discipline for the core domain.`,
    },
    {
      title: "Equivalence partitioning and boundary value analysis",
      body: `Suppose shipping costs **5** for weights up to 1 kg, **10** up to 5 kg, **25** up to 20 kg, and heavier or non-positive weights are rejected.

| Partition | Representative | Boundaries to test |
|---|---|---|
| invalid: ≤ 0 | -3 | 0 |
| small: (0, 1] | 0.5 | 0.01, 1 |
| medium: (1, 5] | 3 | 1.01, 5 |
| large: (5, 20] | 12 | 5.01, 20 |
| invalid: > 20 | 50 | 20.01 |

Five representatives check that each rule exists; the boundary values check that each rule **starts and stops in the right place**. Writing \`weight < 5\` instead of \`weight <= 5\` passes every representative and fails only at exactly \`5\`. The same thinking applies to strings (empty, one character, maximum length), collections (empty, one, many) and dates (end of month, leap day, daylight-saving changes).`,
    },
    {
      title: "Table-driven tests and test naming",
      body: `When many cases exercise the same function, list them as data and loop:

- Vitest/Jest: \`it.each([...])("formats %s", ...)\`.
- \`node:test\`: a plain \`for\` loop calling \`test()\` per row (each row becomes its own named test).

Good names make failures self-explanatory. A common pattern is **"<unit> <does what> when <condition>"**: \`shippingCost rejects weights above 20 kg\`. Avoid names like \`test1\` or \`works\`; the name is what you read in a CI log at 2 a.m. Group related cases with \`describe\` blocks named after the unit or scenario.`,
      code: {
        language: "javascript",
        code: `// Vitest
it.each([
  [0.5, 5],
  [1, 5],
  [1.01, 10],
  [5, 10],
  [20, 25],
])("shippingCost(%d kg) is %d", (weight, cost) => {
  expect(shippingCost(weight)).toBe(cost);
});

// node:test
for (const [weight, cost] of cases) {
  test(\`shippingCost(\${weight} kg) is \${cost}\`, () => {
    assert.equal(shippingCost(weight), cost);
  });
}`,
      },
    },
    {
      title: "Property-based testing",
      body: `Example-based tests check specific inputs you thought of. **Property-based tests** check rules over inputs a generator thinks of. Typical properties:

- **Round-trip**: \`parse(format(x))\` equals \`x\`; \`decode(encode(x))\` equals \`x\`.
- **Invariants**: sorting keeps the same length and elements, and the result is ordered.
- **Idempotence**: \`normalize(normalize(x))\` equals \`normalize(x)\`.
- **Oracle**: a fast implementation agrees with a slow obviously-correct one.

Libraries such as **fast-check** (JavaScript) or Hypothesis (Python) generate inputs, run the property hundreds of times, and when it fails **shrink** the input to a minimal counterexample (\`[1, 0, 1]\` rather than a 40-element array). They use a seed so a failure can be replayed exactly.`,
      code: {
        language: "javascript",
        code: `import fc from "fast-check";
import { test } from "vitest";

test("unique never returns duplicates", () => {
  fc.assert(
    fc.property(fc.array(fc.integer()), (xs) => {
      const out = unique(xs);
      return new Set(out).size === out.length;
    }),
  );
});`,
      },
    },
    {
      title: "Flaky tests: causes and fixes",
      body: `A **flaky test** passes and fails on the same code. Common causes and fixes:

| Cause | Symptom | Fix |
|---|---|---|
| Real time / dates | fails at midnight, month end, in another timezone | inject a clock, fake timers, fixed TZ in CI |
| Fixed sleeps | \`await sleep(500)\` too short on a slow CI machine | await the actual event or poll with a condition (Playwright auto-waits) |
| Shared state / order dependence | fails only when run with other tests or in parallel | fresh state per test, unique data per test, reset DB |
| Randomness | fails one run in fifty | inject or seed the random source |
| Unordered results | asserting array order from a query without \`ORDER BY\` or from \`Promise.all\` race | sort before asserting or assert as a set |
| Real network | third-party outage fails your build | stub external HTTP; test the real API in a separate contract job |

Treat flakiness as a bug: **quarantine** the test (mark it and track it) so the main build stays trustworthy, then fix the root cause. Blanket automatic retries only hide the problem.`,
    },
    {
      title: "Mutation testing",
      body: `**Mutation testing** measures test effectiveness. A tool (Stryker for JavaScript/TypeScript) makes many small changes to your code, called **mutants**: \`>=\` becomes \`>\`, \`+\` becomes \`-\`, a condition becomes \`true\`, a return value is removed. It runs the test suite against each mutant:

- If some test fails, the mutant is **killed**: good, the tests noticed the bug.
- If all tests pass, the mutant **survived**: there is a behaviour change no test detects.

The **mutation score** is killed / total. Surviving mutants point at precisely the missing assertion or boundary case. It is computationally expensive (the suite runs once per mutant), so teams usually run it on critical modules or on changed files only.`,
    },
  ],

  syntax: {
    body: "The shape of a TDD cycle as it appears in code: one new test, minimal implementation, then refactor.",
    code: {
      language: "javascript",
      code: `// 1. RED: a new test for the next behaviour
it("formats minutes and seconds", () => {
  expect(formatDuration(61)).toBe("1m 1s");
});
// run: FAIL  expected "1m 1s", received "61s"

// 2. GREEN: the simplest change that passes all tests so far
function formatDuration(s) {
  if (s >= 60) return Math.floor(s / 60) + "m " + (s % 60) + "s";
  return s + "s";
}
// run: PASS

// 3. REFACTOR: improve structure, tests stay green
// then pick the next example from the list: 3600 -> "1h"`,
    },
  },

  examples: [
    {
      id: "tdd-format-duration",
      title: "TDD walkthrough: formatDuration",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Example list written before any code, simplest first:
const cases = [
  [0, "0s"],        // cycle 1: return "0s" (hard-coded is fine)
  [45, "45s"],      // cycle 2: forces return s + "s"
  [61, "1m 1s"],    // cycle 3: introduces minutes
  [120, "2m"],      // cycle 4: drop zero parts
  [3661, "1h 1m 1s"], // cycle 5: introduces hours
  [7200, "2h"],
];

// Result after five red-green-refactor cycles.
// The refactor step turned three if/else branches into a units table.
const UNITS = [["h", 3600], ["m", 60], ["s", 1]];

function formatDuration(totalSeconds) {
  if (totalSeconds === 0) return "0s";
  const parts = [];
  let rest = totalSeconds;
  for (const [label, size] of UNITS) {
    const amount = Math.floor(rest / size);
    rest -= amount * size;
    if (amount > 0) parts.push(amount + label);
  }
  return parts.join(" ");
}

for (const [input, expected] of cases) {
  const actual = formatDuration(input);
  console.log((actual === expected ? "PASS " : "FAIL ") + input + " -> " + actual);
}`,
      expectedOutput: `PASS 0 -> 0s
PASS 45 -> 45s
PASS 61 -> 1m 1s
PASS 120 -> 2m
PASS 3661 -> 1h 1m 1s
PASS 7200 -> 2h`,
      explanation: "Each row was added as a failing test before the code that satisfies it. Early cycles allow naive code (`return \"0s\"`); later examples force the general solution. The final refactor replaced branching with a data table, and the existing tests proved the refactor safe. The example list itself doubles as a table-driven test.",
    },
    {
      id: "boundary-values",
      title: "Boundary values catch what representatives miss",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Spec: (0,1] kg -> 5, (1,5] -> 10, (5,20] -> 25, otherwise error
function shippingCost(kg) {
  if (kg <= 0 || kg > 20) throw new RangeError("unsupported weight");
  if (kg <= 1) return 5;
  if (kg < 5) return 10;   // bug: should be <= 5
  return 25;
}

function run(label, cases) {
  const failures = cases.filter(([kg, expected]) => {
    let actual;
    try { actual = shippingCost(kg); } catch { actual = "error"; }
    return actual !== expected;
  });
  console.log(label + ": " + (failures.length === 0 ? "all pass" : "failing " + JSON.stringify(failures)));
}

// One representative per equivalence class
run("partitions", [[-3, "error"], [0.5, 5], [3, 10], [12, 25], [50, "error"]]);

// Values at and just beyond every boundary
run("boundaries", [[0, "error"], [0.01, 5], [1, 5], [1.01, 10], [5, 10], [5.01, 25], [20, 25], [20.01, "error"]]);`,
      expectedOutput: `partitions: all pass
boundaries: failing [[5,10]]`,
      explanation: "Every partition representative passes, so a suite built only from \"typical\" values would ship this bug. The boundary table hits exactly `5`, where `<` and `<=` differ. Both tables are table-driven: adding a case is one array entry.",
    },
    {
      id: "property-based",
      title: "A hand-rolled property-based test with a seeded generator",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Seeded PRNG (mulberry32): same seed -> same sequence, so failures are reproducible
function mulberry32(seed) {
  return function () {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function randomIntArray(rand) {
  const length = Math.floor(rand() * 6);
  return Array.from({ length }, () => Math.floor(rand() * 4));
}

// Buggy: only removes *adjacent* duplicates
function unique(xs) {
  return xs.filter((x, i) => i === 0 || xs[i - 1] !== x);
}

// Property: the output never contains the same value twice
function hasNoDuplicates(xs) {
  return new Set(xs).size === xs.length;
}
// Property: every input value is still present
function keepsAllValues(input, output) {
  return input.every((x) => output.includes(x));
}

function checkProperty(runs, seed) {
  const rand = mulberry32(seed);
  for (let run = 1; run <= runs; run++) {
    const input = randomIntArray(rand);
    const output = unique(input);
    if (!keepsAllValues(input, output)) return "keepsAllValues failed for " + JSON.stringify(input);
    if (!hasNoDuplicates(output)) {
      return "run " + run + ": hasNoDuplicates failed for " + JSON.stringify(input) + " -> " + JSON.stringify(output);
    }
  }
  return "all " + runs + " runs passed";
}

console.log(checkProperty(100, 42));
console.log(unique([1, 1, 2, 2, 3]));   // the example-based test the author wrote: passes`,
      expectedOutput: `run 4: hasNoDuplicates failed for [1,0,3,2,1] -> [1,0,3,2,1]
[ 1, 2, 3 ]`,
      explanation: "The author's example `[1, 1, 2, 2, 3]` happened to have only adjacent duplicates, so it passed. The generator found a counterexample within four runs. Because the generator is seeded, the failure is reproducible. A real library like fast-check would also **shrink** `[1,0,3,2,1]` to a minimal case such as `[0,1,0]`.",
    },
    {
      id: "mutation-score",
      title: "Mutation testing in miniature",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Original: adults are 18 or older
const original = (age) => age >= 18;

// Mutants a tool like Stryker would generate
const mutants = {
  ">= becomes >": (age) => age > 18,
  ">= becomes <": (age) => age < 18,
  "always true": () => true,
};

function suitePasses(isAdult, cases) {
  return cases.every(([age, expected]) => isAdult(age) === expected);
}

function mutationScore(name, cases) {
  if (!suitePasses(original, cases)) throw new Error("suite must pass on original");
  const survivors = Object.keys(mutants).filter((m) => suitePasses(mutants[m], cases));
  const killed = Object.keys(mutants).length - survivors.length;
  console.log(name + ": killed " + killed + "/3, survivors: " + JSON.stringify(survivors));
}

mutationScore("weak suite", [[30, true], [5, false]]);
mutationScore("boundary suite", [[30, true], [5, false], [18, true], [17, false]]);`,
      expectedOutput: `weak suite: killed 2/3, survivors: [">= becomes >"]
boundary suite: killed 3/3, survivors: []`,
      explanation: "Both suites have 100% line coverage of `original`. Mutation testing reveals the difference: with the weak suite, changing `>=` to `>` goes unnoticed. The surviving mutant names exactly the missing test (age 18), connecting mutation testing back to boundary value analysis.",
    },
    {
      id: "flaky-fix",
      title: "Real-world: fixing a flaky async test",
      level: "real-world",
      language: "javascript",
      filename: "upload.test.js",
      code: `// FLAKY: depends on timing and on another test's data
let uploadedId;
it("uploads", async () => {
  uploadedId = await api.upload(file);
});
it("processes the upload", async () => {
  await new Promise((r) => setTimeout(r, 500));     // hope 500 ms is enough
  const job = await api.status(uploadedId);           // depends on previous test
  expect(job.state).toBe("done");
});

// FIXED: self-contained, waits for the condition, bounded by a timeout
it("processes an uploaded file", async () => {
  const id = await api.upload(makeFile({ name: "report-" + crypto.randomUUID() }));

  await expect
    .poll(() => api.status(id).then((j) => j.state), { timeout: 10_000, interval: 100 })
    .toBe("done");
});`,
      explanation: "The flaky version had two independent causes: a fixed sleep that is too short on a busy CI runner, and a dependency on another test's state. The fix creates its own data (with a unique name so parallel runs do not collide) and polls for the actual condition with Vitest's `expect.poll`, failing only after a generous timeout. Playwright's `expect(locator).toHaveText()` auto-waits in the same way.",
    },
  ],

  internals: `### Behind the techniques

- **Why TDD steps are tiny.** Short cycles keep the number of untested lines near zero, so when a test fails the cause is in the last minute of work. Kent Beck's "fake it, triangulate, obvious implementation" strategies let you choose step size by confidence.
- **Generators and shrinking.** fast-check builds inputs from *arbitraries* (\`fc.integer()\`, \`fc.array(...)\`) driven by a seeded PRNG. On failure it records the seed and path, then searches "smaller" candidates (shorter arrays, numbers closer to zero) that still fail, repeating until no smaller failing input exists. The printed seed lets you replay the exact run.
- **Mutation tools** parse code into an AST, apply mutation operators (arithmetic, equality, boolean, conditional, string literal, block removal), and run only the tests that cover each mutated location (using per-test coverage) to keep cost down. Mutants that cannot change behaviour (*equivalent mutants*) show up as false survivors and must be reviewed by hand.
- **Flakiness detection.** CI systems detect flaky tests by re-running failures and recording tests that both pass and fail on the same commit. Playwright's \`retries\` reports such tests as "flaky" separately instead of silently passing them.`,

  mistakes: [
    {
      title: "Writing the code first and the test to match its output",
      explanation: "Copying whatever the code returns into `expected` turns bugs into specifications. Derive expected values from the requirement, ideally before writing the code.",
      wrong: { language: "javascript", code: `// ran formatPrice(-250), saw "$-2.50", pasted it in\nexpect(formatPrice(-250)).toBe("$-2.50");` },
      right: { language: "javascript", code: `// from the spec: refunds are shown as -$2.50\nexpect(formatPrice(-250)).toBe("-$2.50");` },
    },
    {
      title: "Testing only typical values",
      explanation: "Representative inputs prove that rules exist but not where they start and stop. Add cases at and just beyond every boundary, plus empty and single-element inputs.",
      wrong: { language: "javascript", code: `expect(shippingCost(3)).toBe(10);\nexpect(shippingCost(12)).toBe(25);` },
      right: { language: "javascript", code: `it.each([[1, 5], [1.01, 10], [5, 10], [5.01, 25], [20, 25]])(\n  "shippingCost(%d) is %d", (kg, cost) => expect(shippingCost(kg)).toBe(cost),\n);` },
    },
    {
      title: "Fixing flakiness with sleeps and retries",
      explanation: "Longer sleeps make tests slower and still fail on a slower machine; retries hide real race conditions in production code. Wait for the actual condition and remove shared state.",
      wrong: { language: "javascript", code: `await sleep(2000); // was 500, failed sometimes\nexpect(job.state).toBe("done");` },
      right: { language: "javascript", code: `await expect.poll(() => getState(id), { timeout: 10_000 }).toBe("done");` },
    },
    {
      title: "Refactoring while red",
      explanation: "Changing structure while a test is failing mixes two kinds of change, so when something else breaks you cannot tell which change caused it. Get to green first, then refactor.",
    },
  ],

  bestPractices: [
    "Keep a written list of test examples and work through it simplest first, one failing test at a time.",
    "Watch every new test fail once, for the right reason, before making it pass.",
    "Derive cases from partitions and boundaries; always include empty, single and maximum inputs.",
    "Use table-driven tests for many cases of one function and property-based tests for invariants and round-trips.",
    "Name tests after behaviour and conditions so a failure in CI explains itself.",
    "Treat flaky tests as bugs: quarantine, find the root cause, fix; never paper over with sleeps.",
    "Run mutation testing on critical business logic to find tests that execute code without checking it.",
  ],

  interview: [
    {
      question: "Describe the TDD cycle and its benefits. When might you not use it?",
      answer: "Red: write a small failing test. Green: write the minimal code to pass. Refactor: improve the design with tests green. Benefits: behaviour is specified before implementation, code stays testable and loosely coupled, every line is covered by a test that was seen to fail, and progress happens in small safe steps. It is less useful for throwaway spikes, highly exploratory UI or when the expected output is unknown; many teams then test immediately after and apply TDD to core domain logic.",
      level: "intermediate",
    },
    {
      question: "How do you choose test cases for a function with numeric ranges?",
      answer: "Equivalence partitioning: split the domain into classes the spec treats the same (including invalid ones) and test one representative each. Boundary value analysis: test at, just below and just above each boundary, because off-by-one and `<` vs `<=` mistakes live there. Express the cases as a table-driven test.",
      level: "intermediate",
    },
    {
      question: "What is a flaky test and how do you deal with one?",
      answer: "A test that passes and fails on the same code. Typical causes are real time, fixed sleeps, shared state or order dependence, randomness, unordered results and real network calls. First quarantine it so it does not erode trust in CI, then reproduce it (run it many times, in isolation and in parallel, with a fixed seed) and fix the root cause: inject the clock, await conditions, isolate data, stub the network.",
      level: "intermediate",
    },
    {
      question: "What does mutation testing tell you that coverage does not?",
      answer: "Coverage says which code ran during tests. Mutation testing introduces small bugs and checks whether any test fails. A surviving mutant means code that executed without its behaviour being asserted, such as a missing boundary case. The mutation score is a much better proxy for test effectiveness, at the cost of running the suite many times.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "leap-year-tdd",
      title: "TDD kata: isLeapYear",
      difficulty: "easy",
      language: "javascript",
      prompt: "Grow `isLeapYear(year)` test by test. The Gregorian rule: a year is a leap year if divisible by 4, **except** years divisible by 100, **unless** also divisible by 400. Suggested order of examples: 2023 → false, 2024 → true, 1900 → false, 2000 → true. The starter passes the first two; make it pass all of them.",
      requirements: ["Divisible by 4 → leap", "Divisible by 100 → not leap", "Divisible by 400 → leap"],
      input: "isLeapYear(1900)",
      expectedOutput: "false",
      starter: `function isLeapYear(year) {
  return year % 4 === 0;
}
`,
      hints: [
        "Each new example adds one exception to the previous rule. 1900 is divisible by 4 and by 100.",
        "`return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);`",
      ],
      tests: [
        { description: "2023 is not leap", call: "isLeapYear(2023)", expected: false },
        { description: "2024 is leap", call: "isLeapYear(2024)", expected: true },
        { description: "1900 is not leap (century)", call: "isLeapYear(1900)", expected: false },
        { description: "2000 is leap (divisible by 400)", call: "isLeapYear(2000)", expected: true },
        { description: "2100 is not leap", call: "isLeapYear(2100)", expected: false, hidden: true },
      ],
      solution: `function isLeapYear(year) {
  if (year % 400 === 0) return true;
  if (year % 100 === 0) return false;
  return year % 4 === 0;
}`,
      explanation: "The example list is ordered so each new test fails for exactly one new reason, forcing one more rule. Checking the most specific rule first (400, then 100, then 4) keeps the code readable; it is equivalent to the one-line boolean expression in the hint.",
    },
    {
      kind: "code",
      id: "shipping-boundaries",
      title: "Implement to the boundaries",
      difficulty: "medium",
      language: "javascript",
      prompt: "Implement `shippingCost(kg)`: weights in (0, 1] cost 5, (1, 5] cost 10, (5, 20] cost 25. For `kg <= 0`, `kg > 20` or a non-number (including `NaN`), throw `RangeError(\"unsupported weight\")`. The hidden tests probe every boundary.",
      requirements: ["Inclusive upper bounds: 1, 5 and 20 belong to the lower tier", "Reject zero, negatives, NaN and non-numbers", "Throw a RangeError with the exact message"],
      input: "shippingCost(5)",
      expectedOutput: "10",
      starter: `function shippingCost(kg) {
  if (kg < 1) return 5;
  if (kg < 5) return 10;
  return 25;
}
`,
      hints: [
        "Validate first: `typeof kg !== \"number\" || Number.isNaN(kg) || kg <= 0 || kg > 20`.",
        "Then use `<=` for each tier's upper bound.",
      ],
      tests: [
        { description: "exactly 1 kg", call: "shippingCost(1)", expected: 5 },
        { description: "exactly 5 kg", call: "shippingCost(5)", expected: 10 },
        { description: "just over 5 kg", call: "shippingCost(5.01)", expected: 25 },
        { description: "exactly 20 kg", call: "shippingCost(20)", expected: 25 },
        { description: "zero rejected", call: `(() => { try { shippingCost(0); return "no error"; } catch (e) { return e.name + ": " + e.message; } })()`, expected: "RangeError: unsupported weight" },
        { description: "over 20 rejected", call: `(() => { try { shippingCost(20.01); return "no error"; } catch (e) { return e.message; } })()`, expected: "unsupported weight", hidden: true },
        { description: "NaN rejected", call: `(() => { try { shippingCost(NaN); return "no error"; } catch (e) { return e.message; } })()`, expected: "unsupported weight", hidden: true },
        { description: "string rejected", call: `(() => { try { shippingCost("3"); return "no error"; } catch (e) { return e.message; } })()`, expected: "unsupported weight", hidden: true },
      ],
      solution: `function shippingCost(kg) {
  if (typeof kg !== "number" || Number.isNaN(kg) || kg <= 0 || kg > 20) {
    throw new RangeError("unsupported weight");
  }
  if (kg <= 1) return 5;
  if (kg <= 5) return 10;
  return 25;
}`,
      explanation: "The starter is correct for typical weights like 3 or 12 but wrong at every boundary and accepts invalid input. Note that `NaN <= 0` and `NaN > 20` are both false, so without an explicit `Number.isNaN` check `NaN` would slip through to the last tier.",
    },
    {
      kind: "self-check",
      id: "diagnose-flaky",
      title: "Diagnose three flaky tests",
      difficulty: "hard",
      language: "javascript",
      prompt: `Identify the cause of flakiness in each test and write a fixed version.

\`\`\`js
// A
it("shows today's greeting", () => {
  expect(greeting()).toBe("Good morning"); // greeting() reads new Date().getHours()
});

// B
it("lists users", async () => {
  await Promise.all([db.insert({ name: "a" }), db.insert({ name: "b" })]);
  expect((await db.query("SELECT name FROM users")).map((r) => r.name)).toEqual(["a", "b"]);
});

// C
it("debounces search", async () => {
  search.type("ab");
  await new Promise((r) => setTimeout(r, 300)); // debounce is 250 ms
  expect(api.calls).toBe(1);
});
\`\`\``,
      requirements: ["Name the root cause of each", "Provide a deterministic fix for each"],
      hints: [
        "A depends on when it runs; B on ordering; C on timing.",
        "Fixes: inject or fake the clock; add ORDER BY or compare sorted; use fake timers and advance them exactly.",
      ],
      checklist: [
        "A: real clock. Fix by injecting the time (`greeting(hour)` or a clock) or `vi.setSystemTime` to a fixed morning time",
        "B: rows returned without `ORDER BY` (and parallel inserts) have no guaranteed order. Fix with `ORDER BY name` or by comparing sorted arrays",
        "C: real sleep racing the debounce timer. Fix with fake timers and `vi.advanceTimersByTime(250)`",
        "Also checks that the database is reset between tests so B does not see other tests' rows",
      ],
      solution: `// A
it("greets in the morning", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 0, 1, 9, 0));
  expect(greeting()).toBe("Good morning");
  vi.useRealTimers();
});

// B (fresh table per test via beforeEach truncate)
it("lists users ordered by name", async () => {
  await Promise.all([db.insert({ name: "b" }), db.insert({ name: "a" })]);
  const rows = await db.query("SELECT name FROM users ORDER BY name");
  expect(rows.map((r) => r.name)).toEqual(["a", "b"]);
});

// C
it("debounces search", () => {
  vi.useFakeTimers();
  search.type("ab");
  vi.advanceTimersByTime(249);
  expect(api.calls).toBe(0);
  vi.advanceTimersByTime(1);
  expect(api.calls).toBe(1);
  vi.useRealTimers();
});`,
      explanation: "Each fix removes a source of non-determinism instead of tolerating it. The fake-timer version of C is also stronger: it proves the call happens exactly at 250 ms, which the sleep-based test could never show.",
    },
  ],

  quiz: [
    {
      id: "q-tdd-order",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is the correct order of the TDD cycle?",
      options: ["Green, red, refactor", "Red, green, refactor", "Refactor, red, green", "Red, refactor, green"],
      answer: 1,
      explanation: "Write a failing test (red), make it pass minimally (green), then improve the code with tests passing (refactor).",
    },
    {
      id: "q-boundaries",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "A discount applies to orders with **at least 3 and at most 10** items. Which inputs are boundary values worth testing? (Select all that apply)",
      options: ["2", "3", "6", "10", "11"],
      answers: [0, 1, 3, 4],
      explanation: "Boundary analysis tests at and just outside each edge: 2/3 and 10/11. 6 is a representative of the valid partition, useful but not a boundary.",
    },
    {
      id: "q-mutant-output",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "The tests are `[[30, true], [5, false]]` for `isAdult = (a) => a >= 18`. Which mutant survives (all tests still pass)?",
      options: ["`(a) => a < 18`", "`(a) => a > 18`", "`(a) => false`", "`(a) => a <= 18`"],
      answer: 1,
      explanation: "`a > 18` still gives `true` for 30 and `false` for 5, so no test fails. Only a test with age 18 kills it.",
    },
    {
      id: "q-flaky-fix",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A test waits `setTimeout(..., 200)` for a background job and fails about 1 in 30 CI runs. What is the best fix?",
      options: ["Increase the wait to 2000 ms", "Enable 3 automatic retries", "Await the job's completion signal or poll the condition with a timeout", "Run the test only locally"],
      answer: 2,
      explanation: "Waiting for the real condition is both faster on average and reliable on slow machines. Longer sleeps and retries hide the race and slow the suite.",
    },
    {
      id: "q-property",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "In property-based testing, \"shrinking\" means reducing a failing random input to a smaller input that still fails.",
      answer: true,
      explanation: "Shrinking makes counterexamples readable: instead of a 40-element array you get the minimal case that still breaks the property.",
    },
    {
      id: "q-roundtrip",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "The property `decode(encode(x))` equals `x` for every `x` is called a ____ property (one word, hyphen allowed).",
      accepted: ["round-trip", "roundtrip", "round trip"],
      explanation: "Round-trip properties check that two inverse operations cancel out, a classic target for property-based tests (serializers, parsers, encoders).",
    },
  ],

  recap: [
    "TDD: red (failing test), green (minimal code), refactor (clean up with tests green), in very small steps.",
    "Equivalence partitioning picks one input per class; boundary value analysis tests at and around each edge.",
    "Table-driven tests keep many cases readable; property-based tests check invariants over generated inputs and shrink failures.",
    "Flaky tests come from time, sleeps, shared state, randomness, ordering and network; fix the root cause, do not retry it away.",
    "Mutation testing measures whether tests detect injected bugs, exposing what coverage cannot.",
  ],

  flashcards: [
    { id: "fc-rgr", kind: "definition", front: "Red-green-refactor", back: "The TDD loop: write a failing test, make it pass with minimal code, then improve the design while tests stay green." },
    { id: "fc-bva", kind: "concept", front: "Boundary value analysis", back: "Testing at and immediately around each boundary of a partition, where off-by-one and `<` vs `<=` bugs live." },
    { id: "fc-each", kind: "syntax", front: "Table-driven test in Vitest", back: "`it.each([[1, 5], [5, 10]])(\"cost(%d) = %d\", (kg, c) => expect(cost(kg)).toBe(c))`" },
    { id: "fc-sleep", kind: "mistake", front: "Fixing a flaky test by increasing `sleep(500)` to `sleep(2000)`", back: "Still racy and slower. Wait for the actual condition (poll / await event) or use fake timers." },
    { id: "fc-mutation", kind: "interview", front: "What is a surviving mutant?", back: "A small injected change to the code that no test detected: a missing or weak assertion." },
  ],

  references: [
    { label: "Martin Fowler: Test Driven Development", url: "https://martinfowler.com/bliki/TestDrivenDevelopment.html" },
    { label: "Martin Fowler: Eradicating Non-Determinism in Tests", url: "https://martinfowler.com/articles/nonDeterminism.html" },
    { label: "Vitest: test.each", url: "https://vitest.dev/api/#test-each" },
    { label: "Node.js: Test runner", url: "https://nodejs.org/api/test.html" },
    { label: "Playwright: Auto-waiting", url: "https://playwright.dev/docs/actionability" },
    { label: "fast-check documentation", url: "https://fast-check.dev/" },
    { label: "Stryker Mutator", url: "https://stryker-mutator.io/" },
  ],
};

export default tddAndTestDesign;
