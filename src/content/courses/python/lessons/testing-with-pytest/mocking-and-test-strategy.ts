import type { Lesson } from "@/types/content";

const mockingAndTestStrategy: Lesson = {
  slug: "mocking-and-test-strategy",
  title: "Mocking, Async Tests, Property-Based Testing, Coverage and CI",
  level: "advanced",
  minutes: 55,
  summary: "Isolate code from the outside world with monkeypatch, unittest.mock and hand-written fakes, test async code, let Hypothesis generate test cases, measure branch coverage and wire everything into a CI quality gate with uv and ruff.",
  objectives: [
    "Replace dependencies in tests with monkeypatch, Mock/MagicMock/AsyncMock and patch, patching where the name is looked up",
    "Choose between mocks, fakes and dependency injection and explain the trade-offs",
    "Test coroutines with pytest-asyncio or the AnyIO plugin",
    "Write property-based tests with Hypothesis",
    "Measure branch coverage and run tests, linting and formatting checks in CI",
  ],
  keyConcepts: ["monkeypatch", "Test doubles (mock, stub, fake)", "unittest.mock.patch", "Patch where looked up", "autospec", "side_effect", "AsyncMock", "pytest-asyncio / anyio", "Hypothesis", "Branch coverage", "Test pyramid", "CI quality gate", "ruff"],

  what: `A **test double** stands in for a real dependency (an HTTP API, the clock, the filesystem, an email sender, an LLM provider) so a test is fast, deterministic and free of side effects. Python gives you three tools for this: pytest's **\`monkeypatch\`** fixture for temporarily replacing attributes and environment variables, the standard library's **\`unittest.mock\`** (\`Mock\`, \`MagicMock\`, \`AsyncMock\`, \`patch\`) for objects that record how they were called, and plain hand-written **fakes** passed in through dependency injection.

Around those sit the practices that make a suite trustworthy at scale: testing **async** code, **property-based testing** with Hypothesis (the framework generates inputs and searches for a counterexample), **coverage** measurement, and a **CI quality gate** that runs tests, linting and formatting checks on every pull request.`,

  why: `Real dependencies make tests slow (network round trips), flaky (rate limits, outages, time of day), expensive (paid APIs) and dangerous (sending real emails or charging cards). Isolating them lets you test your own logic, including the error paths that are hard to trigger for real: a timeout, a 429 response, a malformed payload.

But over-mocking is just as harmful: tests that assert on internal calls break on every refactor and can pass while the real integration is broken. Knowing *what* to replace, *how* (patch target, autospec, fakes) and how to balance unit, integration and end-to-end tests is what separates a suite that enables change from one that blocks it. Coverage and CI then make sure the suite actually runs and actually exercises the code.`,

  how: `Python looks names up at **run time**: \`send_email(...)\` inside \`shop/checkout.py\` evaluates the global \`send_email\` in that module's namespace each time it runs. Replacing that namespace entry for the duration of a test changes which object is called. That is all \`monkeypatch.setattr\` and \`mock.patch\` do: save the original, \`setattr\` a replacement, and restore the original afterwards (when the fixture tears down, or when the \`with\` block / decorated function exits).

A \`Mock\` creates attributes and child mocks on demand and records every call in \`call_args_list\`, so you can assert afterwards (\`assert_called_once_with\`). Its \`return_value\` and \`side_effect\` control what calls return or raise. \`autospec\` builds the mock from the real object's signature so wrong calls fail loudly.

Dependency injection avoids patching entirely: the code receives its collaborator as a parameter (typed with a Protocol, as in the Object-Oriented Python module), and the test simply passes a fake.`,

  subtopics: [
    {
      title: "monkeypatch: attributes, environment variables and dicts",
      body: `The built-in \`monkeypatch\` fixture records every change and undoes it at teardown, so tests cannot leak state. \`monkeypatch.setattr(obj, "name", value)\` (or a dotted string target), \`monkeypatch.setenv("API_KEY", "test")\` / \`delenv\`, \`monkeypatch.setitem(mapping, key, value)\`, \`monkeypatch.chdir(tmp_path)\` and \`monkeypatch.syspath_prepend\`. It is ideal for configuration and for small stubs such as a fixed clock.`,
      code: {
        language: "python",
        code: `import shop.config as config

def test_reads_timeout_from_env(monkeypatch):
    monkeypatch.setenv("SHOP_TIMEOUT", "2.5")
    monkeypatch.delenv("SHOP_DEBUG", raising=False)
    assert config.load().timeout == 2.5`,
      },
    },
    {
      title: "unittest.mock: Mock, MagicMock, AsyncMock and side_effect",
      body: `\`Mock()\` accepts any attribute access or call and records it. \`MagicMock\` additionally pre-configures dunder methods (\`__len__\`, \`__iter__\`, \`__enter__\`...), so it can stand in for containers and context managers. \`AsyncMock\` returns an awaitable when called; \`patch\` uses it automatically when the target is an \`async def\` function.

\`return_value\` sets what a call returns. \`side_effect\` can be an **exception** (raised on call), an **iterable** (successive return values, ideal for "fails twice then succeeds"), or a **function** (computes the result from the arguments). Assertions: \`assert_called_once_with(...)\`, \`assert_called_with\`, \`assert_not_called()\`, \`assert_awaited_once_with\`, plus \`call_count\` and \`call_args_list\`.`,
      code: {
        language: "python",
        code: `from unittest.mock import Mock

fetch = Mock(side_effect=[TimeoutError("slow"), TimeoutError("slow"), {"ok": True}])
print(fetch.call_count)          # 0
for _ in range(2):
    try:
        fetch("/status")
    except TimeoutError as exc:
        print("retry after", exc)  # retry after slow (printed twice)
print(fetch("/status"))          # {'ok': True}
print(fetch.call_count)          # 3`,
      },
    },
    {
      title: "patch where the name is looked up, with autospec",
      body: `\`patch("package.module.name")\` replaces the attribute *at that dotted path*. If \`shop/checkout.py\` does \`from shop.email import send_email\`, then \`checkout\` has its own global name \`send_email\`, and you must patch **\`shop.checkout.send_email\`**. Patching \`shop.email.send_email\` changes the original module but not the reference \`checkout\` already holds, so the real function still runs. (If the code does \`import shop.email\` and calls \`shop.email.send_email(...)\`, patch \`shop.email.send_email\`.)

A plain \`Mock\` accepts any arguments, so it happily keeps passing after the real function's signature changes. \`patch(..., autospec=True)\` (or \`create_autospec(func)\`) copies the real signature and attributes: calling it with wrong arguments raises \`TypeError\`, and misspelled methods raise \`AttributeError\`. Use it by default.`,
    },
    {
      title: "Fakes, dependency injection and the test pyramid",
      body: `A **stub** returns canned answers; a **mock** also verifies how it was called; a **fake** is a working lightweight implementation (an in-memory repository, a fake clock, a fake email outbox list). Fakes passed in through constructor parameters typed with a \`Protocol\` lead to tests that assert on *outcomes* ("the outbox contains one email to ada@example.com") rather than on internal call sequences, so they survive refactoring.

The **test pyramid** describes the healthy balance: many fast unit tests of pure logic, fewer integration tests against real infrastructure (a real PostgreSQL in a container, a real HTTP server on localhost), and a handful of end-to-end tests. Mock at the *boundary* of your system (third-party HTTP, payment, LLM APIs), not between your own internal classes.`,
    },
    {
      title: "Async tests, Hypothesis, coverage and the CI gate",
      body: `pytest cannot await a coroutine by itself; a plugin runs it in an event loop. With **pytest-asyncio**, mark tests \`@pytest.mark.asyncio\` (or set \`asyncio_mode = "auto"\`). With the **AnyIO plugin** (bundled with \`anyio\`, which FastAPI/Starlette and httpx already depend on) mark tests \`@pytest.mark.anyio\`.

**Hypothesis** generates inputs from *strategies* (\`st.integers()\`, \`st.text()\`, \`st.lists(...)\`) for a test decorated with \`@given\`, runs it many times (100 examples by default), and when it finds a failure **shrinks** it to a minimal counterexample and remembers it in \`.hypothesis/\` for the next run. You assert *properties* (round-trips, invariants, idempotence) instead of specific outputs.

**coverage.py** (via \`pytest-cov\`: \`--cov=shop --cov-branch --cov-report=term-missing\`) reports which lines and, with branch coverage, which \`if\` directions never ran. Use it to find untested code, not as a goal in itself. In **CI**, run \`ruff check\`, \`ruff format --check\` and pytest with \`--cov-fail-under\` on every pull request.`,
    },
  ],

  syntax: {
    body: "The mocking and plugin APIs you will use most:",
    code: {
      language: "python",
      code: `from unittest.mock import Mock, MagicMock, AsyncMock, patch, call, create_autospec

m = Mock(return_value=42)                 # m() -> 42
m = Mock(side_effect=ValueError("boom"))  # m() raises
m = Mock(side_effect=[1, 2, 3])           # successive calls -> 1, 2, 3
m.assert_called_once_with("a", key=1)
m.assert_not_called()
assert m.call_args_list == [call("a", key=1)]

with patch("shop.checkout.send_email", autospec=True) as fake_send:
    checkout(order)
fake_send.assert_called_once_with("ada@example.com", subject="Receipt")

@patch("shop.payments.stripe_client.charge", autospec=True)
def test_charge(mock_charge): ...         # decorator form injects the mock

def test_env(monkeypatch):
    monkeypatch.setenv("MODE", "test")
    monkeypatch.setattr("shop.clock.now", lambda: FIXED_TIME)

@pytest.mark.anyio                        # or @pytest.mark.asyncio with pytest-asyncio
async def test_async(): ...

from hypothesis import given, strategies as st

@given(st.lists(st.integers()))
def test_sort_idempotent(xs):
    assert sorted(sorted(xs)) == sorted(xs)`,
    },
  },

  examples: [
    {
      id: "patch-where-used",
      title: "Patching where the name is looked up",
      level: "basic",
      language: "python",
      code: `# shop/email.py
def send_email(to: str, subject: str) -> None:
    raise RuntimeError("would contact the SMTP server")

# shop/checkout.py
from shop.email import send_email

def checkout(email: str) -> str:
    send_email(email, subject="Receipt")
    return "ok"

# tests/test_checkout.py
from unittest.mock import patch
from shop.checkout import checkout

def test_wrong_target():
    with patch("shop.email.send_email"):        # patches the original module only
        checkout("ada@example.com")             # RuntimeError: would contact the SMTP server

def test_right_target():
    with patch("shop.checkout.send_email", autospec=True) as send:
        assert checkout("ada@example.com") == "ok"
    send.assert_called_once_with("ada@example.com", subject="Receipt")`,
      expectedOutput: `$ uv run pytest -q tests/test_checkout.py
F.                                                                       [100%]
FAILED tests/test_checkout.py::test_wrong_target - RuntimeError: would contact the SMTP server
1 failed, 1 passed in 0.03s`,
      explanation: "`from shop.email import send_email` copies a reference into `shop.checkout`'s namespace at import time. Patching `shop.email.send_email` replaces the attribute in the *original* module, but `checkout` still calls the reference it holds. Patching `shop.checkout.send_email` replaces the name that is actually looked up.",
    },
    {
      id: "side-effect-retry",
      title: "side_effect to simulate flaky dependencies",
      level: "intermediate",
      language: "python",
      code: `# shop/retry.py
def fetch_with_retry(fetch, url: str, attempts: int = 3):
    last_exc = None
    for _ in range(attempts):
        try:
            return fetch(url)
        except TimeoutError as exc:
            last_exc = exc
    raise last_exc

# tests/test_retry.py
import pytest
from unittest.mock import Mock, call
from shop.retry import fetch_with_retry

def test_succeeds_on_third_attempt():
    fetch = Mock(side_effect=[TimeoutError(), TimeoutError(), {"status": 200}])
    assert fetch_with_retry(fetch, "/health") == {"status": 200}
    assert fetch.call_args_list == [call("/health")] * 3

def test_gives_up_after_attempts():
    fetch = Mock(side_effect=TimeoutError("still slow"))
    with pytest.raises(TimeoutError, match="still slow"):
        fetch_with_retry(fetch, "/health", attempts=2)
    assert fetch.call_count == 2`,
      expectedOutput: `$ uv run pytest -q tests/test_retry.py
..                                                                       [100%]
2 passed in 0.01s`,
      explanation: "An iterable `side_effect` returns (or raises, for exception instances) one item per call, which reproduces \"fails twice, then succeeds\" deterministically. A single exception `side_effect` raises on every call. Because `fetch` is injected as a parameter, no patching is needed at all.",
    },
    {
      id: "fake-vs-mock",
      title: "A fake injected through a Protocol instead of a mock",
      level: "intermediate",
      language: "python",
      code: `from dataclasses import dataclass, field
from typing import Protocol

import pytest

class Mailer(Protocol):
    def send(self, to: str, subject: str, body: str) -> None: ...

class SignupService:
    def __init__(self, mailer: Mailer):
        self.mailer = mailer
        self.users: set[str] = set()

    def register(self, email: str) -> None:
        if email in self.users:
            raise ValueError("already registered")
        self.users.add(email)
        self.mailer.send(email, "Welcome", f"Hi {email.split('@')[0]}!")

@dataclass
class FakeMailer:
    outbox: list[tuple[str, str, str]] = field(default_factory=list)
    def send(self, to: str, subject: str, body: str) -> None:
        self.outbox.append((to, subject, body))

def test_register_sends_welcome():
    mailer = FakeMailer()
    SignupService(mailer).register("ada@example.com")
    assert mailer.outbox == [("ada@example.com", "Welcome", "Hi ada!")]

def test_duplicate_does_not_send_twice():
    mailer = FakeMailer()
    service = SignupService(mailer)
    service.register("ada@example.com")
    with pytest.raises(ValueError):
        service.register("ada@example.com")
    assert len(mailer.outbox) == 1`,
      expectedOutput: `$ uv run pytest -q tests/test_signup.py
..                                                                       [100%]
2 passed in 0.01s`,
      explanation: "The fake records what happened in plain data, so assertions describe outcomes. A type checker verifies `FakeMailer` structurally matches the `Mailer` Protocol, and no string patch target can drift out of date. Fakes are reusable across the whole suite; this is the dependency-injection style from the Object-Oriented Python module applied to testing.",
    },
    {
      id: "async-and-asyncmock",
      title: "Testing async code with the AnyIO plugin and AsyncMock",
      level: "advanced",
      language: "python",
      code: `# shop/prices.py
import asyncio

async def best_price(client, sku: str) -> float:
    a, b = await asyncio.gather(
        client.get_price("vendor-a", sku),
        client.get_price("vendor-b", sku),
    )
    return min(a, b)

# tests/test_prices.py
import pytest
from unittest.mock import AsyncMock
from shop.prices import best_price

@pytest.fixture
def anyio_backend():
    return "asyncio"          # run only on asyncio (the plugin can also run trio)

@pytest.mark.anyio
async def test_best_price_picks_cheapest():
    client = AsyncMock()
    client.get_price.side_effect = lambda vendor, sku: {"vendor-a": 9.5, "vendor-b": 8.75}[vendor]

    assert await best_price(client, "SKU-1") == 8.75
    assert client.get_price.await_count == 2
    client.get_price.assert_any_await("vendor-b", "SKU-1")`,
      expectedOutput: `$ uv run pytest -q tests/test_prices.py
.                                                                        [100%]
1 passed in 0.02s`,
      explanation: "`@pytest.mark.anyio` makes the plugin run the coroutine in an event loop; the `anyio_backend` fixture restricts it to asyncio. Child attributes of an `AsyncMock` are themselves `AsyncMock`s, so `client.get_price(...)` returns an awaitable; a plain (sync) function as `side_effect` supplies the awaited result. With pytest-asyncio installed instead, the equivalent mark is `@pytest.mark.asyncio`.",
    },
    {
      id: "hypothesis-coverage-ci",
      title: "Real-world: a property-based test, branch coverage and a CI workflow",
      level: "real-world",
      language: "python",
      code: `# tests/test_codec.py
from hypothesis import given, strategies as st
from shop.codec import encode_cursor, decode_cursor

@given(st.integers(min_value=0), st.text(max_size=50))
def test_cursor_round_trip(offset, sort_key):
    assert decode_cursor(encode_cursor(offset, sort_key)) == (offset, sort_key)

# Commands run locally and in CI:
#   uv run ruff check .
#   uv run ruff format --check .
#   uv run pytest --cov=shop --cov-branch --cov-report=term-missing --cov-fail-under=90
#
# .github/workflows/ci.yml
# name: ci
# on: [push, pull_request]
# jobs:
#   test:
#     runs-on: ubuntu-latest
#     strategy:
#       matrix:
#         python-version: ["3.12", "3.13"]
#     steps:
#       - uses: actions/checkout@v5
#       - uses: astral-sh/setup-uv@v6
#         with:
#           python-version: \${{ matrix.python-version }}
#       - run: uv sync --locked
#       - run: uv run ruff check .
#       - run: uv run ruff format --check .
#       - run: uv run pytest --cov=shop --cov-branch --cov-fail-under=90`,
      expectedOutput: `$ uv run pytest --cov=shop --cov-branch --cov-report=term-missing
...
Name                Stmts   Miss Branch BrPart  Cover   Missing
---------------------------------------------------------------
shop/__init__.py        0      0      0      0   100%
shop/codec.py          14      0      4      0   100%
shop/retry.py          10      1      4      1    86%   12
---------------------------------------------------------------
TOTAL                  24      1      8      1    94%
Required test coverage of 90% reached. Total coverage: 93.75%
18 passed in 0.41s`,
      explanation: "Hypothesis tries many integers and strings (including empty strings, huge numbers and unusual Unicode) and, if the round-trip property fails, shrinks the failure to a minimal example such as `offset=0, sort_key=':'`. Branch coverage shows `retry.py` line 12 (`raise last_exc`) never ran: a real gap. The workflow installs exactly the locked dependencies (`uv sync --locked`), then fails the pull request on lint errors, unformatted code, failing tests or coverage below 90%. Pin action versions to their current major release.",
    },
  ],

  internals: `### How patch works

\`patch("a.b.c")\` imports \`a.b\` (the part before the last dot), saves \`getattr(a.b, "c")\`, and on entry does \`setattr(a.b, "c", replacement)\`; on exit it restores the original (or deletes the attribute if it was created with \`create=True\`). It is a context manager, a decorator (it wraps the function and appends the mock to its positional arguments, bottom-most decorator first) and can be started/stopped manually. Since every module-level name lives in the module's \`__dict__\`, the *lookup site* is the only thing that matters.

### How Mock records calls

\`Mock.__getattr__\` creates and caches a child \`Mock\` for each new attribute name, so \`m.a.b()\` works without configuration. Calls are appended to \`call_args_list\` as \`call\` objects (tuples of args and kwargs) and propagated to the parent's \`mock_calls\`. To catch typos, accessing attributes that start with \`assert\`, \`assret\`, \`asert\`, \`aseert\` or \`assrt\` raises \`AttributeError\` unless \`unsafe=True\`. \`autospec\` inspects the real object (with \`inspect.signature\`) and generates a mock whose methods enforce the same signatures and whose attribute set is limited to the real one.

### Async test plugins and Hypothesis

pytest-asyncio and the AnyIO plugin implement the \`pytest_pyfunc_call\` hook: when the test function is a coroutine function, they create (or reuse, depending on loop scope) an event loop and run it to completion. Hypothesis wraps the test in a loop that draws values from strategies backed by a byte-stream "choice sequence"; shrinking operates on that sequence, which is why it can minimise any composite strategy. Failing examples are stored in a local database (\`.hypothesis/\`) and replayed first next time.

### Coverage

coverage.py registers a tracer via \`sys.settrace\` or, on Python 3.12+, the much cheaper \`sys.monitoring\` API (enable with \`COVERAGE_CORE=sysmon\`; recent releases use it by default where supported). It records executed lines and, with branch measurement, the (from-line, to-line) arcs taken, and compares them with the possible arcs derived from the compiled code.`,

  mistakes: [
    {
      title: "Patching the definition site instead of the lookup site",
      explanation: "After `from shop.email import send_email`, the calling module has its own reference. Patching `shop.email.send_email` leaves it untouched and the real function runs (possibly sending real emails from CI).",
      wrong: { language: "python", code: `# checkout.py does: from shop.email import send_email\n@patch("shop.email.send_email")\ndef test_checkout(mock_send): ...` },
      right: { language: "python", code: `@patch("shop.checkout.send_email", autospec=True)\ndef test_checkout(mock_send): ...` },
    },
    {
      title: "Mocks without a spec silently accept wrong calls",
      explanation: "A bare `Mock` accepts any arguments and any attribute, so when the real `charge(amount_cents, currency)` changes signature, tests keep passing while production breaks. `autospec=True` makes the mock fail with `TypeError` on mismatched calls.",
      wrong: { language: "python", code: `with patch("shop.billing.charge") as charge:\n    pay(order)\ncharge.assert_called_once_with(order.total)   # real function needs (amount_cents, currency)` },
      right: { language: "python", code: `with patch("shop.billing.charge", autospec=True) as charge:\n    pay(order)\ncharge.assert_called_once_with(order.total_cents, "EUR")` },
    },
    {
      title: "Over-mocking your own code",
      explanation: "Mocking every internal collaborator produces tests that restate the implementation line by line: they break on each refactor and pass even when the units do not work together. Mock only at system boundaries and assert on observable results.",
      wrong: { language: "python", code: `@patch("shop.orders.calculate_tax")\n@patch("shop.orders.apply_discount")\n@patch("shop.orders.Repository")\ndef test_place_order(repo, discount, tax):\n    place_order(...)\n    discount.assert_called_once()\n    tax.assert_called_once()` },
      right: { language: "python", code: `def test_place_order_totals():\n    repo = InMemoryOrders()\n    order = place_order(repo, items=[("book", 2000)], coupon="TEN")\n    assert order.total_cents == 2160          # 2000 - 10% + 20% VAT\n    assert repo.get(order.id) == order` },
    },
    {
      title: "Async test that never actually runs",
      explanation: "Without an async plugin (or its mark when not in auto mode), pytest does not await coroutine tests. Older pytest versions skipped such tests with only a warning, and pytest 8.4+ fails them; either way the body never ran, and a misconfigured mark can make a suite look healthier than it is. Install the plugin and mark the tests.",
      wrong: { language: "python", code: `async def test_fetch():          # no plugin, no mark\n    assert await fetch() == 200` },
      right: { language: "python", code: `@pytest.mark.anyio\nasync def test_fetch():\n    assert await fetch() == 200` },
    },
  ],

  bestPractices: [
    "Prefer dependency injection and simple fakes for your own interfaces; reserve `patch` for code you cannot restructure or for third-party boundaries.",
    "Always patch where the name is looked up, and use `autospec=True` so mocks keep the real signatures.",
    "Assert on outcomes (return values, stored state, messages in a fake outbox) rather than on sequences of internal calls.",
    "Use `monkeypatch` for environment variables and configuration so changes are reverted automatically.",
    "Add Hypothesis property tests for parsers, serialisers and pure algorithms; commit the minimal failing examples as explicit regression tests.",
    "Measure branch coverage to find untested paths and set a realistic `--cov-fail-under` floor; never write assertion-free tests just to raise the number.",
    "Run the same commands locally and in CI (`uv sync --locked`, `ruff check`, `ruff format --check`, `pytest`), across the Python versions you support.",
  ],

  interview: [
    {
      question: "Explain \"patch where it is looked up, not where it is defined\".",
      answer: "`patch` replaces an attribute on a module object. When module B does `from A import f`, B gets its own name `f` bound to the function at import time. Code in B calls `B.f`, so patching `A.f` does not affect it; you must patch `B.f`. If B instead does `import A` and calls `A.f()`, the lookup happens on A at call time, so patching `A.f` works.",
      level: "intermediate",
    },
    {
      question: "What is the difference between a mock, a stub and a fake, and when would you prefer a fake?",
      answer: "A stub returns canned data; a mock records interactions so the test can verify calls; a fake is a simplified working implementation (in-memory repository, fake clock). Prefer fakes for your own abstractions: they make tests read in terms of behaviour, are reusable, and do not couple tests to call sequences. Mocks are best for verifying an interaction at a boundary that has no observable state, such as \"we called the payment API exactly once with this idempotency key\".",
      level: "intermediate",
    },
    {
      question: "What does property-based testing find that example-based tests miss, and what makes a good property?",
      answer: "It explores inputs you did not think of (empty collections, huge or negative numbers, unusual Unicode, duplicates) and shrinks failures to minimal counterexamples. Good properties are invariants that hold for all inputs: round-trips (`decode(encode(x)) == x`), idempotence (`f(f(x)) == f(x)`), equivalence with a simpler oracle implementation, and preserved invariants (sorting keeps the same multiset of elements, output is ordered).",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "self-check",
      id: "test-weather-client",
      title: "Isolate an HTTP-backed function with patch and monkeypatch",
      difficulty: "medium",
      language: "python",
      prompt: "Test `weather.report(city)` below without network access. Cover: the API key is read from the `WEATHER_API_KEY` environment variable; a successful response is formatted as `\"Paris: 21.5°C\"`; a missing key raises `RuntimeError`; an `httpx.TimeoutException` is turned into `\"Paris: unavailable\"`.",
      starter: `# src/weather.py
import os
import httpx


def report(city: str) -> str:
    key = os.environ.get("WEATHER_API_KEY")
    if not key:
        raise RuntimeError("WEATHER_API_KEY is not set")
    try:
        resp = httpx.get(
            "https://api.example.com/v1/current",
            params={"q": city, "key": key},
            timeout=5,
        )
        resp.raise_for_status()
    except httpx.TimeoutException:
        return f"{city}: unavailable"
    return f"{city}: {resp.json()['temp_c']}°C"`,
      requirements: [
        "Use `monkeypatch.setenv` / `delenv` for the API key",
        "Patch `weather.httpx.get` (the lookup site) with `autospec=True`",
        "Configure the response with a `Mock` whose `json()` returns a dict",
        "Use `side_effect` to raise `httpx.TimeoutException`",
        "Assert the request parameters with `assert_called_once_with`",
      ],
      hints: [
        "`weather.py` does `import httpx` and calls `httpx.get`, so patching `\"weather.httpx.get\"` or `\"httpx.get\"` both affect it; `\"weather.httpx.get\"` documents the lookup site.",
        "A fixture that sets the env var keeps three of the four tests short.",
        "`httpx.TimeoutException(\"slow\")` can be constructed with just a message.",
      ],
      checklist: [
        "Running the suite with the network disabled passes (no real HTTP request is made)",
        "The success test asserts the exact URL, params and timeout passed to `httpx.get`",
        "The missing-key test uses `pytest.raises(RuntimeError, match=\"WEATHER_API_KEY\")` and asserts `httpx.get` was not called",
        "The timeout test returns `\"Paris: unavailable\"`",
        "After the tests, `WEATHER_API_KEY` in the real environment is unchanged",
      ],
      solution: `# tests/test_weather.py
from unittest.mock import Mock, patch

import httpx
import pytest

import weather


@pytest.fixture
def api_key(monkeypatch):
    monkeypatch.setenv("WEATHER_API_KEY", "test-key")
    return "test-key"


def test_formats_successful_response(api_key):
    response = Mock(spec=httpx.Response)
    response.json.return_value = {"temp_c": 21.5}
    with patch("weather.httpx.get", autospec=True, return_value=response) as get:
        assert weather.report("Paris") == "Paris: 21.5°C"
    get.assert_called_once_with(
        "https://api.example.com/v1/current",
        params={"q": "Paris", "key": "test-key"},
        timeout=5,
    )
    response.raise_for_status.assert_called_once_with()


def test_missing_key_raises(monkeypatch):
    monkeypatch.delenv("WEATHER_API_KEY", raising=False)
    with patch("weather.httpx.get", autospec=True) as get:
        with pytest.raises(RuntimeError, match="WEATHER_API_KEY"):
            weather.report("Paris")
    get.assert_not_called()


def test_timeout_is_reported_as_unavailable(api_key):
    with patch("weather.httpx.get", autospec=True,
               side_effect=httpx.TimeoutException("slow")):
        assert weather.report("Paris") == "Paris: unavailable"

# $ uv run pytest -q tests/test_weather.py
# ...                                                                      [100%]
# 3 passed in 0.05s`,
      explanation: "`monkeypatch` changes the environment only for the test's duration. `autospec=True` means a call with a wrong keyword (for example `timeouts=5`) would raise `TypeError` instead of passing silently. `Mock(spec=httpx.Response)` restricts the fake response to real `Response` attributes, so `response.jsn()` would fail. The missing-key test also proves no request is attempted. A further step would be to inject an `httpx.Client` (or use `httpx.MockTransport`) and avoid patching entirely.",
    },
    {
      kind: "self-check",
      id: "hypothesis-run-length",
      title: "Property-test a run-length encoder with Hypothesis",
      difficulty: "hard",
      language: "python",
      prompt: "Implement `rle_encode(s: str) -> list[tuple[str, int]]` (e.g. `\"aaab\"` → `[(\"a\", 3), (\"b\", 1)]`) and `rle_decode(pairs) -> str`. Write Hypothesis tests for these properties: decode(encode(s)) == s; every count is ≥ 1; adjacent pairs never share the same character; the counts sum to `len(s)`. Add one example-based test for the empty string.",
      requirements: [
        "Use `@given(st.text())`",
        "Four separate properties (in one or several tests)",
        "An explicit `@example` or plain test for `\"\"`",
        "No use of random or hand-written loops to generate inputs",
      ],
      hints: [
        "`itertools.groupby(s)` yields `(char, iterator)` pairs for runs of equal characters.",
        "Adjacency check: `all(a[0] != b[0] for a, b in zip(pairs, pairs[1:]))`.",
        "Decorate with both `@given(st.text())` and `@example(\"\")` to pin the edge case.",
      ],
      checklist: [
        "`rle_encode(\"aaab\") == [(\"a\", 3), (\"b\", 1)]` and `rle_encode(\"\") == []`",
        "Hypothesis runs the round-trip test (default 100 examples) without failures",
        "Introducing a bug (e.g. `count - 1`) makes Hypothesis report a minimal falsifying example such as `s='0'`",
        "The adjacency property fails if the encoder is changed to emit one pair per character",
      ],
      solution: `# src/rle.py
from itertools import groupby


def rle_encode(s: str) -> list[tuple[str, int]]:
    return [(char, sum(1 for _ in run)) for char, run in groupby(s)]


def rle_decode(pairs: list[tuple[str, int]]) -> str:
    return "".join(char * count for char, count in pairs)


# tests/test_rle.py
from hypothesis import example, given, strategies as st
from rle import rle_decode, rle_encode


def test_known_value():
    assert rle_encode("aaab") == [("a", 3), ("b", 1)]


@given(st.text())
@example("")
def test_round_trip(s):
    assert rle_decode(rle_encode(s)) == s


@given(st.text())
def test_structure(s):
    pairs = rle_encode(s)
    assert all(count >= 1 for _, count in pairs)
    assert all(a[0] != b[0] for a, b in zip(pairs, pairs[1:]))
    assert sum(count for _, count in pairs) == len(s)

# $ uv run pytest -q tests/test_rle.py
# ...                                                                      [100%]
# 3 passed in 0.38s
#
# With the bug "sum(1 for _ in run) - 1", Hypothesis reports:
# Falsifying example: test_round_trip(s='0')`,
      explanation: "The round-trip property checks encoder and decoder against each other; the structural properties pin down what a *canonical* encoding is, so an encoder emitting `[(\"a\", 1), (\"a\", 2)]` would be caught even though it round-trips. Hypothesis shrinks any failure to the simplest string (often a single character), which makes the bug obvious. `@example(\"\")` guarantees the empty string is always tried.",
    },
  ],

  quiz: [
    {
      id: "q-patch-target",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "`app/services.py` contains `from app.clients import fetch_user` and calls `fetch_user(id)`. Which patch target replaces the function used by `services`?",
      options: ["`app.clients.fetch_user`", "`app.services.fetch_user`", "`fetch_user`", "`app.services.app.clients.fetch_user`"],
      answer: 1,
      explanation: "The `from ... import` created a name in `app.services`; that is where the lookup happens at call time.",
      optionNotes: ["This replaces the original attribute, but `services` already holds its own reference to the real function.", null, "`patch` needs a full dotted import path.", null],
    },
    {
      id: "q-side-effect-iter",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "python", code: `from unittest.mock import Mock\nm = Mock(side_effect=[1, ValueError("x"), 3])\nout = [m()]\ntry:\n    m()\nexcept ValueError as e:\n    out.append(str(e))\nout.append(m())\nprint(out, m.call_count)` },
      options: ["[1, 'x', 3] 3", "[1, 3] 2", "[1, ValueError('x'), 3] 3", "StopIteration is raised"],
      answer: 0,
      explanation: "Each call consumes the next item; exception instances (or classes) in the iterable are raised instead of returned. All three calls are counted. A fourth call would raise `StopIteration`.",
    },
    {
      id: "q-autospec",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "With `patch(\"mod.func\", autospec=True)`, calling the mock with arguments the real `func` does not accept raises `TypeError`.",
      answer: true,
      explanation: "autospec copies the real signature, so mismatched calls fail immediately instead of silently passing.",
    },
    {
      id: "q-async-mark",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which setups make pytest actually run `async def test_x(): ...`? (Select all that apply)",
      options: [
        "pytest-asyncio installed and the test marked `@pytest.mark.asyncio`",
        "pytest-asyncio installed with `asyncio_mode = \"auto\"` in the config",
        "AnyIO installed and the test marked `@pytest.mark.anyio`",
        "Plain pytest with no plugin",
      ],
      answers: [0, 1, 2],
      explanation: "pytest needs a plugin to drive coroutine tests; pytest-asyncio (marked or auto mode) and the AnyIO plugin both do. Plain pytest does not await them.",
    },
    {
      id: "q-branch-coverage",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "A function has `if discount: price *= 0.9` and every test passes a non-zero discount. Line coverage is 100%. What does branch coverage add?",
      options: [
        "Nothing, line coverage already covers it",
        "It reports that the path where the `if` condition is false was never taken",
        "It counts how many times each line ran",
        "It measures assertion strength",
      ],
      answer: 1,
      explanation: "Branch coverage tracks transitions between lines, so it detects the untested \"skip the if\" path even when every line executed.",
    },
    {
      id: "q-ci-locked",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete the CI step that installs exactly the dependencies in `uv.lock` and fails if the lockfile is out of date: `uv sync --______`",
      accepted: ["locked"],
      explanation: "`uv sync --locked` errors if `uv.lock` does not match `pyproject.toml`, guaranteeing CI tests the same versions developers committed.",
    },
  ],

  recap: [
    "`monkeypatch` temporarily replaces attributes, env vars and dict items and restores them at teardown.",
    "`Mock`/`MagicMock`/`AsyncMock` record calls; `return_value` and `side_effect` (exception, iterable, function) control behaviour; patch where the name is looked up and use `autospec=True`.",
    "Prefer fakes injected through Protocol-typed parameters for your own code; mock at system boundaries and assert on outcomes.",
    "Async tests need pytest-asyncio or the AnyIO plugin; Hypothesis generates and shrinks inputs to check properties.",
    "Use branch coverage to find gaps, and gate pull requests on `ruff check`, `ruff format --check` and pytest in CI with `uv sync --locked`.",
  ],

  flashcards: [
    { id: "fc-patch-where", kind: "concept", front: "Rule for choosing a `patch` target", back: "Patch where the name is *looked up* (the module that uses it), not where it is defined." },
    { id: "fc-side-effect", kind: "syntax", front: "Three kinds of `side_effect`", back: "An exception (raised), an iterable (one result per call), or a function (called with the same args, its result returned)." },
    { id: "fc-fake", kind: "definition", front: "Fake (test double)", back: "A lightweight working implementation (in-memory repo, fake outbox) used instead of the real dependency; tests assert on its state." },
    { id: "fc-hypothesis", kind: "interview", front: "What does Hypothesis do when a property fails?", back: "Shrinks the input to a minimal falsifying example and stores it in `.hypothesis/` to replay first next run." },
    { id: "fc-unspecced-mock", kind: "mistake", front: "Danger of a bare `Mock()` for a real function", back: "It accepts any args and attributes, so tests keep passing after the real API changes. Use `autospec=True` / `create_autospec`." },
  ],

  references: [
    { label: "Python docs: unittest.mock", url: "https://docs.python.org/3/library/unittest.mock.html" },
    { label: "Python docs: unittest.mock, where to patch", url: "https://docs.python.org/3/library/unittest.mock.html#where-to-patch" },
    { label: "pytest: How to monkeypatch/mock modules and environments", url: "https://docs.pytest.org/en/stable/how-to/monkeypatch.html" },
    { label: "Hypothesis documentation", url: "https://hypothesis.readthedocs.io/en/latest/" },
    { label: "pytest-asyncio documentation", url: "https://pytest-asyncio.readthedocs.io/en/latest/" },
    { label: "coverage.py: Branch coverage", url: "https://coverage.readthedocs.io/en/latest/branch.html" },
    { label: "Ruff documentation", url: "https://docs.astral.sh/ruff/" },
    { label: "uv: Using uv in GitHub Actions", url: "https://docs.astral.sh/uv/guides/integration/github/" },
  ],
};

export default mockingAndTestStrategy;
