# Python Programming: Coverage Map

Course objectives and curriculum topics → module → lesson (→ subtopic). 12 modules, 27 lessons. Status ✅ = covered with explanation, examples, exercises and quiz. Python is display-only in this platform: examples state exact output and exercises are self-check with a reference solution.

## Course objectives

| Course objective | Where |
|---|---|
| Use Python's core types, control flow and functions | 01 getting-started, 02 core-data-types, 03 control-flow-and-functions |
| Write idiomatic code with comprehensions, generators and context managers | 02 `comprehensions-and-unpacking`, 04 `iterators-and-generators`, 04 `exceptions-and-context-managers` |
| Model data with classes and dataclasses | 05 object-oriented-python |
| Handle errors, files and modules | 04 `exceptions-and-context-managers`, 06 modules-and-packages, 08 files-and-standard-library |
| Add type hints and test with pytest | 07 type-hints, 10 testing-with-pytest |
| Use async I/O and the standard library effectively | 08 files-and-standard-library, 09 concurrency-and-async |
| Applications: web backends, data analysis, AI glue code | 11 web-backends-with-fastapi, 12 python-for-data-and-ai |

## Topic map

| Topic | Module | Lesson | Subtopic / where | Status |
|---|---|---|---|---|
| How CPython runs code, REPL vs scripts, bytecode and .pyc | 01 getting-started | python-runtime-and-setup | "Interactive REPL vs scripts"; example on `dis`; "Where .pyc files come from" | ✅ |
| Virtual environments, pip, uv, pyproject.toml basics | 01 getting-started | python-runtime-and-setup | "Virtual environments with venv and pip"; "uv and pyproject.toml" | ✅ |
| Main guard, which interpreter is running | 01 getting-started | python-runtime-and-setup | "Which Python am I running?"; "A first script and the main guard" | ✅ |
| Syntax, indentation, blocks | 01 getting-started | syntax-and-object-model | "Blocks, statements and line continuation" | ✅ |
| Object model: identity, type, value, mutability, names bind to objects | 01 getting-started | syntax-and-object-model | "Identity, type and value"; "Mutable vs immutable types"; "Function calls: pass by object reference" | ✅ |
| int, float, Decimal, Fraction | 02 core-data-types | numbers-and-strings | "Integer and float arithmetic"; "Exact arithmetic: Decimal and Fraction" | ✅ |
| Strings, slicing, f-strings, format mini-language | 02 core-data-types | numbers-and-strings | "Indexing, slicing and string methods"; "f-strings and the format mini-language" | ✅ |
| Text vs bytes, encodings | 02 core-data-types | numbers-and-strings | "Text vs bytes and encodings" | ✅ |
| Lists, tuples, dicts, sets, copies | 02 core-data-types | collections | "Lists", "Tuples", "Dicts", "Sets", "Shallow vs deep copies" | ✅ |
| Comprehensions, generator expressions, unpacking, enumerate/zip/key functions | 02 core-data-types | comprehensions-and-unpacking | all four subtopics | ✅ |
| Truthiness, loops, loop else, walrus, conditional expressions | 03 control-flow-and-functions | control-flow-and-match | "Truthiness and boolean operators"; "for, while, break, continue and loop else"; "Conditional expressions and the walrus operator" | ✅ |
| Structural pattern matching (`match`) | 03 control-flow-and-functions | control-flow-and-match | "Structural pattern matching with match/case" | ✅ |
| Function parameters, defaults, *args/**kwargs, keyword/positional-only | 03 control-flow-and-functions | functions-and-arguments | "Positional, keyword and default parameters"; "*args, **kwargs, keyword-only and positional-only"; "The mutable default argument pitfall" | ✅ |
| Scope (LEGB, global, nonlocal), first-class functions, lambdas | 03 control-flow-and-functions | functions-and-arguments | "Scope: LEGB, global and nonlocal"; "First-class functions and lambdas" | ✅ |
| Closures and decorators | 03 control-flow-and-functions | closures-and-decorators | "Closures and cell objects"; "The late-binding trap"; "Writing decorators with functools.wraps"; "Decorators with arguments and stacking" | ✅ |
| Iterators, generators, yield from, lazy pipelines | 04 iterators-and-errors | iterators-and-generators | "Iterables vs iterators"; "Generator functions and their lifecycle"; "Delegation with yield from"; "Lazy pipelines and infinite sequences" | ✅ |
| Exceptions, try/except/else/finally, custom exceptions, chaining, EAFP | 04 iterators-and-errors | exceptions-and-context-managers | "The exception hierarchy and what to catch"; "try / except / else / finally"; "Custom exceptions and exception chaining"; "EAFP vs LBYL" | ✅ |
| ExceptionGroup and except* | 04 iterators-and-errors | exceptions-and-context-managers | "ExceptionGroup and except* (3.11+)" | ✅ |
| Context managers and contextlib | 04 iterators-and-errors | exceptions-and-context-managers | "Context managers and contextlib" | ✅ |
| Classes, self, class vs instance attributes | 05 object-oriented-python | classes-and-dunder-methods | "Class attributes, instance attributes and self" | ✅ |
| Dunder methods, operator and container protocols | 05 object-oriented-python | classes-and-dunder-methods | "__repr__, __str__, __eq__ and __hash__"; "Container and operator protocols" | ✅ |
| Properties, classmethods, staticmethods, inheritance, super(), MRO | 05 object-oriented-python | classes-and-dunder-methods | "Properties, classmethods and staticmethods"; "Inheritance, super() and the MRO" | ✅ |
| Dataclasses, enums, ABCs, Protocols, composition | 05 object-oriented-python | dataclasses-abcs-and-protocols | all five subtopics | ✅ |
| Import system, sys.modules, sys.path, shadowing | 06 modules-and-packages | imports-and-the-module-system | "sys.modules and sys.path" | ✅ |
| Packages, __init__.py, namespace packages, relative imports, __all__, `python -m` | 06 modules-and-packages | imports-and-the-module-system | "Packages, __init__.py and namespace packages"; "Absolute vs relative imports, and __all__"; "python -m and the main module" | ✅ |
| Circular imports, importlib, lazy imports | 06 modules-and-packages | imports-and-the-module-system | "Circular imports, importlib and lazy imports" | ✅ |
| pyproject.toml, src layout, version specifiers, uv lockfiles, wheels, publishing | 06 modules-and-packages | packaging-and-dependency-management | all five subtopics | ✅ |
| Annotations, built-in generics, unions, Optional, Any vs object, Callable, Literal, Final | 07 type-hints | type-hints-fundamentals | "Annotations are metadata"; "Built-in generics, unions and Optional"; "Any vs object, Callable, Literal, Final and ClassVar" | ✅ |
| Type aliases, mypy/pyright, strict mode, stubs | 07 type-hints | type-hints-fundamentals | "Type aliases and the type statement"; "Running mypy and pyright, strict mode and stubs" | ✅ |
| Generics (PEP 695), TypedDict, overload, Self, ParamSpec, NewType, TypeIs, override, deprecated | 07 type-hints | generics-and-advanced-typing | first five subtopics | ✅ |
| Runtime validation with Pydantic v2 | 07 type-hints | generics-and-advanced-typing | "Runtime validation with Pydantic v2" | ✅ |
| pathlib, open() modes, encodings, streaming files | 08 files-and-standard-library | files-paths-and-data-formats | "pathlib: paths as objects"; "open() modes, text vs binary, and encodings"; "Newlines and streaming large files" | ✅ |
| JSON, CSV, TOML, tempfile, shutil, atomic writes | 08 files-and-standard-library | files-paths-and-data-formats | "JSON with json.dump/json.load"; "CSV, TOML, tempfile, shutil and atomic writes" | ✅ |
| collections (Counter, defaultdict, deque, namedtuple, ChainMap) | 08 files-and-standard-library | collections-itertools-and-datetime | "Counter, defaultdict and deque"; "namedtuple vs dataclass, and ChainMap" | ✅ |
| itertools, functools, heapq, bisect | 08 files-and-standard-library | collections-itertools-and-datetime | "itertools: composable lazy iteration"; "functools, heapq and bisect" | ✅ |
| datetime, time zones, zoneinfo | 08 files-and-standard-library | collections-itertools-and-datetime | "datetime and zoneinfo: aware times, stored in UTC" | ✅ |
| logging (levels, handlers, dictConfig) | 08 files-and-standard-library | logging-cli-and-subprocess | "Loggers, levels, handlers and formatters"; "Configuring logging once" | ✅ |
| argparse CLIs, environment configuration | 08 files-and-standard-library | logging-cli-and-subprocess | "argparse: positional, optional, types and subcommands"; "Environment variables and configuration" | ✅ |
| subprocess, regular expressions | 08 files-and-standard-library | logging-cli-and-subprocess | "subprocess.run safely"; "Regular expressions with re" | ✅ |
| Concurrency vs parallelism, the GIL, free-threaded 3.13 | 09 concurrency-and-async | threads-processes-and-the-gil | "Concurrency vs parallelism, I/O-bound vs CPU-bound"; "The GIL"; "Free-threaded CPython (3.13)" | ✅ |
| threading, locks, queues, concurrent.futures, multiprocessing | 09 concurrency-and-async | threads-processes-and-the-gil | "threading.Thread, Lock and queue.Queue"; "concurrent.futures"; "multiprocessing" | ✅ |
| asyncio: coroutines, tasks, TaskGroup vs gather | 09 concurrency-and-async | asyncio-fundamentals | "Coroutines, await and asyncio.run"; "Tasks"; "TaskGroup vs gather" | ✅ |
| Timeouts, cancellation, semaphores, queues, not blocking the loop | 09 concurrency-and-async | asyncio-fundamentals | "Timeouts and cancellation"; "Semaphores, queues and async iteration"; "Never block the event loop" | ✅ |
| pytest setup, discovery, assertions, raises/approx | 10 testing-with-pytest | pytest-fundamentals | "Installing pytest and project layout"; "Discovery rules and assertion rewriting"; "Checking exceptions and floats" | ✅ |
| Fixtures, parametrize, marks | 10 testing-with-pytest | pytest-fundamentals | "Fixtures"; "parametrize, marks and everyday CLI flags" | ✅ |
| monkeypatch, unittest.mock, patch/autospec, fakes and DI | 10 testing-with-pytest | mocking-and-test-strategy | first four subtopics | ✅ |
| Async tests, Hypothesis, coverage, CI | 10 testing-with-pytest | mocking-and-test-strategy | "Async tests, Hypothesis, coverage and the CI gate" | ✅ |
| WSGI vs ASGI, running FastAPI | 11 web-backends-with-fastapi | fastapi-fundamentals | "WSGI vs ASGI, and the FastAPI stack"; "Installing and running" | ✅ |
| Path/query params, bodies, response models, status codes, dependencies | 11 web-backends-with-fastapi | fastapi-fundamentals | remaining three subtopics | ✅ |
| Routers, settings, lifespan, async SQLAlchemy | 11 web-backends-with-fastapi | production-fastapi | "Project structure with APIRouter"; "Typed settings with pydantic-settings"; "Lifespan and async SQLAlchemy 2.0 sessions" | ✅ |
| Auth (OAuth2, JWT, password hashing), errors, middleware, CORS, background tasks | 11 web-backends-with-fastapi | production-fastapi | "Authentication"; "Errors, middleware, CORS and background tasks" | ✅ |
| Testing and deploying FastAPI | 11 web-backends-with-fastapi | production-fastapi | "Testing and deployment" | ✅ |
| HTTP clients (httpx): timeouts, status checks | 12 python-for-data-and-ai | data-wrangling-with-numpy-and-pandas | "HTTP with httpx: timeouts, status checks, clients" | ✅ |
| NumPy arrays, vectorisation, broadcasting, masks | 12 python-for-data-and-ai | data-wrangling-with-numpy-and-pandas | "NumPy arrays"; "Broadcasting and boolean masks" | ✅ |
| pandas DataFrames, missing values, joins, Parquet | 12 python-for-data-and-ai | data-wrangling-with-numpy-and-pandas | "pandas DataFrames"; "Missing values" | ✅ |
| Polars, notebooks vs production scripts | 12 python-for-data-and-ai | data-wrangling-with-numpy-and-pandas | "Polars, notebooks and production scripts" | ✅ |
| Calling LLM APIs with official SDKs (model, max_tokens, stop_reason, usage) | 12 python-for-data-and-ai | calling-llm-apis-and-embeddings | "Calling a model with the official SDK"; example `llm-first-call` | ✅ |
| Timeouts, retries, SDK error classes | 12 python-for-data-and-ai | calling-llm-apis-and-embeddings | "Timeouts, retries and error handling" | ✅ |
| Streaming and async fan-out with bounded concurrency | 12 python-for-data-and-ai | calling-llm-apis-and-embeddings | "Streaming and async fan-out"; example `async-fanout` | ✅ |
| Structured output validated with Pydantic | 12 python-for-data-and-ai | calling-llm-apis-and-embeddings | "Structured output with Pydantic"; example `pydantic-structured`; exercise `classify-with-repair` | ✅ |
| Embeddings, cosine similarity, semantic search, caching | 12 python-for-data-and-ai | calling-llm-apis-and-embeddings | "Embeddings and cosine similarity with NumPy"; examples `cosine-ranking`, `semantic-search-cache`; exercise `top-k-search` | ✅ |
| API keys, cost tracking, testable LLM code | 12 python-for-data-and-ai | calling-llm-apis-and-embeddings | "Keys, costs and testable design" | ✅ |

LLM theory (tokens, sampling, prompt engineering, RAG design, evaluation) is covered in depth in the Generative AI course; module 12 covers the Python engineering around it.
