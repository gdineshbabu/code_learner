import type { Lesson } from "@/types/content";

const filesPathsAndDataFormats: Lesson = {
  slug: "files-paths-and-data-formats",
  title: "Files, Paths and Data Formats: pathlib, open(), JSON, CSV and TOML",
  level: "intermediate",
  minutes: 50,
  summary: "Work with the file system through pathlib, read and write text and binary files safely, stream large files, and exchange data as JSON, CSV and TOML, including atomic writes that never leave a half-written file behind.",
  objectives: [
    "Build, inspect and search paths with `pathlib.Path` instead of string concatenation",
    "Choose the right `open()` mode, always pass `encoding=\"utf-8\"` for text, and stream large files line by line",
    "Serialise and parse JSON, including custom types with `default=`",
    "Read and write CSV correctly with `DictReader`/`DictWriter` and `newline=\"\"`",
    "Read TOML configuration with `tomllib`, use `tempfile` and `shutil`, and write files atomically with `os.replace`",
  ],
  keyConcepts: ["pathlib.Path", "open() modes", "Text vs binary I/O", "Explicit encoding", "Streaming line by line", "json dump/load", "csv DictReader/DictWriter", "tomllib", "tempfile", "shutil", "Atomic write with os.replace"],

  what: `Almost every real program reads or writes files: configuration, logs, exports, uploaded documents, datasets for a model. Python's standard library gives you a complete toolkit for this.

- **\`pathlib\`** represents file-system paths as objects (\`Path\`) with methods for joining, inspecting, globbing, reading and writing.
- **\`open()\`** returns a file object in text mode (decodes bytes to \`str\` using an encoding) or binary mode (raw \`bytes\`).
- **\`json\`**, **\`csv\`** and **\`tomllib\`** convert between files and Python data structures.
- **\`tempfile\`**, **\`shutil\`** and **\`os.replace\`** handle temporary files, copying/moving trees, and safe atomic updates.`,

  why: `File handling bugs are quiet and expensive. A script that builds paths with \`"/"\` string concatenation breaks on Windows. A file opened without an explicit encoding reads correctly on a developer's Mac and produces mojibake (or a \`UnicodeDecodeError\`) on a Windows server. Reading a 20 GB log with \`.read()\` exhausts memory. A CSV written without \`newline=""\` gets blank lines between rows on Windows. And a process killed halfway through writing \`config.json\` leaves a truncated file that crashes the next start-up.

The tools in this lesson remove each of those failure modes with one idiomatic line, which is why reviewers in professional Python teams look for them.`,

  how: `A \`Path\` object is a thin, immutable wrapper around a path string with OS-specific rules (\`PosixPath\` or \`WindowsPath\`). The \`/\` operator joins segments; methods like \`.exists()\` or \`.read_text()\` call into the \`os\` module.

\`open(path, mode, encoding=...)\` asks the operating system for a **file descriptor** and wraps it in layers: a raw \`FileIO\` (bytes from the OS), a \`BufferedReader\`/\`BufferedWriter\` (batches system calls), and, in text mode, a \`TextIOWrapper\` that decodes bytes to \`str\` with the chosen encoding and translates newlines. Iterating a text file yields one line at a time from the buffer, so memory use stays constant regardless of file size.

\`json\`, \`csv\` and \`tomllib\` sit on top of these file objects: \`json.load(f)\` reads text and builds dicts/lists, \`csv.reader\` splits lines into fields respecting quotes, and \`tomllib.load\` parses bytes (it requires a binary file).`,

  subtopics: [
    {
      title: "pathlib: paths as objects",
      body: `\`Path\` replaces most of \`os.path\`. Join with \`/\`, inspect with \`.name\`, \`.stem\`, \`.suffix\`, \`.parent\`, and test with \`.exists()\`, \`.is_file()\`, \`.is_dir()\`. \`Path.cwd()\` and \`Path.home()\` give common anchors; \`Path(__file__).resolve().parent\` gives the directory of the current module, which is how you locate data files shipped next to your code regardless of where the program was launched from.

\`.glob("*.csv")\` matches in one directory and \`.rglob("*.py")\` recurses. Both return lazy generators. \`.mkdir(parents=True, exist_ok=True)\` creates nested directories idempotently, and \`.unlink(missing_ok=True)\` deletes a file without failing if it is already gone.`,
      code: {
        language: "python",
        code: `from pathlib import Path

p = Path("reports") / "2025" / "sales.final.csv"
print(p)              # reports/2025/sales.final.csv   (backslashes on Windows)
print(p.name)         # sales.final.csv
print(p.stem)         # sales.final
print(p.suffix)       # .csv
print(p.parent)       # reports/2025
print(p.with_suffix(".json"))  # reports/2025/sales.final.json`,
      },
    },
    {
      title: "open() modes, text vs binary, and encodings",
      body: `The mode string combines an action and a type:

| Mode | Meaning |
|---|---|
| \`"r"\` | read text (default); file must exist |
| \`"w"\` | write text; **truncates** or creates |
| \`"a"\` | append text; creates if missing |
| \`"x"\` | exclusive create; fails with \`FileExistsError\` if it exists |
| \`"rb"\` / \`"wb"\` | binary read / write: \`bytes\`, no decoding |
| \`"r+"\` | read and write without truncating |

In text mode **always pass \`encoding="utf-8"\`**. Without it Python uses the locale's preferred encoding, which is still \`cp1252\` on many Windows machines (UTF-8 mode becomes the default only in Python 3.15). Module 02 explained why bytes and text differ; here the rule is simply: decode at the boundary, with an explicit encoding. Use binary mode for images, PDFs, archives and anything you hash.`,
    },
    {
      title: "Newlines and streaming large files",
      body: `In text mode Python translates \`"\\r\\n"\` and \`"\\r"\` to \`"\\n"\` on read (*universal newlines*) and writes \`"\\n"\` as the platform separator on write. Each line you iterate keeps its trailing \`"\\n"\`, so call \`.rstrip("\\n")\` or \`.strip()\`.

\`f.read()\` loads the entire file; \`for line in f:\` streams it through an internal buffer (8 KiB-ish chunks), keeping memory flat. For binary data use \`f.read(chunk_size)\` in a loop, or \`iter(lambda: f.read(65536), b"")\`. \`Path.read_text()\`/\`write_text()\` are convenient one-shot helpers for small files only.`,
      code: {
        language: "python",
        code: `from pathlib import Path

errors = 0
with Path("app.log").open(encoding="utf-8") as f:
    for line in f:                 # one line in memory at a time
        if " ERROR " in line:
            errors += 1
print(errors)`,
      },
    },
    {
      title: "JSON with json.dump/json.load",
      body: `\`json.dumps(obj)\` returns a string; \`json.dump(obj, f)\` writes to a file. \`json.loads(text)\` / \`json.load(f)\` parse. Mapping: dict ↔ object, list/tuple → array (tuples come back as lists), str, int, float, \`True\`/\`False\` ↔ \`true\`/\`false\`, \`None\` ↔ \`null\`. Dict keys are converted to strings.

Types JSON does not know (\`datetime\`, \`Decimal\`, \`set\`, dataclasses) raise \`TypeError: Object of type X is not JSON serializable\`. Pass \`default=fn\`, a function called for each unknown object that returns something serialisable. Use \`indent=2\` for human-readable files, \`ensure_ascii=False\` to keep non-ASCII characters readable, and \`sort_keys=True\` for stable diffs.`,
    },
    {
      title: "CSV, TOML, tempfile, shutil and atomic writes",
      body: `**CSV**: open with \`newline=""\` (the \`csv\` module handles line endings itself, otherwise you get blank rows on Windows and broken quoted multi-line fields). \`csv.DictReader\` yields one dict per row keyed by the header; every value is a **string**, so convert types yourself. \`csv.DictWriter(f, fieldnames=[...])\` with \`writeheader()\` and \`writerows()\` writes them.

**TOML**: \`tomllib\` (3.11+) parses TOML such as \`pyproject.toml\`. It is **read-only** and needs a binary file: \`open(path, "rb")\`. To write TOML use a third-party package such as \`tomli-w\`.

**tempfile**: \`TemporaryDirectory()\` and \`NamedTemporaryFile()\` create uniquely named, auto-cleaned files/dirs; ideal for tests and intermediate artefacts. **shutil**: \`copy2\` (copy with metadata), \`copytree\`, \`move\`, \`rmtree\`, \`make_archive\`, \`disk_usage\`.

**Atomic writes**: write to a temporary file in the **same directory**, flush and \`os.fsync\`, then \`os.replace(tmp, target)\`. \`os.replace\` is atomic on POSIX and Windows when both paths are on the same file system, so readers see either the old file or the complete new one, never a partial write.`,
    },
  ],

  syntax: {
    body: "The everyday file-handling vocabulary in one place:",
    code: {
      language: "python",
      code: `from pathlib import Path
import json, csv, tomllib, os, tempfile, shutil

base = Path(__file__).resolve().parent
data = base / "data"
data.mkdir(parents=True, exist_ok=True)

text = (data / "notes.txt").read_text(encoding="utf-8")
(data / "out.txt").write_text("hello\\n", encoding="utf-8")

with open(data / "big.log", encoding="utf-8") as f:     # text, streamed
    for line in f: ...

with open(data / "image.png", "rb") as f:               # binary
    header = f.read(8)

obj = json.loads('{"a": 1}');  s = json.dumps(obj, indent=2)
with open(data / "rows.csv", newline="", encoding="utf-8") as f:
    rows = list(csv.DictReader(f))
with open("pyproject.toml", "rb") as f:
    config = tomllib.load(f)

for path in data.rglob("*.json"): ...
shutil.copy2(data / "out.txt", data / "backup.txt")
os.replace(data / "out.tmp", data / "out.txt")           # atomic rename`,
    },
  },

  examples: [
    {
      id: "path-basics",
      title: "Locating files relative to the script and listing a directory",
      level: "basic",
      language: "python",
      filename: "list_csv.py",
      code: `from pathlib import Path

HERE = Path(__file__).resolve().parent
data_dir = HERE / "data"
data_dir.mkdir(exist_ok=True)

for name in ["b.csv", "a.csv", "notes.txt"]:
    (data_dir / name).write_text("x\\n", encoding="utf-8")

for path in sorted(data_dir.glob("*.csv")):
    print(path.name, path.stat().st_size, "bytes")`,
      expectedOutput: `a.csv 2 bytes
b.csv 2 bytes`,
      explanation: "`Path(__file__).resolve().parent` makes the script work no matter which directory it is launched from. `glob` returns paths in arbitrary file-system order, so wrap it in `sorted()` when order matters. Each file contains `x` plus a newline: 2 bytes.",
    },
    {
      id: "json-default",
      title: "JSON round trip with a custom default= for datetime and Decimal",
      level: "intermediate",
      language: "python",
      code: `import json
from datetime import datetime, UTC
from decimal import Decimal

order = {
    "id": 7,
    "total": Decimal("19.90"),
    "tags": {"gift"},
    "created": datetime(2025, 3, 1, 12, 0, tzinfo=UTC),
}

def to_jsonable(obj):
    if isinstance(obj, datetime):
        return obj.isoformat()
    if isinstance(obj, Decimal):
        return str(obj)            # keep exact digits; never float()
    if isinstance(obj, set):
        return sorted(obj)
    raise TypeError(f"cannot serialise {type(obj).__name__}")

text = json.dumps(order, default=to_jsonable)
print(text)
back = json.loads(text)
print(type(back["created"]).__name__, back["tags"])`,
      expectedOutput: `{"id": 7, "total": "19.90", "tags": ["gift"], "created": "2025-03-01T12:00:00+00:00"}
str ['gift']`,
      explanation: "`default` is only called for objects the encoder cannot handle. It must return a serialisable value or raise `TypeError` itself. Note that the round trip is lossy: dates come back as strings and the set as a list, so parsing code must convert them back (or use a schema library such as Pydantic).",
    },
    {
      id: "csv-dictreader",
      title: "CSV in, aggregated CSV out",
      level: "intermediate",
      language: "python",
      code: `import csv
from pathlib import Path

Path("sales.csv").write_text(
    "region,amount\\nnorth,10.5\\nsouth,4\\nnorth,2.5\\n", encoding="utf-8"
)

totals: dict[str, float] = {}
with open("sales.csv", newline="", encoding="utf-8") as f:
    for row in csv.DictReader(f):
        totals[row["region"]] = totals.get(row["region"], 0) + float(row["amount"])

with open("totals.csv", "w", newline="", encoding="utf-8") as f:
    writer = csv.DictWriter(f, fieldnames=["region", "total"])
    writer.writeheader()
    writer.writerows({"region": r, "total": t} for r, t in sorted(totals.items()))

print(Path("totals.csv").read_text(encoding="utf-8"))`,
      expectedOutput: `region,total
north,13.0
south,4.0`,
      explanation: "`DictReader` values are strings, so `float(row[\"amount\"])` is required. `newline=\"\"` lets the csv module control line endings (it writes `\\r\\n` by default, as the CSV RFC specifies; `read_text` translates them back to `\\n`).",
    },
    {
      id: "tomllib-config",
      title: "Reading configuration from TOML",
      level: "intermediate",
      language: "python",
      code: `import tomllib
from pathlib import Path

Path("settings.toml").write_text('''
[server]
host = "0.0.0.0"
port = 8080

[features]
enabled = ["search", "export"]
''', encoding="utf-8")

with open("settings.toml", "rb") as f:      # tomllib requires binary mode
    cfg = tomllib.load(f)

print(cfg["server"]["port"] + 1, cfg["features"]["enabled"])`,
      expectedOutput: `8081 ['search', 'export']`,
      explanation: "TOML values are typed: `port` is already an `int` and `enabled` a list, unlike INI or `.env` files where everything is a string. Passing a text-mode file raises `TypeError: File must be opened in binary mode`.",
    },
    {
      id: "atomic-write",
      title: "Real-world: atomic JSON state file",
      level: "real-world",
      language: "python",
      filename: "state.py",
      code: `import json
import os
import tempfile
from pathlib import Path

def write_json_atomic(path: Path, data: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(dir=path.parent, prefix=path.name, suffix=".tmp")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as tmp:
            json.dump(data, tmp, indent=2, ensure_ascii=False)
            tmp.flush()
            os.fsync(tmp.fileno())          # data is on disk before the rename
        os.replace(tmp_name, path)          # atomic swap on the same file system
    except BaseException:
        Path(tmp_name).unlink(missing_ok=True)
        raise

state = Path("state/checkpoint.json")
write_json_atomic(state, {"last_id": 42, "city": "Zürich"})
print(json.loads(state.read_text(encoding="utf-8")))
print(sorted(p.name for p in state.parent.iterdir()))`,
      expectedOutput: `{'last_id': 42, 'city': 'Zürich'}
['checkpoint.json']`,
      explanation: "The temporary file is created in the target's directory so that `os.replace` is a rename within one file system (atomic), not a cross-device copy. If anything fails, including Ctrl+C (`BaseException`), the temp file is removed and the old checkpoint is untouched. This is the pattern behind safe config saves, ETL checkpoints and cache files.",
    },
  ],

  internals: `### The I/O stack

\`open("f.txt", encoding="utf-8")\` returns an \`io.TextIOWrapper\` wrapping an \`io.BufferedReader\` wrapping an \`io.FileIO\` that holds an OS file descriptor (an integer). \`f.buffer\` and \`f.buffer.raw\` expose the lower layers. Writes accumulate in the buffer and reach the OS on \`flush()\`, \`close()\`, or when the buffer fills; reaching the **disk** additionally requires \`os.fsync()\`, because the OS has its own page cache. That is why the atomic-write example calls both.

If you forget to close a file, CPython's reference counting usually closes it when the object is garbage collected, but other implementations (PyPy) and reference cycles delay that, and a \`ResourceWarning\` is emitted in development mode (\`python -X dev\`). \`with\` makes closing deterministic.

### pathlib and os

\`Path\` methods delegate to \`os\` functions (\`os.stat\`, \`os.scandir\`, \`os.mkdir\`). Since Python 3.12, \`Path\` can be subclassed directly, and \`Path.walk()\` provides an \`os.walk\` equivalent. Since 3.13, a \`glob\` pattern ending in \`**\` matches files as well as directories, and \`Path.from_uri()\` converts \`file://\` URIs.

### Parsers

\`json\` uses a C accelerator (\`_json\`) for both encoding and decoding. \`csv\` is implemented in C as a small state machine that tracks quoting, which is why it can handle commas and newlines inside quoted fields. \`tomllib\` is a pure-Python parser vendored from the \`tomli\` project.`,

  mistakes: [
    {
      title: "Relying on the default encoding",
      explanation: "Without `encoding=`, text mode uses the locale encoding, so the same file decodes differently on different machines. Python's `EncodingWarning` (enable with `-X warn_default_encoding`) flags these calls.",
      wrong: { language: "python", code: `with open("names.txt") as f:          # cp1252 on many Windows hosts
    names = f.read().splitlines()` },
      right: { language: "python", code: `with open("names.txt", encoding="utf-8") as f:
    names = f.read().splitlines()` },
    },
    {
      title: "Reading a huge file into memory",
      explanation: "`f.read()` and `f.readlines()` load everything. For logs and datasets iterate the file object instead.",
      wrong: { language: "python", code: `lines = open("huge.log", encoding="utf-8").readlines()   # also never closed
count = sum(1 for l in lines if "ERROR" in l)` },
      right: { language: "python", code: `with open("huge.log", encoding="utf-8") as f:
    count = sum(1 for line in f if "ERROR" in line)` },
    },
    {
      title: "Opening CSV files without newline=\"\"",
      explanation: "The csv writer emits `\\r\\n`; text mode on Windows translates the `\\n` again, producing `\\r\\r\\n` and an empty row between records. Quoted fields containing newlines also break on read.",
      wrong: { language: "python", code: `with open("out.csv", "w", encoding="utf-8") as f:
    csv.writer(f).writerows(rows)` },
      right: { language: "python", code: `with open("out.csv", "w", newline="", encoding="utf-8") as f:
    csv.writer(f).writerows(rows)` },
    },
    {
      title: "Overwriting a file in place",
      explanation: "Opening the real target with `\"w\"` truncates it immediately; a crash before the write finishes leaves an empty or partial file. Write to a temp file in the same directory and `os.replace` it.",
      wrong: { language: "python", code: `with open("config.json", "w", encoding="utf-8") as f:
    json.dump(config, f)        # crash here = corrupt config` },
      right: { language: "python", code: `write_json_atomic(Path("config.json"), config)   # temp file + fsync + os.replace` },
    },
  ],

  bestPractices: [
    "Use `pathlib.Path` for every path; join with `/` and never build paths by string concatenation.",
    "Always pass `encoding=\"utf-8\"` in text mode (and `newline=\"\"` for CSV); use binary mode for non-text data and for `tomllib`.",
    "Use `with` for every file so it is closed deterministically, even on errors.",
    "Stream large files by iterating the file object or reading fixed-size chunks; reserve `read_text()` for small files.",
    "Convert types explicitly at the boundary: CSV values are strings, JSON dates are strings; validate them before use.",
    "Write important files atomically (temp file in the same directory, `fsync`, `os.replace`).",
    "Use `tempfile.TemporaryDirectory()` (or pytest's `tmp_path`) instead of hard-coded `/tmp/...` paths.",
  ],

  interview: [
    {
      question: "What is the difference between text mode and binary mode in Python, and why does encoding matter?",
      answer: "Binary mode returns raw `bytes` exactly as stored. Text mode wraps the binary stream in a `TextIOWrapper` that decodes bytes to `str` with an encoding and translates newlines. If you omit `encoding`, Python uses the locale's preferred encoding, which differs across machines (often cp1252 on Windows), so the same file can decode differently or fail. Production code should always specify `encoding=\"utf-8\"` (or the known encoding of the data).",
      level: "intermediate",
    },
    {
      question: "How would you safely update a configuration file so a crash never leaves it corrupt?",
      answer: "Write the new content to a temporary file in the same directory (`tempfile.mkstemp(dir=target.parent)`), flush and `os.fsync` it, then call `os.replace(tmp, target)`. The rename is atomic on the same file system on both POSIX and Windows, so readers see either the complete old file or the complete new one. Clean up the temp file on failure.",
      level: "advanced",
    },
    {
      question: "How do you serialise objects that `json` does not support?",
      answer: "Pass `default=` to `json.dump(s)`: a function that converts unknown objects (e.g. `datetime` → `isoformat()`, `Decimal` → `str`, dataclass → `dataclasses.asdict`) or raises `TypeError`. Alternatively subclass `json.JSONEncoder` and override `default`. For parsing back into rich types, use `object_hook` or a validation library such as Pydantic.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "self-check",
      id: "log-summary",
      title: "Summarise a directory of log files",
      difficulty: "medium",
      language: "python",
      prompt: "Write `summarise_logs(root: Path) -> dict[str, int]` that finds every `*.log` file under `root` (recursively), streams each one line by line, and counts lines by level. A line looks like `2025-03-01T10:00:00 ERROR payment failed`; the level is the second whitespace-separated field. Skip blank lines. Then write the result to `root / \"summary.json\"` with `indent=2` and sorted keys.",
      requirements: [
        "Use `Path.rglob` and `with open(..., encoding=\"utf-8\")`",
        "Never call `.read()` or `.readlines()` on log files",
        "Return a plain dict, e.g. `{\"ERROR\": 2, \"INFO\": 5}`",
        "Write the JSON summary with sorted keys",
      ],
      input: "root/a.log: 'T INFO start\\nT ERROR x\\n\\n'  root/sub/b.log: 'T INFO y\\n'",
      expectedOutput: "{'ERROR': 1, 'INFO': 2}",
      hints: [
        "`collections.Counter` or `dict.get(level, 0) + 1` both work for counting.",
        "`line.split()` with no argument splits on runs of whitespace and ignores the trailing newline; check `if not parts: continue` for blank lines.",
        "`json.dumps(result, indent=2, sort_keys=True)` then `write_text(..., encoding=\"utf-8\")`.",
      ],
      checklist: [
        "Logs in nested subdirectories are included (rglob, not glob)",
        "The sample input returns `{'ERROR': 1, 'INFO': 2}`",
        "Blank lines do not cause an IndexError",
        "Files are opened with an explicit UTF-8 encoding inside `with` blocks",
        "`summary.json` exists afterwards and its keys are in alphabetical order",
      ],
      solution: `import json
from collections import Counter
from pathlib import Path


def summarise_logs(root: Path) -> dict[str, int]:
    counts: Counter[str] = Counter()
    for log_file in sorted(root.rglob("*.log")):
        with open(log_file, encoding="utf-8") as f:
            for line in f:
                parts = line.split()
                if len(parts) < 2:
                    continue
                counts[parts[1]] += 1
    result = dict(counts)
    (root / "summary.json").write_text(
        json.dumps(result, indent=2, sort_keys=True) + "\\n", encoding="utf-8"
    )
    return result`,
      explanation: "Iterating each file object streams it, so memory stays constant even for gigabyte logs. `rglob` recurses into subdirectories. `Counter` is a dict subclass, and converting with `dict()` returns a plain dict for callers and for JSON.",
    },
    {
      kind: "self-check",
      id: "csv-to-json",
      title: "Convert a CSV export to typed JSON, atomically",
      difficulty: "hard",
      language: "python",
      prompt: "Given `products.csv` with header `sku,name,price,in_stock` (price like `19.90`, in_stock `yes`/`no`), write `convert(csv_path: Path, json_path: Path) -> int` that produces a JSON array of objects with `price` as a string with exactly two decimals (from `Decimal`), `in_stock` as a boolean, and rows sorted by sku. Rows with an invalid price must be skipped and reported to stderr. Write the JSON atomically and return the number of rows written.",
      requirements: [
        "Open the CSV with `newline=\"\"` and `encoding=\"utf-8\"`",
        "Use `decimal.Decimal` for prices, never float",
        "Write through a temp file + `os.replace`",
        "Print skipped rows to `sys.stderr` with their line number",
      ],
      input: "sku,name,price,in_stock\nB2,Mug,7.5,yes\nA1,Pen,abc,no\nA0,Cap,12,no",
      expectedOutput: "returns 2; JSON: [{\"sku\": \"A0\", \"name\": \"Cap\", \"price\": \"12.00\", \"in_stock\": false}, {\"sku\": \"B2\", \"name\": \"Mug\", \"price\": \"7.50\", \"in_stock\": true}]",
      hints: [
        "`Decimal(\"abc\")` raises `decimal.InvalidOperation`; catch that specific exception.",
        "`reader.line_num` gives the current physical line number of a `csv.DictReader`.",
        "Format with `f\"{price:.2f}\"` or `str(price.quantize(Decimal(\"0.01\")))`.",
      ],
      checklist: [
        "The sample returns 2 and skips `A1` with a message mentioning line 3",
        "Prices in the JSON are strings `\"12.00\"` and `\"7.50\"`",
        "`in_stock` values are JSON booleans, not strings",
        "No `.tmp` file remains next to the output after success or failure",
        "Re-running on the same input produces byte-identical output",
      ],
      solution: `import csv
import json
import os
import sys
import tempfile
from decimal import Decimal, InvalidOperation
from pathlib import Path


def convert(csv_path: Path, json_path: Path) -> int:
    rows = []
    with open(csv_path, newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            try:
                price = Decimal(row["price"])
            except InvalidOperation:
                print(f"line {reader.line_num}: bad price {row['price']!r}", file=sys.stderr)
                continue
            rows.append({
                "sku": row["sku"],
                "name": row["name"],
                "price": f"{price:.2f}",
                "in_stock": row["in_stock"].strip().lower() == "yes",
            })
    rows.sort(key=lambda r: r["sku"])

    fd, tmp = tempfile.mkstemp(dir=json_path.parent, suffix=".tmp")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as out:
            json.dump(rows, out, indent=2)
            out.flush()
            os.fsync(out.fileno())
        os.replace(tmp, json_path)
    except BaseException:
        Path(tmp).unlink(missing_ok=True)
        raise
    return len(rows)`,
      explanation: "Typed conversion happens at the boundary: CSV gives strings, the function emits a well-defined JSON schema. `Decimal` keeps prices exact and formatting with `.2f` normalises `7.5` and `12` to two decimals. Sorting makes the output deterministic, and the temp-file-plus-`os.replace` pattern guarantees consumers never see a partial file.",
    },
  ],

  quiz: [
    {
      id: "q-mode-w",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What happens when you `open(\"data.txt\", \"w\", encoding=\"utf-8\")` and `data.txt` already contains 1 MB of text?",
      options: ["New writes are appended", "The file is truncated to zero length immediately", "`FileExistsError` is raised", "The file is opened read-only"],
      answer: 1,
      explanation: "Mode `\"w\"` truncates (or creates) the file as soon as it is opened. Use `\"a\"` to append or `\"x\"` to fail if it exists.",
      optionNotes: ["That is mode \"a\".", null, "That is mode \"x\".", null],
    },
    {
      id: "q-tomllib-mode",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Why does this raise `TypeError`?",
      code: { language: "python", code: `import tomllib
with open("pyproject.toml", encoding="utf-8") as f:
    data = tomllib.load(f)` },
      options: ["tomllib cannot read pyproject.toml", "tomllib.load requires a file opened in binary mode", "The encoding must be utf-16", "tomllib only has loads()"],
      answer: 1,
      explanation: "`tomllib.load` requires a binary file (`open(path, \"rb\")`) so it can enforce TOML's UTF-8 rule itself. For a string use `tomllib.loads(text)`.",
    },
    {
      id: "q-json-tuple",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "python", code: `import json
print(json.loads(json.dumps({1: (2, 3)})))` },
      options: ["{1: (2, 3)}", "{'1': [2, 3]}", "{1: [2, 3]}", "TypeError"],
      answer: 1,
      explanation: "JSON object keys are always strings, so `1` becomes `\"1\"`, and tuples are encoded as arrays, which decode to lists.",
    },
    {
      id: "q-stream",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these keep memory roughly constant for a 10 GB text file? (Select all that apply)",
      options: ["`for line in f:`", "`f.readlines()`", "`while chunk := f.read(65536):`", "`Path(p).read_text()`"],
      answers: [0, 2],
      explanation: "Iterating the file and reading fixed-size chunks both stream. `readlines()` and `read_text()` load the whole file.",
    },
    {
      id: "q-csv-newline",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the call so the csv module controls line endings: `open(\"out.csv\", \"w\", encoding=\"utf-8\", newline=____)`",
      accepted: ["\"\"", "''", "empty string"],
      explanation: "`newline=\"\"` disables newline translation so the csv writer's `\\r\\n` terminators and quoted embedded newlines are preserved exactly.",
    },
    {
      id: "q-os-replace",
      format: "boolean",
      category: "scenario",
      difficulty: "hard",
      prompt: "For an atomic update, it is fine to create the temporary file in the system temp directory and then `os.replace` it onto a target on a different disk.",
      answer: false,
      explanation: "`os.replace` is only an atomic rename within one file system; across devices it fails with `OSError` (EXDEV). Create the temp file in the target's own directory.",
    },
  ],

  recap: [
    "`pathlib.Path` is the modern way to build, inspect, glob, read and write paths; locate bundled data with `Path(__file__).resolve().parent`.",
    "Pick `open()` modes deliberately (`r`, `w` truncates, `a`, `x`, `b`) and always pass `encoding=\"utf-8\"` in text mode.",
    "Iterate file objects to stream large files; `read()`/`read_text()` are for small files.",
    "`json` needs `default=` for custom types; `csv` needs `newline=\"\"` and yields strings; `tomllib` reads binary files only.",
    "Write important files atomically: temp file in the same directory, `fsync`, `os.replace`; use `tempfile` and `shutil` for scratch files and tree operations.",
  ],

  flashcards: [
    { id: "fc-path-join", kind: "syntax", front: "Join path segments with pathlib", back: "`Path(\"reports\") / \"2025\" / \"sales.csv\"`" },
    { id: "fc-encoding", kind: "mistake", front: "Why pass `encoding=\"utf-8\"` to `open()`?", back: "Otherwise the locale encoding is used (often cp1252 on Windows), so files decode differently on different machines." },
    { id: "fc-csv-newline", kind: "concept", front: "Why `newline=\"\"` for CSV files?", back: "The csv module handles line endings itself; without it you get blank rows on Windows and broken multi-line fields." },
    { id: "fc-atomic", kind: "interview", front: "Atomic file write recipe", back: "Temp file in the same directory → write → flush + `os.fsync` → `os.replace(tmp, target)`." },
    { id: "fc-tomllib", kind: "definition", front: "`tomllib`", back: "Standard-library (3.11+) read-only TOML parser; `tomllib.load` needs a file opened in `\"rb\"` mode." },
  ],

  references: [
    { label: "Python docs: pathlib", url: "https://docs.python.org/3/library/pathlib.html" },
    { label: "Python tutorial: Reading and writing files", url: "https://docs.python.org/3/tutorial/inputoutput.html#reading-and-writing-files" },
    { label: "Python docs: json", url: "https://docs.python.org/3/library/json.html" },
    { label: "Python docs: csv", url: "https://docs.python.org/3/library/csv.html" },
    { label: "Python docs: tomllib", url: "https://docs.python.org/3/library/tomllib.html" },
    { label: "Python docs: tempfile", url: "https://docs.python.org/3/library/tempfile.html" },
    { label: "Python docs: shutil", url: "https://docs.python.org/3/library/shutil.html" },
    { label: "Python docs: os.replace", url: "https://docs.python.org/3/library/os.html#os.replace" },
  ],
};

export default filesPathsAndDataFormats;
