import type { Module } from "@/types/content";
import filesPathsAndDataFormats from "../lessons/files-and-standard-library/files-paths-and-data-formats";
import collectionsItertoolsAndDatetime from "../lessons/files-and-standard-library/collections-itertools-and-datetime";
import loggingCliAndSubprocess from "../lessons/files-and-standard-library/logging-cli-and-subprocess";

const filesAndStandardLibrary: Module = {
  slug: "files-and-standard-library",
  title: "Files and the Standard Library",
  level: "intermediate",
  introduction: "Python ships with \"batteries included\": a standard library that already solves most everyday problems. This module turns that library into muscle memory. You will handle the file system with `pathlib`, read and write text, JSON, CSV and TOML safely (explicit encodings, streaming, atomic writes), replace hand-rolled data structures with `collections`, `itertools`, `functools`, `heapq` and `bisect`, handle time zones correctly with `zoneinfo`, and finish by turning scripts into dependable command-line tools with `logging`, `argparse`, environment configuration, `subprocess` and regular expressions.",
  objectives: [
    "Manipulate paths and files with pathlib and open(), choosing modes and encodings deliberately",
    "Exchange data as JSON, CSV and TOML and write files atomically",
    "Choose the right standard-library container or iteration tool instead of writing one by hand",
    "Store and compare datetimes correctly using aware UTC values and zoneinfo",
    "Build a command-line tool with argparse, structured logging, environment configuration and safe subprocess calls",
  ],
  lessons: [filesPathsAndDataFormats, collectionsItertoolsAndDatetime, loggingCliAndSubprocess],
  quiz: [
    {
      id: "m8-encoding",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A script that reads `notes.txt` with `open(\"notes.txt\")` works on a developer's Mac but raises `UnicodeDecodeError` on a Windows server. What is the fix?",
      options: ["Open the file in binary mode and ignore the bytes", "Pass `encoding=\"utf-8\"` to `open()`", "Upgrade to Python 3.13", "Wrap the call in `try/except` and skip the file"],
      answer: 1,
      explanation: "Without `encoding=`, `open()` uses the locale's preferred encoding, which is often a legacy code page such as cp1252 on Windows. Always pass `encoding=\"utf-8\"` for text files (UTF-8 mode becomes the default only in Python 3.15).",
      optionNotes: ["Binary mode returns bytes, so you would still need to decode them.", null, "Python 3.13 still uses the locale encoding by default.", "That hides the bug and silently loses data."],
    },
    {
      id: "m8-groupby",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "python", code: `from itertools import groupby\nprint([k for k, _ in groupby("aabaa")])` },
      options: ["['a', 'b']", "['a', 'b', 'a']", "['a', 'a', 'b', 'a', 'a']", "{'a': 4, 'b': 1}"],
      answer: 1,
      explanation: "`groupby` groups *consecutive* equal items only, so the two runs of `a` become separate groups. Sort first (or use `Counter`) if you want one group per distinct key.",
    },
    {
      id: "m8-datetime",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`datetime.now(UTC)` returns an aware datetime, while `datetime.now()` returns a naive one with no time zone attached.",
      answer: true,
      explanation: "Passing a `tzinfo` (such as `datetime.UTC`, available since Python 3.11) produces an aware value. Store and compare aware UTC datetimes; convert to a user's zone with `zoneinfo.ZoneInfo` only for display.",
    },
    {
      id: "m8-subprocess",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "A CLI runs `git log` for a user-supplied branch name. Which choices make it safe and robust? (Select all that apply)",
      options: ["`subprocess.run([\"git\", \"log\", branch], check=True, capture_output=True, text=True)`", "`subprocess.run(f\"git log {branch}\", shell=True)`", "Set a `timeout=` and handle `subprocess.TimeoutExpired`", "Use `os.system` because it is simpler"],
      answers: [0, 2],
      explanation: "An argument list avoids the shell entirely, so a branch named `main; rm -rf ~` is just a strange argument. `check=True` turns a non-zero exit into `CalledProcessError`, and a timeout stops a hung child from blocking forever. `shell=True` with interpolated input and `os.system` both allow shell injection.",
    },
    {
      id: "m8-logging",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Where should `logging.basicConfig(...)` (or `dictConfig`) be called in an application made of many modules?",
      options: ["At the top of every module", "Once, in the entry point (`main()`), before work starts", "Inside each function that logs", "Never; the root logger is configured automatically"],
      answer: 1,
      explanation: "Modules only call `logging.getLogger(__name__)` and log. The application configures handlers, formatters and levels once at startup, so libraries never fight over output.",
    },
    {
      id: "m8-atomic",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "To write a file atomically you write to a temporary file in the same directory and then call which `os` function to swap it into place? Give the function name, e.g. `os.xxx`.",
      accepted: ["os.replace", "replace", "os.replace()"],
      explanation: "`os.replace(tmp, target)` renames atomically on the same file system and overwrites the target on every platform, so readers see either the old or the new file, never a half-written one.",
    },
  ],
  assignment: {
    title: "Build a log-analysis command-line tool",
    brief: "Write `logstat`, a standard-library-only command-line tool that analyses web-server access logs. It scans a directory of `.log` files (some large), parses each line with a regular expression, and produces a report of requests per status code, the top N paths, the slowest requests and requests per hour in a chosen time zone. Results are printed as a table or written as JSON or CSV. Configuration comes from a TOML file, overridable by environment variables and command-line flags.",
    requirements: [
      "Use `pathlib` to find files (`rglob(\"*.log\")`) and stream them line by line with `encoding=\"utf-8\"` and `errors=\"replace\"`; never read a whole file into memory",
      "Parse lines with a compiled regular expression with named groups; count unparseable lines and log them at DEBUG level instead of crashing",
      "Use `Counter` for status codes and paths, `heapq.nlargest` for the slowest requests, and aware datetimes converted with `zoneinfo.ZoneInfo` for the per-hour histogram",
      "An `argparse` interface with `--top`, `--tz`, `--format {table,json,csv}`, `--output` and `-v/--verbose`; settings resolve as flag > environment variable (`LOGSTAT_TZ`) > TOML config > default",
      "Configure logging once in `main()`; write output files atomically via a temporary file and `os.replace`; `main()` returns an exit code passed to `SystemExit`",
    ],
    acceptanceCriteria: [
      "`python -m logstat --help` lists every option with a help string and defaults",
      "Running on a 1 GB log directory keeps memory roughly constant (no list of all lines is ever built)",
      "`--format json --output report.json` produces valid JSON that `json.load` reads back, and interrupting the run never leaves a truncated `report.json`",
      "`--tz Asia/Kolkata` shifts the per-hour buckets by 5.5 hours relative to `--tz UTC`, and an invalid zone name exits with status 2 and a clear message",
      "With `-v`, malformed lines are reported in the logs; without it only the summary and warnings appear",
    ],
    stretchGoals: [
      "Read `.log.gz` files transparently with `gzip.open(..., \"rt\", encoding=\"utf-8\")`",
      "Add a `--since 2h` option parsed into a `timedelta`",
      "Add a `tail` subcommand that follows a file and prints a live status-code count every few seconds",
    ],
  },
  summary: [
    "Use `pathlib.Path` for every path operation, always pass `encoding=\"utf-8\"` for text, stream large files line by line and write important files atomically with `os.replace`.",
    "`json`, `csv` (with `newline=\"\"`) and `tomllib` cover most data exchange; customise JSON with `default=` and keep configuration in TOML.",
    "`collections`, `itertools`, `functools`, `heapq` and `bisect` replace most hand-written containers and loops with tested, faster code.",
    "Store and compare aware UTC datetimes; convert with `zoneinfo` only at the edges.",
    "A dependable CLI configures logging once, parses arguments with argparse, reads environment configuration with validation, calls `subprocess.run` with argument lists, `check=True` and timeouts, and returns an exit code.",
  ],
};

export default filesAndStandardLibrary;
