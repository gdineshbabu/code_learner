import type { Lesson, Module } from "@/types/content";

const numbersAndStrings: Lesson = {
  slug: "numbers-and-strings",
  title: "Numbers, Strings and f-strings",
  level: "beginner",
  minutes: 35,
  summary: "Work confidently with Python's int, float, Decimal and str types, including division rules, float precision, slicing, string methods, f-string formatting and text encoding.",
  objectives: [
    "Predict the results of `/`, `//`, `%` and `round()` including negative numbers",
    "Explain floating-point error and choose `Decimal` or `math.isclose` where needed",
    "Index, slice and transform immutable strings with common methods",
    "Format values with f-strings and format specifications",
    "Distinguish `str` (text) from `bytes` (binary) and encode/decode correctly",
  ],
  keyConcepts: ["Arbitrary-precision int", "IEEE 754 float", "Floor division", "Decimal", "Slicing", "f-strings", "Format spec", "Unicode and UTF-8"],

  what: `Python has three built-in numeric types: **\`int\`** (whole numbers of *unlimited* size), **\`float\`** (64-bit IEEE 754 binary floating point) and **\`complex\`**. The standard library adds **\`decimal.Decimal\`** (exact decimal arithmetic) and **\`fractions.Fraction\`** (exact rationals). \`bool\` is a subclass of \`int\` (\`True + True == 2\`).

**\`str\`** is an immutable sequence of Unicode code points. You can index and slice it, but every "modifying" method returns a *new* string. **f-strings** (\`f"..."\`) embed expressions directly in string literals with an optional format specification. **\`bytes\`** is a separate immutable sequence of integers 0-255 for binary data; converting between the two requires an *encoding* such as UTF-8.`,

  why: `Numbers and text are in almost every line of real code, and their edge cases cause real production bugs:

- Money calculated with floats drifts by fractions of a cent (\`0.1 + 0.2 != 0.3\`), and invoices stop reconciling.
- \`-7 // 2\` is \`-4\`, not \`-3\`, which surprises developers coming from C or Java and breaks pagination or bucketing code.
- \`round(2.5)\` is \`2\` ("banker's rounding"), not \`3\`.
- Reading a file or HTTP body without the right encoding produces \`UnicodeDecodeError\` or garbled "mojibake".
- Building strings with \`+\` and \`str()\` is noisy and error-prone; f-strings are clearer and faster.`,

  how: `**ints** are stored as arrays of 30-bit "digits", so they grow as needed and never overflow; arithmetic on huge ints is slower but exact. (For safety, converting extremely long digit strings with \`int()\` is limited to 4300 digits by default since 3.11.)

**floats** are hardware doubles: 53 bits of binary precision. Decimal fractions like 0.1 cannot be represented exactly in binary, so tiny representation errors appear. Python's \`repr\` prints the *shortest* string that round-trips to the same float, which is why you see \`0.30000000000000004\`.

**Division**: \`/\` always returns a float. \`//\` is *floor* division (rounds toward negative infinity) and \`%\` has the sign of the divisor, so that \`(a // b) * b + a % b == a\` always holds.

**strs** in CPython use a compact representation (PEP 393): 1, 2 or 4 bytes per character depending on the widest code point in that string. Because strings are immutable they can be hashed, used as dict keys and safely shared. f-strings compile to bytecode that evaluates each expression and calls \`format(value, spec)\`, which in turn calls \`type(value).__format__\`.`,

  subtopics: [
    {
      title: "Integer and float arithmetic",
      body: `Operators: \`+ - * / // % **\`, plus \`divmod(a, b)\` returning \`(a // b, a % b)\` and \`abs\`, \`round\`, \`pow\`. Mixed int/float arithmetic produces a float. Underscores make long literals readable: \`1_000_000\`.

\`round(x, n)\` uses **round-half-to-even** to avoid statistical bias, and is also affected by binary representation: \`round(2.675, 2)\` is \`2.67\` because 2.675 is stored as 2.67499999…

Compare floats with \`math.isclose(a, b)\`, never with \`==\` after arithmetic.`,
      code: {
        language: "python",
        code: `print(7 / 2, 7 // 2, -7 // 2, -7 % 3)   # 3.5 3 -4 2
print(divmod(17, 5))                     # (3, 2)
print(round(2.5), round(3.5))            # 2 4
print(2 ** 100)                          # 1267650600228229401496703205376`,
      },
    },
    {
      title: "Exact arithmetic: Decimal and Fraction",
      body: `\`Decimal\` stores base-10 digits, so \`Decimal("0.1") + Decimal("0.2") == Decimal("0.3")\`. Always construct it from a **string** (\`Decimal(0.1)\` would capture the float's binary error). Use \`quantize\` with an explicit rounding mode for currency. \`Fraction(1, 3)\` keeps exact numerators and denominators.

In real systems, many teams store money as **integer minor units** (cents) and only format for display; \`Decimal\` is the right choice when you must compute percentages, taxes or currency conversions.`,
      code: {
        language: "python",
        code: `from decimal import Decimal, ROUND_HALF_UP

net = Decimal("19.99")
vat = (net * Decimal("0.19")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
print(vat, net + vat)   # 3.80 23.79`,
      },
    },
    {
      title: "Indexing, slicing and string methods",
      body: `\`s[i]\` returns a one-character string; negative indexes count from the end. **Slices** \`s[start:stop:step]\` include \`start\`, exclude \`stop\`, never raise \`IndexError\`, and always return a new string. \`s[::-1]\` reverses.

Frequently used methods: \`strip\`, \`split\`, \`join\`, \`replace\`, \`startswith\`/\`endswith\`, \`find\` (returns -1) vs \`index\` (raises), \`lower\`/\`upper\`/\`casefold\` (for case-insensitive comparison), \`removeprefix\`/\`removesuffix\` (3.9+), \`isdigit\`, \`partition\`. Build large strings with \`"".join(parts)\` rather than \`+=\` in a loop.`,
      code: {
        language: "python",
        code: `s = "Python"
print(s[0], s[-1], s[1:4], s[::-1])     # P n yth nohtyP
print("  a,b ,c ".strip().split(","))   # ['a', 'b ', 'c']
print("-".join(["2026", "12", "08"]))   # 2026-12-08`,
      },
    },
    {
      title: "f-strings and the format mini-language",
      body: `Inside \`{}\` you write any expression, optionally followed by a conversion (\`!r\` for \`repr\`, \`!s\`, \`!a\`) and a **format spec** after \`:\`: \`[[fill]align][sign][#][0][width][,|_][.precision][type]\`.

Common specs: \`.2f\` (2 decimals), \`,\` (thousands separator), \`%\` (percentage), \`>10\` / \`<10\` / \`^10\` (alignment), \`08b\` (zero-padded binary), \`#x\` (hex with prefix). The **\`=\` specifier** (3.8+) prints the expression text too, perfect for debugging: \`f"{total = }"\`.

Since **Python 3.12** (PEP 701), f-strings are parsed by the real grammar: you can reuse the same quote type inside the braces, nest them arbitrarily and write backslashes and comments in the expression part.`,
      code: {
        language: "python",
        code: `name, price = "Ada", 1234.5
print(f"{name!r:>8}|{price:,.2f}|{0.256:.1%}|{42:08b}|{255:#x}")
#    'Ada'|1,234.50|25.6%|00101010|0xff
qty = 3
print(f"{qty * price = }")   # qty * price = 3703.5`,
      },
    },
    {
      title: "Text vs bytes and encodings",
      body: `\`str\` holds code points; \`bytes\` holds raw bytes. Files, sockets and HTTP bodies are bytes. **Encoding** turns text into bytes (\`"café".encode("utf-8")\` → \`b'caf\\xc3\\xa9'\`), **decoding** does the reverse. The number of characters and bytes can differ: \`é\` is 1 character but 2 UTF-8 bytes.

Always pass \`encoding="utf-8"\` when opening text files: the default depends on the operating system's locale (Windows has historically used a legacy code page). Python 3.15 is scheduled to make UTF-8 the default everywhere; until then be explicit.`,
    },
  ],

  syntax: {
    body: "A compact cheat-sheet of numeric and string syntax:",
    code: {
      language: "python",
      code: `n = 1_000_000          # int literal with separators
h, b, o = 0xFF, 0b1010, 0o17
x = 1.5e-3             # float in scientific notation
q, r = divmod(17, 5)   # floor quotient and remainder

s = 'single' + "double" + """triple
quoted spans lines"""
raw = r"C:\\new\\folder"  # raw string: backslashes kept literally
f"{value!r:>10.2f}"     # expression ! conversion : format-spec
b = "text".encode("utf-8")
t = b.decode("utf-8")`,
    },
  },

  examples: [
    {
      id: "division-rules",
      title: "Division, floor division and modulo",
      level: "basic",
      language: "python",
      code: `print(7 / 2, 7 // 2, 7 % 3)
print(-7 // 2, -7 % 3)
print(divmod(17, 5))
items, per_page = 23, 10
pages = -(-items // per_page)   # ceiling division
print(pages)`,
      expectedOutput: `3.5 3 1
-4 2
(3, 2)
3`,
      explanation: "`//` floors toward negative infinity, so `-7 // 2` is `-4`, and `%` takes the sign of the divisor so the identity `(a // b) * b + a % b == a` holds (for `-7` and `3`: `-3 * 3 + 2 == -7`). The `-(-a // b)` trick computes a ceiling without importing `math.ceil` and without float rounding issues.",
    },
    {
      id: "float-precision",
      title: "Floating-point surprises and their fixes",
      level: "basic",
      language: "python",
      code: `import math
from decimal import Decimal

print(0.1 + 0.2, 0.1 + 0.2 == 0.3)
print(math.isclose(0.1 + 0.2, 0.3))
print(Decimal("0.1") + Decimal("0.2"))
print(round(2.5), round(3.5), round(2.675, 2))`,
      expectedOutput: `0.30000000000000004 False
True
0.3
2 4 2.67`,
      explanation: "0.1 and 0.2 have no exact binary representation, so their sum is the nearest double to 0.30000000000000004. `math.isclose` compares with a relative tolerance. `Decimal` built from strings is exact in base 10. `round` uses round-half-to-even, and 2.675 is actually stored slightly below 2.675.",
    },
    {
      id: "fstring-report",
      title: "Formatting a report with f-strings",
      level: "intermediate",
      language: "python",
      code: `rows = [("Keyboard", 2, 49.9), ("Monitor", 1, 219.0), ("Cable", 10, 3.5)]
print(f"{'Item':<10}{'Qty':>5}{'Total':>10}")
for name, qty, price in rows:
    print(f"{name:<10}{qty:>5}{qty * price:>10.2f}")
grand = sum(q * p for _, q, p in rows)
print(f"{'':-<25}")
print(f"{'Grand total':<15}{grand:>10,.2f}")`,
      expectedOutput: `Item        Qty     Total
Keyboard      2     99.80
Monitor       1    219.00
Cable        10     35.00
-------------------------
Grand total        353.80`,
      explanation: "Alignment specs (`<`, `>`) with widths produce a fixed-width table. `.2f` fixes two decimals and `,` adds thousands separators. `f\"{'':-<25}\"` formats an empty string left-aligned in 25 characters with `-` as the fill character, a neat way to draw a rule.",
    },
    {
      id: "text-bytes",
      title: "Characters vs bytes",
      level: "intermediate",
      language: "python",
      code: `word = "café"
data = word.encode("utf-8")
print(len(word), len(data), data)
print(data.decode("utf-8"))
try:
    data.decode("ascii")
except UnicodeDecodeError as exc:
    print(type(exc).__name__, exc.reason)`,
      expectedOutput: `4 5 b'caf\\xc3\\xa9'
café
UnicodeDecodeError ordinal not in range(128)`,
      explanation: "The `é` code point (U+00E9) encodes to two bytes in UTF-8, so the byte length is 5. Decoding with the wrong codec fails loudly with `UnicodeDecodeError` (good: silent corruption would be worse). Always decide on an encoding at your program's boundaries and work with `str` inside.",
    },
    {
      id: "money-real-world",
      title: "Real-world: computing an invoice with Decimal",
      level: "real-world",
      language: "python",
      code: `from decimal import Decimal, ROUND_HALF_UP

CENT = Decimal("0.01")

def line_total(unit_price: str, qty: int, vat_rate: str) -> Decimal:
    net = Decimal(unit_price) * qty
    gross = net * (1 + Decimal(vat_rate))
    return gross.quantize(CENT, rounding=ROUND_HALF_UP)

lines = [("19.99", 3, "0.19"), ("0.10", 7, "0.07")]
totals = [line_total(*line) for line in lines]
print(totals)
print(f"Total due: {sum(totals)} EUR")`,
      expectedOutput: `[Decimal('71.36'), Decimal('0.75')]
Total due: 72.11 EUR`,
      explanation: "Prices arrive as strings (from JSON, a database or a form) and go straight into `Decimal`, never via float. 19.99 * 3 * 1.19 = 71.3643 rounds to 71.36; 0.70 * 1.07 = 0.749 rounds to 0.75. `quantize` applies the business rounding rule explicitly once per line, exactly as accounting rules usually require. Printing a list shows each element's `repr`, hence `Decimal('71.36')`.",
    },
  ],

  internals: `### int

CPython's \`int\` is a variable-length object: a sign/size field plus an array of 30-bit digits. Small ints (-5 to 256) are preallocated. Python 3.12 added a fast path for "compact" ints that fit in one digit, which most real-world ints do.

### float

A \`float\` wraps a C \`double\`. \`repr(float)\` uses David Gay's algorithm to print the shortest decimal string that converts back to the identical double, so \`repr(0.1)\` is \`'0.1'\` even though the stored value is 0.1000000000000000055511151231257827…

### str

PEP 393 strings pick the narrowest storage that fits every character in the string: Latin-1 (1 byte), UCS-2 (2 bytes) or UCS-4 (4 bytes). Strings cache their hash after first computation, which makes repeated dict lookups cheap. Because strings are immutable, \`s += t\` in a loop could be O(n²); CPython has an optimisation that sometimes resizes in place when the string has a single reference, but it is not guaranteed, so use \`"".join\`.

### f-strings

An f-string compiles to bytecode that evaluates each expression, applies \`FORMAT_SIMPLE\`/\`FORMAT_WITH_SPEC\` (3.13 opcode names), and finally \`BUILD_STRING\` to concatenate all parts in one allocation. That is why f-strings are faster than \`%\` formatting or \`str.format\`.`,

  mistakes: [
    {
      title: "Using float for money",
      explanation: "Binary floats cannot represent most decimal fractions exactly, so sums drift. Use `Decimal` (constructed from strings) or integer cents.",
      wrong: { language: "python", code: `total = 0.0\nfor price in [0.1] * 10:\n    total += price\nprint(total == 1.0)   # False (0.9999999999999999)` },
      right: { language: "python", code: `from decimal import Decimal\ntotal = sum([Decimal("0.1")] * 10)\nprint(total == Decimal("1.0"))   # True` },
    },
    {
      title: "Concatenating str and int",
      explanation: "Python does not coerce types implicitly in `+`. The error message in 3.13 is `can only concatenate str (not \"int\") to str`. Use an f-string.",
      wrong: { language: "python", code: `count = 5\nmessage = "Items: " + count   # TypeError` },
      right: { language: "python", code: `count = 5\nmessage = f"Items: {count}"` },
    },
    {
      title: "Trying to modify a string in place",
      explanation: "Strings are immutable: item assignment raises `TypeError: 'str' object does not support item assignment`. Build a new string.",
      wrong: { language: "python", code: `code = "abc"\ncode[0] = "X"` },
      right: { language: "python", code: `code = "abc"\ncode = "X" + code[1:]   # 'Xbc'` },
    },
    {
      title: "Opening text files without an explicit encoding",
      explanation: "The default encoding depends on the platform locale, so a file that works on macOS may raise `UnicodeDecodeError` on a Windows server.",
      wrong: { language: "python", code: `with open("names.csv") as f:\n    text = f.read()` },
      right: { language: "python", code: `with open("names.csv", encoding="utf-8") as f:\n    text = f.read()` },
    },
  ],

  bestPractices: [
    "Use `Decimal` from strings (or integer minor units) for money; specify the rounding mode explicitly with `quantize`.",
    "Compare floats with `math.isclose` and never use `==` on computed floats.",
    "Prefer f-strings for formatting; use `!r` or the `=` specifier when logging values for debugging.",
    "Decode bytes to `str` at input boundaries and encode at output boundaries, always naming the encoding (`utf-8`).",
    "Use `casefold()` for case-insensitive comparison of user-supplied text, and `\"\".join()` to build large strings.",
  ],

  interview: [
    {
      question: "Why does `0.1 + 0.2 == 0.3` return False, and how do you deal with it?",
      answer: "Floats are IEEE 754 binary doubles; 0.1, 0.2 and 0.3 have no exact binary representation, so the sum is the nearest double to 0.30000000000000004, not the nearest double to 0.3. Use `math.isclose` for comparisons, `Decimal` for exact decimal arithmetic such as money, or integers in minor units.",
      level: "beginner",
    },
    {
      question: "What is the result of `-7 // 2` and why?",
      answer: "`-4`. Python's `//` is floor division (rounds toward negative infinity), and `%` takes the sign of the divisor, keeping the invariant `(a // b) * b + (a % b) == a`. C and Java truncate toward zero and would give -3.",
      level: "intermediate",
    },
    {
      question: "What is the difference between `str` and `bytes`?",
      answer: "`str` is a sequence of Unicode code points (text); `bytes` is a sequence of integers 0-255 (binary data). They do not mix implicitly. You convert with `encode`/`decode` and an explicit encoding, typically UTF-8. Length in characters and in bytes can differ.",
      level: "intermediate",
    },
    {
      question: "Can Python ints overflow?",
      answer: "No. Python ints have arbitrary precision and grow as needed (stored as arrays of 30-bit digits). They are slower than machine ints for huge values. Overflow can still occur when converting to fixed-size types, such as in `struct`, NumPy arrays or `float(10**400)` (OverflowError).",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "self-check",
      id: "format-duration",
      title: "Format a duration",
      difficulty: "easy",
      language: "python",
      prompt: "Write `format_duration(seconds: int) -> str` that returns `H:MM:SS` with minutes and seconds zero-padded to two digits. Hours are not padded. Reject negative input with `ValueError`.",
      requirements: ["Use `divmod` rather than manual arithmetic", "Use an f-string with format specs for padding", "Raise `ValueError` for negative input"],
      input: "format_duration(3725)",
      expectedOutput: "'1:02:05'",
      hints: [
        "`divmod(seconds, 3600)` gives hours and the remaining seconds.",
        "`f\"{m:02}\"` pads to two digits with zeros.",
      ],
      checklist: [
        "`format_duration(3725)` returns `'1:02:05'`",
        "`format_duration(59)` returns `'0:00:59'`",
        "`format_duration(36000)` returns `'10:00:00'`",
        "`format_duration(-1)` raises `ValueError`",
      ],
      solution: `def format_duration(seconds: int) -> str:
    if seconds < 0:
        raise ValueError("seconds must be non-negative")
    hours, rest = divmod(seconds, 3600)
    minutes, secs = divmod(rest, 60)
    return f"{hours}:{minutes:02}:{secs:02}"


print(format_duration(3725))   # 1:02:05
print(format_duration(59))     # 0:00:59`,
      explanation: "`divmod` returns quotient and remainder in one step. The format spec `02` means width 2, padded with zeros. Validation at the top keeps the happy path flat.",
    },
    {
      kind: "self-check",
      id: "slugify",
      title: "Slugify a title",
      difficulty: "medium",
      language: "python",
      prompt: "Write `slugify(title: str) -> str` that lowercases (with `casefold`), keeps only ASCII letters and digits, turns every run of other characters into a single `-`, and strips leading/trailing dashes. Do not use the `re` module.",
      requirements: ["Iterate over characters and build a list of parts", "Collapse runs of separators into one `-`", "Join with `\"\".join` at the end"],
      input: "slugify(\"  Hello, World! Python 3.13  \")",
      expectedOutput: "'hello-world-python-3-13'",
      hints: [
        "Check `ch.isascii() and ch.isalnum()` for allowed characters.",
        "Track whether the last appended character was a dash to avoid doubles; `strip(\"-\")` at the end.",
      ],
      checklist: [
        "`slugify(\"  Hello, World! Python 3.13  \")` returns `'hello-world-python-3-13'`",
        "`slugify(\"Ünïcode café\")` returns `'n-code-caf'` (non-ASCII letters are dropped)",
        "`slugify(\"---\")` returns `''`",
        "The function never calls `+=` on a string inside the loop",
      ],
      solution: `def slugify(title: str) -> str:
    parts: list[str] = []
    for ch in title.casefold():
        if ch.isascii() and ch.isalnum():
            parts.append(ch)
        elif parts and parts[-1] != "-":
            parts.append("-")
    return "".join(parts).strip("-")


print(slugify("  Hello, World! Python 3.13  "))   # hello-world-python-3-13
print(slugify("Ünïcode café"))                    # n-code-caf`,
      explanation: "Appending to a list and joining once is O(n). A dash is only appended after at least one real character and never twice in a row, so runs collapse. `isalnum` alone would accept non-ASCII letters like `é`, hence the extra `isascii()` check. A production slugifier would first transliterate (`unicodedata.normalize(\"NFKD\", ...)`) to keep `cafe`.",
    },
  ],

  quiz: [
    {
      id: "q-floordiv",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does `print(-9 // 4, -9 % 4)` print?",
      options: ["-2 -1", "-3 3", "-2 1", "-3 -1"],
      answer: 1,
      explanation: "Floor of -2.25 is -3, and -3 * 4 + 3 = -9, so the remainder is 3 (sign of the divisor).",
    },
    {
      id: "q-round",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does `print(round(0.5), round(1.5), round(2.5))` print?",
      options: ["1 2 3", "0 2 2", "0 1 2", "1 2 2"],
      answer: 1,
      explanation: "Python rounds halves to the nearest even integer: 0.5 → 0, 1.5 → 2, 2.5 → 2.",
    },
    {
      id: "q-fstring-spec",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Fill in the format spec so that `f\"{1234567.891:___}\"` prints `1,234,567.89`.",
      accepted: [",.2f"],
      explanation: "`,` adds thousands separators and `.2f` gives two decimal places in fixed-point notation.",
    },
    {
      id: "q-decimal-float",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`Decimal(0.1) == Decimal(\"0.1\")` is True.",
      answer: false,
      explanation: "`Decimal(0.1)` captures the exact binary value of the float, 0.1000000000000000055511151231257827021181583404541015625. Always build Decimals from strings.",
    },
    {
      id: "q-slice",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What is `\"engineering\"[2:6]`?",
      options: ["'gine'", "'ngin'", "'ginee'", "'gin'"],
      answer: 0,
      explanation: "Indexes 2, 3, 4, 5 are g, i, n, e. The stop index 6 is excluded.",
    },
    {
      id: "q-bytes",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What is `len(\"naïve\".encode(\"utf-8\"))`?",
      options: ["5", "6", "10", "It raises UnicodeEncodeError"],
      answer: 1,
      explanation: "`ï` needs two bytes in UTF-8; the other four characters need one each.",
    },
  ],

  recap: [
    "`int` has unlimited precision; `float` is a 64-bit binary double with representation error.",
    "`/` returns a float, `//` floors toward negative infinity, `%` takes the divisor's sign; `round` rounds halves to even.",
    "Use `Decimal` from strings for money and `math.isclose` for float comparisons.",
    "Strings are immutable Unicode sequences: slice, use methods, build with `join`.",
    "f-strings support format specs (`.2f`, `,`, `>10`, `%`) and `=` for debugging.",
    "`str` is text, `bytes` is binary; convert with an explicit encoding such as UTF-8.",
  ],

  flashcards: [
    { id: "fc-floor", kind: "concept", front: "`-7 // 2` in Python?", back: "`-4`: floor division rounds toward negative infinity." },
    { id: "fc-decimal", kind: "mistake", front: "Why `Decimal(\"0.1\")` and not `Decimal(0.1)`?", back: "The float 0.1 already has binary error; constructing from it copies that error exactly." },
    { id: "fc-debug-fstring", kind: "syntax", front: "Print an expression and its value in one go", back: "`f\"{expr = }\"`, e.g. `f\"{total = }\"` → `total = 42`." },
    { id: "fc-encode", kind: "definition", front: "Encoding vs decoding", back: "Encode: `str` → `bytes`. Decode: `bytes` → `str`. Both need a codec such as UTF-8." },
    { id: "fc-round", kind: "interview", front: "Why is `round(2.5) == 2`?", back: "Python uses round-half-to-even (banker's rounding) to avoid upward bias over many values." },
  ],

  references: [
    { label: "Python docs: Numeric types", url: "https://docs.python.org/3/library/stdtypes.html#numeric-types-int-float-complex" },
    { label: "Python docs: Floating-point arithmetic: issues and limitations", url: "https://docs.python.org/3/tutorial/floatingpoint.html" },
    { label: "Python docs: Format specification mini-language", url: "https://docs.python.org/3/library/string.html#formatspec" },
    { label: "Python docs: decimal", url: "https://docs.python.org/3/library/decimal.html" },
    { label: "Python docs: Unicode HOWTO", url: "https://docs.python.org/3/howto/unicode.html" },
  ],
};

const collections: Lesson = {
  slug: "collections",
  title: "Lists, Tuples, Dicts and Sets",
  level: "beginner",
  minutes: 40,
  summary: "Choose and use Python's four core collections correctly, understand their performance characteristics, hashing rules and the difference between shallow and deep copies.",
  objectives: [
    "Use list, tuple, dict and set operations fluently",
    "Choose the right collection based on ordering, uniqueness, mutability and lookup speed",
    "Explain why dict and set lookups are O(1) on average and what hashability means",
    "Copy nested collections correctly",
  ],
  keyConcepts: ["Sequence", "Mapping", "Hash table", "Hashability", "Insertion order", "Big-O of operations", "Shallow vs deep copy"],

  what: `Python's built-in collections cover most data-structure needs:

| Type | Literal | Ordered | Mutable | Duplicates | Typical use |
|---|---|---|---|---|---|
| \`list\` | \`[1, 2]\` | yes | yes | yes | ordered, growable sequence |
| \`tuple\` | \`(1, 2)\` | yes | no | yes | fixed records, dict keys, multiple return values |
| \`dict\` | \`{"a": 1}\` | insertion order | yes | unique keys | lookup by key |
| \`set\` | \`{1, 2}\` | no | yes | no | membership tests, de-duplication, set algebra |

\`frozenset\` is the immutable, hashable version of \`set\`. All four are *iterable* and work with \`len\`, \`in\` and \`for\`.`,

  why: `Picking the wrong collection is one of the most common causes of slow Python code. Checking \`if user_id in big_list\` scans the whole list (O(n)); the same check on a set is O(1) on average. Inside a loop over 100,000 items, that is the difference between milliseconds and minutes.

Collections also encode **intent**: a tuple says "this record has a fixed shape", a set says "uniqueness matters", a dict says "I look things up by key". Code that uses the right type is easier to read and harder to misuse.`,

  how: `- **list** is a dynamic array of references. Appending is amortised O(1) because CPython over-allocates capacity; inserting or deleting at the front is O(n) because elements shift. Index access is O(1).
- **tuple** is a fixed-size array of references; it is allocated once and is slightly smaller and faster to create than a list.
- **dict** is a **hash table**. A key's \`hash()\` selects a slot; equal keys must have equal hashes. Since Python 3.7 the language guarantees that dicts preserve **insertion order** (CPython implements this with a compact entries array plus a separate sparse index table).
- **set** is a hash table of keys without values, so membership, add and remove are O(1) on average, and the iteration order is arbitrary.

Because hashing relies on the value never changing, only **hashable** objects (immutable built-ins, tuples of hashables, frozensets, and objects with \`__hash__\`) can be dict keys or set members.`,

  subtopics: [
    {
      title: "Lists: the general-purpose sequence",
      body: `Key operations: \`append\`, \`extend\`, \`insert\`, \`pop\` (from end: O(1); from front: O(n)), \`remove\` (first matching value), \`index\`, \`count\`, \`sort\` (in place, returns \`None\`) vs \`sorted\` (new list), \`reverse\`, slicing and slice assignment. Python's sort (Powersort since 3.11, previously Timsort) is **stable**, so you can sort by multiple keys in successive passes.

For a queue (append one end, pop the other), use \`collections.deque\`, which is O(1) at both ends.`,
      code: {
        language: "python",
        code: `nums = [3, 1, 2]
nums.append(5)
nums.extend([7, 7])
print(sorted(nums), nums)   # [1, 2, 3, 5, 7, 7] [3, 1, 2, 5, 7, 7]
print(nums.sort())          # None: sort() works in place`,
      },
    },
    {
      title: "Tuples: fixed records and unpacking",
      body: `Tuples are created by **commas**, not parentheses: \`t = 1, 2\` is a tuple and a one-element tuple needs a trailing comma: \`(1,)\`. They are ideal for returning several values (\`return lo, hi\`), for dict keys like \`(x, y)\` coordinates, and for records whose shape is fixed. For named fields, use \`collections.namedtuple\`, \`typing.NamedTuple\` or a dataclass (covered later).`,
    },
    {
      title: "Dicts: mapping keys to values",
      body: `Access with \`d[key]\` (raises \`KeyError\` if missing) or \`d.get(key, default)\`. Iterate with \`.items()\`; \`.keys()\`, \`.values()\` and \`.items()\` return live **views** that reflect later changes. Useful methods: \`setdefault\`, \`update\`, \`pop(key, default)\`, \`dict.fromkeys\`. Merge with \`a | b\` and update in place with \`a |= b\` (3.9+); on duplicate keys the right-hand side wins.

Changing a dict's size while iterating over it raises \`RuntimeError: dictionary changed size during iteration\`; iterate over \`list(d)\` instead.`,
      code: {
        language: "python",
        code: `stock = {"apple": 3, "pear": 0}
stock["kiwi"] = 5
print(stock.get("plum"), stock.get("plum", 0))   # None 0
print(stock | {"pear": 2})   # {'apple': 3, 'pear': 2, 'kiwi': 5}`,
      },
    },
    {
      title: "Sets: uniqueness and set algebra",
      body: `\`{1, 2}\` is a set but \`{}\` is an **empty dict**; use \`set()\`. Operators: \`|\` union, \`&\` intersection, \`-\` difference, \`^\` symmetric difference, \`<=\` subset. Sets of strings print in an unpredictable order because string hashes are randomised per process (\`PYTHONHASHSEED\`), a defence against hash-flooding attacks. To de-duplicate while **keeping order**, use \`list(dict.fromkeys(items))\`.`,
      code: {
        language: "python",
        code: `a, b = {1, 2, 3}, {2, 3, 4}
print(a | b, a & b, a - b, a ^ b)   # {1, 2, 3, 4} {2, 3} {1} {1, 4}
print(list(dict.fromkeys([3, 1, 3, 2, 1])))   # [3, 1, 2]`,
      },
    },
    {
      title: "Shallow vs deep copies",
      body: `\`list(x)\`, \`x.copy()\`, \`x[:]\`, \`dict(d)\` and \`d.copy()\` make **shallow** copies: a new outer container whose elements are the *same* objects. Nested mutable values are still shared. \`copy.deepcopy\` recursively copies everything (and handles cycles), at a higher cost. Prefer designs where nested data is immutable, so shallow copies are enough.`,
    },
  ],

  syntax: {
    body: "Creating and querying each collection:",
    code: {
      language: "python",
      code: `items = [1, 2, 3]            # list
point = (3, 4)               # tuple
single = (42,)               # one-element tuple: the comma matters
user = {"name": "Ada", "age": 36}   # dict
tags = {"py", "web"}         # set
empty_set = set()            # {} would be an empty dict

items[0]; items[-1]; items[1:]       # index and slice
user["name"]; user.get("email")      # KeyError vs None
"py" in tags                         # O(1) membership
for key, value in user.items(): ...  # iterate pairs`,
    },
  },

  examples: [
    {
      id: "list-ops",
      title: "Everyday list operations",
      level: "basic",
      language: "python",
      code: `queue = ["ada", "bob"]
queue.append("cy")
queue.insert(0, "zed")
last = queue.pop()
first = queue.pop(0)
print(queue, last, first)
print(len(queue), "bob" in queue, queue.index("bob"))`,
      expectedOutput: `['ada', 'bob'] cy zed
2 True 1`,
      explanation: "`append` and `pop()` work at the end (O(1)); `insert(0, …)` and `pop(0)` shift every element (O(n)). For real queues prefer `collections.deque`, which has O(1) `appendleft`/`popleft`.",
    },
    {
      id: "dict-counting",
      title: "Counting with a dict",
      level: "basic",
      language: "python",
      code: `counts = {}
for word in "the cat the hat the end".split():
    counts[word] = counts.get(word, 0) + 1
print(counts)

for word, n in counts.items():
    if n > 1:
        print(f"{word!r} appears {n} times")`,
      expectedOutput: `{'the': 3, 'cat': 1, 'hat': 1, 'end': 1}
'the' appears 3 times`,
      explanation: "`get(word, 0)` returns 0 for unseen words, avoiding `KeyError`. Dicts keep insertion order, so the output order matches the order words first appeared. The standard library's `collections.Counter` does this in one line (see the stdlib lesson).",
    },
    {
      id: "set-membership",
      title: "Sets for fast membership and comparison",
      level: "intermediate",
      language: "python",
      code: `required = {"read", "write"}
granted = {"read", "delete", "write", "admin"}
print(required <= granted)
print(sorted(granted - required))

blocked_ids = set(range(0, 1_000_000, 7))
requests = [14, 15, 700, 701]
print([r for r in requests if r in blocked_ids])`,
      expectedOutput: `True
['admin', 'delete']
[14, 700]`,
      explanation: "`<=` is a subset test. Differences are sorted before printing because set iteration order for strings is randomised per process. Membership in a set of ~143,000 ids is a hash lookup, not a scan, so filtering stays fast however large the blocklist grows.",
    },
    {
      id: "shallow-deep",
      title: "Shallow vs deep copy of nested data",
      level: "intermediate",
      language: "python",
      code: `import copy

original = {"tags": ["a"], "n": 1}
shallow = original.copy()
deep = copy.deepcopy(original)

original["tags"].append("b")
original["n"] = 2
print(shallow)
print(deep)`,
      expectedOutput: `{'tags': ['a', 'b'], 'n': 1}
{'tags': ['a'], 'n': 1}`,
      explanation: "The shallow copy has its own top-level slots, so rebinding `original[\"n\"]` does not affect it, but its `tags` value is the same list object, so the append is visible. The deep copy duplicated the inner list too.",
    },
    {
      id: "group-orders",
      title: "Real-world: grouping and indexing records",
      level: "real-world",
      language: "python",
      code: `orders = [
    {"id": 101, "customer": "ada", "total": 30},
    {"id": 102, "customer": "bob", "total": 12},
    {"id": 103, "customer": "ada", "total": 8},
]

by_id = {o["id"]: o for o in orders}                 # index for O(1) lookup
by_customer: dict[str, list[int]] = {}
for o in orders:
    by_customer.setdefault(o["customer"], []).append(o["id"])

print(by_id[103]["total"])
print(by_customer)
print({c: len(ids) for c, ids in by_customer.items()})`,
      expectedOutput: `8
{'ada': [101, 103], 'bob': [102]}
{'ada': 2, 'bob': 1}`,
      explanation: "Building an index dict once turns repeated searches through a list (O(n) each) into O(1) lookups, a common optimisation when joining data from two API responses. `setdefault(key, [])` returns the existing list or inserts and returns a new one, so grouping fits in one line (`collections.defaultdict(list)` is the other idiom).",
    },
  ],

  visualization: {
    id: "dsa-hash-table",
    caption: "Python's dict and set are hash tables. Watch how a key's hash picks a bucket and how collisions are resolved. CPython uses open addressing with a perturbation-based probe sequence rather than chaining, but the core idea (hash → slot → compare keys) is the same.",
  },

  internals: `### list

A \`PyListObject\` holds a pointer to an array of \`PyObject*\` plus \`ob_size\` (length) and \`allocated\` (capacity). When full, \`append\` grows capacity by about 12.5% plus a constant, so the average cost per append is O(1). \`sys.getsizeof\` shows jumps at each reallocation.

### dict

Since 3.6 (guaranteed ordered since 3.7), CPython's dict has two arrays: a dense **entries** array of \`(hash, key, value)\` in insertion order, and a sparse **indices** table mapping hash slots to entry positions. This layout uses less memory and makes iteration fast. Lookups compute \`hash(key)\`, probe the indices table (open addressing with a perturbation scheme) and compare with \`is\` first, then \`==\`. The table resizes when it is two-thirds full. Deleted entries leave "dummy" markers until the next resize.

### Complexity summary

| Operation | list | dict / set |
|---|---|---|
| index / key lookup | O(1) | O(1) average |
| \`x in c\` | O(n) | O(1) average |
| append / add | O(1) amortised | O(1) average |
| insert/delete at front | O(n) | n/a |
| sort | O(n log n) | n/a |

Worst-case hash-table operations are O(n) if many keys collide, which is why string hashing is randomised (SipHash with a per-process seed).`,

  mistakes: [
    {
      title: "Membership tests on a large list inside a loop",
      explanation: "`x in list` is a linear scan. Inside another loop it becomes O(n·m). Convert the lookup collection to a set once.",
      wrong: { language: "python", code: `banned = load_banned_ids()   # list of 50,000 ids\nclean = [u for u in users if u.id not in banned]   # scans 50,000 per user` },
      right: { language: "python", code: `banned = set(load_banned_ids())\nclean = [u for u in users if u.id not in banned]   # hash lookup per user` },
    },
    {
      title: "Writing `{}` for an empty set",
      explanation: "`{}` is an empty dict. Calling `.add` on it raises `AttributeError: 'dict' object has no attribute 'add'`.",
      wrong: { language: "python", code: `seen = {}\nseen.add(1)` },
      right: { language: "python", code: `seen = set()\nseen.add(1)` },
    },
    {
      title: "Assigning the result of `list.sort()`",
      explanation: "In-place methods (`sort`, `reverse`, `append`) return `None` to signal mutation. Use `sorted()` to get a new list.",
      wrong: { language: "python", code: `top = scores.sort(reverse=True)[:3]   # TypeError: 'NoneType' object is not subscriptable` },
      right: { language: "python", code: `top = sorted(scores, reverse=True)[:3]` },
    },
    {
      title: "Mutating a dict while iterating it",
      explanation: "Adding or removing keys during iteration raises `RuntimeError`. Iterate over a snapshot of the keys, or build a new dict with a comprehension.",
      wrong: { language: "python", code: `for k in prices:\n    if prices[k] == 0:\n        del prices[k]` },
      right: { language: "python", code: `prices = {k: v for k, v in prices.items() if v != 0}` },
    },
  ],

  bestPractices: [
    "Choose by access pattern: list for ordered sequences, dict for lookup by key, set for membership and uniqueness, tuple for fixed records.",
    "Build an index dict or set once when you need repeated lookups.",
    "Use `dict.get`, `setdefault` or `collections.defaultdict` instead of check-then-insert patterns.",
    "Prefer `sorted(iterable, key=...)` over manual sorting logic; it is stable and fast.",
    "Avoid deep copies by keeping nested data immutable where practical.",
  ],

  interview: [
    {
      question: "How does a Python dict achieve O(1) average lookup?",
      answer: "It is a hash table. The key's hash selects a slot in an index table (open addressing with perturbed probing); the slot points to an entry storing hash, key and value. Lookups compare stored hashes, then identity, then equality. The table resizes to keep load below 2/3, keeping probe sequences short. Worst case is O(n) with many collisions.",
      level: "intermediate",
    },
    {
      question: "Are dicts ordered?",
      answer: "Yes, since Python 3.7 the language guarantees insertion order (it was a CPython 3.6 implementation detail). Updating an existing key's value keeps its position; deleting and reinserting moves it to the end. Sets are *not* ordered.",
      level: "beginner",
    },
    {
      question: "When would you use a tuple instead of a list?",
      answer: "When the collection has a fixed size and each position has meaning (a record), when it must be hashable (dict key, set member), or to signal that it must not change. Tuples are also slightly cheaper to create. For named fields, use NamedTuple or a dataclass.",
      level: "beginner",
    },
    {
      question: "What is the difference between a shallow and a deep copy?",
      answer: "A shallow copy creates a new container holding references to the same element objects; nested mutable elements remain shared. A deep copy (`copy.deepcopy`) recursively copies elements, using a memo dict to handle shared references and cycles.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "self-check",
      id: "dedupe-ordered",
      title: "De-duplicate case-insensitively, keeping order",
      difficulty: "easy",
      language: "python",
      prompt: "Write `unique_emails(emails: list[str]) -> list[str]` that removes duplicates while keeping the **first** occurrence's original spelling and the original order. Two emails are duplicates if they are equal after `strip()` and `casefold()`.",
      requirements: ["Use a set to remember normalised values", "Single pass over the input (O(n))", "Return a new list; do not modify the input"],
      input: "unique_emails([\"Ada@x.io\", \"bob@x.io\", \" ada@X.io\", \"BOB@x.io\", \"cy@x.io\"])",
      expectedOutput: "['Ada@x.io', 'bob@x.io', 'cy@x.io']",
      hints: [
        "Normalise each email into a key before checking membership.",
        "Append the original (stripped) string when the key is new and add the key to the set.",
      ],
      checklist: [
        "Sample input returns `['Ada@x.io', 'bob@x.io', 'cy@x.io']`",
        "`unique_emails([])` returns `[]`",
        "The input list is unchanged afterwards",
        "Uses `in` on a set, not on the result list",
      ],
      solution: `def unique_emails(emails: list[str]) -> list[str]:
    seen: set[str] = set()
    result: list[str] = []
    for email in emails:
        cleaned = email.strip()
        key = cleaned.casefold()
        if key not in seen:
            seen.add(key)
            result.append(cleaned)
    return result


print(unique_emails(["Ada@x.io", "bob@x.io", " ada@X.io", "BOB@x.io", "cy@x.io"]))
# ['Ada@x.io', 'bob@x.io', 'cy@x.io']`,
      explanation: "The set gives O(1) membership checks, so the function is linear. The result list preserves order. Checking `key in result` instead would be O(n²) and would compare the wrong (unnormalised) values.",
    },
    {
      kind: "self-check",
      id: "inventory-diff",
      title: "Diff two inventories",
      difficulty: "medium",
      language: "python",
      prompt: "Write `diff_inventory(old: dict[str, int], new: dict[str, int]) -> dict[str, list]` returning a dict with keys `added` (sorted SKUs only in `new`), `removed` (sorted SKUs only in `old`) and `changed` (sorted list of `(sku, old_qty, new_qty)` tuples for SKUs in both whose quantity changed).",
      requirements: ["Use set operations on dict key views", "Sort every output list", "Do not mutate the inputs"],
      input: "diff_inventory({\"a\": 1, \"b\": 2, \"c\": 3}, {\"b\": 2, \"c\": 5, \"d\": 1})",
      expectedOutput: "{'added': ['d'], 'removed': ['a'], 'changed': [('c', 3, 5)]}",
      hints: [
        "Dict key views support set operators directly: `new.keys() - old.keys()`.",
        "For changed items, iterate over `old.keys() & new.keys()` and compare values.",
      ],
      checklist: [
        "Sample input returns `{'added': ['d'], 'removed': ['a'], 'changed': [('c', 3, 5)]}`",
        "Identical inputs return `{'added': [], 'removed': [], 'changed': []}`",
        "Inputs are not modified",
        "Key views and set operators are used rather than nested loops",
      ],
      solution: `def diff_inventory(old: dict[str, int], new: dict[str, int]) -> dict[str, list]:
    added = sorted(new.keys() - old.keys())
    removed = sorted(old.keys() - new.keys())
    changed = sorted(
        (sku, old[sku], new[sku])
        for sku in old.keys() & new.keys()
        if old[sku] != new[sku]
    )
    return {"added": added, "removed": removed, "changed": changed}


print(diff_inventory({"a": 1, "b": 2, "c": 3}, {"b": 2, "c": 5, "d": 1}))
# {'added': ['d'], 'removed': ['a'], 'changed': [('c', 3, 5)]}`,
      explanation: "`dict.keys()` returns a set-like view, so `-` and `&` work without building sets manually. Sorting tuples sorts by SKU first. The whole diff is O(n log n) because of sorting, and O(n) without it.",
    },
  ],

  quiz: [
    {
      id: "q-empty-braces",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is `type({})`?",
      options: ["set", "dict", "tuple", "frozenset"],
      answer: 1,
      explanation: "Empty braces create an empty dict; use `set()` for an empty set.",
    },
    {
      id: "q-sort-none",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "Why does `ranked = scores.sort()` leave `ranked` as `None`?",
      options: ["`sort` failed silently", "`sort` sorts in place and returns `None`", "`scores` was empty", "Lists cannot be sorted in Python 3.13"],
      answer: 1,
      explanation: "In-place methods return `None`. Use `sorted(scores)` for a new list.",
    },
    {
      id: "q-complexity",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which operations are O(1) on average? (Select all that apply)",
      options: ["`x in some_set`", "`some_list.pop(0)`", "`some_dict[key]`", "`some_list.append(x)`", "`x in some_list`"],
      answers: [0, 2, 3],
      explanation: "Set membership and dict lookup are hash-based; list append is amortised O(1). `pop(0)` shifts all elements and `in` on a list scans it.",
    },
    {
      id: "q-merge",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does `print({\"a\": 1, \"b\": 2} | {\"a\": 9, \"c\": 3})` print?",
      options: ["{'a': 1, 'b': 2, 'c': 3}", "{'a': 9, 'b': 2, 'c': 3}", "{'b': 2, 'a': 9, 'c': 3}", "TypeError"],
      answer: 1,
      explanation: "The right operand wins for duplicate keys, but the key keeps its original position from the left dict.",
    },
    {
      id: "q-tuple-literal",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`(5)` is a tuple containing one element.",
      answer: false,
      explanation: "Parentheses alone just group; `(5)` is the int 5. A one-element tuple needs a trailing comma: `(5,)`.",
    },
  ],

  recap: [
    "list: ordered, mutable dynamic array; tuple: ordered, immutable; dict: key → value hash table in insertion order; set: unique, unordered hash set.",
    "Membership and lookup are O(1) on average for dict/set and O(n) for lists.",
    "Only hashable (effectively immutable) objects can be dict keys or set members.",
    "`sort()` mutates and returns None; `sorted()` returns a new list.",
    "Shallow copies share nested objects; `copy.deepcopy` does not.",
  ],

  flashcards: [
    { id: "fc-dict-order", kind: "definition", front: "Since which version are dicts guaranteed ordered?", back: "Python 3.7 (insertion order)." },
    { id: "fc-empty-set", kind: "syntax", front: "How do you create an empty set?", back: "`set()`. `{}` is an empty dict." },
    { id: "fc-ordered-dedupe", kind: "syntax", front: "De-duplicate a list keeping order", back: "`list(dict.fromkeys(items))`" },
    { id: "fc-shallow", kind: "concept", front: "What does `d.copy()` share with `d`?", back: "All value objects: nested lists/dicts are the same objects (shallow copy)." },
    { id: "fc-list-in", kind: "mistake", front: "Why is `if x in big_list` in a loop slow?", back: "Each check scans the list (O(n)). Convert to a set once for O(1) lookups." },
  ],

  references: [
    { label: "Python tutorial: Data structures", url: "https://docs.python.org/3/tutorial/datastructures.html" },
    { label: "Python docs: Mapping types (dict)", url: "https://docs.python.org/3/library/stdtypes.html#mapping-types-dict" },
    { label: "Python wiki: Time complexity", url: "https://wiki.python.org/moin/TimeComplexity" },
    { label: "Python docs: copy", url: "https://docs.python.org/3/library/copy.html" },
  ],
};

const comprehensionsAndUnpacking: Lesson = {
  slug: "comprehensions-and-unpacking",
  title: "Comprehensions, Generator Expressions and Unpacking",
  level: "beginner",
  minutes: 30,
  summary: "Transform and filter collections declaratively with comprehensions, stream data lazily with generator expressions, and destructure values with unpacking, enumerate, zip and sorted(key=...).",
  objectives: [
    "Write list, dict and set comprehensions with filters and nested loops",
    "Choose a generator expression when a full list is unnecessary",
    "Use tuple unpacking, star-unpacking and dict/list unpacking in literals",
    "Use enumerate, zip and sorted/min/max with key functions idiomatically",
  ],
  keyConcepts: ["List comprehension", "Dict and set comprehension", "Generator expression", "Iterable unpacking", "Star expressions", "enumerate", "zip", "Key functions"],

  what: `A **comprehension** builds a new collection from an iterable in a single expression:

\`\`\`python
[expression for item in iterable if condition]
\`\`\`

There are list (\`[...]\`), set (\`{...}\`) and dict (\`{k: v ...}\`) comprehensions. With parentheses you get a **generator expression**, which produces values lazily, one at a time, instead of building a collection.

**Unpacking** assigns the items of an iterable to several names at once (\`x, y = point\`), optionally collecting "the rest" with a star (\`first, *rest = items\`). The same star syntax spreads iterables and mappings into literals and calls (\`[*a, *b]\`, \`{**defaults, **overrides}\`, \`f(*args, **kwargs)\`).`,

  why: `Comprehensions replace the common "create empty list, loop, maybe append" pattern with a single expression that states *what* you want. They are shorter, harder to get wrong (no forgotten \`append\`), and usually faster because the loop runs with specialised bytecode.

Generator expressions matter when data is big: \`sum(x * x for x in huge_file_rows)\` processes millions of rows with constant memory, while a list comprehension would materialise them all.

Unpacking, \`enumerate\` and \`zip\` remove index bookkeeping (\`for i in range(len(xs))\`), the source of countless off-by-one errors.`,

  how: `A list comprehension compiles to a loop that calls \`LIST_APPEND\` for each produced item. Since **Python 3.12 (PEP 709)**, comprehensions are *inlined* into the enclosing function instead of creating a hidden nested function, making them faster, while still keeping the loop variable private: after \`[x for x in range(3)]\`, an outer \`x\` keeps its previous value.

A generator expression creates a **generator object** whose code runs only when you iterate it. Each \`next()\` resumes the loop until the next value is produced. A generator can be consumed **once**.

Unpacking calls \`iter()\` on the right-hand side and pulls exactly as many items as there are targets; too many or too few raises \`ValueError\`. A starred target collects any remaining items into a **list**.`,

  subtopics: [
    {
      title: "List, set and dict comprehensions",
      body: `Order of clauses matches the equivalent nested loops, read left to right: \`[cell for row in grid for cell in row]\` is \`for row in grid: for cell in row: append(cell)\`. A trailing \`if\` filters; a conditional *expression* (\`a if cond else b\`) at the front transforms every item.

Keep comprehensions to one or two clauses. When you need multiple statements, exception handling or side effects, write a normal \`for\` loop: comprehensions are for building values, not for running actions.`,
      code: {
        language: "python",
        code: `print([n * n for n in range(6) if n % 2 == 0])       # [0, 4, 16]
print(["even" if n % 2 == 0 else "odd" for n in range(3)])  # ['even', 'odd', 'even']
print({w: len(w) for w in ["ab", "abc"]})            # {'ab': 2, 'abc': 3}
matrix = [[1, 2, 3], [4, 5, 6]]
print([cell for row in matrix for cell in row])      # [1, 2, 3, 4, 5, 6]`,
      },
    },
    {
      title: "Generator expressions: lazy pipelines",
      body: `Parentheses create a generator. When it is the only argument to a function, you can drop the extra parentheses: \`sum(x * x for x in nums)\`. Functions like \`sum\`, \`any\`, \`all\`, \`min\`, \`max\`, \`"".join\` and \`sorted\` accept any iterable. \`any\`/\`all\` short-circuit, so with a generator they stop pulling values as soon as the answer is known.

A generator is exhausted after one pass; iterating it again yields nothing. Generators are covered in depth in the Iterators and Generators lesson.`,
      code: {
        language: "python",
        code: `gen = (n * 2 for n in range(3))
print(list(gen), list(gen))   # [0, 2, 4] []: exhausted after one pass
print(any(n > 1_000 for n in range(10**9)))   # True, stops at 1001`,
      },
    },
    {
      title: "Unpacking and star expressions",
      body: `Unpacking works anywhere a name is bound: assignments, \`for\` targets, and nested patterns: \`for name, (lat, lon) in places\`. \`*rest\` collects leftovers into a list, and \`_\` is the conventional name for values you ignore.

In literals and calls, \`*\` spreads any iterable and \`**\` spreads a mapping: \`{**defaults, **user_settings}\` merges dicts with later keys winning.`,
      code: {
        language: "python",
        code: `first, *rest = [1, 2, 3, 4]
head, *_, tail = "python"
print(first, rest, head, tail)            # 1 [2, 3, 4] p n
print([*range(3), *"ab"])                 # [0, 1, 2, 'a', 'b']
print({**{"a": 1}, **{"a": 2, "b": 3}})   # {'a': 2, 'b': 3}`,
      },
    },
    {
      title: "enumerate, zip and key functions",
      body: `\`enumerate(xs, start=1)\` yields \`(index, item)\` pairs. \`zip(a, b)\` yields tuples until the **shortest** input is exhausted; pass \`strict=True\` (3.10+) to raise \`ValueError\` when lengths differ, which catches silent data loss. \`zip(*rows)\` transposes.

\`sorted\`, \`min\`, \`max\` take a \`key\` function computed once per element. Return a tuple to sort by several fields; negate numbers for descending order on one field: \`key=lambda p: (-p.age, p.name)\`. \`operator.itemgetter\` and \`attrgetter\` are fast alternatives to lambdas.`,
      code: {
        language: "python",
        code: `people = [("ada", 36), ("bob", 25), ("cy", 36)]
print(sorted(people, key=lambda p: (-p[1], p[0])))
# [('ada', 36), ('cy', 36), ('bob', 25)]
for i, (name, age) in enumerate(people, start=1):
    print(i, name, age)`,
      },
    },
  ],

  syntax: {
    body: "The four comprehension forms and the unpacking forms side by side:",
    code: {
      language: "python",
      code: `[expr for x in it if cond]          # list
{expr for x in it if cond}          # set
{k: v for x in it if cond}          # dict
(expr for x in it if cond)          # generator expression (lazy)

a, b = b, a                          # swap
x, *middle, y = values               # star target collects a list
for i, item in enumerate(items): ... # index + item
for a, b in zip(xs, ys, strict=True): ...
merged = {**defaults, **overrides}   # dict spread
combined = [*xs, *ys]                # iterable spread`,
    },
  },

  examples: [
    {
      id: "loop-to-comprehension",
      title: "From loop to comprehension",
      level: "basic",
      language: "python",
      code: `prices = [12.5, 3.0, 20.0, 7.25]

cheap = []
for p in prices:
    if p < 10:
        cheap.append(p * 1.2)
print(cheap)

print([p * 1.2 for p in prices if p < 10])`,
      expectedOutput: `[3.5999999999999996, 8.7]
[3.5999999999999996, 8.7]`,
      explanation: "Both produce the same list; the comprehension states the intent in one line. Note the float representation error (`3.0 * 1.2`): rounding belongs in formatting (`f\"{x:.2f}\"`) or in `Decimal` arithmetic, as covered in the previous lesson.",
    },
    {
      id: "dict-set-comp",
      title: "Dict and set comprehensions",
      level: "basic",
      language: "python",
      code: `words = ["Apple", "banana", "avocado", "Cherry", "apple"]
by_initial = {w[0].lower() for w in words}
lengths = {w.lower(): len(w) for w in words}
print(sorted(by_initial))
print(lengths)`,
      expectedOutput: `['a', 'b', 'c']
{'apple': 5, 'banana': 6, 'avocado': 7, 'cherry': 6}`,
      explanation: "The set comprehension removes duplicate initials (sorted for stable output). In the dict comprehension, the duplicate key `'apple'` is assigned twice; the later value wins, but the key keeps its original position.",
    },
    {
      id: "zip-strict",
      title: "Pairing data with zip and enumerate",
      level: "intermediate",
      language: "python",
      code: `names = ["ada", "bob", "cy"]
scores = [91, 78]

print(list(zip(names, scores)))
try:
    list(zip(names, scores, strict=True))
except ValueError as exc:
    print("ValueError:", exc)

for rank, (name, score) in enumerate(zip(names, scores), start=1):
    print(f"{rank}. {name} {score}")`,
      expectedOutput: `[('ada', 91), ('bob', 78)]
ValueError: zip() argument 2 is shorter than argument 1
1. ada 91
2. bob 78`,
      explanation: "Plain `zip` silently drops `'cy'` because `scores` is shorter. `strict=True` turns that silent data loss into an error, which is what you want when the lists are supposed to be aligned (for example, columns parsed from a CSV row). Nested unpacking in the `for` target pulls apart `(rank, (name, score))`.",
    },
    {
      id: "star-unpack",
      title: "Star-unpacking and transposing",
      level: "intermediate",
      language: "python",
      code: `header, *rows = [
    ("name", "age"),
    ("ada", 36),
    ("bob", 25),
]
print(header)
names, ages = zip(*rows)
print(names, ages)
print(dict(zip(header, rows[0])))
print(sum(ages) / len(ages))`,
      expectedOutput: `('name', 'age')
('ada', 'bob') (36, 25)
{'name': 'ada', 'age': 36}
30.5`,
      explanation: "`header, *rows = ...` separates the first row from the rest. `zip(*rows)` passes each row as a separate argument, so zip pairs up the first elements, then the second elements: a transpose. `dict(zip(keys, values))` is the idiomatic way to build a record from a header row.",
    },
    {
      id: "report-pipeline",
      title: "Real-world: a lazy log-summary pipeline",
      level: "real-world",
      language: "python",
      code: `log_lines = [
    "2026-12-08T10:00:01 INFO  /api/users 200 35ms",
    "2026-12-08T10:00:02 ERROR /api/orders 500 120ms",
    "2026-12-08T10:00:03 INFO  /api/orders 200 48ms",
    "2026-12-08T10:00:04 WARN  /api/users 429 2ms",
]

records = (line.split() for line in log_lines)            # lazy
parsed = (
    {"path": path, "status": int(status), "ms": int(ms.removesuffix("ms"))}
    for _ts, _level, path, status, ms in records
)
ok = [r for r in parsed if r["status"] < 400]

print(len(ok), max(ok, key=lambda r: r["ms"])["path"])
print(sorted({r["path"] for r in ok}))
print(sum(r["ms"] for r in ok) / len(ok))`,
      expectedOutput: `2 /api/orders
['/api/orders', '/api/users']
41.5`,
      explanation: "Each stage is a generator expression, so in a real script reading a multi-gigabyte log file line by line, only one line is in memory at a time until the final list. Unpacking in the `for` target documents the line format and fails loudly (ValueError) if a line has the wrong number of fields. The set of paths is sorted before printing because string hashing is randomised per process, so raw set order can differ between runs.",
    },
  ],

  internals: `### Comprehension scope and inlining

Before 3.12, \`[x for x in data]\` compiled into a hidden function called immediately with \`iter(data)\`. Since **PEP 709 (3.12)**, list, dict and set comprehensions are inlined into the surrounding code using \`LOAD_FAST_AND_CLEAR\` to save and restore any outer variable with the same name, which keeps the iteration variable isolated while removing a function call (up to ~2x faster for small comprehensions). Generator expressions are still separate code objects, because they must be able to suspend.

### The first iterable is evaluated eagerly

In \`(f(x) for x in source())\`, \`source()\` is called immediately when the generator expression is created; only the loop body is lazy. This gives early errors for bad input but surprises people who expect everything to be deferred.

### Unpacking bytecode

\`a, b = pair\` compiles to \`UNPACK_SEQUENCE 2\`, which has a fast path for tuples and lists of the exact length. \`first, *rest = items\` compiles to \`UNPACK_EX\`, which always builds a new list for the starred part.`,

  mistakes: [
    {
      title: "Using a comprehension for side effects",
      explanation: "A comprehension builds a list you then throw away. Use a plain loop for actions such as printing, sending emails or writing to a database.",
      wrong: { language: "python", code: `[send_email(u) for u in users]   # builds a useless list of None` },
      right: { language: "python", code: `for user in users:\n    send_email(user)` },
    },
    {
      title: "Reusing an exhausted generator",
      explanation: "A generator produces its values once. The second pass sees nothing, often silently producing zeros or empty results.",
      wrong: { language: "python", code: `squares = (n * n for n in range(4))\nprint(sum(squares))   # 14\nprint(max(squares))   # ValueError: max() iterable argument is empty` },
      right: { language: "python", code: `squares = [n * n for n in range(4)]   # materialise when you need two passes\nprint(sum(squares), max(squares))      # 14 9` },
    },
    {
      title: "Unreadable nested comprehensions",
      explanation: "Three loops and two conditions in one line are hard to review. Split into helper functions or a loop with clear names.",
      wrong: { language: "python", code: `pairs = [(a, b) for a in xs if a for b in ys if b and a != b and (a + b) % 3 == 0]` },
      right: { language: "python", code: `def compatible(a, b):\n    return a != b and (a + b) % 3 == 0\n\npairs = [(a, b) for a in xs for b in ys if a and b and compatible(a, b)]` },
    },
    {
      title: "Assuming zip checks lengths",
      explanation: "`zip` stops at the shortest input without warning. Use `strict=True` when inputs must align.",
    },
  ],

  bestPractices: [
    "Use comprehensions to build collections; use `for` loops to perform actions.",
    "Pass generator expressions to `sum`, `any`, `all`, `min`, `max` and `join` instead of building intermediate lists.",
    "Prefer `enumerate` and `zip(..., strict=True)` over manual index arithmetic.",
    "Use descriptive names in comprehensions (`order for order in orders`), not single letters, unless the meaning is obvious.",
    "Sort by multiple fields with a tuple key, and use `operator.itemgetter`/`attrgetter` for simple keys.",
  ],

  interview: [
    {
      question: "What is the difference between a list comprehension and a generator expression?",
      answer: "A list comprehension evaluates eagerly and stores all results in memory. A generator expression returns a lazy iterator that produces one value per `next()` call, using constant memory, and can be consumed only once. Choose the generator when you iterate once, especially over large or infinite data.",
      level: "beginner",
    },
    {
      question: "Does the loop variable of a comprehension leak into the enclosing scope?",
      answer: "Not in Python 3. Comprehensions have their own scope for the iteration variable. In Python 2 list comprehensions did leak. Since 3.12 comprehensions are inlined for speed but still restore the outer variable. Note that the walrus operator `:=` inside a comprehension *does* bind in the enclosing scope, by design.",
      level: "intermediate",
    },
    {
      question: "How do you merge two dicts, and what happens with duplicate keys?",
      answer: "`a | b` (3.9+) or `{**a, **b}` create a new dict; `a |= b` or `a.update(b)` modify `a` in place. For duplicate keys the right-hand value wins, while the key keeps its position from the left operand.",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "self-check",
      id: "word-lengths",
      title: "Comprehension drills",
      difficulty: "easy",
      language: "python",
      prompt: `Given \`text = "the quick brown fox jumps over the lazy dog"\`, write one comprehension or generator expression for each:

1. A list of words longer than 4 letters.
2. A dict mapping each distinct word to its length.
3. The total number of letters (no spaces) using a generator expression.
4. A set of the distinct first letters.`,
      requirements: ["Each answer is a single expression", "No explicit `for` statements or `.append`", "Use a generator expression for the total"],
      hints: ["Start from `words = text.split()`.", "`sum(len(w) for w in words)` counts letters."],
      checklist: [
        "1 → `['quick', 'brown', 'jumps']`",
        "2 → `{'the': 3, 'quick': 5, 'brown': 5, 'fox': 3, 'jumps': 5, 'over': 4, 'lazy': 4, 'dog': 3}`",
        "3 → `35`",
        "4 → a set equal to `{'t', 'q', 'b', 'f', 'j', 'o', 'l', 'd'}` (print `sorted(...)` to compare: `['b', 'd', 'f', 'j', 'l', 'o', 'q', 't']`)",
      ],
      solution: `text = "the quick brown fox jumps over the lazy dog"
words = text.split()

long_words = [w for w in words if len(w) > 4]
lengths = {w: len(w) for w in words}
total_letters = sum(len(w) for w in words)
initials = {w[0] for w in words}

print(long_words)        # ['quick', 'brown', 'jumps']
print(lengths)
print(total_letters)     # 35
print(sorted(initials))  # ['b', 'd', 'f', 'j', 'l', 'o', 'q', 't']`,
      explanation: "The dict comprehension silently de-duplicates `the`, keeping its first position. The generator expression avoids building a list just to sum it. Sets print in arbitrary order, so sort them when comparing output.",
    },
    {
      kind: "self-check",
      id: "leaderboard",
      title: "Build a leaderboard",
      difficulty: "medium",
      language: "python",
      prompt: "Write `leaderboard(names, scores, top=3)` that pairs names with scores (lengths must match), sorts by score descending and then name ascending, and returns a list of strings like `\"1. ada (91)\"` for the top entries.",
      requirements: ["Use `zip(..., strict=True)`", "Sort with a tuple key", "Use `enumerate(..., start=1)` and an f-string"],
      input: "leaderboard([\"cy\", \"ada\", \"bob\", \"dan\"], [78, 91, 78, 60])",
      expectedOutput: "['1. ada (91)', '2. bob (78)', '3. cy (78)']",
      hints: ["The key for descending score and ascending name is `lambda p: (-p[1], p[0])`.", "Slice the sorted list with `[:top]` before enumerating."],
      checklist: [
        "Sample input returns `['1. ada (91)', '2. bob (78)', '3. cy (78)']`",
        "Ties are broken alphabetically (bob before cy)",
        "`leaderboard([\"a\"], [1, 2])` raises `ValueError`",
        "`leaderboard([], [])` returns `[]`",
      ],
      solution: `def leaderboard(names, scores, top=3):
    pairs = zip(names, scores, strict=True)
    ranked = sorted(pairs, key=lambda p: (-p[1], p[0]))[:top]
    return [f"{i}. {name} ({score})" for i, (name, score) in enumerate(ranked, start=1)]


print(leaderboard(["cy", "ada", "bob", "dan"], [78, 91, 78, 60]))
# ['1. ada (91)', '2. bob (78)', '3. cy (78)']`,
      explanation: "`strict=True` raises as soon as zip notices the length mismatch (when `sorted` consumes it). Negating the score gives descending order while the name sorts ascending within ties, all in one stable sort.",
    },
  ],

  quiz: [
    {
      id: "q-comp-output",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does `[x * 2 for x in range(5) if x % 2]` evaluate to?",
      options: ["[0, 4, 8]", "[2, 6]", "[1, 3]", "[2, 6, 10]"],
      answer: 1,
      explanation: "`x % 2` is truthy for odd x (1 and 3), which are doubled to 2 and 6.",
    },
    {
      id: "q-star",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "After `a, *b, c = (1, 2)`, what is `b`?",
      options: ["()", "[]", "None", "ValueError is raised"],
      answer: 1,
      explanation: "`a` gets 1, `c` gets 2, and the starred target collects the remaining zero items into an empty **list**.",
    },
    {
      id: "q-gen-twice",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`evens = (n for n in data if n % 2 == 0)`; `print(len(list(evens)), sum(evens))` prints `3 0` for data with three even numbers summing to 12. Why?",
      options: ["sum ignores generators", "The generator was exhausted by `list()`", "`len` mutates the data", "Generators only yield the first value"],
      answer: 1,
      explanation: "`list(evens)` consumed every value; `sum` then sees an empty iterator. Use a list if you need multiple passes.",
    },
    {
      id: "q-zip-text",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which keyword argument makes `zip` raise `ValueError` when the inputs have different lengths? (format: name=value)",
      accepted: ["strict=True", "strict = True"],
      explanation: "`zip(a, b, strict=True)` (Python 3.10+) raises instead of silently truncating.",
    },
    {
      id: "q-comp-scope",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "After `x = 10; squares = [x * x for x in range(3)]`, `x` is still 10.",
      answer: true,
      explanation: "The comprehension's loop variable does not leak into the enclosing scope in Python 3.",
    },
  ],

  recap: [
    "Comprehensions build lists, sets and dicts declaratively: `[expr for x in it if cond]`.",
    "Generator expressions are lazy and single-use; feed them to `sum`, `any`, `all`, `max`, `join`.",
    "Unpacking binds several names at once; `*rest` collects leftovers into a list; `*`/`**` spread into literals and calls.",
    "`enumerate` replaces index counters; `zip(strict=True)` pairs aligned data safely; `zip(*rows)` transposes.",
    "Use comprehensions for values, loops for side effects, and keep them short.",
  ],

  flashcards: [
    { id: "fc-genexp", kind: "definition", front: "What does `(x * x for x in xs)` create?", back: "A generator object: a lazy, single-use iterator." },
    { id: "fc-star", kind: "syntax", front: "Split the first item from the rest", back: "`first, *rest = items` (`rest` is a list)." },
    { id: "fc-transpose", kind: "syntax", front: "Transpose a list of rows", back: "`list(zip(*rows))`" },
    { id: "fc-sidefx", kind: "mistake", front: "Why not `[print(x) for x in xs]`?", back: "It builds a throwaway list of None. Use a `for` loop for side effects." },
    { id: "fc-sortkey", kind: "concept", front: "Sort by score descending, then name ascending", back: "`sorted(rows, key=lambda r: (-r.score, r.name))`" },
  ],

  references: [
    { label: "Python tutorial: List comprehensions", url: "https://docs.python.org/3/tutorial/datastructures.html#list-comprehensions" },
    { label: "Python docs: Built-in functions (enumerate, zip, sorted)", url: "https://docs.python.org/3/library/functions.html" },
    { label: "PEP 709: Inlined comprehensions", url: "https://peps.python.org/pep-0709/" },
    { label: "Python docs: Sorting HOW TO", url: "https://docs.python.org/3/howto/sorting.html" },
  ],
};

const coreDataTypes: Module = {
  slug: "core-data-types",
  title: "Core Data Types: Numbers, Text and Collections",
  level: "beginner",
  introduction: `This module covers the values you will manipulate in every program: numbers (and their precision traps), strings and f-strings, bytes and encodings, and the four core collections. It finishes with comprehensions and unpacking, the idioms that make Python code short and expressive. Throughout, you will learn the performance characteristics behind each type so you can choose the right one.`,
  objectives: [
    "Perform numeric calculations correctly, including floor division, rounding and exact decimal arithmetic",
    "Manipulate and format text with slicing, string methods and f-strings",
    "Choose between list, tuple, dict and set based on behaviour and complexity",
    "Write comprehensions, generator expressions and unpacking idiomatically",
  ],
  lessons: [numbersAndStrings, collections, comprehensionsAndUnpacking],
  quiz: [
    {
      id: "m2-money",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "An invoicing service sums prices received as JSON strings like `\"19.99\"`. Which approach avoids rounding drift?",
      options: ["`float(price)` and `round()` at the end", "`Decimal(price)` and `quantize` per line", "`int(price)`", "`Decimal(float(price))`"],
      answer: 1,
      optionNotes: ["Floats accumulate binary representation error.", null, "Truncates the cents.", "Converting via float first imports the binary error into the Decimal."],
      explanation: "Decimal constructed from the original string is exact in base 10; `quantize` applies an explicit rounding rule.",
    },
    {
      id: "m2-lookup",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A loop checks `if sku in discontinued` for 200,000 orders, where `discontinued` is a list of 20,000 SKUs. What is the simplest big speed-up?",
      options: ["Sort the list first", "Convert `discontinued` to a set once", "Use a tuple instead of a list", "Use a while loop"],
      answer: 1,
      explanation: "Set membership is O(1) on average versus O(n) for lists, turning ~4 billion comparisons into ~200,000 hash lookups.",
    },
    {
      id: "m2-fstring",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does `f\"{7 / 4:.1f}|{7 // 4}|{'x':>3}\"` produce?",
      options: ["`1.8|1|  x`", "`1.75|1|x  `", "`1.7|1.75|  x`", "`1.8|2|  x`"],
      answer: 0,
      explanation: "7 / 4 = 1.75 formatted to one decimal is `1.8` (1.75 is exactly representable and rounds half to even → 1.8). `7 // 4` is 1. `>3` right-aligns `x` in 3 characters.",
    },
    {
      id: "m2-copy",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`b = a.copy()` on a list of lists produces a fully independent structure.",
      answer: false,
      explanation: "`.copy()` is shallow: the inner lists are shared. Use `copy.deepcopy` or copy each inner list.",
    },
    {
      id: "m2-unpack",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which expressions produce `{'a': 1, 'b': 3}`? (Select all that apply)",
      options: ["`{'a': 1, 'b': 2} | {'b': 3}`", "`{**{'a': 1, 'b': 2}, **{'b': 3}}`", "`dict(zip('ab', [1, 3]))`", "`{'b': 3} | {'a': 1, 'b': 2}`"],
      answers: [0, 1, 2],
      explanation: "In merges the right-hand value wins, so the last option yields `{'b': 2, 'a': 1}`. `zip('ab', [1, 3])` pairs 'a'→1 and 'b'→3.",
    },
  ],
  assignment: {
    title: "Sales report from raw records",
    brief: "Write `report.py` that takes a list of raw sale records (dicts with string prices, as they would come from JSON) and prints a formatted report: totals per product, the best-selling product, unique customers, and a grand total, all computed with the idioms from this module.",
    requirements: [
      "Input: at least 8 records like `{\"customer\": \"ada\", \"product\": \"Keyboard\", \"qty\": 2, \"unit_price\": \"49.90\"}`",
      "Use `Decimal` for all money and `quantize` to cents",
      "Use a dict (grouping) for per-product totals and a set for unique customers",
      "Use at least one comprehension, one generator expression and one unpacking with `*`",
      "Print an aligned table with f-string format specs",
    ],
    acceptanceCriteria: [
      "Totals match a hand calculation to the cent",
      "No float is ever created from a price",
      "Products are listed in descending order of revenue, ties broken by name",
      "Running the script twice prints identical output (no set-ordering dependence)",
    ],
    stretchGoals: ["Read the records from a JSON file with `encoding=\"utf-8\"`", "Add a `--currency` option that changes the symbol in the output"],
  },
  summary: [
    "Python ints never overflow; floats are binary doubles; use Decimal for money and `isclose` for comparisons.",
    "Strings are immutable Unicode; format with f-strings; encode/decode explicitly at boundaries.",
    "Collections differ in order, mutability, uniqueness and lookup complexity: pick by access pattern.",
    "Comprehensions and generator expressions express transformations concisely; unpacking removes index bookkeeping.",
  ],
};

export default coreDataTypes;
