import type { Lesson, Module } from "@/types/content";

const controlFlowAndMatch: Lesson = {
  slug: "control-flow-and-match",
  title: "Control Flow: Truthiness, Loops, the Walrus Operator and match",
  level: "beginner",
  minutes: 35,
  summary: "Branch and loop idiomatically: truthiness rules, for/while with else clauses, conditional expressions, assignment expressions and structural pattern matching with match/case.",
  objectives: [
    "Predict truthiness of built-in values and write idiomatic conditions",
    "Use for/while loops with break, continue and the loop `else` clause",
    "Use the conditional expression and the walrus operator `:=` appropriately",
    "Destructure data with `match` using literal, sequence, mapping, class and guard patterns",
  ],
  keyConcepts: ["Truthiness", "if/elif/else", "for/else", "range", "Conditional expression", "Walrus operator", "Structural pattern matching", "Guards"],

  what: `Control flow decides *which* statements run and *how often*. Python provides:

- \`if\` / \`elif\` / \`else\` for branching, and the one-line **conditional expression** \`a if cond else b\`.
- \`for item in iterable\` to loop over anything iterable, and \`while cond\` to loop until a condition changes. Both support \`break\`, \`continue\` and an optional \`else\` block that runs only when the loop was **not** broken.
- The **assignment expression** (\`:=\`, "walrus") to bind a name inside an expression.
- **Structural pattern matching** (\`match\`/\`case\`, Python 3.10+), which compares a value against *shapes* (sequences, mappings, class instances) and binds parts of it to names.`,

  why: `Branching logic is where most bugs hide. Python's truthiness rules let you write \`if items:\` instead of \`if len(items) > 0:\`, but they also cause bugs when \`0\` or \`""\` are valid values. The loop \`else\` clause removes "found" flag variables. \`match\` replaces long \`if isinstance(...) and len(...) and ...\` chains when handling commands, parsed JSON, ASTs or protocol messages, making the code read like the data it handles.`,

  how: `**Truthiness.** Any object can be used as a condition. Python calls \`bool(obj)\`, which uses \`__bool__\` if defined, otherwise \`__len__\` (zero length is false), otherwise the object is true. Falsy built-ins: \`False\`, \`None\`, \`0\`, \`0.0\`, \`0j\`, \`""\`, \`b""\`, \`[]\`, \`()\`, \`{}\`, \`set()\`, \`range(0)\`.

**\`and\` / \`or\`** short-circuit and return one of their *operands*, not necessarily a bool: \`name or "anonymous"\` returns \`name\` if it is truthy.

**\`for\` loops** call \`iter()\` on the iterable and then \`next()\` repeatedly until \`StopIteration\`; there is no index unless you ask for one with \`enumerate\`.

**\`match\`** evaluates the subject once, then tries each \`case\` pattern top to bottom. Patterns are *not* expressions: a bare name such as \`case x:\` **captures** (always matches and binds), while dotted names (\`Color.RED\`) and literals compare by value. Sequence patterns check \`collections.abc.Sequence\` (excluding \`str\`, \`bytes\`) and length; mapping patterns check keys and ignore extras; class patterns use \`isinstance\` and attribute lookup.`,

  subtopics: [
    {
      title: "Truthiness and boolean operators",
      body: `Prefer \`if items:\` / \`if not items:\` for emptiness checks. Use explicit comparisons when \`0\` or \`""\` is a legitimate value: \`if count is not None:\`. Chained comparisons read like maths: \`0 <= x < 10\` evaluates \`x\` once.

\`x or default\` is handy but replaces *every* falsy value, including \`0\`. For "only when missing", write \`default if x is None else x\`.`,
      code: {
        language: "python",
        code: `for v in [0, "", [], None, "0", [0], -1]:
    print(repr(v), bool(v))
# 0 False / '' False / [] False / None False / '0' True / [0] True / -1 True`,
      },
    },
    {
      title: "for, while, break, continue and loop else",
      body: `\`range(start, stop, step)\` produces integers lazily (stop excluded). A loop's \`else\` block runs when the loop finishes **without** \`break\`. Think of it as "no break". It is perfect for searches.

\`while True:\` with a \`break\` is the idiomatic "loop until" construct. Avoid modifying a list while iterating over it; build a new list instead.`,
      code: {
        language: "python",
        code: `def find_index(items, target):
    for i, item in enumerate(items):
        if item == target:
            print("found at", i)
            break
    else:
        print("not found")

find_index([3, 5, 7], 5)   # found at 1
find_index([3, 5, 7], 4)   # not found`,
      },
    },
    {
      title: "Conditional expressions and the walrus operator",
      body: `\`value_if_true if condition else value_if_false\` is an *expression*, usable in arguments, returns and comprehensions. Do not nest them more than once.

The walrus operator (PEP 572, 3.8+) binds a name as part of an expression, avoiding duplicated calls: \`while (chunk := f.read(8192)):\` or \`if (m := pattern.search(line)):\`. Use it when it removes repetition, not to compress code.`,
      code: {
        language: "python",
        code: `data = [5, 12, 7]
if (count := len(data)) > 2:
    print(f"{count} items")        # 3 items
label = "adult" if 20 >= 18 else "minor"`,
      },
    },
    {
      title: "Structural pattern matching with match/case",
      body: `Pattern kinds:

- **Literal**: \`case 200:\`, \`case "quit":\`, \`case None:\`
- **Capture**: \`case x:\` binds anything; \`_\` is the wildcard that binds nothing
- **OR**: \`case 401 | 403:\`; **AS**: \`case [x, y] as pair:\`
- **Sequence**: \`case ["go", direction]:\`, \`case [first, *rest]:\`
- **Mapping**: \`case {"type": "click", "pos": (x, y)}:\` (extra keys allowed)
- **Class**: \`case Point(x=0, y=y):\` or positional \`Point(0, y)\` via \`__match_args__\`
- **Guard**: \`case [x, y] if x == y:\`

Only the first matching case runs; there is no fall-through. If nothing matches, nothing happens (no error), so add \`case _:\` when you need a default.`,
      code: {
        language: "python",
        code: `match command.split():
    case ["quit" | "exit"]:
        ...
    case ["go", direction] if direction in {"north", "south"}:
        ...
    case ["drop", *items]:
        ...
    case _:
        ...`,
      },
    },
  ],

  syntax: {
    body: "Control-flow statements at a glance:",
    code: {
      language: "python",
      code: `if x > 0:
    ...
elif x == 0:
    ...
else:
    ...

for i in range(10):          # 0..9
    if i % 2:
        continue
    if i > 6:
        break
else:
    ...                       # runs only if no break

while (line := read_line()) is not None:
    ...

match subject:
    case pattern if guard:
        ...
    case _:
        ...`,
    },
  },

  examples: [
    {
      id: "loops-basic",
      title: "while, continue and range",
      level: "basic",
      language: "python",
      code: `n = 0
while n < 3:
    n += 1
    if n == 2:
        continue
    print("n =", n)

print(list(range(10, 0, -3)))`,
      expectedOutput: `n = 1
n = 3
[10, 7, 4, 1]`,
      explanation: "`continue` skips the rest of the body for `n == 2`. `range(10, 0, -3)` counts down by 3 and stops before reaching 0.",
    },
    {
      id: "match-commands",
      title: "Matching command shapes",
      level: "intermediate",
      language: "python",
      code: `def handle(command: str) -> str:
    match command.split():
        case ["quit" | "exit"]:
            return "bye"
        case ["go", direction] if direction in {"north", "south"}:
            return f"going {direction}"
        case ["go", _]:
            return "unknown direction"
        case ["drop", *items]:
            return f"dropping {len(items)} items"
        case []:
            return "empty"
        case _:
            return f"unknown: {command!r}"

for c in ["quit", "go north", "go up", "drop a b c", "", "dance"]:
    print(handle(c))`,
      expectedOutput: `bye
going north
unknown direction
dropping 3 items
empty
unknown: 'dance'`,
      explanation: "Each case describes the *shape* of the token list. `\"quit\" | \"exit\"` is an OR pattern, the guard after `if` filters a matching shape, `*items` captures the rest as a list, and `case []` matches an empty sequence (from `\"\".split()`). Order matters: the guarded `go` case must come before the generic one.",
    },
    {
      id: "match-mapping-class",
      title: "Mapping and class patterns",
      level: "advanced",
      language: "python",
      code: `from dataclasses import dataclass

@dataclass
class Point:
    x: int
    y: int

def where(p: object) -> str:
    match p:
        case Point(x=0, y=0):
            return "origin"
        case Point(x=0, y=y):
            return f"on y-axis at {y}"
        case Point(x, 0):
            return f"on x-axis at {x}"
        case Point():
            return "elsewhere"
        case _:
            return "not a point"

def describe(event: dict) -> str:
    match event:
        case {"type": "click", "pos": (x, y)}:
            return f"click at {x},{y}"
        case {"type": "key", "key": str(key)} if len(key) == 1:
            return f"key {key}"
        case {"type": "key"}:
            return "special key"
        case _:
            return "unknown"

print([where(p) for p in [Point(0, 0), Point(0, 5), Point(3, 0), Point(1, 1), "hi"]])
print(describe({"type": "click", "pos": [3, 4], "button": 1}))
print(describe({"type": "key", "key": "a"}), describe({"type": "key", "key": "Enter"}))`,
      expectedOutput: `['origin', 'on y-axis at 5', 'on x-axis at 3', 'elsewhere', 'not a point']
click at 3,4
key a special key`,
      explanation: "Class patterns check `isinstance` and then attributes; positional sub-patterns like `Point(x, 0)` work because `@dataclass` generates `__match_args__ = ('x', 'y')`. The mapping pattern ignores the extra `button` key, and the sequence sub-pattern `(x, y)` matches a list as well as a tuple. `str(key)` both checks the type and captures the value.",
    },
    {
      id: "match-http-status",
      title: "Real-world: routing API responses",
      level: "real-world",
      language: "python",
      code: `def classify(response: dict) -> str:
    match response:
        case {"status": 200 | 201 | 204}:
            return "success"
        case {"status": 301 | 302 as code, "headers": {"Location": url}}:
            return f"redirect {code} -> {url}"
        case {"status": 429, "headers": {"Retry-After": seconds}}:
            return f"rate limited, retry in {seconds}s"
        case {"status": int(code)} if 400 <= code < 500:
            return f"client error {code}"
        case {"status": int(code)} if code >= 500:
            return "server error, will retry"
        case _:
            return "malformed response"

samples = [
    {"status": 201},
    {"status": 302, "headers": {"Location": "/login"}},
    {"status": 429, "headers": {"Retry-After": "30"}},
    {"status": 404},
    {"status": 503},
    {"body": "?"},
]
for s in samples:
    print(classify(s))`,
      expectedOutput: `success
redirect 302 -> /login
rate limited, retry in 30s
client error 404
server error, will retry
malformed response`,
      explanation: "Nested mapping patterns pull values out of headers while checking the status at the same time. Note that the 429 case appears before the generic 4xx case: the first matching case wins. Compared with nested `if`/`get` chains, each case documents the exact response shape it handles.",
    },
  ],

  internals: `### How \`match\` is compiled

There is no jump table: CPython compiles \`match\` into a sequence of tests, roughly equivalent to \`if/elif\`. Specialised opcodes help:

- \`MATCH_SEQUENCE\` / \`MATCH_MAPPING\` check the subject's type flags (set for registered \`Sequence\`/\`Mapping\` types, deliberately *not* for \`str\`/\`bytes\`/\`bytearray\`).
- \`GET_LEN\` checks sequence length; \`MATCH_KEYS\` extracts several mapping keys at once via \`get\`.
- \`MATCH_CLASS\` calls \`isinstance\` and reads \`__match_args__\` to map positional sub-patterns to attributes.

The compiler rejects unreachable code such as an irrefutable capture pattern (\`case x:\`) followed by more cases, with \`SyntaxError: name capture 'x' makes remaining patterns unreachable\`.

### Loops

A \`for\` loop compiles to \`GET_ITER\` followed by \`FOR_ITER\`, which calls the iterator's \`__next__\` and jumps out on exhaustion. The 3.11+ specialising interpreter has fast paths such as \`FOR_ITER_RANGE\` and \`FOR_ITER_LIST\`. The loop \`else\` block is simply the code that \`FOR_ITER\` jumps to on exhaustion; \`break\` jumps past it.`,

  mistakes: [
    {
      title: "Using a bare name as a constant in a case",
      explanation: "A bare name in a pattern is a capture: it matches anything and rebinds the name. Use dotted names (enum members, module attributes) or literals.",
      wrong: { language: "python", code: `RED = "red"\nmatch color:\n    case RED:        # captures! SyntaxError if more cases follow\n        ...` },
      right: { language: "python", code: `from enum import Enum\nclass Color(Enum):\n    RED = "red"\n\nmatch color:\n    case Color.RED:   # dotted name: compared by value\n        ...` },
    },
    {
      title: "Truthiness hiding valid zero values",
      explanation: "`if not discount:` treats `0` the same as `None`. When zero is meaningful, compare with `None` explicitly.",
      wrong: { language: "python", code: `def apply(price, discount=None):\n    if not discount:          # 0 is treated as 'missing'\n        discount = 0.1\n    return price * (1 - discount)` },
      right: { language: "python", code: `def apply(price, discount=None):\n    if discount is None:\n        discount = 0.1\n    return price * (1 - discount)` },
    },
    {
      title: "Flag variables instead of loop else",
      explanation: "A `found = False` flag is set, checked and easy to forget. The loop `else` expresses 'did not break' directly, though a helper function with an early `return` is often clearer still.",
      wrong: { language: "python", code: `found = False\nfor user in users:\n    if user.is_admin:\n        found = True\n        break\nif not found:\n    raise PermissionError("no admin")` },
      right: { language: "python", code: `for user in users:\n    if user.is_admin:\n        break\nelse:\n    raise PermissionError("no admin")\n# or: if not any(u.is_admin for u in users): raise ...` },
    },
  ],

  bestPractices: [
    "Use truthiness for emptiness checks (`if items:`) and explicit `is None` checks when 0/'' are valid values.",
    "Prefer `for item in items` and `enumerate` over index loops; use `while` only when the number of iterations is unknown.",
    "Use `any()`/`all()` with generator expressions for search-style loops.",
    "Use `match` for branching on data *shape*; keep simple value comparisons as `if`/`elif` or a dict lookup.",
    "Always end a `match` with `case _:` when unexpected input should be handled or reported.",
  ],

  interview: [
    {
      question: "When does the `else` clause of a `for` loop run?",
      answer: "When the loop terminates normally, i.e. the iterable is exhausted without hitting `break`. If `break` executes (or an exception/return leaves the loop), the `else` block is skipped. It is useful for search loops.",
      level: "intermediate",
    },
    {
      question: "How is `match` different from a switch statement?",
      answer: "It matches structure, not just values: it can destructure sequences, mappings and objects, bind sub-values to names, combine alternatives with `|`, and add guards. There is no fall-through and no default error. A bare name captures rather than compares, which is a common pitfall.",
      level: "intermediate",
    },
    {
      question: "What do `and` and `or` return?",
      answer: "One of their operands. `a or b` returns `a` if it is truthy, otherwise `b`; `a and b` returns `a` if it is falsy, otherwise `b`. They short-circuit, so the second operand may never be evaluated.",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "self-check",
      id: "fizzbuzz-match",
      title: "FizzBuzz with match",
      difficulty: "easy",
      language: "python",
      prompt: "Write `fizzbuzz(n: int) -> str` using a `match` on the tuple `(n % 3, n % 5)`. Return `\"FizzBuzz\"`, `\"Fizz\"`, `\"Buzz\"` or the number as a string. Then print the results for 1 to 15 joined by spaces.",
      requirements: ["Use a single `match` statement on a tuple", "Use `_` wildcards", "Use a generator expression with `\" \".join`"],
      expectedOutput: "1 2 Fizz 4 Buzz Fizz 7 8 Fizz Buzz 11 Fizz 13 14 FizzBuzz",
      hints: ["`case (0, 0):` matches multiples of 15.", "`case (0, _):` matches multiples of 3 that are not multiples of 5 (because the first case already handled those)."],
      checklist: [
        "`fizzbuzz(15)` returns `'FizzBuzz'`, `fizzbuzz(9)` returns `'Fizz'`, `fizzbuzz(10)` returns `'Buzz'`, `fizzbuzz(7)` returns `'7'`",
        "The printed line equals `1 2 Fizz 4 Buzz Fizz 7 8 Fizz Buzz 11 Fizz 13 14 FizzBuzz`",
        "Case order is (0, 0) before (0, _) and (_, 0)",
      ],
      solution: `def fizzbuzz(n: int) -> str:
    match (n % 3, n % 5):
        case (0, 0):
            return "FizzBuzz"
        case (0, _):
            return "Fizz"
        case (_, 0):
            return "Buzz"
        case _:
            return str(n)


print(" ".join(fizzbuzz(i) for i in range(1, 16)))`,
      explanation: "The tuple makes both divisibility facts available to the patterns. The most specific case comes first because matching stops at the first hit.",
    },
    {
      kind: "self-check",
      id: "shape-area",
      title: "Compute areas from JSON-like shapes",
      difficulty: "medium",
      language: "python",
      prompt: "Write `area(shape: dict) -> float` that handles `{\"kind\": \"circle\", \"r\": number}`, `{\"kind\": \"rect\", \"w\": number, \"h\": number}` and `{\"kind\": \"square\", \"side\": number}` using mapping patterns. Reject negative sizes with a guard and raise `ValueError(f\"invalid shape: {shape!r}\")` for anything else. Round the result to 2 decimals.",
      requirements: ["One `match` statement with mapping patterns", "Use guards to reject negative values", "Use `int() | float()` style class patterns or a guard to accept numbers only"],
      input: "area({\"kind\": \"rect\", \"w\": 2, \"h\": 3.5})",
      expectedOutput: "7.0",
      hints: [
        "`case {\"kind\": \"circle\", \"r\": int() | float() as r} if r >= 0:` checks type and value.",
        "`math.pi * r ** 2` for circles; `round(x, 2)` at the end.",
      ],
      checklist: [
        "`area({\"kind\": \"rect\", \"w\": 2, \"h\": 3.5})` returns `7.0`",
        "`area({\"kind\": \"circle\", \"r\": 1})` returns `3.14`",
        "`area({\"kind\": \"square\", \"side\": 3})` returns `9`",
        "`area({\"kind\": \"circle\", \"r\": -1})` and `area({\"kind\": \"hexagon\"})` raise `ValueError`",
        "`area({\"kind\": \"rect\", \"w\": \"2\", \"h\": 3})` raises `ValueError` (string is not a number)",
      ],
      solution: `import math


def area(shape: dict) -> float:
    match shape:
        case {"kind": "circle", "r": int() | float() as r} if r >= 0:
            result = math.pi * r ** 2
        case {"kind": "rect", "w": int() | float() as w, "h": int() | float() as h} if w >= 0 and h >= 0:
            result = w * h
        case {"kind": "square", "side": int() | float() as s} if s >= 0:
            result = s * s
        case _:
            raise ValueError(f"invalid shape: {shape!r}")
    return round(result, 2)


print(area({"kind": "rect", "w": 2, "h": 3.5}))   # 7.0
print(area({"kind": "circle", "r": 1}))           # 3.14
print(area({"kind": "square", "side": 3}))        # 9`,
      explanation: "Class patterns like `int()` check `isinstance` without capturing; `as r` binds the matched value. Guards enforce value constraints. `round(9, 2)` returns the int `9` because rounding an int returns an int. Anything that does not fit a known shape reaches the wildcard and raises a descriptive error.",
    },
  ],

  quiz: [
    {
      id: "q-truthy",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "Which values are falsy? (Select all that apply)",
      options: ["`0.0`", "`\"False\"`", "`[]`", "`[[]]`", "`None`"],
      answers: [0, 2, 4],
      explanation: "`\"False\"` is a non-empty string and `[[]]` is a list containing one element, so both are truthy.",
    },
    {
      id: "q-for-else",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "python", code: `for n in [2, 4, 6]:\n    if n % 2:\n        break\nelse:\n    print("all even")\nprint("done")` },
      options: ["done", "all even, then done", "all even", "Nothing"],
      answer: 1,
      explanation: "No element is odd, so `break` never runs and the `else` block executes, then `done` prints.",
    },
    {
      id: "q-or-default",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`retries = config.get(\"retries\") or 3` ignores a configured value. Which configured value triggers the bug?",
      options: ["5", "0", "\"3\"", "10"],
      answer: 1,
      explanation: "`0 or 3` evaluates to 3 because 0 is falsy. Use `config.get(\"retries\", 3)` or an explicit `is None` check.",
    },
    {
      id: "q-capture",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "In `match status: case OK: ...` where `OK = 200` is a module-level constant, the case compares `status` with 200.",
      answer: false,
      explanation: "A bare name is a capture pattern: it matches anything and binds `OK = status`. Use a dotted name like `HTTPStatus.OK` or the literal `200`.",
    },
    {
      id: "q-match-output",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "What does `f([1, 2, 3])` return?",
      code: { language: "python", code: `def f(x):\n    match x:\n        case [a, b]:\n            return "pair"\n        case [a, *rest] if len(rest) > 1:\n            return f"head {a}, {len(rest)} more"\n        case _:\n            return "other"` },
      options: ["pair", "head 1, 2 more", "other", "head 1, [2, 3] more"],
      answer: 1,
      explanation: "`[a, b]` requires exactly two elements. The second pattern matches with `a = 1`, `rest = [2, 3]`, and the guard `len(rest) > 1` is true.",
    },
  ],

  recap: [
    "Falsy: False, None, zero numbers, empty strings/collections; everything else is truthy unless `__bool__`/`__len__` says otherwise.",
    "`and`/`or` short-circuit and return an operand.",
    "Loop `else` runs only when the loop was not broken.",
    "`:=` binds inside an expression; use it to avoid repeated calls.",
    "`match` destructures by shape: literal, capture, sequence, mapping, class patterns, OR, AS and guards; first match wins.",
  ],

  flashcards: [
    { id: "fc-loop-else", kind: "concept", front: "When does `for ... else` run the else block?", back: "When the loop ends without `break`." },
    { id: "fc-walrus", kind: "syntax", front: "Read a file in chunks with the walrus operator", back: "`while (chunk := f.read(8192)):` ..." },
    { id: "fc-capture", kind: "mistake", front: "Why is `case MAX:` dangerous?", back: "A bare name captures any value. Use dotted names (`Limits.MAX`) or literals." },
    { id: "fc-mapping", kind: "definition", front: "Do mapping patterns require an exact set of keys?", back: "No. They require the listed keys and ignore extra keys (use `**rest` to capture them)." },
  ],

  references: [
    { label: "Python tutorial: More control flow tools", url: "https://docs.python.org/3/tutorial/controlflow.html" },
    { label: "PEP 636: Structural pattern matching tutorial", url: "https://peps.python.org/pep-0636/" },
    { label: "Python docs: The match statement", url: "https://docs.python.org/3/reference/compound_stmts.html#the-match-statement" },
    { label: "PEP 572: Assignment expressions", url: "https://peps.python.org/pep-0572/" },
  ],
};

const functionsAndArguments: Lesson = {
  slug: "functions-and-arguments",
  title: "Functions: Parameters, *args/**kwargs, Defaults and Scope",
  level: "intermediate",
  minutes: 40,
  summary: "Define functions with positional, keyword, keyword-only and positional-only parameters, avoid the mutable-default trap, and understand LEGB name resolution, global and nonlocal.",
  objectives: [
    "Define and call functions with every kind of parameter",
    "Explain when default values are evaluated and avoid the mutable-default pitfall",
    "Collect and forward arguments with `*args` and `**kwargs`",
    "Resolve names with the LEGB rule and use `global`/`nonlocal` correctly",
    "Treat functions as first-class values and use lambdas appropriately",
  ],
  keyConcepts: ["Positional and keyword arguments", "Default values", "*args / **kwargs", "Keyword-only (*)", "Positional-only (/)", "LEGB", "nonlocal", "First-class functions"],

  what: `A **function** is a named, reusable block of code created by \`def\`. Calling it binds the call's **arguments** to the function's **parameters** in a new local scope, runs the body, and returns a value (\`None\` if there is no \`return\`).

Python's parameter syntax is rich:

\`\`\`python
def f(pos_only, /, normal, *args, kw_only, **kwargs): ...
\`\`\`

Functions are **first-class objects**: you can store them in variables, pass them as arguments, return them from other functions, and attach attributes to them.`,

  why: `Functions are the main unit of reuse, testing and naming in Python. Getting the signature right makes call sites self-documenting (\`connect("db", timeout=3)\` instead of \`connect("db", 5432, 3, True)\`) and lets you evolve APIs without breaking callers.

Two Python-specific traps cause real bugs: **mutable default arguments**, which are shared across calls, and **scope rules**, where assigning to a name anywhere in a function makes it local everywhere in that function (\`UnboundLocalError\`).`,

  how: `**\`def\` is an executable statement.** When Python executes \`def\`, it creates a function object from the compiled code object, evaluates the **default values once, right then**, and stores them in \`func.__defaults__\` (and \`__kwdefaults__\` for keyword-only parameters). This is why a mutable default (\`bucket=[]\`) is shared by every call that does not pass the argument.

**Binding arguments.** At call time, positional arguments fill parameters left to right, keyword arguments fill by name, leftover positionals go into the \`*args\` tuple and leftover keywords into the \`**kwargs\` dict. Missing required parameters or duplicates raise \`TypeError\`.

**Name resolution (LEGB).** The compiler decides each name's scope statically: if a function *assigns* to a name (without \`global\`/\`nonlocal\`), it is **Local** for the whole function body. Otherwise it is looked up in the **Enclosing** function scopes, then **Global** (module), then **Built-ins**.`,

  subtopics: [
    {
      title: "Positional, keyword and default parameters",
      body: `Any normal parameter can be passed positionally or by keyword. Parameters with defaults must come after those without. Use keyword arguments at call sites for booleans and numbers whose meaning is not obvious: \`send(msg, retry=True)\` reads better than \`send(msg, True)\`.

A function without \`return\` (or with a bare \`return\`) returns \`None\`. Return several values as a tuple: \`return lo, hi\`.`,
    },
    {
      title: "The mutable default argument pitfall",
      body: `Defaults are evaluated **once**, when \`def\` runs, not on each call. A list, dict or set default is therefore one shared object that accumulates state across calls. Use \`None\` as a sentinel and create the object inside the function.

The same rule explains why \`def log(msg, when=datetime.now())\` records the import time on every call.`,
      code: {
        language: "python",
        code: `def append_to(item, bucket=[]):
    bucket.append(item)
    return bucket

print(append_to(1), append_to(2))   # [1, 2] [1, 2]: same list!
print(append_to.__defaults__)        # ([1, 2],)`,
      },
    },
    {
      title: "*args, **kwargs, keyword-only and positional-only",
      body: `- \`*args\` collects extra positional arguments into a **tuple**; \`**kwargs\` collects extra keyword arguments into a **dict**.
- Parameters after \`*\` or \`*args\` are **keyword-only**: callers must name them. Use this for flags and options to prevent positional mistakes.
- Parameters before \`/\` (3.8+) are **positional-only**: callers cannot name them. Use this when the name is meaningless or may change, or to allow \`**kwargs\` to contain that name.

At call sites, \`f(*seq, **mapping)\` unpacks arguments; this is how decorators and wrappers forward calls unchanged.`,
      code: {
        language: "python",
        code: `def connect(host, port=5432, *, timeout=10, ssl=True):
    return f"{host}:{port} timeout={timeout} ssl={ssl}"

print(connect("db", timeout=3))   # db:5432 timeout=3 ssl=True
connect("db", 5433, 3)
# TypeError: connect() takes from 1 to 2 positional arguments but 3 were given`,
      },
    },
    {
      title: "Scope: LEGB, global and nonlocal",
      body: `Reading a global from a function just works. **Assigning** to it creates a new local instead, unless you declare \`global name\`. Inside nested functions, \`nonlocal name\` rebinds a variable in the nearest enclosing function scope.

Because scope is decided at compile time, reading a name *before* assigning to it in the same function raises \`UnboundLocalError: cannot access local variable 'total' where it is not associated with a value\` (3.11+ wording), even if a global with that name exists. Prefer passing values in and returning results over \`global\`.`,
      code: {
        language: "python",
        code: `counter = 0

def bump():
    global counter      # without this: UnboundLocalError
    counter += 1

bump(); bump()
print(counter)          # 2`,
      },
    },
    {
      title: "First-class functions and lambdas",
      body: `Functions can be passed around like any value: \`sorted(users, key=get_age)\`, \`dispatch = {"add": add, "mul": mul}\`. A \`lambda\` creates a small anonymous function limited to a single expression; use it inline for keys and callbacks, and use \`def\` for anything you would name or test. Assigning a lambda to a name (\`f = lambda x: ...\`) is discouraged by PEP 8 because the function's \`__name__\` becomes \`'<lambda>'\` in tracebacks.`,
    },
  ],

  syntax: {
    body: "The complete parameter grammar, in the order it must appear:",
    code: {
      language: "python",
      code: `def func(a, b, /, c, d=4, *args, e, f=6, **kwargs) -> ReturnType:
    """Docstring: what it does, args, returns, raises."""
    ...
# a, b        positional-only
# c, d        positional-or-keyword (d has a default)
# *args       extra positionals → tuple
# e, f        keyword-only (e required)
# **kwargs    extra keywords → dict

func(1, 2, 3, e=5)                  # minimal call
func(*[1, 2, 3], **{"e": 5})        # same call via unpacking`,
    },
  },

  examples: [
    {
      id: "args-kwargs",
      title: "Collecting and forwarding arguments",
      level: "basic",
      language: "python",
      code: `def describe(*args, **kwargs):
    print(args, kwargs)

describe(1, 2, color="red", size=3)
point = (1, 2)
style = {"color": "blue"}
describe(*point, **style)`,
      expectedOutput: `(1, 2) {'color': 'red', 'size': 3}
(1, 2) {'color': 'blue'}`,
      explanation: "In the definition, `*`/`**` *collect* arguments into a tuple and a dict. At the call site, `*`/`**` *spread* a sequence and a mapping into separate arguments. The second call is equivalent to `describe(1, 2, color=\"blue\")`.",
    },
    {
      id: "mutable-default",
      title: "The mutable default trap and the None sentinel",
      level: "basic",
      language: "python",
      code: `def append_to(item, bucket=[]):
    bucket.append(item)
    return bucket

def append_safe(item, bucket=None):
    if bucket is None:
        bucket = []
    bucket.append(item)
    return bucket

print(append_to(1), append_to(2))
print(append_safe(1), append_safe(2))`,
      expectedOutput: `[1, 2] [1, 2]
[1] [2]`,
      explanation: "Both calls to `append_to` return the *same* list object (created once when `def` ran), so by the time `print` runs it contains both items. `append_safe` creates a new list on every call that does not supply one.",
    },
    {
      id: "positional-only",
      title: "Keyword-only and positional-only parameters",
      level: "intermediate",
      language: "python",
      code: `def clamp(value, /, lo=0, hi=100):
    return max(lo, min(hi, value))

print(clamp(150), clamp(-5, lo=-10))
try:
    clamp(value=5)
except TypeError as exc:
    print("TypeError:", exc)`,
      expectedOutput: `100 -5
TypeError: clamp() got some positional-only arguments passed as keyword arguments: 'value'`,
      explanation: "`value` is positional-only, so its name is not part of the public API and can be renamed later without breaking callers. Many built-ins (`len(obj)`, `max(a, b)`) use positional-only parameters for the same reason.",
    },
    {
      id: "unbound-local",
      title: "Scope surprises: UnboundLocalError and nonlocal",
      level: "advanced",
      language: "python",
      code: `def broken():
    total = 0
    def add(n):
        total += n          # assignment makes 'total' local to add()
    try:
        add(1)
    except UnboundLocalError as exc:
        print("UnboundLocalError:", exc)

def fixed():
    total = 0
    def add(n):
        nonlocal total
        total += n
    add(1); add(2)
    return total

broken()
print(fixed())`,
      expectedOutput: `UnboundLocalError: cannot access local variable 'total' where it is not associated with a value
3`,
      explanation: "`total += n` is an assignment, so the compiler marks `total` as local to `add`. Reading it before it has a value fails. `nonlocal total` tells the compiler to use the enclosing function's variable instead. The 3.11+ error message is shown; older versions said `local variable 'total' referenced before assignment`.",
    },
    {
      id: "dispatch-table",
      title: "Real-world: a dispatch table of functions",
      level: "real-world",
      language: "python",
      code: `def export_csv(rows, *, delimiter=","):
    return "\\n".join(delimiter.join(map(str, r)) for r in rows)

def export_markdown(rows, **_options):
    header, *body = rows
    lines = ["| " + " | ".join(header) + " |", "|" + "---|" * len(header)]
    lines += ["| " + " | ".join(map(str, r)) + " |" for r in body]
    return "\\n".join(lines)

EXPORTERS = {"csv": export_csv, "md": export_markdown}

def export(rows, fmt, **options):
    try:
        exporter = EXPORTERS[fmt]
    except KeyError:
        raise ValueError(f"unknown format {fmt!r}; choose from {sorted(EXPORTERS)}") from None
    return exporter(rows, **options)

data = [("name", "qty"), ("apple", 3), ("pear", 5)]
print(export(data, "csv", delimiter=";"))
print(export(data, "md"))`,
      expectedOutput: `name;qty
apple;3
pear;5
| name | qty |
|---|---|
| apple | 3 |
| pear | 5 |`,
      explanation: "Functions are values, so a dict maps format names to implementations; adding a format means adding one entry. `**options` forwards format-specific keyword arguments unchanged, and keyword-only `delimiter` keeps call sites explicit. `export_markdown` accepts and ignores unknown options via `**_options`, so the dispatcher can pass options uniformly.",
    },
  ],

  visualization: {
    id: "js-scope-chain",
    caption: "Python's LEGB lookup is a scope chain like JavaScript's: Local → Enclosing → Global → Built-ins. The key difference: in Python, *assigning* to a name anywhere in a function makes it local for the whole function unless you declare `global` or `nonlocal`.",
  },

  internals: `### Function objects

A function object bundles: \`__code__\` (the compiled code object), \`__defaults__\`/\`__kwdefaults__\`, \`__globals__\` (the module dict used for global lookups), \`__closure__\` (cells for enclosing variables), \`__name__\`, \`__qualname__\`, \`__doc__\`, \`__annotations__\` and a \`__dict__\` for arbitrary attributes.

### Calls

The compiler classifies every name. Locals use \`LOAD_FAST\`/\`STORE_FAST\` on an array of slots in the frame; globals and built-ins use \`LOAD_GLOBAL\`, which 3.11+ specialises with inline caches keyed on dict versions so repeated global lookups are nearly as fast as locals. Since 3.11, calls between Python functions no longer recurse in C: the interpreter pushes a new frame and continues in the same evaluation loop ("inlined" Python-to-Python calls), which made calls cheaper and deep recursion use less C stack.

### Why defaults are shared

\`def\` evaluates default expressions in the defining scope and stores the resulting objects in a tuple on the function. Each call that omits the argument binds the parameter to that same object, which is perfectly fine for immutable values and a bug magnet for mutable ones.`,

  mistakes: [
    {
      title: "Mutable default arguments",
      explanation: "The default object is created once and shared. Use `None` and create a fresh object inside the function.",
      wrong: { language: "python", code: `def add_tag(tag, tags=[]):\n    tags.append(tag)\n    return tags` },
      right: { language: "python", code: `def add_tag(tag, tags=None):\n    tags = [] if tags is None else tags\n    tags.append(tag)\n    return tags` },
    },
    {
      title: "Positional booleans and magic numbers at call sites",
      explanation: "`render(page, True, False, 3)` is unreadable and easy to misorder. Make options keyword-only with `*`.",
      wrong: { language: "python", code: `def render(page, cache, minify, depth): ...\nrender(page, True, False, 3)` },
      right: { language: "python", code: `def render(page, *, cache=True, minify=False, depth=3): ...\nrender(page, minify=True)` },
    },
    {
      title: "Using `global` to share state",
      explanation: "Global mutable state makes functions hard to test and unsafe with threads. Pass values in and return results, or encapsulate state in an object.",
      wrong: { language: "python", code: `total = 0\ndef add(x):\n    global total\n    total += x` },
      right: { language: "python", code: `def add(total, x):\n    return total + x\n\ntotal = add(add(0, 2), 3)` },
    },
  ],

  bestPractices: [
    "Make optional flags and tuning parameters keyword-only (`*`) so call sites are self-documenting.",
    "Never use mutable objects as default values; use `None` sentinels.",
    "Keep functions small, with one responsibility; return values instead of mutating arguments unless mutation is the documented purpose.",
    "Use `*args`/`**kwargs` mainly for forwarding (wrappers, decorators), not as a way to avoid designing a signature.",
    "Add type hints and a docstring to every public function.",
  ],

  interview: [
    {
      question: "Why is `def f(x, items=[])` a bug?",
      answer: "Default values are evaluated once, when the `def` statement executes, and stored on the function object. Every call that omits `items` receives the same list, so mutations accumulate across calls. Use `items=None` and create a new list inside.",
      level: "beginner",
    },
    {
      question: "Explain the LEGB rule.",
      answer: "Names are resolved in Local, Enclosing function, Global (module) and Built-in scopes, in that order. Scope is determined at compile time: any assignment to a name in a function makes it local throughout that function unless declared `global` or `nonlocal`.",
      level: "intermediate",
    },
    {
      question: "What are positional-only and keyword-only parameters for?",
      answer: "Keyword-only parameters (after `*`) force callers to name arguments, improving readability and allowing reordering later. Positional-only parameters (before `/`) keep parameter names out of the public API so they can be renamed, and allow `**kwargs` to accept keys with the same name.",
      level: "intermediate",
    },
    {
      question: "What does `UnboundLocalError` mean?",
      answer: "A local variable was read before it was assigned. Typically, a function assigns to a name that also exists globally/in an enclosing scope; the assignment makes it local for the whole function, so earlier reads fail. Fix by passing the value in, or with `global`/`nonlocal` if rebinding the outer variable is really intended.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "self-check",
      id: "build-url",
      title: "Design a clear function signature",
      difficulty: "medium",
      language: "python",
      prompt: "Write `build_url(base, /, *segments, secure=True, **query)` that joins `base` and path segments with single slashes, uses `https` or `http` depending on `secure`, and appends query parameters sorted by key as `?k=v&k2=v2` (omit `?` when there are none). `base` is a host like `\"api.example.com\"`.",
      requirements: ["`base` is positional-only", "`secure` is keyword-only with default True", "Strip stray slashes from segments", "Sort query keys for deterministic output"],
      input: "build_url(\"api.example.com\", \"/v1/\", \"users\", \"42\", fields=\"name\", active=1)",
      expectedOutput: "'https://api.example.com/v1/users/42?active=1&fields=name'",
      hints: [
        "`\"/\".join(s.strip(\"/\") for s in segments)` normalises the path.",
        "Build the query string with `\"&\".join(f\"{k}={v}\" for k, v in sorted(query.items()))`.",
      ],
      checklist: [
        "Sample call returns `'https://api.example.com/v1/users/42?active=1&fields=name'`",
        "`build_url(\"h.io\", secure=False)` returns `'http://h.io'`",
        "`build_url(\"h.io\", \"a\", \"b\")` returns `'https://h.io/a/b'`",
        "`build_url(base=\"h.io\")` raises `TypeError`",
        "`build_url(\"h.io\", \"a\", False)` treats `False` as a segment, not as `secure` (it becomes `'https://h.io/a/False'`)",
      ],
      solution: `def build_url(base, /, *segments, secure=True, **query):
    scheme = "https" if secure else "http"
    url = f"{scheme}://{base}"
    path = "/".join(str(s).strip("/") for s in segments)
    if path:
        url += "/" + path
    if query:
        url += "?" + "&".join(f"{k}={v}" for k, v in sorted(query.items()))
    return url


print(build_url("api.example.com", "/v1/", "users", "42", fields="name", active=1))
# https://api.example.com/v1/users/42?active=1&fields=name`,
      explanation: "The signature does the validation work: `/` prevents naming `base`, `*segments` collects path parts, everything after it is keyword-only, and `**query` collects the rest. A production version would URL-encode values with `urllib.parse.urlencode`.",
    },
    {
      kind: "self-check",
      id: "scope-predict",
      title: "Predict scope behaviour",
      difficulty: "medium",
      language: "python",
      prompt: `Predict the output of each call and explain it using LEGB. Then fix \`b()\` in two different ways.

\`\`\`python
x = "global"

def a():
    print(x)

def b():
    print(x)
    x = "local"

def c():
    x = "enclosing"
    def inner():
        nonlocal x
        x = "changed"
    inner()
    print(x)

a(); c()
try:
    b()
except UnboundLocalError as e:
    print(type(e).__name__)
\`\`\``,
      requirements: ["Predict three output lines", "Explain why `b` fails while `a` works", "Provide two fixes for `b`"],
      hints: ["The assignment in `b` makes `x` local for the *whole* body.", "One fix renames the local; another passes the value as a parameter (or uses `global` if rebinding the global is truly intended)."],
      checklist: [
        "Output lines: `global`, `changed`, `UnboundLocalError`",
        "Explanation says the compiler marks `x` local in `b` because of the assignment",
        "Fix 1: use a different local name (`label = \"local\"`)",
        "Fix 2: `def b(x): ...` called as `b(x)`, or `global x` if modifying the global is intended",
      ],
      solution: `# Output:
# global
# changed
# UnboundLocalError

# a() only reads x: L has no x, E none, G has "global".
# c(): nonlocal rebinds the enclosing x, so print shows "changed".
# b(): 'x = "local"' makes x local everywhere in b, so print(x) reads an unassigned local.

def b_fixed_1():
    print(x)
    label = "local"

def b_fixed_2(value):
    print(value)
    value = "local"

b_fixed_2(x)`,
      explanation: "Scope is decided at compile time from assignments, not at run time from execution order. That is why moving the print above the assignment does not help.",
    },
  ],

  quiz: [
    {
      id: "q-defaults-time",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "When is the default value in `def f(x=compute()):` evaluated?",
      options: ["On every call that omits x", "Once, when the def statement executes", "When f is first called", "Never; defaults must be literals"],
      answer: 1,
      explanation: "Defaults are evaluated once at function definition time and stored in `f.__defaults__`.",
    },
    {
      id: "q-kwargs-type",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Inside `def f(*args, **kwargs)`, what is `type(kwargs).__name__`?",
      accepted: ["dict"],
      explanation: "Extra keyword arguments are collected into a new dict; `args` is a tuple.",
    },
    {
      id: "q-kwonly",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Given `def f(a, *, b=2): return a + b`, what does `f(1, 3)` do?",
      options: ["Returns 4", "Returns 3", "Raises TypeError", "Returns (1, 3)"],
      answer: 2,
      explanation: "`b` is keyword-only, so the second positional argument has nowhere to go: `TypeError: f() takes 1 positional argument but 2 were given`.",
    },
    {
      id: "q-legb",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "python", code: `len = 5\ndef f():\n    return len\nprint(f())\ndel len\nprint(len("abc"))` },
      options: ["5 then 3", "TypeError", "5 then TypeError", "3 then 3"],
      answer: 0,
      explanation: "The global `len` shadows the built-in, so `f()` returns 5. After `del len`, lookup falls through to the built-in `len`. Shadowing built-ins is legal but confusing; avoid it.",
    },
    {
      id: "q-nonlocal",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`nonlocal x` can refer to a module-level variable `x`.",
      answer: false,
      explanation: "`nonlocal` only refers to enclosing *function* scopes; using it without such a binding is a SyntaxError. Use `global` for module-level names.",
    },
  ],

  recap: [
    "`def` creates a function object at run time; defaults are evaluated once at that moment.",
    "Use `None` sentinels instead of mutable defaults.",
    "`*args` → tuple, `**kwargs` → dict; parameters after `*` are keyword-only, before `/` positional-only.",
    "Names resolve LEGB; assigning makes a name local for the whole function unless `global`/`nonlocal`.",
    "Functions are first-class values: store them in dicts, pass them as keys and callbacks.",
  ],

  flashcards: [
    { id: "fc-mutable-default", kind: "mistake", front: "Fix `def f(items=[])`", back: "`def f(items=None): items = [] if items is None else items`" },
    { id: "fc-kwonly", kind: "syntax", front: "Make `timeout` keyword-only", back: "`def call(url, *, timeout=10):`" },
    { id: "fc-posonly", kind: "syntax", front: "Make `value` positional-only", back: "`def clamp(value, /, lo=0, hi=100):`" },
    { id: "fc-legb", kind: "definition", front: "LEGB", back: "Local, Enclosing, Global, Built-in: the order Python searches scopes for a name." },
    { id: "fc-unbound", kind: "interview", front: "Cause of UnboundLocalError", back: "Reading a name that the function assigns somewhere (so it is local) before the assignment runs." },
  ],

  references: [
    { label: "Python tutorial: Defining functions", url: "https://docs.python.org/3/tutorial/controlflow.html#defining-functions" },
    { label: "Python docs: Function definitions", url: "https://docs.python.org/3/reference/compound_stmts.html#function-definitions" },
    { label: "Python docs: Naming and binding", url: "https://docs.python.org/3/reference/executionmodel.html#naming-and-binding" },
    { label: "PEP 570: Positional-only parameters", url: "https://peps.python.org/pep-0570/" },
  ],
};

const closuresAndDecorators: Lesson = {
  slug: "closures-and-decorators",
  title: "Closures and Decorators",
  level: "intermediate",
  minutes: 40,
  summary: "Understand how inner functions capture variables in cells, avoid the late-binding trap, and write decorators (with arguments, stacking and functools.wraps) for logging, retries, caching and registration.",
  objectives: [
    "Explain what a closure captures and how cell objects work",
    "Recognise and fix the late-binding closure bug in loops",
    "Write decorators that preserve metadata with `functools.wraps`",
    "Write decorators that take arguments and reason about stacking order",
  ],
  keyConcepts: ["Closure", "Free variable", "Cell object", "Late binding", "Decorator", "functools.wraps", "Decorator factory", "Stacking order"],

  what: `A **closure** is a function that remembers variables from the scope where it was *defined*, even after that scope has finished executing. \`make_multiplier(2)\` can return a function that still knows \`factor == 2\`.

A **decorator** is a callable that takes a function and returns a (usually wrapped) replacement. The \`@\` syntax is shorthand:

\`\`\`python
@timer
def build_report(): ...
# is exactly
def build_report(): ...
build_report = timer(build_report)
\`\`\`

Decorators rely on closures: the wrapper function closes over the original function.`,

  why: `Decorators let you add **cross-cutting behaviour** (logging, timing, retries, caching, authentication, input validation, registration in a router) without editing the body of every function. Frameworks use them everywhere: \`@app.get("/users")\` in FastAPI, \`@pytest.fixture\`, \`@functools.cache\`, \`@dataclass\`, \`@property\`.

Closures let you build configured functions (factories, callbacks, counters) without writing a class. Understanding how they capture variables prevents the classic "all my callbacks print the last value" bug.`,

  how: `When an inner function references a variable of an enclosing function, the compiler marks it as a **free variable**. Instead of storing it in a normal local slot, the enclosing function stores it in a **cell object**. The inner function's \`__closure__\` tuple holds references to those cells. Reading the variable reads the cell's *current* contents.

Two consequences:

1. The variable survives as long as any closure references the cell (it is not copied).
2. Closures see the variable's value **at call time**, not at definition time. This is **late binding**: all lambdas created in a loop share the same cell for the loop variable.

A decorator expression is evaluated when \`def\` runs (at import time for module-level functions). \`@a\` \`@b\` \`def f\` means \`f = a(b(f))\`: the decorator closest to the function is applied first and its wrapper runs *innermost*.`,

  subtopics: [
    {
      title: "Closures and cell objects",
      body: `\`func.__code__.co_freevars\` lists the names a function closes over, and \`func.__closure__[i].cell_contents\` shows their current values. Each call to the outer function creates **new** cells, so each returned closure has its own state.

To *rebind* a captured variable from the inner function (e.g. a counter), declare it \`nonlocal\`. Mutating a captured mutable object (\`cache[key] = value\`) does not need \`nonlocal\`.`,
      code: {
        language: "python",
        code: `def make_multiplier(factor):
    def multiply(x):
        return x * factor
    return multiply

double = make_multiplier(2)
print(double(5), double.__code__.co_freevars, double.__closure__[0].cell_contents)
# 10 ('factor',) 2`,
      },
    },
    {
      title: "The late-binding trap",
      body: `Closures look variables up when they *run*. Lambdas created in a loop all reference the loop variable's single cell, which holds the last value once the loop finishes. Fix it by binding the current value at definition time, either with a default argument (\`lambda i=i: i\`, evaluated when the lambda is created) or with \`functools.partial\`.`,
      code: {
        language: "python",
        code: `funcs = [lambda: i for i in range(3)]
print([f() for f in funcs])        # [2, 2, 2]
funcs = [lambda i=i: i for i in range(3)]
print([f() for f in funcs])        # [0, 1, 2]`,
      },
    },
    {
      title: "Writing decorators with functools.wraps",
      body: `A decorator's wrapper should accept \`*args, **kwargs\` and forward them, return the original result, and be decorated with \`@functools.wraps(func)\`. \`wraps\` copies \`__name__\`, \`__qualname__\`, \`__doc__\`, \`__module__\`, \`__annotations__\` and sets \`__wrapped__\` to the original. Without it, every decorated function appears as \`wrapper\` in logs, tracebacks, documentation tools and pytest output.`,
    },
    {
      title: "Decorators with arguments and stacking",
      body: `\`@retry(times=3)\` first *calls* \`retry(times=3)\`, which must return the actual decorator. That gives three levels: the factory (takes options), the decorator (takes the function) and the wrapper (takes the call's arguments).

When stacking, decorators apply bottom-up but their wrappers run top-down: with \`@bold\` above \`@italic\`, the call enters \`bold\`'s wrapper first, which calls \`italic\`'s wrapper, which calls the original. Put decorators that must see the *final* behaviour (e.g. caching) where their position gives the semantics you want, and document it.`,
      code: {
        language: "python",
        code: `@bold
@italic
def text():
    return "hi"
# text = bold(italic(text))
print(text())   # <b><i>hi</i></b>`,
      },
    },
  ],

  syntax: {
    body: "The three decorator shapes you will write:",
    code: {
      language: "python",
      code: `import functools

# 1. Simple decorator
def logged(func):
    @functools.wraps(func)
    def wrapper(*args, **kwargs):
        print(f"calling {func.__name__}")
        return func(*args, **kwargs)
    return wrapper

# 2. Decorator factory (takes arguments)
def repeat(times):
    def decorator(func):
        @functools.wraps(func)
        def wrapper(*args, **kwargs):
            return [func(*args, **kwargs) for _ in range(times)]
        return wrapper
    return decorator

# 3. Registering decorator (returns the function unchanged)
HANDLERS = {}
def handles(event):
    def register(func):
        HANDLERS[event] = func
        return func
    return register`,
    },
  },

  examples: [
    {
      id: "counter-closure",
      title: "A counter with private state",
      level: "basic",
      language: "python",
      code: `def make_counter():
    count = 0
    def increment():
        nonlocal count
        count += 1
        return count
    return increment

c1 = make_counter()
c2 = make_counter()
print(c1(), c1(), c1())
print(c2())`,
      expectedOutput: `1 2 3
1`,
      explanation: "Each call to `make_counter` creates a new `count` cell, so `c1` and `c2` have independent state. `nonlocal` is needed because `count += 1` rebinds the variable.",
    },
    {
      id: "wraps-metadata",
      title: "Why functools.wraps matters",
      level: "intermediate",
      language: "python",
      code: `import functools

def shout(func):
    def wrapper(*args, **kwargs):
        return func(*args, **kwargs).upper()
    return wrapper

def shout_wrapped(func):
    @functools.wraps(func)
    def wrapper(*args, **kwargs):
        return func(*args, **kwargs).upper()
    return wrapper

@shout
def greet(name):
    """Return a greeting."""
    return f"hello, {name}"

@shout_wrapped
def welcome(name):
    """Return a welcome message."""
    return f"welcome, {name}"

print(greet("ada"), greet.__name__, greet.__doc__)
print(welcome("bob"), welcome.__name__, welcome.__doc__)
print(welcome.__wrapped__("bob"))`,
      expectedOutput: `HELLO, ADA wrapper None
WELCOME, BOB welcome Return a welcome message.
welcome, bob`,
      explanation: "Without `wraps`, the decorated function's name and docstring are those of `wrapper`. With it, introspection works, and `__wrapped__` gives access to the undecorated function, which is handy in tests.",
    },
    {
      id: "retry-decorator",
      title: "A retry decorator with arguments",
      level: "advanced",
      language: "python",
      code: `import functools

def retry(times, exceptions=(Exception,)):
    def decorator(func):
        @functools.wraps(func)
        def wrapper(*args, **kwargs):
            for attempt in range(1, times + 1):
                try:
                    return func(*args, **kwargs)
                except exceptions as exc:
                    print(f"attempt {attempt} failed: {exc}")
                    if attempt == times:
                        raise
        return wrapper
    return decorator

responses = iter([ConnectionError("timeout"), ConnectionError("reset"), "200 OK"])

@retry(times=3, exceptions=(ConnectionError,))
def fetch():
    result = next(responses)
    if isinstance(result, Exception):
        raise result
    return result

print(fetch())`,
      expectedOutput: `attempt 1 failed: timeout
attempt 2 failed: reset
200 OK`,
      explanation: "`retry(times=3, ...)` returns `decorator`, which wraps `fetch`. The wrapper retries only the listed exception types and re-raises after the last attempt, so callers still see failures. Production versions add exponential backoff with jitter (`time.sleep(base * 2 ** attempt + random.random())`) and log instead of print.",
    },
    {
      id: "route-registry",
      title: "Real-world: a route registry like web frameworks use",
      level: "real-world",
      language: "python",
      code: `import functools
import time

ROUTES = {}

def route(path):
    def register(func):
        ROUTES[path] = func
        return func          # registration only: function unchanged
    return register

def timed(func):
    @functools.wraps(func)
    def wrapper(*args, **kwargs):
        start = time.perf_counter()
        try:
            return func(*args, **kwargs)
        finally:
            elapsed = time.perf_counter() - start
            wrapper.total_seconds += elapsed
    wrapper.total_seconds = 0.0
    return wrapper

@route("/health")
@timed
def health():
    return {"status": "ok"}

@route("/users")
@timed
def users():
    return [{"id": 1, "name": "ada"}]

def dispatch(path):
    handler = ROUTES.get(path)
    return handler() if handler else {"error": "not found"}

print(sorted(ROUTES))
print(dispatch("/health"), dispatch("/nope"))
print(ROUTES["/health"].__name__, ROUTES["/health"].total_seconds > 0)`,
      expectedOutput: `['/health', '/users']
{'status': 'ok'} {'error': 'not found'}
health True`,
      explanation: "`route` is a registering decorator: it stores the function and returns it unchanged. Because it sits above `timed`, it registers the *timed* wrapper, so every dispatched call is measured. Swapping the order would register the raw function and bypass timing, a real bug in production apps. `wraps` keeps the name `health`, and the function attribute `total_seconds` accumulates time (the exact value varies, so only `> 0` is printed).",
    },
  ],

  visualization: {
    id: "js-closure",
    caption: "Python closures work like JavaScript closures: the inner function keeps a reference to the enclosing scope's variables (Python stores them in cell objects). Watch how the captured variable outlives the outer call, and how calling the outer function again creates a fresh, independent environment.",
  },

  internals: `### Cells and free variables

For \`def outer(): x = 1; def inner(): return x\`, the compiler emits \`MAKE_CELL x\` in \`outer\`, stores to it with \`STORE_DEREF\`, and builds \`inner\` with \`MAKE_FUNCTION\` plus a closure tuple of cells. \`inner\` reads via \`LOAD_DEREF\`, which dereferences the cell at call time; this is the mechanism behind late binding.

\`outer.__code__.co_cellvars\` lists variables that inner functions capture; \`inner.__code__.co_freevars\` lists the variables it reads from cells.

### Decorators at import time

Module-level decorators run when the module is imported. That is why a registering decorator can populate a router before any request arrives, and why expensive work inside a decorator (not inside its wrapper) slows down imports.

### Performance

Each decorator layer adds a Python function call per invocation. For hot functions, keep wrappers thin. \`functools.lru_cache\`/\`cache\` are implemented in C, so they add very little overhead compared with a hand-written caching decorator.`,

  mistakes: [
    {
      title: "Forgetting to return the wrapped function's result",
      explanation: "A wrapper that calls `func(*args, **kwargs)` without `return` silently turns every result into `None`.",
      wrong: { language: "python", code: `def logged(func):\n    def wrapper(*args, **kwargs):\n        print("call", func.__name__)\n        func(*args, **kwargs)        # result lost\n    return wrapper` },
      right: { language: "python", code: `def logged(func):\n    @functools.wraps(func)\n    def wrapper(*args, **kwargs):\n        print("call", func.__name__)\n        return func(*args, **kwargs)\n    return wrapper` },
    },
    {
      title: "Using a decorator factory without calling it",
      explanation: "`@retry` (no parentheses) passes the function as `times`. The 'decorated' name becomes the inner `decorator` function, and calling it later fails confusingly.",
      wrong: { language: "python", code: `@retry            # retry(fetch) → returns decorator, not a wrapper\ndef fetch(): ...` },
      right: { language: "python", code: `@retry(times=3)\ndef fetch(): ...` },
    },
    {
      title: "Late binding in loop-created callbacks",
      explanation: "Every callback reads the loop variable when it runs, after the loop finished. Bind the value at creation time.",
      wrong: { language: "python", code: `buttons = [lambda: print(f"clicked {n}") for n in range(3)]` },
      right: { language: "python", code: `from functools import partial\nbuttons = [partial(print, f"clicked {n}") for n in range(3)]` },
    },
  ],

  bestPractices: [
    "Always use `@functools.wraps(func)` in decorators.",
    "Forward all arguments with `*args, **kwargs` and return the wrapped result unchanged unless transforming it is the point.",
    "Prefer standard decorators (`functools.cache`, `lru_cache`, `contextlib.contextmanager`) over hand-written equivalents.",
    "Keep decorator wrappers thin and side-effect free at import time, apart from deliberate registration.",
    "Document decorator order when stacking matters (e.g. caching vs authentication vs timing).",
  ],

  interview: [
    {
      question: "What is a closure in Python?",
      answer: "A function object that references variables from an enclosing function scope. The variables are stored in cell objects referenced from the function's `__closure__`, so they outlive the enclosing call. Each call of the outer function creates new cells.",
      level: "beginner",
    },
    {
      question: "Why does `[lambda: i for i in range(3)]` produce functions that all return 2?",
      answer: "Late binding: the lambdas close over the variable `i`, not its value. They read the cell when called, after the loop finished with `i == 2`. Bind the current value with a default argument (`lambda i=i: i`) or `functools.partial`.",
      level: "intermediate",
    },
    {
      question: "How do you write a decorator that takes arguments?",
      answer: "Write a factory that takes the arguments and returns a decorator; the decorator takes the function and returns a wrapper; the wrapper takes the call arguments. `@retry(times=3)` evaluates `retry(times=3)` first and applies the returned decorator to the function.",
      level: "intermediate",
    },
    {
      question: "In what order are stacked decorators applied?",
      answer: "Bottom-up: `@a @b def f` is `f = a(b(f))`. At call time the outermost wrapper (`a`) runs first and calls `b`'s wrapper, which calls the original.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "self-check",
      id: "call-limiter",
      title: "Write a call-limiting decorator",
      difficulty: "medium",
      language: "python",
      prompt: "Write a decorator factory `max_calls(n)` that allows the decorated function to be called at most `n` times; further calls raise `RuntimeError(f\"{name} called more than {n} times\")`, where `name` is the function's name. Expose the remaining number of calls as `wrapper.remaining`.",
      requirements: ["Three-level factory/decorator/wrapper structure", "Use `functools.wraps`", "Store the remaining count on the wrapper or in a nonlocal variable", "Forward all arguments and return the result"],
      input: "@max_calls(2) def ping(): return 'pong'; ping(); ping(); ping()",
      expectedOutput: "RuntimeError: ping called more than 2 times",
      hints: ["`wrapper.remaining = n` after defining the wrapper.", "Inside the wrapper, check `if wrapper.remaining <= 0: raise ...` before calling."],
      checklist: [
        "First two calls return `'pong'`",
        "Third call raises `RuntimeError` with message `ping called more than 2 times`",
        "`ping.remaining` is `2`, then `1`, then `0` as calls happen",
        "`ping.__name__ == 'ping'`",
      ],
      solution: `import functools


def max_calls(n):
    def decorator(func):
        @functools.wraps(func)
        def wrapper(*args, **kwargs):
            if wrapper.remaining <= 0:
                raise RuntimeError(f"{func.__name__} called more than {n} times")
            wrapper.remaining -= 1
            return func(*args, **kwargs)
        wrapper.remaining = n
        return wrapper
    return decorator


@max_calls(2)
def ping():
    return "pong"


print(ping(), ping(), ping.remaining)   # pong pong 0
try:
    ping()
except RuntimeError as exc:
    print("RuntimeError:", exc)         # RuntimeError: ping called more than 2 times`,
      explanation: "Function attributes give the wrapper visible, per-decoration state. The `n` in the message comes from the factory's closure, and `func.__name__` from the decorator's closure.",
    },
    {
      kind: "self-check",
      id: "memoize",
      title: "Implement memoisation and compare with functools.cache",
      difficulty: "hard",
      language: "python",
      prompt: "Write a `memoize` decorator that caches results keyed by positional arguments (assume they are hashable) and exposes `wrapper.cache` (the dict). Use it on a recursive `fib(n)` and show that `fib(80)` computes each `n` once. Then replace it with `functools.cache` and show `fib.cache_info()`.",
      requirements: ["Cache keyed by `args` tuple", "Recursive calls must go through the cache (decorate the function itself)", "Count how many times the body runs", "Show `functools.cache` equivalent"],
      input: "fib(80)",
      expectedOutput: "23416728348467685",
      hints: ["Because `@memoize` rebinds the name `fib`, recursive calls inside the body hit the wrapper.", "`functools.cache` is `lru_cache(maxsize=None)`."],
      checklist: [
        "`fib(80)` returns `23416728348467685`",
        "The body runs exactly 81 times (n = 0..80)",
        "`len(fib.cache) == 81`",
        "With `@functools.cache`, `fib.cache_info()` shows `hits=78, misses=81, maxsize=None, currsize=81`",
      ],
      solution: `import functools

body_runs = 0


def memoize(func):
    cache = {}

    @functools.wraps(func)
    def wrapper(*args):
        if args not in cache:
            cache[args] = func(*args)
        return cache[args]

    wrapper.cache = cache
    return wrapper


@memoize
def fib(n):
    global body_runs
    body_runs += 1
    return n if n < 2 else fib(n - 1) + fib(n - 2)


print(fib(80), body_runs, len(fib.cache))   # 23416728348467685 81 81


@functools.cache
def fib2(n):
    return n if n < 2 else fib2(n - 1) + fib2(n - 2)


print(fib2(80), fib2.cache_info())
# 23416728348467685 CacheInfo(hits=78, misses=81, maxsize=None, currsize=81)`,
      explanation: "Memoisation turns exponential recursion into linear work. Each `n` misses once (81 misses); `fib(n-2)` calls after the first descent are hits (78). The C implementation of `functools.cache` is faster and thread-safe for the cache structure, so prefer it in real code.",
    },
  ],

  quiz: [
    {
      id: "q-late-binding",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "python", code: `adders = []\nfor n in [1, 2, 3]:\n    adders.append(lambda x: x + n)\nprint([f(10) for f in adders])` },
      options: ["[11, 12, 13]", "[13, 13, 13]", "[11, 11, 11]", "NameError"],
      answer: 1,
      explanation: "All lambdas read `n` when called, after the loop left it at 3.",
    },
    {
      id: "q-decorator-equiv",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "`@cache` placed above `def f(): ...` is equivalent to:",
      options: ["`f = cache`", "`f = cache(f)`", "`cache = f(cache)`", "`f = cache()(f)`"],
      answer: 1,
      explanation: "Decorator syntax applies the decorator to the function and rebinds the name to the result.",
    },
    {
      id: "q-stack-order",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "With `@a` above `@b` above `def f`, where `a` and `b` print their letter before calling the wrapped function, what is printed when `f()` runs?",
      options: ["a then b", "b then a", "only a", "only b"],
      answer: 0,
      explanation: "`f = a(b(f))`. Calling `f` enters `a`'s wrapper first, which calls `b`'s wrapper.",
    },
    {
      id: "q-wraps",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "What does `functools.wraps(func)` do for the wrapper? (Select all that apply)",
      options: ["Copies `__name__` and `__doc__`", "Sets `__wrapped__` to the original function", "Caches the function's results", "Makes the wrapper run faster"],
      answers: [0, 1],
      explanation: "`wraps` updates metadata (`__module__`, `__name__`, `__qualname__`, `__doc__`, `__annotations__`, `__dict__`) and sets `__wrapped__`. It does not change behaviour.",
    },
    {
      id: "q-closure-text",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Which attribute of a function object holds the tuple of cell objects it closes over? (include the underscores)",
      accepted: ["__closure__"],
      explanation: "`func.__closure__` is a tuple of cells (or `None`); `cell.cell_contents` reads the current value.",
    },
  ],

  recap: [
    "Closures capture variables (not values) in cell objects; each outer call creates new cells.",
    "Late binding means closures see the current value at call time; bind loop values with defaults or `partial`.",
    "A decorator is a callable that takes and returns a function; `@d` means `f = d(f)`.",
    "Use `functools.wraps`, forward `*args/**kwargs`, and return the wrapped result.",
    "Decorator factories add a level for arguments; stacked decorators apply bottom-up and run top-down.",
  ],

  flashcards: [
    { id: "fc-closure", kind: "definition", front: "Closure", back: "A function that keeps references (via cells) to variables of the scope where it was defined." },
    { id: "fc-late", kind: "mistake", front: "Fix `[lambda: i for i in range(3)]`", back: "`[lambda i=i: i for i in range(3)]` or `functools.partial`." },
    { id: "fc-factory", kind: "syntax", front: "Shape of a decorator with arguments", back: "`def deco(opt): def decorator(func): @wraps(func) def wrapper(*a, **kw): ... return wrapper return decorator`" },
    { id: "fc-stack", kind: "concept", front: "`@a @b def f` equals?", back: "`f = a(b(f))`" },
    { id: "fc-cache", kind: "interview", front: "Built-in memoisation decorator", back: "`functools.cache` (unbounded) or `functools.lru_cache(maxsize=N)`." },
  ],

  references: [
    { label: "Python docs: functools (wraps, cache, partial)", url: "https://docs.python.org/3/library/functools.html" },
    { label: "Python glossary: decorator", url: "https://docs.python.org/3/glossary.html#term-decorator" },
    { label: "PEP 318: Decorators for functions and methods", url: "https://peps.python.org/pep-0318/" },
    { label: "Python FAQ: Why do lambdas defined in a loop all return the same result?", url: "https://docs.python.org/3/faq/programming.html#why-do-lambdas-defined-in-a-loop-with-different-values-all-return-the-same-result" },
  ],
};

const controlFlowAndFunctions: Module = {
  slug: "control-flow-and-functions",
  title: "Control Flow and Functions",
  level: "intermediate",
  introduction: `With data types in hand, this module covers how programs make decisions and how code is organised into reusable functions. You will master truthiness, loops with \`else\`, the walrus operator and structural pattern matching, then go deep on function signatures, scope rules, closures and decorators: the features that power most Python frameworks.`,
  objectives: [
    "Write clear branching and looping logic, including `match` for structured data",
    "Design function signatures with defaults, *args/**kwargs, keyword-only and positional-only parameters",
    "Predict name resolution with LEGB, `global` and `nonlocal`",
    "Build closures and decorators that preserve metadata and compose correctly",
  ],
  lessons: [controlFlowAndMatch, functionsAndArguments, closuresAndDecorators],
  quiz: [
    {
      id: "m3-loop-else",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A `while` loop's `else` block runs when the loop exits because of `break`.",
      answer: false,
      explanation: "The `else` block runs only when the loop condition becomes false (or the iterable is exhausted), never after `break`.",
    },
    {
      id: "m3-default",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is printed?",
      code: { language: "python", code: `def tag(t, seen={}):\n    seen[t] = seen.get(t, 0) + 1\n    return seen[t]\n\ntag("a"); tag("b")\nprint(tag("a"))` },
      options: ["1", "2", "3", "KeyError"],
      answer: 1,
      explanation: "The default dict is shared across calls, so 'a' has been counted twice.",
    },
    {
      id: "m3-match",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You need to handle JSON messages like `{\"op\": \"move\", \"to\": [x, y]}` and `{\"op\": \"say\", \"text\": str}`. Which construct expresses this most directly?",
      options: ["Nested `if` with `isinstance` and `in` checks", "`match` with mapping and sequence patterns", "A `while` loop", "A lambda per message"],
      answer: 1,
      explanation: "Mapping patterns check keys and destructure values in one step: `case {\"op\": \"move\", \"to\": [x, y]}:`.",
    },
    {
      id: "m3-decorator-order",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "`@cache` is placed above `@require_login` on a view function. What is the risk?",
      options: ["None, order never matters", "The cached result may be returned without running the login check", "The function cannot be called", "`cache` raises TypeError"],
      answer: 1,
      explanation: "`view = cache(require_login(view))`: a cache hit returns before `require_login`'s wrapper runs, potentially serving a logged-in user's response to someone else.",
    },
    {
      id: "m3-kwargs",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Given `def f(a, /, b, *, c): ...`, which calls are valid? (Select all that apply)",
      options: ["`f(1, 2, c=3)`", "`f(1, b=2, c=3)`", "`f(a=1, b=2, c=3)`", "`f(1, 2, 3)`"],
      answers: [0, 1],
      explanation: "`a` is positional-only (cannot be named), `b` can be either, `c` must be named.",
    },
  ],
  assignment: {
    title: "A tiny command interpreter",
    brief: "Build `cli.py`, a command interpreter for a shopping cart that reads commands like `add apple 3`, `remove apple`, `list`, `total` and `quit`. Commands are parsed with `match`, handlers are registered with a decorator, and every handler call is logged by a second decorator.",
    requirements: [
      "A `@command(\"add\")`-style registering decorator that stores handlers in a dict",
      "A `@logged` decorator using `functools.wraps` that prints the handler name and arguments",
      "`match` on `line.split()` with sequence patterns, guards (e.g. quantity must be a positive int) and a `case _` fallback",
      "Handlers use keyword-only parameters for options and never use mutable defaults",
      "No global variables are rebound; the cart is passed to handlers",
    ],
    acceptanceCriteria: [
      "`add apple 3`, `add pear 2`, `remove apple`, `list` shows only pear with quantity 2",
      "`add apple -1` and `add apple x` print a helpful error instead of crashing",
      "Unknown commands print `unknown command: <text>`",
      "Logged output shows real handler names (thanks to `wraps`)",
    ],
    stretchGoals: ["Add `undo` using a closure that captures the previous cart state", "Support `add apple 3 --price 0.5` with a keyword-only `price` parameter"],
  },
  summary: [
    "Truthiness, short-circuit operators and loop `else` let you express conditions concisely.",
    "`match` destructures data by shape with sequence, mapping and class patterns plus guards.",
    "Function signatures support positional-only, keyword-only, defaults, *args and **kwargs; defaults are evaluated once.",
    "Closures capture variables in cells (late binding); decorators build on closures to add reusable behaviour.",
  ],
};

export default controlFlowAndFunctions;
