import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "strings",
  title: "Strings: Immutability, Unicode and Efficient String Building",
  level: "beginner",
  minutes: 40,
  summary: "Work with JavaScript strings efficiently: immutability, UTF-16 code units, character frequency counting, building output, and classic palindrome and compression problems.",
  objectives: [
    "Explain why strings are immutable and what that costs in loops",
    "Distinguish UTF-16 code units from Unicode code points",
    "Count character frequencies with arrays and maps",
    "Solve palindrome and run-length problems with index-based scans",
  ],
  keyConcepts: ["Immutability", "UTF-16 code units", "Code points and surrogate pairs", "Character frequency", "String building", "Expand around center"],

  what: `A **string** is an ordered sequence of characters. In JavaScript, strings are **immutable** primitive values: methods like \`toUpperCase\`, \`slice\` and \`replace\` never change the original, they return a new string.

Internally a JavaScript string is a sequence of **UTF-16 code units** (16-bit numbers). Most common characters take one unit, but emoji and many rarer characters take **two** (a *surrogate pair*). \`str.length\` counts code units, not what a human would call characters.`,

  why: `Strings are everywhere in real systems: parsing CSV and logs, validating input, building URLs and SQL, search features, diffing text. Many interview problems (palindromes, anagrams, compression, substrings) are string problems at heart.

Getting the details wrong causes real bugs: reversing a string with emoji produces garbage, splitting by \`""\` breaks surrogate pairs, and building a large string character by character in some patterns can be needlessly slow. Knowing the cost model lets you choose between index scanning, arrays of characters and frequency tables.`,

  how: `Because strings are immutable, "modifying" a string always means creating a new one:

- Reading \`str[i]\` or \`str.charCodeAt(i)\` is O(1).
- \`slice\`, \`substring\`, \`toUpperCase\`, \`split\` create new strings or arrays: O(length).
- Comparing two strings with \`===\` is O(length) in the worst case.
- Concatenation in a loop: \`s += c\` is optimised by engines with *rope* (cons-string) representations, so it is usually fast, but each flatten is O(n). Collecting pieces in an array and calling \`join("")\` once is the portable O(n) approach.

For character-level algorithms, work with **indices** (\`i\`, \`j\`) rather than creating substrings, and use **frequency tables** (an array of 26 counts for lowercase letters, or a \`Map\` for arbitrary characters).`,

  subtopics: [
    {
      title: "UTF-16, code points and graphemes",
      body: `\`"é".length\` is 1, but \`"😀".length\` is **2** because the emoji is the surrogate pair \`\\uD83D\\uDE00\`. Iterating with \`for...of\` or \`Array.from(str)\` walks **code points**, keeping pairs together. Some visible "characters" (flags, family emoji, letters with combining accents) are several code points; for those, use \`Intl.Segmenter\` to split by **graphemes**.

Interview problems usually restrict input to ASCII or lowercase English letters; say that assumption out loud.`,
      code: {
        language: "javascript",
        code: `const s = "a😀";
s.length;            // 3 (code units)
[...s].length;       // 2 (code points)
s.split("").reverse().join(""); // broken surrogate pair
[...s].reverse().join("");      // "😀a"`,
      },
    },
    {
      title: "Frequency tables",
      body: `Counting characters is the foundation of anagram, permutation and window problems. For lowercase letters, an \`Array(26)\` indexed by \`code - 97\` is fastest and compares in O(26). For arbitrary characters use a \`Map\`. Two strings are anagrams exactly when their frequency tables are equal.`,
      code: {
        language: "javascript",
        code: `function isAnagram(a, b) {
  if (a.length !== b.length) return false;
  const counts = new Array(26).fill(0);
  for (let i = 0; i < a.length; i++) {
    counts[a.charCodeAt(i) - 97]++;
    counts[b.charCodeAt(i) - 97]--;
  }
  return counts.every((c) => c === 0);
}`,
      },
    },
    {
      title: "Building strings efficiently",
      body: `V8 represents \`a + b\` lazily as a **cons string** (a tree node pointing to both halves) and flattens it into contiguous memory when needed, so appending in a loop is usually linear. Prepending in a loop, or repeatedly slicing and concatenating in the middle, still copies O(n) characters per step. When in doubt, push parts into an array and \`join\` once, or use \`Array.prototype.map(...).join("")\`.`,
    },
    {
      title: "Comparing and sorting strings",
      body: `\`<\` and \`>\` compare strings by UTF-16 code unit values, so \`"Z" < "a"\` is true and \`"10" < "9"\` is true. For human-facing sorting, use \`a.localeCompare(b)\` or an \`Intl.Collator\`, which handle case, accents and (with \`numeric: true\`) numbers in strings.`,
    },
  ],

  syntax: {
    body: "Frequently used string operations and their costs (n = string length).",
    code: {
      language: "javascript",
      code: `const s = "Hello, World";
s[0];                  // "H"        O(1)
s.charCodeAt(0);       // 72         O(1)
s.length;              // 12         O(1)
s.slice(0, 5);         // "Hello"    O(k)
s.toLowerCase();       // new string O(n)
s.split(", ");         // [ 'Hello', 'World' ]   O(n)
s.includes("World");   // true       O(n·m) worst case
[..."abc"].reverse().join(""); // "cba" O(n)
"ab".repeat(3);        // "ababab"
String.fromCharCode(97 + 2);   // "c"`,
    },
  },

  examples: [
    {
      id: "immutability",
      title: "Strings are immutable",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const word = "cat";
word[0] = "b";               // silently ignored (TypeError in strict mode)
console.log(word);

const upper = word.toUpperCase();
console.log(word, upper);

const chars = word.split("");
chars[0] = "b";               // arrays are mutable
console.log(chars.join(""));`,
      expectedOutput: `cat
cat CAT
bat`,
      explanation: "Index assignment on a string has no effect (in sloppy mode; strict mode throws). Methods return new strings. To edit characters, convert to an array, modify it, and join back.",
    },
    {
      id: "unicode-length",
      title: "length counts code units, not characters",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const text = "hi 👋";
console.log(text.length);
console.log([...text].length);
console.log(text.codePointAt(3).toString(16));
console.log([...text].reverse().join(""));`,
      expectedOutput: `5
4
1f44b
👋 ih`,
      explanation: "The waving-hand emoji is U+1F44B, outside the 16-bit range, so UTF-16 encodes it as two code units. Spreading the string iterates by code point, which keeps the pair together when reversing.",
    },
    {
      id: "frequency-map",
      title: "Most frequent character with a Map",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function mostFrequent(str) {
  const counts = new Map();
  let best = null;
  let bestCount = 0;
  for (const ch of str) {
    const c = (counts.get(ch) ?? 0) + 1;
    counts.set(ch, c);
    if (c > bestCount) {
      best = ch;
      bestCount = c;
    }
  }
  return [best, bestCount];
}

console.log(mostFrequent("mississippi"));
console.log(mostFrequent("🍕🍔🍕"));`,
      expectedOutput: `[ 's', 4 ]
[ '🍕', 2 ]`,
      explanation: "A single pass updates counts and the running best. Using `for...of` handles emoji correctly. Ties go to the character that reached the count first: 's' and 'i' both appear 4 times, but 's' reaches 4 at index 6, before 'i' does at index 10.",
    },
    {
      id: "slugify",
      title: "Real-world: building a URL slug",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `function slugify(title) {
  return title
    .normalize("NFKD")                 // split accents from letters
    .replace(/[\\u0300-\\u036f]/g, "")   // drop the accents
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")       // runs of other chars -> one dash
    .replace(/^-+|-+$/g, "");          // trim dashes
}

console.log(slugify("Crème Brûlée: A Recipe!"));
console.log(slugify("  10 Tips & Tricks  "));`,
      expectedOutput: `creme-brulee-a-recipe
10-tips-tricks`,
      explanation: "Unicode normalisation (NFKD) separates base letters from combining accents, which are then removed. Each `replace` is a linear pass, so the whole pipeline is O(n). This is how CMSs generate stable, ASCII-only URLs from titles.",
    },
  ],

  internals: `### String representations in V8

V8 has several internal string types that all look identical from JavaScript:

- **Sequential strings**: contiguous one-byte (Latin-1) or two-byte (UTF-16) buffers. Pure-ASCII strings use one byte per character to save memory.
- **Cons strings**: the result of \`a + b\`, stored as a pair of pointers. They are *flattened* into a sequential string the first time you index into them.
- **Sliced strings**: \`slice\`/\`substring\` of a long string may reference the parent instead of copying. This saves time but can keep a huge parent string alive in memory.
- **Internalized strings**: property names and literals are deduplicated in a string table, making \`===\` on them a pointer comparison.

### Why immutability helps

Immutable strings can be shared safely between variables, used as \`Map\` keys, cached (hash codes are computed once and stored), and passed between functions without defensive copies.

### Hashing strings

\`Map\` and object property lookup hash the string's characters once and cache the hash in the string header, so repeated lookups with the same string are O(1) after the first hash.`,

  mistakes: [
    {
      title: "Reversing with split('')",
      explanation: "`split(\"\")` splits by code unit and breaks surrogate pairs (emoji, many CJK extension characters). Use `[...str]` or `Array.from(str)`.",
      wrong: { language: "javascript", code: `"a😀".split("").reverse().join(""); // "\\uDE00\\uD83Da" (broken)` },
      right: { language: "javascript", code: `[..."a😀"].reverse().join(""); // "😀a"` },
    },
    {
      title: "Creating substrings inside loops",
      explanation: "`s.slice(i)` or `s.substring(i, j)` inside a loop copies characters each time, turning O(n) scans into O(n²). Compare characters by index instead.",
      wrong: { language: "javascript", code: `for (let i = 0; i < s.length; i++) {\n  if (s.slice(i).startsWith(word)) count++; // copies the tail each time\n}` },
      right: { language: "javascript", code: `for (let i = 0; i < s.length; i++) {\n  if (s.startsWith(word, i)) count++; // no copy\n}` },
    },
    {
      title: "Sorting user-visible strings with the default comparator",
      explanation: "The default `sort()` compares UTF-16 code units, so uppercase sorts before lowercase and accented letters go to the end. Use `localeCompare` or `Intl.Collator` for display order.",
    },
  ],

  bestPractices: [
    "State your character-set assumption (ASCII, lowercase letters, full Unicode) before choosing a frequency table.",
    "Scan with indices and `charCodeAt` in hot loops; avoid creating substrings.",
    "Collect output pieces in an array and `join` once when building large strings.",
    "Use `for...of`, spread or `Intl.Segmenter` when correctness for emoji and accents matters.",
    "Normalise (`normalize`, `toLowerCase`) once at the boundary, not repeatedly inside loops.",
  ],

  interview: [
    {
      question: "How do you check whether two strings are anagrams, and what is the complexity?",
      answer: "Compare character frequencies: count with an array of 26 (lowercase letters) or a Map, incrementing for one string and decrementing for the other, then check all counts are zero. O(n) time, O(1) space for a fixed alphabet (O(k) for k distinct characters). Sorting both strings also works in O(n log n).",
      level: "beginner",
    },
    {
      question: "Why does '😀'.length return 2?",
      answer: "JavaScript strings are sequences of UTF-16 code units. Code points above U+FFFF are encoded as a surrogate pair of two code units. `length` counts code units; iterate with `for...of` to get code points.",
      level: "intermediate",
    },
    {
      question: "Find the longest palindromic substring. What approaches exist?",
      answer: "Brute force checks all O(n²) substrings in O(n) each: O(n³). Expand-around-center tries each of the 2n-1 centers and expands while characters match: O(n²) time, O(1) space. DP fills an n×n table of is-palindrome flags: O(n²) time and space. Manacher's algorithm achieves O(n) but is rarely expected.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "str-valid-palindrome",
      title: "Valid palindrome (alphanumeric only)",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`isPalindrome(s)\` that returns \`true\` if \`s\` reads the same forwards and backwards after **ignoring case and every non-alphanumeric character** (only \`a-z\`, \`A-Z\`, \`0-9\` count).

**Constraints**
- 0 ≤ s.length ≤ 2 · 10⁵, ASCII only
- Aim for O(1) extra space: compare with two indices instead of building a cleaned copy.

**Example:** \`isPalindrome("A man, a plan, a canal: Panama")\` → \`true\`.`,
      requirements: ["Ignore case", "Skip non-alphanumeric characters", "An empty or all-punctuation string is a palindrome"],
      input: `isPalindrome("A man, a plan, a canal: Panama")`,
      expectedOutput: "true",
      starter: `function isPalindrome(s) {
  return false;
}
`,
      hints: [
        "Put one index at the start and one at the end.",
        "Move each index inwards past characters that are not letters or digits (a regex like `/[a-z0-9]/i` or char-code checks).",
        "Compare the lower-cased characters; if they differ return false, otherwise move both indices.",
      ],
      tests: [
        { description: "classic sentence", call: `isPalindrome("A man, a plan, a canal: Panama")`, expected: true },
        { description: "not a palindrome", call: `isPalindrome("race a car")`, expected: false },
        { description: "only punctuation", call: `isPalindrome(" .,!")`, expected: true },
        { description: "digits matter", call: `[isPalindrome("0P"), isPalindrome("1a2a1")]`, expected: [false, true], hidden: true },
        { description: "long palindrome", call: `isPalindrome("ab".repeat(50000) + "ba".repeat(50000))`, expected: true, hidden: true },
      ],
      solution: `function isAlnum(code) {
  return (code >= 48 && code <= 57) || // 0-9
         (code >= 65 && code <= 90) || // A-Z
         (code >= 97 && code <= 122);  // a-z
}

function isPalindrome(s) {
  let i = 0;
  let j = s.length - 1;
  while (i < j) {
    while (i < j && !isAlnum(s.charCodeAt(i))) i++;
    while (i < j && !isAlnum(s.charCodeAt(j))) j--;
    if (s[i].toLowerCase() !== s[j].toLowerCase()) return false;
    i++;
    j--;
  }
  return true;
}`,
      explanation: "Two indices skip ignorable characters and compare the remaining ones pairwise. No cleaned copy is created. **Time:** O(n), each index moves at most n steps. **Space:** O(1). The `i < j` guards inside the skip loops prevent the indices crossing on strings that are mostly punctuation.",
    },
    {
      kind: "code",
      id: "str-compress",
      title: "Run-length compression",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`compress(s)\` that replaces each run of repeated characters with the character followed by the run length, **omitting the count when the run length is 1**. If the compressed string is **not shorter** than the original, return the original.

**Constraints**
- 0 ≤ s.length ≤ 10⁵; runs may be longer than 9 (\`"a".repeat(12)\` → \`"a12"\`).
- Build the result in O(n) total time.

**Example:** \`compress("aaabccdddd")\` → \`"a3bc2d4"\`.`,
      requirements: ["Count consecutive runs", "Omit the count 1", "Return the original when compression does not help"],
      input: `compress("aaabccdddd")`,
      expectedOutput: `"a3bc2d4"`,
      starter: `function compress(s) {
  return "";
}
`,
      hints: [
        "Scan with an index `i`; from each `i`, advance `j` while `s[j] === s[i]`. The run length is `j - i`.",
        "Push `s[i]` (and the count if it is greater than 1) into an array of parts, then set `i = j`.",
        "Join the parts once at the end and compare lengths with the original.",
      ],
      tests: [
        { description: "example", call: `compress("aaabccdddd")`, expected: "a3bc2d4" },
        { description: "no gain returns original", call: `compress("abc")`, expected: "abc" },
        { description: "multi-digit run", call: `compress("a".repeat(12) + "b")`, expected: "a12b" },
        { description: "equal length returns original", call: `compress("aabb")`, expected: "aabb", hidden: true },
        { description: "empty string", call: `compress("")`, expected: "", hidden: true },
        { description: "large input", call: `compress("x".repeat(100000))`, expected: "x100000", hidden: true },
      ],
      solution: `function compress(s) {
  const parts = [];
  let i = 0;
  while (i < s.length) {
    let j = i;
    while (j < s.length && s[j] === s[i]) j++;
    const run = j - i;
    parts.push(run > 1 ? s[i] + run : s[i]);
    i = j;
  }
  const out = parts.join("");
  return out.length < s.length ? out : s;
}`,
      explanation: "The outer index jumps to the end of each run, so every character is examined once by `j`: O(n). Collecting parts and joining once keeps string building linear. **Time:** O(n). **Space:** O(n) for the parts and result.",
    },
    {
      kind: "code",
      id: "str-longest-palindrome",
      title: "Longest palindromic substring",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`longestPalindrome(s)\` that returns the longest substring of \`s\` that is a palindrome. If several have the same maximum length, return the one that **starts first**.

**Constraints**
- 0 ≤ s.length ≤ 2000, lowercase letters and digits.
- O(n²) time and O(1) extra space is expected (O(n³) brute force is too slow on hidden tests).

**Example:** \`longestPalindrome("babad")\` → \`"bab"\` (\`"aba"\` has the same length but starts later).`,
      requirements: ["Return a substring of s", "Ties: the leftmost one", "Handle even-length palindromes like 'abba'"],
      input: `longestPalindrome("babad")`,
      expectedOutput: `"bab"`,
      starter: `function longestPalindrome(s) {
  return "";
}
`,
      hints: [
        "Every palindrome mirrors around its center. How many possible centers does a string of length n have?",
        "There are 2n - 1 centers: each character (odd length) and each gap between characters (even length).",
        "Write `expand(left, right)` that grows outwards while `s[left] === s[right]` and returns the bounds. Only replace the best when strictly longer, so ties keep the leftmost.",
      ],
      tests: [
        { description: "odd palindrome, leftmost tie", call: `longestPalindrome("babad")`, expected: "bab" },
        { description: "even palindrome", call: `longestPalindrome("cbbd")`, expected: "bb" },
        { description: "whole string", call: `longestPalindrome("racecar")`, expected: "racecar" },
        { description: "single char and empty", call: `[longestPalindrome("a"), longestPalindrome("")]`, expected: ["a", ""], hidden: true },
        { description: "no repeats: first char", call: `longestPalindrome("abcd")`, expected: "a", hidden: true },
        { description: "2000 chars", call: `longestPalindrome("ab".repeat(500) + "x" + "c".repeat(999)).length`, expected: 999, hidden: true },
      ],
      solution: `function longestPalindrome(s) {
  let bestStart = 0;
  let bestLen = s.length > 0 ? 1 : 0;

  function expand(left, right) {
    while (left >= 0 && right < s.length && s[left] === s[right]) {
      left--;
      right++;
    }
    // the palindrome is s[left+1 .. right-1]
    const len = right - left - 1;
    if (len > bestLen) {
      bestLen = len;
      bestStart = left + 1;
    }
  }

  for (let center = 0; center < s.length; center++) {
    expand(center, center);     // odd length
    expand(center, center + 1); // even length
  }
  return s.slice(bestStart, bestStart + bestLen);
}`,
      explanation: "Each of the 2n-1 centers expands at most n/2 steps, giving O(n²) time with O(1) extra space. Centers are visited left to right and the best is replaced only when strictly longer, so ties keep the earliest start. In the large test, \"abab…a\" gives palindromes of length 999 and the run of 999 c's also has length 999; the earlier one wins, but both have the length 999. **Time:** O(n²). **Space:** O(1) (plus the returned slice).",
    },
  ],

  quiz: [
    {
      id: "str-q1",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does this print?",
      code: { language: "javascript", code: `let s = "dog";\ns.toUpperCase();\nconsole.log(s);` },
      options: ["DOG", "dog", "undefined", "TypeError"],
      answer: 1,
      explanation: "Strings are immutable; `toUpperCase` returns a new string that is discarded here. `s` is unchanged.",
    },
    {
      id: "str-q2",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does `\"🚀x\".length` evaluate to?",
      options: ["2", "3", "4", "1"],
      answer: 1,
      explanation: "The rocket emoji is outside the Basic Multilingual Plane and takes two UTF-16 code units; plus one for 'x' gives 3.",
    },
    {
      id: "str-q3",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which approaches correctly check if two lowercase-ASCII strings are anagrams in O(n) time? (Select all that apply)",
      options: [
        "Compare 26-element count arrays",
        "Sort both strings and compare",
        "Use a Map of counts: increment for one string, decrement for the other, check all zero",
        "Check that every character of `a` is included in `b`",
      ],
      answers: [0, 2],
      optionNotes: [null, "Correct, but O(n log n), not O(n).", null, "Ignores counts: 'aab' and 'abb' would pass."],
      explanation: "Frequency counting is linear. Sorting works but costs O(n log n). Mere inclusion ignores multiplicities.",
    },
    {
      id: "str-q4",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`[\"b\", \"B\", \"a\"].sort()` returns `[\"a\", \"b\", \"B\"]`.",
      answer: false,
      explanation: "The default sort compares UTF-16 code units, and uppercase letters (65-90) come before lowercase (97-122): the result is `[\"B\", \"a\", \"b\"]`.",
    },
  ],

  recap: [
    "Strings are immutable; every transformation creates a new string.",
    "`length` counts UTF-16 code units; use `for...of` or spread for code points.",
    "Index-based scans avoid O(n) substring copies inside loops.",
    "Frequency tables (array of 26 or Map) solve anagram and counting problems in O(n).",
    "Expand-around-center finds the longest palindrome in O(n²) time and O(1) space.",
  ],

  flashcards: [
    { id: "str-fc1", kind: "concept", front: "What is a surrogate pair?", back: "Two UTF-16 code units that together encode one code point above U+FFFF (e.g. most emoji)." },
    { id: "str-fc2", kind: "syntax", front: "Reverse a string safely for emoji", back: "`[...str].reverse().join(\"\")`" },
    { id: "str-fc3", kind: "interview", front: "How many centers for expand-around-center?", back: "2n − 1: n single characters (odd palindromes) and n − 1 gaps (even palindromes)." },
    { id: "str-fc4", kind: "mistake", front: "Why does the default sort put 'Z' before 'a'?", back: "It compares UTF-16 code unit values; use `localeCompare` for human order." },
  ],

  references: [
    { label: "MDN: String", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String" },
    { label: "MDN: UTF-16 characters, Unicode code points, and grapheme clusters", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String#utf-16_characters_unicode_code_points_and_grapheme_clusters" },
    { label: "MDN: Intl.Segmenter", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Segmenter" },
  ],
};

export default lesson;
