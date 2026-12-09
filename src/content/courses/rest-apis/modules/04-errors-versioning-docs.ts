import type { Module } from "@/types/content";
import problemDetailsErrorFormat from "../lessons/errors-versioning-docs/problem-details-error-format";
import apiVersioningAndEvolution from "../lessons/errors-versioning-docs/api-versioning-and-evolution";
import openapiDocumentation from "../lessons/errors-versioning-docs/openapi-documentation";

const mod: Module = {
  slug: "errors-versioning-docs",
  title: "Errors, Versioning and Documentation",
  level: "intermediate",
  introduction: "An API is a long-lived contract with people you may never meet. This module covers the three parts of that contract that outlive any single endpoint: how failures are reported (RFC 9457 problem details, mapped centrally and without leaking internals), how the API changes over time without breaking clients (compatible evolution, versioning strategies, Deprecation and Sunset headers), and how the contract is written down and verified (OpenAPI 3.1, design-first vs code-first, linting, client generation and contract tests).",
  objectives: [
    "Return consistent, machine-readable errors with `application/problem+json` and map exceptions to them in one place",
    "Classify changes as compatible or breaking and choose a versioning strategy that fits the API's consumers",
    "Deprecate and retire versions with standard headers and a measurable migration plan",
    "Describe an API in OpenAPI 3.1 and keep the document verified against the implementation",
  ],
  lessons: [problemDetailsErrorFormat, apiVersioningAndEvolution, openapiDocumentation],
  quiz: [
    {
      id: "m4-problem-type",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which problem details member should client code branch on?",
      options: ["`title`", "`detail`", "`type`", "`instance`"],
      answer: 2,
      optionNotes: ["Human-readable and may be localised.", "Human-readable text for this occurrence; never parse it.", null, "Identifies one occurrence, not the kind of problem."],
      explanation: "`type` is the stable URI identifying the problem category; programs branch on it and on documented extension members.",
    },
    {
      id: "m4-500-body",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A database driver throws `relation \"users\" does not exist`. What should the API return?",
      options: [
        "500 with `detail` set to the driver message so developers can debug",
        "500 with a generic problem body and a trace id; the message is logged server-side",
        "400, because the request must have been wrong",
        "200 with `{ success: false }`",
      ],
      answer: 1,
      explanation: "Unexpected errors must not leak internals. Return an opaque 500 problem with a correlation id and log the real error under that id.",
    },
    {
      id: "m4-breaking",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these are breaking changes?",
      options: ["Renaming `created` to `createdAt`", "Adding a new optional query parameter", "Reducing the maximum length of `name` from 255 to 100", "Adding a new endpoint", "Changing a problem `type` URI"],
      answers: [0, 2, 4],
      explanation: "Renames, tightened validation and changed error identifiers all change what existing clients observe. Pure additions are compatible.",
    },
    {
      id: "m4-sunset",
      format: "single",
      category: "completion",
      difficulty: "medium",
      prompt: "Which header gives the date after which a deprecated endpoint is expected to stop responding?",
      options: ["`Deprecation`", "`Sunset`", "`Expires`", "`Retry-After`"],
      answer: 1,
      optionNotes: ["Says when it was or will be *deprecated*, not removed.", null, "A caching header for response freshness.", "Used with 429/503 to say when to retry."],
      explanation: "RFC 8594 `Sunset` carries the removal date; RFC 9745 `Deprecation` carries the deprecation date.",
    },
    {
      id: "m4-openapi-31",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "In OpenAPI 3.1 you should write `nullable: true` to allow null values.",
      answer: false,
      explanation: "3.1 adopted JSON Schema 2020-12; use `type: [string, \"null\"]` instead. `nullable` is a 3.0 keyword.",
    },
    {
      id: "m4-docs-errors",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "Your style guide says every error uses problem details. How do you enforce that across 40 services?",
      options: [
        "Ask reviewers to remember it",
        "A Spectral rule in CI that fails when a 4xx/5xx response lacks `application/problem+json`, plus contract tests",
        "Add a sentence to the README",
        "Return 200 for all errors so the rule never applies",
      ],
      answer: 1,
      explanation: "Machine-checkable rules over the OpenAPI documents (lint) and the running services (contract tests) scale; human memory does not.",
    },
  ],
  assignment: {
    title: "Error format, versioning policy and OpenAPI contract for an Orders API",
    brief: "You own a small Orders API (`GET /orders`, `POST /orders`, `GET /orders/{id}`, `POST /orders/{id}/cancel`). Produce the artefacts a platform team would require before letting it go public: a problem type catalogue and central error mapper, a versioning and deprecation policy including a concrete plan for one breaking change, and an OpenAPI 3.1 document that is linted and checked against example responses.",
    requirements: [
      "A catalogue of at least 4 problem types (URI, title, status, extensions) and a central `toProblem(err)` function that exposes details only for deliberate client errors",
      "Validation errors are reported all at once with JSON Pointers under an `errors` extension",
      "A written versioning policy: which changes are compatible, where the version lives, default version for unversioned clients, and the deprecation process with `Deprecation`, `Sunset` and `Link` headers",
      "A migration plan for changing `total` from a string to a Money object, including how v1 and v2 share one domain implementation",
      "An OpenAPI 3.1 document covering all four operations with reusable components, a bearer security scheme and problem details responses",
      "A lint ruleset (Spectral or equivalent) that enforces operationIds and problem details for errors",
    ],
    acceptanceCriteria: [
      "Every error response in the OpenAPI document uses `application/problem+json` and references a shared component",
      "An unexpected exception produces a 500 body with no internal message and with a trace id that also appears in the server log",
      "The deprecation headers use the correct formats (`@<unix seconds>` and an HTTP-date) and the sunset is after the deprecation date",
      "The OpenAPI document passes the lint ruleset with zero errors",
      "Sample responses for each operation validate against their schemas",
    ],
    stretchGoals: [
      "Implement date-based version translation for one change instead of a `/v2` prefix",
      "Generate a typed TypeScript client from the document with openapi-typescript and use it in a test",
      "Add a CI step that diffs the document against the previous release and fails on unapproved breaking changes",
    ],
  },
  summary: [
    "Use RFC 9457 problem details (`application/problem+json`) for every error: branch on `type`, explain with `detail`, extend with structured members.",
    "Throw typed errors and map them centrally (Express 5 error middleware, NestJS exception filters); never leak internals, always return a trace id.",
    "Evolve compatibly; when a breaking change is unavoidable, version it (URI, header, media type or pinned date) and remember `Vary` for header-based schemes.",
    "Deprecate with `Deprecation`, `Sunset` and `Link rel=\"deprecation\"`, measure usage, and answer 410 Gone after the sunset.",
    "OpenAPI 3.1 is the contract: reuse with `$ref`, lint it, generate clients from it and contract-test the implementation against it.",
  ],
};

export default mod;
