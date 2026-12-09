import type { Lesson } from "@/types/content";

const importsAndTheModuleSystem: Lesson = {
  slug: "imports-and-the-module-system",
  title: "Imports and the Module System: sys.path, Packages and Circular Imports",
  level: "intermediate",
  minutes: 45,
  summary: "Understand exactly what `import` does (sys.modules, finders, loaders, sys.path), organise code into packages with absolute and relative imports, and diagnose circular and shadowed imports.",
  objectives: [
    "Describe the steps of the import system: sys.modules cache, finders, loaders and module execution",
    "Predict where Python looks for a module from the order of `sys.path`",
    "Structure code as packages using `__init__.py`, absolute and relative imports, and `__all__`",
    "Explain why `python -m pkg.module` differs from `python pkg/module.py`",
    "Diagnose and fix circular imports, and load modules dynamically or lazily with `importlib`",
  ],
  keyConcepts: ["Module object", "sys.modules", "sys.path", "Finder / loader / spec", "Package and __init__.py", "Namespace package", "Relative import", "python -m", "Circular import", "importlib", "__all__"],

  what: `A **module** is a namespace of Python objects loaded from a source: usually a \`.py\` file, but also a compiled extension (\`.so\`/\`.pyd\`), a built-in compiled into the interpreter (\`sys\`, \`builtins\`) or a file inside a zip archive. At run time a module is just an object of type \`module\` whose attributes are the global names defined by its code.

A **package** is a module that can contain other modules. On disk a *regular package* is a directory with an \`__init__.py\`; a *namespace package* is a directory without one. Packages give modules dotted names such as \`shop.billing.invoices\`.

The **import system** is the machinery behind \`import\` and \`from ... import\`: it finds the module, creates the module object, executes its code once, caches it, and binds a name in the importing scope.`,

  why: `Every program beyond a single script is split across modules, and almost every "it works on my machine" bug in Python involves imports:

- \`ModuleNotFoundError\` because the code was run from a different directory or with a different interpreter.
- A file named \`random.py\` or \`email.py\` in the project silently **shadowing** the standard library.
- \`ImportError: cannot import name 'X' from partially initialized module\` caused by a **circular import** between two modules that grew into each other.
- Slow CLI start-up because a heavy library (pandas, torch) is imported at module level even for \`--help\`.

Knowing the precise rules lets you lay out packages that import the same way in tests, scripts, containers and installed wheels, and fix these errors in minutes instead of by trial and error.`,

  how: `\`import shop.billing\` performs these steps:

1. **Check the cache.** Look up \`"shop.billing"\` in **\`sys.modules\`** (a dict of every module imported so far). If present, use it: module code runs **only once per process**.
2. **Import parents first.** \`shop\` is imported (and its \`__init__.py\` executed) before \`shop.billing\`.
3. **Find.** Ask each **finder** in \`sys.meta_path\` for a **module spec**. The built-in finders check built-in modules, frozen modules, then the **path-based finder**, which searches each directory in \`sys.path\` (for a top-level module) or the parent package's \`__path__\` (for a submodule).
4. **Create and cache.** The spec's **loader** creates an empty module object, sets \`__name__\`, \`__file__\`, \`__spec__\`, \`__package__\`, and inserts it into \`sys.modules\` **before** running its code.
5. **Execute.** The loader runs the module's code (bytecode, from \`__pycache__\` if fresh) with the module's \`__dict__\` as globals.
6. **Bind.** \`import shop.billing\` binds the top-level name \`shop\` in your namespace; \`from shop.billing import Invoice\` binds \`Invoice\`, falling back to importing \`shop.billing.Invoice\` as a submodule if it is not an attribute.

Because step 4 happens before step 5, a module that is still executing is already visible in \`sys.modules\`: this is exactly what makes circular imports *partially* work, and fail in confusing ways.`,

  subtopics: [
    {
      title: "sys.modules and sys.path",
      body: `\`sys.modules\` is the process-wide cache. Importing the same module from ten places executes it once; all importers share the same module object, which is why module-level state behaves like a singleton. Deleting a key forces the next import to re-execute (tests occasionally do this; \`importlib.reload()\` re-executes in place).

\`sys.path\` is the list of directories searched for **top-level** modules, in order, first match wins:

1. The directory of the script being run (\`python app/main.py\` → \`app/\`), or the **current directory** for \`python -m\`, \`python -c\` and the REPL. Since 3.11, \`python -P\` or \`PYTHONSAFEPATH=1\` omits this entry.
2. Directories in the \`PYTHONPATH\` environment variable.
3. The standard library (\`lib/python3.13\`, plus its zip and \`lib-dynload\`).
4. \`site-packages\` of the active environment, plus any \`.pth\` file entries (editable installs use these).

Because entry 1 comes before the standard library, a local file named \`json.py\` hides the real \`json\` module.`,
      code: {
        language: "python",
        code: `import sys, json

print(json is sys.modules["json"])   # True: the cached module object
print(sys.path[0])                   # e.g. /home/ada/project (script dir)
print("json" in sys.stdlib_module_names)   # True (3.10+): useful to detect shadowing`,
      },
    },
    {
      title: "Packages, __init__.py and namespace packages",
      body: `A **regular package** is a directory with \`__init__.py\`. Importing the package runs \`__init__.py\`; its globals become the package's attributes. Keep it small: re-export the public API and set \`__all__\`, but avoid heavy work, because every import of any submodule runs it first.

A **namespace package** (PEP 420) is a directory *without* \`__init__.py\`. Its \`__path__\` can span several directories on \`sys.path\`, which lets separately installed distributions contribute subpackages to one namespace (for example \`google.cloud.storage\` and \`google.cloud.pubsub\` ship separately). For your own application code, always add \`__init__.py\`: accidental namespace packages make tools such as pytest and mypy resolve names in surprising ways.

Submodules are **not** imported automatically: \`import shop\` does not give you \`shop.billing\` unless \`shop/__init__.py\` imports it.`,
      code: {
        language: "text",
        code: `shop/
├── __init__.py          # from .billing import Invoice; __all__ = ["Invoice"]
├── billing/
│   ├── __init__.py
│   ├── invoices.py      # class Invoice
│   └── tax.py
└── catalog.py`,
      },
    },
    {
      title: "Absolute vs relative imports, and __all__",
      body: `**Absolute imports** use the full dotted path from a top-level package: \`from shop.billing.tax import vat_for\`. They are explicit and work identically everywhere, so PEP 8 recommends them.

**Relative imports** use leading dots, resolved against the current module's \`__package__\`: \`.\` is the current package, \`..\` the parent. \`from .tax import vat_for\` inside \`shop/billing/invoices.py\` means \`shop.billing.tax\`. They are handy inside a package that may be renamed or vendored. Relative imports only work in modules that were imported *as part of a package*; running the file directly gives \`ImportError: attempted relative import with no known parent package\`.

\`__all__\` is a list of names that \`from module import *\` exports. It also documents the public API and is honoured by linters, documentation tools and type checkers when deciding what a package re-exports.`,
      code: {
        language: "python",
        code: `# shop/billing/invoices.py
from shop.catalog import Product      # absolute: preferred
from .tax import vat_for              # relative: shop.billing.tax
from ..catalog import Product as P2   # relative: shop.catalog

__all__ = ["Invoice"]                 # what "from ... import *" exposes`,
      },
    },
    {
      title: "python -m and the main module",
      body: `Lesson "How Python Runs" introduced the \`if __name__ == "__main__":\` guard. Here is the import-system view of it. The module you run is always named \`__main__\`, and *where* it lives changes \`sys.path[0]\`:

- \`python shop/billing/invoices.py\` puts \`shop/billing/\` on \`sys.path\`, runs the file as \`__main__\` with **no parent package**, so \`from .tax import ...\` fails and \`import shop\` only works if the project root happens to be importable.
- \`python -m shop.billing.invoices\` (from the project root) puts the **current directory** on \`sys.path\`, imports the parent packages normally, and runs the module as \`__main__\` with \`__package__ == "shop.billing"\`. Relative and absolute imports both work.

A package can be made runnable with \`python -m shop\` by adding \`shop/__main__.py\`. Prefer \`-m\` for anything inside a package, and installed entry points (next lesson) for real CLIs.`,
      code: {
        language: "bash",
        code: `python shop/billing/invoices.py
# ImportError: attempted relative import with no known parent package

python -m shop.billing.invoices     # works: shop is imported as a package
python -m shop                      # runs shop/__main__.py`,
      },
    },
    {
      title: "Circular imports, importlib and lazy imports",
      body: `A **circular import** happens when \`a\` imports \`b\` while \`b\` (directly or indirectly) imports \`a\`. When \`b\` runs, \`a\` is already in \`sys.modules\` but only **partially executed**, so \`from a import thing\` fails if \`thing\` is defined below the import line. Fixes, best first:

1. **Restructure**: move the shared code into a third module both import (usually the real fix: the cycle shows two modules with tangled responsibilities).
2. Import the **module**, not the name (\`import a\` then use \`a.thing\` at call time), so lookup happens after both modules finished loading.
3. Move the import **inside the function** that needs it.
4. For imports needed only by type hints, use \`if TYPE_CHECKING:\` (the block never runs at run time).

**\`importlib\`** exposes the machinery: \`importlib.import_module("plugins.csv_export")\` imports by a string name (plugin systems, settings-driven backends), \`importlib.reload(mod)\`, \`importlib.util.find_spec(name)\` checks availability without importing, and \`importlib.metadata.version("httpx")\` reads installed distribution versions. Deferring a heavy import into the function that uses it is the simplest **lazy import**; \`python -X importtime\` shows which imports dominate start-up.`,
      code: {
        language: "python",
        code: `from __future__ import annotations
from typing import TYPE_CHECKING

if TYPE_CHECKING:                     # only evaluated by type checkers
    from shop.orders import Order     # no run-time import, so no cycle

def total(order: Order) -> int:
    return sum(line.cents for line in order.lines)`,
      },
    },
  ],

  syntax: {
    body: "Every form of the import statement and the most useful `importlib` calls:",
    code: {
      language: "python",
      code: `import os                                # binds os
import os.path                           # imports os and os.path, binds os
import numpy as np                       # alias
from pathlib import Path, PurePath       # binds the names
from collections import abc as cabc      # submodule with alias
from . import tax                        # sibling module (relative)
from .tax import vat_for                 # name from sibling module
from ..catalog import Product            # parent package's module
from shop.billing import *               # uses shop.billing.__all__ (avoid)

import importlib
mod = importlib.import_module("shop.billing.tax")      # by string
spec = importlib.util.find_spec("orjson")              # None if not installed
from importlib.metadata import version
version("httpx")                                       # e.g. '0.28.1'`,
    },
  },

  examples: [
    {
      id: "module-runs-once",
      title: "Module code runs once; sys.modules is the cache",
      level: "basic",
      language: "python",
      filename: "main.py",
      code: `# counter.py contains:
#     print("loading counter")
#     count = 0

import sys
import counter
import counter as again          # cached: nothing printed
counter.count += 1
print(again.count)
print(counter is sys.modules["counter"])
del sys.modules["counter"]
import counter                   # cache entry removed: re-executes
print(counter.count)`,
      expectedOutput: `loading counter
1
True
loading counter
0`,
      explanation: "The second `import` finds `counter` in `sys.modules` and simply binds the existing object, so `again` and `counter` are the same module and share `count`. Removing the cache entry forces a fresh execution with a new module object whose `count` is 0. Real code should not manipulate `sys.modules` like this; it shows why module-level state is effectively a singleton.",
    },
    {
      id: "shadowing-stdlib",
      title: "A local file shadowing the standard library",
      level: "intermediate",
      language: "python",
      filename: "random.py",
      code: `# A beginner names their practice file random.py:
import random
print(random.randint(1, 6))

# $ python random.py
# AttributeError: module 'random' has no attribute 'randint'
# (consider renaming '/home/ada/practice/random.py' since it has the
#  same name as the standard library module named 'random' ...)

# Diagnosis from any file:
#   import random; print(random.__file__)
#   -> /home/ada/practice/random.py   (not .../lib/python3.13/random.py)`,
      explanation: "The script's directory is `sys.path[0]`, ahead of the standard library, so `import random` imports the file itself (which is still executing and has no `randint`). Python 3.13 detects this case and adds the 'consider renaming' hint to the error. Printing `module.__file__` always reveals which file was actually imported. Rename the file and delete its `__pycache__` entry.",
    },
    {
      id: "relative-vs-m",
      title: "Relative imports need a package context",
      level: "intermediate",
      language: "python",
      filename: "shop/billing/invoices.py",
      code: `from .tax import vat_for

print(__name__, repr(__package__))
print(vat_for(1000))

# shop/billing/tax.py:  def vat_for(cents): return cents * 20 // 100

# From the project root:
# $ python shop/billing/invoices.py
# ImportError: attempted relative import with no known parent package
#
# $ python -m shop.billing.invoices
# __main__ 'shop.billing'
# 200`,
      explanation: "Run as a file, the module has `__package__` set to `None`/empty, so the leading dot cannot be resolved. With `-m`, Python imports `shop` and `shop.billing` first and sets `__package__` to `'shop.billing'`, so `.tax` resolves to `shop.billing.tax`. The module is still named `__main__`, so its main guard runs.",
    },
    {
      id: "circular-import",
      title: "Reproducing and fixing a circular import",
      level: "advanced",
      language: "python",
      code: `# models.py
from services import notify          # (1) starts importing services

class User:
    def __init__(self, email): self.email = email

# services.py
from models import User              # (2) models is in sys.modules but half-run

def notify(user: User) -> str:
    return f"mail to {user.email}"

# $ python -c "import models"
# ImportError: cannot import name 'User' from partially initialized module
# 'models' (most likely due to a circular import)

# ---- Fix: services.py only needs User for the annotation ----
# services.py
from __future__ import annotations
from typing import TYPE_CHECKING
if TYPE_CHECKING:
    from models import User

def notify(user: User) -> str:
    return f"mail to {user.email}"

# $ python -c "import models; print(models.notify(models.User('a@x.io')))"
# mail to a@x.io`,
      explanation: "Importing `models` inserts it into `sys.modules` and starts running it. Line (1) imports `services`, whose line (2) asks for `User` from the half-executed `models`, where `User` does not exist yet. Because `services` only uses `User` in a type hint, the import can move under `TYPE_CHECKING` (with postponed annotations so the hint is never evaluated), breaking the run-time cycle. If both modules needed each other at run time, the better fix is moving shared code into a third module.",
    },
    {
      id: "plugin-loader",
      title: "Real-world: settings-driven plugins and lazy heavy imports",
      level: "real-world",
      language: "python",
      filename: "exporters/__init__.py",
      code: `import importlib
import importlib.util

EXPORTERS = {
    "csv": "exporters.csv_export",
    "parquet": "exporters.parquet_export",   # needs pyarrow (optional extra)
}

def get_exporter(fmt: str):
    try:
        module_name = EXPORTERS[fmt]
    except KeyError:
        raise ValueError(f"unknown format {fmt!r}; choose from {sorted(EXPORTERS)}") from None
    module = importlib.import_module(module_name)   # imported only when used
    return module.export

def available_formats() -> list[str]:
    deps = {"csv": None, "parquet": "pyarrow"}
    return [f for f, dep in deps.items() if dep is None or importlib.util.find_spec(dep)]

print(available_formats())   # ['csv'] when pyarrow is not installed
get_exporter("xml")
# ValueError: unknown format 'xml'; choose from ['csv', 'parquet']`,
      explanation: "The CLI imports only the exporter the user picked, so `--help` and CSV exports never pay for importing pyarrow. `find_spec` checks if an optional dependency is installed without importing it. `from None` hides the internal KeyError because the ValueError already says everything useful. This is the same pattern Django uses for `INSTALLED_APPS` and database backends.",
    },
  ],

  internals: `### Finders, loaders and specs

\`sys.meta_path\` holds finder objects; by default \`BuiltinImporter\`, \`FrozenImporter\` and \`PathFinder\`. \`PathFinder.find_spec\` walks \`sys.path\` (or a package's \`__path__\`); for each entry it gets a **path entry finder** from \`sys.path_importer_cache\` (created by hooks in \`sys.path_hooks\`, e.g. \`FileFinder\` for directories and \`zipimporter\` for zip files). \`FileFinder\` caches each directory listing, which is why \`importlib.invalidate_caches()\` is needed if you create a module file at run time.

The result is a \`ModuleSpec\` (name, loader, origin, \`submodule_search_locations\`). For \`.py\` files the loader is \`SourceFileLoader\`: it checks \`__pycache__/<name>.cpython-313.pyc\`, compares the recorded source mtime and size (or a hash, for hash-based pycs), and recompiles if stale. Then \`exec(code, module.__dict__)\` runs it.

### Import locks and what \`from\` does

Each module has an import lock so that two threads importing the same module do not both execute it; the second waits for the first. \`from pkg import name\` compiles to \`IMPORT_NAME\` followed by \`IMPORT_FROM\`; if the attribute is missing, \`IMPORT_FROM\` tries \`sys.modules["pkg.name"]\`, and the "partially initialized module" error message comes from here, after checking \`__spec__._initializing\`.

### Start-up cost

Interpreter start-up already imports around a few dozen modules (\`python -X importtime -c pass\` lists them). Each extra import costs a stat-heavy search plus execution; large libraries can take hundreds of milliseconds, which matters for CLIs and serverless cold starts. \`site\` processes \`.pth\` files in \`site-packages\` at start-up, which is how editable installs add project directories to \`sys.path\`.`,

  mistakes: [
    {
      title: "Naming a module after a standard-library or third-party module",
      explanation: "`random.py`, `email.py`, `test.py`, `requests.py` or a folder called `typing/` in the project shadows the real module because the script directory comes first on `sys.path`.",
      wrong: { language: "text", code: `project/\n├── json.py        # your helper\n└── app.py         # import json  -> imports YOUR json.py` },
      right: { language: "text", code: `project/\n├── json_utils.py\n└── app.py         # import json  -> standard library` },
    },
    {
      title: "Running package modules as files",
      explanation: "`python pkg/sub/mod.py` changes `sys.path[0]` and removes the package context, breaking relative imports and sometimes importing the same file twice under two names (`mod` and `pkg.sub.mod`), giving two copies of every class.",
      wrong: { language: "bash", code: `cd project && python shop/billing/invoices.py` },
      right: { language: "bash", code: `cd project && python -m shop.billing.invoices\n# or define an entry point and run: uv run shop-invoices` },
    },
    {
      title: "Fixing circular imports by hacking sys.path or moving imports to the bottom",
      explanation: "Imports at the bottom of a file or `sys.path.insert(0, ...)` hacks make behaviour depend on import order and break under tools. Fix the dependency direction instead.",
      wrong: { language: "python", code: `# models.py\nclass User: ...\n\nfrom services import notify   # placed at the bottom to 'make it work'` },
      right: { language: "python", code: `# shared types live in shop/domain.py, imported by both\n# models.py\nfrom shop.domain import User\n# services.py\nfrom shop.domain import User` },
    },
    {
      title: "Heavy work in __init__.py",
      explanation: "`__init__.py` runs before any submodule. Importing big dependencies or opening connections there slows every import of the package and can create cycles.",
      wrong: { language: "python", code: `# shop/__init__.py\nimport pandas as pd\nfrom .db import engine\nengine.connect()             # runs on 'import shop.utils' too` },
      right: { language: "python", code: `# shop/__init__.py\nfrom .billing import Invoice\n\n__all__ = ["Invoice"]\n__version__ = "1.4.0"` },
    },
  ],

  bestPractices: [
    "Use absolute imports by default; use explicit relative imports only within a package, never implicit ones.",
    "Run code inside packages with `python -m package.module` or an installed entry point, never as a file path.",
    "Keep `__init__.py` light: re-export the public API and define `__all__`; no I/O or heavy imports.",
    "Treat a circular import as a design smell: extract shared code into a lower-level module and keep dependencies pointing one way (e.g. api → services → domain).",
    "Put type-only imports under `if TYPE_CHECKING:` and defer heavy optional imports into the functions that use them.",
    "When an import resolves strangely, print `module.__file__` and `sys.path` before changing anything.",
  ],

  interview: [
    {
      question: "What happens, step by step, when Python executes `import x`?",
      answer: "It checks `sys.modules`; on a miss it asks each finder on `sys.meta_path` for a spec (built-ins, frozen, then the path finder searching `sys.path`). The spec's loader creates a module object, inserts it into `sys.modules`, executes the module code in the module's namespace, and finally the name `x` is bound in the importing scope. Subsequent imports return the cached object.",
      level: "intermediate",
    },
    {
      question: "Why do circular imports sometimes work and sometimes fail?",
      answer: "A module is placed in `sys.modules` before its code runs. If module B imports module A while A is still executing, B receives the partially initialised A. `import a` and later attribute access `a.f()` works as long as `f` exists by the time it is called; `from a import f` fails immediately if `f` is defined after A's import of B. The fix is restructuring, importing modules rather than names, deferring the import, or `TYPE_CHECKING` for type-only imports.",
      level: "advanced",
    },
    {
      question: "What is the difference between a regular package and a namespace package?",
      answer: "A regular package has `__init__.py`, which executes on import and whose directory is the package's single `__path__` entry. A namespace package (PEP 420) has no `__init__.py`; its `__path__` is computed dynamically and can span several directories, letting multiple distributions contribute to one namespace. Application code should use regular packages.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "self-check",
      id: "trace-imports",
      title: "Predict import behaviour in a small package",
      difficulty: "medium",
      language: "python",
      prompt: "Create this layout and, before running anything, write down the output of each command. Then run them and explain every difference.\n\n```text\nproj/\n└── app/\n    ├── __init__.py     # print(\"init app\")\n    ├── __main__.py     # from .config import NAME; print(\"main\", NAME)\n    ├── config.py       # print(\"load config\"); NAME = \"demo\"\n    └── cli.py          # from app import config; from app import config as c2; print(config is c2)\n```\n\nCommands (run from `proj/`): `python -m app`, `python -m app.cli`, `python app/cli.py`.",
      requirements: [
        "Create the files exactly as shown",
        "Predict the output of all three commands first",
        "For the failing command, explain which `sys.path` entry caused the failure",
      ],
      hints: [
        "With `-m`, the current directory (`proj/`) is on `sys.path` and parent packages are imported first.",
        "Running `app/cli.py` puts `proj/app/` on `sys.path`, not `proj/`, so the top-level name `app` cannot be found.",
      ],
      checklist: [
        "`python -m app` prints `init app`, `load config`, `main demo`",
        "`python -m app.cli` prints `init app`, `load config`, `True` (config loaded once)",
        "`python app/cli.py` fails with `ModuleNotFoundError: No module named 'app'`",
        "You can explain that `sys.path[0]` is `proj/` for `-m` but `proj/app/` for the file path",
      ],
      solution: `$ python -m app
init app
load config
main demo

$ python -m app.cli
init app
load config
True

$ python app/cli.py
Traceback (most recent call last):
  File "/.../proj/app/cli.py", line 1, in <module>
    from app import config
ModuleNotFoundError: No module named 'app'

# Explanation
# -m: sys.path[0] = proj/ (current directory). Python imports the package
#     'app' (runs __init__.py), then the target module as __main__.
#     config is executed once and cached, so both names refer to one object.
# file path: sys.path[0] = proj/app/, which contains config.py but not a
#     directory named 'app', so the absolute import fails.`,
      explanation: "The only thing that changes between the commands is how `sys.path[0]` and the package context are set up. `-m` imports parents first and uses the current directory; running a file uses the file's directory and no package. The cache in `sys.modules` guarantees `load config` appears once per process regardless of how many times it is imported.",
    },
    {
      kind: "self-check",
      id: "break-the-cycle",
      title: "Break a circular import by restructuring",
      difficulty: "hard",
      language: "python",
      prompt: "Two modules import each other:\n\n```python\n# orders.py\nfrom customers import Customer\nclass Order:\n    def __init__(self, customer: Customer, cents: int):\n        self.customer, self.cents = customer, cents\n\n# customers.py\nfrom orders import Order\nclass Customer:\n    def __init__(self, name: str):\n        self.name, self.orders = name, []\n    def place(self, cents: int) -> Order:\n        order = Order(self, cents)\n        self.orders.append(order)\n        return order\n```\n\n`python -c \"import orders\"` fails. Fix it in two ways: (a) with the smallest change that keeps two modules, (b) the structural fix you would choose in a real codebase. Show that `from customers import Customer; print(Customer('ada').place(500).cents)` prints `500` in both versions.",
      requirements: [
        "Version (a) keeps exactly the two modules",
        "Version (b) removes the cycle from the dependency graph",
        "Neither version touches `sys.path` or uses `importlib.reload`",
      ],
      hints: [
        "In (a), `orders` needs `Customer` only for an annotation.",
        "For (b), ask which module is lower-level. A service module that creates orders for customers can depend on both while they depend on nothing.",
      ],
      checklist: [
        "In version (a), `python -c \"import orders\"` and `python -c \"import customers\"` both succeed; in version (b) every module imports cleanly on its own",
        "The sample line prints `500`",
        "In version (a), `orders.py` imports `Customer` only under `TYPE_CHECKING` (with `from __future__ import annotations`)",
        "In version (b), the import graph has no cycle (you can draw it as arrows pointing one way)",
      ],
      solution: `# ---------- (a) minimal: type-only import ----------
# orders.py
from __future__ import annotations
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from customers import Customer

class Order:
    def __init__(self, customer: Customer, cents: int):
        self.customer, self.cents = customer, cents

# customers.py (unchanged)
from orders import Order
class Customer:
    def __init__(self, name: str):
        self.name, self.orders = name, []
    def place(self, cents: int) -> Order:
        order = Order(self, cents)
        self.orders.append(order)
        return order

# ---------- (b) structural: domain + service layer ----------
# domain.py  (no imports from the project)
from __future__ import annotations
from dataclasses import dataclass, field

@dataclass
class Customer:
    name: str
    orders: list[Order] = field(default_factory=list)

@dataclass
class Order:
    customer: Customer
    cents: int

# ordering.py  (depends on domain only)
from domain import Customer, Order

def place(customer: Customer, cents: int) -> Order:
    order = Order(customer, cents)
    customer.orders.append(order)
    return order

# customers.py  (kept as the public import location)
from domain import Customer
from ordering import place

Customer.place = lambda self, cents: place(self, cents)

# $ python -c "from customers import Customer; print(Customer('ada').place(500).cents)"
# 500`,
      explanation: "In (a) the run-time cycle disappears because `orders` never imports `customers` at run time; annotations are strings thanks to postponed evaluation, and type checkers still see the import. In (b), the two tightly coupled classes live together in a dependency-free `domain` module, and behaviour that coordinates them lives in a service module that imports downward. In a real codebase you would usually skip the monkey-patched method and have callers use `ordering.place(customer, cents)` directly; it is shown only to keep the sample call working.",
    },
  ],

  quiz: [
    {
      id: "q-import-once",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "`config.py` contains `print(\"loaded\")`. A program executes `import config`, then `import config`, then `from config import *`. How many times is `loaded` printed?",
      options: ["0", "1", "2", "3"],
      answer: 1,
      explanation: "The first import executes the module and caches it in `sys.modules`; every later import of any form reuses the cached module.",
    },
    {
      id: "q-syspath-first",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "For `python tools/report.py`, which directory is searched first for `import utils`?",
      options: ["The current working directory", "`tools/` (the script's directory)", "The standard library", "`site-packages`"],
      answer: 1,
      optionNotes: ["The current directory is used for `-m`, `-c` and the REPL, not when a script path is given.", null, "The standard library comes after the script directory and PYTHONPATH.", "site-packages is searched last."],
      explanation: "When running a script, `sys.path[0]` is the directory containing the script.",
    },
    {
      id: "q-relative-error",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`python app/main.py` fails with `ImportError: attempted relative import with no known parent package` at `from .db import connect`. What is the best fix?",
      options: ["Add `sys.path.append('..')` at the top", "Run it as `python -m app.main` from the project root", "Delete `app/__init__.py`", "Change it to `from db import connect`"],
      answer: 1,
      optionNotes: ["Path hacks hide the problem and break in other contexts.", null, "Removing `__init__.py` makes a namespace package; the file still has no package context when run directly.", "This would only work by accident because `app/` is `sys.path[0]` and breaks when imported as a package."],
      explanation: "`-m` imports `app` as a package and gives `main` a package context, so relative imports resolve.",
    },
    {
      id: "q-submodule-auto",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "After `import xml`, you can always use `xml.etree.ElementTree` without importing it explicitly.",
      answer: false,
      explanation: "Importing a package does not import its submodules unless its `__init__.py` does. It may appear to work if some other module already imported the submodule, which is a fragile accident.",
    },
    {
      id: "q-type-checking",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete the guard so that an import is seen by type checkers but never executed at run time: `if ________:`",
      accepted: ["TYPE_CHECKING", "typing.TYPE_CHECKING"],
      explanation: "`typing.TYPE_CHECKING` is `False` at run time and treated as `True` by static type checkers.",
    },
    {
      id: "q-dynamic-import",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "A CLI takes `--format parquet` and should only import pyarrow when that format is chosen. Which techniques fit? (Select all that apply)",
      options: ["`importlib.import_module(name)` chosen from a mapping at run time", "An import statement inside the function that writes parquet", "`import pyarrow` at the top of the CLI module", "`importlib.util.find_spec(\"pyarrow\")` to report whether the format is available"],
      answers: [0, 1, 3],
      explanation: "Deferred and dynamic imports avoid paying the cost on every run; `find_spec` checks availability without importing. A top-level import always runs.",
    },
  ],

  recap: [
    "`import` checks `sys.modules`, finds a spec via finders and `sys.path`, executes the module once, caches it and binds a name.",
    "`sys.path[0]` is the script directory (or the current directory with `-m`), so local files can shadow the standard library.",
    "Packages are directories with `__init__.py`; use absolute imports, relative ones only within packages, and `__all__` for the public API.",
    "Run package code with `python -m`; fix circular imports by restructuring, importing modules instead of names, deferring imports, or `TYPE_CHECKING`.",
    "`importlib` imports by string, checks availability (`find_spec`) and reads installed versions (`importlib.metadata`).",
  ],

  flashcards: [
    { id: "fc-sysmodules", kind: "definition", front: "`sys.modules`", back: "The process-wide dict cache of imported modules. A module's code runs only on the first import." },
    { id: "fc-syspath0", kind: "concept", front: "What is `sys.path[0]`?", back: "The running script's directory, or the current directory for `python -m`, `-c` and the REPL (omitted with `-P`)." },
    { id: "fc-partial", kind: "mistake", front: "\"cannot import name X from partially initialized module\"", back: "A circular import: the module is in `sys.modules` but has not reached the definition of X yet." },
    { id: "fc-dash-m", kind: "syntax", front: "Run `shop/billing/invoices.py` with its package context", back: "`python -m shop.billing.invoices` from the project root." },
    { id: "fc-namespace", kind: "interview", front: "Namespace package", back: "A package directory without `__init__.py` (PEP 420) whose `__path__` can span several directories." },
  ],

  references: [
    { label: "Python reference: The import system", url: "https://docs.python.org/3/reference/import.html" },
    { label: "Python tutorial: Modules and packages", url: "https://docs.python.org/3/tutorial/modules.html" },
    { label: "Python docs: importlib", url: "https://docs.python.org/3/library/importlib.html" },
    { label: "Python docs: sys.path initialization", url: "https://docs.python.org/3/library/sys_path_init.html" },
    { label: "PEP 420: Implicit namespace packages", url: "https://peps.python.org/pep-0420/" },
  ],
};

export default importsAndTheModuleSystem;
