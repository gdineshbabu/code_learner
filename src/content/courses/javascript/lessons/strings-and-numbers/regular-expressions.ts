import type { Lesson } from "@/types/content";

const regularExpressions: Lesson = {
  slug: "regular-expressions",
  title: "Regular Expressions: Patterns, Flags, Groups and Safe Matching",
  level: "intermediate",
  minutes: 45,
  summary: "Write, read and debug regular expressions in JavaScript: syntax, flags, capture groups, lookarounds, the matching APIs, the lastIndex trap and catastrophic backtracking.",
  objectives: [
    "Create regular expressions with literals and the RegExp constructor, and escape user input safely",
    "Use character classes, quantifiers, anchors, groups, named groups and lookarounds",
    "Pick the right API: test, exec, match, matchAll, replace, split",
    "Explain the `g`/`y` lastIndex state and avoid the alternating true/false bug",
    "Recognise patterns prone to catastrophic backtracking (ReDoS)",
  ],
  keyConcepts: ["RegExp literal", "Flags", "Character class", "Quantifier", "Greedy vs lazy", "Capture group", "Named group", "Backreference", "Lookahead / lookbehind", "lastIndex", "Backtracking", "ReDoS"],

  what: `A **regular expression** (regex) is a small pattern language for describing sets of strings. In JavaScript, regexes are objects of type \`RegExp\`, written either as a literal (\`/\\d{3}/g\`) or with the constructor (\`new RegExp("\\\\d{3}", "g")\`).

You use them to **test** whether text matches (validation), **extract** parts of text (parsing logs, dates, URLs), **replace** text (formatting, sanitising), and **split** text on flexible separators. String methods such as \`match\`, \`matchAll\`, \`replace\`, \`replaceAll\`, \`split\` and \`search\` all accept regexes.`,

  why: `Text processing without regexes quickly turns into long chains of \`indexOf\` and \`slice\` calls that are hard to read and easy to get wrong. A well-written pattern expresses "an ISO date", "a hex colour" or "words separated by any whitespace" in one line.

Regexes are everywhere in production code: form validation, routing (\`/users/:id\` is compiled to a regex by many routers), log parsing, syntax highlighting, search-and-replace in build tools, and input sanitisation.

They also carry real risks. A badly constructed pattern can take **exponential time** on crafted input and freeze a Node.js server (a *ReDoS* attack), and a global regex reused across calls can return wrong answers because it is **stateful**. Understanding the engine avoids both.`,

  how: `JavaScript's regex engine is a **backtracking** engine (V8's is called Irregexp). The pattern is compiled into bytecode or native code. Matching tries to match the pattern at a starting position; at every choice point (an alternation \`a|b\`, a quantifier like \`*\` deciding how many times to repeat) it picks one option and remembers the others. If the rest of the pattern fails, it **backtracks** to the last choice point and tries the next option. If every option fails at that start position, it moves the start one character to the right and repeats.

By default quantifiers are **greedy**: they consume as much as possible and give characters back only when backtracking. Adding \`?\` makes them **lazy**: they consume as little as possible.

A \`RegExp\` object with the \`g\` (global) or \`y\` (sticky) flag keeps a \`lastIndex\` property. Methods like \`exec\` and \`test\` start searching at \`lastIndex\` and update it after each match, which is how you iterate through all matches, and also why reusing such a regex can produce surprising results.`,

  subtopics: [
    {
      title: "Creating regexes and escaping user input",
      body: `Use a **literal** (\`/ab+c/i\`) when the pattern is fixed: it is compiled once when the script is parsed and is easier to read because backslashes are not doubled. Use the **constructor** (\`new RegExp(source, flags)\`) when the pattern is built at runtime. Inside a string, every backslash must itself be escaped: \`new RegExp("\\\\d+")\`.

Never pass raw user input to \`new RegExp\`: a search box value like \`"a+("\` throws a \`SyntaxError\`, and characters like \`.\` or \`*\` change the meaning. Escape the special characters first. ES2025 adds \`RegExp.escape()\` (available in Node.js 24 and current browsers); for older targets use a small helper:

\`\`\`js
const escapeRegExp = (s) => s.replace(/[.*+?^\${}()|[\\]\\\\]/g, "\\\\$&");
\`\`\``,
    },
    {
      title: "Flags",
      body: `| Flag | Name | Effect |
|---|---|---|
| \`g\` | global | Find all matches; enables \`lastIndex\` iteration |
| \`i\` | ignoreCase | Case-insensitive matching |
| \`m\` | multiline | \`^\` and \`$\` match at the start/end of every **line** |
| \`s\` | dotAll | \`.\` also matches newline characters |
| \`u\` | unicode | Treat the pattern as code points; enables \`\\u{...}\` and \`\\p{...}\` |
| \`v\` | unicodeSets | ES2024 upgrade of \`u\`: set operations and string properties in classes |
| \`y\` | sticky | Match only exactly at \`lastIndex\` (used by tokenizers) |
| \`d\` | hasIndices | Results include \`indices\` with start/end of each group |

Always use \`u\` (or \`v\`) when your text can contain non-ASCII characters: without it, \`.\` matches half of a surrogate pair and \`\\p{L}\` (any letter) is a syntax error.`,
    },
    {
      title: "Character classes, quantifiers and anchors",
      body: `- **Classes**: \`[abc]\`, ranges \`[a-z0-9]\`, negation \`[^,]\`. Shorthands: \`\\d\` digit, \`\\w\` word character (\`[A-Za-z0-9_]\`, ASCII only!), \`\\s\` whitespace, and their negations \`\\D \\W \\S\`. \`.\` is any character except line terminators (unless \`s\`). With \`u\`, Unicode property escapes like \`\\p{L}\` (letters in any script) and \`\\p{Emoji}\` are available.
- **Quantifiers**: \`*\` (0+), \`+\` (1+), \`?\` (0 or 1), \`{n}\`, \`{n,}\`, \`{n,m}\`. Append \`?\` for the lazy version: \`.*?\`, \`+?\`.
- **Anchors and boundaries**: \`^\` start, \`$\` end, \`\\b\` word boundary. Validation patterns should almost always be anchored (\`/^\\d{5}$/\`), otherwise \`/\\d{5}/\` happily matches inside \`"abc123456"\`.`,
      code: {
        language: "javascript",
        code: `/^\\d{5}$/.test("12345");     // true
/\\d{5}/.test("abc123456");    // true: unanchored, matches a substring
"<b>a</b><b>b</b>".match(/<b>.*<\\/b>/)[0];  // greedy: the whole string
"<b>a</b><b>b</b>".match(/<b>.*?<\\/b>/)[0]; // lazy: "<b>a</b>"
/^\\p{L}+$/u.test("Ωμέγα");   // true: letters in any script`,
      },
    },
    {
      title: "Groups, named groups, backreferences and lookarounds",
      body: `- \`( ... )\` is a **capturing group**: its match is returned in the result array (\`m[1]\`, \`m[2]\`, …) and can be used in replacements as \`$1\`.
- \`(?<year>\\d{4})\` is a **named group**: available as \`m.groups.year\` and \`$<year>\` in replacements. Named groups make patterns self-documenting.
- \`(?: ... )\` groups without capturing, for applying a quantifier or alternation.
- **Backreferences** \`\\1\` or \`\\k<name>\` match the same text a group already matched, for example a repeated word \`/\\b(\\w+) \\1\\b/\` or matching quotes \`/(["']).*?\\1/\`.
- **Lookarounds** assert what comes before or after without consuming it: lookahead \`(?=...)\`, negative lookahead \`(?!...)\`, lookbehind \`(?<=...)\` and negative lookbehind \`(?<!...)\` (lookbehind has been supported in all major engines since 2023).`,
    },
    {
      title: "The matching APIs",
      body: `| Call | Returns | Notes |
|---|---|---|
| \`re.test(str)\` | boolean | Stateful with \`g\`/\`y\` (uses and updates \`lastIndex\`) |
| \`re.exec(str)\` | match array or \`null\` | Array has \`index\`, \`input\`, \`groups\`; stateful with \`g\`/\`y\` |
| \`str.match(re)\` | without \`g\`: like \`exec\`; with \`g\`: array of matched strings only | \`null\` when nothing matches |
| \`str.matchAll(re)\` | iterator of full match arrays | Requires \`g\`; best way to get all matches with groups |
| \`str.replace(re, x)\` | new string | \`x\` may use \`$1\`, \`$<name>\`, \`$&\` or be a function |
| \`str.split(re)\` | array | Capturing groups in \`re\` are included in the output |
| \`str.search(re)\` | index or \`-1\` | Ignores \`g\` and \`lastIndex\` |

A replacement **function** receives \`(match, p1, p2, …, offset, string, groups)\` and returns the replacement text. It is the right tool whenever the replacement depends on the matched value.`,
    },
  ],

  syntax: {
    body: "Pattern building blocks and the calls you will use most often.",
    code: {
      language: "javascript",
      code: `// Literal vs constructor
const re1 = /(?<year>\\d{4})-(?<month>\\d{2})/g;
const re2 = new RegExp("(\\\\d{4})-(\\\\d{2})", "g");

// Character classes:  [abc] [^abc] [a-z] \\d \\w \\s . \\p{L} (with u)
// Quantifiers:        * + ? {n} {n,} {n,m}   lazy: *? +? ?? {n,m}?
// Anchors:            ^ $ \\b
// Groups:             (x) (?<name>x) (?:x)   backrefs: \\1 \\k<name>
// Lookarounds:        (?=x) (?!x) (?<=x) (?<!x)

re1.test(str);                    // boolean
re1.exec(str);                    // match | null (advances lastIndex with g)
str.match(/x/);                   // first match details
str.matchAll(/x/g);               // iterator of all matches with groups
str.replace(/(\\w+)@/, "$1 at ");  // $1, $<name>, $& in replacement
str.replace(/\\d+/g, (m) => m * 2);// replacement function
str.split(/\\s*,\\s*/);             // flexible separators`,
    },
  },

  examples: [
    {
      id: "re-basics",
      title: "Validation with anchored patterns",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const hexColor = /^#(?:[0-9a-f]{3}){1,2}$/i;
const postcode = /^\\d{5}(?:-\\d{4})?$/; // US ZIP or ZIP+4

console.log(hexColor.test("#1E90FF"));
console.log(hexColor.test("#abc"));
console.log(hexColor.test("#abcd"));
console.log(postcode.test("94105"));
console.log(postcode.test("94105-1234"));
console.log(postcode.test("zip 94105"));
console.log(/\\d{5}/.test("zip 94105")); // unanchored: finds a substring`,
      expectedOutput: `true
true
false
true
true
false
true`,
      explanation: "`(?:...)` groups without capturing so a quantifier can apply to the whole group: three hex digits, once or twice. The `i` flag allows upper-case hex. Anchoring with `^` and `$` is what turns a search pattern into a validation pattern; the last line shows how an unanchored pattern accepts input you meant to reject.",
    },
    {
      id: "re-groups",
      title: "Named groups, matchAll and replacement functions",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const log = \`2024-05-01 ERROR db timeout
2024-05-01 INFO started
2024-05-02 ERROR disk full\`;

const line = /^(?<date>\\d{4}-\\d{2}-\\d{2}) (?<level>[A-Z]+) (?<msg>.+)$/gm;

for (const m of log.matchAll(line)) {
  if (m.groups.level === "ERROR") console.log(m.groups.date, "->", m.groups.msg);
}

// Reorder a date with named references in the replacement string
console.log("2024-05-01".replace(/(?<y>\\d{4})-(?<m>\\d{2})-(?<d>\\d{2})/, "$<d>/$<m>/$<y>"));

// Replacement function: double every number
console.log("3 apples and 12 pears".replace(/\\d+/g, (n) => String(Number(n) * 2)));`,
      expectedOutput: `2024-05-01 -> db timeout
2024-05-02 -> disk full
01/05/2024
6 apples and 24 pears`,
      explanation: "The `m` flag makes `^` and `$` match at line boundaries, so each log line matches separately, and `g` is required by `matchAll`. Each match exposes its named captures on `groups`. In replacement strings `$<name>` refers to a named group; when the replacement needs computation, pass a function instead.",
    },
    {
      id: "re-lastindex",
      title: "The stateful global regex trap",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const isDigit = /\\d/g; // the g flag makes test() stateful

console.log(isDigit.test("1"), isDigit.lastIndex);
console.log(isDigit.test("1"), isDigit.lastIndex);
console.log(isDigit.test("1"), isDigit.lastIndex);

// Same thing inside filter: every other matching item is dropped
const inputs = ["a1", "b2", "c3", "d4"];
console.log(inputs.filter((s) => isDigit.test(s)));

// Fix: no g flag for a yes/no test
const hasDigit = /\\d/;
console.log(inputs.filter((s) => hasDigit.test(s)));`,
      expectedOutput: `true 1
false 0
true 1
[ 'a1', 'c3' ]
[ 'a1', 'b2', 'c3', 'd4' ]`,
      explanation: "With `g`, `test` starts searching at `lastIndex` and stores the position after the match. The second call starts at index 1 of `\"1\"`, finds nothing, returns `false` and resets `lastIndex` to 0. Reusing a global regex across different strings therefore alternates between true and false. Drop the `g` flag for boolean checks, or reset `lastIndex = 0` before each use.",
    },
    {
      id: "re-lookaround",
      title: "Lookarounds: format numbers and check passwords",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Insert thousands separators: a position followed by groups of 3 digits up to
// the end, and not preceded by the start of the number
const withCommas = (n) => String(n).replace(/\\B(?=(\\d{3})+(?!\\d))/g, ",");
console.log(withCommas(1234567));
console.log(withCommas(999));

// Each lookahead checks one rule without consuming characters
const strong = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z0-9]).{12,}$/;
console.log(strong.test("correct horse"));
console.log(strong.test("Correct-Horse-42"));

// Lookbehind: amounts preceded by a dollar sign
console.log("Total: $42, tax: $3, items: 7".match(/(?<=\\$)\\d+/g));`,
      expectedOutput: `1,234,567
999
false
true
[ '42', '3' ]`,
      explanation: "Lookarounds match *positions*. `\\B(?=(\\d{3})+(?!\\d))` matches every non-boundary position that has a multiple of three digits to its right, so a comma is inserted without consuming any digit. Stacked lookaheads at `^` act like an AND of independent conditions. The lookbehind `(?<=\\$)` requires a `$` before the digits but leaves it out of the match. (For real number formatting, prefer `Intl.NumberFormat`.)",
    },
    {
      id: "re-redos",
      title: "Real-world: search with escaped user input and a safe pattern",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const escapeRegExp = (s) => s.replace(/[.*+?^\${}()|[\\]\\\\]/g, "\\\\$&");

function highlight(text, query) {
  if (!query) return text;
  const re = new RegExp(escapeRegExp(query), "gi");
  return text.replace(re, (match) => "[" + match + "]");
}

console.log(highlight("Price: $5.00 (was $5.50)", "$5.0"));
console.log(highlight("C++ and c++", "c++"));

try {
  new RegExp("c++"); // raw input: "+" after "+" is invalid
} catch (error) {
  console.log(error.name);
}

// Nested quantifiers like (a+)+ backtrack exponentially on a near-miss.
// An equivalent pattern without nesting fails in linear time.
const evil = /^(a+)+$/;
const safe = /^a+$/;
const input = "a".repeat(25) + "!";
const t0 = Date.now();
safe.test(input);
console.log("safe pattern is fast:", Date.now() - t0 < 50);
console.log(typeof evil.test); // never run evil.test(input) on the main thread`,
      expectedOutput: `Price: [$5.0]0 (was $5.50)
[C++] and [c++]
SyntaxError
safe pattern is fast: true
function`,
      explanation: "Escaping turns every metacharacter into a literal, so `$5.0` matches the text `$5.0` instead of meaning \"end of input, 5, any character, 0\". Without escaping, `new RegExp(\"c++\")` throws. The pattern `^(a+)+$` has nested quantifiers: on a string that almost matches, the engine tries every way of splitting the `a`s between inner and outer loop (2^n possibilities), which can block a Node.js server for minutes. Rewriting to `^a+$` removes the ambiguity.",
    },
  ],

  internals: `### Irregexp: V8's regex engine

- Patterns are parsed into a tree, then compiled to **bytecode** for an interpreter. Hot regexes are tiered up to **native machine code**. Compiled regexes are cached per source + flags, so creating the same literal repeatedly is cheap.
- Irregexp is a **backtracking** engine. Backtracking is what makes backreferences and lookarounds possible, but it also means worst-case running time is exponential for ambiguous patterns such as \`(a+)+\`, \`(a|a)*\` or \`(\\w+\\s?)*\`.
- V8 ships an optional **non-backtracking linear-time engine** (behind flags such as \`--enable-experimental-regexp-engine-on-excessive-backtracks\`) that handles patterns without backreferences or lookarounds in guaranteed linear time. It is not enabled by default, so you must write safe patterns yourself.

### Matching algorithm in brief

For each start position \`i\` from \`lastIndex\` (or 0): try to match the pattern at \`i\`, exploring choice points depth-first; on success, return the match (and for \`g\`/\`y\`, set \`lastIndex\` to the end of the match); on failure, try \`i + 1\` (sticky \`y\` stops instead). When a match is empty, \`matchAll\` and \`replaceAll\` advance \`lastIndex\` by one code unit (or one code point with \`u\`) to avoid an infinite loop.

### The result object

\`exec\` returns an **array** with extra properties: \`index\` (start offset), \`input\` (the searched string), \`groups\` (named captures or \`undefined\`) and, with the \`d\` flag, \`indices\` holding \`[start, end]\` pairs for every group. Unmatched optional groups are \`undefined\`.`,

  mistakes: [
    {
      title: "Reusing a global regex for test()",
      explanation: "`g` and `y` regexes remember `lastIndex`. Reusing one in `test` across different strings (e.g. inside `filter`) skips matches. Only use `g` when you actually iterate or replace all matches.",
      wrong: { language: "javascript", code: `const re = /error/gi;\nlines.filter((l) => re.test(l)); // misses every other match` },
      right: { language: "javascript", code: `const re = /error/i;\nlines.filter((l) => re.test(l));` },
    },
    {
      title: "Forgetting to anchor validation patterns",
      explanation: "Without `^` and `$`, a pattern matches anywhere in the string, so `/\\d+/` accepts `\"abc1\"`.",
      wrong: { language: "javascript", code: `const isNumeric = (s) => /\\d+/.test(s);\nisNumeric("12abc"); // true` },
      right: { language: "javascript", code: `const isNumeric = (s) => /^\\d+$/.test(s);\nisNumeric("12abc"); // false` },
    },
    {
      title: "Building a RegExp from unescaped user input",
      explanation: "Metacharacters in user input change the pattern's meaning or throw a SyntaxError, and attacker-controlled patterns can trigger ReDoS. Escape with `RegExp.escape` (ES2025) or a helper.",
      wrong: { language: "javascript", code: `new RegExp(searchBox.value, "i");` },
      right: { language: "javascript", code: `new RegExp(RegExp.escape(searchBox.value), "i");` },
    },
    {
      title: "Writing nested or overlapping quantifiers",
      explanation: "Patterns like `(a+)+`, `(.*a){10}` or `(\\w|\\d)+` give the engine exponentially many ways to fail on near-miss input. Make each part of the input matchable in only one way, limit input length, and test with long non-matching strings.",
      wrong: { language: "javascript", code: `const email = /^([a-zA-Z0-9]+\\.?)+@example\\.com$/;` },
      right: { language: "javascript", code: `const email = /^[a-zA-Z0-9]+(?:\\.[a-zA-Z0-9]+)*@example\\.com$/;` },
    },
    {
      title: "Relying on \\w and \\b for non-English text",
      explanation: "`\\w` is `[A-Za-z0-9_]` only, so `/^\\w+$/` rejects `\"José\"`. Use Unicode property escapes with the `u` flag: `/^\\p{L}+$/u`.",
    },
  ],

  bestPractices: [
    "Anchor validation patterns with `^` and `$`, and prefer specific classes (`[^\"]*`) over `.*`.",
    "Use named groups (`(?<year>\\d{4})`) for anything you extract; they document intent and survive pattern edits.",
    "Use `u` or `v` when text may contain non-ASCII characters, and `\\p{...}` instead of `\\w` for letters in any language.",
    "Only add the `g` flag when you need all matches; never share a `g`/`y` regex across `test` calls.",
    "Escape user input before putting it in a pattern and cap input length on server-side validation to limit ReDoS exposure.",
    "Do not use regexes for nested structures (HTML, JSON, programming languages); use a real parser (`DOMParser`, `JSON.parse`, `URL`).",
    "Keep complex patterns in a named constant with a comment or unit tests listing matching and non-matching examples.",
  ],

  interview: [
    {
      question: "Why does calling `test` repeatedly on the same `/x/g` regex alternate between true and false?",
      answer: "Regexes with the `g` or `y` flag are stateful: `test` and `exec` start searching at `lastIndex` and set it to the end of the match on success, or reset it to 0 on failure. Calling `test` again on a short string starts after the previous match, fails, resets to 0, and the next call succeeds again. Remove `g` for boolean checks, create a new regex per call, or reset `lastIndex`.",
      level: "intermediate",
    },
    {
      question: "What is catastrophic backtracking (ReDoS) and how do you prevent it?",
      answer: "JavaScript regex engines backtrack: at each choice point they try alternatives depth-first. Ambiguous patterns with nested or overlapping quantifiers, such as `(a+)+$`, can be matched in exponentially many ways, so a near-miss input forces the engine to try them all, blocking the single thread. Prevent it by writing unambiguous patterns (each character can be matched by only one part), avoiding nested quantifiers, limiting input length, never using untrusted patterns, and testing with long non-matching inputs. Linting tools (eslint-plugin-regexp, safe-regex) can flag risky patterns.",
      level: "advanced",
    },
    {
      question: "What is the difference between `str.match(/x/g)` and `str.matchAll(/x/g)`?",
      answer: "`match` with `g` returns an array of matched substrings only, losing capture groups and indexes (and `null` if nothing matches). `matchAll` returns an iterator of full match objects, each with captures, `groups` and `index`. `matchAll` also works on an internal copy of the regex, so it does not mutate the original's `lastIndex`.",
      level: "intermediate",
    },
    {
      question: "Greedy vs lazy quantifiers: what is the difference?",
      answer: "A greedy quantifier (`*`, `+`, `{n,}`) matches as much as possible and gives back characters only when the rest of the pattern fails. A lazy quantifier (`*?`, `+?`) matches as little as possible and extends only when needed. For `\"<a><b>\"`, `/<.*>/` matches the whole string while `/<.*?>/` matches `\"<a>\"`. Often a negated class like `/<[^>]*>/` is clearer and faster than either.",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "re-ex-parse-duration",
      title: "Parse a duration string",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `parseDuration(str)` that converts strings like `\"1h30m\"`, `\"45s\"`, `\"2h 5s\"` into a number of **seconds**. Units are `h`, `m` and `s`, each optional but at least one required, in that order, optionally separated by spaces. Return `null` for anything invalid (empty string, unknown units, wrong order, trailing text).",
      requirements: ["Use a single anchored regex with named groups", "Return seconds as a number", "Return null for invalid input"],
      input: `parseDuration("1h30m")`,
      expectedOutput: "5400",
      starter: `function parseDuration(str) {
  const m = str.match(/(\\d+)h/);
  return m ? Number(m[1]) * 3600 : null;
}
`,
      hints: [
        "Each part looks like `(?:(?<h>\\d+)h)?` and is optional.",
        "Anchor with `^` and `$` and allow `\\s*` between parts.",
        "After matching, reject the case where all groups are `undefined`, then compute `h * 3600 + m * 60 + s` with `Number(x ?? 0)`.",
      ],
      tests: [
        { description: "hours and minutes", call: `parseDuration("1h30m")`, expected: 5400 },
        { description: "seconds only", call: `parseDuration("45s")`, expected: 45 },
        { description: "with spaces", call: `parseDuration("2h 5s")`, expected: 7205 },
        { description: "empty string is invalid", call: `parseDuration("")`, expected: null },
        { description: "wrong order is invalid", call: `parseDuration("30m1h")`, expected: null, hidden: true },
        { description: "trailing text is invalid", call: `parseDuration("10m later")`, expected: null, hidden: true },
      ],
      solution: `function parseDuration(str) {
  const re = /^\\s*(?:(?<h>\\d+)h)?\\s*(?:(?<m>\\d+)m)?\\s*(?:(?<s>\\d+)s)?\\s*$/;
  const match = re.exec(str);
  if (!match) return null;
  const { h, m, s } = match.groups;
  if (h === undefined && m === undefined && s === undefined) return null;
  return Number(h ?? 0) * 3600 + Number(m ?? 0) * 60 + Number(s ?? 0);
}`,
      explanation: "Three optional named groups in a fixed order, anchored at both ends, accept exactly the valid grammar. Because every part is optional, the empty string also matches the regex, so the solution explicitly rejects a match where no group participated. Unmatched groups are `undefined`, which `?? 0` turns into zero.",
    },
    {
      kind: "code",
      id: "re-ex-template",
      title: "Render {{placeholders}}",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `render(template, data)` that replaces every `{{ key }}` (spaces inside the braces optional) with `data[key]`. Unknown keys must be left untouched. Keys consist of letters, digits and underscores.",
      requirements: ["Use replace or replaceAll with a global regex and a replacement function", "Allow optional whitespace around the key", "Leave unknown placeholders unchanged"],
      input: `render("Hi {{ name }}!", { name: "Ada" })`,
      expectedOutput: `"Hi Ada!"`,
      starter: `function render(template, data) {
  return template.replace("{{name}}", data.name);
}
`,
      hints: ["The pattern is `{{`, optional spaces, a captured key, optional spaces, `}}`.", "`/\\{\\{\\s*(\\w+)\\s*\\}\\}/g`", "In the callback, return `key in data ? String(data[key]) : match`."],
      tests: [
        { description: "replaces with spaces", call: `render("Hi {{ name }}!", { name: "Ada" })`, expected: "Hi Ada!" },
        { description: "replaces several keys", call: `render("{{a}}+{{b}}={{ c }}", { a: 1, b: 2, c: 3 })`, expected: "1+2=3" },
        { description: "keeps unknown keys", call: `render("Hello {{who}}", {})`, expected: "Hello {{who}}" },
        { description: "falsy values are rendered", call: `render("count: {{n}}", { n: 0 })`, expected: "count: 0", hidden: true },
      ],
      solution: `function render(template, data) {
  return template.replace(/\\{\\{\\s*(\\w+)\\s*\\}\\}/g, (match, key) =>
    Object.hasOwn(data, key) ? String(data[key]) : match
  );
}`,
      explanation: "Braces are escaped because `{` starts a quantifier. The `g` flag replaces every placeholder and the function receives the full match plus the captured key. Using `Object.hasOwn` instead of a truthiness check keeps falsy values such as `0` and avoids picking up inherited properties like `toString`.",
    },
    {
      kind: "code",
      id: "re-ex-camel",
      title: "Convert between camelCase and kebab-case",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `toKebab(str)` (e.g. `\"backgroundColor\"` → `\"background-color\"`, `\"parseHTTPResponse\"` → `\"parse-http-response\"`) and `toCamel(str)` (e.g. `\"font-size\"` → `\"fontSize\"`).",
      requirements: ["Use regexes with replacement strings or functions", "Handle runs of capitals (acronyms) in toKebab", "toCamel must handle multiple dashes"],
      input: `toKebab("parseHTTPResponse")`,
      expectedOutput: `"parse-http-response"`,
      starter: `function toKebab(str) {
  return str.toLowerCase();
}
function toCamel(str) {
  return str.replace("-", "");
}
`,
      hints: [
        "For toKebab, insert a dash between a lower-case letter/digit and an upper-case letter: `/([a-z0-9])([A-Z])/g` → `\"$1-$2\"`.",
        "For acronyms, also split an upper-case letter followed by an upper+lower pair: `/([A-Z])([A-Z][a-z])/g`.",
        "For toCamel: `/-([a-z])/g` with a function returning the upper-cased letter.",
      ],
      tests: [
        { description: "simple camel to kebab", call: `toKebab("backgroundColor")`, expected: "background-color" },
        { description: "acronym to kebab", call: `toKebab("parseHTTPResponse")`, expected: "parse-http-response" },
        { description: "kebab to camel", call: `toCamel("font-size")`, expected: "fontSize" },
        { description: "multiple dashes to camel", call: `toCamel("border-top-left-radius")`, expected: "borderTopLeftRadius", hidden: true },
        { description: "digits before capitals", call: `toKebab("level2Heading")`, expected: "level2-heading", hidden: true },
      ],
      solution: `function toKebab(str) {
  return str
    .replace(/([A-Z])([A-Z][a-z])/g, "$1-$2")
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .toLowerCase();
}

function toCamel(str) {
  return str.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
}`,
      explanation: "The first replacement splits an acronym from the following word (`HTTPResponse` → `HTTP-Response`), the second inserts a dash at every lower-to-upper transition, and lower-casing finishes the job. `toCamel` uses a replacement function because the replacement (an upper-cased letter) depends on the match.",
    },
  ],

  quiz: [
    {
      id: "re-q-greedy",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is logged?",
      code: { language: "javascript", code: `const s = '<a href="x">link</a>';\nconsole.log(s.match(/".*"/)[0], s.match(/".*?"/)[0]);` },
      options: ["`\"x\"` `\"x\"`", "`\"x\">link</a>` `\"x\"`", "Both log the whole string", "`\"x\"` then `null`"],
      answer: 0,
      explanation: "There are only two quote characters in the string, so greedy `\".*\"` stretches to the last quote, which is also the closing quote of `\"x\"`. Both patterns therefore match `\"x\"`. The difference appears only when more quotes follow; read patterns against the actual input.",
    },
    {
      id: "re-q-lastindex",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "`isValid(\"abc\")` returns `true` the first time and `false` the second time. Why?",
      code: { language: "javascript", code: `const re = /^[a-z]+$/g;\nconst isValid = (s) => re.test(s);` },
      options: [
        "The `^` anchor only works once per regex",
        "The `g` flag makes `test` resume from `lastIndex`, which is 3 after the first match",
        "Regex literals are recompiled on every call",
        "`test` mutates the string",
      ],
      answer: 1,
      explanation: "With `g`, a successful `test` sets `lastIndex` to the end of the match. The next call starts at index 3, finds no match, returns `false` and resets `lastIndex`. Remove the `g` flag.",
    },
    {
      id: "re-q-flags",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about regex flags are true? (Select all that apply)",
      options: [
        "`m` makes `^` and `$` match at the start and end of each line",
        "`s` makes `.` match newline characters",
        "`i` makes `\\d` match Unicode digits",
        "`u` is required to use `\\p{L}`",
      ],
      answers: [0, 1, 3],
      explanation: "`m` is multiline anchors, `s` is dotAll, and Unicode property escapes need `u` (or `v`). `i` only affects case; it has nothing to do with which characters `\\d` matches.",
    },
    {
      id: "re-q-matchall",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`\"a1b2\".matchAll(/\\d/)` (without the `g` flag) throws a TypeError.",
      answer: true,
      explanation: "`matchAll` requires a global regex and throws `TypeError` otherwise, so that you never accidentally get only one match from an API whose name promises all of them. The same rule applies to `replaceAll`.",
    },
    {
      id: "re-q-redos",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A Node.js API validates usernames with `/^(\\w+\\s?)+$/`. Under load testing, some 40-character requests take seconds and block all other requests. What is the best fix?",
      options: [
        "Run the regex in a `setTimeout` so it is asynchronous",
        "Rewrite to an unambiguous pattern such as `/^\\w+(?:\\s\\w+)*$/` and cap the input length",
        "Add the `g` flag so the regex is faster",
        "Use `match` instead of `test`",
      ],
      answer: 1,
      optionNotes: ["Deferring the work still blocks the single thread when it runs.", null, "`g` changes iteration semantics, not complexity.", "All matching methods use the same backtracking engine."],
      explanation: "`(\\w+\\s?)+` is ambiguous because the space is optional: a run of word characters can be split between iterations in exponentially many ways. The rewrite allows exactly one way to match each input, giving linear time. Length limits add defence in depth.",
    },
    {
      id: "re-q-named",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "In `\"2024-05\".replace(/(?<y>\\d+)-(?<m>\\d+)/, \"___/$<y>\")`, what goes in the blank to produce `\"05/2024\"`?",
      accepted: ["$<m>", "$2"],
      explanation: "Named groups are referenced as `$<name>` in replacement strings. Numbered references such as `$2` also work because named groups are numbered too.",
    },
  ],

  recap: [
    "Regex literals are compiled once; use `new RegExp` only for dynamic patterns, and escape user input first.",
    "Anchor validation patterns with `^...$`; greedy quantifiers take as much as possible, lazy ones (`*?`) as little as possible.",
    "Named groups (`(?<name>...)`) appear on `match.groups` and as `$<name>` in replacements.",
    "`matchAll` (with `g`) is the best way to get every match with its groups; `replace` accepts a function for computed replacements.",
    "`g`/`y` regexes are stateful through `lastIndex`: do not reuse them for `test`.",
    "JavaScript regexes backtrack; nested or ambiguous quantifiers can take exponential time (ReDoS).",
  ],

  flashcards: [
    { id: "re-fc-lazy", kind: "syntax", front: "How do you make `.*` lazy?", back: "Add `?`: `.*?` matches as few characters as possible." },
    { id: "re-fc-lastindex", kind: "mistake", front: "Why is `const re = /x/g; arr.filter((s) => re.test(s))` buggy?", back: "`g` makes `test` stateful through `lastIndex`, so alternating calls skip matches. Remove `g`." },
    { id: "re-fc-lookahead", kind: "definition", front: "What does `(?=...)` do?", back: "Positive lookahead: asserts that the pattern follows the current position without consuming characters." },
    { id: "re-fc-redos", kind: "interview", front: "What is ReDoS?", back: "Regular-expression denial of service: crafted input makes a backtracking engine explore exponentially many paths in an ambiguous pattern, blocking the thread." },
    { id: "re-fc-unicode", kind: "concept", front: "Why use the `u` flag?", back: "It treats surrogate pairs as single code points and enables `\\p{...}` property escapes and `\\u{...}` escapes." },
  ],

  references: [
    { label: "MDN: Regular expressions guide", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Regular_expressions" },
    { label: "MDN: RegExp", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp" },
    { label: "MDN: RegExp.escape()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp/escape" },
    { label: "V8 blog: An additional non-backtracking RegExp engine", url: "https://v8.dev/blog/non-backtracking-regexp" },
  ],
};

export default regularExpressions;
