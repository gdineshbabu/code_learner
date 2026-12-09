import type { Lesson } from "@/types/content";

const stringsAndTemplateLiterals: Lesson = {
  slug: "strings-and-template-literals",
  title: "Strings: Methods, Template Literals, Immutability and Unicode",
  level: "intermediate",
  minutes: 35,
  summary: "Work fluently with JavaScript strings: the core methods, template and tagged literals, why strings are immutable, and how UTF-16 affects length and indexing.",
  objectives: [
    "Choose the right string method for searching, extracting, splitting, padding and replacing",
    "Build strings with template literals and write a tagged template function",
    "Explain string immutability and its consequences for performance and correctness",
    "Explain why `'😀'.length` is 2 and handle code points and grapheme clusters correctly",
  ],
  keyConcepts: ["String primitive", "Immutability", "slice vs substring", "replace vs replaceAll", "Template literal", "Tagged template", "String.raw", "UTF-16 code unit", "Code point", "Grapheme cluster", "Unicode normalization"],

  what: `A **string** is an immutable, ordered sequence of **UTF-16 code units** used to represent text. Strings are primitives, but you can call methods on them (\`"abc".toUpperCase()\`) because the engine temporarily wraps the primitive in a \`String\` object to look up methods on \`String.prototype\`.

JavaScript has three string literal forms: single quotes, double quotes and **template literals** (backticks). Template literals can span multiple lines, embed expressions with \`\${...}\`, and can be processed by a **tag function** for advanced use cases such as escaping, translation or building SQL queries safely.`,

  why: `Almost every program manipulates text: parsing user input, building URLs and log messages, formatting currency labels, validating emails, slugifying titles, rendering HTML. Getting string handling wrong produces real bugs:

- Truncating a username with \`slice(0, 10)\` can cut an emoji in half and render a broken character.
- \`replace("a", "b")\` silently replaces only the **first** match.
- Building HTML or SQL by concatenation opens the door to injection attacks; tagged templates give you a hook to escape values.
- Comparing \`"é"\` typed on two keyboards can fail because one is a single code point and the other is \`e\` + a combining accent.

Knowing the method set and the encoding model lets you write correct, readable text processing without reaching for a library.`,

  how: `A string value is stored by the engine as an immutable sequence of 16-bit code units. Every "modifying" method (\`toUpperCase\`, \`replace\`, \`trim\`, \`slice\`…) **returns a new string** and leaves the original untouched.

When you write \`str.method()\`, the engine performs *property access on a primitive*: it looks up \`method\` on \`String.prototype\` (conceptually wrapping the primitive in a temporary \`String\` object; engines optimise the wrapper away). Indexes and \`length\` count **code units**, not visible characters. Characters outside the Basic Multilingual Plane (most emoji, some CJK ideographs) take **two** code units, a *surrogate pair*.

A template literal is evaluated by splitting it into static string parts and expression parts. For an untagged template, each expression is converted with \`ToString\` and everything is concatenated. For a **tagged** template, the engine calls your function with an array of the static parts (plus a \`raw\` property) followed by the evaluated expression values, and uses whatever the function returns.`,

  subtopics: [
    {
      title: "Extracting: slice, substring and at",
      body: `\`slice(start, end)\` returns the code units from \`start\` up to (not including) \`end\`. Negative indexes count from the end, which makes \`slice(-3)\` the idiomatic "last three characters".

\`substring(start, end)\` looks similar but treats negative values as \`0\` and **swaps** the arguments if \`start > end\`. That forgiving behaviour hides bugs, so prefer \`slice\`. \`substr\` is a legacy method (Annex B) and should not be used in new code.

\`at(index)\` (ES2022) returns the code unit at an index and accepts negative values: \`"hello".at(-1)\` is \`"o"\`. Bracket access \`str[i]\` returns \`undefined\` for out-of-range indexes and does not support negatives.`,
      code: {
        language: "javascript",
        code: `const file = "report-2024.final.pdf";
file.slice(0, 6);        // "report"
file.slice(-3);          // "pdf"
file.substring(6, 0);    // "report" (arguments swapped!)
file.slice(6, 0);        // ""        (no swapping: empty range)
file.at(-1);             // "f"
file[100];               // undefined`,
      },
    },
    {
      title: "Searching: indexOf, includes, startsWith, endsWith",
      body: `\`indexOf(sub)\` returns the first index of \`sub\` or \`-1\`; \`lastIndexOf\` searches from the end. When you only need a yes/no answer, \`includes\`, \`startsWith\` and \`endsWith\` are clearer and avoid the classic \`if (str.indexOf(x))\` bug, where a match at index \`0\` is falsy.

All of these are **case-sensitive** and compare code units exactly. For case-insensitive checks, normalise both sides (\`toLowerCase()\`) or use a regular expression with the \`i\` flag. For user-facing, language-aware comparisons use \`localeCompare\` or \`Intl.Collator\`.`,
    },
    {
      title: "Transforming: split, join, trim, pad, repeat, replace, replaceAll",
      body: `- \`split(separator, limit)\` turns a string into an array; \`join(sep)\` (an array method) turns it back. \`split("")\` splits by **code unit**, which breaks emoji; use \`[...str]\` or \`Array.from(str)\` to split by code point.
- \`trim\`, \`trimStart\`, \`trimEnd\` remove whitespace including tabs, newlines and non-breaking spaces.
- \`padStart(len, fill)\` / \`padEnd\` are perfect for fixed-width output such as \`"7".padStart(3, "0")\` → \`"007"\`.
- \`repeat(n)\` builds repeated text.
- \`replace(pattern, replacement)\` replaces **only the first** match when \`pattern\` is a string. \`replaceAll\` (ES2021) replaces every occurrence. Both accept a function as the replacement, and \`replaceAll\` with a regex **requires** the \`g\` flag (otherwise it throws a \`TypeError\`).
- \`toUpperCase\` / \`toLowerCase\` are locale-independent; \`toLocaleUpperCase("tr")\` handles languages like Turkish with special casing rules.`,
      code: {
        language: "javascript",
        code: `"a-b-c".replace("-", "+");     // "a+b-c"
"a-b-c".replaceAll("-", "+");  // "a+b+c"
" padded ".trim();             // "padded"
"42".padStart(5, "0");         // "00042"
"x".repeat(3);                 // "xxx"
"2024-05-01".split("-");       // ["2024", "05", "01"]`,
      },
    },
    {
      title: "Template literals, tagged templates and String.raw",
      body: `Template literals use backticks. They preserve newlines, and \`\${expression}\` embeds the result of any expression, converted with \`String(value)\` semantics (objects call their \`toString\`, so a plain object renders as \`[object Object]\`).

A **tagged template** is a function name placed directly before a template literal (see the code below). The tag receives \`(strings, ...values)\`, where \`strings\` is a frozen array of the literal pieces (always one more than the number of values) with a \`strings.raw\` property containing the unprocessed source text. Libraries use tags for HTML escaping (lit-html), CSS-in-JS (styled-components), GraphQL documents (\`gql\`) and safe SQL (\`sql\` tags that turn values into bound parameters).

\`String.raw\` is a built-in tag that returns the raw text without processing escape sequences, handy for Windows paths and regex sources: a raw template containing \`C:\\new\\table\` keeps its backslashes instead of producing a newline and a tab.`,
      code: {
        language: "javascript",
        code: `const user = { name: "Ada", items: 3 };
const msg = \`Hello \${user.name},
you have \${user.items} item\${user.items === 1 ? "" : "s"} in your cart.\`;

function upper(strings, ...values) {
  return strings.reduce((out, str, i) =>
    out + str + (i < values.length ? String(values[i]).toUpperCase() : ""), "");
}
upper\`name: \${user.name}\`; // "name: ADA"`,
      },
    },
    {
      title: "String immutability",
      body: `Strings cannot be changed in place. \`str[0] = "X"\` is silently ignored in sloppy mode and throws a \`TypeError\` in strict mode. Every method returns a **new** string, so you must use the return value: \`name.trim()\` on its own line does nothing useful.

Immutability makes strings safe to share between variables and functions (no one can change them under you) and lets engines intern and deduplicate them. The cost is that building a large string piece by piece creates intermediate strings. Modern engines mitigate this with **rope** (cons-string) representations that make \`+=\` concatenation cheap, flattening only when you index into the result. In practice, \`+=\` in a loop and \`array.join("")\` are both fine; measure before optimising.`,
    },
    {
      title: "UTF-16, code points and grapheme clusters",
      body: `JavaScript strings are sequences of **UTF-16 code units**. Characters in the Basic Multilingual Plane (U+0000–U+FFFF) use one code unit; everything above (U+10000 and up, including most emoji) uses a **surrogate pair** of two code units.

| Unit | How to iterate | Example: "👍🏽" |
|---|---|---|
| Code units | \`str.length\`, \`str[i]\`, \`split("")\` | 4 |
| Code points | \`for...of\`, \`[...str]\`, \`codePointAt\` | 2 (thumb + skin tone modifier) |
| Grapheme clusters (what users see) | \`Intl.Segmenter\` | 1 |

Use \`Intl.Segmenter\` with \`granularity: "grapheme"\` when you must count or truncate what users perceive as characters (input limits, avatars with initials, text truncation). Use \`normalize("NFC")\` before comparing or storing user text, because \`"é"\` can be one code point (U+00E9) or \`e\` + combining acute accent (U+0065 U+0301).`,
    },
  ],

  syntax: {
    body: "The most common string operations at a glance. Every call returns a new string (or a boolean, number or array); the original is never modified.",
    code: {
      language: "javascript",
      code: `const s = "  Hello, World  ";

// Extract
s.slice(start, end);          s.at(-1);           s.charAt(i);
// Search
s.indexOf("o");               s.includes("World"); s.startsWith("  H");
// Transform
s.trim();  s.toLowerCase();   s.padStart(20, "*"); s.repeat(2);
s.replace("o", "0");          s.replaceAll("o", "0");
s.split(",");                 [...s];   // code points
// Compare
"a".localeCompare("b");       // -1, 0 or 1 (language-aware)
s.normalize("NFC");
// Template literals
const label = \`\${count} item\${count === 1 ? "" : "s"}\`;
tag\`static \${dynamic} static\`;  // tag(strings, ...values)
String.raw\`C:\\\\path\`;           // raw text, escapes not processed`,
    },
  },

  examples: [
    {
      id: "stl-basics",
      title: "Everyday string methods",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const raw = "   Ada Lovelace <ada@example.com>   ";

const trimmed = raw.trim();
const name = trimmed.slice(0, trimmed.indexOf("<")).trim();
const email = trimmed.slice(trimmed.indexOf("<") + 1, -1);

console.log(name);
console.log(email);
console.log(email.endsWith("@example.com"));
console.log(name.split(" ").map((part) => part[0]).join(""));
console.log("Order #" + "42".padStart(6, "0"));
console.log(raw.length, trimmed.length); // the original is untouched`,
      expectedOutput: `Ada Lovelace
ada@example.com
true
AL
Order #000042
36 30`,
      explanation: "Each method returns a new value, so calls can be chained. `slice(…, -1)` uses a negative end index to drop the closing `>`. Note that `raw` still has its surrounding spaces: `trim()` did not modify it, it returned a new string.",
    },
    {
      id: "stl-replace",
      title: "replace vs replaceAll and replacement functions",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const path = "docs/guide/intro.md";

console.log(path.replace("/", "-"));     // only the first match
console.log(path.replaceAll("/", "-"));  // every match

// Replacement callback: receives the match and returns the replacement
const template = "Hello {name}, your order {id} has shipped.";
const values = { name: "Grace", id: "A-17" };
console.log(template.replaceAll(/\\{(\\w+)\\}/g, (match, key) => values[key] ?? match));

// replaceAll with a non-global regex throws
try {
  "aaa".replaceAll(/a/, "b");
} catch (error) {
  console.log(error.name);
}`,
      expectedOutput: `docs-guide/intro.md
docs-guide-intro.md
Hello Grace, your order A-17 has shipped.
TypeError`,
      explanation: "A string pattern in `replace` only matches once, which is a frequent source of bugs. `replaceAll` fixes that. With a callback, each match's captured group (`key`) is used to look up a value, and unknown placeholders are left intact via `?? match`. `replaceAll` insists on the `g` flag so that its name never lies.",
    },
    {
      id: "stl-unicode",
      title: "Length, code points and grapheme clusters",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const thumbs = "👍🏽";
console.log(thumbs.length);                 // UTF-16 code units
console.log([...thumbs].length);            // code points
const seg = new Intl.Segmenter("en", { granularity: "grapheme" });
console.log([...seg.segment(thumbs)].length); // user-perceived characters

console.log("😀".codePointAt(0).toString(16)); // the real code point
console.log("😀".charCodeAt(0).toString(16));  // just the high surrogate

const composed = "caf\\u00e9";       // é as one code point
const decomposed = "cafe\\u0301";    // e + combining acute accent
console.log(composed === decomposed);
console.log(composed.normalize("NFC") === decomposed.normalize("NFC"));`,
      expectedOutput: `4
2
1
1f600
d83d
false
true`,
      explanation: "The thumbs-up with a skin-tone modifier is two code points, each needing a surrogate pair, so `length` is 4. Spreading iterates by code point (2). Only `Intl.Segmenter` reports the single grapheme the user sees. The two spellings of \"café\" look identical but differ in code points until both are normalised to the same form (NFC).",
    },
    {
      id: "stl-tagged",
      title: "A tagged template that escapes HTML",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const escapeHtml = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

function html(strings, ...values) {
  // strings always has exactly values.length + 1 entries
  let out = strings[0];
  values.forEach((value, i) => {
    out += escapeHtml(value) + strings[i + 1];
  });
  return out;
}

const comment = '<img src=x onerror="alert(1)">';
console.log(html\`<p class="comment">\${comment}</p>\`);
console.log(Object.isFrozen(((s) => s)\`a\${1}b\`));
console.log(String.raw\`C:\\new\\table\`);`,
      expectedOutput: `<p class="comment">&lt;img src=x onerror=&quot;alert(1)&quot;&gt;</p>
true
C:\\new\\table`,
      explanation: "The tag receives the trusted static markup separately from the untrusted interpolated values, so it can escape only the values. The `strings` array is frozen by the engine (and cached per call site). `String.raw` returns the source text exactly, so `\\n` and `\\t` stay as backslash sequences instead of becoming a newline and a tab.",
    },
    {
      id: "stl-slugify",
      title: "Real-world: slugify a title for a URL",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `function slugify(title) {
  return title
    .normalize("NFKD")                 // split accented letters into letter + accent
    .replace(/[\\u0300-\\u036f]/g, "")   // drop the combining accents
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")       // any run of other characters becomes "-"
    .replace(/^-+|-+$/g, "");          // no leading/trailing dashes
}

console.log(slugify("  Crème Brûlée: A Beginner's Guide!  "));
console.log(slugify("Node.js 24 — What's new?"));
console.log(slugify("---"));`,
      expectedOutput: `creme-brulee-a-beginner-s-guide
node-js-24-what-s-new
`,
      explanation: "Normalising to NFKD separates base letters from diacritics, which can then be removed with a Unicode range. The rest is a chain of immutable transformations. The last call shows an edge case: a title with no usable characters becomes an empty string, which real code must handle (for example by falling back to an id).",
    },
  ],

  internals: `### How engines store strings

V8 has several internal string representations, all invisible to your code:

- **Sequential strings** store characters contiguously, either as one byte per character (*one-byte* / Latin-1, when every character fits) or two bytes per character (*two-byte* / UTF-16). A string containing a single emoji switches to the two-byte representation.
- **Cons strings (ropes)** are created by concatenation. \`a + b\` creates a small node pointing to both halves instead of copying. The rope is **flattened** into a sequential string the first time you index into it or pass it to certain operations.
- **Sliced strings** let \`slice\`/\`substring\` of a long string point into the parent instead of copying. A side effect: a tiny slice can keep a huge parent string alive in memory.
- **Internalized strings** are deduplicated in a string table. Property names and literals are internalized, which makes property lookups and \`===\` on them cheap pointer comparisons.

### Methods on primitives

\`"abc".toUpperCase()\` is specified as: convert the primitive to an object with \`ToObject\`, look up \`toUpperCase\` on \`String.prototype\`, and call it with \`this\` set to the primitive. Engines skip creating the wrapper object entirely; the behaviour is observable only if you add methods to \`String.prototype\` (do not).

### Template objects

For each tagged template *call site*, the engine creates the \`strings\` array (and its \`raw\` array) once, freezes them, and passes the **same** array on every evaluation. Libraries rely on this identity to cache parsed templates (lit-html caches DOM templates keyed by the \`strings\` array).`,

  mistakes: [
    {
      title: "Forgetting that string methods return a new string",
      explanation: "Because strings are immutable, calling a method without using its result does nothing. This is a very common bug when sanitising input.",
      wrong: { language: "javascript", code: `let email = "  ADA@Example.com ";\nemail.trim();\nemail.toLowerCase();\nsave(email); // still "  ADA@Example.com "` },
      right: { language: "javascript", code: `const email = "  ADA@Example.com ".trim().toLowerCase();\nsave(email); // "ada@example.com"` },
    },
    {
      title: "Expecting replace to replace every occurrence",
      explanation: "With a string pattern, `replace` changes only the first match. Use `replaceAll`, or a regex with the `g` flag.",
      wrong: { language: "javascript", code: `"1,000,000".replace(",", "");   // "1000,000"` },
      right: { language: "javascript", code: `"1,000,000".replaceAll(",", ""); // "1000000"` },
    },
    {
      title: "Using indexOf as a boolean",
      explanation: "`indexOf` returns `0` for a match at the start, which is falsy, and `-1` (truthy) for no match. Use `includes` / `startsWith` for boolean checks.",
      wrong: { language: "javascript", code: `if ("https://x.dev".indexOf("https")) {\n  // never runs: indexOf returned 0\n}` },
      right: { language: "javascript", code: `if ("https://x.dev".startsWith("https")) {\n  // runs\n}` },
    },
    {
      title: "Truncating or reversing by code unit",
      explanation: "`slice`, `split(\"\")` and `length` work on UTF-16 code units, so they can split a surrogate pair and produce a broken character (shown as �). Iterate by code point or grapheme for user-visible text.",
      wrong: { language: "javascript", code: `"I ❤️ 🍕".split("").reverse().join(""); // broken surrogates` },
      right: { language: "javascript", code: `const seg = new Intl.Segmenter("en", { granularity: "grapheme" });\n[...seg.segment("I ❤️ 🍕")].map((s) => s.segment).reverse().join("");` },
    },
    {
      title: "Interpolating untrusted values into HTML or SQL",
      explanation: "Template literals do no escaping. Interpolating user input into markup that is assigned to `innerHTML` is an XSS hole, and interpolating an id into a SQL string is SQL injection. Use `textContent`, an escaping tag, or parameterised queries.",
    },
  ],

  bestPractices: [
    "Prefer `slice` over `substring`/`substr`: it supports negative indexes and never silently swaps arguments.",
    "Use `includes`, `startsWith` and `endsWith` for boolean checks instead of comparing `indexOf` results.",
    "Use template literals for any string that mixes text and values; reserve `+` for trivial cases.",
    "Normalise user-entered text (`trim()`, `normalize(\"NFC\")`, and a consistent case) before comparing, storing or using it as a key.",
    "For user-visible character counts or truncation, use `Intl.Segmenter`; for language-aware sorting, use `localeCompare` or a shared `Intl.Collator`.",
    "Never build HTML, SQL or shell commands by raw interpolation; use escaping tags, `textContent`, or parameterised APIs.",
  ],

  interview: [
    {
      question: "Why does `'😀'.length` return 2?",
      answer: "JavaScript strings are sequences of UTF-16 code units and `length` counts code units. Code points above U+FFFF, such as most emoji, are encoded as a surrogate pair (two code units). Use `[...str].length` for code points, or `Intl.Segmenter` for user-perceived characters (grapheme clusters).",
      level: "intermediate",
    },
    {
      question: "Strings are primitives. How can you call methods on them?",
      answer: "When you access a property on a primitive string, the specification converts it to a temporary `String` wrapper object (ToObject) so the lookup can proceed on `String.prototype`, and the method is called with `this` bound to the primitive. Engines optimise the wrapper away. The primitive itself is never modified, which is why all string methods return new strings.",
      level: "beginner",
    },
    {
      question: "What is a tagged template and where is it used in practice?",
      answer: "A tagged template is a template literal prefixed by a function name. The function receives the array of static string parts (frozen, with a `raw` property) and the evaluated expression values separately. Because static parts and dynamic values are separated, the tag can escape values (HTML templating such as lit-html), turn them into bound parameters (SQL tag libraries), or parse DSLs (`gql`, styled-components). The strings array is the same object on every evaluation of a call site, enabling caching.",
      level: "advanced",
    },
    {
      question: "What is the difference between `slice` and `substring`?",
      answer: "Both extract from `start` up to `end`. `slice` treats negative indexes as offsets from the end and returns an empty string if `start >= end`. `substring` clamps negatives to 0 and swaps the arguments when `start > end`. `slice` is more predictable and also exists on arrays with the same semantics.",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "stl-ex-mask",
      title: "Mask a card number",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `maskCard(input)` that removes all spaces and dashes from a card number and returns it with every digit except the **last four** replaced by `*`. Inputs shorter than or equal to 4 digits are returned unchanged (after removing separators). Example: `maskCard(\"4111 1111 1111 1234\")` → `\"************1234\"`.",
      requirements: ["Remove spaces and dashes", "Keep only the last four digits visible", "Use string methods (slice, padStart or repeat)"],
      input: `maskCard("4111-1111-1111-1234")`,
      expectedOutput: `"************1234"`,
      starter: `function maskCard(input) {
  // 1. Remove spaces and dashes
  // 2. Keep the last 4 characters, mask the rest with "*"
}
`,
      hints: [
        "`replaceAll(\" \", \"\")` and `replaceAll(\"-\", \"\")` remove separators.",
        "`digits.slice(-4)` gives the visible part.",
        "`visible.padStart(digits.length, \"*\")` fills the rest with stars.",
      ],
      tests: [
        { description: "masks a spaced card number", call: `maskCard("4111 1111 1111 1234")`, expected: "************1234" },
        { description: "masks a dashed card number", call: `maskCard("4111-1111-1111-1234")`, expected: "************1234" },
        { description: "short input unchanged", call: `maskCard("123")`, expected: "123" },
        { description: "exactly four digits unchanged", call: `maskCard("12 34")`, expected: "1234", hidden: true },
      ],
      solution: `function maskCard(input) {
  const digits = input.replaceAll(" ", "").replaceAll("-", "");
  if (digits.length <= 4) return digits;
  return digits.slice(-4).padStart(digits.length, "*");
}`,
      explanation: "After stripping separators, `slice(-4)` takes the last four digits and `padStart` grows the string back to its original length using `*`. Each step returns a new string, so the input is never modified.",
    },
    {
      kind: "code",
      id: "stl-ex-truncate",
      title: "Truncate by user-visible characters",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `truncate(text, max)` that returns `text` unchanged if it has at most `max` **grapheme clusters**, otherwise its first `max - 1` graphemes followed by `\"…\"` (a single ellipsis character). Emoji with modifiers must never be cut in half. Use `Intl.Segmenter`.",
      requirements: ["Count grapheme clusters, not code units", "Total result length (in graphemes) must be exactly `max` when truncating", "Do not split emoji"],
      input: `truncate("Hello 👋🏽 world", 7)`,
      expectedOutput: `"Hello 👋🏽…" (7 graphemes)`,
      starter: `function truncate(text, max) {
  return text.length > max ? text.slice(0, max - 1) + "…" : text;
}
`,
      hints: [
        "Create `new Intl.Segmenter(\"en\", { granularity: \"grapheme\" })`.",
        "`[...segmenter.segment(text)].map((s) => s.segment)` gives an array of graphemes.",
        "Compare that array's length with `max`, then `slice(0, max - 1).join(\"\") + \"…\"`.",
      ],
      tests: [
        { description: "short text unchanged", call: `truncate("Hi", 5)`, expected: "Hi" },
        { description: "plain ASCII truncation", call: `truncate("JavaScript", 5)`, expected: "Java…" },
        { description: "does not cut an emoji with a skin tone", call: `truncate("Hello 👋🏽 world", 8)`, expected: "Hello 👋🏽…" },
        { description: "emoji-only string at the limit is unchanged", call: `truncate("👍🏽👍🏽👍🏽", 3)`, expected: "👍🏽👍🏽👍🏽", hidden: true },
      ],
      solution: `function truncate(text, max) {
  const segmenter = new Intl.Segmenter("en", { granularity: "grapheme" });
  const graphemes = [...segmenter.segment(text)].map((s) => s.segment);
  if (graphemes.length <= max) return text;
  return graphemes.slice(0, max - 1).join("") + "…";
}`,
      explanation: "`Intl.Segmenter` splits text into the units a user perceives as characters, so a thumbs-up with a skin-tone modifier (4 code units) counts as one grapheme. The starter uses `length`/`slice`, which count UTF-16 code units: it truncates too early and can cut a surrogate pair in half.",
    },
    {
      kind: "code",
      id: "stl-ex-dedent",
      title: "Write a `dedent` tagged template",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write a tag function `dedent` that interpolates values normally, then removes the first line if it is empty, the last line if it contains only whitespace, and the **common leading indentation** (spaces) from all remaining non-empty lines. This lets you write indented multi-line templates inside nested code.",
      requirements: ["Interpolate values in order", "Strip one leading empty line and one trailing whitespace-only line", "Remove the smallest indentation shared by non-empty lines"],
      input: "dedent`\\n    a\\n      b ${1}\\n    `",
      expectedOutput: `"a\\n  b 1"`,
      starter: `function dedent(strings, ...values) {
  // Build the full text first, then fix indentation
  return strings.join("");
}
`,
      hints: [
        "First build the text: `strings.reduce((acc, s, i) => acc + s + (i < values.length ? values[i] : \"\"), \"\")`.",
        "Split into lines; drop the first if it is `\"\"`, and the last if `line.trim() === \"\"`.",
        "Compute `Math.min(...nonEmptyLines.map((l) => l.length - l.trimStart().length))` and `slice` that many characters off each line.",
      ],
      tests: [
        { description: "removes common indentation", call: "dedent`\n    a\n      b\n    `", expected: "a\n  b" },
        { description: "interpolates values", call: "dedent`\n  Hello ${'Ada'}!\n  Total: ${2 + 3}\n`", expected: "Hello Ada!\nTotal: 5" },
        { description: "keeps blank lines in the middle", call: "dedent`\n    x\n\n    y\n  `", expected: "x\n\ny", hidden: true },
      ],
      solution: `function dedent(strings, ...values) {
  const text = strings.reduce(
    (acc, s, i) => acc + s + (i < values.length ? values[i] : ""),
    ""
  );
  const lines = text.split("\\n");
  if (lines[0] === "") lines.shift();
  if (lines.length && lines[lines.length - 1].trim() === "") lines.pop();
  const indents = lines
    .filter((line) => line.trim() !== "")
    .map((line) => line.length - line.trimStart().length);
  const common = indents.length ? Math.min(...indents) : 0;
  return lines.map((line) => line.slice(common)).join("\\n");
}`,
      explanation: "The tag first rebuilds the full string from its static parts and values, then post-processes it line by line. Blank lines are excluded when computing the common indentation (otherwise their indentation of 0 would win) and `slice(common)` on an empty line just yields `\"\"`. Libraries such as `dedent` and `common-tags` use exactly this approach.",
    },
  ],

  quiz: [
    {
      id: "stl-q-immutable",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What is logged?",
      code: { language: "javascript", code: `let word = "cat";\nword[0] = "b";\nword.toUpperCase();\nconsole.log(word);` },
      options: ["bat", "BAT", "cat", "CAT"],
      answer: 2,
      optionNotes: ["Index assignment on a string is ignored (or throws in strict mode).", "Neither change is applied to `word`.", null, "`toUpperCase()` returns a new string that is discarded."],
      explanation: "Strings are immutable. Assigning to an index does nothing in sloppy mode, and `toUpperCase()` returns a new string that is never stored, so `word` is still `\"cat\"`.",
    },
    {
      id: "stl-q-replace",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "This code should turn `\"2024/05/01\"` into `\"2024-05-01\"` but returns `\"2024-05/01\"`. What is the minimal fix?",
      code: { language: "javascript", code: `const iso = "2024/05/01".replace("/", "-");` },
      options: ["Use `replaceAll(\"/\", \"-\")`", "Use `replace(/\\//, \"-\")`", "Use `split(\"/\").join(\"/\")`", "Use `substring`"],
      answer: 0,
      optionNotes: [null, "A regex without the `g` flag still replaces only the first match.", "This joins with `/` again, producing the original string.", "`substring` extracts; it does not replace."],
      explanation: "With a string pattern `replace` only replaces the first occurrence. `replaceAll` (or a regex with the `g` flag) replaces every occurrence.",
    },
    {
      id: "stl-q-length",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does `console.log(\"a😀\".length, [...\"a😀\"].length)` print?",
      options: ["2 2", "3 2", "3 3", "2 3"],
      answer: 1,
      explanation: "`length` counts UTF-16 code units: `a` is 1 and the emoji is a surrogate pair (2), total 3. Spreading iterates by code point, giving 2 elements.",
    },
    {
      id: "stl-q-tag-args",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "In the call below, what does `tag` receive as its first argument?",
      code: { language: "javascript", code: "tag`a${1}b${2}`;" },
      options: ["`[\"a\", \"b\"]`", "`[\"a\", \"b\", \"\"]`", "`\"a1b2\"`", "`[\"a\", 1, \"b\", 2]`"],
      answer: 1,
      explanation: "The strings array always has one more element than there are substitutions. After `${2}` there is an empty static part, so `strings` is `[\"a\", \"b\", \"\"]` and the values are passed separately as `1, 2`.",
    },
    {
      id: "stl-q-slice-neg",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the call so it returns the file extension `\"json\"` from `\"config.json\"`: `\"config.json\".slice(___)`",
      accepted: ["-4", "7"],
      explanation: "`slice(-4)` takes the last four code units. `slice(7)` also works for this specific string, but negative indexes are the idiomatic way to take a suffix.",
    },
    {
      id: "stl-q-normalize",
      format: "boolean",
      category: "concept",
      difficulty: "hard",
      prompt: "Two strings that render identically on screen are always `===` equal in JavaScript.",
      answer: false,
      explanation: "Unicode allows several encodings for the same visible text, such as precomposed `é` (U+00E9) versus `e` + combining accent (U+0301). `===` compares code units, so normalise both strings with `normalize(\"NFC\")` first.",
    },
  ],

  recap: [
    "Strings are immutable sequences of UTF-16 code units; every method returns a new value.",
    "Prefer `slice` and `at` for extraction, `includes`/`startsWith`/`endsWith` for checks.",
    "`replace` with a string pattern changes only the first match; use `replaceAll` for all.",
    "Template literals support multi-line text and `${}` expressions; tagged templates receive static parts and values separately.",
    "`length` counts code units; use `[...str]` for code points and `Intl.Segmenter` for user-perceived characters.",
    "Normalise user text with `normalize(\"NFC\")` before comparing or storing it.",
  ],

  flashcards: [
    { id: "stl-fc-immutable", kind: "concept", front: "Can you change a character of an existing string?", back: "No. Strings are immutable: index assignment is ignored (TypeError in strict mode) and methods return new strings." },
    { id: "stl-fc-replace", kind: "mistake", front: "`\"a.b.c\".replace(\".\", \"/\")` returns?", back: "`\"a/b.c\"`: only the first match is replaced. Use `replaceAll`." },
    { id: "stl-fc-tag", kind: "syntax", front: "Signature of a tag function?", back: "`function tag(strings, ...values)` where `strings.length === values.length + 1` and `strings.raw` holds the unprocessed text." },
    { id: "stl-fc-utf16", kind: "definition", front: "What is a surrogate pair?", back: "Two UTF-16 code units that together encode one code point above U+FFFF (e.g. most emoji). That is why `\"😀\".length === 2`." },
    { id: "stl-fc-segmenter", kind: "interview", front: "How do you count characters the way a user sees them?", back: "`[...new Intl.Segmenter(\"en\", { granularity: \"grapheme\" }).segment(str)].length`" },
  ],

  references: [
    { label: "MDN: String", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String" },
    { label: "MDN: Template literals", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Template_literals" },
    { label: "MDN: Intl.Segmenter", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Segmenter" },
    { label: "MDN: String.prototype.normalize()", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/normalize" },
  ],
};

export default stringsAndTemplateLiterals;
