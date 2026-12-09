import type { Module } from "@/types/content";
import testingFundamentals from "../lessons/testing/testing-fundamentals";
import testDoubles from "../lessons/testing/test-doubles";
import tddAndTestDesign from "../lessons/testing/tdd-and-test-design";

const testing: Module = {
  slug: "testing",
  title: "Testing Strategy",
  level: "intermediate",
  introduction: "Clean code and good design (Modules 2 and 3) only stay clean if you can change them safely, and that requires automated tests. This module covers what to test at which level (unit, integration, contract, end-to-end), how to structure readable tests, how to isolate code from slow or unpredictable dependencies with test doubles and dependency injection, and how to design test cases systematically with TDD, boundary values, table-driven and property-based tests. It closes with flaky tests and mutation testing, the two things that decide whether a team trusts its suite. Examples run in the browser with a tiny hand-written harness; the same ideas map directly onto `node:test`, Vitest, Jest and Playwright.",
  objectives: [
    "Choose the right mix of unit, integration, contract and end-to-end tests for a system",
    "Write readable, deterministic tests with Arrange-Act-Assert that test behaviour rather than implementation",
    "Use dummies, stubs, spies, mocks and fakes, and inject dependencies such as clocks to make code testable",
    "Drive code with red-green-refactor and design test cases with partitions, boundaries and properties",
    "Diagnose flaky tests and evaluate suite quality beyond code coverage",
  ],
  lessons: [testingFundamentals, testDoubles, tddAndTestDesign],
  quiz: [
    {
      id: "m4-level-choice",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Your team owns a REST API whose bugs are mostly wrong SQL, missing validation and misconfigured middleware. Where should most new tests go?",
      options: ["Unit tests with the database and framework mocked", "Integration tests hitting the HTTP layer with a real database", "Manual QA before each release", "Browser end-to-end tests"],
      answer: 1,
      optionNotes: ["Mocks would hide exactly the SQL and configuration bugs you are seeing.", null, "Slow, unrepeatable and skipped under pressure.", "Too slow and too indirect for API-level bugs."],
      explanation: "Put tests where the bugs are. Integration tests exercise real SQL, validation and middleware together, which is what this team keeps getting wrong.",
    },
    {
      id: "m4-double-kind",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "A test passes `{ send: vi.fn() }` as a mailer and later asserts `toHaveBeenCalledWith(\"ada@example.com\", ...)`. What kind of test double is the mailer?",
      options: ["Dummy", "Fake", "Spy", "Stub"],
      answer: 2,
      explanation: "It records calls and the test inspects them afterwards: a spy. `vi.fn` creates spies that can optionally have stubbed return values.",
    },
    {
      id: "m4-coverage-mutation",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which statements are true? (Select all that apply)",
      options: [
        "Line coverage shows which lines executed during the tests",
        "A test without assertions still increases coverage",
        "A surviving mutant shows a behaviour change no test detected",
        "100% branch coverage guarantees all input combinations were tested",
      ],
      answers: [0, 1, 2],
      explanation: "Coverage measures execution, not verification, so assertion-free tests inflate it. Mutation testing measures detection. Branch coverage does not cover combinations of conditions.",
    },
    {
      id: "m4-flaky-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "javascript", code: `function isExpired(token, now = () => Date.now()) {\n  return now() >= token.expiresAt;\n}\nconst token = { expiresAt: 1000 };\nconsole.log(isExpired(token, () => 999), isExpired(token, () => 1000));` },
      options: ["false true", "true true", "false false", "It depends on the current time"],
      answer: 0,
      explanation: "The injected clock overrides `Date.now`, so the result is deterministic: 999 is before expiry, 1000 is exactly at it and `>=` treats it as expired.",
    },
    {
      id: "m4-tdd-bool",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "In TDD you should refactor only while all tests are passing.",
      answer: true,
      explanation: "Refactoring on green means any new failure was caused by the refactor itself, which keeps steps small and safe.",
    },
    {
      id: "m4-brittle",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "After replacing an internal object cache with a `Map`, ten tests fail although every public method returns the same results. What is the underlying problem?",
      options: ["The refactor introduced a bug", "The tests assert on implementation details instead of behaviour", "Maps are slower than objects", "The tests need retries"],
      answer: 1,
      explanation: "Tests that inspect private state break on harmless refactors. Rewrite them to assert through the public interface.",
    },
  ],
  assignment: {
    title: "Test a subscription billing module",
    brief: "You are given (or write) a small `Billing` module: `startTrial(userId)`, `charge(userId)` and `status(userId)`. Trials last 14 days; after the trial the monthly price is 9.99 (999 cents), with a 20% discount for annual plans. It depends on a `clock`, a `payments` client (`charge(amount)` that may reject) and a `repo`. Build a complete test suite with `node:test` or Vitest, developing at least one new rule with TDD.",
    requirements: [
      "Inject `clock`, `payments` and `repo`; production defaults may use `Date.now`, a real HTTP client and PostgreSQL",
      "Unit tests for pricing rules using table-driven cases including every boundary (day 13, 14 and 15 of the trial)",
      "Use a fake clock and an in-memory fake repository; use a spy or stub for `payments`, including a declined-card case",
      "Add a new rule (\"a failed charge retries once after 24 hours\") strictly with red-green-refactor and keep the commit history showing each step",
      "At least one integration test of the repository against a real database (or SQLite/PGlite) instead of the fake",
    ],
    acceptanceCriteria: [
      "The suite runs with a single command and passes deterministically 50 times in a row (`--test-concurrency` or a loop)",
      "No test calls `Date.now`, `Math.random`, `setTimeout` with real delays, or the network",
      "Each test name describes behaviour and condition, for example `charge rejects when the trial is still active`",
      "Changing `>=` to `>` in the trial-expiry check makes at least one test fail",
    ],
    stretchGoals: [
      "Run Stryker on the billing module and kill every surviving mutant",
      "Add a fast-check property: for any start time, `status` is `trial` for exactly 14 days",
      "Add one Playwright test for the upgrade page that checks the price shown",
    ],
  },
  summary: [
    "Balance unit, integration, contract and E2E tests according to where your bugs come from; avoid E2E-heavy suites.",
    "Good tests are fast, isolated, deterministic and test behaviour through public interfaces with Arrange-Act-Assert.",
    "Test doubles (dummy, stub, spy, mock, fake) plus dependency injection isolate code from slow and unpredictable dependencies; do not over-mock.",
    "TDD grows code in small red-green-refactor steps; partitions, boundaries, tables and properties choose the cases that find bugs.",
    "Coverage shows what ran, mutation testing shows what is verified, and flaky tests must be fixed at the root.",
  ],
};

export default testing;
