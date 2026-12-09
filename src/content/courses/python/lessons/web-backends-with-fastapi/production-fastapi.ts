import type { Lesson } from "@/types/content";

const productionFastapi: Lesson = {
  slug: "production-fastapi",
  title: "Production FastAPI: Structure, Settings, Databases, Auth, Testing and Deployment",
  level: "advanced",
  minutes: 65,
  summary: "Turn a single-file FastAPI app into a production service: routers and settings, lifespan-managed resources, async SQLAlchemy 2.0 sessions, JWT authentication, consistent errors, middleware and CORS, background work, tests with dependency overrides, and container deployment.",
  objectives: [
    "Organise an app into routers, schemas, services and dependencies with typed settings",
    "Manage shared resources with the lifespan context manager",
    "Use async SQLAlchemy 2.0 sessions through a `yield` dependency",
    "Protect routes with OAuth2 bearer tokens, JWT verification and Argon2 password hashing",
    "Test endpoints with TestClient and `dependency_overrides`, and deploy with Docker and uv",
  ],
  keyConcepts: ["APIRouter", "pydantic-settings", "lifespan", "AsyncSession", "select()", "OAuth2PasswordBearer", "JWT", "Exception handlers", "CORSMiddleware", "BackgroundTasks", "dependency_overrides", "fastapi run --workers"],

  what: `A production FastAPI service is the same framework as the tutorial app, plus the structure and infrastructure that let a team run it safely: **routers** that split endpoints by feature, **typed settings** read from the environment, a **lifespan** that creates and disposes connection pools, a **database layer** (here SQLAlchemy 2.0 async), **authentication** dependencies, **consistent error responses**, **middleware** such as CORS and request timing, a strategy for **background work**, an automated **test suite**, and a **container image** that runs the app behind a reverse proxy.`,

  why: `The single-file demo breaks down fast: secrets get hard-coded, every test hits the real database, connection pools are created per request (exhausting PostgreSQL's connection limit), auth checks are copy-pasted and forgotten on one route, and error bodies differ between endpoints so clients cannot handle them uniformly.

These are exactly the failures that cause incidents: a leaked API key in Git, a 3 a.m. "too many connections" outage, an unauthenticated admin endpoint. The patterns in this lesson are the standard answers, and they all reuse one idea from the previous lesson: **dependencies** that can be swapped in tests.`,

  how: `The app is assembled in \`main.py\`: create \`FastAPI(lifespan=lifespan)\`, add middleware and exception handlers, and \`include_router\` each feature router with a prefix and tags.

At **startup** the lifespan code runs once per worker process: it reads settings, creates the async engine (a connection pool) and any HTTP clients, and stores them on \`app.state\`. Each **request** then flows through middleware (outermost first), routing, dependency resolution (settings → session → current user), the endpoint, response serialisation, and back out through middleware. Exceptions raised anywhere in that chain are converted to responses by registered handlers. At **shutdown** (SIGTERM from Docker or Kubernetes) Uvicorn stops accepting connections, finishes in-flight requests and runs the code after \`yield\` in the lifespan, disposing the pool.`,

  subtopics: [
    {
      title: "Project structure with APIRouter",
      body: `Group endpoints by feature in \`APIRouter\` instances and include them in the app. Each router can carry a \`prefix\`, \`tags\` for the docs, shared \`dependencies\` (e.g. "must be authenticated") and \`responses\`.

A common layout:

\`\`\`text
app/
  main.py            # create app, lifespan, middleware, include routers
  config.py          # Settings (pydantic-settings)
  db.py              # engine, sessionmaker, get_session dependency
  models.py          # SQLAlchemy ORM models
  schemas.py         # Pydantic request/response models
  auth.py            # hashing, JWT, get_current_user
  routers/
    items.py
    users.py
tests/
  conftest.py
  test_items.py
\`\`\`

Keep business logic in plain functions or service classes that take a session as an argument; routers should only translate HTTP to calls and back. That keeps logic testable without HTTP.`,
    },
    {
      title: "Typed settings with pydantic-settings",
      body: `\`pydantic-settings\` (a separate package since Pydantic v2) reads configuration from environment variables and \`.env\` files into a validated model. Missing required values fail at startup with a clear error instead of at the first request. Wrap construction in \`@lru_cache\` so it happens once, and inject it with \`Depends(get_settings)\` so tests can override it. Use \`SecretStr\` for secrets so they print as \`**********\`.`,
      code: {
        language: "python",
        filename: "app/config.py",
        code: `from functools import lru_cache
from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_prefix="APP_")

    database_url: str                       # APP_DATABASE_URL (required)
    jwt_secret: SecretStr                   # APP_JWT_SECRET (required)
    jwt_expire_minutes: int = 30
    cors_origins: list[str] = ["http://localhost:3000"]   # JSON in env: '["https://a.com"]'

@lru_cache
def get_settings() -> Settings:
    return Settings()

# print(get_settings().jwt_secret)  ->  **********`,
      },
    },
    {
      title: "Lifespan and async SQLAlchemy 2.0 sessions",
      body: `The \`lifespan\` parameter takes an async context manager: code before \`yield\` runs at startup, code after at shutdown. It replaces the deprecated \`@app.on_event("startup")\`/\`("shutdown")\` handlers and keeps setup and teardown together.

SQLAlchemy 2.0's asyncio extension provides \`create_async_engine\` (pool) and \`async_sessionmaker\`. Create **one engine per process** in the lifespan; open **one session per request** in a \`yield\` dependency. Queries use the 2.0 style \`select()\` with \`await session.execute(...)\` or \`await session.scalars(...)\`. Set \`expire_on_commit=False\` so objects stay readable after commit (otherwise attribute access would trigger an implicit refresh, which is not allowed in async code without awaiting).`,
      code: {
        language: "python",
        filename: "app/db.py",
        code: `from collections.abc import AsyncIterator
from typing import Annotated
from fastapi import Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import DeclarativeBase

class Base(DeclarativeBase):
    pass

# The engine and sessionmaker are created once per process in the lifespan (see main.py)
async def get_session(request: Request) -> AsyncIterator[AsyncSession]:
    async with request.app.state.sessionmaker() as session:
        yield session            # closed (connection returned to pool) afterwards

SessionDep = Annotated[AsyncSession, Depends(get_session)]`,
      },
    },
    {
      title: "Authentication: OAuth2 bearer tokens, JWT and password hashing",
      body: `\`OAuth2PasswordBearer(tokenUrl="auth/token")\` is a dependency that reads \`Authorization: Bearer <token>\`; if the header is missing it responds **401** \`{"detail":"Not authenticated"}\` with \`WWW-Authenticate: Bearer\`. It also wires the "Authorize" button in \`/docs\`.

A login endpoint accepts \`OAuth2PasswordRequestForm\` (form fields \`username\`, \`password\`), verifies the password hash, and returns \`{"access_token": ..., "token_type": "bearer"}\`. Tokens are **JWTs** signed with a server secret (the FastAPI docs use **PyJWT**: \`jwt.encode\`/\`jwt.decode(..., algorithms=["HS256"])\`). A \`get_current_user\` dependency decodes the token, checks expiry (\`exp\` claim, verified automatically by PyJWT), loads the user, and raises 401 otherwise.

Hash passwords with a slow, salted algorithm: **Argon2** (e.g. \`pwdlib\` with \`PasswordHash.recommended()\`, which the FastAPI docs now use) or bcrypt. Never store plain text or fast hashes like SHA-256.`,
    },
    {
      title: "Errors, middleware, CORS and background tasks",
      body: `**Exception handlers** map domain exceptions to HTTP responses in one place: \`@app.exception_handler(NotFound)\`. You can also override the handler for \`RequestValidationError\` to change the 422 shape, but keep the field information.

**Middleware** wraps every request: \`@app.middleware("http")\` for simple cases (timing, request ids), or ASGI middleware classes added with \`app.add_middleware\`. Middleware added **last** runs **outermost**. **CORS** (\`CORSMiddleware\`) is required when a browser app on another origin calls the API; list exact origins, because \`allow_origins=["*"]\` cannot be combined with credentials (browsers reject a wildcard \`Access-Control-Allow-Origin\` on credentialed requests).

**\`BackgroundTasks\`** runs a function after the response is sent, in the same process. It is fine for best-effort work like sending a notification email. It is **not durable**: if the worker restarts the task is lost, and there are no retries. For work that must happen (billing, video processing, LLM batch jobs) use a real queue such as Celery, Dramatiq, ARQ, or a managed queue (SQS, Pub/Sub) with separate workers.`,
    },
    {
      title: "Testing and deployment",
      body: `\`fastapi.testclient.TestClient\` (built on httpx) calls the app in-process without a server. Use it as a context manager (\`with TestClient(app) as client:\`) so the lifespan runs. Replace dependencies with \`app.dependency_overrides[get_session] = override_session\` to use a test database or a fake, and clear overrides after each test. For async tests, use \`httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test")\` with pytest-anyio or pytest-asyncio.

Deploy with \`fastapi run app/main.py --workers N\` (or \`uvicorn app.main:app --workers N\`), usually one container per process on Kubernetes with replicas doing the scaling. Behind a reverse proxy or load balancer, enable proxy headers so \`request.url\` and client IPs reflect \`X-Forwarded-*\` (\`--proxy-headers\` with \`--forwarded-allow-ips\` set to the proxy's addresses) and set \`root_path\` if the proxy serves the app under a path prefix.`,
    },
  ],

  syntax: {
    body: "Wiring a production app together:",
    code: {
      language: "python",
      filename: "app/main.py",
      code: `from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from app.config import get_settings
from app.routers import items, users

@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    engine = create_async_engine(settings.database_url, pool_size=10, max_overflow=5, pool_pre_ping=True)
    app.state.sessionmaker = async_sessionmaker(engine, expire_on_commit=False)
    yield                       # the app serves requests here
    await engine.dispose()      # close pooled connections on shutdown

app = FastAPI(title="Shop API", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(users.router, prefix="/users", tags=["users"])
app.include_router(items.router, prefix="/items", tags=["items"])`,
    },
  },

  examples: [
    {
      id: "router-and-crud",
      title: "A router backed by async SQLAlchemy",
      level: "intermediate",
      language: "python",
      filename: "app/routers/items.py",
      code: `from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import String, select
from sqlalchemy.orm import Mapped, mapped_column
from app.db import Base, SessionDep

class Item(Base):
    __tablename__ = "items"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100), unique=True)
    price_cents: Mapped[int]

class ItemCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    price_cents: int = Field(gt=0)

class ItemOut(ItemCreate):
    model_config = ConfigDict(from_attributes=True)   # read from ORM attributes
    id: int

router = APIRouter()

@router.post("", status_code=status.HTTP_201_CREATED)
async def create_item(data: ItemCreate, session: SessionDep) -> ItemOut:
    item = Item(**data.model_dump())
    session.add(item)
    await session.commit()          # INSERT ... RETURNING id
    return ItemOut.model_validate(item)

@router.get("")
async def list_items(session: SessionDep, limit: int = 20) -> list[ItemOut]:
    rows = await session.scalars(select(Item).order_by(Item.id).limit(limit))
    return [ItemOut.model_validate(i) for i in rows]

@router.get("/{item_id}")
async def get_item(item_id: int, session: SessionDep) -> ItemOut:
    item = await session.get(Item, item_id)
    if item is None:
        raise HTTPException(status_code=404, detail="Item not found")
    return ItemOut.model_validate(item)

# POST /items {"name":"Lamp","price_cents":2599}  -> 201 {"name":"Lamp","price_cents":2599,"id":1}
# GET  /items/1                                    -> 200 {"name":"Lamp","price_cents":2599,"id":1}
# GET  /items/99                                   -> 404 {"detail":"Item not found"}`,
      explanation: "The router knows nothing about engines or settings; it only asks for a `SessionDep`. `from_attributes=True` lets Pydantic read ORM objects. `session.get` uses the identity map and primary key; `session.scalars(select(...))` returns ORM objects rather than rows. Because the session comes from a dependency, tests can substitute a session bound to a test database.",
    },
    {
      id: "jwt-auth",
      title: "JWT login and a current-user dependency",
      level: "advanced",
      language: "python",
      filename: "app/auth.py",
      code: `from datetime import UTC, datetime, timedelta
from typing import Annotated
import jwt                                    # PyJWT
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from pwdlib import PasswordHash
from app.config import Settings, get_settings

password_hash = PasswordHash.recommended()     # Argon2id
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="auth/token")
router = APIRouter(prefix="/auth", tags=["auth"])

USERS = {"ada": {"username": "ada", "hash": password_hash.hash("correct horse")}}

def create_token(sub: str, s: Settings) -> str:
    exp = datetime.now(UTC) + timedelta(minutes=s.jwt_expire_minutes)
    return jwt.encode({"sub": sub, "exp": exp}, s.jwt_secret.get_secret_value(), algorithm="HS256")

@router.post("/token")
def login(form: Annotated[OAuth2PasswordRequestForm, Depends()],
          s: Annotated[Settings, Depends(get_settings)]) -> dict[str, str]:
    user = USERS.get(form.username)
    if user is None or not password_hash.verify(form.password, user["hash"]):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect username or password",
                            headers={"WWW-Authenticate": "Bearer"})
    return {"access_token": create_token(user["username"], s), "token_type": "bearer"}

def get_current_user(token: Annotated[str, Depends(oauth2_scheme)],
                     s: Annotated[Settings, Depends(get_settings)]) -> dict:
    unauthorized = HTTPException(status.HTTP_401_UNAUTHORIZED, "Could not validate credentials",
                                 headers={"WWW-Authenticate": "Bearer"})
    try:
        payload = jwt.decode(token, s.jwt_secret.get_secret_value(), algorithms=["HS256"])
    except jwt.InvalidTokenError:              # bad signature, malformed, or expired
        raise unauthorized from None
    user = USERS.get(payload.get("sub", ""))
    if user is None:
        raise unauthorized
    return user

CurrentUser = Annotated[dict, Depends(get_current_user)]

# POST /auth/token  form: username=ada&password=correct horse
#   200 {"access_token":"eyJhbGciOiJIUzI1NiIs...","token_type":"bearer"}
# GET /me  without Authorization header -> 401 {"detail":"Not authenticated"}
# GET /me  with an expired token        -> 401 {"detail":"Could not validate credentials"}`,
      explanation: "The login endpoint uses form fields because the OAuth2 password flow specifies them, which also makes the `/docs` Authorize dialog work. `algorithms=[\"HS256\"]` must be passed explicitly to `jwt.decode`, preventing algorithm-confusion attacks. Any route that declares `user: CurrentUser` (or a router with `dependencies=[Depends(get_current_user)]`) is protected. The same 401 for unknown user and wrong password avoids revealing which usernames exist.",
    },
    {
      id: "error-handlers-middleware",
      title: "Consistent errors and a timing middleware",
      level: "intermediate",
      language: "python",
      code: `import time
from uuid import uuid4
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

app = FastAPI()

class DomainError(Exception):
    status_code = 400
    code = "domain_error"
    def __init__(self, message: str):
        self.message = message

class OutOfStock(DomainError):
    status_code = 409
    code = "out_of_stock"

@app.exception_handler(DomainError)
async def domain_error_handler(request: Request, exc: DomainError) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content={"error": {"code": exc.code, "message": exc.message,
                           "request_id": request.state.request_id}},
    )

@app.middleware("http")
async def request_context(request: Request, call_next):
    request.state.request_id = request.headers.get("x-request-id", uuid4().hex)
    start = time.perf_counter()
    response = await call_next(request)
    response.headers["X-Request-ID"] = request.state.request_id
    response.headers["Server-Timing"] = f"app;dur={(time.perf_counter() - start) * 1000:.1f}"
    return response

@app.post("/orders")
async def place_order():
    raise OutOfStock("SKU-42 has 0 units left")

# POST /orders  with header X-Request-ID: r-7
# 409
# X-Request-ID: r-7
# Server-Timing: app;dur=0.4
# {"error":{"code":"out_of_stock","message":"SKU-42 has 0 units left","request_id":"r-7"}}`,
      explanation: "Service code raises domain exceptions that know nothing about HTTP; one handler (registered for the base class, so it covers subclasses) turns them into a uniform error envelope. The middleware sets a request id used by handlers and logs, and adds timing headers. Exact `dur` values vary per run.",
    },
    {
      id: "testing-overrides",
      title: "Testing with TestClient and dependency_overrides",
      level: "advanced",
      language: "python",
      filename: "tests/test_items.py",
      code: `import pytest
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool
from app.auth import get_current_user
from app.db import Base, get_session
from app.main import app

@pytest.fixture
def client():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", poolclass=StaticPool)  # one shared in-memory DB
    maker = async_sessionmaker(engine, expire_on_commit=False)

    async def override_session():
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        async with maker() as session:
            yield session

    app.dependency_overrides[get_session] = override_session
    app.dependency_overrides[get_current_user] = lambda: {"username": "test"}
    with TestClient(app) as c:      # runs the lifespan
        yield c
    app.dependency_overrides.clear()

def test_create_then_get(client: TestClient):
    r = client.post("/items", json={"name": "Lamp", "price_cents": 2599})
    assert r.status_code == 201
    item_id = r.json()["id"]
    assert client.get(f"/items/{item_id}").json() == {"name": "Lamp", "price_cents": 2599, "id": item_id}

def test_validation(client: TestClient):
    r = client.post("/items", json={"name": "", "price_cents": 0})
    assert r.status_code == 422
    assert [e["loc"] for e in r.json()["detail"]] == [["body", "name"], ["body", "price_cents"]]

# $ uv run pytest -q
# ..                                                    [100%]
# 2 passed in 0.31s`,
      explanation: "`dependency_overrides` swaps the database session and the auth check without touching production code. The in-memory SQLite engine keeps tests fast; for behaviour that depends on PostgreSQL features (JSONB, `ON CONFLICT`), run the same tests against a disposable PostgreSQL 17 container instead. Clearing overrides prevents one test's fakes leaking into another. The lifespan still runs, so the test environment needs `APP_DATABASE_URL` and `APP_JWT_SECRET` set (for example in CI env vars); that is harmless because `create_async_engine` does not connect until first use and the session dependency is overridden. Timing in the output varies.",
    },
    {
      id: "docker-uv",
      title: "Real-world: a Docker image with uv and graceful shutdown",
      level: "real-world",
      language: "dockerfile",
      filename: "Dockerfile",
      code: `FROM python:3.13-slim

# Copy the uv binary from its official image (pin a version tag in real projects)
COPY --from=ghcr.io/astral-sh/uv:latest /uv /uvx /bin/

ENV UV_COMPILE_BYTECODE=1 \\
    UV_LINK_MODE=copy \\
    PYTHONUNBUFFERED=1

WORKDIR /app

# 1) dependencies only: this layer is cached until pyproject.toml/uv.lock change
COPY pyproject.toml uv.lock ./
RUN uv sync --locked --no-dev --no-install-project

# 2) application code
COPY app ./app
RUN uv sync --locked --no-dev

RUN useradd --create-home appuser
USER appuser

EXPOSE 8000
# exec form: the server is PID 1 and receives SIGTERM directly
CMD ["/app/.venv/bin/fastapi", "run", "app/main.py", "--port", "8000", "--proxy-headers", "--forwarded-allow-ips", "*"]`,
      explanation: "Installing dependencies before copying source code means code edits rebuild in seconds. `--locked` fails the build if `uv.lock` is out of date, guaranteeing the image matches what was tested. The exec-form `CMD` lets Uvicorn receive SIGTERM, finish in-flight requests and run the lifespan shutdown. `--forwarded-allow-ips \"*\"` trusts `X-Forwarded-*` from any peer and is only appropriate when the container is reachable solely through your load balancer; otherwise list the proxy's IPs. On Kubernetes, run one process per container and scale with replicas.",
    },
  ],

  internals: `\`FastAPI(lifespan=...)\` passes the context manager to Starlette's router, which handles the ASGI **lifespan protocol**: Uvicorn sends \`lifespan.startup\`, the app enters the context manager and replies \`lifespan.startup.complete\`; on shutdown it exits the context manager. With \`--workers 4\` each worker process runs its own lifespan, so you get four engines and four pools: size pools so \`workers × replicas × (pool_size + max_overflow)\` stays below PostgreSQL's \`max_connections\`.

\`app.add_middleware\` does not wrap immediately; Starlette builds the middleware stack when the app first starts, wrapping \`ServerErrorMiddleware\` (outermost, turns unhandled errors into 500), user middleware, \`ExceptionMiddleware\` (runs your \`exception_handler\`s and \`HTTPException\` handling) and the router. \`@app.middleware("http")\` is implemented with \`BaseHTTPMiddleware\`; pure ASGI middleware is faster and does not interfere with streaming responses.

\`dependency_overrides\` is a plain dict consulted during dependency resolution: when FastAPI is about to call a dependency function it looks it up in the dict and calls the replacement instead, analysing the replacement's own signature. \`BackgroundTasks\` are attached to the response and run by Starlette after the last body chunk is sent, inside the same worker.`,

  mistakes: [
    {
      title: "Creating an engine or client per request",
      explanation: "A new engine per request creates a new connection pool each time; under load PostgreSQL hits `max_connections` and requests fail. The same applies to `httpx.AsyncClient`, which pools connections. Create them once in the lifespan.",
      wrong: { language: "python", code: `async def get_session():
    engine = create_async_engine(DATABASE_URL)   # new pool every request
    async with async_sessionmaker(engine)() as s:
        yield s` },
      right: { language: "python", code: `@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.engine = create_async_engine(DATABASE_URL)
    app.state.sessionmaker = async_sessionmaker(app.state.engine, expire_on_commit=False)
    yield
    await app.state.engine.dispose()` },
    },
    {
      title: "Using BackgroundTasks for work that must not be lost",
      explanation: "Background tasks live in the worker's memory. A deploy, crash or autoscaler scale-down silently drops them, and nothing retries. Use a durable queue for anything with business impact.",
      wrong: { language: "python", code: `@app.post("/invoices")
async def create_invoice(data: InvoiceIn, tasks: BackgroundTasks):
    tasks.add_task(charge_card, data.customer_id, data.amount)   # lost on restart
    return {"status": "accepted"}` },
      right: { language: "python", code: `@app.post("/invoices", status_code=202)
async def create_invoice(data: InvoiceIn, queue: QueueDep):
    job_id = await queue.enqueue("charge_card", data.model_dump())   # persisted, retried by workers
    return {"status": "accepted", "job_id": job_id}` },
    },
    {
      title: "Hard-coding secrets and reading os.environ everywhere",
      explanation: "Secrets in source end up in Git history; scattered `os.environ[...]` reads fail late with `KeyError` and cannot be overridden in tests. Centralise in a Settings model validated at startup.",
      wrong: { language: "python", code: `SECRET = "dev-secret-123"
DB = os.environ["DATABASE_URL"]   # KeyError on first request if missing` },
      right: { language: "python", code: `class Settings(BaseSettings):
    database_url: str
    jwt_secret: SecretStr

SettingsDep = Annotated[Settings, Depends(get_settings)]` },
    },
    {
      title: "Wildcard CORS with credentials",
      explanation: "`allow_origins=[\"*\"]` plus cookies or auth headers either fails in the browser or, with reflect-any-origin hacks, lets any website make authenticated requests on behalf of your users.",
      wrong: { language: "python", code: `app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_credentials=True)` },
      right: { language: "python", code: `app.add_middleware(CORSMiddleware,
                   allow_origins=["https://app.example.com"],
                   allow_credentials=True, allow_methods=["*"], allow_headers=["*"])` },
    },
  ],

  bestPractices: [
    "Create engines, pools and HTTP clients once per process in the lifespan, and dispose of them after `yield`.",
    "Keep endpoints thin: validate with schemas, call a service function, map domain errors to HTTP in exception handlers.",
    "Read all configuration through a cached `Settings` dependency; use `SecretStr` for secrets and fail fast at startup.",
    "Use short-lived access tokens, explicit `algorithms=[...]` when decoding JWTs, Argon2 or bcrypt for passwords, and identical errors for unknown user and wrong password.",
    "Test through HTTP with `TestClient` and `dependency_overrides`; run the critical tests against a real PostgreSQL in CI.",
    "Manage schema changes with migrations (Alembic) rather than `create_all` in production.",
    "In containers, use exec-form `CMD`, a non-root user, `uv sync --locked`, and one process per container when an orchestrator handles scaling.",
  ],

  interview: [
    {
      question: "Why use a lifespan handler instead of module-level globals for a database engine?",
      answer: "The lifespan ties the resource to the application's start and stop events: it is created after configuration is loaded (and after worker processes fork, so pools are not shared across processes), and it is disposed cleanly on SIGTERM so connections close gracefully. Tests that enter `TestClient(app)` get the same setup, and overrides can replace it. Module-level globals are created at import time, before settings may be ready, are hard to replace in tests, and are never closed.",
      level: "intermediate",
    },
    {
      question: "How would you test an endpoint that requires authentication and a database?",
      answer: "Use `app.dependency_overrides` to replace `get_current_user` with a function returning a fixed test user, and `get_session` with one bound to a test database (an in-memory SQLite for pure logic, or a disposable PostgreSQL via Testcontainers or a CI service for realistic behaviour, wrapping each test in a rolled-back transaction). Call the endpoints with `TestClient` inside a `with` block so the lifespan runs, assert status codes and JSON, and clear overrides after each test. Separately, test the real auth dependency with valid, expired and tampered tokens.",
      level: "advanced",
    },
    {
      question: "When is FastAPI's BackgroundTasks appropriate, and what would you use instead?",
      answer: "It suits short, best-effort work that may be lost without harm: sending a non-critical notification, warming a cache, writing an analytics event. It runs in the same process after the response and has no persistence, retries, scheduling or visibility. For important or long-running jobs (payments, report generation, LLM batch processing) use a durable broker and separate workers: Celery or Dramatiq with Redis/RabbitMQ, ARQ, or a managed queue like SQS, and return 202 with a job id the client can poll.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "self-check",
      id: "notes-service",
      title: "A notes service with users, auth and tests",
      difficulty: "hard",
      language: "python",
      prompt: "Build an `app/` package with: `Settings` (database URL, JWT secret, token minutes); a lifespan that creates an async engine and sessionmaker on `app.state`; ORM models `User(id, username unique, password_hash)` and `Note(id, owner_id FK, text)`; routers `/auth` (POST `/register` returning 201, POST `/token`) and `/notes` (GET list and POST create, both requiring a current user, notes scoped to the owner). Write pytest tests using `TestClient` and an overridden session dependency.",
      requirements: [
        "Passwords hashed with Argon2 (pwdlib) and never returned",
        "JWT decoding passes `algorithms=[\"HS256\"]` and invalid or expired tokens give 401",
        "Users can only see their own notes",
        "Tests cover register → token → create note → list notes, plus unauthenticated access",
      ],
      input: "register ada, get token, POST /notes {\"text\":\"hello\"}, GET /notes; register bob, GET /notes with bob's token",
      expectedOutput: "ada: [{\"id\":1,\"text\":\"hello\"}]  bob: []",
      hints: [
        "`NoteOut` should contain `id` and `text` only; use `ConfigDict(from_attributes=True)`.",
        "`get_current_user` can depend on `SessionDep` to load the user from the database by the `sub` claim.",
        "Filter with `select(Note).where(Note.owner_id == user.id)`.",
        "In tests, register users through the API instead of inserting rows, so the hashing path is exercised too.",
      ],
      checklist: [
        "`GET /notes` without a token returns 401 `{\"detail\":\"Not authenticated\"}`",
        "Registering the same username twice returns 409",
        "A token signed with a different secret returns 401",
        "Bob's `GET /notes` returns `[]` after Ada created a note",
        "No response body anywhere contains `password_hash`",
        "`uv run pytest` passes without a running PostgreSQL server",
      ],
      solution: `# app/models.py
from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column
from app.db import Base

class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(50), unique=True)
    password_hash: Mapped[str]

class Note(Base):
    __tablename__ = "notes"
    id: Mapped[int] = mapped_column(primary_key=True)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    text: Mapped[str] = mapped_column(String(2000))

# app/auth.py
from datetime import UTC, datetime, timedelta
from typing import Annotated
import jwt
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from pwdlib import PasswordHash
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from app.config import Settings, get_settings
from app.db import SessionDep
from app.models import User

hasher = PasswordHash.recommended()
oauth2 = OAuth2PasswordBearer(tokenUrl="auth/token")
router = APIRouter(prefix="/auth", tags=["auth"])
SettingsDep = Annotated[Settings, Depends(get_settings)]

class RegisterIn(BaseModel):
    username: str = Field(min_length=3, max_length=50)
    password: str = Field(min_length=8)

class UserOut(BaseModel):
    id: int
    username: str

@router.post("/register", status_code=201)
async def register(data: RegisterIn, session: SessionDep) -> UserOut:
    user = User(username=data.username, password_hash=hasher.hash(data.password))
    session.add(user)
    try:
        await session.commit()
    except IntegrityError:
        await session.rollback()
        raise HTTPException(409, "Username taken") from None
    return UserOut(id=user.id, username=user.username)

@router.post("/token")
async def token(form: Annotated[OAuth2PasswordRequestForm, Depends()],
                session: SessionDep, s: SettingsDep) -> dict[str, str]:
    user = await session.scalar(select(User).where(User.username == form.username))
    if user is None or not hasher.verify(form.password, user.password_hash):
        raise HTTPException(401, "Incorrect username or password",
                            headers={"WWW-Authenticate": "Bearer"})
    exp = datetime.now(UTC) + timedelta(minutes=s.jwt_expire_minutes)
    tok = jwt.encode({"sub": str(user.id), "exp": exp},
                     s.jwt_secret.get_secret_value(), algorithm="HS256")
    return {"access_token": tok, "token_type": "bearer"}

async def get_current_user(tok: Annotated[str, Depends(oauth2)],
                           session: SessionDep, s: SettingsDep) -> User:
    err = HTTPException(401, "Could not validate credentials",
                        headers={"WWW-Authenticate": "Bearer"})
    try:
        payload = jwt.decode(tok, s.jwt_secret.get_secret_value(), algorithms=["HS256"])
    except jwt.InvalidTokenError:
        raise err from None
    user = await session.get(User, int(payload["sub"]))
    if user is None:
        raise err
    return user

CurrentUser = Annotated[User, Depends(get_current_user)]

# app/routers/notes.py
from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from app.auth import CurrentUser
from app.db import SessionDep
from app.models import Note

router = APIRouter(prefix="/notes", tags=["notes"])

class NoteIn(BaseModel):
    text: str = Field(min_length=1, max_length=2000)

class NoteOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    text: str

@router.get("")
async def list_notes(user: CurrentUser, session: SessionDep) -> list[NoteOut]:
    notes = await session.scalars(select(Note).where(Note.owner_id == user.id).order_by(Note.id))
    return [NoteOut.model_validate(n) for n in notes]

@router.post("", status_code=201)
async def create_note(data: NoteIn, user: CurrentUser, session: SessionDep) -> NoteOut:
    note = Note(owner_id=user.id, text=data.text)
    session.add(note)
    await session.commit()
    return NoteOut.model_validate(note)

# tests/test_notes.py
def auth(client, name):
    client.post("/auth/register", json={"username": name, "password": "password123"})
    tok = client.post("/auth/token", data={"username": name, "password": "password123"}).json()
    return {"Authorization": f"Bearer {tok['access_token']}"}

def test_notes_are_private(client):     # fixture like the lesson's, overriding only get_session
    ada = auth(client, "ada")
    assert client.post("/notes", json={"text": "hello"}, headers=ada).status_code == 201
    assert client.get("/notes", headers=ada).json() == [{"id": 1, "text": "hello"}]
    assert client.get("/notes", headers=auth(client, "bob")).json() == []

def test_requires_auth(client):
    r = client.get("/notes")
    assert r.status_code == 401
    assert r.json() == {"detail": "Not authenticated"}`,
      explanation: "Every cross-cutting concern is a dependency: settings, session, current user. Routers compose them and tests replace only the session, so the real hashing and JWT code is exercised end to end. Ownership is enforced in the query itself (`WHERE owner_id = ...`), which is safer than filtering after loading. The unique constraint plus `IntegrityError` handling avoids a race between \"check if exists\" and \"insert\".",
    },
    {
      kind: "self-check",
      id: "deploy-checklist",
      title: "Production-ready configuration review",
      difficulty: "medium",
      language: "python",
      prompt: "You inherit this `main.py`. List every production problem and rewrite it: \n\n```python\nimport os, requests\nfrom fastapi import FastAPI, BackgroundTasks\nfrom fastapi.middleware.cors import CORSMiddleware\nfrom sqlalchemy.ext.asyncio import create_async_engine\n\napp = FastAPI()\napp.add_middleware(CORSMiddleware, allow_origins=[\"*\"], allow_credentials=True)\nSECRET = \"changeme\"\n\n@app.on_event(\"startup\")\nasync def startup():\n    app.state.engine = create_async_engine(os.environ[\"DB\"])\n\n@app.post(\"/reports\")\nasync def report(tasks: BackgroundTasks):\n    data = requests.get(\"https://billing.internal/export\").json()\n    tasks.add_task(generate_pdf_and_email, data)\n    return {\"ok\": True}\n```",
      requirements: [
        "Identify at least five distinct problems",
        "Replace `on_event` with a lifespan that also disposes the engine",
        "Use typed settings and an async HTTP client created once",
        "Choose an appropriate approach for the report job and status code",
      ],
      hints: [
        "Look at: CORS, secrets, config loading, deprecated APIs, resource cleanup, blocking calls in `async def`, durability of background work.",
        "`httpx.AsyncClient` belongs in the lifespan, next to the engine.",
        "A long-running job that must complete deserves a queue and a 202 response with a job id.",
      ],
      checklist: [
        "Mentions wildcard origins with credentials and fixes it with an explicit origin list from settings",
        "Mentions the hard-coded secret and `os.environ` KeyError at startup; uses `BaseSettings` with `SecretStr`",
        "Mentions deprecated `on_event` and the missing `engine.dispose()`",
        "Mentions blocking `requests.get` inside `async def` and replaces it with an awaited `httpx.AsyncClient` call (with a timeout)",
        "Mentions that `BackgroundTasks` is not durable for report generation and enqueues a job, returning 202",
      ],
      solution: `from contextlib import asynccontextmanager
from functools import lru_cache
from typing import Annotated
import httpx
from fastapi import Depends, FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.ext.asyncio import create_async_engine
from app.queue import Queue          # thin wrapper over e.g. ARQ/Redis or SQS

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="APP_")
    database_url: str
    jwt_secret: SecretStr
    billing_url: str = "https://billing.internal"
    cors_origins: list[str] = ["https://app.example.com"]

@lru_cache
def get_settings() -> Settings:
    return Settings()                 # raises a clear ValidationError at startup if missing

@asynccontextmanager
async def lifespan(app: FastAPI):
    s = get_settings()
    app.state.engine = create_async_engine(s.database_url, pool_pre_ping=True)
    app.state.http = httpx.AsyncClient(base_url=s.billing_url, timeout=10)
    app.state.queue = await Queue.connect()
    yield
    await app.state.queue.close()
    await app.state.http.aclose()
    await app.state.engine.dispose()

app = FastAPI(lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=get_settings().cors_origins,
                   allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

@app.post("/reports", status_code=status.HTTP_202_ACCEPTED)
async def report(request: Request) -> dict[str, str]:
    r = await request.app.state.http.get("/export")
    r.raise_for_status()
    job_id = await request.app.state.queue.enqueue("generate_pdf_and_email", r.json())
    return {"status": "queued", "job_id": job_id}

# Problems fixed:
# 1. allow_origins=["*"] with credentials -> explicit origins from settings
# 2. hard-coded SECRET -> SecretStr from the environment
# 3. os.environ["DB"] KeyError -> validated Settings, fails fast with a clear message
# 4. deprecated @app.on_event -> lifespan, with engine.dispose() on shutdown
# 5. blocking requests.get in async def -> awaited httpx.AsyncClient with timeout, created once
# 6. non-durable BackgroundTasks for important work -> durable queue, 202 + job id
# 7. returned {"ok": True} with 200 -> 202 Accepted with a pollable job id`,
      explanation: "Each fix follows one principle: configuration is validated once, resources are owned by the lifespan, `async def` never blocks, important work goes to durable infrastructure, and the HTTP contract tells the client the truth (202 means \"accepted, not done\"). The `Queue` wrapper is intentionally abstract: the same pattern applies to ARQ, Celery, Dramatiq or a managed cloud queue.",
    },
  ],

  quiz: [
    {
      id: "pf-lifespan",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What replaces `@app.on_event(\"startup\")` and `@app.on_event(\"shutdown\")` in current FastAPI?",
      options: ["Middleware", "A `lifespan` async context manager passed to `FastAPI(lifespan=...)`", "`BackgroundTasks`", "A dependency with `use_cache=False`"],
      answer: 1,
      explanation: "Code before `yield` runs at startup and code after it at shutdown; `on_event` is deprecated.",
    },
    {
      id: "pf-workers-pools",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "You run 3 replicas, each with `fastapi run --workers 4`, and the engine uses `pool_size=10, max_overflow=5`. What is the maximum number of PostgreSQL connections the app can open?",
      options: ["15", "60", "120", "180"],
      answer: 3,
      explanation: "Each worker process has its own engine: 3 × 4 × (10 + 5) = 180. It must stay below the server's `max_connections` (100 by default), so this configuration needs smaller pools or a pooler like PgBouncer.",
      optionNotes: ["That is one process.", "That ignores max_overflow and replicas.", "That ignores max_overflow.", null],
    },
    {
      id: "pf-no-token",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A route depends on `OAuth2PasswordBearer(tokenUrl=\"auth/token\")`. A request arrives without an `Authorization` header. What is the response?",
      options: ["422 with a missing-header error", "401 `{\"detail\":\"Not authenticated\"}`", "403 `{\"detail\":\"Forbidden\"}`", "The endpoint runs with `token=None`"],
      answer: 1,
      explanation: "The scheme dependency raises 401 with `WWW-Authenticate: Bearer` before your code runs (unless created with `auto_error=False`, in which case it returns None).",
    },
    {
      id: "pf-overrides",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`app.dependency_overrides[get_session] = fake_session` replaces `get_session` for every route that depends on it, including sub-dependencies such as `get_current_user`.",
      answer: true,
      explanation: "Overrides are consulted whenever FastAPI resolves that dependency, wherever it appears in the tree.",
    },
    {
      id: "pf-bg-durable",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "An endpoint must trigger a 10-minute video transcode that must not be lost if the pod restarts. Best design?",
      options: ["`BackgroundTasks.add_task(transcode, ...)`", "`asyncio.create_task(transcode(...))` in the endpoint", "Enqueue a job in a durable queue processed by separate workers; return 202 with a job id", "Run it synchronously in a `def` endpoint"],
      answer: 2,
      explanation: "Only a durable queue survives restarts and supports retries; the other options keep work in the web process's memory or block a request for minutes.",
    },
    {
      id: "pf-jwt-bug",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "What is the security problem here?",
      code: { language: "python", code: `payload = jwt.decode(token, options={"verify_signature": False})
user = await session.get(User, int(payload["sub"]))` },
      options: ["Nothing, PyJWT verifies by default", "Anyone can forge a token for any user id because the signature is never checked", "It should use RS256", "`sub` must be an integer"],
      answer: 1,
      explanation: "Disabling signature verification makes the token an unauthenticated claim. Always decode with the key and an explicit `algorithms=[...]` list.",
    },
  ],

  recap: [
    "Split features into `APIRouter`s, keep endpoints thin, and centralise configuration in a cached pydantic-settings `Settings` dependency.",
    "The lifespan creates per-process resources (engine, HTTP clients) and disposes them on shutdown; sessions are per request via a `yield` dependency.",
    "Auth = `OAuth2PasswordBearer` + verified JWT (explicit algorithms, expiry) + Argon2/bcrypt hashes, packaged as a `CurrentUser` dependency.",
    "Exception handlers give uniform error bodies; middleware adds request ids, timing and CORS; `BackgroundTasks` is best-effort only.",
    "Test with `TestClient` and `dependency_overrides`; deploy with `uv sync --locked`, exec-form `fastapi run`, proxy headers and pools sized for workers × replicas.",
  ],

  flashcards: [
    { id: "fc-lifespan", kind: "syntax", front: "Skeleton of a FastAPI lifespan?", back: "`@asynccontextmanager async def lifespan(app): setup...; yield; teardown...` then `FastAPI(lifespan=lifespan)`." },
    { id: "fc-overrides", kind: "concept", front: "How do you swap the DB session in tests?", back: "`app.dependency_overrides[get_session] = override_session`, then call endpoints with `TestClient`; clear the dict afterwards." },
    { id: "fc-bg", kind: "mistake", front: "Why not process payments in `BackgroundTasks`?", back: "They run in the web process's memory after the response: no persistence, no retries; lost on restart. Use a durable queue." },
    { id: "fc-jwt", kind: "interview", front: "Two must-dos when decoding a JWT?", back: "Verify the signature with the server key and pass an explicit `algorithms=[\"HS256\"]` (or your algorithm); rely on `exp` for expiry." },
    { id: "fc-pools", kind: "concept", front: "Total DB connections formula?", back: "replicas × workers × (pool_size + max_overflow). Keep it under PostgreSQL `max_connections` or use PgBouncer." },
  ],

  references: [
    { label: "FastAPI: Bigger applications (APIRouter)", url: "https://fastapi.tiangolo.com/tutorial/bigger-applications/" },
    { label: "FastAPI: Lifespan events", url: "https://fastapi.tiangolo.com/advanced/events/" },
    { label: "FastAPI: OAuth2 with password hashing and JWT", url: "https://fastapi.tiangolo.com/tutorial/security/oauth2-jwt/" },
    { label: "FastAPI: Testing dependencies with overrides", url: "https://fastapi.tiangolo.com/advanced/testing-dependencies/" },
    { label: "FastAPI: Deployment with Docker", url: "https://fastapi.tiangolo.com/deployment/docker/" },
    { label: "Pydantic Settings", url: "https://docs.pydantic.dev/latest/concepts/pydantic_settings/" },
    { label: "SQLAlchemy 2.0: Asynchronous I/O (asyncio)", url: "https://docs.sqlalchemy.org/en/20/orm/extensions/asyncio.html" },
    { label: "uv: Using uv in Docker", url: "https://docs.astral.sh/uv/guides/integration/docker/" },
  ],
};

export default productionFastapi;
