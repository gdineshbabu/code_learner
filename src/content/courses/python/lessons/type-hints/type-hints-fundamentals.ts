import type { Lesson } from "@/types/content";

const typeHintsFundamentals: Lesson = {
  slug: "type-hints-fundamentals",
  title: "Type Hint Fundamentals: Annotations, Unions, Literal and Static Checkers",
  level: "intermediate",
  minutes: 45,
  summary: "Annotate variables, functions and classes with modern Python 3.13 syntax, understand that hints are metadata rather than runtime checks, and run mypy or pyright to catch bugs before the code runs.",
  objectives: [
    "Explain what annotations are, where Python stores them and why they are not enforced at runtime",
    "Annotate functions and collections with built-in generics, `X | None`, `Callable`, `Literal`, `Final` and `ClassVar`",
    "Choose correctly between `Any` and `object`",
    "Declare type aliases with the `type` statement (3.12+)",
    "Run mypy and pyright, read their errors, use `reveal_type` and adopt strict mode gradually",
    "Type code that depends on third-party libraries (inline types, `py.typed`, `types-*` stub packages)",
  ],
  keyConcepts: ["Annotations", "__annotations__", "Gradual typing", "Built-in generics", "X | None", "Any vs object", "Callable", "Literal", "Final", "ClassVar", "type statement", "mypy", "pyright", "reveal_type", "py.typed", "Stub packages"],

  what: `**Type hints** (annotations) are optional notes in the source that say what kind of value a variable, parameter, return value or attribute is expected to hold: \`def greet(name: str) -> str\`. Python itself does almost nothing with them: it evaluates and stores them in an \`__annotations__\` dictionary and moves on. They are **not enforced at runtime**.

The value comes from **static type checkers** such as **mypy** and **pyright** (pyright also powers Pylance in VS Code). They read your annotations without running the program and report mismatches: passing an \`int\` where a \`str\` is expected, forgetting that a value can be \`None\`, calling a method that does not exist. Editors use the same information for autocompletion, go-to-definition and safe renames.`,

  why: `Dynamic typing makes Python quick to write, but in a codebase of tens of thousands of lines nobody remembers what every function returns. Bugs like "\`'NoneType' object has no attribute 'strip'\`" reach production because the one code path that returns \`None\` was never exercised by tests.

Type hints turn those runtime surprises into editor squiggles and CI failures. They also act as documentation that cannot silently drift out of date, because the checker verifies it on every commit. Modern Python libraries (FastAPI, Pydantic, SQLAlchemy 2.0, the OpenAI and Anthropic SDKs) are built around annotations, so reading and writing them is now a core Python skill, not an optional extra.`,

  how: `When Python executes \`def f(x: int) -> str:\`, it evaluates the annotation expressions and stores them in \`f.__annotations__\` as \`{'x': int, 'return': str}\`. For module-level and class-level variables (\`count: int = 0\`), they go into the module's or class's \`__annotations__\`. Annotations on local variables inside functions are not evaluated or stored at all. Nothing ever checks values against them.

A static checker parses your files, builds a model of every module, infers types for unannotated expressions, and checks each assignment, call and return against the declared types. Python typing is **gradual**: unannotated code is treated as \`Any\` and is not checked, so you can add hints one module at a time. Strict modes (\`mypy --strict\`, pyright's \`strict\`) remove that escape hatch by requiring annotations everywhere.

Evaluation timing is changing: in Python 3.13, annotations are evaluated eagerly when the \`def\` or \`class\` runs, unless you write \`from __future__ import annotations\`, which stores them as unevaluated strings. Python 3.14 makes annotations lazily evaluated by default (PEP 649 / PEP 749), so forward references "just work" without quotes.`,

  subtopics: [
    {
      title: "Annotations are metadata, not runtime checks",
      body: `Python evaluates annotations and stores them, but never validates values against them. A function annotated to take \`int\` happily accepts a string at runtime. \`typing.get_type_hints(obj)\` returns the resolved hints (evaluating any string annotations), which is how libraries like Pydantic, dataclasses and FastAPI *choose* to use annotations at runtime.

In 3.13, a forward reference (a class used before it is defined) must be quoted (\`"Node"\`) or covered by \`from __future__ import annotations\`. From 3.14, annotations are evaluated lazily by default, so neither is needed for new code that targets 3.14+.`,
      code: {
        language: "python",
        code: `def double(n: int) -> int:
    return n * 2

print(double.__annotations__)   # {'n': <class 'int'>, 'return': <class 'int'>}
print(double("ab"))             # abab   (no runtime error: hints are not enforced)

class Node:
    def __init__(self, value: int, next: "Node | None" = None) -> None:
        self.value = value
        self.next = next`,
      },
    },
    {
      title: "Built-in generics, unions and Optional",
      body: `Since Python 3.9 you parameterise the built-in collections directly: \`list[int]\`, \`dict[str, float]\`, \`set[str]\`, \`tuple[int, str]\` (exactly two items) and \`tuple[int, ...]\` (any length). The old \`typing.List\`, \`typing.Dict\` aliases are deprecated. For parameters, prefer the abstract types from \`collections.abc\` (\`Iterable[str]\`, \`Sequence[int]\`, \`Mapping[str, int]\`) so callers can pass any compatible container; return concrete types.

Since 3.10, \`int | str\` means "either" and \`str | None\` means "a string or None". \`Optional[str]\` is the older spelling of exactly the same type. Note that *Optional* is about the value possibly being \`None\`, not about the parameter having a default.`,
      code: {
        language: "python",
        code: `from collections.abc import Iterable, Mapping

def total(prices: Iterable[float]) -> float:
    return sum(prices)

def find_user(users: Mapping[int, str], user_id: int) -> str | None:
    return users.get(user_id)

name = find_user({1: "ada"}, 2)
print(name.upper())   # mypy: Item "None" of "str | None" has no attribute "upper"  [union-attr]
if name is not None:
    print(name.upper())   # OK: narrowed to str inside this branch`,
      },
    },
    {
      title: "Any vs object, Callable, Literal, Final and ClassVar",
      body: `- **\`Any\`** switches checking off: every operation on it is allowed and it is compatible with every type in both directions. Use it sparingly, at boundaries you cannot describe yet.
- **\`object\`** is the top type: anything can be passed in, but you can only do things every object supports. Use it when you genuinely accept anything and only pass it along or print it.
- **\`Callable[[int, str], bool]\`** (from \`collections.abc\`) describes a function taking an \`int\` and a \`str\` and returning \`bool\`; \`Callable[..., T]\` accepts any arguments.
- **\`Literal["r", "w"]\`** restricts a value to specific constants, perfect for mode strings and flags.
- **\`Final\`** marks a name that must not be reassigned (a checker-enforced constant).
- **\`ClassVar[int]\`** marks a class-level attribute shared by all instances, as opposed to a per-instance attribute; dataclasses exclude \`ClassVar\` fields from \`__init__\`.`,
      code: {
        language: "python",
        code: `from collections.abc import Callable
from typing import Any, ClassVar, Final, Literal

MAX_RETRIES: Final = 3

def apply(f: Callable[[int], int], x: int) -> int:
    return f(x)

def open_file(path: str, mode: Literal["r", "w"]) -> None: ...

def log_any(value: object) -> None:
    print(repr(value))          # fine: every object has a repr
    # value.upper()             # mypy: "object" has no attribute "upper"

def loose(value: Any) -> None:
    value.upper()               # not checked at all

class Counter:
    instances: ClassVar[int] = 0   # shared across instances
    count: int                     # per-instance attribute`,
      },
    },
    {
      title: "Type aliases and the type statement",
      body: `A type alias gives a long type a meaningful name. Since Python 3.12 the **\`type\` statement** is the preferred syntax: \`type Json = dict[str, "Json"] | list["Json"] | str | int | float | bool | None\`. Its value is evaluated lazily, so aliases may refer to themselves or to classes defined later without quotes, and it creates a \`typing.TypeAliasType\` object at runtime (\`Json.__value__\` holds the evaluated type).

Before 3.12 you wrote \`Vector: TypeAlias = list[float]\` (\`TypeAlias\` from \`typing\`, 3.10+) or a plain assignment \`Vector = list[float]\`. Both still work, but the \`TypeAlias\` annotation is deprecated in favour of the \`type\` statement.`,
      code: {
        language: "python",
        code: `type Vector = list[float]
type Json = dict[str, Json] | list[Json] | str | int | float | bool | None

def scale(v: Vector, k: float) -> Vector:
    return [x * k for x in v]

print(scale([1.0, 2.0], 3))   # [3.0, 6.0]
print(Vector.__value__)       # list[float]`,
      },
    },
    {
      title: "Running mypy and pyright, strict mode and stubs",
      body: `Install a checker as a dev dependency (\`uv add --dev mypy\` or \`uv add --dev pyright\`) and run it in CI. Configure it in \`pyproject.toml\`: \`[tool.mypy] strict = true\` or \`[tool.pyright] typeCheckingMode = "strict"\`. Strict mode requires annotations on every function, forbids implicit \`Any\` from untyped calls, and flags unused \`# type: ignore\` comments. For an existing codebase, start in basic mode and turn on strict per package (mypy's \`[[tool.mypy.overrides]]\`) as modules get annotated.

\`reveal_type(expr)\` asks the checker what it inferred; mypy prints \`note: Revealed type is "..."\`. Since 3.11, \`typing.reveal_type\` also exists at runtime and prints the runtime type to stderr.

Third-party libraries ship types in one of two ways: inline annotations plus an empty **\`py.typed\`** marker file in the package (PEP 561), or separate **stub packages** (\`.pyi\` files) such as \`types-requests\` and \`types-PyYAML\` maintained in the typeshed project. The standard library's stubs are bundled with every checker. If neither exists, the checker treats the library as \`Any\` (mypy reports a missing-stubs or missing-import error you can silence per module).`,
      code: {
        language: "bash",
        code: `uv add --dev mypy pyright types-requests
uv run mypy src/            # Success: no issues found in 12 source files
uv run pyright src/         # 0 errors, 0 warnings, 0 informations`,
      },
    },
  ],

  syntax: {
    body: "The everyday annotation forms in Python 3.13:",
    code: {
      language: "python",
      code: `from collections.abc import Callable, Iterable, Mapping, Sequence
from typing import Any, ClassVar, Final, Literal

count: int = 0                                  # variable
names: list[str] = []                           # built-in generic
scores: dict[str, float] = {}
pair: tuple[int, str] = (1, "a")                # fixed-length tuple
ids: tuple[int, ...] = (1, 2, 3)                # variable-length tuple
maybe: str | None = None                        # union with None

def f(items: Iterable[int], *, key: str = "id") -> list[int]: ...
def g(*args: int, **kwargs: str) -> None: ...   # each positional is int, each keyword value is str
def h(callback: Callable[[str], None]) -> None: ...

Mode = Literal["r", "w", "a"]
VERSION: Final = "1.4.0"

type UserId = int                               # 3.12+ alias

class Config:
    defaults: ClassVar[dict[str, str]] = {}
    name: str

    def __init__(self, name: str) -> None:      # __init__ returns None
        self.name = name`,
    },
  },

  examples: [
    {
      id: "annotations-not-enforced",
      title: "Annotations are stored, not enforced",
      level: "basic",
      language: "python",
      code: `def area(width: float, height: float) -> float:
    return width * height

print(area(2, 3.5))
print(area("ab", 3))
print(area.__annotations__)`,
      expectedOutput: `7.0
ababab
{'width': <class 'float'>, 'height': <class 'float'>, 'return': <class 'float'>}`,
      explanation: "The interpreter runs `area(\"ab\", 3)` without complaint because string repetition works; the hint is only metadata. A checker would flag that call as `Argument 1 to \"area\" has incompatible type \"str\"; expected \"float\"  [arg-type]`. Note that passing the `int` 2 to a `float` parameter is allowed: the typing spec treats `int` as compatible with `float`.",
    },
    {
      id: "optional-narrowing",
      title: "Catching a None bug before it ships",
      level: "intermediate",
      language: "python",
      code: `import re

def extract_order_id(subject: str) -> str | None:
    match = re.search(r"#(\\d+)", subject)
    return match.group(1) if match else None

def handle(subject: str) -> int:
    order_id = extract_order_id(subject)
    return int(order_id)        # line 9

def handle_safely(subject: str) -> int | None:
    order_id = extract_order_id(subject)
    if order_id is None:
        return None
    return int(order_id)        # order_id is narrowed to str here

print(handle_safely("Re: order #4521"))
print(handle_safely("hello"))`,
      expectedOutput: `4521
None`,
      explanation: "mypy rejects line 9 with an argument-type error saying that `\"str | None\"` is incompatible with the parameter of `int`, because `int(None)` would raise `TypeError` at runtime on subjects without an order number. In `handle_safely` the `is None` check **narrows** the type: after the early return, the checker knows `order_id` is `str`. Narrowing also works with `isinstance`, truthiness checks and `match` statements.",
    },
    {
      id: "literal-final-classvar",
      title: "Literal, Final and ClassVar in a settings class",
      level: "intermediate",
      language: "python",
      code: `from typing import ClassVar, Final, Literal

type LogLevel = Literal["debug", "info", "warning", "error"]

DEFAULT_LEVEL: Final[LogLevel] = "info"

class Logger:
    created: ClassVar[int] = 0

    def __init__(self, name: str, level: LogLevel = DEFAULT_LEVEL) -> None:
        self.name = name
        self.level = level
        Logger.created += 1

a = Logger("api")
b = Logger("db", "debug")
print(a.level, b.level, Logger.created)

c = Logger("jobs", "verbose")     # mypy error (see explanation); runs fine
DEFAULT_LEVEL = "error"           # mypy error (see explanation); runs fine`,
      expectedOutput: `info debug 2`,
      explanation: "At runtime nothing stops `\"verbose\"` or the reassignment, so the script would continue. mypy reports `Argument 2 to \"Logger\" has incompatible type \"Literal['verbose']\"; expected \"Literal['debug', 'info', 'warning', 'error']\"  [arg-type]` and `Cannot assign to final name \"DEFAULT_LEVEL\"  [misc]`. `ClassVar` tells the checker that `created` belongs to the class, so assigning `a.created = 5` would also be reported.",
    },
    {
      id: "reveal-type",
      title: "Asking the checker what it inferred",
      level: "advanced",
      language: "python",
      code: `from typing import reveal_type

rows = [{"id": 1, "name": "ada"}, {"id": 2, "name": "alan"}]
reveal_type(rows)

ids = [r["id"] for r in rows]
reveal_type(ids)

lookup = {r["name"]: r for r in rows}
reveal_type(lookup.get("ada"))`,
      expectedOutput: `Runtime type is 'list'
Runtime type is 'list'
Runtime type is 'dict'`,
      explanation: "Running the file prints the runtime types to stderr (shown above). Running `mypy` instead prints notes such as `Revealed type is \"builtins.list[builtins.dict[builtins.str, builtins.object]]\"`: mypy joins `int` and `str` values to `object`, which is why `r[\"id\"] + 1` would be rejected. pyright infers `list[dict[str, int | str]]` instead. That difference is a strong hint to model the record with a `TypedDict` or dataclass (next lesson) rather than a plain dict.",
    },
    {
      id: "gradual-adoption",
      title: "Real-world: adopting mypy in an existing project",
      level: "real-world",
      language: "text",
      filename: "pyproject.toml",
      code: `[tool.mypy]
python_version = "3.13"
files = ["src"]
warn_unused_ignores = true
warn_return_any = true
disallow_untyped_defs = false       # start lenient for legacy code

# New and already-annotated packages are held to the strict bar
[[tool.mypy.overrides]]
module = ["billing.*", "api.*"]
strict = true

# A dependency without types or stubs: treat it as Any instead of failing
[[tool.mypy.overrides]]
module = ["legacy_sdk.*"]
ignore_missing_imports = true

[tool.pyright]
include = ["src"]
pythonVersion = "3.13"
typeCheckingMode = "standard"`,
      explanation: "This is the usual migration path: run mypy over everything in a lenient mode so CI goes green, make new packages strict immediately, and tighten older packages one at a time. `warn_unused_ignores` stops stale `# type: ignore` comments from piling up. Untyped third-party code is silenced per module instead of globally, so missing stubs for *other* libraries still surface (and you can install `types-*` packages for them).",
    },
  ],

  internals: `At runtime, annotations live in dictionaries: \`func.__annotations__\`, \`Class.__annotations__\` and the module's \`__annotations__\`. In 3.13 each annotation expression is evaluated when the \`def\`/\`class\` statement executes, which is why an undefined forward reference raises \`NameError\` unless quoted. With \`from __future__ import annotations\` (PEP 563), the compiler stores the source text as strings instead and \`typing.get_type_hints()\` evaluates them on demand. Python 3.14 (PEP 649/749) compiles annotations into a lazily called function exposed through the new \`annotationlib\` module, so they are computed only when someone asks.

Subscripting a built-in such as \`list[int]\` creates a \`types.GenericAlias\` object; \`int | None\` creates a \`types.UnionType\`. These are ordinary objects with \`__origin__\` and \`__args__\`, which is what Pydantic and FastAPI introspect.

Static checkers never import your code. mypy parses each module into an AST, builds a symbol table, then type-checks function bodies using declared types and local inference; it caches results in \`.mypy_cache\` for incremental runs. pyright (written in TypeScript) performs lazy, on-demand inference and is the engine behind Pylance. Both consult **typeshed** for the standard library and for \`types-*\` stub packages, and honour PEP 561 \`py.typed\` markers for libraries that ship inline types. Because checkers and the interpreter are separate programs, a passing type check never guarantees runtime correctness at untyped boundaries such as JSON input, which is why the next lesson adds runtime validation.`,

  mistakes: [
    {
      title: "Expecting hints to validate data at runtime",
      explanation: "Annotations do nothing when the program runs. Data from requests, files, environment variables or LLM responses can be any shape regardless of what the function signature says. Validate at the boundary (manually or with Pydantic) and let types describe the validated result.",
      wrong: { language: "python", code: `def set_port(port: int) -> None:
    server.port = port

set_port(os.environ["PORT"])   # a str slips through at runtime` },
      right: { language: "python", code: `def set_port(port: int) -> None:
    server.port = port

set_port(int(os.environ["PORT"]))   # convert (and fail loudly) at the boundary` },
    },
    {
      title: "Using Any where object (or a real type) was meant",
      explanation: "`Any` silently disables checking for everything it touches, and it spreads: the result of `value.anything()` is also `Any`. If a function truly accepts any value and only stores or prints it, `object` keeps the checker honest. If you know the shape, write it.",
      wrong: { language: "python", code: `from typing import Any

def describe(value: Any) -> str:
    return value.title()      # unchecked; crashes for ints` },
      right: { language: "python", code: `def describe(value: object) -> str:
    if isinstance(value, str):
        return value.title()  # narrowed to str
    return repr(value)` },
    },
    {
      title: "Confusing Optional with \"has a default\"",
      explanation: "`str | None` (or `Optional[str]`) means the value may be `None`. A parameter with a default is not automatically optional in the type sense, and mypy no longer infers `None` from a `= None` default (implicit Optional was removed in mypy 0.990).",
      wrong: { language: "python", code: `def connect(host: str = None) -> None: ...
# mypy: Incompatible default for argument "host" (default has type "None", argument has type "str")` },
      right: { language: "python", code: `def connect(host: str | None = None) -> None: ...` },
    },
    {
      title: "Annotating parameters with concrete containers",
      explanation: "Requiring `list[str]` rejects tuples, sets and generators even when the function only iterates. Also, `list` is *invariant*: a `list[int]` is not accepted where `list[float]` is expected, because the function could append a float to it. Read-only abstract types such as `Sequence` and `Iterable` are covariant and accept both.",
      wrong: { language: "python", code: `def average(values: list[float]) -> float:
    return sum(values) / len(values)

ints: list[int] = [1, 2, 3]
average(ints)   # mypy error: list is invariant` },
      right: { language: "python", code: `from collections.abc import Sequence

def average(values: Sequence[float]) -> float:
    return sum(values) / len(values)

average([1, 2, 3])
average((1.5, 2.5))` },
    },
  ],

  bestPractices: [
    "Annotate every public function signature (parameters and return); let the checker infer local variables.",
    "Accept abstract types (`Iterable`, `Sequence`, `Mapping`) in parameters and return concrete types (`list`, `dict`).",
    "Use modern syntax on 3.13: `list[int]`, `X | None`, the `type` statement; avoid `typing.List`, `Optional`, `Union` in new code.",
    "Prefer `object` or a precise type to `Any`; treat every `Any` and `# type: ignore[code]` as a documented exception, and include the error code in the ignore.",
    "Run mypy or pyright in CI and pre-commit, with strict mode for new packages and `warn_unused_ignores` enabled.",
    "Install `types-*` stub packages for untyped dependencies and add a `py.typed` marker to libraries you publish.",
    "Use `Literal` for small fixed sets of string options and `Final` for module constants instead of comments.",
  ],

  interview: [
    {
      question: "Are Python type hints enforced at runtime? Then why use them?",
      answer: "No. The interpreter stores annotations in `__annotations__` and ignores them otherwise. Their value comes from static checkers (mypy, pyright) that catch type errors before the code runs, from editors that use them for completion and refactoring, and from libraries such as Pydantic, dataclasses and FastAPI that read them at runtime to generate validation, `__init__` methods or API schemas.",
      level: "beginner",
    },
    {
      question: "What is the difference between `Any` and `object`?",
      answer: "Both accept any value, but `Any` is compatible in both directions and disables checking: you may call any method on it and pass it anywhere. `object` is the top of the type hierarchy: anything can be assigned to it, but you can only use operations every object supports, and you must narrow (e.g. `isinstance`) before using it as something more specific. `object` is safe; `Any` is an escape hatch.",
      level: "intermediate",
    },
    {
      question: "What is gradual typing and how would you introduce type checking to a large untyped codebase?",
      answer: "Gradual typing means typed and untyped code coexist: unannotated functions are treated as `Any` and not checked. To adopt it, add a checker to CI in lenient mode so it passes, annotate the most-used and most-risky modules first (boundaries, shared utilities), enable strict mode per package via config overrides, add stubs for dependencies, and enable `warn_unused_ignores` so suppressions do not rot. Ratchet the strictness up over time rather than in one big-bang change.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "self-check",
      id: "annotate-inventory",
      title: "Annotate an untyped inventory module",
      difficulty: "easy",
      language: "python",
      prompt: "Add precise type hints to this module so that `mypy --strict` passes, without changing behaviour. Use modern syntax (`list[...]`, `X | None`, `collections.abc`).\n\n```python\nLOW_STOCK = 5\n\ndef parse_line(line):\n    name, qty = line.split(\",\")\n    return name.strip(), int(qty)\n\ndef load(lines):\n    return dict(parse_line(l) for l in lines if l.strip())\n\ndef low_stock(stock, threshold=LOW_STOCK):\n    return sorted(name for name, qty in stock.items() if qty < threshold)\n\ndef find(stock, name):\n    return stock.get(name)\n```",
      requirements: [
        "Every function has annotated parameters and return type",
        "`LOW_STOCK` cannot be reassigned according to the checker",
        "`load` accepts any iterable of strings, including a file object",
        "`find` correctly expresses that the item may be missing",
      ],
      input: "load([\"apple, 3\", \"pear, 10\", \"\"])",
      expectedOutput: "{'apple': 3, 'pear': 10}; low_stock(...) -> ['apple']; find(stock, 'kiwi') -> None",
      hints: [
        "`parse_line` returns a fixed-length pair: `tuple[str, int]`.",
        "Parameters that are only read should use `Iterable[str]` and `Mapping[str, int]`; `find` returns `int | None`; `LOW_STOCK: Final = 5`.",
      ],
      checklist: [
        "`mypy --strict` reports `Success: no issues found`",
        "`load` is annotated with `Iterable[str]` (not `list[str]`) and returns `dict[str, int]`",
        "`find` returns `int | None` and a caller doing `find(s, 'x') + 1` gets a mypy error",
        "`LOW_STOCK` is annotated with `Final`",
        "No `Any` appears in the module",
      ],
      solution: `from collections.abc import Iterable, Mapping
from typing import Final

LOW_STOCK: Final = 5


def parse_line(line: str) -> tuple[str, int]:
    name, qty = line.split(",")
    return name.strip(), int(qty)


def load(lines: Iterable[str]) -> dict[str, int]:
    return dict(parse_line(l) for l in lines if l.strip())


def low_stock(stock: Mapping[str, int], threshold: int = LOW_STOCK) -> list[str]:
    return sorted(name for name, qty in stock.items() if qty < threshold)


def find(stock: Mapping[str, int], name: str) -> int | None:
    return stock.get(name)


stock = load(["apple, 3", "pear, 10", ""])
print(stock)                  # {'apple': 3, 'pear': 10}
print(low_stock(stock))       # ['apple']
print(find(stock, "kiwi"))    # None`,
      explanation: "Abstract parameter types (`Iterable`, `Mapping`) make the functions accept files, generators and any mapping, while concrete return types tell callers exactly what they get. `Mapping.get` returns `int | None`, so declaring that return type forces callers to handle the missing case. `Final` lets the checker infer `int` and forbid reassignment.",
    },
    {
      kind: "self-check",
      id: "callable-literal-dispatch",
      title: "Type a callback registry with Callable, Literal and a type alias",
      difficulty: "medium",
      language: "python",
      prompt: "Write a small event system: `type Event = Literal[\"created\", \"updated\", \"deleted\"]` and `type Handler = Callable[[str], None]` (the argument is an entity id). Implement `on(event, handler)` to register handlers in a module-level dict, and `emit(event, entity_id)` that calls every handler for that event and returns how many ran. Then show, in comments, two calls that mypy must reject.",
      requirements: [
        "Use the `type` statement for both aliases",
        "The registry is `dict[Event, list[Handler]]`",
        "`emit` returns `int`",
        "Include one rejected call with a wrong event name and one with a handler of the wrong signature",
      ],
      input: "on(\"created\", lambda i: print(\"audit\", i)); on(\"created\", print); emit(\"created\", \"u1\")",
      expectedOutput: "audit u1\nu1\n2   (the return value printed by the caller)",
      hints: [
        "Use `registry.setdefault(event, []).append(handler)` in `on`.",
        "A handler like `def bad(x: int) -> None` does not match `Callable[[str], None]`; mypy reports an arg-type error when you pass it to `on`.",
      ],
      checklist: [
        "Running the sample prints `audit u1`, `u1`, then `2`",
        "`on(\"removed\", print)` is rejected by mypy with a Literal mismatch error",
        "Registering `def bad(x: int) -> None` is rejected by mypy",
        "`emit(\"deleted\", \"x\")` with no handlers returns `0` without raising",
      ],
      solution: `from collections.abc import Callable
from typing import Literal

type Event = Literal["created", "updated", "deleted"]
type Handler = Callable[[str], None]

_registry: dict[Event, list[Handler]] = {}


def on(event: Event, handler: Handler) -> None:
    _registry.setdefault(event, []).append(handler)


def emit(event: Event, entity_id: str) -> int:
    handlers = _registry.get(event, [])
    for handler in handlers:
        handler(entity_id)
    return len(handlers)


on("created", lambda i: print("audit", i))
on("created", print)
print(emit("created", "u1"))   # audit u1 / u1 / 2
print(emit("deleted", "x"))    # 0

# on("removed", print)
#   mypy: Argument 1 to "on" has incompatible type "Literal['removed']"; expected "Literal['created', 'updated', 'deleted']"  [arg-type]
#
# def bad(x: int) -> None: ...
# on("created", bad)
#   mypy: Argument 2 to "on" has incompatible type "Callable[[int], None]"; expected "Callable[[str], None]"  [arg-type]`,
      explanation: "`Literal` turns typos in event names into checker errors, and `Callable[[str], None]` documents and enforces the handler contract. `print` is accepted because its signature accepts any objects and returns `None`. The `type` aliases give the concepts names that read well in signatures and error messages.",
    },
  ],

  quiz: [
    {
      id: "q-runtime-enforced",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What happens when this runs with plain `python`?",
      code: { language: "python", code: `def shout(text: str) -> str:\n    return text * 2\n\nprint(shout(21))` },
      options: ["TypeError: expected str", "It prints 42", "It prints 2121", "SyntaxError"],
      answer: 1,
      explanation: "Annotations are not enforced, so `21 * 2` evaluates to `42`. A static checker would flag the call before it ran.",
      optionNotes: ["Python never checks argument types against annotations.", null, "That would need the string `\"21\"`.", null],
    },
    {
      id: "q-any-object",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "A function receives `value: object` and calls `value.lower()`. What does mypy do?",
      options: ["Accepts it, like Any", "Reports `\"object\" has no attribute \"lower\"`", "Reports nothing because the parameter is unannotated", "Crashes"],
      answer: 1,
      explanation: "`object` only allows operations every object supports; you must narrow it (e.g. `isinstance(value, str)`) first. With `Any` the call would be allowed.",
    },
    {
      id: "q-optional-meaning",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`Optional[int]` means the parameter can be omitted by the caller.",
      answer: false,
      explanation: "`Optional[int]` is exactly `int | None`: the value may be None. Whether it can be omitted depends only on having a default value.",
    },
    {
      id: "q-list-invariance",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "Why does mypy reject `mean(ages)` where `ages: list[int]` and `def mean(xs: list[float]) -> float`?",
      options: ["int is not compatible with float", "list is invariant, so list[int] is not a list[float]", "mean must be generic", "Return types do not match"],
      answer: 1,
      explanation: "Mutable containers are invariant: `mean` could append `1.5` to a `list[float]`, corrupting a `list[int]`. Annotate the parameter as `Sequence[float]` (covariant, read-only) instead.",
      optionNotes: ["`int` is accepted where `float` is expected; the issue is the container.", null, "Generics are not needed; `Sequence[float]` fixes it.", null],
    },
    {
      id: "q-type-stmt",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete the 3.12+ alias declaration: `____ Matrix = list[list[float]]`",
      accepted: ["type"],
      explanation: "The `type` statement creates a lazily evaluated `TypeAliasType`.",
    },
    {
      id: "q-stubs",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "mypy reports that a library you import has no type information. Which are valid fixes? (Select all that apply)",
      options: ["Install a `types-<library>` stub package if one exists", "Upgrade to a version of the library that ships a `py.typed` marker", "Add `ignore_missing_imports = true` for that module in a mypy override", "Add `from __future__ import annotations`"],
      answers: [0, 1, 2],
      explanation: "Types come from inline annotations with `py.typed` or from stub packages; failing both, you silence the error for that module only. The future import only changes when your own annotations are evaluated.",
    },
  ],

  recap: [
    "Annotations are stored in `__annotations__` and ignored by the interpreter; checkers, editors and libraries give them meaning.",
    "Use `list[int]`, `X | None`, `collections.abc` parameter types, `Callable`, `Literal`, `Final`, `ClassVar` and the `type` statement.",
    "`Any` turns checking off; `object` accepts anything but stays safe. Narrow unions with `is None`, `isinstance` or `match`.",
    "Run mypy or pyright in CI, adopt strict mode gradually, and use `reveal_type` to see inferred types.",
    "Third-party types come from `py.typed` inline annotations or `types-*` stub packages.",
  ],

  flashcards: [
    { id: "fc-annotations", kind: "concept", front: "Where does Python store a function's type hints, and does it check them?", back: "In `func.__annotations__`. It never checks them at runtime." },
    { id: "fc-any-object", kind: "interview", front: "`Any` vs `object`", back: "`Any` disables checking in both directions; `object` accepts anything but only allows universal operations until narrowed." },
    { id: "fc-optional", kind: "syntax", front: "Modern spelling of `Optional[str]`", back: "`str | None` (Python 3.10+)." },
    { id: "fc-pytyped", kind: "definition", front: "What is `py.typed`?", back: "An empty marker file (PEP 561) telling checkers that a package ships inline type annotations." },
    { id: "fc-reveal", kind: "syntax", front: "How do you see what mypy inferred for an expression?", back: "`reveal_type(expr)`; mypy prints `note: Revealed type is \"...\"`." },
  ],

  references: [
    { label: "Python docs: typing module", url: "https://docs.python.org/3/library/typing.html" },
    { label: "Typing documentation (typing.python.org)", url: "https://typing.python.org/en/latest/" },
    { label: "mypy documentation", url: "https://mypy.readthedocs.io/en/stable/" },
    { label: "Pyright configuration", url: "https://microsoft.github.io/pyright/#/configuration" },
    { label: "PEP 649: Deferred evaluation of annotations", url: "https://peps.python.org/pep-0649/" },
    { label: "PEP 561: Distributing type information", url: "https://peps.python.org/pep-0561/" },
  ],
};

export default typeHintsFundamentals;
