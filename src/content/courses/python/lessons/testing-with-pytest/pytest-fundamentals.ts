import type { Lesson } from "@/types/content";

const pytestFundamentals: Lesson = {
  slug: "pytest-fundamentals",
  title: "pytest Fundamentals: Discovery, Assertions, Fixtures and Parametrize",
  level: "intermediate",
  minutes: 50,
  summary: "Write and run tests with pytest 8: discovery rules, plain assert with assertion rewriting, pytest.raises and approx, fixtures with scopes and teardown, conftest.py, parametrize, marks and the CLI flags you use every day.",
  objectives: [
    "Install pytest as a development dependency and run it from the project root",
    "Explain how pytest discovers test files, functions and classes",
    "Write clear assertions, including for exceptions and floating-point results",
    "Build reusable fixtures with the right scope and teardown, shared via conftest.py",
    "Use parametrize and marks to cover many cases without duplicated code",
  ],
  keyConcepts: ["Test discovery", "Assertion rewriting", "pytest.raises", "pytest.approx", "Fixtures", "Fixture scope", "conftest.py", "tmp_path / capsys / monkeypatch", "parametrize", "Marks (skip, skipif, xfail)"],

  what: `**pytest** is the de facto testing framework for Python. A test is just a function whose name starts with \`test_\`, in a file named \`test_*.py\` (or \`*_test.py\`), that uses a plain \`assert\` statement. pytest finds those functions, runs each one in isolation, and reports which passed and which failed, showing the values involved in every failing assertion.

On top of that minimal core it adds **fixtures** (reusable, dependency-injected setup and teardown), **parametrization** (one test function, many input cases), **marks** (skip, expected failure, custom categories) and a large plugin ecosystem (coverage, async, property-based testing, parallel runs). The standard library's \`unittest\` still exists, and pytest runs \`unittest\` test cases too, but new projects almost always write pytest-style tests.`,

  why: `Python is dynamically typed: a typo in an attribute name, a wrong argument order or a \`None\` where a value was expected is only discovered when that line actually runs. Automated tests are how Python teams make those lines run *before* users do, and how they refactor with confidence months later.

pytest matters because it lowers the cost of writing each test. No classes to inherit, no \`self.assertEqual\` vocabulary, readable failure messages and fixtures that remove copy-pasted setup. Cheap tests get written; expensive tests do not. In production codebases (Django, FastAPI, pandas, the major AI SDKs) pytest is the runner CI uses to decide whether a change can ship.`,

  how: `Running \`pytest\` does four things:

1. **Configuration and rootdir.** It finds the project root (the directory with \`pyproject.toml\`, \`pytest.ini\` or similar) and reads \`[tool.pytest.ini_options]\`.
2. **Collection.** It walks \`testpaths\` (or the current directory), imports every \`test_*.py\` module, and collects \`test_*\` functions and \`test_*\` methods of \`Test*\` classes (without an \`__init__\`). \`conftest.py\` files are imported first so their fixtures and hooks are available.
3. **Execution.** For each test item it resolves the fixtures named in the function's parameters, runs their setup, calls the test, then runs teardown in reverse order. An \`AssertionError\` or any other exception marks the test as failed; the run continues with the next test.
4. **Reporting.** It prints one character per test (\`.\` pass, \`F\` fail, \`E\` error in a fixture, \`s\` skip, \`x\` xfail), then detailed failure sections and a summary line.

The readable failure output comes from **assertion rewriting**: when pytest imports a test module it rewrites the \`assert\` statements in its AST so the intermediate values are recorded, and the report can say \`assert 90.0 == 91\` with \`where 90.0 = apply_discount(100, 10)\`.`,

  subtopics: [
    {
      title: "Installing pytest and project layout",
      body: `Tests need pytest but your users do not, so install it as a **development dependency**. With uv (see the Getting Started module): \`uv add --dev pytest\` records it in the \`[dependency-groups] dev\` table of \`pyproject.toml\` and the lockfile; \`uv run pytest\` runs it inside the project environment. With plain pip: \`python -m pip install pytest\` inside an activated venv.

A common layout keeps source in \`src/<package>/\` and tests in a top-level \`tests/\` directory that mirrors it (\`tests/test_pricing.py\` tests \`src/shop/pricing.py\`). Configure pytest once in \`pyproject.toml\`.`,
      code: {
        language: "bash",
        code: `uv add --dev pytest          # adds pytest to [dependency-groups] dev
uv run pytest                # run the whole suite
uv run pytest tests/test_pricing.py::test_bulk_discount   # one test by node id`,
      },
    },
    {
      title: "Discovery rules and assertion rewriting",
      body: `By default pytest collects files matching \`test_*.py\` or \`*_test.py\`, functions named \`test*\` at module level, and \`test*\` methods inside classes named \`Test*\` that have **no \`__init__\`**. A class is only a grouping device: pytest creates a fresh instance for every test method, so state set in one method is never visible in another.

Use plain \`assert expr\`. Because pytest rewrites asserts in test modules (and in \`conftest.py\` and registered plugins), comparisons of lists, dicts, sets and long strings produce a diff showing exactly what differs. Asserts in your application modules are *not* rewritten, and they are stripped entirely under \`python -O\`, so never use \`assert\` for input validation in production code.`,
    },
    {
      title: "Checking exceptions and floats: pytest.raises and pytest.approx",
      body: `\`with pytest.raises(ValueError, match=r"must be positive"):\` passes only if the block raises that exception type (or a subclass) and \`str(exc)\` matches the regular expression via \`re.search\`. Use \`as excinfo\` to inspect \`excinfo.value\` afterwards. If nothing is raised, the test fails with \`DID NOT RAISE\`.

Floating-point results are rarely exact (\`0.1 + 0.2 == 0.3\` is False). \`pytest.approx\` compares with a relative tolerance of 1e-6 by default and works on numbers, sequences and dict values: \`assert total == pytest.approx(0.3)\`. Use \`rel=\` or \`abs=\` to tighten or loosen it.`,
      code: {
        language: "python",
        code: `import pytest

def test_rejects_negative_quantity():
    with pytest.raises(ValueError, match="quantity must be positive") as excinfo:
        make_line_item("SKU-1", quantity=-2)
    assert excinfo.value.args[0] == "quantity must be positive, got -2"

def test_average_price():
    assert average([0.1, 0.2]) == pytest.approx(0.15)`,
      },
    },
    {
      title: "Fixtures: dependency-injected setup and teardown",
      body: `A **fixture** is a function decorated with \`@pytest.fixture\`. A test (or another fixture) requests it simply by naming it as a parameter; pytest calls the fixture and passes the result in. Code after a \`yield\` in the fixture is **teardown** and runs even if the test failed.

The **scope** controls how often it is created: \`function\` (default, fresh per test), \`class\`, \`module\`, \`package\` or \`session\` (once per run). Expensive, read-only resources such as a database engine can be session-scoped; anything a test mutates should stay function-scoped so tests stay independent. Fixtures placed in a \`conftest.py\` are available to every test in that directory and below without importing.

Useful built-ins: \`tmp_path\` (a fresh \`pathlib.Path\` directory per test), \`capsys\` (captured stdout/stderr via \`capsys.readouterr()\`), \`monkeypatch\` (temporarily set attributes, environment variables or dict items, undone after the test; covered in depth in the next lesson), and \`request\` (information about the requesting test).`,
      code: {
        language: "python",
        filename: "tests/conftest.py",
        code: `import sqlite3
import pytest

@pytest.fixture
def db():
    conn = sqlite3.connect(":memory:")
    conn.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT UNIQUE)")
    yield conn          # the test runs here
    conn.close()        # teardown, runs even if the test failed`,
      },
    },
    {
      title: "parametrize, marks and everyday CLI flags",
      body: `\`@pytest.mark.parametrize("arg1,arg2", [(...), (...)])\` generates one test per tuple, each reported separately (\`test_slug[Hello World-hello-world]\`). Pass \`ids=[...]\` or wrap cases in \`pytest.param(..., id="unicode")\` for readable names, and \`marks=\` on a single case.

Built-in marks: \`@pytest.mark.skip(reason=...)\`, \`@pytest.mark.skipif(sys.platform == "win32", reason=...)\` and \`@pytest.mark.xfail(reason=..., strict=True)\` for a known bug (with \`strict=True\`, an unexpected pass fails the run, reminding you to remove the mark). Custom marks such as \`slow\` or \`integration\` must be registered in \`markers\` in the config, and \`--strict-markers\` turns typos into errors. Select with \`-m "not slow"\`.

Flags you use daily: \`-q\` quieter, \`-v\` one line per test, \`-x\` stop at the first failure, \`-k "discount and not bulk"\` select by name expression, \`--lf\` re-run only the last failures, \`--ff\` failures first, \`-s\` disable output capture, \`--pdb\` drop into the debugger on failure.`,
      code: {
        language: "text",
        filename: "pyproject.toml",
        code: `[tool.pytest.ini_options]
testpaths = ["tests"]
addopts = "-ra --strict-markers"
markers = [
    "slow: tests that take more than a second",
    "integration: tests that need external services",
]`,
      },
    },
  ],

  syntax: {
    body: "The core pytest vocabulary in one file:",
    code: {
      language: "python",
      filename: "tests/test_example.py",
      code: `import pytest

@pytest.fixture(scope="function")          # function | class | module | package | session
def cart():
    c = Cart()
    yield c                                # value injected into tests
    c.clear()                              # teardown

def test_add(cart):                        # request a fixture by parameter name
    cart.add("apple", 2)
    assert cart.count() == 2               # plain assert, rewritten by pytest

def test_error():
    with pytest.raises(KeyError, match="pear"):
        Cart().remove("pear")

@pytest.mark.parametrize(
    ("price", "qty", "expected"),
    [(10, 1, 10), (10, 3, 30), pytest.param(0, 5, 0, id="free")],
)
def test_total(price, qty, expected):
    assert price * qty == expected

@pytest.mark.skipif(sys.platform == "win32", reason="POSIX paths only")
def test_posix(): ...

@pytest.mark.xfail(reason="bug #42", strict=True)
def test_known_bug(): ...`,
    },
  },

  examples: [
    {
      id: "first-test-and-failure-output",
      title: "A first test file and how to read pytest's report",
      level: "basic",
      language: "python",
      filename: "tests/test_pricing.py",
      code: `# src/shop/pricing.py
def apply_discount(price: float, percent: float) -> float:
    return price * (1 - percent / 100)


# tests/test_pricing.py
from shop.pricing import apply_discount

def test_no_discount():
    assert apply_discount(100, 0) == 100

def test_half_price():
    assert apply_discount(80, 50) == 40

def test_bulk_discount():
    assert apply_discount(100, 10) == 91      # wrong expectation on purpose`,
      expectedOutput: `$ uv run pytest
============================= test session starts ==============================
platform darwin -- Python 3.13.1, pytest-8.3.4, pluggy-1.5.0
rootdir: /home/dev/shop
configfile: pyproject.toml
collected 3 items

tests/test_pricing.py ..F                                                [100%]

=================================== FAILURES ===================================
______________________________ test_bulk_discount ______________________________

    def test_bulk_discount():
>       assert apply_discount(100, 10) == 91
E       assert 90.0 == 91
E        +  where 90.0 = apply_discount(100, 10)

tests/test_pricing.py:10: AssertionError
=========================== short test summary info ============================
FAILED tests/test_pricing.py::test_bulk_discount - assert 90.0 == 91
========================= 1 failed, 2 passed in 0.02s ==========================`,
      explanation: "The progress line `..F` shows two passes and one failure. The failure section points at the exact line (`>`), shows the compared values (`90.0 == 91`) and, thanks to assertion rewriting, *where* `90.0` came from. The final line is what CI shows; the exit code is 1 when any test fails, 0 when all pass. (Exact version numbers and timings will differ on your machine.)",
    },
    {
      id: "raises-and-approx",
      title: "Testing errors and floating-point results",
      level: "basic",
      language: "python",
      code: `import pytest

def split_bill(total: float, people: int) -> float:
    if people <= 0:
        raise ValueError(f"people must be positive, got {people}")
    return round(total / people, 2)

def test_split_evenly():
    assert split_bill(100, 4) == 25.0

def test_split_rounding():
    assert split_bill(10, 3) == pytest.approx(3.33)

def test_zero_people():
    with pytest.raises(ValueError, match=r"positive, got 0$"):
        split_bill(50, 0)

def test_exact_float_comparison_is_fragile():
    assert 0.1 + 0.2 != 0.3                       # passes: floats are binary
    assert 0.1 + 0.2 == pytest.approx(0.3)        # passes: compared with tolerance`,
      expectedOutput: `$ uv run pytest -q tests/test_split.py
....                                                                     [100%]
4 passed in 0.01s`,
      explanation: "`match` is a regular expression applied with `re.search` to `str(exc)`, so anchor it (`$`) or escape special characters (`re.escape`) when the message contains dots or brackets. `pytest.approx` uses a relative tolerance of 1e-6, which is what you want for computed floats.",
    },
    {
      id: "fixtures-scope-teardown",
      title: "Fixtures with yield teardown, scope and composition",
      level: "intermediate",
      language: "python",
      code: `# tests/conftest.py
import pytest

@pytest.fixture(scope="session")
def settings():
    print("\\n[setup settings]")
    return {"currency": "EUR", "vat": 0.2}

@pytest.fixture
def cart(settings):                      # fixtures can request other fixtures
    print("[setup cart]")
    items = []
    yield {"items": items, "currency": settings["currency"]}
    print("[teardown cart]", len(items), "items")

# tests/test_cart.py
def test_add_item(cart):
    cart["items"].append("book")
    assert cart["items"] == ["book"]

def test_cart_starts_empty(cart):
    assert cart["items"] == []           # fresh cart: function scope
    assert cart["currency"] == "EUR"`,
      expectedOutput: `$ uv run pytest -s -q tests/test_cart.py

[setup settings]
[setup cart]
.[teardown cart] 1 items
[setup cart]
.[teardown cart] 0 items

2 passed in 0.01s`,
      explanation: "`-s` disables output capture so the prints are visible. The session-scoped `settings` fixture is created once; the function-scoped `cart` is created and torn down around each test, so the second test sees an empty list even though the first appended to its own. Teardown after `yield` runs after the test's assertion, and would also run if it failed.",
    },
    {
      id: "builtin-fixtures",
      title: "tmp_path and capsys: testing a CLI-style function",
      level: "intermediate",
      language: "python",
      code: `from pathlib import Path

def count_lines(path: Path) -> None:
    n = sum(1 for _ in path.open(encoding="utf-8"))
    print(f"{path.name}: {n} lines")

def test_count_lines(tmp_path, capsys):
    data = tmp_path / "notes.txt"
    data.write_text("a\\nb\\nc\\n", encoding="utf-8")

    count_lines(data)

    captured = capsys.readouterr()
    assert captured.out == "notes.txt: 3 lines\\n"
    assert captured.err == ""`,
      expectedOutput: `$ uv run pytest -q tests/test_count.py
.                                                                        [100%]
1 passed in 0.01s`,
      explanation: "`tmp_path` is a unique, empty directory per test (pytest keeps the last few runs' directories under the system temp folder for debugging), so tests never touch real files or each other. `capsys.readouterr()` returns everything printed so far as `out`/`err` strings and resets the buffer.",
    },
    {
      id: "parametrize-and-marks",
      title: "Real-world: a parametrized table of cases with ids and marks",
      level: "real-world",
      language: "python",
      code: `import sys
import pytest
from shop.text import slugify

@pytest.mark.parametrize(
    ("title", "expected"),
    [
        ("Hello World", "hello-world"),
        ("  trim  me ", "trim-me"),
        ("Already-slugged", "already-slugged"),
        pytest.param("Crème Brûlée", "creme-brulee", id="accents"),
        pytest.param("", "", id="empty"),
        pytest.param("emoji 🚀", "emoji", id="emoji",
                     marks=pytest.mark.xfail(reason="emoji not stripped yet", strict=True)),
    ],
)
def test_slugify(title, expected):
    assert slugify(title) == expected

@pytest.mark.slow
@pytest.mark.skipif(sys.platform == "win32", reason="uses fork-based workers")
def test_slugify_large_corpus():
    words = ["Word"] * 1_000_000
    assert slugify(" ".join(words)).count("-") == 999_999`,
      expectedOutput: `$ uv run pytest -v -m "not slow" tests/test_text.py
tests/test_text.py::test_slugify[Hello World-hello-world] PASSED          [ 16%]
tests/test_text.py::test_slugify[  trim  me -trim-me] PASSED              [ 33%]
tests/test_text.py::test_slugify[Already-slugged-already-slugged] PASSED  [ 50%]
tests/test_text.py::test_slugify[accents] PASSED                          [ 66%]
tests/test_text.py::test_slugify[empty] PASSED                            [ 83%]
tests/test_text.py::test_slugify[emoji] XFAIL (emoji not stripped yet)    [100%]

================== 5 passed, 1 deselected, 1 xfailed in 0.03s ==================`,
      explanation: "Each tuple becomes its own test with its own id, so a failure names the exact case. `pytest.param` gives readable ids and per-case marks. `-m \"not slow\"` deselects the slow test (the `slow` marker must be registered in `pyproject.toml`). With `strict=True`, fixing the emoji bug makes the xfail case *fail* as XPASS(strict), forcing you to remove the stale mark.",
    },
  ],

  internals: `### Collection and assertion rewriting

pytest installs an **import hook** (a meta path finder) for test modules and \`conftest.py\` files. When such a module is imported, the hook parses the source into an AST, replaces each \`assert\` with code that saves every sub-expression in temporary variables, and on failure builds the explanatory message from them. The rewritten bytecode is cached in \`__pycache__\` with a pytest-specific tag, which is why helper modules imported by tests do not get rich messages unless registered with \`pytest.register_assert_rewrite\`.

### Fixture resolution

Each test item has a list of fixture names taken from its signature (via \`inspect.signature\`). pytest builds a dependency graph, looks fixtures up from the closest scope outward (test module, then each \`conftest.py\` from the test's directory up to the rootdir, then plugins and built-ins), and caches results per scope. A \`yield\` fixture is a generator: pytest calls \`next()\` for setup and \`next()\` again during teardown, finalising in reverse order of setup. A fixture cannot request a fixture with a *narrower* scope (a session fixture cannot use \`tmp_path\`); pytest raises \`ScopeMismatch\`.

### Plugins and hooks

pytest itself is a set of plugins built on **pluggy**. \`conftest.py\` files and installed packages that declare a \`pytest11\` entry point can implement hooks such as \`pytest_collection_modifyitems\` or \`pytest_addoption\`. Parametrize, marks, capture, tmp_path and the terminal reporter are all internal plugins using the same hooks you can use.`,

  mistakes: [
    {
      title: "Tests that depend on each other's state",
      explanation: "Module-level lists or session-scoped mutable fixtures leak state between tests, so results depend on order and running a single test with `-k` behaves differently from running the suite. Give each test fresh data with function-scoped fixtures.",
      wrong: { language: "python", code: `USERS = []\n\ndef test_register():\n    USERS.append("ada")\n    assert len(USERS) == 1\n\ndef test_list_users():\n    assert USERS == ["ada"]   # only passes if test_register ran first` },
      right: { language: "python", code: `@pytest.fixture\ndef users():\n    return ["ada"]\n\ndef test_list_users(users):\n    assert users == ["ada"]` },
    },
    {
      title: "Code after the raising line inside pytest.raises",
      explanation: "The `with pytest.raises` block stops at the first exception, so assertions placed after the raising call inside the block never run, silently. Put follow-up assertions after the block.",
      wrong: { language: "python", code: `with pytest.raises(ValueError):\n    parse_age("-1")\n    assert log.records == []   # never executed` },
      right: { language: "python", code: `with pytest.raises(ValueError):\n    parse_age("-1")\nassert log.records == []` },
    },
    {
      title: "Comparing floats exactly",
      explanation: "Computed floats carry rounding error, so `==` produces flaky or misleading failures such as `assert 0.30000000000000004 == 0.3`.",
      wrong: { language: "python", code: `assert total_with_vat(0.1, 2) == 0.24` },
      right: { language: "python", code: `assert total_with_vat(0.1, 2) == pytest.approx(0.24)` },
    },
    {
      title: "Wrong file or function names, so tests are silently not collected",
      explanation: "A file named `tests/pricing_tests.py` or a function named `check_discount` is not collected by default rules; pytest reports `collected 0 items` or simply runs fewer tests. Likewise a `Test` class with an `__init__` is skipped with a warning.",
      wrong: { language: "python", code: `# tests/pricing_checks.py\ndef check_discount():\n    assert apply_discount(100, 10) == 90` },
      right: { language: "python", code: `# tests/test_pricing.py\ndef test_discount():\n    assert apply_discount(100, 10) == 90` },
    },
  ],

  bestPractices: [
    "Name tests after behaviour (`test_rejects_expired_coupon`) so the failure summary reads like a specification.",
    "Follow Arrange, Act, Assert: set up, perform one action, then assert on its outcome; one behaviour per test.",
    "Keep fixtures function-scoped unless the resource is expensive *and* read-only; prefer composing small fixtures over one giant setup fixture.",
    "Put shared fixtures in the nearest `conftest.py` instead of importing them, and register custom marks with `--strict-markers`.",
    "Use `parametrize` for tables of cases instead of loops inside a test: each case is reported and re-runnable on its own.",
    "Make the suite fast enough to run on every save (`-x --lf` locally) and mark slow or integration tests so they can be selected separately.",
  ],

  interview: [
    {
      question: "How can pytest show the values in a failing plain `assert` when Python's own AssertionError has no message?",
      answer: "pytest installs an import hook that rewrites `assert` statements in test modules and `conftest.py` at import time. The AST is transformed so each sub-expression is stored in a temporary variable, and when the assertion fails pytest formats those values (including diffs for containers and strings) into the message. Modules not imported through the hook, such as your application code, are not rewritten.",
      level: "intermediate",
    },
    {
      question: "What is a fixture scope and how would you choose one?",
      answer: "Scope is how long a fixture's value lives and is shared: function (default), class, module, package or session. Choose the narrowest scope that keeps the suite fast. Mutable state should be function-scoped so tests stay independent; expensive, immutable or idempotent resources (a database engine, a compiled model, a Docker container) can be session-scoped, often combined with a function-scoped fixture that wraps each test in a rolled-back transaction.",
      level: "intermediate",
    },
    {
      question: "When would you use `xfail` rather than `skip`?",
      answer: "`skip` means the test is not meaningful here (wrong platform, missing optional dependency) and it is not run. `xfail` means the test runs and is *expected to fail* because of a known bug or unimplemented feature; it documents the bug in the suite. With `strict=True` an unexpected pass fails the run, so the mark is removed when the bug is fixed.",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "self-check",
      id: "test-password-validator",
      title: "Test a password validator with parametrize and raises",
      difficulty: "easy",
      language: "python",
      prompt: "Given `validate_password(pw: str) -> None`, which raises `ValueError` with messages `\"too short\"` (fewer than 12 characters), `\"needs a digit\"` or `\"needs an uppercase letter\"` and returns `None` for valid passwords, write `tests/test_passwords.py`. Cover valid passwords with one parametrized test and each invalid rule with a second parametrized test that checks the message.",
      starter: `# src/auth/passwords.py
def validate_password(pw: str) -> None:
    if len(pw) < 12:
        raise ValueError("too short")
    if not any(c.isdigit() for c in pw):
        raise ValueError("needs a digit")
    if not any(c.isupper() for c in pw):
        raise ValueError("needs an uppercase letter")


# tests/test_passwords.py
import pytest
from auth.passwords import validate_password

# write your tests here`,
      requirements: [
        "At least 3 valid passwords in one parametrized test",
        "One parametrized test for invalid passwords taking `(password, message)` pairs",
        "Use `pytest.raises(..., match=...)`",
        "Readable ids for the invalid cases",
      ],
      expectedOutput: "6 passed (or more) when run with `uv run pytest -q tests/test_passwords.py`",
      hints: [
        "`@pytest.mark.parametrize(\"pw\", [...])` for the valid case; the test body just calls the function (no exception means pass).",
        "For invalid cases parametrize `(\"pw\", \"message\")` and use `pytest.param(\"Short1\", \"too short\", id=\"short\")`.",
        "`match` is a regex: the messages here contain no special characters, so pass them directly.",
      ],
      checklist: [
        "`pytest -v` lists each valid password and each invalid case as separate tests",
        "Invalid case ids read like `test_invalid[short]`, `test_invalid[no-digit]`, `test_invalid[no-upper]`",
        "Changing the message in `validate_password` makes exactly the matching invalid test fail",
        "Deleting the length check makes the `short` case fail with `DID NOT RAISE`",
      ],
      solution: `import pytest
from auth.passwords import validate_password


@pytest.mark.parametrize(
    "pw",
    ["CorrectHorse42", "Abcdefghijk1", "MANY-symbols-9!"],
)
def test_valid_passwords(pw):
    assert validate_password(pw) is None


@pytest.mark.parametrize(
    ("pw", "message"),
    [
        pytest.param("Short1A", "too short", id="short"),
        pytest.param("NoDigitsHereAtAll", "needs a digit", id="no-digit"),
        pytest.param("lowercase-only-123", "needs an uppercase letter", id="no-upper"),
    ],
)
def test_invalid_passwords(pw, message):
    with pytest.raises(ValueError, match=message):
        validate_password(pw)

# $ uv run pytest -q tests/test_passwords.py
# ......                                                                   [100%]
# 6 passed in 0.01s`,
      explanation: "Parametrize turns each case into an individually reported test, so a regression names the exact rule that broke. The invalid passwords are chosen so that each one violates exactly one rule (\"NoDigitsHereAtAll\" is long and has uppercase), otherwise an earlier check would raise first and the test would assert on the wrong message.",
    },
    {
      kind: "self-check",
      id: "fixture-temp-store",
      title: "Build fixtures for a JSON-file key-value store",
      difficulty: "medium",
      language: "python",
      prompt: "A class `JsonStore(path)` has `get(key, default=None)`, `set(key, value)` (writes the whole file) and `keys()`. Write a `conftest.py` with a `store` fixture that creates the store in `tmp_path`, and a `seeded_store` fixture that builds on `store` and inserts two keys. Then write tests that prove: values persist across a new `JsonStore` instance on the same file, `get` returns the default for missing keys, and `seeded_store` starts fresh in every test.",
      requirements: [
        "`store` uses `tmp_path`, never a fixed path",
        "`seeded_store` requests `store` instead of duplicating setup",
        "A test mutates `seeded_store` and a later test proves the mutation did not leak",
        "Persistence test reopens the file with a new instance",
      ],
      hints: [
        "Fixtures request other fixtures by parameter name: `def seeded_store(store):`.",
        "Return the store from `store`; you also need its path to reopen it: expose it as `store.path`.",
        "Two tests in the same module that both use `seeded_store` prove isolation: one deletes or overwrites a key, the other asserts the original value.",
      ],
      checklist: [
        "No test writes outside `tmp_path` (check with `git status` after running)",
        "Running only the second isolation test with `-k` and running the whole file both pass",
        "The persistence test constructs a second `JsonStore` on `store.path` and reads the value back",
        "Fixtures live in `tests/conftest.py` and are not imported by the test module",
      ],
      solution: `# src/kv/store.py
import json
from pathlib import Path


class JsonStore:
    def __init__(self, path: Path):
        self.path = path
        self._data = json.loads(path.read_text("utf-8")) if path.exists() else {}

    def get(self, key, default=None):
        return self._data.get(key, default)

    def set(self, key, value):
        self._data[key] = value
        self.path.write_text(json.dumps(self._data), encoding="utf-8")

    def keys(self):
        return sorted(self._data)


# tests/conftest.py
import pytest
from kv.store import JsonStore


@pytest.fixture
def store(tmp_path):
    return JsonStore(tmp_path / "data.json")


@pytest.fixture
def seeded_store(store):
    store.set("user:1", {"name": "Ada"})
    store.set("user:2", {"name": "Linus"})
    return store


# tests/test_store.py
from kv.store import JsonStore


def test_values_persist_across_instances(store):
    store.set("theme", "dark")
    reopened = JsonStore(store.path)
    assert reopened.get("theme") == "dark"


def test_missing_key_returns_default(store):
    assert store.get("nope") is None
    assert store.get("nope", 0) == 0


def test_overwrite_in_one_test(seeded_store):
    seeded_store.set("user:1", {"name": "Grace"})
    assert seeded_store.get("user:1") == {"name": "Grace"}


def test_seeded_store_is_fresh(seeded_store):
    assert seeded_store.keys() == ["user:1", "user:2"]
    assert seeded_store.get("user:1") == {"name": "Ada"}

# $ uv run pytest -q
# ....                                                                     [100%]
# 4 passed in 0.02s`,
      explanation: "Because both fixtures are function-scoped and `tmp_path` is unique per test, every test gets its own file, so the overwrite in one test can never affect another. Composing `seeded_store` from `store` keeps setup in one place: if the constructor changes, only `store` needs updating.",
    },
  ],

  quiz: [
    {
      id: "q-discovery",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "With default settings, which of these are collected as tests? (Select all that apply)",
      options: [
        "`def test_total():` in `tests/test_cart.py`",
        "`def check_total():` in `tests/test_cart.py`",
        "`def test_total(self):` in `class TestCart:` (no `__init__`)",
        "`def test_total():` in `tests/cart_checks.py`",
      ],
      answers: [0, 2],
      explanation: "Files must match `test_*.py` or `*_test.py`, functions must start with `test`, and methods are collected from `Test*` classes without an `__init__`.",
      optionNotes: [null, "The function name must start with `test`.", null, "The file name does not match `test_*.py` or `*_test.py`."],
    },
    {
      id: "q-fixture-order",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is printed (with `-s`) when this single test runs?",
      code: { language: "python", code: `@pytest.fixture\ndef res():\n    print("A")\n    yield 1\n    print("C")\n\ndef test_it(res):\n    print("B")\n    assert res == 2` },
      options: ["A B", "A B C", "A C B", "B only, because the test failed"],
      answer: 1,
      explanation: "Setup runs before the test (A), the test prints B and then fails its assertion, and teardown after `yield` still runs (C). Teardown is guaranteed regardless of the test outcome.",
    },
    {
      id: "q-approx",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`assert 0.1 + 0.2 == pytest.approx(0.3)` passes.",
      answer: true,
      explanation: "`approx` compares within a relative tolerance (1e-6 by default), absorbing binary floating-point rounding error.",
    },
    {
      id: "q-scope-mismatch",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "Why does this fail with `ScopeMismatch`?",
      code: { language: "python", code: `@pytest.fixture(scope="session")\ndef cache_dir(tmp_path):\n    return tmp_path / "cache"` },
      options: [
        "`tmp_path` cannot be used in fixtures",
        "A session-scoped fixture cannot depend on the function-scoped `tmp_path`",
        "Fixtures must yield, not return",
        "`scope` must be `\"global\"` for this",
      ],
      answer: 1,
      explanation: "A wider-scoped fixture would outlive the narrower fixture it depends on. Use the session-scoped `tmp_path_factory` instead: `tmp_path_factory.mktemp(\"cache\")`.",
    },
    {
      id: "q-lf-flag",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which pytest flag re-runs only the tests that failed in the previous run? (include the dashes)",
      accepted: ["--lf", "--last-failed"],
      explanation: "`--lf` / `--last-failed` reads the failures recorded in `.pytest_cache`. `--ff` runs them first and then the rest.",
    },
    {
      id: "q-xfail-strict",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A test is marked `@pytest.mark.xfail(reason=\"bug 42\", strict=True)`. A teammate fixes bug 42. What happens on the next run?",
      options: [
        "The test is reported as XPASS and the run still succeeds",
        "The test is reported as failed (XPASS(strict)), prompting removal of the mark",
        "The test is skipped",
        "pytest removes the mark automatically",
      ],
      answer: 1,
      explanation: "With `strict=True` an unexpected pass is treated as a failure, so stale xfail marks cannot linger and hide future regressions.",
    },
  ],

  recap: [
    "Install pytest as a dev dependency (`uv add --dev pytest`) and configure it in `[tool.pytest.ini_options]`.",
    "pytest collects `test_*.py` files, `test*` functions and `Test*` classes; plain `assert` gives rich messages via assertion rewriting.",
    "`pytest.raises(..., match=)` checks exceptions; `pytest.approx` compares floats with tolerance.",
    "Fixtures are injected by parameter name, can yield for teardown, have scopes, and are shared through `conftest.py`.",
    "`parametrize` turns tables of cases into separate tests; marks (skip, skipif, xfail, custom) and flags (`-x`, `-k`, `-m`, `--lf`, `-v`, `-q`) control what runs.",
  ],

  flashcards: [
    { id: "fc-discovery", kind: "definition", front: "Default pytest discovery rules", back: "Files `test_*.py` / `*_test.py`; functions `test*`; methods `test*` in classes `Test*` without `__init__`." },
    { id: "fc-yield-fixture", kind: "syntax", front: "Fixture with teardown", back: "`@pytest.fixture` + `def f(): r = setup(); yield r; cleanup(r)`; code after `yield` runs after the test, even on failure." },
    { id: "fc-raises", kind: "syntax", front: "Assert that code raises ValueError with a message", back: "`with pytest.raises(ValueError, match=r\"regex\"):` then the call; inspect `excinfo.value` via `as excinfo`." },
    { id: "fc-conftest", kind: "concept", front: "What is `conftest.py` for?", back: "Directory-scoped fixtures and hooks, auto-loaded by pytest for tests in that directory and below; never imported directly." },
    { id: "fc-float-eq", kind: "mistake", front: "Why does `assert calc() == 0.3` fail for `0.1 + 0.2`?", back: "Binary floats are inexact; compare with `pytest.approx(0.3)`." },
  ],

  references: [
    { label: "pytest documentation", url: "https://docs.pytest.org/en/stable/" },
    { label: "pytest: How to use fixtures", url: "https://docs.pytest.org/en/stable/how-to/fixtures.html" },
    { label: "pytest: Parametrizing tests", url: "https://docs.pytest.org/en/stable/how-to/parametrize.html" },
    { label: "pytest: Assertion rewriting", url: "https://docs.pytest.org/en/stable/how-to/assert.html" },
    { label: "uv: Managing dependencies (development groups)", url: "https://docs.astral.sh/uv/concepts/projects/dependencies/" },
  ],
};

export default pytestFundamentals;
