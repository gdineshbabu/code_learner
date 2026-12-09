import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Bash scripting fundamentals                                       */
/* -------------------------------------------------------------------------- */

const bashFundamentals: Lesson = {
  slug: "bash-scripting-fundamentals",
  title: "Bash Scripting: Variables, Quoting, Control Flow and Exit Codes",
  level: "beginner",
  minutes: 40,
  summary: "Write bash scripts that behave predictably: variables and parameter expansion, correct quoting, conditionals, loops, functions, exit codes and strict mode with set -euo pipefail.",
  objectives: [
    "Use variables, arguments and parameter expansion correctly",
    "Explain word splitting and globbing, and quote to prevent them",
    "Write conditionals with [[ ]], loops and functions that return status codes",
    "Make scripts fail fast and clean up with set -euo pipefail and trap",
  ],
  keyConcepts: ["Shebang", "Variables and environment", "Parameter expansion", "Quoting", "Word splitting", "Exit status", "[[ ]] tests", "Functions and local", "set -euo pipefail", "trap"],

  what: `A **shell script** is a text file of commands run by a shell such as **bash**. Scripts glue together programs: they install packages, deploy releases, rotate logs and run in every CI pipeline.

Bash has variables, conditionals, loops and functions, but its execution model is different from general-purpose languages: everything is a **string**, commands communicate through **exit codes** and **streams**, and the shell rewrites each command line (expansion, word splitting, globbing) before running it. Most shell bugs come from not knowing about that rewriting step.`,

  why: `Shell is the lowest common denominator of operations: it is available on every Linux server, container image and CI runner, with no dependencies. Typical tasks:

- Bootstrapping a VM or container (\`entrypoint.sh\`).
- CI steps: build, test, tag and push.
- Operational one-offs: rotating keys, bulk-renaming, health checks.

A careless script can be dangerous. The classic example is \`rm -rf "$DIR/"*\` running with an unset \`DIR\`, which expands to \`rm -rf /*\`. Strict mode and correct quoting turn such silent disasters into immediate, explicit failures.`,

  how: `For each command line, bash performs these steps in order:

1. **Tokenising** into words and operators (\`|\`, \`&&\`, \`>\`, \`;\`).
2. **Expansions**: brace (\`{a,b}\`), tilde (\`~\`), parameter (\`$var\`, \`\${var:-x}\`), command substitution (\`$(cmd)\`), arithmetic (\`$((1+2))\`).
3. **Word splitting**: the results of *unquoted* expansions are split on characters in \`IFS\` (space, tab, newline).
4. **Globbing**: unquoted words containing \`*\`, \`?\` or \`[...]\` are replaced by matching file names.
5. **Quote removal**, then **redirections**, then the command runs.

Double quotes keep steps 2 (except brace and tilde) but **suppress 3 and 4**. Single quotes suppress everything. Every command returns an **exit status** (0 = success, 1-255 = failure) stored in \`$?\`; \`if\`, \`&&\`, \`||\` and \`while\` branch on it.`,

  subtopics: [
    {
      title: "Variables, arguments and parameter expansion",
      body: `Assign without spaces: \`name=value\`. Read with \`$name\` or \`\${name}\`. Variables are local to the shell unless **exported** to child processes (\`export PORT=8080\`).

Script arguments are \`$1\`, \`$2\`…, \`$#\` (count) and \`"$@"\` (all arguments, each kept as a separate word). \`$0\` is the script name, \`$$\` the PID.

Parameter expansion does a lot without external tools:

| Expression | Meaning |
|---|---|
| \`\${var:-default}\` | value, or *default* if unset or empty |
| \`\${var:?message}\` | value, or exit with *message* if unset or empty |
| \`\${var#prefix}\` / \`\${var##prefix}\` | remove shortest / longest matching prefix |
| \`\${var%suffix}\` / \`\${var%%suffix}\` | remove shortest / longest matching suffix |
| \`\${var/old/new}\` | replace first match (\`//\` for all) |
| \`\${#var}\` | length |`,
      code: {
        language: "bash",
        code: `file="/var/log/nginx/access.log.2.gz"
echo "\${file##*/}"      # access.log.2.gz   (basename)
echo "\${file%/*}"       # /var/log/nginx    (dirname)
echo "\${file%.gz}"      # /var/log/nginx/access.log.2
env="\${DEPLOY_ENV:-staging}"
: "\${API_TOKEN:?API_TOKEN must be set}"   # abort early with a clear message`,
      },
    },
    {
      title: "Quoting, word splitting and globbing",
      body: `Unquoted \`$var\` is split into words and each word is glob-expanded. A file called \`my report.txt\` becomes two arguments; a value of \`*\` becomes the list of files in the current directory.

**Rule of thumb: always double-quote expansions** (\`"$var"\`, \`"$(cmd)"\`, \`"$@"\`) unless you specifically want splitting. Use single quotes for literal strings containing \`$\` or backslashes. Use **arrays** to hold lists of arguments safely: \`args=(--verbose --output "$out")\` then \`cmd "\${args[@]}"\`.

\`"$@"\` expands to each argument as its own word; \`"$*"\` joins them into one string; unquoted \`$@\` re-splits them, which is almost never what you want.`,
      code: {
        language: "bash",
        code: `$ f="my report.txt"
$ touch "$f"
$ ls -l $f
ls: cannot access 'my': No such file or directory
ls: cannot access 'report.txt': No such file or directory
$ ls -l "$f"
-rw-r--r-- 1 ada ada 0 Jun  2 12:01 my report.txt`,
      },
    },
    {
      title: "Conditionals and tests",
      body: `\`if\` runs a command and checks its exit status. \`[[ ... ]]\` is bash's test keyword: it does not word-split variables, supports \`&&\`/\`||\` inside, pattern matching with \`==\` and regex with \`=~\`. The POSIX \`[ ... ]\` is a regular command and needs careful quoting.

- Strings: \`[[ $a == "$b" ]]\`, \`[[ -z $s ]]\` (empty), \`[[ -n $s ]]\` (non-empty), \`[[ $f == *.log ]]\` (glob pattern).
- Numbers: \`(( count > 10 ))\` or \`[[ $n -gt 10 ]]\`. Note \`>\` inside \`[[ ]]\` compares **strings** lexically.
- Files: \`-f\` regular file, \`-d\` directory, \`-e\` exists, \`-r\`/\`-w\`/\`-x\` permissions, \`-s\` non-empty.

\`case\` is cleaner than chains of \`if\` for matching one value against patterns.`,
      code: {
        language: "bash",
        code: `if [[ ! -f "$config" ]]; then
  echo "missing $config" >&2
  exit 1
fi

case "$1" in
  start|up)   start_service ;;
  stop)       stop_service ;;
  *)          echo "usage: $0 {start|stop}" >&2; exit 2 ;;
esac`,
      },
    },
    {
      title: "Loops and functions",
      body: `\`for x in "\${list[@]}"\` iterates an array; \`for ((i = 0; i < 5; i++))\` is a C-style loop; \`while read -r line\` processes input line by line (\`-r\` keeps backslashes; set \`IFS=\` to keep leading spaces).

Functions are defined with \`name() { ... }\`. They receive arguments as \`$1\`… and **return an exit status** (0-255) with \`return\`, not a value: to "return" data, print it and capture with \`$(name)\`. Declare variables with \`local\` or they become global.`,
      code: {
        language: "bash",
        code: `retry() {
  local attempts=$1; shift
  local n
  for ((n = 1; n <= attempts; n++)); do
    "$@" && return 0
    echo "attempt $n/$attempts failed: $*" >&2
    sleep $((n * 2))
  done
  return 1
}

retry 5 curl -fsS https://api.example.com/health`,
      },
    },
    {
      title: "Exit codes, strict mode and trap",
      body: `By default bash keeps going after a failed command. **Strict mode** changes that:

- \`set -e\` (errexit): exit when a command fails, except in conditions (\`if cmd\`, \`cmd || x\`, \`while cmd\`).
- \`set -u\` (nounset): referencing an unset variable is an error instead of an empty string.
- \`set -o pipefail\`: a pipeline's status is the last **non-zero** status instead of the last command's status. Without it, \`curl ... | jq .\` succeeds even if curl failed.

\`trap 'cleanup' EXIT\` runs a function whenever the script exits (success, failure or Ctrl+C), which is the right place to remove temp files and release locks. Exit with meaningful codes: 0 for success, 1 for general errors, 2 for usage errors.`,
      code: {
        language: "bash",
        code: `#!/usr/bin/env bash
set -euo pipefail

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

curl -fsSL "$URL" -o "$tmp/release.tgz"   # -f: HTTP errors become non-zero exits
tar -xzf "$tmp/release.tgz" -C /opt/app`,
      },
    },
  ],

  syntax: {
    body: "A script skeleton combining the essentials:",
    code: {
      language: "bash",
      filename: "deploy.sh",
      code: `#!/usr/bin/env bash
set -euo pipefail                      # fail fast
IFS=$'\\n\\t'                            # optional: split only on newline/tab

readonly APP_DIR="/opt/app"
version="\${1:?usage: deploy.sh VERSION}"   # required argument
env="\${DEPLOY_ENV:-staging}"             # optional with default

log() { printf '%s [%s] %s\\n' "$(date -u +%FT%TZ)" "$env" "$*" >&2; }

main() {
  log "deploying $version"
  if ! systemctl is-active --quiet app; then
    log "app not running; starting fresh"
  fi
  for host in web1 web2; do
    ssh "$host" "sudo systemctl restart app" || { log "restart failed on $host"; exit 1; }
  done
}

main "$@"`,
    },
  },

  examples: [
    {
      id: "args-loop",
      title: "Looping over arguments safely",
      level: "basic",
      language: "bash",
      code: `#!/usr/bin/env bash
# count-lines.sh: print line counts for each file argument
set -euo pipefail

if (( $# == 0 )); then
  echo "usage: $0 FILE..." >&2
  exit 2
fi

for f in "$@"; do
  if [[ -r "$f" ]]; then
    printf '%6d %s\\n' "$(wc -l < "$f")" "$f"
  else
    echo "skip: $f (not readable)" >&2
  fi
done

# $ ./count-lines.sh app.log "my report.txt" missing.txt
#    120 app.log
#      4 my report.txt
# skip: missing.txt (not readable)`,
      explanation: "`\"$@\"` preserves each argument exactly, including `my report.txt` with its space. `wc -l < \"$f\"` reads from stdin so wc prints only the number. Errors go to stderr (`>&2`) so stdout stays clean for piping.",
    },
    {
      id: "param-expansion-model",
      title: "Modelling parameter expansion defaults",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// How bash treats \${VAR-x}, \${VAR:-x} and \${VAR:?msg}
// (undefined = unset, "" = set but empty)
function dash(value, fallback) { return value === undefined ? fallback : value; }
function colonDash(value, fallback) { return value === undefined || value === "" ? fallback : value; }
function colonQuestion(value, message) {
  if (value === undefined || value === "") throw new Error(message);
  return value;
}

console.log(JSON.stringify(dash("", "staging")));        // \${ENV-staging} with ENV=""
console.log(JSON.stringify(colonDash("", "staging")));   // \${ENV:-staging} with ENV=""
console.log(JSON.stringify(colonDash(undefined, "8080")));
try {
  colonQuestion(undefined, "API_TOKEN must be set");
} catch (e) {
  console.log("script aborts: " + e.message);
}`,
      expectedOutput: `""
"staging"
"8080"
script aborts: API_TOKEN must be set`,
      explanation: "The colon matters: without it only *unset* triggers the default; with it, *empty* does too. In CI, a secret that is defined but empty is common, so `:-` and `:?` are usually what you want.",
    },
    {
      id: "pipefail-demo",
      title: "Why pipefail matters",
      level: "advanced",
      language: "bash",
      code: `$ bash -c 'curl -fsS https://no-such-host.invalid | wc -c; echo "status=$?"'
curl: (6) Could not resolve host: no-such-host.invalid
0
status=0
$ bash -c 'set -o pipefail; curl -fsS https://no-such-host.invalid | wc -c; echo "status=$?"'
curl: (6) Could not resolve host: no-such-host.invalid
0
status=6
$ bash -c 'false | true; echo "\${PIPESTATUS[@]}"'
1 0`,
      explanation: "Without `pipefail`, a pipeline's status is that of its last command (`wc`, which succeeded), so a failed download looks like success and `set -e` will not stop the script. `PIPESTATUS` exposes the status of every command in the last pipeline.",
    },
    {
      id: "health-check",
      title: "Real-world: a health-check script for CI",
      level: "real-world",
      language: "bash",
      code: `#!/usr/bin/env bash
# wait-for-healthy.sh URL [TIMEOUT_SECONDS]
set -euo pipefail

url="\${1:?usage: $0 URL [TIMEOUT]}"
timeout="\${2:-60}"
deadline=$(( SECONDS + timeout ))     # SECONDS: bash builtin, seconds since start

until curl -fsS --max-time 2 "$url" > /dev/null; do
  if (( SECONDS >= deadline )); then
    echo "service at $url not healthy after \${timeout}s" >&2
    exit 1
  fi
  sleep 2
done
echo "healthy: $url"`,
      explanation: "`until` loops while the command fails. `curl -f` turns HTTP 4xx/5xx into a non-zero exit; `--max-time` stops a hanging connection from blocking the loop. The script exits non-zero on timeout, which fails the CI step. `${timeout}s` needs braces because `$timeouts` would be a different variable.",
    },
  ],

  internals: `### Fork, exec and subshells

Every external command is a fork + exec of a child process. **Builtins** (\`cd\`, \`echo\`, \`read\`, \`export\`, \`[[\`) run inside the shell itself, which is why \`cd\` must be a builtin: a child changing *its* directory cannot affect the parent.

Pipelines and \`$(...)\` run in **subshells** (forked copies of the shell). Variables set inside them are lost when they exit, which explains the classic bug where \`cat file | while read l; do count=$((count+1)); done\` leaves \`count\` at 0 afterwards. Use \`while ...; done < file\` instead, or \`shopt -s lastpipe\`.

### Exit status and set -e edge cases

The status is a byte (0-255): \`exit 256\` becomes 0. \`set -e\` is deliberately ignored in contexts that test a status (\`if\`, \`while\`, \`&&\`, \`||\`, \`!\`) and inside functions called from such contexts, and \`local x=$(cmd)\` masks the failure of \`cmd\` because \`local\` itself succeeds. Declare first (\`local x\`), then assign (\`x=$(cmd)\`).

### Environment

\`export\` marks a variable to be copied into the environment block of child processes at exec time. Children can never modify the parent's environment; that is why \`source env.sh\` (run in the current shell) differs from \`./env.sh\` (run in a child).

> [!TIP]
> Run **ShellCheck** on every script. It catches unquoted expansions, \`local\` masking, useless \`cat\` and dozens of other pitfalls statically.`,

  mistakes: [
    {
      title: "Unquoted variables",
      explanation: "Unquoted expansions are split on whitespace and glob-expanded, breaking on file names with spaces and sometimes matching unexpected files.",
      wrong: { language: "bash", code: `for f in $(ls *.log); do rm $f; done` },
      right: { language: "bash", code: `for f in ./*.log; do
  [[ -e "$f" ]] || continue   # no match: the pattern stays literal
  rm -- "$f"
done` },
    },
    {
      title: "Dangerous rm with an unset variable",
      explanation: "Without `set -u`, an unset variable expands to an empty string, turning `\"$BUILD_DIR\"/*` into `/*`. Use `set -u` and `${VAR:?}` for any path used in a destructive command.",
      wrong: { language: "bash", code: `rm -rf "$BUILD_DIR"/*` },
      right: { language: "bash", code: `set -u
rm -rf "\${BUILD_DIR:?BUILD_DIR is not set}"/*` },
    },
    {
      title: "Using spaces around = in assignments",
      explanation: "`name = value` runs a command called `name` with arguments `=` and `value`. Assignments must have no spaces.",
      wrong: { language: "bash", code: `port = 8080   # bash: port: command not found` },
      right: { language: "bash", code: `port=8080` },
    },
    {
      title: "Expecting return to return data",
      explanation: "`return` sets an exit status (0-255). To produce a value, write it to stdout and capture it with command substitution.",
      wrong: { language: "bash", code: `get_version() { return "1.4.2"; }   # numeric argument required` },
      right: { language: "bash", code: `get_version() { echo "1.4.2"; }
version="$(get_version)"` },
    },
  ],

  bestPractices: [
    "Start scripts with `#!/usr/bin/env bash` and `set -euo pipefail`.",
    "Double-quote every expansion (`\"$var\"`, `\"$(cmd)\"`, `\"$@\"`) unless you need splitting; use arrays for argument lists.",
    "Validate required inputs early with `${VAR:?message}` and print usage to stderr with exit code 2.",
    "Use `local` in functions, `readonly` for constants, and `trap ... EXIT` for cleanup.",
    "Lint with ShellCheck in CI, and switch to Python or Go once a script grows past a few hundred lines or needs real data structures.",
  ],

  interview: [
    {
      question: "What does set -euo pipefail do?",
      answer: "`-e` exits on the first failing command (outside conditional contexts), `-u` treats unset variables as errors, and `-o pipefail` makes a pipeline fail if any command in it fails (status of the rightmost failing command). Together they make scripts fail fast instead of continuing in a broken state.",
      level: "beginner",
    },
    {
      question: "What is the difference between \"$@\" and \"$*\"?",
      answer: "`\"$@\"` expands to each positional parameter as a separate word, preserving spaces inside arguments. `\"$*\"` joins all parameters into a single word separated by the first character of IFS. Use `\"$@\"` to forward arguments.",
      level: "intermediate",
    },
    {
      question: "Why does a counter incremented inside `cmd | while read` loop stay at zero?",
      answer: "Each pipeline segment runs in a subshell. The loop increments a copy of the variable in the subshell, which disappears when the pipeline ends. Redirect input instead (`while read ...; done < file` or `< <(cmd)`) so the loop runs in the current shell.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "pipeline-status",
      title: "Compute a pipeline's exit status",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `pipelineStatus(codes, pipefail)` where `codes` is the array of exit codes of each command in a pipeline (left to right). Without pipefail, bash returns the **last** command's code. With pipefail, it returns the **rightmost non-zero** code, or 0 if all succeeded.",
      requirements: ["Return the last code when `pipefail` is false", "Return the rightmost non-zero code when `pipefail` is true", "Return 0 when every command succeeded"],
      input: "pipelineStatus([6, 0], true)",
      expectedOutput: "6",
      starter: `function pipelineStatus(codes, pipefail) {
  return codes[codes.length - 1];
}
`,
      hints: ["The starter already handles the no-pipefail case.", "For pipefail, scan from the end and return the first non-zero code you meet."],
      tests: [
        { description: "no pipefail: last wins", call: "pipelineStatus([6, 0], false)", expected: 0 },
        { description: "pipefail surfaces curl failure", call: "pipelineStatus([6, 0], true)", expected: 6 },
        { description: "pipefail: rightmost non-zero", call: "pipelineStatus([1, 2, 0], true)", expected: 2 },
        { description: "all succeed", call: "pipelineStatus([0, 0, 0], true)", expected: 0 },
        { description: "single command", call: "pipelineStatus([3], true)", expected: 3, hidden: true },
      ],
      solution: `function pipelineStatus(codes, pipefail) {
  if (!pipefail) return codes[codes.length - 1];
  for (let i = codes.length - 1; i >= 0; i--) {
    if (codes[i] !== 0) return codes[i];
  }
  return 0;
}`,
      explanation: "This is exactly the rule from the bash manual. It shows why `set -e` alone cannot catch a failure in the middle of a pipeline: without pipefail, the shell never sees a non-zero status.",
    },
    {
      kind: "code",
      id: "word-splitting",
      title: "Simulate word splitting of an unquoted expansion",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`splitWords(value, quoted)\` that returns the array of arguments bash would pass to a command for \`cmd $var\` (\`quoted = false\`) or \`cmd "$var"\` (\`quoted = true\`), using the default IFS (space, tab, newline). Ignore globbing.

- Quoted: always exactly one argument, even if empty.
- Unquoted: split on runs of IFS whitespace; leading/trailing whitespace produces no empty words; an empty value produces **no** arguments.`,
      requirements: ["Quoted values become exactly one argument", "Unquoted values split on spaces, tabs and newlines", "No empty strings in the unquoted result"],
      input: "splitWords(\"  my   report.txt \", false)",
      expectedOutput: "[ 'my', 'report.txt' ]",
      starter: `function splitWords(value, quoted) {
  return value.split(" ");
}
`,
      hints: [
        "Handle `quoted` first: return `[value]`.",
        "Walk the string character by character, building the current word; when you hit a space, tab or newline, push the word if non-empty.",
        "Don't forget to push the final word after the loop.",
      ],
      tests: [
        { description: "quoted keeps one argument", call: "splitWords(\"my report.txt\", true)", expected: ["my report.txt"] },
        { description: "unquoted splits", call: "splitWords(\"my report.txt\", false)", expected: ["my", "report.txt"] },
        { description: "runs of whitespace", call: "splitWords(\"  my   report.txt \", false)", expected: ["my", "report.txt"] },
        { description: "tabs and newlines", call: "splitWords(\"a\\tb\\nc\", false)", expected: ["a", "b", "c"] },
        { description: "empty unquoted vanishes", call: "splitWords(\"\", false)", expected: [], hidden: true },
        { description: "empty quoted is one empty arg", call: "splitWords(\"\", true)", expected: [""], hidden: true },
      ],
      solution: `function splitWords(value, quoted) {
  if (quoted) return [value];
  const words = [];
  let current = "";
  for (const ch of value) {
    if (ch === " " || ch === "\\t" || ch === "\\n") {
      if (current) words.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  if (current) words.push(current);
  return words;
}`,
      explanation: "The empty-value case is the dangerous one: `[ $x = yes ]` with an empty `x` becomes `[ = yes ]`, a syntax error, and `rm $file` with an empty `file` passes no argument at all. Quoting gives you exactly one argument, always.",
    },
    {
      kind: "self-check",
      id: "backup-script",
      title: "Write a robust backup script",
      difficulty: "hard",
      language: "bash",
      prompt: "Write `backup.sh SOURCE_DIR [DEST_DIR]` that creates a timestamped `.tar.gz` of SOURCE_DIR in DEST_DIR (default `/var/backups`), keeps only the 7 newest backups, and logs what it did to stderr. It must fail clearly on bad input and never leave partial archives behind.",
      requirements: ["Strict mode", "Argument validation with usage message", "Atomic creation (write to a temp file, then rename)", "Retention of 7 archives"],
      hints: [
        "Write to `\"$dest/.tmp.$$\"` and `mv` it into place only after `tar` succeeds; a `trap` removes the temp file on failure.",
        "`date -u +%Y%m%dT%H%M%SZ` gives a sortable timestamp.",
        "List archives newest-first with `ls -1t`, skip the first 7 with `tail -n +8`, and delete the rest.",
      ],
      checklist: [
        "Starts with a bash shebang and `set -euo pipefail`",
        "Exits with code 2 and a usage message when SOURCE_DIR is missing or not a directory",
        "All expansions of paths are double-quoted",
        "Archive is written to a temporary name and renamed only after tar succeeds",
        "`trap` removes the temporary file on any exit",
        "Retention keeps the 7 newest archives and deletes older ones",
        "Log messages go to stderr",
      ],
      solution: `#!/usr/bin/env bash
set -euo pipefail

usage() { echo "usage: $0 SOURCE_DIR [DEST_DIR]" >&2; exit 2; }
log() { echo "[backup] $*" >&2; }

src="\${1:-}"
dest="\${2:-/var/backups}"
[[ -n "$src" && -d "$src" ]] || usage
mkdir -p "$dest"

name="$(basename "$src")-$(date -u +%Y%m%dT%H%M%SZ).tar.gz"
tmp="$dest/.tmp.$$"
trap 'rm -f "$tmp"' EXIT

log "archiving $src"
tar -czf "$tmp" -C "$(dirname "$src")" "$(basename "$src")"
mv "$tmp" "$dest/$name"
log "created $dest/$name"

# retention: keep the newest 7
ls -1t "$dest"/*.tar.gz | tail -n +8 | while IFS= read -r old; do
  log "removing $old"
  rm -f -- "$old"
done`,
      explanation: "Writing to a temp file and renaming makes the backup atomic: `mv` within one filesystem is a single `rename()` syscall, so readers see either no archive or a complete one. The EXIT trap guarantees cleanup if tar fails under `set -e`. Timestamps in ISO basic format sort lexically and chronologically at the same time.",
    },
  ],

  quiz: [
    {
      id: "q-quote-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "How many arguments does `printf` receive after the format string?",
      code: { language: "bash", code: `msg="hello   big world"\nprintf '[%s]\\n' $msg` },
      options: ["1", "3", "5", "0"],
      answer: 1,
      explanation: "Unquoted `$msg` is split on whitespace into `hello`, `big`, `world`, so printf prints three lines. With `\"$msg\"` it would print one.",
    },
    {
      id: "q-pipefail",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Without `set -o pipefail`, what is the exit status of `false | true`?",
      options: ["0", "1", "It depends on set -e", "2"],
      answer: 0,
      explanation: "A pipeline's status is the last command's status by default; `true` returns 0.",
    },
    {
      id: "q-default",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the expansion so `port` is 8080 when `PORT` is unset **or empty**: `port=\"${PORT___8080}\"` (type the missing operator).",
      accepted: [":-"],
      explanation: "`${PORT:-8080}` uses the default for unset or empty values; `${PORT-8080}` only for unset.",
    },
    {
      id: "q-local-bug",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "With `set -e`, why does this function not abort when `fetch` fails?",
      code: { language: "bash", code: `load() {\n  local data=$(fetch)\n  echo "$data"\n}` },
      options: ["set -e does not apply inside functions", "The exit status of the line is that of `local`, which succeeded", "Command substitution never fails", "echo resets $?"],
      answer: 1,
      explanation: "`local` is a builtin whose own status (0) replaces the substitution's status. Declare and assign separately: `local data; data=$(fetch)`.",
    },
    {
      id: "q-return",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A bash function can `return` a string to its caller.",
      answer: false,
      explanation: "`return` sets a numeric status 0-255. Data is passed back by printing to stdout and capturing with `$(...)`.",
    },
  ],

  recap: [
    "Bash expands, word-splits and globs every unquoted expansion before running a command; double quotes prevent splitting and globbing.",
    "Parameter expansion provides defaults (`:-`), required checks (`:?`) and string trimming without external tools.",
    "`if`, `&&`, `||` and loops branch on exit codes; 0 means success.",
    "Functions return a status; output is captured with `$(...)`; use `local`.",
    "`set -euo pipefail` plus `trap ... EXIT` gives fail-fast scripts that clean up after themselves.",
  ],

  flashcards: [
    { id: "fc-strict", kind: "syntax", front: "Bash strict mode line?", back: "`set -euo pipefail`" },
    { id: "fc-args", kind: "syntax", front: "Forward all script arguments unchanged?", back: "`\"$@\"` (quoted)." },
    { id: "fc-pipefail", kind: "concept", front: "Pipeline status with pipefail?", back: "The rightmost non-zero status, or 0 if all succeeded." },
    { id: "fc-subshell", kind: "mistake", front: "Variable set inside `cmd | while read` is lost. Why?", back: "Pipeline segments run in subshells; use `while ...; done < file`." },
    { id: "fc-trim", kind: "syntax", front: "Basename of `$path` using parameter expansion?", back: "`${path##*/}`" },
  ],

  references: [
    { label: "GNU Bash Reference Manual", url: "https://www.gnu.org/software/bash/manual/bash.html" },
    { label: "Bash manual: Shell Expansions", url: "https://www.gnu.org/software/bash/manual/html_node/Shell-Expansions.html" },
    { label: "ShellCheck", url: "https://www.shellcheck.net/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Pipes, redirection and text processing                            */
/* -------------------------------------------------------------------------- */

const textProcessing: Lesson = {
  slug: "pipes-redirection-text-processing",
  title: "Pipes, Redirection and Text Processing with grep, sed, awk and jq",
  level: "intermediate",
  minutes: 40,
  summary: "Combine small tools through streams: stdin/stdout/stderr, redirection and pipes, then filter and transform text with grep, sed, awk, sort/uniq and JSON with jq.",
  objectives: [
    "Explain file descriptors 0, 1 and 2 and redirect each of them",
    "Build pipelines that filter, count and rank log data",
    "Choose between grep, sed and awk for searching, substitution and field processing",
    "Query and reshape JSON from APIs with jq",
  ],
  keyConcepts: ["File descriptors", "Redirection", "Pipes", "Here documents", "Regular expressions", "grep", "sed", "awk", "sort and uniq", "jq"],

  what: `Unix tools follow one design idea: **small programs that read text from standard input and write text to standard output**, combined with **pipes** (\`|\`). Every process starts with three open streams: **stdin** (fd 0), **stdout** (fd 1) and **stderr** (fd 2). **Redirection** connects them to files; pipes connect one program's stdout to the next program's stdin.

On top of that sit text-processing tools: **grep** searches lines, **sed** edits streams, **awk** processes fields and aggregates, **sort/uniq/cut/wc** reshape and count, and **jq** does the same for JSON.`,

  why: `During an incident you rarely have a dashboard for the exact question you have. You have logs and a shell:

- "Which IPs caused the most 5xx errors in the last hour?"
- "Which endpoints got slower after the deploy?"
- "Give me the names of every pod not in Running state from this JSON."

A one-line pipeline answers these in seconds, on any server, without installing anything. The same tools appear constantly in CI scripts, Dockerfiles and Makefiles.`,

  how: `When bash runs \`a | b\`, it creates a **pipe** (a kernel buffer, 64 KiB by default on Linux), forks both processes, connects \`a\`'s fd 1 to the pipe's write end and \`b\`'s fd 0 to the read end, and runs them **concurrently**. When the buffer is full, \`a\` blocks; when it is empty, \`b\` blocks. This is why pipelines can process files larger than memory and why \`head\` can stop an infinite producer (the writer gets SIGPIPE).

Redirections are applied by the shell before exec, left to right: \`> file\` opens the file on fd 1, \`2>&1\` duplicates fd 1 onto fd 2. Order matters: \`cmd > out 2>&1\` sends both to the file, but \`cmd 2>&1 > out\` sends stderr to the *old* stdout (the terminal).`,

  subtopics: [
    {
      title: "Redirection and file descriptors",
      body: `| Syntax | Effect |
|---|---|
| \`cmd > file\` | stdout to file (truncate) |
| \`cmd >> file\` | stdout to file (append) |
| \`cmd 2> err.log\` | stderr to file |
| \`cmd > all.log 2>&1\` or \`cmd &> all.log\` | both to file |
| \`cmd < file\` | stdin from file |
| \`cmd 2>/dev/null\` | discard errors |
| \`cmd <<'EOF' ... EOF\` | here-document: literal multi-line stdin |
| \`cmd <<< "$var"\` | here-string |
| \`diff <(sort a) <(sort b)\` | process substitution: command output as a file path |

\`set -o noclobber\` makes \`>\` refuse to overwrite existing files (\`>|\` forces). \`tee\` writes stdin to a file *and* stdout, handy with \`sudo\`: \`echo x | sudo tee /etc/file\` (a plain \`sudo echo x > /etc/file\` fails because the redirection is done by your unprivileged shell).`,
    },
    {
      title: "grep: search lines",
      body: `\`grep PATTERN files\` prints matching lines. Useful flags: \`-i\` ignore case, \`-v\` invert, \`-c\` count, \`-n\` line numbers, \`-r\` recursive, \`-l\` file names only, \`-o\` print only the match, \`-E\` extended regex (\`+\`, \`?\`, \`|\`, \`()\` without backslashes), \`-F\` fixed string (no regex), \`-A/-B/-C N\` context lines.

grep exits **0** if something matched, **1** if nothing matched and **2** on error, so it doubles as a test: \`if grep -q "ERROR" app.log; then ...\`. Under \`set -e\`, a grep that finds nothing will stop your script; append \`|| true\` when "no match" is acceptable.`,
      code: {
        language: "bash",
        code: `$ grep -c ' 500 ' access.log
37
$ grep -E 'timeout|refused' -i app.log | tail -n 2
2025-06-02T12:41:07Z ERROR upstream connect timeout host=db1
2025-06-02T12:41:09Z ERROR connection refused host=db1
$ grep -rn --include='*.ts' 'process.env.' src/ | wc -l
14`,
      },
    },
    {
      title: "sed: stream editing",
      body: `sed applies editing commands to each line. The workhorse is substitution: \`s/regex/replacement/flags\` (\`g\` for all matches on the line). Addresses restrict commands: \`/pattern/d\` deletes matching lines, \`5,10p\` with \`-n\` prints lines 5-10.

\`sed -i\` edits files in place. GNU sed accepts \`-i\` alone; BSD/macOS sed requires a backup suffix argument (\`-i ''\`), a classic portability bug. Use \`-E\` for extended regex. Any character can be the delimiter, which avoids escaping slashes in paths: \`s|/usr/local|/opt|\`.`,
      code: {
        language: "bash",
        code: `$ sed -n '2,3p' hosts.txt
web2 10.0.1.12
web3 10.0.1.13
$ sed -E 's/password=[^ ]+/password=***/g' app.log > redacted.log
$ sed -i.bak 's|^#\\?PermitRootLogin.*|PermitRootLogin no|' /etc/ssh/sshd_config`,
      },
    },
    {
      title: "awk: fields and aggregation",
      body: `awk splits each line into fields \`$1\`, \`$2\`… (whitespace by default, \`-F\` to change), with \`$0\` the whole line, \`NF\` the number of fields and \`NR\` the line number. A program is a list of \`pattern { action }\` rules plus optional \`BEGIN\` and \`END\` blocks. Associative arrays make it a tiny aggregation engine:

\`awk '{bytes[$9] += $10} END {for (s in bytes) print s, bytes[s]}' access.log\`

sums response bytes per status code in one pass. Note that \`for (k in arr)\` iterates in unspecified order; pipe to \`sort\` if order matters.`,
      code: {
        language: "bash",
        code: `$ awk '$9 >= 500 {print $1}' access.log | sort | uniq -c | sort -rn | head -3
     21 203.0.113.9
     11 198.51.100.4
      5 192.0.2.77
$ awk -F, 'NR > 1 {sum += $3} END {printf "avg=%.1f\\n", sum / (NR - 1)}' latency.csv
avg=182.4`,
      },
    },
    {
      title: "jq: JSON on the command line",
      body: `jq is a filter language for JSON. \`.\` is the input, \`.field\` and \`.[0]\` index into it, \`.[]\` iterates an array, and \`|\` chains filters. \`select(cond)\` filters, \`map(f)\` transforms arrays, \`{a: .x}\` builds objects, and \`-r\` prints raw strings without quotes, which is what you want when feeding the output to other shell commands. \`--arg name value\` passes shell variables safely instead of interpolating them into the filter.`,
      code: {
        language: "bash",
        code: `$ kubectl get pods -o json | jq -r '.items[] | select(.status.phase != "Running") | .metadata.name'
billing-7c9d8-x2kq4
$ curl -s https://api.github.com/repos/hashicorp/terraform/releases/latest | jq -r '.tag_name'
v1.12.2
$ jq --arg env "$ENV" '.deploy.environment = $env' config.json > config.new.json`,
      },
    },
  ],

  syntax: {
    body: "A reference of the patterns you will use most:",
    code: {
      language: "bash",
      code: `cmd > out.log 2>&1            # both streams to a file
cmd 2>/dev/null               # discard stderr
cmd | tee build.log           # see output and save it
grep -E 'ERROR|WARN' app.log  # extended regex alternation
grep -v '^#' conf | grep -v '^$'  # strip comments and blank lines
sed -E 's/(user)=([^ ]+)/\\1=***/g' file   # backreference in replacement
awk -F: '$3 >= 1000 {print $1}' /etc/passwd   # human users
sort | uniq -c | sort -rn | head  # frequency ranking
cut -d, -f2,5 data.csv        # select CSV columns (no quoted-field support)
jq -r '.items[].name' data.json   # extract strings from JSON
xargs -n1 -P4 cmd             # run cmd for each input line, 4 in parallel`,
    },
  },

  examples: [
    {
      id: "redirection-order",
      title: "Redirection order matters",
      level: "basic",
      language: "bash",
      code: `$ ls /etc/hostname /nope > out.txt 2>&1
$ cat out.txt
ls: cannot access '/nope': No such file or directory
/etc/hostname
$ ls /etc/hostname /nope 2>&1 > out.txt
ls: cannot access '/nope': No such file or directory
$ cat out.txt
/etc/hostname`,
      explanation: "Redirections are processed left to right. In the second command, `2>&1` copies the *current* stdout (the terminal) onto stderr, and only afterwards is stdout pointed at the file. So errors still reach the terminal.",
    },
    {
      id: "top-ips-js",
      title: "What `sort | uniq -c | sort -rn | head` computes",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const log = [
  "203.0.113.9 GET /api/orders 500",
  "198.51.100.4 GET /health 200",
  "203.0.113.9 POST /api/orders 500",
  "192.0.2.77 GET /api/users 502",
  "203.0.113.9 GET /api/orders 200",
];

// awk '$4 >= 500 {print $1}'
const ips = log.map((l) => l.split(" ")).filter((f) => Number(f[3]) >= 500).map((f) => f[0]);

// sort | uniq -c
const counts = new Map();
for (const ip of ips) counts.set(ip, (counts.get(ip) ?? 0) + 1);

// sort -rn | head -2
const top = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 2);
for (const [ip, n] of top) console.log(String(n).padStart(7) + " " + ip);`,
      expectedOutput: `      2 203.0.113.9
      1 192.0.2.77`,
      explanation: "The pipeline is a group-by-and-count. `uniq -c` only collapses **adjacent** duplicates, which is why `sort` must come first; a Map does not have that restriction. Thinking of pipelines as map/filter/reduce makes them easier to design.",
    },
    {
      id: "latency-report",
      title: "Per-endpoint latency with awk",
      level: "advanced",
      language: "bash",
      code: `# access.log format: ip method path status bytes duration_ms
$ awk '{ n[$3]++; sum[$3] += $6; if ($6 > max[$3]) max[$3] = $6 }
       END { for (p in n) printf "%-16s %6d %8.1f %6d\\n", p, n[p], sum[p] / n[p], max[p] }' access.log \\
  | sort -k3 -rn | head -3
/api/orders         812    412.7   3120
/api/search        2041    188.3   1450
/api/users          977     41.9    380`,
      explanation: "One awk pass computes count, average and max per path using three associative arrays. `sort -k3 -rn` sorts numerically by the third column (average latency), descending. For percentiles you need sorted values per key, which is where a real metrics system (Module 6) takes over.",
    },
    {
      id: "jq-incident",
      title: "Real-world: triaging a deployment with jq",
      level: "real-world",
      language: "bash",
      code: `$ kubectl get pods -n shop -o json \\
  | jq -r '.items[]
           | select(any(.status.containerStatuses[]?; .restartCount > 3))
           | [.metadata.name, (.status.containerStatuses[0].restartCount | tostring),
              (.status.containerStatuses[0].lastState.terminated.reason // "n/a")]
           | @tsv' \\
  | column -t
checkout-6d5f9-4wq8z  7  OOMKilled
checkout-6d5f9-r2h7c  5  OOMKilled`,
      explanation: "`.[]?` iterates without erroring on missing arrays, `//` provides a default, and `@tsv` formats arrays as tab-separated lines for `column -t`. Two pods repeatedly OOMKilled points straight at a memory limit, found in seconds from raw API output.",
    },
  ],

  internals: `### Pipes in the kernel

A pipe is a ring buffer in kernel memory (64 KiB by default on Linux, adjustable with \`fcntl(F_SETPIPE_SZ)\`). Writes up to \`PIPE_BUF\` (4096 bytes) are atomic. When the reader exits early (e.g. \`head\`), the writer's next write gets **SIGPIPE** and it terminates, usually silently; under \`pipefail\` this shows up as status 141 (128 + 13), a common surprise in strict-mode scripts using \`head\`.

### Buffering

C programs buffer stdout: line-buffered when writing to a terminal, block-buffered (typically 4-8 KiB) when writing to a pipe. That is why \`tail -f log | grep ERROR | cut ...\` can appear to hang: grep is holding output in its buffer. Use \`grep --line-buffered\` or \`stdbuf -oL\`.

### Regex flavours

grep and sed default to POSIX **basic** regular expressions (BRE), where \`+\`, \`?\`, \`|\` and \`()\` need backslashes; \`-E\` switches to **extended** (ERE). Neither supports Perl features such as \`\\d\` or lookahead (GNU \`grep -P\` does). Character classes like \`[[:digit:]]\` and \`[[:space:]]\` are portable.

### awk and jq evaluation

awk compiles the program once, then for each record splits fields lazily and evaluates rules top to bottom. jq parses JSON into an in-memory tree and evaluates the filter as a stream of values: \`.[]\` produces many outputs and every later filter runs once per output. For multi-gigabyte JSON use \`jq --stream\`.`,

  mistakes: [
    {
      title: "sudo with a redirection",
      explanation: "The redirection is performed by your own (unprivileged) shell before sudo runs, so the write is denied.",
      wrong: { language: "bash", code: `sudo echo "vm.swappiness=10" > /etc/sysctl.d/99-swap.conf   # Permission denied` },
      right: { language: "bash", code: `echo "vm.swappiness=10" | sudo tee /etc/sysctl.d/99-swap.conf > /dev/null` },
    },
    {
      title: "Reading and writing the same file in one pipeline",
      explanation: "The shell truncates the output file *before* the command reads it, leaving an empty file.",
      wrong: { language: "bash", code: `sort users.txt > users.txt   # users.txt is now empty` },
      right: { language: "bash", code: `sort -o users.txt users.txt
# or: sort users.txt > users.tmp && mv users.tmp users.txt` },
    },
    {
      title: "uniq without sort",
      explanation: "`uniq` only removes *adjacent* duplicates, so unsorted input gives wrong counts.",
      wrong: { language: "bash", code: `awk '{print $1}' access.log | uniq -c` },
      right: { language: "bash", code: `awk '{print $1}' access.log | sort | uniq -c | sort -rn` },
    },
    {
      title: "Parsing JSON with grep and sed",
      explanation: "JSON can be reformatted, reordered or escaped at any time; regexes break. Use jq.",
      wrong: { language: "bash", code: `curl -s "$API" | grep -o '"id":[0-9]*' | cut -d: -f2` },
      right: { language: "bash", code: `curl -s "$API" | jq -r '.[].id'` },
    },
  ],

  bestPractices: [
    "Send diagnostics to stderr and data to stdout so scripts stay composable.",
    "Prefer `grep -F` for literal strings and quote patterns in single quotes so the shell leaves them alone.",
    "Use jq (and `--arg`) for JSON and a real CSV parser for CSV with quoted fields.",
    "Write to a temporary file and `mv` it into place instead of redirecting onto a file you are reading.",
    "When a one-liner needs more than two awk arrays or nested logic, move it into a script with comments.",
  ],

  interview: [
    {
      question: "What does `2>&1` mean and why does its position matter?",
      answer: "It makes file descriptor 2 (stderr) a duplicate of whatever fd 1 (stdout) points to *at that moment*. Redirections are applied left to right, so `cmd > f 2>&1` sends both to `f`, while `cmd 2>&1 > f` points stderr at the terminal and then only stdout at `f`.",
      level: "intermediate",
    },
    {
      question: "When would you use awk instead of grep or sed?",
      answer: "grep selects lines, sed edits text in lines, awk understands fields and keeps state. When you need columns, numeric comparisons, aggregation (sums, counts, averages per key) or formatted output, awk is the right tool.",
      level: "beginner",
    },
    {
      question: "Why does `yes | head -1` terminate even though `yes` never stops?",
      answer: "`head` exits after one line and closes the read end of the pipe. The next write by `yes` triggers SIGPIPE (or EPIPE), which by default terminates it. Pipelines are lazy and stream-based, not run to completion one stage at a time.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "count-top",
      title: "Implement sort | uniq -c | sort -rn | head",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `countTop(values, n)` that returns the `n` most frequent values as `[count, value]` pairs, highest count first. Break ties by value in ascending (alphabetical) order so the output is deterministic.",
      requirements: ["Count occurrences of each value", "Sort by count descending, then value ascending", "Return at most `n` pairs"],
      input: "countTop([\"b\", \"a\", \"b\", \"c\", \"a\", \"b\"], 2)",
      expectedOutput: "[ [ 3, 'b' ], [ 2, 'a' ] ]",
      starter: `function countTop(values, n) {
  const counts = {};
  return [];
}
`,
      hints: [
        "Use a `Map` or object to count each value.",
        "Convert to `[count, value]` pairs, then sort with a comparator: `b[0] - a[0] || a[1].localeCompare(b[1])`.",
        "Finish with `.slice(0, n)`.",
      ],
      tests: [
        { description: "basic ranking", call: "countTop([\"b\", \"a\", \"b\", \"c\", \"a\", \"b\"], 2)", expected: [[3, "b"], [2, "a"]] },
        { description: "ties sorted alphabetically", call: "countTop([\"z\", \"y\", \"x\"], 3)", expected: [[1, "x"], [1, "y"], [1, "z"]] },
        { description: "n larger than distinct values", call: "countTop([\"404\", \"404\"], 5)", expected: [[2, "404"]] },
        { description: "empty input", call: "countTop([], 3)", expected: [], hidden: true },
      ],
      solution: `function countTop(values, n) {
  const counts = new Map();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts]
    .map(([value, count]) => [count, value])
    .sort((a, b) => b[0] - a[0] || a[1].localeCompare(b[1]))
    .slice(0, n);
}`,
      explanation: "A hash map counts in one pass (O(n)), so no initial sort is needed, unlike `uniq`, which relies on adjacency. The secondary sort key mirrors `sort -k1,1rn -k2`, giving stable, reproducible reports.",
    },
    {
      kind: "code",
      id: "mini-jq",
      title: "A tiny jq path evaluator",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`jqPath(data, path)\` that evaluates a small subset of jq and returns **an array of all outputs**. Supported syntax (segments can be chained):

- \`.\` → the input itself
- \`.name\` → a field (missing fields produce \`null\`, like jq)
- \`.[N]\` → array index
- \`.[]\` → every element of an array (fan-out)

Examples: \`jqPath({a:{b:1}}, ".a.b")\` → \`[1]\`; \`jqPath({items:[{n:"x"},{n:"y"}]}, ".items[].n")\` → \`["x","y"]\`.`,
      requirements: ["Support `.`, `.field`, `.[N]` and `.[]`, chained", "Return an array of outputs", "Missing fields yield null"],
      input: "jqPath({ items: [{ n: \"x\" }, { n: \"y\" }] }, \".items[].n\")",
      expectedOutput: "[ 'x', 'y' ]",
      starter: `function jqPath(data, path) {
  // Tokenise path into segments, then apply each to every current value.
  return [data];
}
`,
      hints: [
        "Tokenise first: walk the string; after a `.` read a field name up to the next `.` or `[`; a `[` starts either `[]` or `[N]`.",
        "Keep a list `current` of values (starting with `[data]`). For each token, build the next list: field → `v?.[name] ?? null`, index → `v[N]`, iterate → spread `...v`.",
        "Path `.` alone has no tokens, so the result is just `[data]`.",
      ],
      tests: [
        { description: "identity", call: "jqPath({ a: 1 }, \".\")", expected: [{ a: 1 }] },
        { description: "nested field", call: "jqPath({ a: { b: 1 } }, \".a.b\")", expected: [1] },
        { description: "iterate then field", call: "jqPath({ items: [{ n: \"x\" }, { n: \"y\" }] }, \".items[].n\")", expected: ["x", "y"] },
        { description: "index", call: "jqPath({ tags: [\"web\", \"prod\"] }, \".tags[1]\")", expected: ["prod"] },
        { description: "missing field is null", call: "jqPath({ a: {} }, \".a.missing\")", expected: [null], hidden: true },
        { description: "nested iteration", call: "jqPath({ pods: [{ c: [{ r: 1 }, { r: 2 }] }, { c: [{ r: 3 }] }] }, \".pods[].c[].r\")", expected: [1, 2, 3], hidden: true },
      ],
      solution: `function jqPath(data, path) {
  const tokens = [];
  let i = 0;
  while (i < path.length) {
    const ch = path[i];
    if (ch === ".") {
      i++;
      let name = "";
      while (i < path.length && path[i] !== "." && path[i] !== "[") name += path[i++];
      if (name) tokens.push({ type: "field", name });
    } else if (ch === "[") {
      const end = path.indexOf("]", i);
      const inner = path.slice(i + 1, end);
      tokens.push(inner === "" ? { type: "iterate" } : { type: "index", index: Number(inner) });
      i = end + 1;
    } else {
      throw new Error("unexpected character " + ch);
    }
  }

  let current = [data];
  for (const t of tokens) {
    const next = [];
    for (const v of current) {
      if (t.type === "field") next.push(v == null ? null : v[t.name] ?? null);
      else if (t.type === "index") next.push(v[t.index] ?? null);
      else next.push(...v);
    }
    current = next;
  }
  return current;
}`,
      explanation: "jq's core idea is that every filter maps *one input to zero or more outputs*. Keeping a list of current values and applying each segment to every value reproduces that: `.[]` multiplies the list, a field access keeps its length. Real jq adds pipes, `select`, functions and much more on top of the same stream model.",
    },
    {
      kind: "self-check",
      id: "incident-one-liners",
      title: "Incident one-liners",
      difficulty: "medium",
      language: "bash",
      prompt: `Given an nginx access log in the default "combined" format (\`$remote_addr - $remote_user [$time_local] "$request" $status $body_bytes_sent "$http_referer" "$http_user_agent"\`), write one-liners that:

1. Count requests per HTTP status code, most frequent first.
2. Print the 5 client IPs with the most 5xx responses.
3. Print every request path that returned 404, without duplicates.
4. Replace all IPv4 addresses with \`x.x.x.x\` and save the result to \`anon.log\` without modifying the original.`,
      requirements: ["Use only standard tools (awk, sort, uniq, head, sed, grep)", "Each answer is a single pipeline", "Do not modify access.log"],
      hints: [
        "With default whitespace splitting, the status is field `$9` and the path is `$7`.",
        "For 5xx, compare numerically: `$9 >= 500 && $9 < 600`.",
        "For IP anonymisation use `sed -E` with `[0-9]{1,3}(\\.[0-9]{1,3}){3}`.",
      ],
      checklist: [
        "Status counts: `awk '{print $9}' access.log | sort | uniq -c | sort -rn`",
        "Top 5xx IPs: filters `$9 >= 500` before counting and ends with `head -5`",
        "404 paths: prints `$7` for `$9 == 404` and deduplicates with `sort -u` (or `sort | uniq`)",
        "Anonymisation uses `sed -E` with a 4-octet pattern and redirects to `anon.log`, not `-i`",
        "`sort` appears before every `uniq`",
      ],
      solution: `# 1
awk '{print $9}' access.log | sort | uniq -c | sort -rn
# 2
awk '$9 >= 500 && $9 < 600 {print $1}' access.log | sort | uniq -c | sort -rn | head -5
# 3
awk '$9 == 404 {print $7}' access.log | sort -u
# 4
sed -E 's/[0-9]{1,3}(\\.[0-9]{1,3}){3}/x.x.x.x/g' access.log > anon.log`,
      explanation: "In the combined format the quoted request `\"GET /path HTTP/1.1\"` is split into three whitespace fields, so the path is `$7` and the status `$9`. Numeric comparison in awk avoids matching a 500 that appears in the byte count. Writing to a new file keeps the original evidence intact, which matters during incidents.",
    },
  ],

  quiz: [
    {
      id: "q-redir",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Where does the error message go?",
      code: { language: "bash", code: `ls /missing 2>&1 > out.txt` },
      options: ["out.txt", "The terminal", "Nowhere (discarded)", "Both"],
      answer: 1,
      explanation: "stderr was duplicated from stdout while stdout still pointed at the terminal; the file redirection came afterwards.",
    },
    {
      id: "q-grep-exit",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A `set -e` script stops at `count=$(grep -c WARN app.log)` when the log has no warnings. Why?",
      options: ["grep -c is invalid", "grep exits 1 when nothing matches, and set -e treats that as failure", "Command substitution cannot capture numbers", "The file is locked"],
      answer: 1,
      explanation: "grep's status is 1 for \"no match\". Use `grep -c WARN app.log || true` when zero matches is acceptable.",
    },
    {
      id: "q-tools",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "Which tasks are a good fit for awk? (Select all that apply)",
      options: ["Summing a column per key", "Printing the 3rd field of each line", "Extracting fields from deeply nested JSON", "Filtering lines where a numeric column exceeds a threshold"],
      answers: [0, 1, 3],
      explanation: "awk excels at field-based processing and aggregation. Nested JSON belongs to jq.",
    },
    {
      id: "q-jq-raw",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which jq flag prints strings without surrounding quotes? (e.g. `-x`)",
      accepted: ["-r", "--raw-output"],
      explanation: "`-r` outputs raw strings, ready to use as shell arguments.",
    },
    {
      id: "q-sort-same-file",
      format: "boolean",
      category: "bug",
      difficulty: "medium",
      prompt: "`sort data.txt > data.txt` sorts the file in place.",
      answer: false,
      explanation: "The shell truncates data.txt before sort reads it, so the result is an empty file. Use `sort -o data.txt data.txt`.",
    },
  ],

  recap: [
    "Every process has stdin (0), stdout (1) and stderr (2); redirections are applied left to right.",
    "Pipes run stages concurrently through a kernel buffer; early exit downstream triggers SIGPIPE upstream.",
    "grep selects lines (and exits 1 on no match), sed edits streams, awk handles fields and aggregation.",
    "`sort | uniq -c | sort -rn | head` is the canonical frequency ranking.",
    "Use jq with `-r` and `--arg` for JSON instead of regexes.",
  ],

  flashcards: [
    { id: "fc-fds", kind: "definition", front: "File descriptors 0, 1, 2?", back: "stdin, stdout, stderr." },
    { id: "fc-both", kind: "syntax", front: "Send stdout and stderr to the same file?", back: "`cmd > file 2>&1` (or `cmd &> file` in bash)." },
    { id: "fc-uniq", kind: "mistake", front: "Why `sort` before `uniq -c`?", back: "uniq only merges adjacent duplicate lines." },
    { id: "fc-awk", kind: "syntax", front: "awk: sum column 3 grouped by column 1?", back: "`awk '{s[$1]+=$3} END {for (k in s) print k, s[k]}'`" },
    { id: "fc-tee", kind: "concept", front: "How to write a root-owned file from a pipeline?", back: "`... | sudo tee /path > /dev/null`, because redirections run in your unprivileged shell." },
  ],

  references: [
    { label: "Bash manual: Redirections", url: "https://www.gnu.org/software/bash/manual/html_node/Redirections.html" },
    { label: "GNU awk User's Guide", url: "https://www.gnu.org/software/gawk/manual/gawk.html" },
    { label: "GNU sed manual", url: "https://www.gnu.org/software/sed/manual/sed.html" },
    { label: "jq manual", url: "https://jqlang.org/manual/" },
  ],
};

const shellScripting: Module = {
  slug: "shell-scripting",
  title: "Shell Scripting",
  level: "beginner",
  introduction: `The shell is the universal automation tool: it runs on every server, container and CI runner. This module teaches bash as a programming language (variables, quoting, control flow, exit codes and strict mode) and the Unix toolkit of pipes, redirection, grep, sed, awk and jq for turning raw text and JSON into answers.`,
  objectives: [
    "Write bash scripts that validate input, fail fast and clean up",
    "Quote correctly and explain word splitting and globbing",
    "Redirect and pipe streams between programs",
    "Analyse logs and JSON with grep, sed, awk, sort/uniq and jq",
  ],
  lessons: [bashFundamentals, textProcessing],
  quiz: [
    {
      id: "m2-strict",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which problems does `set -euo pipefail` catch? (Select all that apply)",
      options: ["A typo in a variable name", "A failed curl at the start of a pipeline", "A command that fails on its own line", "An unquoted variable containing spaces"],
      answers: [0, 1, 2],
      explanation: "`-u` catches unset (misspelled) variables, `pipefail` surfaces pipeline failures, and `-e` stops on failing commands. Quoting bugs are not caught; use ShellCheck.",
    },
    {
      id: "m2-quote",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "Which line is safe for file names with spaces?",
      options: ["cp $src $dst", "cp \"$src\" \"$dst\"", "cp '$src' '$dst'", "cp ${src} ${dst}"],
      answer: 1,
      optionNotes: ["Unquoted: split on spaces.", null, "Single quotes prevent expansion entirely: copies a file literally named $src.", "Braces delimit the name but do not prevent splitting."],
      explanation: "Double quotes allow expansion but prevent word splitting and globbing.",
    },
    {
      id: "m2-pipeline",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You need the 10 slowest endpoints by average latency from a whitespace-separated log with path in column 3 and duration in column 6. Which tool should compute the averages?",
      options: ["grep", "sed", "awk", "uniq"],
      answer: 2,
      explanation: "awk keeps per-key sums and counts in associative arrays and computes averages in its END block.",
    },
    {
      id: "m2-exit",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which special variable holds the exit status of the last command?",
      accepted: ["$?", "?"],
      explanation: "`$?` holds the status of the most recently executed foreground command (`PIPESTATUS` holds every status of the last pipeline).",
    },
  ],
  assignment: {
    title: "Log report tool",
    brief: "Write `logreport.sh`, a bash script that takes one or more nginx access logs (plain or .gz) and prints a summary report: total requests, requests per status class (2xx/3xx/4xx/5xx), top 5 paths, top 5 client IPs with 5xx errors, and the error rate.",
    requirements: [
      "Strict mode, argument validation, `--help` usage text and meaningful exit codes",
      "Transparently read gzip-compressed logs (zcat/gzip -cd) and plain files",
      "Use awk for aggregation and sort/uniq/head for rankings",
      "Support a `--json` flag that prints the same report as JSON built with jq",
    ],
    acceptanceCriteria: [
      "ShellCheck reports no warnings",
      "File names containing spaces work",
      "A missing or unreadable file produces an error on stderr and exit code 1",
      "`--json` output parses with `jq .` and contains the same numbers as the text report",
    ],
    stretchGoals: ["Add `--since` to filter by timestamp", "Process files in parallel with xargs -P and merge results"],
  },
  summary: [
    "Bash rewrites command lines (expansion, splitting, globbing) before running them; quoting controls that.",
    "Exit codes drive control flow; strict mode makes failures stop the script.",
    "Streams, redirection and pipes compose small tools into powerful one-liners.",
    "grep, sed, awk and jq cover searching, editing, aggregating and JSON processing.",
  ],
};

export default shellScripting;
