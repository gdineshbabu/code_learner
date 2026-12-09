import type { Lesson } from "@/types/content";

const genericsAndAdvancedTyping: Lesson = {
  slug: "generics-and-advanced-typing",
  title: "Generics, TypedDict, Overloads and Runtime Validation with Pydantic",
  level: "advanced",
  minutes: 55,
  summary: "Write reusable generic functions and classes with PEP 695 syntax, describe dict-shaped data with TypedDict, express precise signatures with overload, Self, ParamSpec and TypeIs, and validate untrusted data at runtime with Pydantic v2.",
  objectives: [
    "Write generic functions and classes with the 3.12+ `[T]` syntax, including bounds, constraints and 3.13 defaults",
    "Model JSON-like records with `TypedDict`, `Required`, `NotRequired` and `ReadOnly`",
    "Use `@overload`, `Self`, `ParamSpec`, `NewType`, `@override` and `@deprecated` to make APIs precise",
    "Write custom narrowing functions with `TypeIs` and explain how it differs from `TypeGuard`",
    "Validate and serialise untrusted data with Pydantic v2 models and field validators",
  ],
  keyConcepts: ["Generics", "PEP 695", "Bounds and constraints", "TypeVar defaults", "TypedDict", "NotRequired / ReadOnly", "@overload", "Self", "ParamSpec", "TypeIs", "TypeGuard", "@override", "@deprecated", "NewType", "Pydantic BaseModel", "field_validator"],

  what: `**Generics** let one function or class work with many types while keeping the relationship between them: \`def first[T](xs: list[T]) -> T\` says "whatever element type goes in, that same type comes out". Without generics you would write \`list[Any] -> Any\` and lose all checking downstream.

This lesson also covers the tools for describing real-world APIs precisely: **\`TypedDict\`** for dicts with known keys, **\`@overload\`** for functions whose return type depends on arguments, **\`Self\`** for fluent methods, **\`ParamSpec\`** for decorators that preserve signatures, **\`TypeIs\`** for custom narrowing, **\`NewType\`** for distinct IDs, and **\`@override\`**/**\`@deprecated\`** for safe evolution of class hierarchies and APIs.

Finally, because hints are never enforced at runtime (previous lesson), you will use **Pydantic v2** to turn annotations into actual validation and parsing for data that crosses a trust boundary.`,

  why: `Shared utilities, repositories, caches and API clients are used with many types. If they are typed with \`Any\`, every caller loses type information, and bugs reappear exactly where they cost the most: in code that consumes data from those layers. Generics keep the information flowing.

Most Python data arrives as dicts: JSON bodies, config files, database rows, LLM tool-call arguments. \`TypedDict\` documents and checks those shapes for free, and Pydantic validates them at runtime so a malformed payload is rejected with a clear error at the edge of the system instead of crashing five calls deeper. FastAPI, the OpenAI and Anthropic SDKs, LangChain and most modern Python libraries are built on these exact features.`,

  how: `A **type parameter** (\`T\` in \`def first[T](...)\`) is a placeholder that the checker *solves* at each call site: for \`first([1, 2])\` it infers \`T = int\`, so the result is \`int\`. A **bound** (\`[T: Hashable]\`) restricts \`T\` to subtypes of something; **constraints** (\`[T: (str, bytes)]\`) restrict it to exactly one of a list. A generic class (\`class Box[T]\`) is parameterised when used: \`Box[int]\`.

Python 3.12 introduced this bracket syntax (PEP 695): the interpreter creates \`TypeVar\` objects automatically and scopes them to the function or class. Before 3.12 you declared \`T = TypeVar("T")\` at module level and inherited from \`Generic[T]\`; that still works and appears in older code. Python 3.13 adds **defaults** for type parameters (PEP 696): \`class Page[T = dict[str, object]]\`.

Everything except Pydantic is static: checkers use it, the interpreter does not. Pydantic reads the annotations at class-creation time, compiles a validator (in its Rust core, \`pydantic-core\`), and runs it whenever you construct or validate a model.`,

  subtopics: [
    {
      title: "Generic functions and classes with PEP 695 syntax",
      body: `Declare type parameters in square brackets after the name. The checker links every occurrence of \`T\` in a signature, so input and output types stay connected. Use a bound when the body needs a capability (\`[T: Hashable]\` to put values in a set) and constraints when only specific unrelated types are allowed (\`[S: (str, bytes)]\`, where mixing is forbidden). In 3.13, a parameter can have a default used when the caller does not specify it: \`class Response[T = object]\`.`,
      code: {
        language: "python",
        code: `from collections.abc import Hashable, Iterable

def first[T](items: list[T]) -> T:
    return items[0]

def dedupe[T: Hashable](items: Iterable[T]) -> list[T]:
    seen: set[T] = set()
    result: list[T] = []
    for x in items:
        if x not in seen:
            seen.add(x)
            result.append(x)
    return result

def concat[S: (str, bytes)](a: S, b: S) -> S:
    return a + b

class Stack[T]:
    def __init__(self) -> None:
        self._items: list[T] = []
    def push(self, item: T) -> None:
        self._items.append(item)
    def pop(self) -> T:
        return self._items.pop()

s = Stack[int]()
s.push(1)
s.push("x")           # mypy: Argument 1 to "push" of "Stack" has incompatible type "str"; expected "int"
concat("a", b"b")     # rejected: S must be str or bytes, not a mix`,
      },
    },
    {
      title: "TypedDict: Required, NotRequired and ReadOnly",
      body: `A \`TypedDict\` describes a dict with a fixed set of string keys and per-key value types. At runtime it *is* a plain \`dict\` (no class instance, no validation), so it is ideal for JSON payloads and kwargs. By default every key is required; \`NotRequired[...]\` marks an optional key (\`total=False\` makes all keys optional, and \`Required[...]\` then marks exceptions). Python 3.13 adds \`ReadOnly[...]\` (PEP 705): the checker forbids assigning to that key.

Choose a dataclass when you own the data and want methods and attribute access; choose \`TypedDict\` when the data must stay a dict (JSON, \`**kwargs\`, external APIs); choose Pydantic when it also needs runtime validation.`,
      code: {
        language: "python",
        code: `from typing import NotRequired, ReadOnly, TypedDict

class Movie(TypedDict):
    id: ReadOnly[int]
    title: str
    rating: NotRequired[float]

m: Movie = {"id": 1, "title": "Arrival"}     # OK: rating may be absent
m["title"] = "Arrival (2016)"                 # OK
m["id"] = 2                                   # checker error: "id" is read-only
bad: Movie = {"id": 1}                        # mypy: Missing key "title" for TypedDict "Movie"
print(type(m))                                # <class 'dict'>`,
      },
    },
    {
      title: "Precise signatures: @overload, Self, ParamSpec and NewType",
      body: `- **\`@overload\`** declares several signatures for one function when the return type depends on the argument types or literal values. You write the stub signatures (bodies are \`...\`) followed by one real implementation that the checker does not expose to callers.
- **\`Self\`** (3.11) is the type of the current instance, so a method returning \`self\` keeps the subclass type in fluent APIs and \`@classmethod\` constructors.
- **\`ParamSpec\`** captures a function's full parameter list. Written \`[**P, R]\` in PEP 695 syntax, it lets a decorator return a function with *exactly* the same parameters as the one it wraps, instead of \`Callable[..., Any]\`.
- **\`NewType("UserId", int)\`** creates a distinct type for the checker (a \`UserId\` is not interchangeable with an \`OrderId\`) with zero runtime cost: at runtime \`UserId(5)\` just returns \`5\`.`,
      code: {
        language: "python",
        code: `import functools
from collections.abc import Callable
from typing import NewType, Self

UserId = NewType("UserId", int)
OrderId = NewType("OrderId", int)

def logged[**P, R](func: Callable[P, R]) -> Callable[P, R]:
    @functools.wraps(func)
    def wrapper(*args: P.args, **kwargs: P.kwargs) -> R:
        print(f"calling {func.__name__}")
        return func(*args, **kwargs)
    return wrapper

class QueryBuilder:
    def __init__(self) -> None:
        self.parts: list[str] = []
    def where(self, clause: str) -> Self:
        self.parts.append(clause)
        return self

@logged
def load_user(user_id: UserId, *, active: bool = True) -> str:
    return f"user {user_id}"

load_user(UserId(7))            # OK, prints "calling load_user"
load_user(OrderId(7))           # mypy: incompatible type "OrderId"; expected "UserId"
load_user(UserId(7), actve=1)   # mypy: Unexpected keyword argument "actve" (ParamSpec kept the signature)`,
      },
    },
    {
      title: "Custom narrowing with TypeIs vs TypeGuard",
      body: `Checkers narrow with \`isinstance\` and \`is None\`, but not with your own helper functions, unless the helper's return type says so. **\`TypeIs[T]\`** (3.13, PEP 742) means "if this returns True, the argument is a \`T\`; if it returns False, it is *not* a \`T\`", so both branches narrow, just like \`isinstance\`. The narrowed type must be consistent with the parameter type.

**\`TypeGuard[T]\`** (3.10) only narrows the True branch, and the else branch keeps the original type. It also allows narrowing to a type that is not a subtype of the input, for example \`list[object]\` to \`list[str]\`, which \`TypeIs\` rejects because \`list\` is invariant. Prefer \`TypeIs\` unless you need that escape hatch.`,
      code: {
        language: "python",
        code: `from typing import TypeGuard, TypeIs, reveal_type

def is_str(value: object) -> TypeIs[str]:
    return isinstance(value, str)

def handle(value: int | str) -> None:
    if is_str(value):
        reveal_type(value)   # str
    else:
        reveal_type(value)   # int   (TypeGuard would leave "int | str" here)

def all_strings(values: list[object]) -> TypeGuard[list[str]]:
    return all(isinstance(v, str) for v in values)`,
      },
    },
    {
      title: "Evolving class hierarchies and APIs: @override and @deprecated",
      body: `**\`@typing.override\`** (3.12, PEP 698) marks a method that is meant to override a base-class method. If the base method is renamed or removed, the checker reports the now-orphaned override instead of silently leaving dead code that is never called. pyright can be configured to require it (\`reportImplicitOverride\`).

**\`@warnings.deprecated("message")\`** (3.13, PEP 702; available as \`typing_extensions.deprecated\` for older versions) does two things: checkers flag every use of the decorated function, class or overload (pyright reports it by default; mypy reports it when the \`deprecated\` error code is enabled), and at runtime calling it emits a \`DeprecationWarning\` with your message.`,
      code: {
        language: "python",
        code: `from typing import override
from warnings import deprecated

class Storage:
    def save(self, key: str, data: bytes) -> None: ...

class S3Storage(Storage):
    @override
    def save(self, key: str, data: bytes) -> None: ...

    @override
    def sav(self, key: str) -> None: ...
    # mypy: Method "sav" is marked as an override, but no base method was found with this name

def fetch_user(user_id: int) -> dict[str, object]:
    return {"id": user_id}

@deprecated("Use fetch_user() instead")
def get_user(user_id: int) -> dict[str, object]:
    return fetch_user(user_id)`,
      },
    },
    {
      title: "Runtime validation with Pydantic v2",
      body: `Pydantic (\`uv add pydantic\`) turns a class with annotations into a validating, parsing, serialising model. Construct with keyword arguments or call \`Model.model_validate(dict)\` / \`Model.model_validate_json(text)\`; on failure it raises \`ValidationError\` listing *every* problem with its location. By default it runs in "lax" mode and coerces sensible inputs (\`"42"\` → \`42\` for an \`int\` field); \`strict=True\` disables coercion. \`model_dump()\` and \`model_dump_json()\` serialise back out.

Add constraints with \`Field(gt=0, max_length=50)\` or \`Annotated[int, Field(gt=0)]\`, and custom rules with \`@field_validator("name")\` (a classmethod returning the cleaned value) or \`@model_validator(mode="after")\` for cross-field checks. The same model also produces a JSON Schema (\`model_json_schema()\`), which FastAPI uses for OpenAPI docs and LLM SDKs use for structured outputs.`,
    },
  ],

  syntax: {
    body: "The advanced forms side by side (Python 3.13):",
    code: {
      language: "python",
      code: `from collections.abc import Callable, Hashable
from typing import Literal, NewType, NotRequired, ReadOnly, Self, TypedDict, TypeIs, overload, override
from warnings import deprecated

def f[T](x: T) -> T: ...                       # generic function
def g[T: Hashable](x: T) -> T: ...             # bound
def h[S: (str, bytes)](a: S, b: S) -> S: ...    # constraints
class Box[T = int]: ...                        # 3.13 default
def deco[**P, R](fn: Callable[P, R]) -> Callable[P, R]: ...   # ParamSpec

# Pre-3.12 equivalent of the generic class:
# T = TypeVar("T", default=int); class Box(Generic[T]): ...

class Payload(TypedDict):
    id: ReadOnly[int]
    note: NotRequired[str]

@overload
def load(raw: str, many: Literal[True]) -> list[str]: ...
@overload
def load(raw: str, many: Literal[False] = ...) -> str: ...
def load(raw: str, many: bool = False) -> list[str] | str: ...

UserId = NewType("UserId", int)
def is_int(x: object) -> TypeIs[int]: ...

class Base:
    def clone(self) -> Self: ...
class Child(Base):
    @override
    def clone(self) -> Self: ...

@deprecated("use g() instead")
def old() -> None: ...`,
    },
  },

  examples: [
    {
      id: "generic-first-and-stack",
      title: "Generic functions keep types flowing",
      level: "basic",
      language: "python",
      code: `from collections.abc import Sequence
from typing import reveal_type

def first_or[T, D](items: Sequence[T], default: D) -> T | D:
    return items[0] if items else default

name = first_or(["ada", "alan"], None)
reveal_type(name)          # mypy: Revealed type is "builtins.str | None"
count = first_or([], 0)
print(name, count)`,
      expectedOutput: `Runtime type is 'str'
ada 0`,
      explanation: "Two type parameters capture the element type and the default's type independently, so the checker knows `name` is `str | None` and forces a None check before calling string methods. Running the file prints the runtime `reveal_type` line (to stderr) and then `ada 0`. With `Any` instead of generics, `name` would be `Any` and every later mistake would go unnoticed.",
    },
    {
      id: "typeddict-api-payload",
      title: "TypedDict for a JSON API payload",
      level: "intermediate",
      language: "python",
      code: `import json
from typing import NotRequired, TypedDict

class Address(TypedDict):
    city: str
    postcode: str

class Customer(TypedDict):
    id: int
    name: str
    address: Address
    tags: NotRequired[list[str]]

def label(c: Customer) -> str:
    tags = ", ".join(c.get("tags", []))
    return f"#{c['id']} {c['name']} ({c['address']['city']}) [{tags}]"

raw = '{"id": 7, "name": "Grace", "address": {"city": "Arlington", "postcode": "22201"}}'
customer: Customer = json.loads(raw)
print(label(customer))
print(customer["adress"])   # line 20`,
      expectedOutput: `#7 Grace (Arlington) []
Traceback (most recent call last):
  ...
KeyError: 'adress'`,
      explanation: "The checker catches the typo on line 20 before the program runs: mypy reports `TypedDict \"Customer\" has no key \"adress\"`. It also forces `c.get(\"tags\", [])` instead of `c[\"tags\"]` because the key is `NotRequired`. Note that `json.loads` returns `Any`, so annotating `customer: Customer` is a *promise*, not a check: if the JSON were malformed nothing would catch it at runtime. That gap is what the Pydantic examples close.",
    },
    {
      id: "overload-and-self",
      title: "@overload and Self for a precise client API",
      level: "advanced",
      language: "python",
      code: `from typing import Literal, Self, overload

class HttpClient:
    def __init__(self) -> None:
        self.headers: dict[str, str] = {}

    def with_header(self, name: str, value: str) -> Self:
        self.headers[name] = value
        return self

    @overload
    def get(self, url: str, *, as_json: Literal[True]) -> dict[str, object]: ...
    @overload
    def get(self, url: str, *, as_json: Literal[False] = False) -> str: ...
    def get(self, url: str, *, as_json: bool = False) -> dict[str, object] | str:
        body = '{"ok": true}'
        return {"ok": True} if as_json else body

class RetryingClient(HttpClient):
    retries = 3

client = RetryingClient().with_header("Accept", "application/json")
print(type(client).__name__, client.retries)
print(client.get("/health"))
print(client.get("/health", as_json=True))`,
      expectedOutput: `RetryingClient 3
{"ok": true}
{'ok': True}`,
      explanation: "Because `with_header` returns `Self`, the checker knows `client` is a `RetryingClient`, so `client.retries` type-checks (with `-> HttpClient` it would be an error). The overloads let callers get `str` or `dict[str, object]` depending on a literal flag, so `client.get(\"/health\").upper()` is accepted while `client.get(\"/health\", as_json=True).upper()` is rejected. The final, un-decorated `get` is the only implementation that runs.",
    },
    {
      id: "pydantic-validation",
      title: "Pydantic v2: validate, coerce and report every error",
      level: "advanced",
      language: "python",
      code: `from pydantic import BaseModel, Field, ValidationError, field_validator

class SignUp(BaseModel):
    email: str
    age: int = Field(ge=13)
    plan: str = "free"

    @field_validator("email")
    @classmethod
    def normalise_email(cls, v: str) -> str:
        if "@" not in v:
            raise ValueError("must contain @")
        return v.strip().lower()

ok = SignUp.model_validate({"email": " Ada@Example.com ", "age": "36"})
print(ok)
print(ok.model_dump())

try:
    SignUp.model_validate({"email": "nope", "age": 9})
except ValidationError as exc:
    print(exc.error_count(), [e["loc"] for e in exc.errors()])
    print([e["msg"] for e in exc.errors()])`,
      expectedOutput: `email='ada@example.com' age=36 plan='free'
{'email': 'ada@example.com', 'age': 36, 'plan': 'free'}
2 [('email',), ('age',)]
['Value error, must contain @', 'Input should be greater than or equal to 13']`,
      explanation: "In lax mode the string `\"36\"` is coerced to `int`, the custom validator normalises the email, and the default fills `plan`. Invalid input produces one `ValidationError` that lists *all* failures with their location, which is exactly what an API wants to return to a client. Printing `exc` itself gives a multi-line report starting `2 validation errors for SignUp`, with a link to the Pydantic error docs for each error type.",
    },
    {
      id: "typed-repository",
      title: "Real-world: a generic repository with Pydantic models",
      level: "real-world",
      language: "python",
      code: `from typing import NewType
from pydantic import BaseModel

UserId = NewType("UserId", int)
ProductId = NewType("ProductId", int)

class User(BaseModel):
    id: UserId
    email: str

class Product(BaseModel):
    id: ProductId
    name: str
    price_cents: int

class InMemoryRepo[K, M: BaseModel]:
    def __init__(self, model: type[M]) -> None:
        self._model = model
        self._rows: dict[K, M] = {}

    def add_raw(self, key: K, raw: dict[str, object]) -> M:
        item = self._model.model_validate(raw)   # runtime validation at the boundary
        self._rows[key] = item
        return item

    def get(self, key: K) -> M | None:
        return self._rows.get(key)

users = InMemoryRepo[UserId, User](User)
products = InMemoryRepo[ProductId, Product](Product)

users.add_raw(UserId(1), {"id": 1, "email": "ada@example.com"})
products.add_raw(ProductId(1), {"id": 1, "name": "Lamp", "price_cents": "1999"})

u = users.get(UserId(1))
p = products.get(ProductId(1))
print(u.email if u else "missing", p.price_cents if p else "missing")
users.get(ProductId(1))   # mypy: incompatible type "ProductId"; expected "UserId"`,
      expectedOutput: `ada@example.com 1999`,
      explanation: "One generic class serves every entity: `K` is the key type and `M` is bounded to `BaseModel`, so `model_validate` is available and `get` returns the precise model type. Pydantic validates raw dicts at runtime (coercing `\"1999\"` to `1999`), while the checker prevents mixing ID types and forgets nothing about return types. The last line runs fine (it returns None) but is caught statically because `UserId` and `ProductId` are distinct `NewType`s. This combination of static generics and runtime validation at the boundary is the backbone of typed Python services.",
    },
  ],

  internals: `PEP 695 syntax is compiled into an *annotation scope*: when \`def first[T](...)\` executes, Python creates a \`typing.TypeVar("T")\` object, makes it visible only inside that function's signature and body, and stores it in \`first.__type_params__\`. \`class Stack[T]\` similarly creates the TypeVar and implicitly adds \`typing.Generic\` to the bases, which is why \`Stack[int]\` works at runtime (it returns a \`typing._GenericAlias\`; instances are still plain \`Stack\` objects with no memory of \`int\`). Type parameter bounds and defaults are evaluated lazily, only when \`__bound__\` or \`__default__\` is accessed.

\`TypedDict\` classes are created by a metaclass that records \`__required_keys__\`, \`__optional_keys__\` and (3.13) \`__readonly_keys__\`, but calling \`Movie(...)\` just returns a \`dict\`. \`@overload\` registers each stub (retrievable with \`typing.get_overloads\`) and the last definition replaces them as the real function. \`NewType\` returns a callable that returns its argument unchanged. \`@override\` merely sets \`__override__ = True\`; \`@deprecated\` sets \`__deprecated__\` and wraps the callable to emit a warning.

Pydantic v2 builds a **core schema** from the annotations when the class is created, then compiles it into a validator implemented in Rust (\`pydantic-core\`). Validation walks the input once, coerces or rejects each field, collects all errors with locations, and constructs the instance without calling your \`__init__\`. This makes v2 typically several times faster than the pure-Python v1, and it is why model definitions are relatively expensive at import time but cheap per validation.`,

  mistakes: [
    {
      title: "Using Any or object where a type parameter belongs",
      explanation: "A helper typed `def first(xs: list[Any]) -> Any` compiles fine but erases the element type for every caller. Connect input and output with a type parameter so the information survives.",
      wrong: { language: "python", code: `from typing import Any

def pick(items: list[Any], i: int) -> Any:
    return items[i]

pick(["a", "b"], 0).nonexistent()   # not caught` },
      right: { language: "python", code: `def pick[T](items: list[T], i: int) -> T:
    return items[i]

pick(["a", "b"], 0).nonexistent()   # mypy: "str" has no attribute "nonexistent"` },
    },
    {
      title: "Treating a TypedDict annotation as validation",
      explanation: "`data: Order = json.loads(body)` only tells the checker to trust you; at runtime it is still an unchecked dict. Missing keys or wrong types surface later as `KeyError` or `TypeError` far from the source. Validate untrusted input with Pydantic (or explicit checks) and keep TypedDict for data you produced or already validated.",
      wrong: { language: "python", code: `order: Order = json.loads(request_body)   # no check at all
total = order["qty"] * order["price"]     # may crash or silently concatenate strings` },
      right: { language: "python", code: `order = OrderModel.model_validate_json(request_body)   # raises ValidationError on bad input
total = order.qty * order.price` },
    },
    {
      title: "Forgetting the implementation (or adding a body to the stubs) in @overload",
      explanation: "Overload stubs must have `...` bodies and be followed by exactly one undecorated implementation whose signature accepts every overload. Without it, calling the function fails at runtime with `NotImplementedError`, because the last `@overload`-decorated stub is what remains bound to the name.",
      wrong: { language: "python", code: `@overload
def parse(x: str) -> int: ...
@overload
def parse(x: bytes) -> int: ...
# no implementation: parse("1") raises NotImplementedError at runtime` },
      right: { language: "python", code: `@overload
def parse(x: str) -> int: ...
@overload
def parse(x: bytes) -> int: ...
def parse(x: str | bytes) -> int:
    return int(x)` },
    },
    {
      title: "Decorators typed with Callable[..., Any]",
      explanation: "A decorator annotated `(fn: Callable[..., Any]) -> Callable[..., Any]` erases the decorated function's parameters and return type, so every call to the decorated function goes unchecked. Use a ParamSpec and a return type parameter.",
      wrong: { language: "python", code: `def timed(fn: Callable[..., Any]) -> Callable[..., Any]: ...` },
      right: { language: "python", code: `def timed[**P, R](fn: Callable[P, R]) -> Callable[P, R]: ...` },
    },
  ],

  bestPractices: [
    "Use PEP 695 syntax (`def f[T]`, `class C[T]`) for new 3.12+ code; recognise `TypeVar`/`Generic` in older code and libraries.",
    "Add a bound when the body needs a capability; prefer a Protocol bound (module 05) over a concrete base class.",
    "Use `TypedDict` for dict-shaped data you control, dataclasses for internal objects, and Pydantic models for untrusted input and API schemas.",
    "Validate at the boundary once (HTTP handlers, config loading, LLM outputs) and pass typed, validated objects inward.",
    "Type decorators with `ParamSpec` so wrapped functions keep their signatures, and return `Self` from fluent and copy methods.",
    "Use `NewType` for IDs that must not be mixed, `@override` on every overriding method, and `@deprecated` instead of comments when retiring APIs.",
    "Prefer `TypeIs` over `TypeGuard` for custom narrowing helpers unless you need to narrow to a non-subtype.",
  ],

  interview: [
    {
      question: "What problem do generics solve, and what is the difference between a bound and constraints?",
      answer: "Generics express a relationship between types in a signature (\"returns the same type it receives\") so callers keep precise types instead of `Any`. A bound (`[T: Hashable]`) allows `T` to be any subtype of the bound, and the checker solves `T` to the actual argument type. Constraints (`[S: (str, bytes)]`) restrict `T` to exactly one of the listed types, and arguments sharing `S` must all resolve to the same one, so mixing `str` and `bytes` is rejected.",
      level: "intermediate",
    },
    {
      question: "When would you choose TypedDict, a dataclass or a Pydantic model?",
      answer: "TypedDict when the value must remain a plain dict (JSON payloads you pass through, `**kwargs`, external API shapes) and you only need static checking. A dataclass for internal domain objects you construct yourself and want methods, attribute access, equality and immutability options for, without runtime validation. A Pydantic model when data comes from an untrusted source and must be validated, coerced and serialised, or when you need a JSON Schema (FastAPI, LLM structured outputs).",
      level: "intermediate",
    },
    {
      question: "Explain the difference between TypeIs and TypeGuard.",
      answer: "Both let a user-defined function narrow its argument when it returns True. `TypeIs[T]` (3.13) also narrows the False branch to \"the original type minus T\", like `isinstance`, but requires `T` to be consistent with the parameter type. `TypeGuard[T]` (3.10) narrows only the True branch and allows narrowing to a type that is not a subtype of the input, such as `list[object]` to `list[str]`. Prefer `TypeIs` by default.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "self-check",
      id: "generic-lru-cache",
      title: "Build a generic LRU cache",
      difficulty: "medium",
      language: "python",
      prompt: "Implement `class LRUCache[K: Hashable, V]` with `__init__(self, capacity: int)`, `get(self, key: K) -> V | None`, `put(self, key: K, value: V) -> None` and `__len__`. When over capacity, evict the least recently used entry (a `get` counts as a use). Use `collections.OrderedDict`. Then write a usage snippet and show, in a comment, a call mypy rejects.",
      requirements: [
        "Use PEP 695 type parameters with a `Hashable` bound on `K`",
        "`get` returns `V | None` and refreshes recency",
        "Capacity below 1 raises `ValueError`",
        "`mypy --strict` passes on the module",
      ],
      input: "c = LRUCache[str, int](2); c.put(\"a\", 1); c.put(\"b\", 2); c.get(\"a\"); c.put(\"c\", 3)",
      expectedOutput: "c.get(\"b\") -> None, c.get(\"a\") -> 1, len(c) -> 2",
      hints: [
        "`OrderedDict.move_to_end(key)` marks a key as most recent; `popitem(last=False)` removes the oldest.",
        "Annotate the storage as `self._data: OrderedDict[K, V] = OrderedDict()`.",
      ],
      checklist: [
        "The sample sequence evicts `\"b\"` (not `\"a\"`) because `get(\"a\")` refreshed it",
        "`LRUCache[str, int](0)` raises `ValueError`",
        "`c.put(\"d\", \"four\")` is reported by mypy as an incompatible argument type",
        "`reveal_type(c.get(\"a\"))` shows `int | None`",
        "No `Any` or `TypeVar` declarations are used",
      ],
      solution: `from collections import OrderedDict
from collections.abc import Hashable


class LRUCache[K: Hashable, V]:
    def __init__(self, capacity: int) -> None:
        if capacity < 1:
            raise ValueError("capacity must be at least 1")
        self._capacity = capacity
        self._data: OrderedDict[K, V] = OrderedDict()

    def get(self, key: K) -> V | None:
        if key not in self._data:
            return None
        self._data.move_to_end(key)
        return self._data[key]

    def put(self, key: K, value: V) -> None:
        self._data[key] = value
        self._data.move_to_end(key)
        if len(self._data) > self._capacity:
            self._data.popitem(last=False)

    def __len__(self) -> int:
        return len(self._data)


c = LRUCache[str, int](2)
c.put("a", 1)
c.put("b", 2)
c.get("a")
c.put("c", 3)
print(c.get("b"), c.get("a"), len(c))   # None 1 2

# c.put("d", "four")
#   mypy: Argument 2 to "put" of "LRUCache" has incompatible type "str"; expected "int"  [arg-type]`,
      explanation: "The type parameters make one implementation safe for any key/value combination, and the `Hashable` bound documents that keys go into a dict. `OrderedDict` keeps insertion order and supports O(1) `move_to_end` and `popitem(last=False)`, which is exactly LRU behaviour. In production, `functools.lru_cache` covers function memoisation; a class like this is for caching values you put explicitly.",
    },
    {
      kind: "self-check",
      id: "pydantic-llm-output",
      title: "Validate an LLM's JSON output with Pydantic",
      difficulty: "hard",
      language: "python",
      prompt: "An LLM is asked to return a JSON ticket triage: `{\"category\": ..., \"priority\": 1-5, \"summary\": ..., \"tags\": [...]}`. Write a Pydantic v2 model `Triage` where `category` is `Literal[\"bug\", \"billing\", \"question\"]`, `priority` is an int between 1 and 5, `summary` is 10-200 characters (whitespace stripped), and `tags` defaults to an empty list and is lower-cased and de-duplicated by a field validator. Write `parse_triage(text: str) -> Triage | None` that returns None (and prints the error count) for invalid output.",
      requirements: [
        "Use `Literal`, `Field` constraints and one `@field_validator`",
        "Use `model_validate_json` (not `json.loads` + manual checks)",
        "`parse_triage` catches only `ValidationError`",
        "Show one valid and one invalid sample with their output",
      ],
      input: "{\"category\": \"bug\", \"priority\": \"2\", \"summary\": \"  App crashes on login  \", \"tags\": [\"Auth\", \"auth\", \"iOS\"]}",
      expectedOutput: "category='bug' priority=2 summary='App crashes on login' tags=['auth', 'ios']",
      hints: [
        "`summary: str = Field(min_length=10, max_length=200)` plus `model_config = ConfigDict(str_strip_whitespace=True)` handles stripping before length checks.",
        "In the tags validator, `list(dict.fromkeys(t.lower() for t in v))` lower-cases and de-duplicates while keeping order.",
      ],
      checklist: [
        "The sample input produces exactly the expected output line",
        "`{\"category\": \"feature\", ...}` returns None and reports a literal error for `category`",
        "`priority` 0 or 6 is rejected; `\"2\"` is coerced to `2`",
        "Malformed JSON (e.g. a trailing comma) returns None instead of raising",
        "Missing `tags` yields `tags=[]`",
      ],
      solution: `from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator


class Triage(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    category: Literal["bug", "billing", "question"]
    priority: int = Field(ge=1, le=5)
    summary: str = Field(min_length=10, max_length=200)
    tags: list[str] = Field(default_factory=list)

    @field_validator("tags")
    @classmethod
    def normalise_tags(cls, v: list[str]) -> list[str]:
        return list(dict.fromkeys(t.lower() for t in v))


def parse_triage(text: str) -> Triage | None:
    try:
        return Triage.model_validate_json(text)
    except ValidationError as exc:
        print(f"invalid triage: {exc.error_count()} error(s)")
        return None


good = '{"category": "bug", "priority": "2", "summary": "  App crashes on login  ", "tags": ["Auth", "auth", "iOS"]}'
print(parse_triage(good))
# category='bug' priority=2 summary='App crashes on login' tags=['auth', 'ios']

bad = '{"category": "feature", "priority": 9, "summary": "short"}'
print(parse_triage(bad))
# invalid triage: 3 error(s)
# None`,
      explanation: "Pydantic parses and validates the JSON in one step, so malformed JSON and wrong shapes both surface as `ValidationError` (with type `json_invalid` for syntax errors). `str_strip_whitespace` runs before the length constraint, the `Literal` restricts categories, and the field validator runs after the list of strings has been validated, so it can safely call `.lower()`. Returning `None` lets the caller retry the LLM call or fall back; in production you would also log `exc.errors()` and could feed them back to the model.",
    },
  ],

  quiz: [
    {
      id: "q-generic-infer",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "Given `def first[T](xs: list[T]) -> T`, what does mypy reveal for `reveal_type(first([1.5, 2.5]))`?",
      options: ["Any", "builtins.float", "builtins.list[builtins.float]", "T"],
      answer: 1,
      explanation: "The checker solves `T = float` from the argument and substitutes it into the return type.",
    },
    {
      id: "q-constraints",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "With `def join[S: (str, bytes)](a: S, b: S) -> S`, the call `join(\"a\", b\"b\")` type-checks because both arguments are allowed types.",
      answer: false,
      explanation: "Constraints require `S` to resolve to a single one of the listed types for the call; `str` and `bytes` cannot be mixed.",
    },
    {
      id: "q-typeddict-runtime",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "With `class Point(TypedDict): x: int; y: int`, what does `print(type(Point(x=1, y=2)))` print?",
      options: ["<class 'Point'>", "<class 'dict'>", "<class 'TypedDict'>", "TypeError"],
      answer: 1,
      explanation: "TypedDict exists only for the type checker; calling it returns an ordinary dict.",
    },
    {
      id: "q-paramspec",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "After decorating functions with your `@retry` decorator, the editor stops flagging wrong arguments to them. What is the right fix?",
      options: ["Annotate the decorator with `Callable[..., Any]`", "Use `[**P, R]` and `Callable[P, R] -> Callable[P, R]`", "Add `# type: ignore` to each call", "Use `functools.wraps`, which copies the types"],
      answer: 1,
      explanation: "A ParamSpec carries the wrapped function's exact parameter list through the decorator. `functools.wraps` copies runtime metadata (`__name__`, `__doc__`, `__wrapped__`) but does not affect static types.",
      optionNotes: ["That is the cause of the problem, not the fix.", null, "That hides errors rather than restoring checking.", "wraps helps at runtime only."],
    },
    {
      id: "q-pydantic-lax",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "With Pydantic v2 defaults, what is the result of `Item.model_validate({\"qty\": \"3\"})` where `class Item(BaseModel): qty: int`?",
      options: ["ValidationError", "Item(qty='3')", "Item(qty=3)", "TypeError"],
      answer: 2,
      explanation: "Lax mode (the default) coerces numeric strings to `int`. With `strict=True` (on the field, model config or call) the same input would raise `ValidationError`.",
    },
    {
      id: "q-advanced-features",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these have an effect when the program runs (not just for the type checker)? (Select all that apply)",
      options: ["`@warnings.deprecated`", "`NewType`-based type distinctions", "Pydantic `BaseModel` field annotations", "`ReadOnly[...]` in a TypedDict"],
      answers: [0, 2],
      explanation: "`@deprecated` emits a `DeprecationWarning` when called, and Pydantic validates against field annotations. `NewType` returns its argument unchanged at runtime, and `ReadOnly` is only enforced by checkers.",
    },
  ],

  recap: [
    "Generics (`def f[T]`, `class C[T]`) connect input and output types; bounds restrict to subtypes, constraints to an exact list, and 3.13 adds defaults.",
    "`TypedDict` types dict-shaped data with `NotRequired` and `ReadOnly` keys but is a plain dict at runtime.",
    "`@overload`, `Self`, `ParamSpec`, `NewType`, `TypeIs`, `@override` and `@deprecated` make APIs precise and safe to evolve.",
    "Static types do not validate data: use Pydantic v2 (`model_validate`, `Field`, `field_validator`) at trust boundaries.",
    "Validate once at the edge, then pass typed objects inward so the checker can protect the rest of the code.",
  ],

  flashcards: [
    { id: "fc-pep695", kind: "syntax", front: "Generic function with a bound in 3.12+ syntax", back: "`def dedupe[T: Hashable](items: Iterable[T]) -> list[T]: ...`" },
    { id: "fc-notrequired", kind: "syntax", front: "Mark one TypedDict key as optional", back: "`rating: NotRequired[float]` (or `total=False` with `Required[...]` for exceptions)." },
    { id: "fc-typeis", kind: "concept", front: "`TypeIs` vs `TypeGuard`", back: "TypeIs narrows both branches and needs a compatible type; TypeGuard narrows only the True branch." },
    { id: "fc-paramspec", kind: "syntax", front: "Signature-preserving decorator type", back: "`def deco[**P, R](fn: Callable[P, R]) -> Callable[P, R]`" },
    { id: "fc-pydantic", kind: "definition", front: "Pydantic v2 parse-and-validate a JSON string", back: "`Model.model_validate_json(text)`; raises `ValidationError` listing every error." },
  ],

  references: [
    { label: "Python docs: typing (generics, TypedDict, overload)", url: "https://docs.python.org/3/library/typing.html" },
    { label: "Typing spec: Generics", url: "https://typing.python.org/en/latest/spec/generics.html" },
    { label: "PEP 695: Type parameter syntax", url: "https://peps.python.org/pep-0695/" },
    { label: "PEP 742: Narrowing types with TypeIs", url: "https://peps.python.org/pep-0742/" },
    { label: "mypy docs: Generics", url: "https://mypy.readthedocs.io/en/stable/generics.html" },
    { label: "Pydantic documentation: Models", url: "https://docs.pydantic.dev/latest/concepts/models/" },
    { label: "Pydantic documentation: Validators", url: "https://docs.pydantic.dev/latest/concepts/validators/" },
  ],
};

export default genericsAndAdvancedTyping;
