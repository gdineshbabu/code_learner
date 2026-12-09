import type { Module } from "@/types/content";
import httpMethodsAndIdempotency from "../lessons/http-semantics/http-methods-and-idempotency";
import statusCodes from "../lessons/http-semantics/status-codes";
import headersAndContentNegotiation from "../lessons/http-semantics/headers-and-content-negotiation";

const mod: Module = {
  slug: "http-semantics",
  title: "HTTP Semantics: Methods, Status Codes and Headers",
  level: "beginner",
  introduction: "A REST API is only as predictable as its use of HTTP. This module covers the three parts of every exchange that clients, proxies, caches and monitoring tools interpret without reading your documentation: the **method** (and its safety and idempotency guarantees, including PUT vs PATCH and the two JSON patch formats), the **status code** (choosing precisely among 2xx, 3xx, 4xx and 5xx) and the **headers** (content negotiation, 406/415, Vary, custom header naming and CORS preflights). Everything follows RFC 9110, the current HTTP semantics standard.",
  objectives: [
    "Map operations to HTTP methods while preserving safety and idempotency guarantees",
    "Implement partial updates with JSON Merge Patch and JSON Patch and pick the right one",
    "Choose precise status codes for success, redirects, client errors and server errors",
    "Negotiate response formats and languages with Accept headers, q-values and Vary",
    "Configure CORS for browser clients without opening security holes",
  ],
  lessons: [httpMethodsAndIdempotency, statusCodes, headersAndContentNegotiation],
  quiz: [
    {
      id: "m2-put-retry",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "An API gateway automatically retries requests that time out. For which endpoint is that retry safe by HTTP semantics?",
      options: ["`POST /orders`", "`PUT /users/7/avatar`", "`PATCH /accounts/3` with `{ \"balance\": \"+10\" }`", "`POST /emails/send`"],
      answer: 1,
      optionNotes: ["POST is not idempotent: a retry may create a second order.", null, "This patch increments, so repeating it changes the result.", "Sending twice delivers two emails."],
      explanation: "PUT replaces the resource with the same representation each time, so repeated delivery yields the same state.",
    },
    {
      id: "m2-status-flow",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A logged-in user without the `admin` role calls `DELETE /users/12`, which only admins may do. User 12 exists. What should the API return?",
      options: ["401 Unauthorized", "403 Forbidden", "404 Not Found", "405 Method Not Allowed"],
      answer: 1,
      optionNotes: ["The user *is* authenticated.", null, "Could be used to hide existence, but here existence is not sensitive and the user lacks permission.", "DELETE is supported for this resource, just not for this user."],
      explanation: "Authenticated but not permitted is the definition of 403.",
    },
    {
      id: "m2-merge-array",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "With JSON Merge Patch you can append one element to an array without sending the whole array.",
      answer: false,
      explanation: "Merge Patch replaces arrays wholesale. Use JSON Patch (`{ \"op\": \"add\", \"path\": \"/tags/-\" }`) to append.",
    },
    {
      id: "m2-vary",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Users report that the API behind a CDN sometimes returns French error messages to English speakers. The handler picks the language from `Accept-Language`. What is the most likely bug?",
      options: [
        "The response is missing `Vary: Accept-Language`",
        "The handler should return 406",
        "`Content-Type` should include `charset=utf-8`",
        "The CDN does not support HTTP/2",
      ],
      answer: 0,
      explanation: "Without `Vary`, the CDN stores one variant per URL and serves it to everyone.",
    },
    {
      id: "m2-202",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about `202 Accepted` are true?",
      options: [
        "It guarantees the operation will eventually succeed",
        "It usually comes with a `Location` for a status resource",
        "It is appropriate for long-running exports or video processing",
        "It must not include a body",
      ],
      answers: [1, 2],
      explanation: "202 only means the request was accepted for processing; it may still fail. A body describing the job is allowed and common.",
    },
    {
      id: "m2-header-name",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which response header must accompany `401 Unauthorized` to describe how to authenticate?",
      accepted: ["WWW-Authenticate"],
      explanation: "RFC 9110 requires `WWW-Authenticate` on 401 responses, e.g. `WWW-Authenticate: Bearer realm=\"api\"`.",
    },
  ],
  assignment: {
    title: "HTTP contract for a task-tracker API",
    brief: "Write the HTTP contract (and optionally a small Express 5 or NestJS 11 implementation) for a task tracker with projects and tasks. The contract must specify, for each endpoint, the method, URL, request headers and body media type, every possible status code with its meaning, and response headers. Include a partial update endpoint, an asynchronous export, content negotiation and CORS for a browser frontend on another origin.",
    requirements: [
      "CRUD for `/projects` and `/projects/{id}/tasks` with correct methods; creation returns `201` with `Location`",
      "`PATCH /tasks/{id}` accepting `application/merge-patch+json`, returning `415` with `Accept-Patch` for other types",
      "A status transition rule (e.g. `done` tasks cannot go back to `todo`) that yields `409` and validation errors that yield `422` (or `400`, documented)",
      "`POST /projects/{id}/exports` returning `202` with a job `Location`, and a job resource that eventually redirects with `303` to the result",
      "`GET /projects/{id}` negotiating `application/json` and `text/csv`, with `Vary: Accept` and documented behaviour for unsupported `Accept`",
      "CORS allowlist for `https://tasks.example.com` with credentials, exposing `Location` and `ETag`",
      "`401` with `WWW-Authenticate` for missing/expired tokens and `403` for insufficient roles; `405` with `Allow` for unsupported methods",
    ],
    acceptanceCriteria: [
      "No state-changing operation uses GET, and PUT/DELETE are idempotent",
      "Every non-2xx status has a clear, documented trigger and no error is returned with a 2xx code",
      "Replaying any PUT or DELETE request leaves the same final state (demonstrated with a test or written walkthrough)",
      "A preflighted PATCH from the frontend origin succeeds and a request from another origin receives no CORS headers",
      "Responses that depend on `Accept` or `Origin` include the matching `Vary` header",
    ],
    stretchGoals: [
      "Also accept `application/json-patch+json` with an atomic `test` operation",
      "Return `Content-Language` and localise human-readable messages based on `Accept-Language`",
    ],
  },
  summary: [
    "Methods carry guarantees: GET/HEAD/OPTIONS are safe; PUT and DELETE are idempotent; POST and PATCH need extra care (idempotency keys) when retried.",
    "PUT replaces, PATCH modifies; JSON Merge Patch is simple, JSON Patch handles arrays and atomic conditional updates.",
    "Status codes are a machine-readable contract: 201 + Location, 202 for async, 204 without body, 401 vs 403, 409 vs 422, 429/503 with Retry-After.",
    "Content negotiation uses Accept headers and q-values; 406 and 415 cover the response and request side; Vary keeps caches correct.",
    "CORS is a browser mechanism configured with Access-Control-* headers and an origin allowlist; it complements, never replaces, authentication.",
  ],
};

export default mod;
