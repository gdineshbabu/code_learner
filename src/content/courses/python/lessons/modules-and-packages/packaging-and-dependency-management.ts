import type { Lesson } from "@/types/content";

const packagingAndDependencyManagement: Lesson = {
  slug: "packaging-and-dependency-management",
  title: "Packaging and Dependency Management: pyproject.toml, uv, Lockfiles and Wheels",
  level: "intermediate",
  minutes: 50,
  summary: "Turn code into an installable, reproducible project: write a complete pyproject.toml, use the src layout and entry points, master the uv lock/sync workflow, build wheels and ship identical environments to CI and Docker.",
  objectives: [
    "Write a complete `pyproject.toml` with metadata, dependencies, extras, dependency groups, entry points and a build backend",
    "Explain the src layout and editable installs, and why they catch packaging bugs early",
    "Use uv to add, lock, upgrade, sync and run, and know when to use `--locked` vs `--frozen`",
    "Read PEP 440 version specifiers and environment markers and choose ranges for libraries vs applications",
    "Build wheels and sdists, and install reproducibly in CI and Docker images",
  ],
  keyConcepts: ["pyproject.toml", "Distribution vs import package", "Build backend", "Wheel / sdist", "src layout", "Editable install", "Entry points", "Extras", "Dependency groups", "PEP 440 specifiers", "uv.lock", "uv sync / run / tool"],

  what: `**Packaging** is how Python code becomes something other people (or your own servers) can install. The unit of installation is a **distribution package** (what \`pip\`/\`uv\` install, e.g. \`python-dateutil\`), which provides one or more **import packages** (what you \`import\`, e.g. \`dateutil\`). Distributions come as **wheels** (\`.whl\`, pre-built zip files that are simply unpacked into \`site-packages\`) or **sdists** (\`.tar.gz\` source archives that must be built first).

**\`pyproject.toml\`** is the single standard configuration file: \`[build-system]\` says which **build backend** turns the source into a wheel, \`[project]\` holds standard metadata (PEP 621), and \`[tool.*]\` tables configure tools.

**Dependency management** is deciding which versions of which distributions get installed: you *declare* ranges in \`pyproject.toml\`, a **resolver** picks a consistent set, and a **lockfile** (\`uv.lock\`) records that exact set so it can be reproduced anywhere. The module "Getting Started" introduced venv, pip and the basic uv commands; this lesson covers the full workflow behind them.`,

  why: `Production Python fails in packaging-shaped ways far more often than in algorithm-shaped ways:

- A deploy picks up a new minor version of a transitive dependency and breaks, because only direct dependencies were pinned.
- Tests pass locally but the published wheel is missing a module or data file, because tests imported from the working directory instead of the installed package.
- A CLI works only when run as \`python path/to/main.py\` from one directory.
- A Docker image takes ten minutes to rebuild on every code change because dependency installation is not cached in its own layer.

A correct \`pyproject.toml\`, the src layout, entry points and a committed lockfile installed with \`uv sync --locked\` remove this whole category of problem: every laptop, CI job and container runs the same versions of the same code.`,

  how: `The pieces fit together like this:

1. **Declare.** \`[project].dependencies\` lists direct runtime requirements with version *ranges*; \`[project.optional-dependencies]\` adds opt-in **extras**; \`[dependency-groups]\` (PEP 735) holds development-only sets such as \`dev\`, \`test\`, \`lint\`.
2. **Resolve and lock.** \`uv lock\` runs a resolver over the entire dependency graph and writes \`uv.lock\`: exact versions, download URLs and hashes for every package, *universally* (for every Python version allowed by \`requires-python\` and every platform), so one lockfile serves macOS laptops and Linux servers.
3. **Sync.** \`uv sync\` makes \`.venv\` match the lockfile exactly: it installs missing packages, upgrades or downgrades mismatched ones and **removes** extras that are not in the lock. The project itself is installed in **editable** mode, so source edits take effect immediately.
4. **Run.** \`uv run cmd\` checks that the lock is up to date with \`pyproject.toml\`, syncs if needed, then runs \`cmd\` inside the environment.
5. **Build.** \`uv build\` invokes the build backend from \`[build-system]\` (PEP 517) to produce \`dist/name-1.0.0-py3-none-any.whl\` and \`dist/name-1.0.0.tar.gz\`. Installing a wheel copies files into \`site-packages\`, writes a \`.dist-info\` metadata folder and generates console scripts for \`[project.scripts]\` entry points.`,

  subtopics: [
    {
      title: "Anatomy of pyproject.toml",
      body: `- \`[build-system]\`: \`requires\` (packages needed to build) and \`build-backend\` (an importable object). Common backends: **hatchling**, **uv_build** (the default for packaged projects created by recent \`uv init --package\`), setuptools, flit-core, pdm-backend, and maturin for Rust extensions. Applications that are never built into wheels can omit this table entirely.
- \`[project]\`: \`name\` (the distribution name, normalised so \`My_Tool\` and \`my-tool\` are equal), \`version\` (or \`dynamic = ["version"]\` to read it from code or git tags), \`requires-python\`, \`dependencies\`, \`readme\`, \`license\`, \`authors\`, \`classifiers\`.
- \`[project.optional-dependencies]\`: **extras**, published in the wheel metadata, installed by consumers with \`pip install "mytool[parquet]"\`.
- \`[dependency-groups]\`: **local** development sets, *not* published. \`uv sync\` installs the \`dev\` group by default.
- \`[project.scripts]\`: **entry points** that become executables on install: \`invoice = "invoice_tool.cli:main"\` creates an \`invoice\` command that imports \`invoice_tool.cli\` and calls \`main()\`.
- \`[tool.<name>]\`: configuration for pytest, ruff, mypy, coverage, uv itself and so on.`,
    },
    {
      title: "src layout and editable installs",
      body: `In the **flat layout** the import package sits next to \`pyproject.toml\`. In the **src layout** it sits in \`src/\`:

\`\`\`text
invoice-tool/
├── pyproject.toml
├── uv.lock
├── .python-version
├── src/
│   └── invoice_tool/
│       ├── __init__.py
│       ├── cli.py
│       └── py.typed
└── tests/
    └── test_cli.py
\`\`\`

Because \`src/\` is not on \`sys.path\` when you run tests from the project root, \`import invoice_tool\` can only succeed through the **installed** package. That forces your tests to exercise the same thing users install and surfaces packaging mistakes (a forgotten module or data file, a wrong package name) on your machine instead of in production.

An **editable install** (\`uv sync\` does this for the project; manually \`uv pip install -e .\`) installs metadata and entry points but points \`site-packages\` back at your source directory via a \`.pth\` file or import hook, so you never reinstall after editing code. Re-sync only when metadata changes (dependencies, entry points).`,
    },
    {
      title: "Version specifiers and environment markers",
      body: `PEP 440 specifiers combine with commas (all must match):

| Specifier | Meaning |
|---|---|
| \`>=2.1\` | 2.1 or newer |
| \`>=2.1,<3\` | any 2.x from 2.1 |
| \`~=2.1\` | compatible release: \`>=2.1,<3\` |
| \`~=2.1.3\` | \`>=2.1.3,<2.2\` |
| \`==2.1.*\` | any 2.1.x |
| \`==2.1.3\` | exactly 2.1.3 (pin) |
| \`!=2.1.4\` | exclude a broken release |

**Environment markers** make a requirement conditional: \`"tomli>=2; python_version < '3.11'"\` or \`"uvloop>=0.21; sys_platform != 'win32'"\`.

The rule of thumb: **libraries** declare the *widest* ranges they are actually compatible with (usually only a lower bound) so they do not conflict with other libraries in the same environment; **applications** may also use lower bounds in \`pyproject.toml\` because the **lockfile** provides the exact pins. Pre-releases (\`2.0rc1\`) are ignored unless requested explicitly.`,
    },
    {
      title: "The uv workflow in depth",
      body: `- \`uv init app\` (application, no build system), \`uv init --package tool\` (src layout plus build backend and entry point), \`uv init --lib lib\` (library with \`py.typed\`).
- \`uv add "httpx>=0.28"\`, \`uv add --dev pytest\`, \`uv add --group lint ruff\`, \`uv add --optional parquet pyarrow\`, \`uv remove httpx\`. Each edits \`pyproject.toml\`, re-locks and syncs.
- \`uv lock\` re-resolves only what changed and keeps existing pins; \`uv lock --upgrade-package httpx\` bumps one package; \`uv lock --upgrade\` bumps everything within your ranges. Review the \`uv.lock\` diff like code.
- \`uv sync\` (default groups, editable project), \`--no-dev\`, \`--group docs\`, \`--all-extras\`, \`--no-install-project\` (dependencies only; used for Docker layer caching).
- \`--locked\`: fail if \`uv.lock\` is out of date with \`pyproject.toml\` (use in CI). \`--frozen\`: use the lockfile as-is without checking.
- \`uv python install 3.13\` and \`uv python pin 3.13\` (writes \`.python-version\`) manage interpreters.
- \`uv tool install ruff\` installs a CLI into its own isolated environment; \`uvx ruff check\` (alias of \`uv tool run\`) runs one in a temporary cached environment.
- \`uv run --with rich script.py\` adds a throwaway dependency; scripts can also declare dependencies inline (PEP 723) and run with \`uv run script.py\`.`,
      code: {
        language: "python",
        filename: "fetch_status.py",
        code: `# /// script
# requires-python = ">=3.13"
# dependencies = ["httpx>=0.28"]
# ///
import httpx

print(httpx.get("https://example.com").status_code)

# $ uv run fetch_status.py
# 200`,
      },
    },
    {
      title: "Building, publishing and pip interop",
      body: `\`uv build\` produces an sdist and a wheel in \`dist/\`. A wheel's file name encodes compatibility tags: \`invoice_tool-1.2.0-py3-none-any.whl\` is pure Python (any interpreter, any OS); \`orjson-3.10.0-cp313-cp313-manylinux_2_17_x86_64.whl\` contains compiled code for CPython 3.13 on Linux x86-64. Installers prefer the most specific compatible wheel and fall back to building the sdist.

\`uv publish\` uploads to PyPI (use **trusted publishing** from CI instead of long-lived API tokens). Inspect a wheel before publishing with \`unzip -l dist/*.whl\`.

Many platforms still expect \`requirements.txt\`. \`uv export --format requirements-txt > requirements.txt\` exports the lock with hashes; \`uv pip compile requirements.in -o requirements.txt\` is the pip-tools workflow; \`uv pip sync requirements.txt\` installs exactly that set. PEP 751 standardised a tool-neutral lockfile format, \`pylock.toml\`, which recent uv can also export.`,
    },
  ],

  syntax: {
    body: "A complete `pyproject.toml` for a packaged CLI application:",
    code: {
      language: "text",
      filename: "pyproject.toml",
      code: `[build-system]
requires = ["hatchling>=1.25"]
build-backend = "hatchling.build"

[project]
name = "invoice-tool"
version = "1.2.0"
description = "Generate and send invoices from CSV exports"
readme = "README.md"
requires-python = ">=3.12"
license = "MIT"
authors = [{ name = "Ada Example", email = "ada@example.com" }]
dependencies = [
    "httpx>=0.28",
    "pydantic>=2.9,<3",
    "tomli>=2; python_version < '3.11'",
]

[project.optional-dependencies]
parquet = ["pyarrow>=17"]

[project.scripts]
invoice = "invoice_tool.cli:main"

[dependency-groups]
dev = [{ include-group = "test" }, "ruff>=0.8"]
test = ["pytest>=8", "pytest-cov>=6"]

[tool.pytest.ini_options]
testpaths = ["tests"]
addopts = "-ra --strict-markers"`,
    },
  },

  examples: [
    {
      id: "entry-point",
      title: "An entry point instead of python path/to/script.py",
      level: "basic",
      language: "python",
      filename: "src/invoice_tool/cli.py",
      code: `import argparse
from importlib.metadata import version


def main() -> None:
    parser = argparse.ArgumentParser(prog="invoice")
    parser.add_argument("--version", action="version", version=version("invoice-tool"))
    parser.add_argument("customer")
    args = parser.parse_args()
    print(f"Invoice created for {args.customer}")

# pyproject.toml:  [project.scripts]  invoice = "invoice_tool.cli:main"
#
# $ uv sync
# $ uv run invoice ada
# Invoice created for ada
# $ uv run invoice --version
# 1.2.0`,
      explanation: "On install, the installer writes a small `invoice` executable into `.venv/bin/` that imports `invoice_tool.cli` and calls `main()`. It works from any directory, uses the environment's interpreter and needs no main guard. `importlib.metadata.version` reads the version from the installed `.dist-info`, so it is defined in exactly one place (`pyproject.toml`).",
    },
    {
      id: "specifier-check",
      title: "Checking specifiers with the packaging library",
      level: "intermediate",
      language: "python",
      code: `from packaging.specifiers import SpecifierSet
from packaging.version import Version

compatible = SpecifierSet("~=2.1")
patch_only = SpecifierSet("~=2.1.3")
for v in ["2.0.9", "2.1.0", "2.9.1", "3.0.0"]:
    print(v, Version(v) in compatible, Version(v) in patch_only)

print(Version("2.0rc1") in SpecifierSet(">=1.0"))
print(SpecifierSet(">=1.0").contains("2.0rc1", prereleases=True))`,
      expectedOutput: `2.0.9 False False
2.1.0 True False
2.9.1 True False
3.0.0 False False
False
True`,
      explanation: "`packaging` is the reference implementation of PEP 440 used by pip and other tools (install it with `uv add packaging`). `~=2.1` allows any 2.x at or above 2.1; `~=2.1.3` allows only 2.1.x at or above 2.1.3, so 2.1.0 is rejected by both the lower bound and 2.9.1 by the upper. Pre-releases are excluded from matching unless explicitly allowed.",
    },
    {
      id: "lock-upgrade",
      title: "Upgrading one dependency safely",
      level: "intermediate",
      language: "bash",
      code: `$ uv tree --depth 1
invoice-tool v1.2.0
├── httpx v0.28.0
└── pydantic v2.9.2

$ uv lock --upgrade-package httpx
Resolved 18 packages in 210ms
Updated httpx v0.28.0 -> v0.28.1

$ git diff --stat uv.lock
 uv.lock | 8 ++++----

$ uv sync && uv run pytest -q
........                                                [100%]
8 passed in 0.41s`,
      explanation: "`--upgrade-package` moves only the named package (and anything it forces) to the newest version allowed by your ranges, keeping every other pin. The lockfile diff is small and reviewable, and tests run against the new set before it is committed. Tools like Dependabot and Renovate automate exactly this loop. (Version numbers and timings above are illustrative.)",
    },
    {
      id: "ci-workflow",
      title: "Reproducible CI with --locked",
      level: "advanced",
      language: "yaml",
      filename: ".github/workflows/ci.yml",
      code: `name: ci
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    strategy:
      matrix:
        python: ["3.12", "3.13"]
    steps:
      - uses: actions/checkout@v4
      - uses: astral-sh/setup-uv@v6
        with:
          enable-cache: true
      - run: uv python install \${{ matrix.python }}
      - run: uv sync --locked --python \${{ matrix.python }}
      - run: uv run ruff check .
      - run: uv run pytest --cov=invoice_tool
      - run: uv build
      - run: unzip -l dist/*.whl | grep invoice_tool/cli.py`,
      explanation: "`uv sync --locked` fails the job if someone changed `pyproject.toml` without updating `uv.lock`, so CI can never silently resolve different versions from developers. The universal lockfile serves both Python versions in the matrix. Building the wheel and checking its contents in CI catches files missing from the distribution before release.",
    },
    {
      id: "dockerfile-uv",
      title: "Real-world: a cache-friendly Docker image with uv",
      level: "real-world",
      language: "dockerfile",
      filename: "Dockerfile",
      code: `FROM python:3.13-slim
COPY --from=ghcr.io/astral-sh/uv:latest /uv /uvx /bin/

ENV UV_COMPILE_BYTECODE=1 \\
    UV_LINK_MODE=copy \\
    UV_PYTHON_DOWNLOADS=never
WORKDIR /app

# 1) dependencies only: this layer is cached until uv.lock changes
RUN --mount=type=cache,target=/root/.cache/uv \\
    --mount=type=bind,source=uv.lock,target=uv.lock \\
    --mount=type=bind,source=pyproject.toml,target=pyproject.toml \\
    uv sync --locked --no-install-project --no-dev

# 2) the project itself: cheap, rebuilt on every code change
COPY . /app
RUN --mount=type=cache,target=/root/.cache/uv \\
    uv sync --locked --no-dev

ENV PATH="/app/.venv/bin:$PATH"
CMD ["invoice", "--help"]`,
      explanation: "Dependencies are installed in a layer that depends only on `uv.lock` and `pyproject.toml`, so editing source code reuses it and rebuilds take seconds. `--no-dev` leaves out test and lint tools; `--locked` guarantees the image matches the lockfile; `UV_COMPILE_BYTECODE` pre-compiles `.pyc` files for faster container start-up; the cache mount speeds repeated builds without bloating the image. In production, pin the uv image to a specific version tag instead of `latest`.",
    },
  ],

  internals: `### What installing a wheel does

A wheel is a zip file with the package files plus \`name-version.dist-info/\` containing \`METADATA\` (name, version, \`Requires-Dist\` lines from your dependencies and extras, \`Requires-Python\`), \`WHEEL\` (tags), \`RECORD\` (every file with its hash, used for uninstall) and \`entry_points.txt\`. Installation is "unzip into \`site-packages\`, generate scripts in \`bin/\` from entry points, write \`INSTALLER\` and \`RECORD\`". No code from the package runs, which is why wheels are fast and safe to install compared with building an sdist, which executes the build backend.

### Build isolation (PEP 517/518)

To build, a frontend (\`uv build\`, \`pip\`) creates a temporary isolated environment, installs \`[build-system].requires\`, imports the backend and calls hooks such as \`build_wheel()\` and \`build_sdist()\`. Editable installs use \`build_editable()\` (PEP 660), which produces a wheel containing a \`.pth\` file or import hook that points at your source tree.

### How uv resolves and installs so quickly

uv uses a PubGrub-based resolver that backtracks with conflict explanations, fetches only the metadata it needs (using PEP 658 metadata files or HTTP range requests into wheels), resolves universally by forking on markers such as \`python_version\` and \`sys_platform\`, and installs from a global content-addressed cache by hard-linking or reflinking (copy-on-write) files into each venv instead of copying them. That is why creating a second environment with the same packages is near-instant and why \`UV_LINK_MODE=copy\` is set in Docker, where the cache lives on a different filesystem.`,

  mistakes: [
    {
      title: "Pinning only direct dependencies (or nothing at all)",
      explanation: "`requirements.txt` with `fastapi` and `httpx` but no lockfile means every install may pick new versions of the dozens of transitive packages underneath. Lock the full graph.",
      wrong: { language: "bash", code: `# requirements.txt\nfastapi\nhttpx\n\npip install -r requirements.txt   # different results next month` },
      right: { language: "bash", code: `uv add fastapi httpx      # ranges in pyproject.toml, exact graph in uv.lock\ngit add pyproject.toml uv.lock\nuv sync --locked          # CI and Docker install the identical set` },
    },
    {
      title: "Tight upper pins in a library",
      explanation: "A library that requires `requests==2.31.0` or `pydantic<2.6` makes it impossible to install alongside other libraries needing newer versions. Libraries should declare the minimum they need and exclude only known-broken versions.",
      wrong: { language: "text", code: `[project]\nname = "my-sdk"\ndependencies = ["httpx==0.27.0", "pydantic>=2.5,<2.6"]` },
      right: { language: "text", code: `[project]\nname = "my-sdk"\ndependencies = ["httpx>=0.27", "pydantic>=2.5"]` },
    },
    {
      title: "Putting dev tools in runtime dependencies",
      explanation: "pytest, ruff and mypy in `[project].dependencies` get installed by every user of your package and into production images.",
      wrong: { language: "bash", code: `uv add pytest ruff        # lands in [project].dependencies` },
      right: { language: "bash", code: `uv add --dev pytest ruff  # lands in [dependency-groups].dev\nuv sync --no-dev          # production install excludes them` },
    },
    {
      title: "Testing the working directory instead of the installed package",
      explanation: "With a flat layout, `pytest` from the root imports the package straight from the folder, so a module excluded from the wheel still passes tests and then fails for users.",
      wrong: { language: "text", code: `invoice-tool/\n├── invoice_tool/   # importable from CWD, packaging bugs hidden\n└── tests/` },
      right: { language: "text", code: `invoice-tool/\n├── src/invoice_tool/   # importable only once installed\n└── tests/` },
    },
  ],

  bestPractices: [
    "Keep all project configuration in `pyproject.toml`; avoid `setup.py`, `setup.cfg` and scattered tool config files for new projects.",
    "Commit `uv.lock` for applications and install with `uv sync --locked` in CI and Docker; review lockfile diffs in pull requests.",
    "Use the src layout and `[project.scripts]` entry points for anything with a CLI.",
    "Separate dependency kinds: runtime in `dependencies`, user-selectable features in extras, tooling in `[dependency-groups]`.",
    "Libraries declare broad lower-bounded ranges; applications rely on the lockfile for exact versions and upgrade deliberately with `uv lock --upgrade-package`.",
    "Set `requires-python` honestly and test every supported version in CI.",
  ],

  interview: [
    {
      question: "What is the difference between a wheel and an sdist, and why does it matter for deployment?",
      answer: "A wheel is a pre-built archive that is installed by unpacking; no build step or arbitrary code runs, and compiled extensions come ready for a specific Python/OS/architecture (encoded in its tags). An sdist is source that must be built with the build backend, possibly needing compilers and system headers. Deployments should install wheels for speed, reproducibility and to avoid build tools in production images.",
      level: "intermediate",
    },
    {
      question: "Extras vs dependency groups: when do you use each?",
      answer: "Extras (`[project.optional-dependencies]`) are part of the published package metadata and let *consumers* opt into features (`pip install pkg[parquet]`). Dependency groups (`[dependency-groups]`, PEP 735) are local to the project and never published; they hold development sets like test, lint and docs tools.",
      level: "intermediate",
    },
    {
      question: "How do you guarantee that CI, staging and production run the same dependency versions?",
      answer: "Resolve the full graph into a lockfile (`uv.lock`) that includes exact versions and hashes for all transitive packages, commit it, and install with `uv sync --locked` (which fails if the lock is stale) everywhere, including the Docker build. Upgrades happen via explicit lockfile changes that go through review and tests.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "self-check",
      id: "package-a-cli",
      title: "Package a CLI with the src layout and an entry point",
      difficulty: "medium",
      language: "bash",
      prompt: "Create a packaged project `wordstat` that installs a `wordstat` command. `wordstat FILE` prints the number of lines, words and the 3 most common words (case-insensitive). Use the src layout, `httpx` is NOT needed; add `rich` as an optional extra named `pretty` and `pytest` as a dev dependency. Write one test that calls the counting function directly. Build the wheel and confirm its contents.",
      requirements: [
        "Created with `uv init --package wordstat` (or equivalent src layout)",
        "`[project.scripts]` maps `wordstat` to a `main()` function",
        "`rich` is an optional extra; `pytest` is in the `dev` dependency group",
        "`uv run pytest` passes and `uv build` produces a wheel and an sdist",
      ],
      input: "notes.txt containing:\nthe cat\nthe dog and the bird",
      expectedOutput: "lines: 2\nwords: 7\nthe: 3\ncat: 1\ndog: 1",
      hints: [
        "Use `collections.Counter(words).most_common(3)`; ties keep first-seen order.",
        "`uv add --optional pretty rich` and `uv add --dev pytest` edit pyproject.toml for you.",
        "Check the wheel with `unzip -l dist/wordstat-0.1.0-py3-none-any.whl`.",
      ],
      checklist: [
        "`uv run wordstat notes.txt` prints exactly the expected output from any directory inside the project",
        "`pyproject.toml` contains `[project.optional-dependencies] pretty = [...]` and `[dependency-groups] dev = [...]`",
        "`uv run pytest` reports 1 passed",
        "`dist/` contains a `.whl` and a `.tar.gz`, and the wheel lists `wordstat/cli.py` and an `entry_points.txt`",
        "`uv.lock` is committed and `.venv/` is ignored",
      ],
      solution: `$ uv init --package wordstat && cd wordstat
$ uv add --optional pretty rich
$ uv add --dev pytest

# pyproject.toml (relevant parts)
[project]
name = "wordstat"
version = "0.1.0"
requires-python = ">=3.13"
dependencies = []

[project.optional-dependencies]
pretty = ["rich>=13"]

[project.scripts]
wordstat = "wordstat.cli:main"

[dependency-groups]
dev = ["pytest>=8"]

# src/wordstat/cli.py
import sys
from collections import Counter
from pathlib import Path


def stats(text: str) -> tuple[int, int, list[tuple[str, int]]]:
    words = text.lower().split()
    return len(text.splitlines()), len(words), Counter(words).most_common(3)


def main() -> None:
    lines, words, top = stats(Path(sys.argv[1]).read_text(encoding="utf-8"))
    print(f"lines: {lines}")
    print(f"words: {words}")
    for word, count in top:
        print(f"{word}: {count}")

# tests/test_cli.py
from wordstat.cli import stats

def test_stats():
    assert stats("the cat\\nthe dog and the bird") == (2, 7, [("the", 3), ("cat", 1), ("dog", 1)])

$ uv run pytest -q
1 passed
$ uv build
Successfully built dist/wordstat-0.1.0.tar.gz
Successfully built dist/wordstat-0.1.0-py3-none-any.whl
$ unzip -l dist/wordstat-0.1.0-py3-none-any.whl | grep -E "cli.py|entry_points"
  wordstat/cli.py
  wordstat-0.1.0.dist-info/entry_points.txt`,
      explanation: "The src layout means the test imports `wordstat` from the editable install, exactly as a user would. The entry point gives a real command instead of a script path. The extra is published metadata (`pip install wordstat[pretty]`), while the dev group stays local. Building and listing the wheel proves the module and entry point are really in the distribution.",
    },
    {
      kind: "self-check",
      id: "requirements-to-uv",
      title: "Migrate a requirements.txt project to a locked uv project",
      difficulty: "hard",
      language: "bash",
      prompt: "You inherit a service with `requirements.txt` (`fastapi`, `uvicorn[standard]`, `sqlalchemy>=2`, `pytest`, `ruff`) installed with a bare `pip install -r requirements.txt` in its Dockerfile. Migrate it so that: runtime and dev dependencies are separated, all versions are locked, CI fails on a stale lock, the Docker image excludes dev tools and caches dependency installation, and a `requirements.txt` with hashes is still produced for a legacy scanning tool.",
      requirements: [
        "Create `pyproject.toml` with `requires-python = \">=3.13\"` and move dependencies into `dependencies` and the `dev` group",
        "Generate and commit `uv.lock`",
        "CI uses `uv sync --locked`",
        "Dockerfile installs with `--no-dev` in a dependency-only layer before copying source",
        "Export `requirements.txt` from the lock",
      ],
      hints: [
        "`uv init --bare` creates a minimal pyproject.toml without sample files.",
        "`uv add fastapi \"uvicorn[standard]\" \"sqlalchemy>=2\"` then `uv add --dev pytest ruff`.",
        "`uv export --format requirements-txt --no-dev > requirements.txt` includes hashes by default.",
      ],
      checklist: [
        "`pyproject.toml` lists exactly fastapi, uvicorn[standard] and sqlalchemy under `dependencies`, and pytest and ruff under `[dependency-groups].dev`",
        "`uv sync --locked` succeeds on a clean clone, and fails after you add a dependency to pyproject.toml by hand without re-locking",
        "`docker run IMAGE python -c \"import pytest\"` fails with ModuleNotFoundError",
        "Rebuilding the image after editing only application code reuses the dependency layer",
        "The exported `requirements.txt` contains `--hash=sha256:` lines and no pytest",
      ],
      solution: `$ uv init --bare --python 3.13
$ uv add fastapi "uvicorn[standard]" "sqlalchemy>=2"
$ uv add --dev pytest ruff
$ git rm requirements.txt
$ git add pyproject.toml uv.lock .python-version

# pyproject.toml
[project]
name = "orders-service"
version = "0.1.0"
requires-python = ">=3.13"
dependencies = [
    "fastapi>=0.115",
    "sqlalchemy>=2",
    "uvicorn[standard]>=0.32",
]

[dependency-groups]
dev = ["pytest>=8", "ruff>=0.8"]

# CI step
uv sync --locked && uv run ruff check . && uv run pytest

# Dockerfile
FROM python:3.13-slim
COPY --from=ghcr.io/astral-sh/uv:0.9 /uv /bin/
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy
WORKDIR /app
RUN --mount=type=cache,target=/root/.cache/uv \\
    --mount=type=bind,source=uv.lock,target=uv.lock \\
    --mount=type=bind,source=pyproject.toml,target=pyproject.toml \\
    uv sync --locked --no-install-project --no-dev
COPY . .
RUN --mount=type=cache,target=/root/.cache/uv uv sync --locked --no-dev
CMD ["/app/.venv/bin/uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]

# Legacy scanner
$ uv export --format requirements-txt --no-dev > requirements.txt
$ grep -c "sha256" requirements.txt     # > 0
$ grep pytest requirements.txt          # no output`,
      explanation: "Declared intent (ranges) lives in `pyproject.toml`, the exact resolution in `uv.lock`, and every environment is derived from the lock. `--locked` turns a forgotten re-lock into a CI failure instead of a silent drift. The two-step Docker install keeps the expensive layer stable, and the exported requirements file is a generated artefact of the lock rather than a second source of truth. The exact lower bounds that `uv add` writes depend on the versions current when you run it.",
    },
  ],

  quiz: [
    {
      id: "q-tilde",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which versions satisfy `~=1.4.2`?",
      options: ["1.4.2 up to but excluding 2.0", "1.4.2 up to but excluding 1.5", "Exactly 1.4.2", "Any 1.x"],
      answer: 1,
      explanation: "The compatible-release operator drops the last component: `~=1.4.2` means `>=1.4.2, ==1.4.*`.",
    },
    {
      id: "q-locked-frozen",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "In CI you want the job to **fail** if a developer changed `pyproject.toml` but forgot to update `uv.lock`. Which command?",
      options: ["`uv sync`", "`uv sync --frozen`", "`uv sync --locked`", "`uv lock --upgrade`"],
      answer: 2,
      optionNotes: ["Plain `uv sync` would silently re-lock.", "`--frozen` trusts the lockfile without checking it against pyproject.toml.", null, "This rewrites the lock with newer versions."],
      explanation: "`--locked` asserts that the lockfile is up to date and errors otherwise.",
    },
    {
      id: "q-groups-published",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Packages listed in `[dependency-groups]` are installed automatically when someone runs `pip install your-package` from PyPI.",
      answer: false,
      explanation: "Dependency groups are not part of the published metadata. Only `[project].dependencies` (and requested extras) are installed for consumers.",
    },
    {
      id: "q-entry-point",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the table header so that installing the package creates an `invoice` command: `[project.________]` followed by `invoice = \"invoice_tool.cli:main\"`.",
      accepted: ["scripts"],
      explanation: "`[project.scripts]` defines console-script entry points (`[project.gui-scripts]` exists for GUI apps on Windows).",
    },
    {
      id: "q-wheel-tag",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What does the wheel name `fastjson-2.0.0-cp313-cp313-manylinux_2_17_x86_64.whl` tell you?",
      options: ["Pure Python, installable anywhere", "Compiled for CPython 3.13 on glibc-based Linux x86-64", "A source distribution for Python 3.13", "Compatible with every CPython 3.x"],
      answer: 1,
      explanation: "The tags are python tag (`cp313`), ABI tag (`cp313`) and platform tag (`manylinux_2_17_x86_64`). A pure-Python wheel would be `py3-none-any`.",
    },
    {
      id: "q-src-layout",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about the src layout are true? (Select all that apply)",
      options: ["Tests import the installed package, so missing files in the distribution are caught", "It requires a build backend so the project can be installed", "It makes imports slower at run time", "The package cannot be accidentally imported from the current directory"],
      answers: [0, 1, 3],
      explanation: "Because `src/` is not on `sys.path`, the package is importable only once installed (editable or not), which needs a build backend. Import speed is unaffected.",
    },
  ],

  recap: [
    "`pyproject.toml` holds the build backend, PEP 621 metadata, dependencies, extras, dependency groups, entry points and tool config.",
    "Declare ranges, lock the full graph in `uv.lock`, and derive every environment from it with `uv sync --locked`.",
    "The src layout plus editable installs make tests exercise the installed package; entry points replace script paths.",
    "Libraries use broad lower bounds; applications rely on the lockfile and upgrade deliberately (`uv lock --upgrade-package`).",
    "`uv build` makes wheels and sdists; Docker images install dependencies in a cached layer with `--no-dev` before copying source.",
  ],

  flashcards: [
    { id: "fc-dist-vs-import", kind: "definition", front: "Distribution package vs import package", back: "The distribution is what you install (`python-dateutil`); the import package is what you import (`dateutil`)." },
    { id: "fc-extras-groups", kind: "concept", front: "Extras vs dependency groups", back: "Extras are published, opt-in features for users (`pkg[extra]`); dependency groups are local dev sets (PEP 735), never published." },
    { id: "fc-locked", kind: "syntax", front: "Install exactly the lockfile in CI and fail if it is stale", back: "`uv sync --locked` (add `--no-dev` for production images)." },
    { id: "fc-upper-pin", kind: "mistake", front: "Why not pin `pydantic==2.9.2` in a library?", back: "It conflicts with any other package needing a different version. Libraries declare broad ranges; applications pin via lockfiles." },
    { id: "fc-wheel", kind: "interview", front: "Why prefer wheels over sdists in production?", back: "Installing a wheel just unpacks files: no build tools, no code execution, faster and reproducible." },
  ],

  references: [
    { label: "Python Packaging User Guide: Writing your pyproject.toml", url: "https://packaging.python.org/en/latest/guides/writing-pyproject-toml/" },
    { label: "Packaging specs: Version specifiers (PEP 440)", url: "https://packaging.python.org/en/latest/specifications/version-specifiers/" },
    { label: "Packaging specs: Dependency groups (PEP 735)", url: "https://packaging.python.org/en/latest/specifications/dependency-groups/" },
    { label: "uv docs: Working on projects", url: "https://docs.astral.sh/uv/guides/projects/" },
    { label: "uv docs: Using uv in Docker", url: "https://docs.astral.sh/uv/guides/integration/docker/" },
    { label: "Packaging guide: src layout vs flat layout", url: "https://packaging.python.org/en/latest/discussions/src-layout-vs-flat-layout/" },
  ],
};

export default packagingAndDependencyManagement;
