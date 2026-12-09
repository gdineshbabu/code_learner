import type { Lesson } from "@/types/content";

const callingLlmApisAndEmbeddings: Lesson = {
  slug: "calling-llm-apis-and-embeddings",
  title: "Calling LLM APIs and Working with Embeddings from Python",
  level: "advanced",
  minutes: 60,
  summary: "Use the official Python SDKs to call hosted LLMs robustly (timeouts, retries, streaming, async fan-out), validate structured output with Pydantic, and build semantic search with embeddings and NumPy cosine similarity.",
  objectives: [
    "Call a hosted LLM from Python with the official SDK, configuring keys, model IDs, timeouts and retries from the environment",
    "Stream long responses and run many requests concurrently with the async client and a semaphore",
    "Turn model output into validated Python objects with Pydantic and handle invalid output deliberately",
    "Create embeddings in batches, cache them, and rank documents by cosine similarity with NumPy",
    "Structure LLM code behind a small interface so it can be unit-tested without network calls",
  ],
  keyConcepts: ["Official SDK clients", "API keys from the environment", "Model ID in configuration", "max_tokens and stop_reason", "Timeouts and max_retries", "Streaming", "AsyncAnthropic / AsyncOpenAI", "asyncio.Semaphore", "Structured output", "Pydantic model_validate_json", "Embeddings", "Cosine similarity", "Embedding cache", "Protocol-based fakes"],

  what: `An **LLM API** is an HTTPS endpoint that takes a conversation (a system prompt plus user and assistant messages) and returns generated content together with a stop reason and token usage. Providers publish **official Python SDKs** (\`anthropic\`, \`openai\`) that wrap these endpoints in typed client objects with built-in retries, timeouts, streaming helpers and async variants.

An **embedding** is a fixed-length vector of floats that represents the meaning of a piece of text: texts with similar meaning get vectors pointing in similar directions. Embedding endpoints (or local models) turn text into these vectors, and NumPy turns "find the most relevant documents" into a single matrix multiplication.

This lesson is the Python-side practice of those ideas. The provider-neutral theory (tokens, sampling, prompt design, retrieval-augmented generation) lives in the Generative AI course; here the focus is writing correct, testable, production-quality Python around it.`,

  why: `Almost every AI feature in a Python backend is "glue": call a model, check what came back, turn it into data your program can trust, and do it for thousands of inputs without blowing the budget or the rate limit. The failure modes are mundane but expensive: a hard-coded key leaked in a repository, a request that hangs for ten minutes, a loop that retries a 400 error forever, a \`json.loads\` crash on a reply wrapped in a Markdown fence, a semantic search that re-embeds the whole corpus on every start-up. Knowing the SDK features and a few Python patterns (async fan-out with a semaphore, Pydantic validation, an embedding cache, an injectable client) prevents all of them.`,

  how: `The SDK client holds an \`httpx\` connection pool, your API key (read from \`ANTHROPIC_API_KEY\` or \`OPENAI_API_KEY\` by default), a timeout and a retry policy. \`client.messages.create(...)\` serialises your arguments to JSON, sends a POST, retries connection errors, 408, 409, 429 and 5xx responses with exponential backoff (2 retries by default, honouring \`retry-after\`), and parses the JSON reply into typed Pydantic-based objects such as \`Message\` with \`content\`, \`stop_reason\` and \`usage\`. Errors surface as exception classes (\`RateLimitError\`, \`APIStatusError\`, \`APIConnectionError\`).

**Streaming** keeps the HTTP response open and yields server-sent events as tokens are generated; the SDK accumulates them into a final message. The **async client** exposes the same methods as coroutines, so \`asyncio\` can keep many requests in flight on one thread.

For embeddings, the API returns one vector per input. Normalising each vector to length 1 makes the **dot product equal to cosine similarity**, so scoring a query against N documents is \`doc_matrix @ query\`: one vectorised operation producing N scores.`,

  subtopics: [
    {
      title: "Calling a model with the official SDK",
      body: `Install the SDK into your project (\`uv add anthropic\`) and create **one client per process**, reusing it for every call so connections are pooled. The client reads the API key from the environment; never pass a literal key in code.

A request needs a **model ID**, a **\`max_tokens\`** ceiling on the output and a list of **messages**; instructions go in \`system\`. Keep the model ID in configuration (an environment variable or settings object), because model line-ups and names change several times a year and you want to switch without a code change.

The reply's \`content\` is a list of typed blocks. Join the \`text\` blocks rather than assuming \`content[0]\` is text, and always check \`stop_reason\`: \`"end_turn"\` means the model finished; \`"max_tokens"\` means the output was **cut off** and must not be treated as complete. \`usage.input_tokens\` and \`usage.output_tokens\` are what you are billed for: log them for every call. The \`openai\` SDK follows the same pattern with different names (\`client.responses.create\`, \`resp.output_text\`).`,
      code: {
        language: "python",
        code: `import os
import anthropic

client = anthropic.Anthropic()            # reads ANTHROPIC_API_KEY
MODEL = os.environ["LLM_MODEL"]           # e.g. set in .env / deployment config

msg = client.messages.create(
    model=MODEL,
    max_tokens=300,
    system="You are a concise assistant for a Python team.",
    messages=[{"role": "user", "content": "Explain list vs tuple in two sentences."}],
)
text = "".join(block.text for block in msg.content if block.type == "text")
if msg.stop_reason == "max_tokens":
    raise RuntimeError("answer was truncated; raise max_tokens or ask for less")
print(text)
print(msg.usage.input_tokens, msg.usage.output_tokens)`,
      },
    },
    {
      title: "Timeouts, retries and error handling",
      body: `The Python SDKs default to a **10-minute** timeout and **2 retries**. That is right for long generations but wrong for an interactive endpoint. Configure both on the client (\`anthropic.Anthropic(timeout=30.0, max_retries=4)\`) or per call with \`client.with_options(timeout=5.0).messages.create(...)\`.

Do not wrap the SDK in your own retry loop on top of its retries: three of yours times three of its attempts is nine requests per failure. Instead catch the specific exception classes **after** the SDK has given up:

- \`anthropic.APIConnectionError\` (includes \`APITimeoutError\`): network trouble, already retried.
- \`anthropic.RateLimitError\` (429): you are over your limit; slow down, queue the work, or fail the job.
- \`anthropic.APIStatusError\`: any other non-2xx; \`exc.status_code\` tells you which. A 400 means your request is wrong and retrying will never help.

The \`openai\` SDK has the same names (\`openai.RateLimitError\`, \`openai.APIStatusError\`, \`openai.APIConnectionError\`).`,
      code: {
        language: "python",
        code: `client = anthropic.Anthropic(timeout=30.0, max_retries=4)

try:
    msg = client.messages.create(model=MODEL, max_tokens=200, messages=messages)
except anthropic.RateLimitError:
    log.warning("rate limited after retries; requeueing job")
    raise
except anthropic.APIStatusError as exc:
    log.error("LLM request rejected: status=%s", exc.status_code)
    raise
except anthropic.APIConnectionError:
    log.error("could not reach the LLM API")
    raise`,
      },
    },
    {
      title: "Streaming and async fan-out",
      body: `**Streaming** shows the first words after a fraction of a second instead of waiting for the whole answer, and avoids HTTP timeouts on long generations. \`client.messages.stream(...)\` is a context manager: iterate \`stream.text_stream\` for text deltas and call \`stream.get_final_message()\` for the complete \`Message\` with \`stop_reason\` and \`usage\`.

For **batch work** (summarise 5,000 tickets) use \`anthropic.AsyncAnthropic\` with \`asyncio\`. Each request spends almost all its time waiting on the network, so a single thread can have dozens in flight. Bound the concurrency with an \`asyncio.Semaphore\` sized below your rate limit: unbounded \`gather\` over thousands of coroutines simply produces a wall of 429 errors. Use \`asyncio.gather(..., return_exceptions=True)\` when one failed item should not cancel the rest, or a \`TaskGroup\` when it should (see the concurrency module). Provider **batch APIs** (asynchronous jobs at a discount, results within hours) are worth considering when nobody is waiting for the answer.`,
      code: {
        language: "python",
        code: `with client.messages.stream(model=MODEL, max_tokens=1024, messages=messages) as stream:
    for delta in stream.text_stream:
        print(delta, end="", flush=True)
    final = stream.get_final_message()
print()
print(final.stop_reason, final.usage.output_tokens)`,
      },
    },
    {
      title: "Structured output with Pydantic",
      body: `When code consumes the answer, ask for **JSON that matches a schema** and **validate it** before use. Define the shape once as a Pydantic model; \`Model.model_json_schema()\` gives you a JSON Schema to put in the prompt (or to pass to a provider's structured-output or tool-use feature, which constrains the model to the schema), and \`Model.model_validate_json(text)\` parses and validates the reply in one step, raising \`ValidationError\` with a precise list of problems.

Treat invalid output as a normal, expected event: models sometimes wrap JSON in a Markdown fence, invent an enum value or exceed a length limit. Strip fences, validate, and on failure either retry **once** with the validation errors appended to the conversation ("Your previous reply was invalid: ...") or fall back to a safe default. Never \`eval\` model output, and never pass it unchecked to SQL, a shell or a file path.`,
    },
    {
      title: "Embeddings and cosine similarity with NumPy",
      body: `Embedding endpoints accept a **list** of texts and return one vector per input, in order (each result also carries its \`index\`). Send inputs in batches (hundreds per request, within the provider's limits) instead of one request per text. Anthropic does not offer an embeddings endpoint; common choices are OpenAI's \`client.embeddings.create(model=..., input=[...])\`, other hosted providers, or a local model through \`sentence-transformers\`. Whatever you choose, **queries and documents must be embedded with the same model**: vectors from different models are not comparable.

Store vectors as a 2-D \`float32\` array (\`n_docs x dims\`). Cosine similarity is \`a·b / (|a||b|)\`; normalise rows once with \`m / np.linalg.norm(m, axis=1, keepdims=True)\` and scoring becomes \`docs @ query\`. \`np.argsort(scores)[::-1][:k]\` (or \`np.argpartition\` for very large N) gives the top-k. Scores are only meaningful **relative to each other** for one model: pick any cut-off threshold empirically on your own data.

Embedding a corpus costs time and money, so **cache** vectors keyed by a hash of the text plus the model ID (e.g. in a \`.npy\` file or a database column). Beyond about a million vectors, or when you need filtering and persistence, move to a vector index (pgvector, FAISS or a vector database).`,
    },
    {
      title: "Keys, costs and testable design",
      body: `**Keys**: load from the environment or a secret manager, use separate keys per environment, never log request headers, and never ship a key to a browser or mobile app.

**Costs**: record \`usage\` per call with the feature name and model, and compute cost from per-million-token prices kept in configuration. \`client.messages.count_tokens(model=..., messages=...)\` returns \`input_tokens\` before you send a large prompt, which helps enforce budgets.

**Testability**: hide the SDK behind a tiny interface, e.g. a \`typing.Protocol\` with \`def complete(self, system: str, user: str) -> str\`. Production code receives a real adapter; unit tests pass a fake that returns canned strings, so tests are fast, free, deterministic and can simulate invalid JSON or errors. Keep a small, separate **evaluation** suite that calls the real model on representative inputs to catch quality regressions when you change prompts or models.`,
      code: {
        language: "python",
        code: `from typing import Protocol


class LLM(Protocol):
    def complete(self, system: str, user: str) -> str: ...


class AnthropicLLM:
    def __init__(self, client: anthropic.Anthropic, model: str, max_tokens: int = 500) -> None:
        self.client, self.model, self.max_tokens = client, model, max_tokens

    def complete(self, system: str, user: str) -> str:
        msg = self.client.messages.create(
            model=self.model, max_tokens=self.max_tokens, system=system,
            messages=[{"role": "user", "content": user}],
        )
        return "".join(b.text for b in msg.content if b.type == "text")


class FakeLLM:                      # used in tests
    def __init__(self, *replies: str) -> None:
        self.replies, self.calls = list(replies), []

    def complete(self, system: str, user: str) -> str:
        self.calls.append(user)
        return self.replies.pop(0)`,
      },
    },
  ],

  syntax: {
    body: "The calls you will use most (keys and the model IDs come from the environment):",
    code: {
      language: "python",
      code: `import anthropic, openai, numpy as np
from pydantic import BaseModel

llm = anthropic.Anthropic(timeout=60.0, max_retries=3)          # sync client
allm = anthropic.AsyncAnthropic()                                # async client

msg = llm.messages.create(model=MODEL, max_tokens=500, system=SYSTEM,
                          messages=[{"role": "user", "content": prompt}])
msg.content, msg.stop_reason, msg.usage.input_tokens, msg.usage.output_tokens

with llm.messages.stream(model=MODEL, max_tokens=500, messages=msgs) as s:
    for delta in s.text_stream: ...
    final = s.get_final_message()

llm.messages.count_tokens(model=MODEL, messages=msgs).input_tokens

class Answer(BaseModel): ...
Answer.model_json_schema()            # schema for the prompt / tool definition
Answer.model_validate_json(text)      # parse + validate (raises ValidationError)

emb = openai.OpenAI().embeddings.create(model=EMBED_MODEL, input=texts)
vecs = np.array([d.embedding for d in emb.data], dtype=np.float32)
vecs /= np.linalg.norm(vecs, axis=1, keepdims=True)
scores = vecs @ query_vec                                        # cosine similarity
top = np.argsort(scores)[::-1][:5]`,
    },
  },

  examples: [
    {
      id: "llm-first-call",
      title: "A first request: reading text, stop reason and usage",
      level: "basic",
      language: "python",
      filename: "ask.py",
      code: `import os
import sys

import anthropic

client = anthropic.Anthropic()
MODEL = os.environ["LLM_MODEL"]


def ask(question: str) -> str:
    msg = client.messages.create(
        model=MODEL,
        max_tokens=150,
        system="Answer in one short sentence.",
        messages=[{"role": "user", "content": question}],
    )
    print(f"[{msg.stop_reason}] in={msg.usage.input_tokens} out={msg.usage.output_tokens}", file=sys.stderr)
    return "".join(b.text for b in msg.content if b.type == "text")


if __name__ == "__main__":
    print(ask(" ".join(sys.argv[1:])))`,
      explanation: "Run it as `LLM_MODEL=<model-id> python ask.py What does the GIL protect?`. The answer itself varies between runs and models, so there is no fixed output; you will see a single sentence on stdout and a diagnostic line on stderr shaped like `[end_turn] in=27 out=31` (your token counts will differ). Diagnostics go to stderr so that stdout stays clean for piping. The key point is the shape: one module-level client, the model ID from the environment, text joined from `text` blocks, and `stop_reason` plus `usage` recorded for every call. If the key is missing, the client raises `anthropic.AuthenticationError` on the first request (status 401) or an error at construction time telling you to set `ANTHROPIC_API_KEY`.",
    },
    {
      id: "cosine-ranking",
      title: "Ranking documents by cosine similarity",
      level: "intermediate",
      language: "python",
      code: `import numpy as np

docs = ["How do I get a refund?", "When will my parcel arrive?", "I forgot my password"]
doc_vecs = np.array([[0.9, 0.1, 0.0],      # toy 3-D embeddings; real ones have
                     [0.1, 0.9, 0.2],      # hundreds or thousands of dimensions
                     [0.0, 0.2, 0.9]])
query = np.array([0.8, 0.3, 0.1])          # "money back for my order"


def normalise(m: np.ndarray) -> np.ndarray:
    return m / np.linalg.norm(m, axis=-1, keepdims=True)


scores = normalise(doc_vecs) @ normalise(query)
for i in np.argsort(scores)[::-1]:
    print(f"{scores[i]:.3f}  {docs[i]}")`,
      explanation: "Output:\n\n```text\n0.963  How do I get a refund?\n0.464  When will my parcel arrive?\n0.189  I forgot my password\n```\n\nAfter normalising every vector to length 1, the matrix-vector product `(3, 3) @ (3,)` yields one cosine similarity per document in a single vectorised operation. `np.argsort` sorts ascending, so `[::-1]` reverses it to best-first. `axis=-1` with `keepdims=True` lets the same `normalise` function work for a single vector and for a matrix of row vectors. The query shares no words with the refund document, which is exactly what embeddings are for: matching meaning rather than keywords.",
    },
    {
      id: "pydantic-structured",
      title: "Validating structured output with Pydantic",
      level: "intermediate",
      language: "python",
      code: `from typing import Literal

from pydantic import BaseModel, Field, ValidationError


class Ticket(BaseModel):
    category: Literal["billing", "shipping", "account", "other"]
    urgency: int = Field(ge=1, le=5)
    summary: str = Field(max_length=80)


good = '{"category": "billing", "urgency": 4, "summary": "Charged twice for order 1182"}'
t = Ticket.model_validate_json(good)
print(t)
print(t.model_dump())

bad = '{"category": "refunds", "urgency": 9, "summary": "Wants money back"}'
try:
    Ticket.model_validate_json(bad)
except ValidationError as exc:
    print(exc.error_count(), "errors")
    for e in exc.errors():
        print(e["loc"], e["type"])`,
      explanation: "Output:\n\n```text\ncategory='billing' urgency=4 summary='Charged twice for order 1182'\n{'category': 'billing', 'urgency': 4, 'summary': 'Charged twice for order 1182'}\n2 errors\n('category',) literal_error\n('urgency',) less_than_equal\n```\n\n`model_validate_json` parses and validates in one step, so downstream code receives a typed `Ticket` whose fields are guaranteed to be in range. The invalid reply reports *every* problem with its location and a machine-readable type, which is exactly what you feed back to the model in a single repair attempt. `Ticket.model_json_schema()` produces the matching JSON Schema to include in the prompt or a tool definition.",
    },
    {
      id: "async-fanout",
      title: "Summarising many documents concurrently with a semaphore",
      level: "advanced",
      language: "python",
      code: `import asyncio
import os

import anthropic

client = anthropic.AsyncAnthropic(max_retries=4, timeout=60.0)
MODEL = os.environ["LLM_MODEL"]
LIMIT = asyncio.Semaphore(8)               # at most 8 requests in flight


async def summarise(text: str) -> str:
    async with LIMIT:
        msg = await client.messages.create(
            model=MODEL,
            max_tokens=120,
            system="Summarise the text in one sentence.",
            messages=[{"role": "user", "content": text}],
        )
    return "".join(b.text for b in msg.content if b.type == "text")


async def summarise_all(texts: list[str]) -> list[str | None]:
    results = await asyncio.gather(*(summarise(t) for t in texts), return_exceptions=True)
    failures = [r for r in results if isinstance(r, Exception)]
    print(f"ok={len(texts) - len(failures)} failed={len(failures)}")
    for exc in failures[:3]:
        print("  ", type(exc).__name__, exc)
    return [None if isinstance(r, Exception) else r for r in results]


if __name__ == "__main__":
    tickets = [f"Ticket {i}: customer reports issue number {i}" for i in range(100)]
    summaries = asyncio.run(summarise_all(tickets))`,
      explanation: "All 100 coroutines are created at once, but the semaphore lets only 8 into the request section at a time, keeping you under the rate limit while one thread overlaps the network waits. With a healthy API the program prints `ok=100 failed=0`; if a few requests still fail after the SDK's 4 retries it prints, for example, `ok=98 failed=2` followed by the exception class names (such as `RateLimitError`). `return_exceptions=True` means one failure does not cancel the other 99, and the result list keeps the input order, so `summaries[i]` belongs to `tickets[i]` (with `None` marking failures to retry later). Total time is roughly `100 / 8` times one request's latency instead of `100` times.",
    },
    {
      id: "semantic-search-cache",
      title: "Real-world: semantic FAQ search with a cached embedding index",
      level: "real-world",
      language: "python",
      filename: "faq_search.py",
      code: `"""Answer questions from an FAQ: embed once (cached), retrieve top matches, ask the LLM."""
import hashlib
import json
import os
from pathlib import Path

import anthropic
import numpy as np
import openai

EMBED_MODEL = os.environ["EMBED_MODEL"]
LLM_MODEL = os.environ["LLM_MODEL"]
CACHE = Path(".cache/faq")
embedder = openai.OpenAI(timeout=30.0)
llm = anthropic.Anthropic(timeout=60.0)


def embed(texts: list[str], batch_size: int = 256) -> np.ndarray:
    vectors: list[list[float]] = []
    for start in range(0, len(texts), batch_size):
        resp = embedder.embeddings.create(model=EMBED_MODEL, input=texts[start:start + batch_size])
        vectors.extend(d.embedding for d in sorted(resp.data, key=lambda d: d.index))
    m = np.array(vectors, dtype=np.float32)
    return m / np.linalg.norm(m, axis=1, keepdims=True)


def load_index(entries: list[dict]) -> np.ndarray:
    key = hashlib.sha256(json.dumps([EMBED_MODEL, entries], sort_keys=True).encode()).hexdigest()[:16]
    path = CACHE / f"{key}.npy"
    if path.exists():
        return np.load(path)
    matrix = embed([f"{e['q']}\\n{e['a']}" for e in entries])
    CACHE.mkdir(parents=True, exist_ok=True)
    np.save(path, matrix)
    return matrix


def answer(question: str, entries: list[dict], index: np.ndarray, k: int = 3) -> str:
    scores = index @ embed([question])[0]
    top = np.argsort(scores)[::-1][:k]
    context = "\\n\\n".join(f"Q: {entries[i]['q']}\\nA: {entries[i]['a']}" for i in top)
    msg = llm.messages.create(
        model=LLM_MODEL,
        max_tokens=400,
        system="Answer using only the FAQ excerpts. If they do not contain the answer, say you don't know.",
        messages=[{"role": "user", "content": f"FAQ excerpts:\\n{context}\\n\\nQuestion: {question}"}],
    )
    return "".join(b.text for b in msg.content if b.type == "text")


if __name__ == "__main__":
    faq = json.loads(Path("faq.json").read_text(encoding="utf-8"))
    index = load_index(faq)
    print(answer("Can I change the delivery address after ordering?", faq, index))`,
      explanation: "This is retrieval-augmented generation in about 60 lines. The FAQ is embedded **once**: the cache key hashes the embedding model ID together with the content, so editing an entry or switching models automatically invalidates the cache, while restarts reuse the `.npy` file instantly. Inputs are batched, results are re-ordered by `index` defensively, and rows are normalised so a dot product is cosine similarity. The answer step passes only the top-k excerpts and instructs the model to admit when they are insufficient, which reduces hallucination. The printed answer depends on your FAQ and model; with a FAQ entry about address changes it prints a one- or two-sentence answer based on that entry. For thousands of entries this in-memory NumPy index is fast enough; at millions, switch to pgvector or a vector database.",
    },
  ],

  visualization: {
    id: "ai-embeddings",
    caption: "Move the query point and watch which documents are nearest. Cosine similarity compares the *direction* of vectors, which is why the code normalises every embedding to length 1 and then ranks with a single dot product.",
  },

  internals: `**What the SDK does per call.** \`messages.create\` validates arguments, builds a JSON body, adds the \`x-api-key\` and \`anthropic-version\` headers and sends a POST through an \`httpx.Client\` connection pool. On a retryable failure it sleeps with exponential backoff plus jitter (respecting \`retry-after\`), up to \`max_retries\`. The JSON reply is parsed into Pydantic-based model objects, which is why \`msg.usage.output_tokens\` autocompletes and why \`msg.model_dump()\` / \`msg.to_json()\` work. \`AsyncAnthropic\` uses \`httpx.AsyncClient\`, so awaiting a request yields to the event loop during network I/O.

**Streaming.** The server sends Server-Sent Events (\`message_start\`, \`content_block_delta\`, \`message_delta\` with the final \`stop_reason\` and usage, \`message_stop\`). The SDK's stream manager parses each event, yields text deltas, and assembles the final message, so you get both incremental output and the same object a non-streaming call would return.

**Embeddings in memory.** A 100,000 x 1,536 \`float32\` matrix occupies 100,000 x 1,536 x 4 bytes ≈ 614 MB as one contiguous NumPy buffer. The same numbers as nested Python lists take about 4.9 GB, because each Python float is a 24-byte object plus an 8-byte pointer in its list. \`docs @ query\` runs as one BLAS matrix-vector multiply that releases the GIL and uses SIMD, scoring all rows in milliseconds. Storing \`float32\` instead of \`float64\` halves memory with no meaningful loss in ranking quality.

**Pydantic validation** runs in \`pydantic-core\`, a Rust extension: \`model_validate_json\` parses JSON and validates fields in one pass without building an intermediate \`dict\`, which is both faster and gives precise error locations.`,

  mistakes: [
    {
      title: "Hard-coding the API key or the model ID",
      explanation: "A key in source code ends up in git history, logs and screenshots, and must be rotated once leaked. A hard-coded model ID means a code change and redeploy every time you test or upgrade a model, and old IDs are eventually retired. Read both from the environment or a settings object.",
      wrong: { language: "python", code: `client = anthropic.Anthropic(api_key="sk-ant-api03-...")
msg = client.messages.create(model="some-model-from-a-blog-post", ...)` },
      right: { language: "python", code: `client = anthropic.Anthropic()                  # ANTHROPIC_API_KEY from the environment
msg = client.messages.create(model=settings.llm_model, ...)` },
    },
    {
      title: "Parsing model output with json.loads and trusting it",
      explanation: "A reply wrapped in a Markdown fence crashes `json.loads`; a well-formed reply with a wrong enum value or a missing field crashes much later, far from the cause. Validate with a Pydantic model at the boundary and decide explicitly what happens on failure.",
      wrong: { language: "python", code: `data = json.loads(reply)
route_ticket(data["category"], data["urgency"])   # KeyError / bad values later` },
      right: { language: "python", code: `try:
    ticket = Ticket.model_validate_json(strip_fences(reply))
except ValidationError as exc:
    ticket = repair_once(reply, exc)              # or a safe fallback
route_ticket(ticket.category, ticket.urgency)` },
    },
    {
      title: "Unbounded concurrency",
      explanation: "`asyncio.gather` over 10,000 requests opens them all at once, instantly exceeds the rate limit and turns into thousands of 429 retries (or exhausts sockets). Bound the number in flight with a semaphore, or process the work in chunks.",
      wrong: { language: "python", code: `results = await asyncio.gather(*(summarise(t) for t in texts))   # 10,000 at once` },
      right: { language: "python", code: `LIMIT = asyncio.Semaphore(8)

async def summarise(t: str) -> str:
    async with LIMIT:
        ...` },
    },
    {
      title: "Embedding one text per request and never caching",
      explanation: "One HTTP round trip per text makes indexing a corpus slow and wastes rate limit, and re-embedding the same corpus on every start-up costs money for no benefit. Batch inputs and cache vectors keyed by content hash and model ID.",
      wrong: { language: "python", code: `vecs = [embedder.embeddings.create(model=M, input=t).data[0].embedding for t in texts]` },
      right: { language: "python", code: `resp = embedder.embeddings.create(model=M, input=texts[:256])   # one request per batch
# ...and save the matrix with np.save, keyed by hash(model + texts)` },
    },
  ],

  bestPractices: [
    "Create one SDK client per process, configure `timeout` and `max_retries` deliberately, and let the SDK retry; do not stack your own retry loop on top.",
    "Keep API keys and model IDs out of code: environment variables or a typed settings object.",
    "Always check `stop_reason` and log `usage` (input and output tokens) with the feature name for cost tracking.",
    "Stream responses that a human is waiting for; use the async client with a semaphore (or the provider's batch API) for bulk work.",
    "Validate every structured reply with a Pydantic model and handle `ValidationError` explicitly (one repair attempt or a fallback).",
    "Embed queries and documents with the same model, normalise vectors, store them as `float32`, batch requests and cache by content hash plus model ID.",
    "Put the LLM behind a small `Protocol` so unit tests use a fake, and keep a separate evaluation suite against the real model.",
  ],

  interview: [
    {
      question: "How would you process 20,000 documents through an LLM API from Python as fast as possible without getting rate limited?",
      answer: "Use the async client (`AsyncAnthropic`/`AsyncOpenAI`) with `asyncio`, because the work is I/O-bound. Bound concurrency with an `asyncio.Semaphore` sized from the rate limit (requests and tokens per minute), rely on the SDK's backoff for transient 429/5xx errors, and use `gather(..., return_exceptions=True)` so individual failures are recorded and retried later rather than cancelling the batch. Persist results incrementally so a crash does not lose work. If latency does not matter, a provider batch API is cheaper and avoids rate-limit tuning entirely.",
      level: "advanced",
    },
    {
      question: "Why normalise embeddings, and what does a dot product of normalised vectors mean?",
      answer: "Cosine similarity is `a·b / (|a||b|)`, which compares direction and ignores length. If every vector is normalised to length 1 once at indexing time, the denominator is 1 and the dot product *is* the cosine similarity, so scoring a query against N documents is a single matrix-vector product (`docs @ q`). Many embedding APIs already return unit-length vectors, but normalising is cheap and makes the code independent of that detail.",
      level: "intermediate",
    },
    {
      question: "How do you unit-test code that calls an LLM?",
      answer: "Depend on a small interface (a `typing.Protocol` with a `complete` method) instead of the SDK directly, and inject a fake in tests that returns canned replies, including malformed JSON, truncated output and raised exceptions, so every branch is exercised deterministically and offline. Alternatively patch the client with `unittest.mock`. Model *quality* is tested separately with an evaluation set run against the real API, tracked over prompt and model changes.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "self-check",
      id: "top-k-search",
      title: "Top-k cosine search with a score threshold",
      difficulty: "medium",
      language: "python",
      prompt: "Write `top_k(query: np.ndarray, docs: np.ndarray, k: int, min_score: float = 0.0) -> list[tuple[int, float]]` that returns up to `k` `(row_index, score)` pairs, best first, where `score` is the cosine similarity rounded to 3 decimals and only scores `>= min_score` are kept. `docs` is an `(n, d)` array that is **not** normalised; the input arrays must not be modified. Return plain Python `int` and `float` values (not NumPy scalars).",
      requirements: ["No Python loop over documents for the scoring (vectorise it)", "Normalise with `np.linalg.norm(..., axis=1, keepdims=True)`", "Do not modify `query` or `docs` in place", "Convert results with `int()` and `float()`"],
      input: `docs = np.array([[0.1, 0.9, 0.1], [0.8, 0.2, 0.1], [0.1, 0.1, 0.9], [0.4, 0.3, 0.7]])
query = np.array([0.15, 0.2, 0.85])`,
      expectedOutput: `[(2, 0.991), (3, 0.938)]
[(2, 0.991)]
[(2, 0.991), (3, 0.938), (0, 0.347), (1, 0.333)]`,
      hints: [
        "Normalise both sides, then `scores = docs_n @ query_n` gives one similarity per row.",
        "`order = np.argsort(scores)[::-1][:k]`, then keep `(int(i), round(float(scores[i]), 3))` for indices whose score is `>= min_score`.",
      ],
      checklist: [
        "`top_k(query, docs, 2)` returns `[(2, 0.991), (3, 0.938)]`",
        "`top_k(query, docs, 2, min_score=0.95)` returns `[(2, 0.991)]`",
        "`top_k(query, docs, 10)` returns all four rows in the order 2, 3, 0, 1 without raising",
        "`type(result[0][0]) is int` and `type(result[0][1]) is float`",
        "`docs` and `query` are unchanged after the call",
      ],
      solution: `import numpy as np


def top_k(query: np.ndarray, docs: np.ndarray, k: int, min_score: float = 0.0) -> list[tuple[int, float]]:
    docs_n = docs / np.linalg.norm(docs, axis=1, keepdims=True)   # new array, input untouched
    query_n = query / np.linalg.norm(query)
    scores = docs_n @ query_n
    order = np.argsort(scores)[::-1][:k]
    return [(int(i), round(float(scores[i]), 3)) for i in order if scores[i] >= min_score]


docs = np.array([[0.1, 0.9, 0.1], [0.8, 0.2, 0.1], [0.1, 0.1, 0.9], [0.4, 0.3, 0.7]])
query = np.array([0.15, 0.2, 0.85])
print(top_k(query, docs, 2))                    # [(2, 0.991), (3, 0.938)]
print(top_k(query, docs, 2, min_score=0.95))    # [(2, 0.991)]
print(top_k(query, docs, 10))                   # [(2, 0.991), (3, 0.938), (0, 0.347), (1, 0.333)]`,
      explanation: "Dividing by the row norms creates a new normalised matrix (`/=` would have modified the caller's array), after which a single matrix-vector product scores every document. `argsort` is ascending, so reversing gives best-first; slicing past the end is safe, which is why `k=10` simply returns all four rows. The comprehension loops only over the k selected indices, not the whole corpus. Converting with `int()` and `float()` keeps the result JSON-serialisable and makes it print as plain numbers rather than `np.int64(2)` and `np.float64(0.991)`.",
    },
    {
      kind: "self-check",
      id: "classify-with-repair",
      title: "Validated classification with one repair attempt",
      difficulty: "hard",
      language: "python",
      prompt: "Using the `Ticket` model from the examples and the `LLM` protocol (`complete(system, user) -> str`), write `classify(text: str, llm: LLM) -> Ticket | None`. Ask for JSON matching `Ticket.model_json_schema()`. Strip a surrounding Markdown code fence if present. If validation fails, call the LLM **once more**, including the previous reply and the validation errors in the user message; if that also fails, return `None`. Then write two pytest tests using a `FakeLLM` that returns canned replies.",
      requirements: ["The schema is included in the system prompt via `json.dumps(Ticket.model_json_schema())`", "Fence stripping handles both a json-tagged fence and a bare triple-backtick fence", "At most two LLM calls per ticket", "Tests use a fake, make no network calls and assert on the number of calls"],
      input: "FakeLLM replies: first `{\"category\": \"refunds\", \"urgency\": 9, \"summary\": \"x\"}`, then a fenced valid JSON object with category billing, urgency 3, summary \"Double charge\"",
      expectedOutput: `category='billing' urgency=3 summary='Double charge'
calls: 2`,
      hints: [
        "Write a small `strip_fences(text)` that removes a first line starting with three backticks and a last line equal to three backticks, then `.strip()`s the result.",
        "Wrap validation in a loop `for attempt in range(2):`; on `ValidationError` set `user = f\"{text}\\n\\nYour previous reply:\\n{reply}\\nIt was invalid: {exc}\\nReturn only corrected JSON.\"`.",
      ],
      checklist: [
        "A valid first reply returns a `Ticket` after exactly one LLM call",
        "An invalid first reply followed by a fenced valid reply returns the `Ticket` after exactly two calls, and the second prompt contains the text `invalid`",
        "Two invalid replies return `None` after exactly two calls (no third call)",
        "The system prompt passed to the LLM contains `\"urgency\"` from the JSON schema",
        "`pytest` runs the tests offline in well under a second",
      ],
      solution: `import json
from typing import Protocol

from pydantic import ValidationError

from tickets.models import Ticket          # the model from the examples


class LLM(Protocol):
    def complete(self, system: str, user: str) -> str: ...


SYSTEM = (
    "Classify the support ticket. Reply with only a JSON object matching this JSON Schema:\\n"
    + json.dumps(Ticket.model_json_schema())
)


def strip_fences(text: str) -> str:
    lines = text.strip().splitlines()
    if lines and lines[0].startswith("\`\`\`") and lines[-1].strip() == "\`\`\`":
        lines = lines[1:-1]
    return "\\n".join(lines).strip()


def classify(text: str, llm: LLM) -> Ticket | None:
    user = text
    for _ in range(2):
        reply = llm.complete(SYSTEM, user)
        try:
            return Ticket.model_validate_json(strip_fences(reply))
        except ValidationError as exc:
            user = (f"{text}\\n\\nYour previous reply:\\n{reply}\\n"
                    f"It was invalid: {exc}\\nReturn only corrected JSON.")
    return None


# test_classify.py
class FakeLLM:
    def __init__(self, *replies: str) -> None:
        self.replies, self.calls = list(replies), []

    def complete(self, system: str, user: str) -> str:
        self.calls.append((system, user))
        return self.replies.pop(0)


def test_repairs_invalid_reply_once():
    fake = FakeLLM(
        '{"category": "refunds", "urgency": 9, "summary": "x"}',
        '\`\`\`json\\n{"category": "billing", "urgency": 3, "summary": "Double charge"}\\n\`\`\`',
    )
    ticket = classify("I was charged twice", fake)
    assert ticket == Ticket(category="billing", urgency=3, summary="Double charge")
    assert len(fake.calls) == 2
    assert "invalid" in fake.calls[1][1]
    assert '"urgency"' in fake.calls[0][0]


def test_gives_up_after_two_invalid_replies():
    fake = FakeLLM("not json", '{"category": "other"}')
    assert classify("???", fake) is None
    assert len(fake.calls) == 2`,
      explanation: "The schema in the system prompt tells the model exactly what to produce, and `model_validate_json` enforces it, so the rest of the system only ever sees a valid `Ticket`. Feeding the precise validation errors back gives the model a concrete chance to fix its reply, while the fixed loop bound caps cost and latency. Returning `None` makes the failure explicit for the caller (route the ticket to a human, for instance). Because `classify` depends on the `LLM` protocol rather than the SDK, the tests use a fake that records calls, covering the repair path and the give-up path deterministically, offline and for free.",
    },
  ],

  quiz: [
    {
      id: "q-stop-reason",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "A response comes back with `stop_reason == \"max_tokens\"`. What does that mean for your code?",
      options: ["The model finished normally", "The output was cut off at the `max_tokens` limit and is incomplete", "The request exceeded the context window and was rejected", "The rate limit was reached"],
      answer: 1,
      explanation: "`max_tokens` means generation stopped because it hit your output ceiling, so the text (or JSON) is truncated. Raise the limit, ask for a shorter answer, or continue the generation; never treat it as complete. A normal finish is `end_turn`.",
      optionNotes: ["A normal finish is `end_turn`.", null, "An oversized prompt fails with an error response (400), not a stop reason.", "Rate limits produce a 429 error, raised as `RateLimitError`."],
    },
    {
      id: "q-retries",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A service wraps every SDK call in its own loop that retries up to 5 times on any exception. The client is created with default settings. What is wrong?",
      options: ["Nothing; more retries are always safer", "Retries multiply (each of 5 attempts makes up to 3 requests) and permanent errors such as 400 are retried pointlessly", "The SDK does not retry, so 5 is too few", "Retries are only allowed with the async client"],
      answer: 1,
      explanation: "The SDK already retries transient errors twice by default. Stacking another loop on top multiplies traffic during an outage and also retries errors that can never succeed (invalid request, authentication). Configure `max_retries` on the client and catch specific exception classes afterwards.",
    },
    {
      id: "q-cosine-output",
      format: "text",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "python", code: `import numpy as np\na = np.array([3.0, 4.0])\nb = np.array([6.0, 8.0])\nprint(float(a @ b / (np.linalg.norm(a) * np.linalg.norm(b))))` },
      accepted: ["1.0", "1"],
      explanation: "`b` is `2 * a`, so both vectors point in exactly the same direction and the cosine similarity is 1.0 (50 / (5 * 10)). Cosine similarity ignores length, which is why it is the standard measure for embeddings.",
    },
    {
      id: "q-same-model",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "You can embed your documents with one embedding model and your queries with a different (better) model, as long as both produce vectors of the same length.",
      answer: false,
      explanation: "Each model defines its own vector space; dimensions with the same index mean unrelated things across models, so similarities are meaningless. Re-embed the corpus whenever you change the embedding model, and include the model ID in your cache key.",
    },
    {
      id: "q-async-batch",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "You must classify 50,000 product descriptions overnight via an LLM API. Which choices are sound? (Select all that apply)",
      options: ["`AsyncAnthropic` plus an `asyncio.Semaphore` sized from your rate limit", "A `ThreadPoolExecutor` with 50,000 workers", "The provider's batch API, since nobody is waiting for results", "Persisting results as they complete so a crash does not lose finished work"],
      answers: [0, 2, 3],
      explanation: "The work is I/O-bound, so async with bounded concurrency works well; a batch API is cheaper when latency does not matter; and incremental persistence makes the job resumable. 50,000 threads would exhaust memory and blast the rate limit.",
    },
    {
      id: "q-validate",
      format: "single",
      category: "completion",
      difficulty: "medium",
      prompt: "Which Pydantic v2 call parses a JSON string *and* validates it against `Ticket` in one step?",
      options: ["`Ticket.parse_raw(text)`", "`Ticket(**json.loads(text))`", "`Ticket.model_validate_json(text)`", "`json.loads(text, cls=Ticket)`"],
      answer: 2,
      explanation: "`model_validate_json` is the v2 API and validates during parsing in Rust. `parse_raw` is the deprecated v1 name; `Ticket(**json.loads(text))` works but parses twice and fails with a less helpful error if the JSON is not an object.",
    },
  ],

  recap: [
    "One SDK client per process; API key and model ID from the environment; configure `timeout` and `max_retries` and let the SDK do the retrying.",
    "Join `text` blocks, check `stop_reason` (`max_tokens` means truncated) and log `usage` for every call.",
    "Stream for interactive answers; use the async client with a semaphore (or a batch API) for bulk work.",
    "Validate structured replies with Pydantic `model_validate_json`; handle `ValidationError` with one repair attempt or a fallback.",
    "Embeddings: same model for queries and documents, batch requests, normalise, rank with `docs @ query`, cache by content hash plus model ID.",
    "Hide the SDK behind a `Protocol` so tests use fakes; evaluate quality separately against the real model.",
  ],

  flashcards: [
    { id: "fc-llm-defaults", kind: "concept", front: "Default timeout and retries of the `anthropic` / `openai` Python clients?", back: "10 minutes and 2 retries (with exponential backoff on connection errors, 408, 409, 429 and 5xx). Override per client or with `with_options`." },
    { id: "fc-cosine", kind: "definition", front: "Cosine similarity of unit-length vectors", back: "Simply their dot product; for a normalised matrix, `docs @ query` scores every row at once." },
    { id: "fc-stream", kind: "syntax", front: "Anthropic SDK: stream text and then get the full message", back: "`with client.messages.stream(...) as s:` iterate `s.text_stream`, then `s.get_final_message()`." },
    { id: "fc-gather", kind: "mistake", front: "Why not `asyncio.gather` over 10,000 LLM requests directly?", back: "It starts all of them at once and hits the rate limit; bound concurrency with an `asyncio.Semaphore` (or chunk the work)." },
    { id: "fc-validate-json", kind: "syntax", front: "Parse and validate an LLM's JSON reply with Pydantic v2", back: "`Model.model_validate_json(text)`; catch `pydantic.ValidationError`." },
    { id: "fc-test-llm", kind: "interview", front: "How do you unit-test LLM-calling code offline?", back: "Depend on a small `Protocol` and inject a fake that returns canned replies (valid, invalid, truncated); evaluate real-model quality separately." },
  ],

  references: [
    { label: "Anthropic Python SDK", url: "https://github.com/anthropics/anthropic-sdk-python" },
    { label: "Anthropic: Messages API reference", url: "https://docs.anthropic.com/en/api/messages" },
    { label: "OpenAI Python library", url: "https://github.com/openai/openai-python" },
    { label: "OpenAI: Embeddings guide", url: "https://platform.openai.com/docs/guides/embeddings" },
    { label: "Pydantic: JSON parsing and validation", url: "https://docs.pydantic.dev/latest/concepts/json/" },
    { label: "Python docs: asyncio synchronization primitives", url: "https://docs.python.org/3/library/asyncio-sync.html" },
  ],
};

export default callingLlmApisAndEmbeddings;
