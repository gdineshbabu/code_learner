import type { Module } from "@/types/content";
import httpModuleAndServers from "../lessons/http-servers-and-rest/http-module-and-servers";
import restApiAndRouting from "../lessons/http-servers-and-rest/rest-api-and-routing";
import middlewareAndErrorHandling from "../lessons/http-servers-and-rest/middleware-and-error-handling";

const httpServersAndRest: Module = {
  slug: "http-servers-and-rest",
  title: "HTTP Servers and REST APIs",
  level: "intermediate",
  introduction: `This module builds web services from the ground up. You start with the raw \`node:http\` module, where every request is a pair of streams and nothing is done for you, then design REST APIs with correct methods, status codes, pagination and versioning, implement routing yourself before using Express 5 routers, and finish with the middleware pipeline and a production-grade error-handling strategy. By the end, frameworks will feel like conveniences you understand rather than magic.`,
  objectives: [
    "Build an HTTP server with node:http and explain the full request/response lifecycle",
    "Design REST endpoints with correct methods, status codes, pagination and validation",
    "Implement routing and middleware composition from scratch, then apply them with Express 5",
    "Handle errors centrally, distinguishing operational errors from bugs, without leaking internals",
  ],
  lessons: [httpModuleAndServers, restApiAndRouting, middlewareAndErrorHandling],
  quiz: [
    {
      id: "m-http-lifecycle",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "In which order do these happen for a POST request to a `node:http` server?",
      options: [
        "Body fully read → 'request' event → headers sent → res.end()",
        "Headers parsed → 'request' event → body chunks stream into req → response headers sent on first write → res.end()",
        "'connection' → res.end() → 'request' event → body read",
        "'request' event → response headers sent → request headers parsed",
      ],
      answer: 1,
      explanation: "Node emits 'request' once headers are parsed; the body streams in afterwards; response headers are flushed on the first write or end().",
    },
    {
      id: "m-status-codes",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which pairings of situation and status code are correct? (Select all that apply)",
      options: [
        "Created a resource → 201 with Location",
        "DELETE succeeded, no body → 204",
        "Path exists but method not supported → 404",
        "Body is valid JSON but fails business validation → 422",
        "Unexpected TypeError in a handler → 400",
      ],
      answers: [0, 1, 3],
      explanation: "Wrong method on an existing path is 405 (with Allow); a bug in your code is a 500, not a client error.",
    },
    {
      id: "m-express5-async",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "In Express 5, a rejected promise from an `async` route handler reaches the error-handling middleware without a wrapper.",
      answer: true,
      explanation: "Express 5 calls `next(err)` for rejected promises returned from handlers and middleware.",
    },
    {
      id: "m-pipeline-order",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Errors from routes are returned as Express's default HTML page instead of your JSON format. The app registers: error handler, JSON parser, routers, 404 handler. What is wrong?",
      options: ["Express 5 ignores custom error handlers", "The error handler must be registered last, after the routers and 404 handler", "Error handlers only work with app.get", "The JSON parser must come last"],
      answer: 1,
      explanation: "When an error occurs, Express searches *forward* in the stack for an error handler. One registered before the routes is never reached.",
    },
    {
      id: "m-content-length",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which HTTP status code should a server return when the request body exceeds its size limit?",
      accepted: ["413", "413 Payload Too Large", "413 Content Too Large"],
      explanation: "413 (Content Too Large, historically Payload Too Large) tells the client the body exceeded the server's limit.",
    },
    {
      id: "m-keepalive",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A load balancer with a 60 s idle timeout fronts a Node 24 service using default settings. Intermittent 502s appear. Which change fixes it?",
      options: ["Set `server.keepAliveTimeout = 65_000` and `server.headersTimeout = 66_000`", "Set `server.requestTimeout = 0`", "Disable keep-alive on the load balancer and the server", "Increase `maxHeaderSize`"],
      answer: 0,
      explanation: "Node's default keepAliveTimeout (5 s) is shorter than the balancer's idle timeout, so Node closes sockets the balancer still reuses. Make Node's timeout longer.",
    },
  ],
  assignment: {
    title: "Bookmarks REST API: from node:http to Express 5",
    brief: "Build the same small bookmarks API twice: first with only `node:http` (your own router, body parser and error handler), then with Express 5. Compare the code and keep the behaviour identical, verified by the same test suite.",
    requirements: [
      "Resources: `GET/POST /v1/bookmarks`, `GET/PATCH/DELETE /v1/bookmarks/:id`, with in-memory storage",
      "Correct status codes: 201 + Location, 204, 404, 405 + Allow, 413, 415, 422",
      "Cursor pagination on the list endpoint with `limit` capped at 100 and an opaque `nextCursor`",
      "JSON body parsing with a 100 KB limit and schema validation of input",
      "A middleware pipeline with request IDs, request logging (method, path, status, duration) and a central error handler returning RFC 9457 Problem Details",
      "Support an `Idempotency-Key` header on `POST /v1/bookmarks`",
      "Configure server keep-alive/header/request timeouts and close the server on SIGTERM",
    ],
    acceptanceCriteria: [
      "The same black-box test suite (using `fetch` against `listen(0)`) passes for both implementations",
      "No response ever contains a stack trace; 5xx responses include only a generic title and the request ID",
      "Sending a 1 MB body returns 413 without the process memory growing by more than a few MB",
      "Replaying a POST with the same Idempotency-Key returns the original response and creates no duplicate",
      "`DELETE /v1/bookmarks` returns 405 with `Allow: GET, POST`",
    ],
    stretchGoals: [
      "Add ETag/If-None-Match support on `GET /v1/bookmarks/:id` returning 304",
      "Port the node:http version to a compose()-based onion pipeline and add a timing middleware that sets `Server-Timing`",
    ],
  },
  summary: [
    "node:http gives you req (Readable) and res (Writable); headers flush on first write, bodies need explicit limits.",
    "REST maps resources to URLs and actions to methods; status codes, idempotency and pagination are part of the contract.",
    "Routers match method + path, capture params, and distinguish 404 from 405; Express 5 uses path-to-regexp v8 syntax.",
    "Middleware composes cross-cutting concerns in a deliberate order; the onion model wraps downstream work.",
    "One central error handler maps typed operational errors to responses, hides internals, and process-level failures exit.",
  ],
};

export default httpServersAndRest;
