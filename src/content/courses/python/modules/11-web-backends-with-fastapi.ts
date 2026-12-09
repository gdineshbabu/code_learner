import type { Module } from "@/types/content";
import fastapiFundamentals from "../lessons/web-backends-with-fastapi/fastapi-fundamentals";
import productionFastapi from "../lessons/web-backends-with-fastapi/production-fastapi";

const webBackendsWithFastapi: Module = {
  slug: "web-backends-with-fastapi",
  title: "Web Backends with FastAPI",
  level: "advanced",
  introduction: "FastAPI is the most popular way to build new HTTP APIs in Python, and the usual backend for AI applications. This module first explains the ASGI model and how FastAPI turns type hints into parsing, validation, documentation and dependency injection. It then builds the production layer on top: routers, typed settings, lifespan-managed resources, async SQLAlchemy 2.0, JWT authentication, uniform errors, middleware, background work, tests with dependency overrides, and Docker deployment with uv. It relies on the type hints, async/await and pytest skills from earlier modules.",
  objectives: [
    "Explain WSGI vs ASGI and the roles of Uvicorn, Starlette, Pydantic and FastAPI",
    "Build validated endpoints with path, query and body parameters, response models and correct status codes",
    "Choose `async def` or `def` correctly and share logic with `Depends` and `yield` dependencies",
    "Structure a service with routers, settings, a lifespan and per-request database sessions",
    "Secure endpoints with OAuth2 bearer tokens and JWT, and test them with `dependency_overrides`",
    "Package and run the service in a container behind a reverse proxy",
  ],
  lessons: [fastapiFundamentals, productionFastapi],
  quiz: [
    {
      id: "m11-stack",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which component actually listens on the network socket for a FastAPI app?",
      options: ["Pydantic", "Starlette", "An ASGI server such as Uvicorn", "The OpenAPI generator"],
      answer: 2,
      explanation: "FastAPI and Starlette implement the ASGI application; Uvicorn (or another ASGI server) handles sockets and HTTP parsing and calls the app.",
    },
    {
      id: "m11-422",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A body model has `price_cents: int = Field(gt=0)`. The client sends `{\"price_cents\": \"5\"}`. What happens?",
      options: ["422 because `\"5\"` is a string", "The endpoint runs with `price_cents == 5`", "The endpoint runs with `price_cents == \"5\"`", "500 Internal Server Error"],
      answer: 1,
      explanation: "Pydantic's default lax mode coerces numeric strings to `int`; the value then satisfies `gt=0`. Use strict mode (`Field(strict=True)` or `ConfigDict(strict=True)`) to reject it.",
    },
    {
      id: "m11-async-blocking",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Throughput collapses under load. Which endpoint is the likely culprit?",
      code: { language: "python", code: `@app.get("/a")
def a(): return httpx.get(URL).json()

@app.get("/b")
async def b():
    async with httpx.AsyncClient() as c:
        return (await c.get(URL)).json()

@app.get("/c")
async def c(): return httpx.get(URL).json()` },
      options: ["`/a`", "`/b`", "`/c`", "None of them"],
      answer: 2,
      explanation: "`/c` performs a blocking HTTP call inside `async def`, freezing the event loop. `/a` blocks too, but in the thread pool; `/b` awaits properly.",
    },
    {
      id: "m11-depends-cache",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "If both an endpoint and its `get_current_user` dependency depend on `get_session`, FastAPI creates two separate sessions for that request by default.",
      answer: false,
      explanation: "Dependency results are cached per request, so both receive the same session unless `Depends(get_session, use_cache=False)` is used.",
    },
    {
      id: "m11-prod",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "Which practices belong in a production FastAPI deployment? (Select all that apply)",
      options: ["Create the database engine once per process in the lifespan", "Run `fastapi dev` in the container", "Use exec-form `CMD` so the server receives SIGTERM", "Size DB pools for replicas × workers", "Use `allow_origins=[\"*\"]` with credentials for simplicity"],
      answers: [0, 2, 3],
      explanation: "`fastapi dev` enables auto-reload and binds to localhost; wildcard CORS with credentials is unsafe and rejected by browsers.",
    },
    {
      id: "m11-overrides",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the attribute used in tests to replace a dependency: `app.________[get_session] = fake_session`",
      accepted: ["dependency_overrides"],
      explanation: "`app.dependency_overrides` maps original dependency callables to replacements.",
    },
  ],
  assignment: {
    title: "A production-style bookmarks API",
    brief: "Build a multi-user bookmarks service (think a tiny Pocket or Raindrop backend) with FastAPI, async SQLAlchemy 2.0 and PostgreSQL 17. Users register, log in with OAuth2 password flow, and manage bookmarks with tags. The service must be configurable from the environment, fully tested and shipped as a container.",
    requirements: [
      "Package layout with routers (`auth`, `bookmarks`), schemas, models, settings (pydantic-settings) and a lifespan that owns the engine and an `httpx.AsyncClient`",
      "Endpoints: register, token, create/list/get/update/delete bookmarks; list supports `tag`, `q` (title search), `limit` (1–100) and `offset`",
      "On create, fetch the page title asynchronously with the shared `httpx.AsyncClient` (5 s timeout); on failure store the URL as the title",
      "Domain errors (`NotFound`, `Conflict`) mapped by exception handlers to `{\"error\": {\"code\", \"message\", \"request_id\"}}`; a middleware adds `X-Request-ID`",
      "pytest suite using `TestClient` and `dependency_overrides` (including a fake for the title fetcher)",
      "Dockerfile using uv with a cached dependency layer, non-root user and `fastapi run`",
    ],
    acceptanceCriteria: [
      "Unauthenticated access to bookmark routes returns 401; users never see each other's bookmarks",
      "Invalid input returns 422 with field-level `loc` information; duplicates of the same URL per user return 409",
      "No response ever contains a password hash; JWTs expire and are decoded with an explicit algorithm list",
      "`uv run pytest` passes without network access, and `docker build` followed by `docker run` serves `/docs`",
      "Stopping the container (SIGTERM) shuts down cleanly with the lifespan teardown logged",
    ],
    stretchGoals: [
      "Add Alembic migrations instead of `create_all`",
      "Add cursor-based pagination with an opaque `next` token",
      "Run the test suite against PostgreSQL 17 in CI with a service container and transactional rollback per test",
    ],
  },
  summary: [
    "FastAPI is a signature-driven layer over Starlette (ASGI) and Pydantic v2; Uvicorn runs it via `fastapi dev` or `fastapi run`.",
    "Type hints and `Annotated` metadata define path, query, header and body parsing; invalid input yields a structured 422 before your code runs.",
    "Response models filter output, `HTTPException` and exception handlers produce correct status codes and consistent error bodies.",
    "`async def` must not block; `def` endpoints run in a thread pool; `Depends` and `yield` dependencies share setup and cleanup.",
    "Production services use routers, typed settings, a lifespan for pools and clients, per-request sessions, JWT auth dependencies, durable queues for important work, `dependency_overrides` in tests, and lean uv-based containers.",
  ],
};

export default webBackendsWithFastapi;
