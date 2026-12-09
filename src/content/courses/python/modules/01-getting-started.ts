import type { Lesson, Module } from "@/types/content";

const pythonRuntimeAndSetup: Lesson = {
  slug: "python-runtime-and-setup",
  title: "How Python Runs and Setting Up a Project (venv, pip, uv)",
  level: "beginner",
  minutes: 30,
  summary: "Follow a .py file from source to bytecode on the CPython VM, then set up an isolated, reproducible project with venv, pip and uv.",
  objectives: [
    "Explain what CPython does when you run `python app.py`",
    "Describe bytecode, `.pyc` files and the `__pycache__` folder",
    "Create and activate a virtual environment and install packages into it",
    "Describe a modern project layout with `pyproject.toml` and a lockfile",
  ],
  keyConcepts: ["CPython", "Bytecode", "__pycache__", "REPL", "Virtual environment", "pip", "uv", "pyproject.toml"],

  what: `**Python** is a high-level, dynamically typed, general-purpose language. "Python" is the language; the program that runs it is an **implementation**. The reference implementation, used by almost everyone, is **CPython** (written in C). Others exist, such as PyPy (a JIT-compiled implementation) and MicroPython (for microcontrollers).

When you run \`python app.py\`, CPython **compiles** your source to **bytecode** and then **interprets** that bytecode on a stack-based virtual machine. You never invoke a separate compile step.

A **virtual environment** ("venv") is a folder containing its own \`python\` executable link and its own \`site-packages\` directory, so each project can have its own set of installed packages without touching the system Python.`,

  why: `Two problems bite every new Python developer:

- **"It works on my machine."** Project A needs \`requests 2.31\`, project B needs \`requests 2.32\`. Installing both globally is impossible; installing into the system Python can even break OS tools that depend on it. Virtual environments isolate dependencies per project.
- **Mysterious behaviour.** Knowing that Python compiles to bytecode first explains why a \`SyntaxError\` anywhere in a module stops the whole module from running, why \`__pycache__\` folders appear, and why the first import of a big module is slower than later runs.

Production teams also need **reproducible installs**: the exact same versions on a laptop, in CI and in the container image. Lockfiles (\`uv.lock\`, \`requirements.txt\` with pinned versions) provide that.`,

  how: `Running \`python app.py\` goes through these stages:

1. **Tokenising and parsing.** The source is split into tokens (including \`INDENT\`/\`DEDENT\` tokens derived from whitespace) and parsed by a PEG parser into an **Abstract Syntax Tree (AST)**. Invalid syntax raises \`SyntaxError\` before *any* line runs.
2. **Compiling.** The AST is compiled into a **code object** containing bytecode instructions, constants and names.
3. **Caching.** For *imported* modules (not the main script), the bytecode is saved to \`__pycache__/name.cpython-313.pyc\` so the next import can skip parsing if the source has not changed.
4. **Executing.** The CPython **evaluation loop** reads one bytecode instruction at a time and executes it, pushing and popping values on a per-frame value stack.

Packages are found via \`sys.path\`. Inside an activated virtual environment, \`sys.prefix\` points at the venv folder, so \`pip install\` writes into \`.venv/lib/python3.13/site-packages\` instead of the global one.`,

  subtopics: [
    {
      title: "Interactive REPL vs scripts",
      body: `Typing \`python\` with no arguments opens the **REPL** (Read-Eval-Print Loop). Each expression's value is echoed automatically, which makes it ideal for experiments. Python 3.13 ships a new default REPL with colour, multi-line editing and history; set \`PYTHON_BASIC_REPL=1\` to get the old one.

A **script** (\`python app.py\`) does not echo values: you must call \`print()\`. Use \`python -m module\` to run a module by its import name (e.g. \`python -m http.server\`, \`python -m pytest\`); this puts the current directory on \`sys.path\` and uses the interpreter you invoked, avoiding "wrong pip/pytest" confusion.`,
      code: {
        language: "python",
        code: `>>> 2 ** 10        # REPL echoes the value
1024
>>> name = "Ada"   # assignments print nothing
>>> name
'Ada'
>>> print(name)    # print shows str(), the echo shows repr()
Ada`,
      },
    },
    {
      title: "Virtual environments with venv and pip",
      body: `\`python -m venv .venv\` creates an environment. **Activating** it only adjusts your shell's \`PATH\` so that \`python\` and \`pip\` resolve to the venv's copies; you can also call \`.venv/bin/python\` directly without activating.

\`pip install requests\` downloads a **wheel** (a pre-built zip archive) from PyPI and unpacks it into the active environment's \`site-packages\`. \`pip freeze > requirements.txt\` records exact versions. Never commit the \`.venv\` folder; commit the dependency list instead.

> [!WARNING]
> Many Linux distributions and Homebrew mark the system Python as "externally managed" (PEP 668), so a bare \`pip install\` outside a venv fails with \`error: externally-managed-environment\`. That is a feature: create a venv.`,
      code: {
        language: "bash",
        code: `python3.13 -m venv .venv          # create
source .venv/bin/activate          # macOS/Linux (Windows: .venv\\Scripts\\activate)
python -m pip install requests     # install into .venv only
python -m pip freeze > requirements.txt
deactivate`,
      },
    },
    {
      title: "uv and pyproject.toml: the modern workflow",
      body: `**uv** is a fast, Rust-based tool from Astral that replaces \`pip\`, \`venv\`, \`pip-tools\` and \`pyenv\` for most projects. \`uv init\` creates a \`pyproject.toml\`; \`uv add httpx\` records the dependency, resolves versions, writes \`uv.lock\` and syncs \`.venv\`; \`uv run\` runs commands inside that environment, creating it if needed. \`uv python install 3.13\` even downloads interpreters.

**\`pyproject.toml\`** (PEP 518/621) is the standard project file: name, version, \`requires-python\`, dependencies and tool configuration (pytest, ruff, mypy). The **lockfile** pins the *entire* dependency tree, including transitive packages, so every machine installs identical versions.`,
      code: {
        language: "bash",
        code: `uv init invoice-tool && cd invoice-tool
uv add httpx               # updates pyproject.toml + uv.lock + .venv
uv add --dev pytest        # development-only dependency
uv run pytest              # runs inside the project environment
uv sync --locked           # CI: install exactly what uv.lock says`,
      },
    },
    {
      title: "Which Python am I running?",
      body: `Most "module not found" errors come from installing a package into one interpreter and running another. \`sys.executable\` tells you which interpreter is running, \`sys.prefix\` which environment is active, and \`sys.version_info\` the version. Comparing \`sys.prefix\` with \`sys.base_prefix\` tells you whether you are inside a venv.`,
      code: {
        language: "python",
        code: `import sys
print(sys.version_info[:2])            # (3, 13)
print(sys.prefix != sys.base_prefix)   # True inside a venv`,
      },
    },
  ],

  syntax: {
    body: "A minimal `pyproject.toml` for an application managed with uv (or any PEP 621 compliant tool):",
    code: {
      language: "text",
      filename: "pyproject.toml",
      code: `[project]
name = "invoice-tool"
version = "0.1.0"
requires-python = ">=3.13"
dependencies = [
    "httpx>=0.27",
]

[dependency-groups]
dev = ["pytest>=8"]

[tool.pytest.ini_options]
testpaths = ["tests"]`,
    },
  },

  examples: [
    {
      id: "first-script",
      title: "A first script and the main guard",
      level: "basic",
      language: "python",
      filename: "greet.py",
      code: `def greet(name: str) -> str:
    return f"Hello, {name}!"


if __name__ == "__main__":
    print(greet("Ada"))
    print(greet("Grace"))`,
      expectedOutput: `Hello, Ada!
Hello, Grace!`,
      explanation: "Run with `python greet.py`. When a file is executed directly, its `__name__` is `\"__main__\"`, so the block runs. When another module does `import greet`, `__name__` is `\"greet\"` and the prints are skipped, which makes the function reusable. The Modules lesson covers this in depth.",
    },
    {
      id: "syntax-error-stops-all",
      title: "A SyntaxError prevents every line from running",
      level: "basic",
      language: "python",
      filename: "broken.py",
      code: `print("line 1")
print("line 2"
print("line 3")`,
      expectedOutput: `  File "broken.py", line 2
    print("line 2"
         ^
SyntaxError: '(' was never closed`,
      explanation: "Because the whole file is parsed into an AST before execution starts, `line 1` is **not** printed. Compare this with a runtime error (e.g. `NameError`), which only stops execution at the line where it happens. The caret position and wording are from Python 3.13; older versions printed less helpful messages.",
    },
    {
      id: "disassemble",
      title: "Looking at the bytecode with dis",
      level: "intermediate",
      language: "python",
      code: `import dis

dis.dis("total = price * qty")`,
      expectedOutput: `  0           RESUME                   0

  1           LOAD_NAME                0 (price)
              LOAD_NAME                1 (qty)
              BINARY_OP                5 (*)
              STORE_NAME               2 (total)
              RETURN_CONST             0 (None)`,
      explanation: "The `dis` module shows the instructions CPython's evaluation loop executes. Two `LOAD_NAME`s push values onto the value stack, `BINARY_OP` pops both and pushes the product, and `STORE_NAME` binds the result to `total`. Opcode names change between versions (3.11 introduced `BINARY_OP`, 3.12 `RETURN_CONST`); this output is from 3.13, which hides byte offsets by default.",
    },
    {
      id: "pycache",
      title: "Where .pyc files come from",
      level: "intermediate",
      language: "bash",
      code: `$ ls
app.py  pricing.py
$ cat app.py
import pricing
print(pricing.with_vat(100))
$ python app.py
120.0
$ ls __pycache__
pricing.cpython-313.pyc`,
      expectedOutput: `120.0`,
      explanation: "Only the **imported** module `pricing` was cached; the main script `app.py` is compiled every run. The file name includes the implementation and version (`cpython-313`) so different interpreters do not clash. On the next import, CPython compares the source's modification time (or hash) stored in the `.pyc` header and reuses the bytecode if it is still valid. `.pyc` files speed up loading, not execution.",
    },
    {
      id: "uv-project",
      title: "Real-world: bootstrapping a reproducible project with uv",
      level: "real-world",
      language: "bash",
      code: `$ uv init weather-cli
Initialized project \`weather-cli\` at \`/home/ada/weather-cli\`
$ cd weather-cli
$ uv add httpx
$ uv add --dev pytest ruff
$ uv run python -c "import httpx, sys; print(sys.prefix.endswith('.venv'))"
True
$ git add pyproject.toml uv.lock .python-version src tests
# CI pipeline:
$ uv sync --locked && uv run pytest`,
      expectedOutput: `True`,
      explanation: "`uv add` keeps `pyproject.toml` (what you *want*) and `uv.lock` (what was *resolved*) in sync and installs into `.venv`. The `uv run` check prints `True` because the command runs with the project's venv interpreter. In CI, `--locked` fails the build if the lockfile is out of date, guaranteeing that tests run against the exact versions developers used. The venv itself is never committed.",
    },
  ],

  internals: `### Inside CPython

- **Code objects.** Each module, function and class body compiles to a \`types.CodeType\` holding bytecode (\`co_code\`), constants (\`co_consts\`), names (\`co_names\`) and local variable names (\`co_varnames\`). You can inspect them via \`func.__code__\`.
- **Frames and the evaluation loop.** Calling a function creates a frame with its own value stack and local slots. The C function \`_PyEval_EvalFrameDefault\` loops over instructions with a big dispatch \`switch\`. Exceptions unwind frames until a handler is found.
- **Specialising adaptive interpreter (3.11+).** CPython rewrites hot instructions in place into specialised versions (e.g. \`BINARY_OP\` becomes \`BINARY_OP_ADD_INT\` when it keeps seeing ints). This "quickening" made 3.11 roughly 25% faster on average. Python 3.13 adds an *experimental*, disabled-by-default JIT compiler and an experimental **free-threaded** build (\`python3.13t\`) without the Global Interpreter Lock.
- **The GIL.** In the default build, only one thread executes Python bytecode at a time. I/O releases it, so threads still help for I/O-bound work; CPU-bound parallelism uses \`multiprocessing\` (or the free-threaded build).

### Inside a venv

A venv is a directory with \`pyvenv.cfg\` (pointing to the base interpreter), a \`bin/python\` symlink or copy, and an empty \`site-packages\`. At startup, the \`site\` module sees \`pyvenv.cfg\` next to the executable and sets \`sys.prefix\` to the venv, so imports and installs use its \`site-packages\`.`,

  mistakes: [
    {
      title: "Installing with one interpreter, running with another",
      explanation: "`pip` on your PATH may belong to a different Python than `python`. Always install with `python -m pip` (or use `uv`), so the package goes into the interpreter you will actually run.",
      wrong: { language: "bash", code: `pip install requests        # which Python's pip?\npython3.13 app.py            # ModuleNotFoundError: No module named 'requests'` },
      right: { language: "bash", code: `python3.13 -m venv .venv\n.venv/bin/python -m pip install requests\n.venv/bin/python app.py` },
    },
    {
      title: "Committing the virtual environment",
      explanation: "A venv contains absolute paths and platform-specific binaries; it breaks when moved to another machine. Commit `pyproject.toml` + lockfile and recreate the environment.",
      wrong: { language: "bash", code: `git add .venv   # hundreds of MB of machine-specific files` },
      right: { language: "bash", code: `echo ".venv/" >> .gitignore\ngit add pyproject.toml uv.lock` },
    },
    {
      title: "Naming your file after a standard-library module",
      explanation: "The script's own directory comes first on `sys.path`. A file called `random.py` or `json.py` shadows the real module, and `import random` imports *your* file. Python 3.13 now prints a hint when this happens, but the fix is to rename the file.",
      wrong: { language: "python", code: `# file: random.py\nimport random\nprint(random.randint(1, 6))  # AttributeError: module 'random' has no attribute 'randint'` },
      right: { language: "python", code: `# file: dice.py\nimport random\nprint(random.randint(1, 6))` },
    },
  ],

  bestPractices: [
    "Create one virtual environment per project (conventionally `.venv` in the project root) and never install packages into the system Python.",
    "Declare dependencies in `pyproject.toml` and commit a lockfile (`uv.lock`) so CI and production install identical versions.",
    "Use `python -m <tool>` (or `uv run <tool>`) so tools run with the interpreter you expect.",
    "Pin the interpreter version with `requires-python` and a `.python-version` file.",
    "Add `.venv/` and `__pycache__/` to `.gitignore`.",
  ],

  interview: [
    {
      question: "Is Python compiled or interpreted?",
      answer: "CPython does both: it compiles source code to bytecode (cached in `.pyc` files for imported modules) and then interprets that bytecode in a virtual machine. There is no separate ahead-of-time compile step to native code. PyPy adds JIT compilation to machine code, and 3.13 ships an experimental JIT in CPython.",
      level: "beginner",
    },
    {
      question: "What is a virtual environment and how does it work?",
      answer: "An isolated directory with its own `site-packages` and a link to a base interpreter. A `pyvenv.cfg` file next to the executable makes the `site` module set `sys.prefix` to the venv, so imports and `pip install` use the venv's packages. Activation only changes `PATH` for convenience.",
      level: "beginner",
    },
    {
      question: "What is the GIL and when does it matter?",
      answer: "The Global Interpreter Lock lets only one thread execute Python bytecode at a time in standard CPython. It simplifies memory management (reference counting) but prevents CPU-bound threads from running in parallel. I/O-bound threads are fine because blocking I/O releases the GIL. For CPU-bound work, use multiprocessing, native extensions that release the GIL, or the experimental free-threaded 3.13 build.",
      level: "intermediate",
    },
    {
      question: "What is the difference between pyproject.toml and a lockfile?",
      answer: "`pyproject.toml` declares *intent*: direct dependencies with version ranges (`httpx>=0.27`). A lockfile records the *resolution*: exact versions and hashes for every package, including transitive ones. Libraries publish ranges; applications deploy from the lockfile for reproducibility.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "self-check",
      id: "venv-setup",
      title: "Set up an isolated project",
      difficulty: "easy",
      language: "bash",
      prompt: "Create a project folder `stats-demo`, a virtual environment inside it, install `rich` into it, and write `main.py` that prints whether it runs inside a venv. Run it with the venv's interpreter and record the installed packages.",
      requirements: [
        "Use `python3.13 -m venv .venv` (or `uv venv`)",
        "Install with `python -m pip` from the venv (or `uv pip install`)",
        "`main.py` prints `sys.prefix != sys.base_prefix`",
        "Freeze dependencies to `requirements.txt`",
      ],
      input: "python main.py (venv activated)",
      expectedOutput: "inside venv: True",
      hints: [
        "A venv is just a folder; the interpreter lives at `.venv/bin/python` (or `.venv\\Scripts\\python.exe`).",
        "`sys.base_prefix` is the base installation, `sys.prefix` the active environment.",
        "`python -m pip freeze > requirements.txt` writes exact versions.",
      ],
      checklist: [
        "`.venv/` exists and is listed in `.gitignore`",
        "`.venv/bin/python -c \"import rich\"` succeeds, while the system Python may fail to import it",
        "Running `python main.py` with the venv active prints `inside venv: True`",
        "Running the same file with the system Python prints `inside venv: False`",
        "`requirements.txt` contains a pinned line like `rich==13.9.4`",
      ],
      solution: `mkdir stats-demo && cd stats-demo
python3.13 -m venv .venv
source .venv/bin/activate
python -m pip install rich
cat > main.py <<'PY'
import sys

print("inside venv:", sys.prefix != sys.base_prefix)
PY
python main.py            # inside venv: True
python -m pip freeze > requirements.txt
echo ".venv/" >> .gitignore`,
      explanation: "The venv's `pyvenv.cfg` causes `sys.prefix` to point at `.venv` while `sys.base_prefix` still points at the base installation, so the comparison is `True` only inside the environment. Installing with `python -m pip` guarantees the package lands in the interpreter you run.",
    },
    {
      kind: "self-check",
      id: "bytecode-explore",
      title: "Explore bytecode and the pyc cache",
      difficulty: "medium",
      language: "python",
      prompt: "Write a module `geometry.py` with a function `area(w, h)` and a script `run.py` that imports it and prints `area(3, 4)`. Run `run.py` twice. Then use `dis.dis(area)` to find the instruction that multiplies. Explain which files appear in `__pycache__` and why `run.py` itself is not there.",
      requirements: [
        "`geometry.py` defines `area(w, h)` returning `w * h`",
        "`run.py` prints `12`",
        "Show the `dis` output and identify the multiply instruction",
        "Explain the cache in two sentences",
      ],
      input: "python run.py",
      expectedOutput: "12",
      hints: [
        "Only imported modules are cached.",
        "In 3.11+ arithmetic is a single `BINARY_OP` instruction with an argument that names the operator.",
      ],
      checklist: [
        "`python run.py` prints `12`",
        "`__pycache__/geometry.cpython-313.pyc` exists after the first run; no `run.cpython-313.pyc`",
        "`dis.dis(area)` shows `LOAD_FAST w`, `LOAD_FAST h`, `BINARY_OP 5 (*)`, `RETURN_VALUE` (3.13 may combine the loads into `LOAD_FAST_LOAD_FAST`)",
        "Explanation says the main script is compiled in memory each run, while imports are cached keyed on source mtime/hash",
      ],
      solution: `# geometry.py
def area(w, h):
    return w * h

# run.py
import dis
from geometry import area

print(area(3, 4))   # 12
dis.dis(area)
# 3.13 output (abridged):
#   RESUME                   0
#   LOAD_FAST_LOAD_FAST     1 (w, h)
#   BINARY_OP               5 (*)
#   RETURN_VALUE`,
      explanation: "`BINARY_OP 5 (*)` pops two values and pushes their product. CPython writes `.pyc` files only for imported modules because those are the ones likely to be loaded again unchanged; the entry script is compiled fresh each run. 3.13 fuses two consecutive local loads into one `LOAD_FAST_LOAD_FAST` superinstruction, an example of the interpreter optimising common instruction pairs.",
    },
  ],

  quiz: [
    {
      id: "q-run-stages",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What does CPython do first when you run `python app.py`?",
      options: ["Executes line 1 immediately", "Parses and compiles the whole file to bytecode", "Compiles the file to native machine code", "Downloads missing dependencies"],
      answer: 1,
      optionNotes: ["Nothing runs until the whole file has been parsed and compiled.", null, "CPython produces bytecode for its VM, not native code.", "Python never installs packages implicitly."],
      explanation: "CPython tokenises, parses and compiles the entire file into a code object, then the evaluation loop executes the bytecode. This is why a SyntaxError anywhere prevents all execution.",
    },
    {
      id: "q-pyc",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`.pyc` files make your code run faster once it has started executing.",
      answer: false,
      explanation: "`.pyc` files only skip the parse/compile step when importing. The bytecode executed is identical, so runtime speed is unchanged; only startup gets faster.",
    },
    {
      id: "q-wrong-pip",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You ran `pip install requests`, but `python3.13 app.py` fails with `ModuleNotFoundError: No module named 'requests'`. What is the most likely cause?",
      options: ["requests does not support 3.13", "`pip` belongs to a different interpreter than `python3.13`", "The `.pyc` cache is stale", "You must restart the computer"],
      answer: 1,
      explanation: "Each interpreter has its own site-packages. Use `python3.13 -m pip install requests` or a venv so the installer and the runtime match.",
    },
    {
      id: "q-lockfile",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about `pyproject.toml` and `uv.lock` are true? (Select all that apply)",
      options: [
        "`pyproject.toml` lists direct dependencies, usually with version ranges",
        "`uv.lock` pins exact versions of transitive dependencies too",
        "The `.venv` folder should be committed so others get the same packages",
        "`uv sync --locked` fails if the lockfile is out of date",
      ],
      answers: [0, 1, 3],
      explanation: "The project file declares intent, the lockfile records the full resolution. The venv is a local artefact rebuilt from the lockfile; it must not be committed.",
    },
    {
      id: "q-main-name",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the guard: `if __name__ == \"________\":` (just the string value)",
      accepted: ["__main__"],
      explanation: "A module executed directly has `__name__ == \"__main__\"`; an imported module's `__name__` is its import name.",
    },
  ],

  recap: [
    "CPython parses the whole file, compiles it to bytecode, then runs the bytecode in an evaluation loop.",
    "Imported modules are cached as `__pycache__/*.cpython-313.pyc`; this speeds up loading, not execution.",
    "A virtual environment isolates a project's packages; activation only changes PATH.",
    "`pyproject.toml` declares dependencies; a lockfile pins the full tree for reproducible installs.",
    "Use `python -m pip` or `uv` so the installer matches the interpreter.",
  ],

  flashcards: [
    { id: "fc-cpython", kind: "definition", front: "What is CPython?", back: "The reference implementation of Python, written in C. It compiles source to bytecode and interprets it." },
    { id: "fc-venv", kind: "syntax", front: "Create and use a venv", back: "`python3.13 -m venv .venv`, then `source .venv/bin/activate` (or call `.venv/bin/python` directly)." },
    { id: "fc-uv", kind: "concept", front: "What does `uv add httpx` do?", back: "Adds `httpx` to `pyproject.toml`, resolves and writes `uv.lock`, and installs it into `.venv`." },
    { id: "fc-gil", kind: "interview", front: "What does the GIL prevent?", back: "Two threads executing Python bytecode simultaneously in standard CPython, so CPU-bound threads do not run in parallel." },
    { id: "fc-shadow", kind: "mistake", front: "Why does `import json` fail in your `json.py`?", back: "The script's directory is first on `sys.path`, so your file shadows the standard-library module. Rename it." },
  ],

  references: [
    { label: "Python docs: Using Python on Unix platforms / venv", url: "https://docs.python.org/3/library/venv.html" },
    { label: "Python docs: dis - Disassembler for Python bytecode", url: "https://docs.python.org/3/library/dis.html" },
    { label: "Python Packaging User Guide: pyproject.toml", url: "https://packaging.python.org/en/latest/guides/writing-pyproject-toml/" },
    { label: "uv documentation", url: "https://docs.astral.sh/uv/" },
    { label: "What's New in Python 3.13", url: "https://docs.python.org/3/whatsnew/3.13.html" },
  ],
};

const syntaxAndObjectModel: Lesson = {
  slug: "syntax-and-object-model",
  title: "Syntax, Indentation and the Object Model: Names Bind to Objects",
  level: "beginner",
  minutes: 35,
  summary: "Learn Python's indentation-based syntax and its core mental model: every value is an object, and variables are names bound to those objects.",
  objectives: [
    "Write correctly indented blocks and explain how the parser uses indentation",
    "Explain that assignment binds a name to an object and never copies",
    "Distinguish mutable and immutable objects and predict aliasing effects",
    "Choose correctly between `is` and `==`",
  ],
  keyConcepts: ["Indentation blocks", "Names and bindings", "Identity, type, value", "Mutability", "Aliasing", "is vs ==", "Reference counting"],

  what: `Python uses **indentation** instead of braces to group statements into blocks. A colon (\`:\`) ends the header of a compound statement (\`if\`, \`for\`, \`def\`, \`class\`, \`with\`…) and the following, more-indented lines form its body.

Python's **object model** is simple and uniform: **everything is an object** (numbers, strings, functions, classes, modules). Every object has an **identity** (\`id()\`), a **type** (\`type()\`) and a **value**. A **variable is just a name bound to an object**. Assignment (\`b = a\`) makes a second name refer to the *same* object; it never copies.`,

  why: `Most confusing Python bugs come from a wrong mental model of variables:

- Appending to a list "inside a function" changes the caller's list, because both names refer to the same object.
- A list stored in a "constant" default argument grows across calls.
- Copying a nested structure with \`list(x)\` still shares inner lists.
- \`x is 1000\` sometimes works in the REPL and fails in production.

If you think "names are labels attached to objects", all of these become predictable. Indentation matters for the same reason: it *is* the syntax, so mixing tabs and spaces or mis-indenting a line changes what the program means (or stops it compiling).`,

  how: `**Indentation.** The tokenizer compares the leading whitespace of each logical line with a stack of indentation levels. A deeper level emits an \`INDENT\` token, a shallower one emits one \`DEDENT\` per level popped. If a dedent does not match any level on the stack you get \`IndentationError\`; mixing tabs and spaces inconsistently raises \`TabError\`. Inside brackets \`()\`, \`[]\`, \`{}\` lines can continue freely, because the tokenizer ignores indentation until the bracket closes.

**Binding.** \`x = [1, 2]\` evaluates the right side, creating a list object, then stores a reference to it under the name \`x\` in the current namespace (a dict for modules, a fast array slot for function locals). \`y = x\` copies the *reference*. \`x += [3]\` on a list mutates the object in place (via \`__iadd__\`), so \`y\` sees it. On an int, \`x += 1\` creates a new int object and rebinds \`x\`, because ints are immutable.

**Lifetime.** CPython counts references to each object. When the count reaches zero the object is freed immediately; a separate cyclic garbage collector finds unreachable reference cycles.`,

  subtopics: [
    {
      title: "Blocks, statements and line continuation",
      body: `Use **4 spaces** per level (PEP 8). A block must contain at least one statement; use \`pass\` as an empty body. Long expressions continue across lines inside brackets (preferred) or with a trailing backslash (avoid). Comments start with \`#\`; there is no block-comment syntax, and a string literal as the first statement of a module, function or class becomes its **docstring** (\`__doc__\`).

Statements (\`x = 1\`, \`return\`, \`import\`) do something; expressions (\`a + b\`, \`f(x)\`) produce a value. Assignment is a statement, which is why \`if x = 5:\` is a syntax error (the walrus operator \`:=\` exists for the rare cases where you need assignment inside an expression).`,
      code: {
        language: "python",
        code: `def shipping_cost(weight_kg: float, express: bool) -> float:
    """Return the shipping cost in euros."""
    if weight_kg <= 0:
        raise ValueError("weight must be positive")
    base = (
        4.99
        + weight_kg * 1.20      # continuation inside parentheses
    )
    if express:
        base *= 2
    return round(base, 2)`,
      },
    },
    {
      title: "Identity, type and value",
      body: `\`id(obj)\` returns an integer unique among *currently alive* objects (in CPython, its memory address). \`type(obj)\` returns its class. The value is what \`==\` compares.

- \`a == b\` calls \`a.__eq__(b)\`: **are the values equal?** Classes decide what that means.
- \`a is b\` compares identities: **are these the same object?** It cannot be overridden and is very fast.

Use \`is\` only for singletons: \`None\`, \`True\`, \`False\`, \`Ellipsis\`, or sentinel objects you create. Use \`==\` for everything else, including numbers and strings.`,
      code: {
        language: "python",
        code: `a = [1, 2, 3]
c = [1, 2, 3]
print(a == c, a is c)   # True False: equal values, different objects
print(type(a), type(len))
# <class 'list'> <class 'builtin_function_or_method'>`,
      },
    },
    {
      title: "Mutable vs immutable types",
      body: `**Immutable:** \`int\`, \`float\`, \`complex\`, \`bool\`, \`str\`, \`bytes\`, \`tuple\`, \`frozenset\`, \`None\`. Operations return *new* objects.
**Mutable:** \`list\`, \`dict\`, \`set\`, \`bytearray\`, most user-defined class instances. Methods like \`append\`, \`update\`, \`add\` change the object in place.

Immutability is shallow: a tuple cannot change which objects it holds, but a list *inside* a tuple can still be mutated. Only objects whose value can never change (and that define \`__hash__\`) can be dict keys or set members; that is why \`list\` is unhashable.`,
    },
    {
      title: "Function calls: pass by object reference",
      body: `Python is neither "pass by value" nor "pass by reference" in the C++ sense. A parameter is a **new local name bound to the same object** the caller passed ("call by sharing"). Mutating that object is visible to the caller; **rebinding** the parameter (\`cart = [...]\`) only changes the local name.

This is the single most useful rule for reading Python code: *mutation is shared, rebinding is local.*`,
      code: {
        language: "python",
        code: `def add_item(cart):
    cart.append("apple")   # mutates the caller's list

def reset(cart):
    cart = []              # rebinds the local name only

items = []
add_item(items)
reset(items)
print(items)   # ['apple']`,
      },
    },
  ],

  syntax: {
    body: "Compound statements share one shape: a header ending in `:` followed by an indented block.",
    code: {
      language: "python",
      code: `# header:
#     body (indented, at least one statement)

for order in orders:
    if order.total > 100:
        apply_discount(order)
    else:
        pass            # explicit empty block

x = y = []              # two names, ONE list object
a, b = 1, 2             # tuple unpacking binds two names
a, b = b, a             # swap without a temporary
value is None           # identity check for singletons
value == 0              # equality check for values`,
    },
  },

  examples: [
    {
      id: "aliasing",
      title: "Two names, one list",
      level: "basic",
      language: "python",
      code: `a = [1, 2, 3]
b = a
b.append(4)
print(a)
print(a is b, id(a) == id(b))`,
      expectedOutput: `[1, 2, 3, 4]
True True`,
      explanation: "`b = a` does not copy the list; it binds a second name to the same object. Appending through `b` mutates that one object, so `a` shows the change. `is` confirms they share an identity.",
    },
    {
      id: "immutable-rebind",
      title: "Immutable values are rebound, not changed",
      level: "basic",
      language: "python",
      code: `x = 10
y = x
y += 1
print(x, y)

s = "data"
t = s
t += ".csv"
print(s, t)`,
      expectedOutput: `10 11
data data.csv`,
      explanation: "Ints and strings are immutable, so `+=` cannot modify the object. It computes a new object and rebinds `y` (or `t`). The original name still refers to the old object. Compare with the list example where `+=`/`append` mutated in place.",
    },
    {
      id: "tuple-with-list",
      title: "Shallow immutability: a list inside a tuple",
      level: "intermediate",
      language: "python",
      code: `point = (1, [2, 3])
point[1].append(4)
print(point)

try:
    point[1] += [5]
except TypeError as exc:
    print("TypeError:", exc)
print(point)`,
      expectedOutput: `(1, [2, 3, 4])
TypeError: 'tuple' object does not support item assignment
(1, [2, 3, 4, 5])`,
      explanation: "The tuple holds a reference to a list; the list itself is mutable. The famous `+=` puzzle: `point[1] += [5]` first calls `list.__iadd__` (which **succeeds** and extends the list in place), then tries to store the result back into `point[1]`, which raises because tuples do not support item assignment. The error is raised *and* the list was changed.",
    },
    {
      id: "is-vs-eq",
      title: "Why `is` must not compare numbers or strings",
      level: "intermediate",
      language: "python",
      code: `a = 256
b = 256
print(a is b)          # small ints are cached

big = int("1000")
other = int("1000")
print(big == other, big is other)

value = None
print(value is None)`,
      expectedOutput: `True
True False
True`,
      explanation: "CPython pre-allocates ints from -5 to 256, so all names bound to 256 share one object. Larger ints created at runtime are separate objects, so `is` returns `False` even though `==` is `True`. This caching is an implementation detail and can differ between versions or between REPL and script (where the compiler may merge equal constants). Always use `==` for values and `is` only for singletons like `None`.",
    },
    {
      id: "shared-grid",
      title: "Real-world: the shared-row grid bug",
      level: "real-world",
      language: "python",
      code: `# Building a 3x3 board for a game
board = [[" "] * 3] * 3
board[0][0] = "X"
print(board)

board = [[" "] * 3 for _ in range(3)]
board[0][0] = "X"
print(board)`,
      expectedOutput: `[['X', ' ', ' '], ['X', ' ', ' '], ['X', ' ', ' ']]
[['X', ' ', ' '], [' ', ' ', ' '], [' ', ' ', ' ']]`,
      explanation: "`[row] * 3` repeats the *reference* to one row list three times, so changing a cell appears in every row. The comprehension evaluates `[\" \"] * 3` on each iteration, creating three independent row objects. The inner `[\" \"] * 3` is safe because strings are immutable.",
    },
  ],

  visualization: {
    id: "js-reference-vs-value",
    caption: "This JavaScript visualization shows the same model Python uses for all values: variables hold references to objects on the heap. Assigning a variable copies the reference, so two names can point at one mutable object. In Python, even numbers are objects, but because they are immutable the difference is never observable through mutation.",
  },

  internals: `### Objects in CPython

Every object starts with a header (\`PyObject\`) containing a **reference count** and a pointer to its **type object**. Names in a namespace hold pointers to these objects, never the objects themselves.

- **Reference counting.** Binding a name, storing in a list or passing an argument increments the count; unbinding (\`del\`, rebinding, leaving a function) decrements it. At zero, the object is deallocated immediately, which is why files closed by going out of scope "usually" get closed promptly in CPython (but use \`with\` anyway).
- **Cyclic GC.** Reference counting cannot free cycles (\`a.self = a\`). The \`gc\` module runs a generational collector that finds groups of objects only referenced by each other.
- **Interning and caching.** Small ints (-5..256) are preallocated singletons. Identifier-like string constants are often *interned* (shared). Code objects also share equal constants. These are optimisations, not language guarantees: that is exactly why \`is\` on values is unreliable.
- **Immortal objects (3.12+).** \`None\`, \`True\`, small ints and some other core objects are *immortal*: their reference count is never changed, which avoids cache-line contention and helps the free-threaded build.

### Namespaces

Module globals live in a dict (\`globals()\`). Function locals are stored in a fixed array of slots indexed by the compiler, which is why local variable access (\`LOAD_FAST\`) is faster than global access (\`LOAD_GLOBAL\`).`,

  mistakes: [
    {
      title: "Using `is` to compare values",
      explanation: "`is` checks identity. It only appears to work for small ints or interned strings because of caching. Python 3.8+ even emits `SyntaxWarning: \"is\" with a literal`.",
      wrong: { language: "python", code: `if status is "active":   # SyntaxWarning, may be False\n    ...\nif count is 1000:\n    ...` },
      right: { language: "python", code: `if status == "active":\n    ...\nif result is None:       # 'is' is correct for None\n    ...` },
    },
    {
      title: "Expecting assignment to copy",
      explanation: "Assignment only binds a name. To get an independent list use `list(x)`, `x.copy()` or `x[:]` (shallow), or `copy.deepcopy(x)` for nested structures.",
      wrong: { language: "python", code: `defaults = ["a", "b"]\nsettings = defaults\nsettings.append("c")   # defaults changed too` },
      right: { language: "python", code: `defaults = ["a", "b"]\nsettings = defaults.copy()\nsettings.append("c")   # defaults unchanged` },
    },
    {
      title: "Mixing tabs and spaces",
      explanation: "Python 3 refuses ambiguous mixes with `TabError`. Configure your editor to insert 4 spaces and let a formatter (ruff format or black) enforce it.",
      wrong: { language: "python", code: `def f():\n\tif True:\n        return 1   # tab on one line, spaces on the next: TabError` },
      right: { language: "python", code: `def f():\n    if True:\n        return 1` },
    },
  ],

  bestPractices: [
    "Indent with 4 spaces and let a formatter (`ruff format` or `black`) handle layout.",
    "Use `is` / `is not` only for `None`, `True`, `False` and sentinel objects; use `==` for values.",
    "Treat function arguments as read-only unless the function's name and docstring say it mutates them; return new objects instead.",
    "Prefer immutable types (tuples, frozen dataclasses, frozensets) for data that should not change; they are safer to share.",
    "Copy explicitly (`.copy()`, `copy.deepcopy`) when you need an independent object and comment why.",
  ],

  interview: [
    {
      question: "Is Python pass-by-value or pass-by-reference?",
      answer: "Neither: it is *call by sharing* (pass by object reference). The parameter is a new name bound to the caller's object. Mutating the object is visible to the caller; rebinding the parameter is not.",
      level: "beginner",
    },
    {
      question: "What is the difference between `is` and `==`?",
      answer: "`==` compares values via `__eq__` and can be customised. `is` compares identity (same object) and cannot be overridden. Use `is` for singletons like `None`; small-int and string caching makes `is` on values unreliable.",
      level: "beginner",
    },
    {
      question: "Why can't a list be a dictionary key, but a tuple can?",
      answer: "Dict keys must be hashable, with a hash that never changes during their lifetime. Lists are mutable, so their hash would change when mutated; `list.__hash__` is `None`. Tuples are immutable and hashable *if all their elements are hashable*: `(1, [2])` is not.",
      level: "intermediate",
    },
    {
      question: "How does CPython free memory?",
      answer: "Primarily by reference counting: each object tracks how many references point to it and is freed when that reaches zero. A generational cyclic garbage collector handles reference cycles. Small allocations come from the `pymalloc` arena allocator.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "self-check",
      id: "predict-aliasing",
      title: "Predict the output, then explain",
      difficulty: "easy",
      language: "python",
      prompt: `Without running it, predict what this program prints. Then run it and explain each line using the words *bind*, *mutate* and *rebind*.

\`\`\`python
def update(scores, bonus):
    scores.append(bonus)
    bonus = bonus * 2
    scores = scores + [bonus]
    return scores

mine = [10]
b = 5
result = update(mine, b)
print(mine)
print(b)
print(result)
print(result is mine)
\`\`\``,
      requirements: ["Write down 4 predicted lines before running", "Explain why `mine` and `result` differ", "Explain why `b` is unchanged"],
      hints: [
        "`append` mutates; `+` creates a new list.",
        "After `scores = scores + [bonus]`, the local name `scores` refers to a brand-new list.",
      ],
      checklist: [
        "Line 1 is `[10, 5]` (append mutated the caller's list)",
        "Line 2 is `5` (ints are immutable; `bonus = bonus * 2` rebinds a local name)",
        "Line 3 is `[10, 5, 10]` (a new list built by `+`)",
        "Line 4 is `False` (`result` is the new list, not `mine`)",
      ],
      solution: `[10, 5]
5
[10, 5, 10]
False

# scores and mine are bound to the same list, so append is visible.
# bonus = bonus * 2 rebinds the local name bonus to 10; b still refers to 5.
# scores + [bonus] creates a NEW list and rebinds the local scores to it;
# that new list is returned, so result is not mine.`,
      explanation: "Call by sharing: parameters are new names for the caller's objects. Mutation affects the shared object; rebinding only changes which object the local name refers to.",
    },
    {
      kind: "self-check",
      id: "safe-board",
      title: "Build an independent grid and copy it safely",
      difficulty: "medium",
      language: "python",
      prompt: "Write `make_grid(rows, cols, fill)` that returns a list of `rows` independent row lists, and `snapshot(grid)` that returns a copy which is not affected when the original's cells change. Demonstrate that modifying `grid[0][0]` changes neither another row nor the snapshot.",
      requirements: [
        "Rows must be independent objects (no `[[fill] * cols] * rows`)",
        "`snapshot` must copy the inner lists, not just the outer list",
        "Print the grid and snapshot after modifying one cell",
      ],
      input: "g = make_grid(2, 3, 0); s = snapshot(g); g[0][0] = 9",
      expectedOutput: "[[9, 0, 0], [0, 0, 0]]\n[[0, 0, 0], [0, 0, 0]]",
      hints: [
        "A list comprehension evaluates its expression once per iteration.",
        "`grid.copy()` is shallow; copy each row (`[row.copy() for row in grid]`) or use `copy.deepcopy`.",
      ],
      checklist: [
        "`make_grid(2, 3, 0)` returns `[[0, 0, 0], [0, 0, 0]]`",
        "`g[0] is g[1]` is `False`",
        "After `g[0][0] = 9`, `print(g)` shows `[[9, 0, 0], [0, 0, 0]]`",
        "`print(s)` still shows `[[0, 0, 0], [0, 0, 0]]`",
      ],
      solution: `def make_grid(rows, cols, fill):
    return [[fill] * cols for _ in range(rows)]


def snapshot(grid):
    return [row.copy() for row in grid]


g = make_grid(2, 3, 0)
s = snapshot(g)
g[0][0] = 9
print(g)            # [[9, 0, 0], [0, 0, 0]]
print(s)            # [[0, 0, 0], [0, 0, 0]]
print(g[0] is g[1]) # False`,
      explanation: "The comprehension creates a fresh row each iteration. `[fill] * cols` is safe only because `fill` is assumed immutable; with a mutable fill value you would also need to create it per cell. Copying each row produces a two-level copy, equivalent to `deepcopy` for a grid of immutable values but faster.",
    },
  ],

  quiz: [
    {
      id: "q-alias-output",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does this print?",
      code: { language: "python", code: `x = [1, 2]\ny = x\ny = y + [3]\nprint(x)` },
      options: ["[1, 2]", "[1, 2, 3]", "[3]", "TypeError"],
      answer: 0,
      optionNotes: [null, "`y + [3]` creates a new list and rebinds `y`; `x` is untouched. `y += [3]` would have mutated.", null, null],
      explanation: "`+` builds a new list. Rebinding `y` does not affect the object `x` refers to.",
    },
    {
      id: "q-is-none",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which comparison is idiomatic and always correct?",
      options: ["`if name is \"admin\":`", "`if count is 0:`", "`if result is None:`", "`if items is []:`"],
      answer: 2,
      explanation: "`None` is a singleton, so identity comparison is correct (and recommended by PEP 8). The others compare values by identity, which is unreliable; `items is []` is always `False` because `[]` creates a new list.",
    },
    {
      id: "q-hashable",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these can be used as dictionary keys? (Select all that apply)",
      options: ["`(1, 2)`", "`[1, 2]`", "`\"id\"`", "`(1, [2])`", "`frozenset({1, 2})`"],
      answers: [0, 2, 4],
      explanation: "Keys must be hashable. Lists are not hashable, and a tuple is hashable only if all of its elements are, so `(1, [2])` fails with `TypeError: unhashable type: 'list'`.",
    },
    {
      id: "q-indent",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "What happens when this file runs?",
      code: { language: "python", code: `def total(xs):\n    s = 0\n    for x in xs:\n        s += x\n      return s` },
      options: ["Returns the sum", "Returns after the first element", "IndentationError before anything runs", "Returns None"],
      answer: 2,
      explanation: "The `return` is dedented to a level (6 spaces) that matches no enclosing block (4 or 8), so the tokenizer raises `IndentationError: unindent does not match any outer indentation level` during compilation.",
    },
    {
      id: "q-tuple-iadd",
      format: "boolean",
      category: "output",
      difficulty: "hard",
      prompt: "After `t = ([1],)` and a caught `t[0] += [2]`, `t` equals `([1, 2],)`.",
      answer: true,
      explanation: "`+=` first calls `list.__iadd__`, which extends the list in place, then the item assignment to the tuple raises `TypeError`. The mutation already happened.",
    },
  ],

  recap: [
    "Indentation defines blocks; the tokenizer turns it into INDENT/DEDENT tokens. Use 4 spaces.",
    "Every value is an object with identity, type and value; variables are names bound to objects.",
    "Assignment and argument passing never copy: mutation is shared, rebinding is local.",
    "Immutable: int, float, str, bytes, tuple, frozenset. Mutable: list, dict, set, most instances.",
    "`==` compares values, `is` compares identity; use `is` only for None and other singletons.",
    "CPython frees objects by reference counting plus a cyclic garbage collector.",
  ],

  flashcards: [
    { id: "fc-binding", kind: "concept", front: "What does `b = a` do in Python?", back: "Binds the name `b` to the same object `a` refers to. No copy is made." },
    { id: "fc-is", kind: "definition", front: "`is` vs `==`", back: "`is`: same object (identity). `==`: equal values (`__eq__`)." },
    { id: "fc-sharing", kind: "interview", front: "Python's argument passing model", back: "Call by sharing: mutating a parameter's object is visible to the caller; rebinding the parameter is not." },
    { id: "fc-grid", kind: "mistake", front: "Why is `[[0] * 3] * 3` a bug?", back: "It repeats one inner list reference three times; use `[[0] * 3 for _ in range(3)]`." },
    { id: "fc-immutable", kind: "definition", front: "Name five immutable built-in types", back: "int, float, str, tuple, frozenset (also bytes, bool, None)." },
  ],

  references: [
    { label: "Python docs: Data model (objects, values and types)", url: "https://docs.python.org/3/reference/datamodel.html" },
    { label: "Python docs: Lexical analysis (indentation)", url: "https://docs.python.org/3/reference/lexical_analysis.html#indentation" },
    { label: "PEP 8: Style Guide for Python Code", url: "https://peps.python.org/pep-0008/" },
    { label: "Python FAQ: How do I write a function with output parameters?", url: "https://docs.python.org/3/faq/programming.html#how-do-i-write-a-function-with-output-parameters-call-by-reference" },
  ],
};

const gettingStarted: Module = {
  slug: "getting-started",
  title: "Getting Started: Running Python and Its Object Model",
  level: "beginner",
  introduction: `This module gives you a working Python 3.13 setup and the two mental models everything else depends on: how CPython turns a \`.py\` file into running bytecode, and how names bind to objects. You will create isolated environments with venv and uv, read bytecode with \`dis\`, and learn to predict aliasing and mutation bugs before they happen.`,
  objectives: [
    "Install Python 3.13 and manage project dependencies with venv, pip and uv",
    "Explain how CPython parses, compiles, caches and executes code",
    "Write correctly indented Python and explain how blocks are parsed",
    "Predict the effects of binding, mutation, rebinding and `is` vs `==`",
  ],
  lessons: [pythonRuntimeAndSetup, syntaxAndObjectModel],
  quiz: [
    {
      id: "m1-syntaxerror",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "A file prints `\"start\"` on line 1 and has a missing closing parenthesis on line 5. What appears when you run it?",
      options: ["`start` then a SyntaxError", "Only a SyntaxError", "`start` and the rest of the output", "A warning, then normal output"],
      answer: 1,
      explanation: "CPython compiles the entire file before executing it, so a SyntaxError prevents line 1 from running.",
    },
    {
      id: "m1-venv-commit",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "You should commit the `.venv` folder so teammates get the same packages.",
      answer: false,
      explanation: "Commit `pyproject.toml` and the lockfile; each machine recreates the venv (`uv sync`). Venvs contain machine-specific paths and binaries.",
    },
    {
      id: "m1-mutation",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "python", code: `def f(d):\n    d["n"] = 1\n    d = {}\n\nconfig = {}\nf(config)\nprint(config)` },
      options: ["{}", "{'n': 1}", "None", "KeyError"],
      answer: 1,
      explanation: "The mutation `d[\"n\"] = 1` affects the shared dict. Rebinding `d = {}` afterwards only changes the local name.",
    },
    {
      id: "m1-gil",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A CPU-heavy image-resizing loop does not get faster with 8 threads in standard CPython 3.13. Why?",
      options: ["Threads are not supported in Python", "The GIL lets only one thread execute bytecode at a time", "The `.pyc` cache is disabled for threads", "Images must be processed with asyncio"],
      answer: 1,
      explanation: "In the default build the GIL serialises bytecode execution. Use `multiprocessing`/`ProcessPoolExecutor`, a library that releases the GIL, or the experimental free-threaded build.",
    },
    {
      id: "m1-tools",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which commands install a package into the project's environment rather than a global interpreter? (Select all that apply)",
      options: ["`.venv/bin/python -m pip install httpx`", "`uv add httpx`", "`sudo pip install httpx`", "`python -m pip install httpx` with the venv activated"],
      answers: [0, 1, 3],
      explanation: "All of these target the project venv except `sudo pip`, which installs into the system Python and can break OS tools.",
    },
  ],
  assignment: {
    title: "A reproducible mini-project with an aliasing demo",
    brief: "Create a uv-managed project `object-lab` whose `main.py` demonstrates binding, mutation, rebinding and identity with clear printed labels. A teammate must be able to clone it and run it with one command.",
    requirements: [
      "Project created with `uv init`, Python pinned to 3.13 in `requires-python` and `.python-version`",
      "`main.py` demonstrates: aliasing a list, rebinding an int, a list inside a tuple, and `is` vs `==` for a large int",
      "Each demonstration prints a label and its result",
      "`.venv/` and `__pycache__/` are ignored by git; `uv.lock` is committed",
    ],
    acceptanceCriteria: [
      "`uv run python main.py` works on a fresh clone without manual setup",
      "Output for each demo matches a written prediction in the README",
      "The README explains in one sentence each why each result occurs, using the words bind, mutate and rebind",
    ],
    stretchGoals: ["Add `dis.dis` output for one function and annotate what each instruction does", "Show `sys.getrefcount` before and after creating an extra alias"],
  },
  summary: [
    "CPython compiles source to bytecode (cached for imports) and interprets it; a SyntaxError stops the whole file.",
    "Virtual environments and lockfiles make dependencies isolated and reproducible; uv automates both.",
    "Indentation is syntax: 4 spaces, never mixed with tabs.",
    "Names bind to objects; mutation is shared between aliases, rebinding is local; use `is` only for singletons.",
  ],
};

export default gettingStarted;
