import type { Lesson } from "@/types/content";

const fastapiFundamentals: Lesson = {
  slug: "fastapi-fundamentals",
  title: "FastAPI Fundamentals: ASGI, Routes, Validation and Dependencies",
  level: "advanced",
  minutes: 55,
  summary: "Build typed HTTP APIs with FastAPI: how ASGI servers run your app, how type hints become parsing and validation, how Pydantic models describe bodies and responses, and how Depends wires shared logic into endpoints.",
  objectives: [
    "Explain WSGI vs ASGI and where FastAPI, Starlette, Pydantic and Uvicorn fit",
    "Declare path, query and body parameters with type hints and `Annotated` constraints",
    "Shape responses with `response_model`, status codes and `HTTPException`",
    "Choose between `async def` and `def` endpoints based on the code they call",
    "Share logic with `Depends`, including `yield` dependencies that clean up",
  ],
  keyConcepts: ["ASGI", "Uvicorn", "Path and query parameters", "Pydantic models", "422 validation errors", "response_model", "HTTPException", "OpenAPI /docs", "async def vs def", "Depends"],

  what: `**FastAPI** is a Python web framework for building HTTP APIs. You write ordinary functions with type hints, decorate them with a route (\`@app.get("/items/{item_id}")\`), and FastAPI turns those hints into request parsing, validation, serialisation and an **OpenAPI** schema with interactive docs at \`/docs\`.

It is a thin, well-designed layer over two libraries: **Starlette** (the ASGI toolkit that provides routing, requests, responses, middleware and WebSockets) and **Pydantic v2** (data validation with a Rust core). An **ASGI server** such as **Uvicorn** actually listens on the socket and calls your app.`,

  why: `Every API spends a surprising amount of code checking input: is \`limit\` an integer, is it positive, does the JSON body have a \`name\`, is \`email\` a string? Hand-written checks drift out of sync with documentation and leak \`KeyError\`s as 500 errors.

FastAPI makes the function signature the single source of truth: the same type hints drive validation, editor autocompletion, the response shape and the published API contract that frontend and partner teams generate clients from. Combined with \`async\` support, it is the default choice for new Python API services and for AI backends that stream model output or fan out to many slow upstream calls.`,

  how: `When a request arrives, Uvicorn parses the HTTP bytes and calls your app with the ASGI interface: \`await app(scope, receive, send)\`. Starlette's router matches the path and method to a route. FastAPI then uses a **dependant** it built at import time by inspecting your function's signature:

1. Names that appear in the path template are **path parameters**.
2. Parameters typed as Pydantic models are read from the **JSON body**.
3. Other simple types (\`int\`, \`str\`, \`bool\`, \`list[str]\` with \`Query\`) are **query parameters**.
4. \`Depends(...)\` parameters are resolved by calling other functions first.

Each value is validated by Pydantic. If any fail, FastAPI returns **422 Unprocessable Entity** with a list of errors and never calls your function. Otherwise your function runs (directly on the event loop if \`async def\`, in a thread pool if \`def\`), and its return value is validated against the response model, converted to JSON and sent back.`,

  subtopics: [
    {
      title: "WSGI vs ASGI, and the FastAPI stack",
      body: `**WSGI** (PEP 3333) is the classic synchronous interface used by Flask and traditional Django: the server calls \`app(environ, start_response)\` and one worker thread is busy until the response is complete. **ASGI** is its asynchronous successor: \`async def app(scope, receive, send)\`. Because the app is a coroutine, one process can interleave thousands of connections while each waits on I/O, and the protocol also supports WebSockets and streaming.

The FastAPI stack:

| Layer | Role |
|---|---|
| Uvicorn (or Hypercorn, Granian) | ASGI server: sockets, HTTP parsing, workers |
| Starlette | Routing, Request/Response, middleware, WebSockets, TestClient |
| Pydantic v2 | Parsing and validating data, JSON serialisation, JSON Schema |
| FastAPI | Signature inspection, dependency injection, OpenAPI generation |

**Django** is a batteries-included framework (ORM, admin, auth, templates) and is the better fit for content-heavy sites with server-rendered pages; it supports ASGI too. **Flask** is a minimal WSGI micro-framework. FastAPI targets API services where typed contracts and async I/O matter most.`,
    },
    {
      title: "Installing and running: fastapi dev and fastapi run",
      body: `Install with the \`standard\` extra, which brings Uvicorn, the \`fastapi\` CLI, \`httpx\` (for tests), \`email-validator\` and multipart form support: \`uv add "fastapi[standard]"\` (or \`pip install "fastapi[standard]"\`).

- \`fastapi dev main.py\` starts a development server on \`http://127.0.0.1:8000\` with **auto-reload** when files change.
- \`fastapi run main.py\` starts a production server listening on \`0.0.0.0:8000\` **without** reload; add \`--workers 4\` for multiple processes.

Both are thin wrappers around Uvicorn; \`uvicorn main:app --reload\` is the equivalent lower-level command.`,
      code: {
        language: "bash",
        code: `uv init shop-api && cd shop-api
uv add "fastapi[standard]"
uv run fastapi dev main.py
#   Serving at: http://127.0.0.1:8000
#   API docs:   http://127.0.0.1:8000/docs`,
      },
    },
    {
      title: "Path and query parameters with Annotated constraints",
      body: `Path parameters come from \`{name}\` placeholders in the route; their type hint converts the string from the URL (\`"42"\` becomes \`42\`). Any other scalar parameter is a query parameter; giving it a default makes it optional. Extra constraints and metadata go in \`Annotated[type, Query(...)]\` or \`Annotated[type, Path(...)]\`: \`ge\`, \`le\`, \`min_length\`, \`max_length\`, \`pattern\`, \`alias\`, \`description\`. \`Annotated\` is the recommended style because the default value stays a normal Python default and the function remains callable outside FastAPI.

Routes match **in declaration order**, so declare \`/users/me\` before \`/users/{user_id}\`, otherwise \`"me"\` is captured as \`user_id\` and fails integer validation.`,
      code: {
        language: "python",
        code: `from typing import Annotated
from fastapi import FastAPI, Path, Query

app = FastAPI()

@app.get("/items/{item_id}")
async def read_item(
    item_id: Annotated[int, Path(ge=1)],
    q: Annotated[str | None, Query(max_length=50)] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 10,
    tags: Annotated[list[str], Query()] = [],
):
    return {"item_id": item_id, "q": q, "limit": limit, "tags": tags}

# GET /items/7?tags=a&tags=b
# {"item_id":7,"q":null,"limit":10,"tags":["a","b"]}`,
      },
    },
    {
      title: "Request bodies, response models and status codes",
      body: `A parameter typed as a Pydantic \`BaseModel\` is read from the JSON body. Pydantic validates types and constraints declared with \`Field(...)\`, and by default **coerces** compatible input in lax mode (\`"3"\` becomes \`3\` for an \`int\` field).

The **response model** is taken from the return annotation (or \`response_model=\` on the decorator). FastAPI validates the returned value against it and **filters out** fields not in the model, which is how you avoid leaking \`password_hash\` from a database object. Set the success status with \`status_code=201\` (use \`fastapi.status\` constants for readability). For failures, \`raise HTTPException(status_code=404, detail="Item not found")\`, which produces \`{"detail":"Item not found"}\`.`,
    },
    {
      title: "async def vs def endpoints, and dependency injection",
      body: `An \`async def\` endpoint runs **on the event loop**. That is ideal when everything inside is awaited (\`httpx.AsyncClient\`, \`asyncpg\`, async SQLAlchemy). But a blocking call inside it (\`time.sleep\`, \`requests.get\`, a sync DB driver) freezes **every** request on that worker. A plain \`def\` endpoint is run by FastAPI in a **thread pool** (AnyIO's, 40 threads by default), so blocking libraries are safe there.

\`Depends(fn)\` declares that a parameter is produced by calling \`fn\`, whose own parameters are resolved the same way (query parameters, headers, other dependencies). Dependencies are cached per request, so two parameters (or sub-dependencies) that depend on \`get_db\` share one session. A dependency that uses \`yield\` acts like a context manager: code before \`yield\` is setup, the yielded value is injected, and code after \`yield\` (ideally in \`finally\`) is cleanup that runs once the request has been handled, even when the endpoint raised.`,
      code: {
        language: "python",
        code: `from typing import Annotated
from fastapi import Depends, FastAPI, Query

app = FastAPI()

class Pagination:
    def __init__(self, offset: int = 0, limit: Annotated[int, Query(le=100)] = 20):
        self.offset, self.limit = offset, limit

PageDep = Annotated[Pagination, Depends()]   # Depends() with no arg uses the annotated class

@app.get("/orders")
async def list_orders(page: PageDep):
    return {"offset": page.offset, "limit": page.limit}

# GET /orders?limit=5  ->  {"offset":0,"limit":5}`,
      },
    },
  ],

  syntax: {
    body: "The shape of a typical FastAPI module:",
    code: {
      language: "python",
      filename: "main.py",
      code: `from typing import Annotated
from fastapi import Depends, FastAPI, HTTPException, Path, Query, status
from pydantic import BaseModel, Field

app = FastAPI(title="Shop API", version="1.0.0")

class ItemIn(BaseModel):                     # request body schema
    name: str = Field(min_length=1, max_length=100)
    price_cents: int = Field(gt=0)

class ItemOut(ItemIn):                       # response schema
    id: int

def get_store() -> dict[int, ItemOut]:       # a dependency
    ...

StoreDep = Annotated[dict[int, ItemOut], Depends(get_store)]

@app.post("/items", status_code=status.HTTP_201_CREATED)
async def create_item(item: ItemIn, store: StoreDep) -> ItemOut:
    ...

@app.get("/items/{item_id}")
async def get_item(item_id: Annotated[int, Path(ge=1)], store: StoreDep) -> ItemOut:
    if item_id not in store:
        raise HTTPException(status_code=404, detail="Item not found")
    return store[item_id]`,
    },
  },

  examples: [
    {
      id: "hello-fastapi",
      title: "Hello FastAPI: a path parameter with automatic conversion",
      level: "basic",
      language: "python",
      filename: "main.py",
      code: `from fastapi import FastAPI

app = FastAPI()

@app.get("/")
async def root():
    return {"message": "Hello"}

@app.get("/square/{n}")
async def square(n: int):
    return {"n": n, "square": n * n}

# $ fastapi dev main.py
# GET /            -> 200 {"message":"Hello"}
# GET /square/12   -> 200 {"n":12,"square":144}
# GET /square/abc  -> 422 (see the next example for the body)`,
      explanation: "The `n: int` hint does real work: FastAPI converts the URL segment `\"12\"` to the integer `12` before calling `square`. Returning a dict is fine; FastAPI serialises it to JSON. Opening `/docs` shows both routes, their parameters and a \"Try it out\" button, all generated from this code.",
    },
    {
      id: "validation-422",
      title: "What a 422 validation error looks like",
      level: "intermediate",
      language: "python",
      code: `from typing import Annotated
from fastapi import FastAPI, Query
from pydantic import BaseModel, Field

app = FastAPI()

class Signup(BaseModel):
    username: str = Field(min_length=3)
    age: int = Field(ge=13)

@app.post("/signup")
async def signup(body: Signup, ref: Annotated[str | None, Query()] = None):
    return {"ok": True, "username": body.username, "ref": ref}

# POST /signup  body: {"username": "al", "age": "12"}
# 422 Unprocessable Entity
# {
#   "detail": [
#     {
#       "type": "string_too_short",
#       "loc": ["body", "username"],
#       "msg": "String should have at least 3 characters",
#       "input": "al",
#       "ctx": {"min_length": 3}
#     },
#     {
#       "type": "greater_than_equal",
#       "loc": ["body", "age"],
#       "msg": "Input should be greater than or equal to 13",
#       "input": "12",
#       "ctx": {"ge": 13}
#     }
#   ]
# }
#
# POST /signup  body: {"username": "alice", "age": "30"}
# 200 {"ok":true,"username":"alice","ref":null}`,
      explanation: "Pydantic collects **all** errors instead of stopping at the first. Each has a machine-readable `type`, a `loc` path (`body`, `query`, `path` or `header` followed by the field), a human `msg`, the offending `input` and constraint context in `ctx`. Note `\"30\"` was accepted for `age`: in lax mode Pydantic coerces numeric strings to `int`. Frontends can map `loc` straight onto form fields.",
    },
    {
      id: "response-model-filtering",
      title: "Response models hide internal fields",
      level: "intermediate",
      language: "python",
      code: `from fastapi import FastAPI, HTTPException, status
from pydantic import BaseModel, EmailStr

app = FastAPI()

class UserIn(BaseModel):
    email: EmailStr
    password: str

class UserOut(BaseModel):
    id: int
    email: EmailStr

class UserInDB(UserOut):
    password_hash: str

DB: dict[int, UserInDB] = {}

@app.post("/users", status_code=status.HTTP_201_CREATED, response_model=UserOut)
async def create_user(user: UserIn) -> UserInDB:
    if any(u.email == user.email for u in DB.values()):
        raise HTTPException(status.HTTP_409_CONFLICT, detail="Email already registered")
    record = UserInDB(id=len(DB) + 1, email=user.email, password_hash="argon2$" + user.password[::-1])
    DB[record.id] = record
    return record

# POST /users {"email":"ada@example.com","password":"s3cret"}
# 201 {"id":1,"email":"ada@example.com"}          <- no password_hash
# POST the same body again
# 409 {"detail":"Email already registered"}`,
      explanation: "The function returns the full `UserInDB`, but `response_model=UserOut` makes FastAPI validate and serialise only `id` and `email`. When the decorator's `response_model` is set it wins over the return annotation, which lets the annotation stay truthful for type checkers. (The fake hash is only to keep the example short; real hashing is covered in the next lesson.)",
    },
    {
      id: "async-vs-def",
      title: "Blocking code: async def vs def",
      level: "advanced",
      language: "python",
      code: `import asyncio
import time
from fastapi import FastAPI

app = FastAPI()

@app.get("/bad")
async def bad():
    time.sleep(1)            # blocks the event loop: no other request progresses
    return {"done": "bad"}

@app.get("/threaded")
def threaded():
    time.sleep(1)            # runs in the thread pool: other requests continue
    return {"done": "threaded"}

@app.get("/good")
async def good():
    await asyncio.sleep(1)   # yields to the loop while waiting
    return {"done": "good"}

# Firing 10 concurrent requests at one Uvicorn worker:
#   /bad       ~10 s total (requests are served one after another)
#   /threaded  ~1 s total  (10 threads sleep in parallel)
#   /good      ~1 s total  (10 coroutines wait concurrently)`,
      explanation: "`async def` is a promise to the server that you never block. Breaking it turns a concurrent server into a serial one. If a library has no async version (many SDKs, `requests`, sync DB drivers), either write a `def` endpoint or wrap the call with `await asyncio.to_thread(fn, ...)` / `fastapi.concurrency.run_in_threadpool`.",
    },
    {
      id: "yield-dependency",
      title: "Real-world: a yield dependency and an API-key guard",
      level: "real-world",
      language: "python",
      code: `from typing import Annotated
from fastapi import Depends, FastAPI, Header, HTTPException

app = FastAPI()

class FakeSession:
    def __init__(self):
        print("open session")
    def close(self):
        print("close session")

def get_session():
    session = FakeSession()
    try:
        yield session                 # injected into the endpoint
    finally:
        session.close()               # runs even if the endpoint raises

def require_api_key(x_api_key: Annotated[str, Header()]) -> str:
    if x_api_key != "secret-key":
        raise HTTPException(status_code=401, detail="Invalid API key")
    return x_api_key

SessionDep = Annotated[FakeSession, Depends(get_session)]

@app.get("/reports", dependencies=[Depends(require_api_key)])
def list_reports(session: SessionDep):
    print("query reports")
    return [{"id": 1, "name": "Q3 revenue"}]

# GET /reports  with header  X-API-Key: secret-key
#   server log: open session / query reports / close session
#   200 [{"id":1,"name":"Q3 revenue"}]
# GET /reports  with header  X-API-Key: wrong
#   401 {"detail":"Invalid API key"}
# GET /reports  without the header
#   422 {"detail":[{"type":"missing","loc":["header","x-api-key"],"msg":"Field required","input":null}]}`,
      explanation: "`Header()` maps the parameter `x_api_key` to the `x-api-key` header (underscores become hyphens). Putting the guard in `dependencies=[...]` runs it without passing its value to the endpoint. The `yield` dependency guarantees the session is closed, which is exactly how real database sessions are managed. The same dependencies are reusable across many routes and can be replaced in tests with `app.dependency_overrides`.",
    },
  ],

  internals: `At import time each \`@app.get\` call builds an \`APIRoute\`. FastAPI inspects the endpoint with \`inspect.signature\` and recursively builds a **dependency tree** (\`Dependant\` objects) listing path, query, header, cookie and body parameters plus sub-dependencies. From this it creates Pydantic validators (\`TypeAdapter\`s and a combined body model) and contributes everything to the OpenAPI document, which is generated lazily on the first request to \`/openapi.json\`.

Per request, \`solve_dependencies\` walks the tree: it extracts raw values from the Starlette \`Request\`, validates them, calls sub-dependencies (memoised per request unless \`use_cache=False\`), and collects errors. \`yield\` dependencies are entered into an \`AsyncExitStack\` so their cleanup runs in reverse order. Sync functions are dispatched with \`anyio.to_thread.run_sync\`, which is limited by AnyIO's default thread limiter (40 tokens). The return value goes through \`serialize_response\`: if a response model exists it is validated and dumped by Pydantic's Rust core (\`pydantic-core\`), then wrapped in a \`JSONResponse\`. Returning a \`Response\` object directly bypasses all of this.`,

  mistakes: [
    {
      title: "Blocking I/O inside async def",
      explanation: "Calling `requests`, `time.sleep`, a sync database driver or a CPU-heavy loop inside an `async def` endpoint stalls the whole worker. Under load latency climbs for every route, not just the slow one.",
      wrong: { language: "python", code: `@app.get("/weather")
async def weather(city: str):
    r = requests.get(f"https://api.example.com/w?city={city}")   # blocks the loop
    return r.json()` },
      right: { language: "python", code: `import httpx

@app.get("/weather")
async def weather(city: str):
    async with httpx.AsyncClient(timeout=5) as client:
        r = await client.get("https://api.example.com/w", params={"city": city})
    return r.json()` },
    },
    {
      title: "Declaring a catch-all path before a fixed path",
      explanation: "Routes are matched in the order they were added. `/users/{user_id}` declared first swallows `/users/me`, which then fails with a 422 because `\"me\"` is not an integer.",
      wrong: { language: "python", code: `@app.get("/users/{user_id}")
async def get_user(user_id: int): ...

@app.get("/users/me")          # never reached
async def me(): ...` },
      right: { language: "python", code: `@app.get("/users/me")
async def me(): ...

@app.get("/users/{user_id}")
async def get_user(user_id: int): ...` },
    },
    {
      title: "Returning ORM or internal objects without a response model",
      explanation: "Without a response model FastAPI serialises whatever you return with `jsonable_encoder`, including secrets such as password hashes or internal flags. Always declare an output schema for resources.",
      wrong: { language: "python", code: `@app.get("/users/{user_id}")
async def get_user(user_id: int):
    return db_users[user_id]           # includes password_hash` },
      right: { language: "python", code: `@app.get("/users/{user_id}")
async def get_user(user_id: int) -> UserOut:
    return db_users[user_id]           # filtered to UserOut fields` },
    },
    {
      title: "Returning error dicts with status 200",
      explanation: "Returning `{\"error\": \"not found\"}` sends HTTP 200, so clients, caches and monitoring think the call succeeded. Raise `HTTPException` with the right status instead.",
      wrong: { language: "python", code: `if item is None:
    return {"error": "not found"}` },
      right: { language: "python", code: `if item is None:
    raise HTTPException(status_code=404, detail="Item not found")` },
    },
  ],

  bestPractices: [
    "Use `Annotated[...]` for every parameter with metadata and define reusable aliases such as `SessionDep = Annotated[AsyncSession, Depends(get_session)]`.",
    "Keep separate input and output models (`ItemCreate`, `ItemUpdate`, `ItemOut`) instead of one model for everything; it prevents mass-assignment and data leaks.",
    "Use `async def` only when every I/O call inside is awaited; otherwise write `def` or offload with `asyncio.to_thread`.",
    "Return precise status codes (201 for creation, 204 for deletion, 404, 409) and raise `HTTPException` rather than returning error payloads with 200.",
    "Treat `/docs` and `/openapi.json` as a contract: add `summary`, `description`, `tags` and examples, and generate frontend clients from the schema.",
    "Put cross-cutting checks (auth, tenant lookup, pagination) in dependencies, not copy-pasted into each endpoint.",
  ],

  interview: [
    {
      question: "What is the difference between WSGI and ASGI, and why does FastAPI use ASGI?",
      answer: "WSGI is a synchronous callable interface (`app(environ, start_response)`): one request occupies a worker thread until finished, and it cannot express WebSockets or long-lived streams naturally. ASGI is an async interface (`async app(scope, receive, send)`) where the server and app exchange events, so a single process can interleave many I/O-bound requests and support WebSockets, server-sent events and lifespan events. FastAPI builds on Starlette, an ASGI toolkit, to get high concurrency for I/O-heavy APIs.",
      level: "intermediate",
    },
    {
      question: "How does FastAPI decide whether a parameter comes from the path, the query string or the body?",
      answer: "If the name appears in the path template it is a path parameter. If the type is a Pydantic model (or it is marked with `Body()`), it is read from the JSON body. Otherwise simple types are query parameters. Explicit markers (`Query`, `Path`, `Header`, `Cookie`, `Body`, `Form`) override the defaults, and `Depends` marks dependencies.",
      level: "intermediate",
    },
    {
      question: "An `async def` endpoint is slow only under load. What do you check first?",
      answer: "Whether it performs blocking work on the event loop: a sync HTTP client, a sync DB driver, `time.sleep`, file I/O or heavy CPU work. One blocking call serialises all requests on that worker. Fix by using async libraries, switching the endpoint to `def` so it runs in the thread pool, offloading with `asyncio.to_thread`, or moving CPU work to a process pool or job queue. Event loop lag metrics or `asyncio` debug mode (`PYTHONASYNCIODEBUG=1`, which logs slow callbacks) confirm it.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "self-check",
      id: "books-crud",
      title: "An in-memory books API",
      difficulty: "medium",
      language: "python",
      prompt: "Write a FastAPI app with an in-memory store for books. `POST /books` creates a book (`title` 1–200 chars, `year` between 1450 and 2100, optional `tags: list[str]`) and returns 201 with the book including a generated `id`. `GET /books` lists books with `limit` (1–50, default 10) and optional `tag` filter. `GET /books/{book_id}` returns one book or 404 `{\"detail\":\"Book not found\"}`. `DELETE /books/{book_id}` returns 204 with no body.",
      requirements: [
        "Separate `BookIn` and `BookOut` Pydantic models",
        "Use `Annotated` with `Query`/`Path` for constraints",
        "Correct status codes: 201, 200, 404, 204, and 422 from validation",
        "Route functions declare return types so `/docs` shows the response schema",
      ],
      input: "POST /books {\"title\":\"Dune\",\"year\":1965,\"tags\":[\"scifi\"]} then GET /books?tag=scifi",
      expectedOutput: "201 {\"id\":1,\"title\":\"Dune\",\"year\":1965,\"tags\":[\"scifi\"]}  then  200 [{\"id\":1,\"title\":\"Dune\",\"year\":1965,\"tags\":[\"scifi\"]}]",
      hints: [
        "Store books in a `dict[int, BookOut]` and keep a counter for ids.",
        "For 204, set `status_code=204` on the decorator and return `None`; FastAPI sends an empty body.",
        "`limit: Annotated[int, Query(ge=1, le=50)] = 10` and `tag: str | None = None`.",
      ],
      checklist: [
        "`POST /books` with `{\"title\":\"\",\"year\":1965}` returns 422 with `loc` `[\"body\",\"title\"]` and type `string_too_short`",
        "`GET /books?limit=0` returns 422 with `loc` `[\"query\",\"limit\"]`",
        "`GET /books/999` returns 404 `{\"detail\":\"Book not found\"}`",
        "`DELETE /books/1` returns 204 and a following `GET /books/1` returns 404",
        "`/docs` lists all four operations with their request and response schemas",
      ],
      solution: `from itertools import count
from typing import Annotated
from fastapi import FastAPI, HTTPException, Path, Query, status
from pydantic import BaseModel, Field

app = FastAPI(title="Books")

class BookIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    year: int = Field(ge=1450, le=2100)
    tags: list[str] = []

class BookOut(BookIn):
    id: int

BOOKS: dict[int, BookOut] = {}
_ids = count(1)

BookId = Annotated[int, Path(ge=1)]

@app.post("/books", status_code=status.HTTP_201_CREATED)
async def create_book(book: BookIn) -> BookOut:
    out = BookOut(id=next(_ids), **book.model_dump())
    BOOKS[out.id] = out
    return out

@app.get("/books")
async def list_books(
    limit: Annotated[int, Query(ge=1, le=50)] = 10,
    tag: str | None = None,
) -> list[BookOut]:
    books = [b for b in BOOKS.values() if tag is None or tag in b.tags]
    return books[:limit]

def _get_or_404(book_id: int) -> BookOut:
    book = BOOKS.get(book_id)
    if book is None:
        raise HTTPException(status_code=404, detail="Book not found")
    return book

@app.get("/books/{book_id}")
async def get_book(book_id: BookId) -> BookOut:
    return _get_or_404(book_id)

@app.delete("/books/{book_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_book(book_id: BookId) -> None:
    _get_or_404(book_id)
    del BOOKS[book_id]`,
      explanation: "Validation lives entirely in the type hints, so invalid input never reaches the functions. Inheriting `BookOut` from `BookIn` reuses the fields while adding `id`. The `_get_or_404` helper keeps error behaviour consistent; in the next lesson it becomes a dependency backed by a real database.",
    },
    {
      kind: "self-check",
      id: "dependency-chain",
      title: "Build a dependency chain with caching",
      difficulty: "hard",
      language: "python",
      prompt: "Write three dependencies: `get_request_id` reads an optional `X-Request-ID` header and falls back to a new `uuid4().hex`; `get_tenant` reads a required `X-Tenant` header, rejects anything not in `{\"acme\", \"globex\"}` with 403 `{\"detail\":\"Unknown tenant\"}`, and itself depends on `get_request_id` to print `tenant=<t> request=<id>`; `get_audit_log` is a `yield` dependency that also depends on `get_request_id`, yields a list, and after the request prints the collected entries. Endpoint `GET /whoami` depends on both `get_tenant` and `get_audit_log`, appends `\"whoami\"` to the log and returns `{\"tenant\": ..., \"request_id\": ...}`.",
      requirements: [
        "Use `Annotated` aliases for each dependency",
        "Show that `get_request_id` runs once per request even though two dependencies use it",
        "Cleanup output appears after the endpoint ran",
      ],
      input: "GET /whoami with headers X-Tenant: acme, X-Request-ID: r-1",
      expectedOutput: "log: tenant=acme request=r-1 then audit: ['whoami'] for r-1; response {\"tenant\":\"acme\",\"request_id\":\"r-1\"}",
      hints: [
        "`Header(alias=\"X-Request-ID\")` is not needed: a parameter named `x_request_id` maps to `x-request-id` automatically.",
        "FastAPI caches a dependency's result for the duration of one request, so both sub-dependencies receive the same request id.",
        "In `get_audit_log`, put the print after `yield` inside `finally`.",
      ],
      checklist: [
        "With `X-Request-ID: r-1` the response `request_id` is `r-1`; without it a 32-character hex id is returned",
        "Two consecutive requests without the header get different ids",
        "`X-Tenant: initech` returns 403 `{\"detail\":\"Unknown tenant\"}`; a missing `X-Tenant` returns 422 with `loc` `[\"header\",\"x-tenant\"]`",
        "Server log shows the tenant line before the audit line for each request",
      ],
      solution: `from typing import Annotated
from uuid import uuid4
from fastapi import Depends, FastAPI, Header, HTTPException

app = FastAPI()
TENANTS = {"acme", "globex"}

def get_request_id(x_request_id: Annotated[str | None, Header()] = None) -> str:
    return x_request_id or uuid4().hex

RequestId = Annotated[str, Depends(get_request_id)]

def get_tenant(x_tenant: Annotated[str, Header()], request_id: RequestId) -> str:
    if x_tenant not in TENANTS:
        raise HTTPException(status_code=403, detail="Unknown tenant")
    print(f"tenant={x_tenant} request={request_id}")
    return x_tenant

Tenant = Annotated[str, Depends(get_tenant)]

def get_audit_log(request_id: RequestId):
    entries: list[str] = []
    try:
        yield entries
    finally:
        print(f"audit: {entries} for {request_id}")

AuditLog = Annotated[list[str], Depends(get_audit_log)]

@app.get("/whoami")
async def whoami(tenant: Tenant, audit: AuditLog, request_id: RequestId) -> dict[str, str]:
    audit.append("whoami")
    return {"tenant": tenant, "request_id": request_id}`,
      explanation: "Dependencies form a graph resolved per request; because results are cached by dependency function within one request, `get_request_id` generates exactly one id that all consumers share. The `yield` dependency's `finally` block runs after the endpoint, which is the pattern for sessions, transactions and audit trails.",
    },
  ],

  quiz: [
    {
      id: "ff-param-source",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "In `@app.get(\"/users/{user_id}\") async def f(user_id: int, active: bool = True)`, where does `active` come from?",
      options: ["The path", "The query string", "The JSON body", "A header"],
      answer: 1,
      explanation: "It is not in the path template and is a simple type, so it is a query parameter: `/users/3?active=false`.",
      optionNotes: ["Only names in `{...}` are path parameters.", null, "Bodies come from Pydantic models or `Body()`.", "Headers need `Header()`."],
    },
    {
      id: "ff-422-loc",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "`GET /square/abc` hits `async def square(n: int)` on route `/square/{n}`. What is `detail[0][\"loc\"]` in the response?",
      options: ["`[\"query\", \"n\"]`", "`[\"path\", \"n\"]`", "`[\"n\"]`", "There is no detail; the server returns 500"],
      answer: 1,
      explanation: "Validation fails before the function runs; FastAPI returns 422 with `type` `int_parsing` and `loc` `[\"path\", \"n\"]`.",
    },
    {
      id: "ff-blocking",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A plain `def` endpoint that calls `time.sleep(2)` blocks every other request on the same Uvicorn worker.",
      answer: false,
      explanation: "FastAPI runs `def` endpoints in a thread pool, so the event loop stays free. The same call inside `async def` would block everything.",
    },
    {
      id: "ff-response-model",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Your endpoint returns an ORM user that has a `password_hash` attribute. What reliably keeps the hash out of responses?",
      options: ["Deleting the attribute before returning", "Declaring a response model (`-> UserOut` or `response_model=UserOut`) without that field", "Returning `user.__dict__`", "Setting `status_code=200`"],
      answer: 1,
      explanation: "The response model is used to validate and filter output, so only declared fields are serialised.",
    },
    {
      id: "ff-yield-dep",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about a dependency written with `yield` are true? (Select all that apply)",
      options: ["The yielded value is injected into the endpoint", "Code in `finally` after `yield` runs even if the endpoint raised", "It must be `async def`", "It is a good fit for opening and closing database sessions"],
      answers: [0, 1, 3],
      explanation: "Yield dependencies work like context managers and may be sync or async; FastAPI runs sync ones in the thread pool.",
    },
    {
      id: "ff-route-order",
      format: "text",
      category: "bug",
      difficulty: "easy",
      prompt: "`GET /users/me` returns 422 saying `user_id` should be a valid integer. Routes `/users/{user_id}` and `/users/me` both exist. In one word: which route must be declared *first* — the `me` route or the `param` route?",
      accepted: ["me", "/users/me", "the me route"],
      explanation: "Routes match in declaration order, so the fixed path must come before the parameterised one.",
    },
  ],

  recap: [
    "FastAPI = Starlette (ASGI routing, requests, middleware) + Pydantic v2 (validation) + signature-driven dependency injection and OpenAPI; Uvicorn serves it.",
    "Path params come from the URL template, Pydantic models from the body, other scalars from the query; `Annotated[..., Query/Path(...)]` adds constraints.",
    "Invalid input never reaches your function: FastAPI responds 422 with a `detail` list of `type`/`loc`/`msg`/`input` errors.",
    "Response models filter and validate output; `HTTPException` produces `{\"detail\": ...}` with the right status.",
    "`async def` must never block; `def` endpoints run in a thread pool. `Depends` (including `yield` dependencies) shares setup and cleanup logic.",
  ],

  flashcards: [
    { id: "fc-asgi", kind: "definition", front: "What is ASGI?", back: "The Asynchronous Server Gateway Interface: `async def app(scope, receive, send)`. The successor to WSGI that supports concurrency on one process, WebSockets, streaming and lifespan events." },
    { id: "fc-422", kind: "concept", front: "When does FastAPI return 422?", back: "When path, query, header, cookie or body values fail Pydantic validation. The endpoint is not called; the body is `{\"detail\": [{type, loc, msg, input, ctx?}, ...]}`." },
    { id: "fc-def-async", kind: "concept", front: "`def` vs `async def` endpoint?", back: "`async def` runs on the event loop and must only await non-blocking I/O. `def` runs in a thread pool, safe for blocking libraries." },
    { id: "fc-annotated", kind: "syntax", front: "Constrain a query param `limit` to 1–100, default 20.", back: "`limit: Annotated[int, Query(ge=1, le=100)] = 20`" },
    { id: "fc-dev-run", kind: "syntax", front: "`fastapi dev` vs `fastapi run`?", back: "`dev`: 127.0.0.1, auto-reload, for development. `run`: 0.0.0.0, no reload, supports `--workers`, for production." },
  ],

  references: [
    { label: "FastAPI tutorial: First steps", url: "https://fastapi.tiangolo.com/tutorial/first-steps/" },
    { label: "FastAPI: Query parameters and string validations", url: "https://fastapi.tiangolo.com/tutorial/query-params-str-validations/" },
    { label: "FastAPI: Concurrency and async / await", url: "https://fastapi.tiangolo.com/async/" },
    { label: "FastAPI: Dependencies", url: "https://fastapi.tiangolo.com/tutorial/dependencies/" },
    { label: "Pydantic: Models", url: "https://docs.pydantic.dev/latest/concepts/models/" },
    { label: "ASGI specification", url: "https://asgi.readthedocs.io/en/latest/" },
  ],
};

export default fastapiFundamentals;
