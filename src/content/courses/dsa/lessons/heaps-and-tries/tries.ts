import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "tries",
  title: "Tries: Prefix Trees for Autocomplete, Dictionaries and Longest-Prefix Match",
  level: "intermediate",
  minutes: 45,
  summary: "Store strings character by character in a tree of shared prefixes so that insert, lookup and prefix queries cost O(length of the key), independent of how many keys are stored.",
  objectives: [
    "Model a trie node with a children map and an end-of-word marker",
    "Implement insert, search, startsWith and delete with pruning",
    "Build ranked autocomplete by caching suggestions at each node",
    "Use a trie to prune backtracking over a grid of letters",
    "Compare tries with hash sets and explain compressed (radix) tries and longest-prefix match",
  ],
  keyConcepts: ["Trie node", "End-of-word flag", "Prefix query", "Prefix counts", "Delete with pruning", "Autocomplete ranking", "Trie-guided backtracking", "Radix / Patricia trie", "Longest-prefix match"],

  what: `A **trie** (pronounced "try", from re*trie*val; also called a **prefix tree**) stores a set of strings as a tree where each edge is one character. A path from the root spells a prefix; nodes where a stored word ends are flagged (\`isWord\`). Words with a common prefix share the nodes for that prefix: "car", "card" and "care" share \`c → a → r\`.

Operations walk one node per character of the query, so **insert, search and startsWith all cost O(L)** for a key of length L, no matter whether the trie holds ten words or ten million.`,

  why: `A hash set answers "is this exact word present?" in O(L) too, but it cannot answer **prefix questions** without scanning every key: "which words start with *rea*?", "is *cat* a prefix of any word?", "what is the longest stored prefix of this input?". Those questions are everywhere:

- search-box autocomplete and command palettes,
- spell checkers and word games (Boggle, Scrabble solvers),
- routers choosing the most specific route for an IP address (longest-prefix match),
- URL routers in web frameworks (radix trees match \`/users/:id/posts\`),
- tokenisers that greedily match the longest known token.`,

  how: `Each node holds a map from character to child node and a flag marking the end of a word.

- **insert(word):** start at the root; for each character, follow the child or create it; after the last character set \`isWord = true\`.
- **search(word):** follow the characters; if any child is missing return false; at the end return \`isWord\` (reaching the node is not enough: "ca" is a prefix of "car" but not a word).
- **startsWith(prefix):** same walk, but return true as soon as the walk succeeds.
- **delete(word):** unmark \`isWord\`, then remove nodes on the way back up that have no children and are not the end of another word.

Extra per-node data turns the trie into a richer index: a **prefixCount** ("how many words start here?"), a cached **top suggestions** list, or a stored **value** (route, token id, word frequency).`,

  subtopics: [
    {
      title: "Node design: Map vs fixed array of children",
      body: `With a known small alphabet (26 lowercase letters), children can be a fixed array of 26 slots indexed by \`code - 97\`: fastest lookups, but 26 pointers per node even when only one is used. A \`Map\` (or plain object) stores only the children that exist, which is the right default in JavaScript and handles Unicode, digits and punctuation. Iterate with \`for...of\` over the string so surrogate pairs (emoji) stay one character, as discussed in the Strings lesson.`,
      code: {
        language: "javascript",
        code: `// Map-based node: memory proportional to actual children
const node = { children: new Map(), isWord: false };

// Array-based node for a-z only: O(1) indexing, 26 slots per node
const fixed = { children: new Array(26).fill(null), isWord: false };
const index = "k".charCodeAt(0) - 97; // 10`,
      },
    },
    {
      title: "Prefix counts and deletion with pruning",
      body: `Storing \`prefixCount\` on every node (incremented on insert along the path) answers "how many words start with this prefix?" in O(L) instead of walking the whole subtree. It also makes deletion easy: decrement counts along the path, and the first child whose count drops to 0 can be removed together with its whole tail, because no other word passes through it. Without counts you delete recursively, removing a child on the way back if it has no children and is not a word end.`,
    },
    {
      title: "Autocomplete with ranking",
      body: `A naive autocomplete walks to the prefix node and then DFS-collects every word below it: O(L + size of subtree), which can be millions of nodes for a one-letter prefix. Production systems **cache the top-k completions at each node** (updated when frequencies change), making a lookup O(L + k). The cost moves to writes (each insert updates up to L cached lists) and memory, which is the right trade-off because queries vastly outnumber updates. For ranking among many candidates, a size-k heap from the previous lesson keeps the best k.`,
    },
    {
      title: "Trie-guided backtracking (Word Search II)",
      body: `To find which dictionary words appear as paths in a letter grid, running a separate DFS per word repeats the same exploration. Insert all words into a trie, then do one backtracking DFS from each cell while walking the trie in parallel: if the trie has no child for the next letter, **prune** immediately because no word continues that way. Store the full word at its end node, report it once, and delete exhausted leaves so later searches skip them. This combines the backtracking technique from the Recursion and Backtracking module with prefix pruning.`,
    },
    {
      title: "Memory trade-offs and compressed (radix) tries",
      body: `A trie can use far more memory than a hash set: every character may become an object with its own Map. Shared prefixes help, but long unique suffixes ("internationalization") create long chains of single-child nodes. A **radix tree** (compressed trie, Patricia trie) merges each single-child chain into one edge labelled with a substring, so the node count is at most 2n for n keys. Radix trees power Linux's routing table (LC-trie), Redis streams (rax), and HTTP routers such as find-my-way (used by Fastify) and httprouter in Go. Use a plain Set when you only need exact membership.`,
    },
    {
      title: "Longest-prefix match (IP routing)",
      body: `A router holds prefixes such as \`10.0.0.0/8\`, \`10.20.0.0/16\` and \`0.0.0.0/0\`; for each packet it must pick the **most specific** (longest) prefix that matches the destination address. A binary trie over the address bits solves it: walk the bits of the address, remember the last node that carried a route, and stop when the path ends. The same "remember the deepest terminal node seen" walk is used for greedy longest-token matching in tokenisers and for routing \`/api/users/42\` to the most specific handler.`,
    },
  ],

  syntax: {
    body: "A minimal trie with a Map of children per node.",
    code: {
      language: "javascript",
      code: `class Trie {
  root = { children: new Map(), isWord: false };

  insert(word) {
    let node = this.root;
    for (const ch of word) {
      if (!node.children.has(ch)) node.children.set(ch, { children: new Map(), isWord: false });
      node = node.children.get(ch);
    }
    node.isWord = true;
  }

  find(prefix) {           // shared walk for search and startsWith
    let node = this.root;
    for (const ch of prefix) {
      node = node.children.get(ch);
      if (!node) return null;
    }
    return node;
  }

  search(word) { return this.find(word)?.isWord === true; }
  startsWith(prefix) { return this.find(prefix) !== null; }
}`,
    },
  },

  examples: [
    {
      id: "trie-basic",
      title: "Insert, search and startsWith",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `class TrieNode {
  constructor() {
    this.children = new Map(); // char -> TrieNode
    this.isWord = false;
  }
}

class Trie {
  constructor() { this.root = new TrieNode(); }
  insert(word) {
    let node = this.root;
    for (const ch of word) {
      if (!node.children.has(ch)) node.children.set(ch, new TrieNode());
      node = node.children.get(ch);
    }
    node.isWord = true;
  }
  #walk(s) {
    let node = this.root;
    for (const ch of s) {
      node = node.children.get(ch);
      if (!node) return null;
    }
    return node;
  }
  search(word) { return this.#walk(word)?.isWord === true; }
  startsWith(prefix) { return this.#walk(prefix) !== null; }
}

const t = new Trie();
for (const w of ["car", "card", "care", "cat", "dog"]) t.insert(w);
console.log(t.search("car"), t.search("ca"), t.startsWith("ca"), t.startsWith("cow"));
console.log("children of root:", [...t.root.children.keys()]);
console.log("children after 'car':", [...t.root.children.get("c").children.get("a").children.get("r").children.keys()]);`,
      expectedOutput: `true false true false
children of root: [ 'c', 'd' ]
children after 'car': [ 'd', 'e' ]`,
      explanation: "\"ca\" exists as a path (so `startsWith` is true) but no word ends there (so `search` is false). Five words share nodes: \"car\", \"card\", \"care\" and \"cat\" all start with the same `c → a` nodes, and the node for \"car\" is both a word end and the parent of `d` and `e`.",
    },
    {
      id: "trie-prefix-count-delete",
      title: "Prefix counts and deletion with pruning",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `class Trie {
  constructor() { this.root = { children: new Map(), isWord: false, prefixCount: 0 }; }
  insert(word) {
    if (this.has(word)) return;
    let node = this.root;
    node.prefixCount++;
    for (const ch of word) {
      if (!node.children.has(ch)) node.children.set(ch, { children: new Map(), isWord: false, prefixCount: 0 });
      node = node.children.get(ch);
      node.prefixCount++;
    }
    node.isWord = true;
  }
  has(word) {
    let node = this.root;
    for (const ch of word) if (!(node = node.children.get(ch))) return false;
    return node.isWord;
  }
  countPrefix(prefix) {
    let node = this.root;
    for (const ch of prefix) if (!(node = node.children.get(ch))) return 0;
    return node.prefixCount;
  }
  delete(word) {
    if (!this.has(word)) return false;
    let node = this.root;
    node.prefixCount--;
    for (const ch of word) {
      const child = node.children.get(ch);
      if (--child.prefixCount === 0) {   // no other word uses this branch
        node.children.delete(ch);        // prune the whole tail at once
        return true;
      }
      node = child;
    }
    node.isWord = false;
    return true;
  }
  nodeCount(node = this.root) {
    let n = 1;
    for (const c of node.children.values()) n += this.nodeCount(c);
    return n;
  }
}

const t = new Trie();
["tea", "team", "teal", "ten", "to"].forEach((w) => t.insert(w));
console.log("te*:", t.countPrefix("te"), "| nodes:", t.nodeCount());
t.delete("team");
console.log("after delete team -> te*:", t.countPrefix("te"), "| nodes:", t.nodeCount(), "| has tea:", t.has("tea"));
t.delete("tea");
console.log("after delete tea  -> te*:", t.countPrefix("te"), "| has teal:", t.has("teal"), "| has tea:", t.has("tea"));
console.log("delete missing:", t.delete("xyz"));`,
      expectedOutput: `te*: 4 | nodes: 8
after delete team -> te*: 3 | nodes: 7 | has tea: true
after delete tea  -> te*: 2 | has teal: true | has tea: false
delete missing: false`,
      explanation: "Each node counts how many stored words pass through it, so `countPrefix` is a single O(L) walk. Deleting \"team\" drops the count of the `m` node to 0, so that node (and anything below it) is removed. Deleting \"tea\" only clears the flag, because \"teal\" still passes through the `a` node. Duplicate inserts are ignored so counts stay correct.",
    },
    {
      id: "trie-word-search",
      title: "Trie-guided backtracking: find dictionary words in a grid",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function findWords(board, words) {
  // Build a trie; store the full word at its terminal node.
  const root = { children: new Map(), word: null };
  for (const w of words) {
    let node = root;
    for (const ch of w) {
      if (!node.children.has(ch)) node.children.set(ch, { children: new Map(), word: null });
      node = node.children.get(ch);
    }
    node.word = w;
  }

  const rows = board.length, cols = board[0].length;
  const found = [];
  let visits = 0;

  function dfs(r, c, parent) {
    const ch = board[r][c];
    const node = parent.children.get(ch);
    if (!node) return;                         // prune: no word continues this way
    visits++;
    if (node.word) { found.push(node.word); node.word = null; } // report once
    board[r][c] = "#";                         // mark visited (backtracking)
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nr = r + dr, nc = c + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && board[nr][nc] !== "#") dfs(nr, nc, node);
    }
    board[r][c] = ch;                          // undo
    if (node.children.size === 0 && !node.word) parent.children.delete(ch); // trim exhausted branch
  }

  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) dfs(r, c, root);
  return { found: found.sort(), visits };
}

const board = [
  ["o", "a", "a", "n"],
  ["e", "t", "a", "e"],
  ["i", "h", "k", "r"],
  ["i", "f", "l", "v"],
];
const result = findWords(board, ["oath", "pea", "eat", "rain", "hike"]);
console.log(result.found);
console.log("cells expanded:", result.visits);`,
      expectedOutput: `[ 'eat', 'oath' ]
cells expanded: 11`,
      explanation: "One DFS explores the grid for all words at once, walking the trie alongside. Only 11 cell expansions happen because any path whose letters are not a dictionary prefix is cut off immediately, and found words' branches are deleted so they are never explored again. Marking the cell with `#` and restoring it afterwards is the choose / explore / un-choose pattern from backtracking.",
    },
    {
      id: "trie-longest-prefix-match",
      title: "Longest-prefix match on a binary trie (IP routing)",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Longest-prefix match: the core lookup of an IP routing table.
function ipToBits(ip) {
  return ip.split(".").map((o) => Number(o).toString(2).padStart(8, "0")).join("");
}

class RoutingTable {
  constructor() { this.root = { 0: null, 1: null, route: null }; }
  add(cidr, nextHop) {
    const [ip, len] = cidr.split("/");
    const bits = ipToBits(ip).slice(0, Number(len));
    let node = this.root;
    for (const b of bits) node = node[b] ??= { 0: null, 1: null, route: null };
    node.route = cidr + " via " + nextHop;
  }
  lookup(ip) {
    let node = this.root;
    let best = node.route;                 // a 0.0.0.0/0 default route lives at the root
    for (const b of ipToBits(ip)) {
      node = node[b];
      if (!node) break;
      if (node.route) best = node.route;   // remember the longest match so far
    }
    return best;
  }
}

const table = new RoutingTable();
table.add("0.0.0.0/0", "isp-gateway");
table.add("10.0.0.0/8", "corp-core");
table.add("10.20.0.0/16", "eu-west");
table.add("10.20.30.0/24", "db-subnet");

for (const ip of ["10.20.30.7", "10.20.99.1", "10.1.2.3", "8.8.8.8"]) {
  console.log(ip.padEnd(12), "->", table.lookup(ip));
}`,
      expectedOutput: `10.20.30.7   -> 10.20.30.0/24 via db-subnet
10.20.99.1   -> 10.20.0.0/16 via eu-west
10.1.2.3     -> 10.0.0.0/8 via corp-core
8.8.8.8      -> 0.0.0.0/0 via isp-gateway`,
      explanation: "The alphabet is just {0, 1} and a key is at most 32 bits, so a lookup is at most 32 steps regardless of table size. The walk remembers the deepest node that carried a route, which is the most specific matching prefix. Real routers compress the single-child chains (LC-tries, Patricia tries) or use multi-bit strides to cut the number of memory accesses.",
    },
    {
      id: "trie-autocomplete",
      title: "Real-world: ranked autocomplete with cached suggestions",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Autocomplete: each node caches the top suggestions for its prefix.
class Autocomplete {
  constructor(limit = 3) {
    this.limit = limit;
    this.root = { children: new Map(), top: [] };
    this.freq = new Map();
  }
  record(query) {
    const count = (this.freq.get(query) ?? 0) + 1;
    this.freq.set(query, count);
    let node = this.root;
    for (const ch of query) {
      if (!node.children.has(ch)) node.children.set(ch, { children: new Map(), top: [] });
      node = node.children.get(ch);
      this.#updateTop(node, query);
    }
  }
  #updateTop(node, query) {
    if (!node.top.includes(query)) node.top.push(query);
    node.top.sort((a, b) => this.freq.get(b) - this.freq.get(a) || a.localeCompare(b));
    if (node.top.length > this.limit) node.top.length = this.limit;
  }
  suggest(prefix) {
    let node = this.root;
    for (const ch of prefix) {
      node = node.children.get(ch);
      if (!node) return [];
    }
    return node.top.map((q) => q + " (" + this.freq.get(q) + ")");
  }
}

const ac = new Autocomplete(3);
const log = ["react hooks", "redis", "react", "regex", "react", "redis", "react hooks", "react", "rust"];
log.forEach((q) => ac.record(q));
console.log(ac.suggest("re"));
console.log(ac.suggest("rea"));
console.log(ac.suggest("ru"));
console.log(ac.suggest("x"));`,
      expectedOutput: `[ 'react (3)', 'react hooks (2)', 'redis (2)' ]
[ 'react (3)', 'react hooks (2)' ]
[ 'rust (1)' ]
[]`,
      explanation: "Each node keeps at most `limit` best queries for its prefix, so `suggest` is O(L + k) no matter how many queries share the prefix. Recording a query updates the cached lists on its path only, which is correct because only that query's frequency changed. Ties are broken alphabetically to keep results deterministic. Search engines do the same with precomputed, periodically rebuilt top-k lists.",
    },
  ],

  visualization: {
    id: "dsa-hash-table",
    caption: "Compare a trie with a hash table: the hash table jumps straight to a bucket for an exact key but scatters similar keys (\"car\" and \"card\" land in unrelated buckets), so it cannot answer prefix questions. A trie keeps \"car\" and \"card\" on the same path, at the cost of one node per distinct prefix character.",
  },

  internals: `### Complexity

| Operation | Trie | Hash set |
|---|---|---|
| insert / exact lookup | O(L) | O(L) to hash, O(1) average probe |
| startsWith(prefix) | O(L) | O(n · L), scan every key |
| list words with prefix | O(L + output size) | O(n · L) |
| longest stored prefix of input | O(L) | O(L²), try every prefix |
| memory | O(total characters) nodes, each with a Map | O(total characters) in flat strings |

### Why tries are memory-hungry in JavaScript

Every node is an object plus a \`Map\`; an empty V8 Map costs on the order of 100+ bytes, so a trie of a 200,000-word dictionary (about 500,000 nodes) can take tens of megabytes, while the same words in a \`Set\` take a few. Mitigations: plain objects or fixed arrays for small alphabets, radix compression, or a **DAWG / FST** (directed acyclic word graph, finite state transducer) that also shares *suffixes*; Lucene stores its term dictionary as an FST for this reason.

### Cache behaviour

Each character step is a pointer dereference to a different object, which is cache-unfriendly compared with hashing a contiguous string. That is why exact lookups are usually faster in a hash set even though both are O(L). Choose a trie for prefix and ordered-by-prefix operations, not for plain membership.

### Ordered iteration

A DFS that visits children in sorted character order yields the stored words in **lexicographic order**, which gives a trie-based sort in O(total characters). With a Map you must sort the keys (Maps iterate in insertion order) or use an array-indexed node.`,

  mistakes: [
    {
      title: "Treating 'path exists' as 'word exists'",
      explanation: "Reaching the node for \"ca\" only proves some word starts with \"ca\". `search` must also check the end-of-word flag.",
      wrong: { language: "javascript", code: `search(word) {\n  return this.find(word) !== null; // true for every prefix\n}` },
      right: { language: "javascript", code: `search(word) {\n  const node = this.find(word);\n  return node !== null && node.isWord;\n}` },
    },
    {
      title: "Deleting a node that other words still use",
      explanation: "Removing the whole path of \"tea\" also removes \"team\" and \"teal\". Only clear the flag, then prune child nodes that have no children and are not another word's end (or whose prefix count reaches zero).",
      wrong: { language: "javascript", code: `delete(word) {\n  this.root.children.delete(word[0]); // wipes every word starting with that letter\n}` },
      right: { language: "javascript", code: `delete(word, node = this.root, i = 0) {\n  if (i === word.length) { node.isWord = false; return node.children.size === 0; }\n  const child = node.children.get(word[i]);\n  if (!child) return false;\n  if (this.delete(word, child, i + 1) && !child.isWord) node.children.delete(word[i]);\n  return node.children.size === 0 && !node.isWord;\n}` },
    },
    {
      title: "Reporting the same word many times in grid search",
      explanation: "In Word Search II a word can be reachable from several starting cells. Store the word at its terminal node and clear it after the first report (or collect into a Set).",
    },
    {
      title: "Using a trie when a Set would do",
      explanation: "If you only ever ask \"is this exact string present?\", a `Set` is simpler, faster in practice and uses far less memory. Tries pay off when prefix queries are required.",
    },
  ],

  bestPractices: [
    "Choose the node representation by alphabet: Map for general text, fixed arrays for small known alphabets like a–z or bits.",
    "Iterate keys with `for...of` so multi-unit characters (emoji, accented letters) stay single edges, and normalise case and Unicode (`normalize('NFC')`) before inserting.",
    "Store extra per-node data (prefix counts, cached top-k, values) to make the queries you need O(L).",
    "Store the full word at its terminal node in search problems, so you do not rebuild strings along every path.",
    "Prune exhausted branches during backtracking to avoid re-exploring finished words.",
    "Reach for radix compression or a Set when memory matters and prefix queries are rare.",
  ],

  interview: [
    {
      question: "When would you use a trie instead of a hash set?",
      answer: "When you need prefix operations: autocomplete, \"does any word start with X\", counting words with a prefix, longest-prefix match, or pruning a search (Word Search II, Boggle). For exact membership only, a hash set is simpler, faster in practice and much smaller.",
      level: "beginner",
    },
    {
      question: "What is the time and space complexity of building a trie from n words of average length L?",
      answer: "Time O(n · L): each character is visited once. Space O(n · L) nodes in the worst case (no shared prefixes), each with its children structure; shared prefixes reduce it. A fixed 26-slot array per node multiplies memory by the alphabet size, a Map only by the actual branching.",
      level: "intermediate",
    },
    {
      question: "How does Word Search II use a trie to beat running Word Search once per word?",
      answer: "Insert all words into a trie and run one backtracking DFS from every cell, advancing in the trie with each letter. If the trie has no child for the next letter the path is abandoned immediately, so the search only follows dictionary prefixes. Found words are recorded at terminal nodes and their branches pruned. Running a separate DFS per word repeats the same exploration W times.",
      level: "advanced",
    },
    {
      question: "How would you design autocomplete for a search box with millions of queries?",
      answer: "A trie (often radix-compressed) keyed by normalised query text, where each node caches the top-k completions by score (frequency, recency, personalisation). Lookups are O(prefix length + k). Scores are aggregated offline from logs and the structure rebuilt or patched periodically; the service is sharded by prefix and the hottest short prefixes are cached at the edge. Debounce requests on the client.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "trie-implement",
      title: "Implement a trie",
      difficulty: "easy",
      language: "javascript",
      prompt: `Implement a class \`Trie\` with:

- \`insert(word)\`: add a word
- \`search(word)\`: true only if that exact word was inserted
- \`startsWith(prefix)\`: true if any inserted word starts with \`prefix\`

**Constraints**
- Words contain lowercase letters, 1 ≤ length ≤ 2,000; up to 3 · 10⁴ calls in total.
- Each call must be O(L) for a word or prefix of length L.

**Example:** insert "apple" → \`search("apple")\` true, \`search("app")\` false, \`startsWith("app")\` true.`,
      requirements: ["Use a tree of nodes with children and an end-of-word flag", "search and startsWith run in O(L)", "Do not store all words in an array and scan them"],
      input: `insert("apple"); search("app"); startsWith("app")`,
      expectedOutput: "false, true",
      starter: `class Trie {
  constructor() {
    this.root = { children: new Map(), isWord: false };
  }
  insert(word) {
    // Walk/create one child node per character, then mark the last node as a word end.
  }
  search(word) {
    // Walk the characters; true only if the path exists AND ends on a word node.
    return false;
  }
  startsWith(prefix) {
    // Walk the characters; true if the whole path exists.
    return false;
  }
}
`,
      hints: [
        "Each node needs two things: a way to find the child for a character, and a flag saying whether a word ends here.",
        "Write one helper that walks a string from the root and returns the final node (or null if a character is missing). Both queries use it.",
        "search checks the returned node's flag; startsWith only checks that the node exists.",
      ],
      tests: [
        { description: "word vs prefix", call: `(() => { const t = new Trie(); t.insert("apple"); return [t.search("apple"), t.search("app"), t.startsWith("app")]; })()`, expected: [true, false, true] },
        { description: "insert the prefix later", call: `(() => { const t = new Trie(); t.insert("apple"); t.insert("app"); return [t.search("app"), t.search("appl"), t.startsWith("apples")]; })()`, expected: [true, false, false] },
        { description: "missing branches", call: `(() => { const t = new Trie(); t.insert("cat"); return [t.search("dog"), t.startsWith("ca"), t.startsWith("cb")]; })()`, expected: [false, true, false] },
        { description: "words sharing prefixes", call: `(() => { const t = new Trie(); ["car", "card", "care"].forEach((w) => t.insert(w)); return [t.search("car"), t.search("ca"), t.search("cards"), t.startsWith("card")]; })()`, expected: [true, false, false, true], hidden: true },
        { description: "longer word does not match shorter query", call: `(() => { const t = new Trie(); t.insert("abc"); return [t.search("ab"), t.search("abcd"), t.startsWith("abcd")]; })()`, expected: [false, false, false], hidden: true },
        { description: "30,000 operations on long words", call: `(() => { const t = new Trie(); const base = "a".repeat(1000); for (let i = 0; i < 10000; i++) t.insert(base + i); let ok = 0; for (let i = 0; i < 10000; i++) { if (t.search(base + i)) ok++; if (t.startsWith(base + (i % 10))) ok++; } return ok; })()`, expected: 20000, hidden: true },
      ],
      solution: `class Trie {
  constructor() {
    this.root = { children: new Map(), isWord: false };
  }
  insert(word) {
    let node = this.root;
    for (const ch of word) {
      if (!node.children.has(ch)) node.children.set(ch, { children: new Map(), isWord: false });
      node = node.children.get(ch);
    }
    node.isWord = true;
  }
  find(s) {
    let node = this.root;
    for (const ch of s) {
      node = node.children.get(ch);
      if (!node) return null;
    }
    return node;
  }
  search(word) {
    const node = this.find(word);
    return node !== null && node.isWord;
  }
  startsWith(prefix) {
    return this.find(prefix) !== null;
  }
}`,
      explanation: "Every operation walks at most one node per character, so each call is O(L) independent of how many words are stored. The shared `find` helper keeps the walking logic in one place; the only difference between the queries is whether the end-of-word flag must be set. **Time:** O(L) per call. **Space:** O(total characters inserted) nodes in the worst case. The starter swapped the two checks and scanned every word.",
    },
    {
      kind: "code",
      id: "trie-replace-words",
      title: "Replace words with their shortest root",
      difficulty: "medium",
      language: "javascript",
      prompt: `Given a \`dictionary\` of roots and a \`sentence\` of space-separated lowercase words, write \`replaceWords(dictionary, sentence)\` that replaces each word with the **shortest** dictionary root that is a prefix of it. Words with no root stay unchanged.

**Constraints**
- 0 ≤ dictionary.length ≤ 1,000 (roots of length ≤ 100); sentence length ≤ 10⁶ characters.
- Target O(total characters): for each word, stop as soon as the first (shortest) root is found.

**Example:** \`replaceWords(["cat", "bat", "rat"], "the cattle was rattled by the battery")\` → \`"the cat was rat by the bat"\`.`,
      requirements: ["Build a trie of the roots", "Walk each word only until the first root ends", "Preserve word order and single spaces"],
      input: `replaceWords(["cat", "bat", "rat"], "the cattle was rattled by the battery")`,
      expectedOutput: `"the cat was rat by the bat"`,
      starter: `function replaceWords(dictionary, sentence) {
  return sentence
    .split(" ")
    .map((word) => dictionary.find((root) => word.startsWith(root)) ?? word)
    .join(" ");
}
`,
      hints: [
        "Checking every root against every word is O(words × roots × length). A trie lets you test all roots at once while reading the word.",
        "Insert every root into a trie with an end marker. For each word, walk the trie character by character.",
        "Return the prefix as soon as you reach a node marked as a root end; if the walk falls off the trie, keep the word.",
      ],
      tests: [
        { description: "example", call: `replaceWords(["cat", "bat", "rat"], "the cattle was rattled by the battery")`, expected: "the cat was rat by the bat" },
        { description: "shortest root wins", call: `replaceWords(["a", "aa", "aaa"], "aaaa aab b")`, expected: "a a b" },
        { description: "empty dictionary", call: `replaceWords([], "hello world")`, expected: "hello world" },
        { description: "root order in the dictionary does not matter", call: `replaceWords(["catt", "cat"], "cattle cat ca")`, expected: "cat cat ca", hidden: true },
        { description: "root longer than the word", call: `replaceWords(["applepie"], "apple applepies")`, expected: "apple applepie", hidden: true },
        { description: "5,000 roots and 20,000 words", call: `(() => { const dict = Array.from({ length: 5000 }, (_, i) => "w" + i.toString(36)); const s = Array.from({ length: 20000 }, (_, i) => "w" + (i % 7000).toString(36) + "xyz").join(" "); const r = replaceWords(dict, s).split(" "); return [r.length, r[0], r[1], r[6999]]; })()`, expected: [20000, "w0", "w1", "w5"], hidden: true },
      ],
      solution: `function replaceWords(dictionary, sentence) {
  const root = new Map();
  const END = "$";
  for (const w of dictionary) {
    let node = root;
    for (const ch of w) {
      if (!node.has(ch)) node.set(ch, new Map());
      node = node.get(ch);
    }
    node.set(END, true);
  }
  return sentence
    .split(" ")
    .map((word) => {
      let node = root;
      for (let i = 0; i < word.length; i++) {
        node = node.get(word[i]);
        if (!node) break;
        if (node.has(END)) return word.slice(0, i + 1); // shortest root wins
      }
      return word;
    })
    .join(" ");
}`,
      explanation: "Walking a word through the trie tests every root simultaneously, and the first end marker met is by construction the shortest matching root, so the walk can stop there. \"$\" is safe as an end marker because inputs are lowercase letters. **Time:** O(D + S) where D is the total length of the roots and S the sentence length. **Space:** O(D) for the trie. The starter returned the first root in dictionary order rather than the shortest, and scanned all roots per word.",
    },
    {
      kind: "code",
      id: "trie-word-search-ii",
      title: "Word Search II",
      difficulty: "hard",
      language: "javascript",
      prompt: `Given an m × n \`board\` of lowercase letters and a list of \`words\`, write \`findWords(board, words)\` that returns all words that can be formed by a path of **horizontally or vertically adjacent** cells, using each cell at most once per word. Return the found words **sorted alphabetically**, each once. Leave the board unchanged when you return.

**Constraints**
- 1 ≤ m, n ≤ 12; 1 ≤ words.length ≤ 3 · 10⁴; 1 ≤ word length ≤ 10; words may repeat.
- Running a separate grid search for every word is too slow at these limits; share work with a trie.

**Example:** board \`[["o","a","a","n"],["e","t","a","e"],["i","h","k","r"],["i","f","l","v"]]\`, words \`["oath","pea","eat","rain"]\` → \`["eat","oath"]\`.`,
      requirements: ["Build a trie from the words", "Backtracking DFS from every cell that walks the trie in parallel", "No cell reused within one path; board restored afterwards", "Each word reported once, sorted"],
      input: `findWords(board, ["oath","pea","eat","rain"])`,
      expectedOutput: `["eat","oath"]`,
      starter: `function findWords(board, words) {
  // Only checks whether each word's letters appear somewhere on the board.
  const letters = new Set(board.flat());
  return words.filter((w) => [...w].every((ch) => letters.has(ch))).sort();
}
`,
      hints: [
        "Insert all words into a trie and store the complete word on its terminal node.",
        "DFS(r, c, trieNode): look up the cell's letter among trieNode's children; if absent, return immediately. Otherwise mark the cell (e.g. '#'), recurse into the four neighbours with the child node, then restore the letter.",
        "When a node holding a word is reached, push the word and set the node's word to null so it is reported once. Optionally delete child nodes that become empty to prune later searches.",
      ],
      tests: [
        { description: "example", call: `findWords([["o","a","a","n"],["e","t","a","e"],["i","h","k","r"],["i","f","l","v"]], ["oath","pea","eat","rain"])`, expected: ["eat", "oath"] },
        { description: "cells cannot be reused", call: `findWords([["a","b"],["c","d"]], ["abcb","abdc","acdb","ab","ba"])`, expected: ["ab", "abdc", "acdb", "ba"] },
        { description: "single cell and duplicate words", call: `findWords([["a"]], ["a","a","b"])`, expected: ["a"] },
        { description: "board is restored", call: `(() => { const b = [["a","b"],["c","d"]]; findWords(b, ["abdc", "x"]); return b; })()`, expected: [["a", "b"], ["c", "d"]], hidden: true },
        { description: "no words found", call: `findWords([["x","y"],["z","w"]], ["xyz","wx"])`, expected: [], hidden: true },
        { description: "dense board of one letter", call: `(() => { const b = Array.from({ length: 6 }, () => Array(6).fill("a")); const w = Array.from({ length: 10 }, (_, i) => "a".repeat(i + 1)); w.push("aaaaaaaaab"); return findWords(b, w).length; })()`, expected: 10, hidden: true },
      ],
      solution: `function findWords(board, words) {
  const root = { children: new Map(), word: null };
  for (const w of words) {
    let node = root;
    for (const ch of w) {
      if (!node.children.has(ch)) node.children.set(ch, { children: new Map(), word: null });
      node = node.children.get(ch);
    }
    node.word = w;
  }
  const rows = board.length, cols = rows ? board[0].length : 0;
  const found = [];
  function dfs(r, c, parent) {
    const ch = board[r][c];
    const node = parent.children.get(ch);
    if (!node) return; // "#" and non-prefix letters stop here
    if (node.word !== null) {
      found.push(node.word);
      node.word = null; // report each word once
    }
    board[r][c] = "#";
    if (r > 0) dfs(r - 1, c, node);
    if (r < rows - 1) dfs(r + 1, c, node);
    if (c > 0) dfs(r, c - 1, node);
    if (c < cols - 1) dfs(r, c + 1, node);
    board[r][c] = ch;
    if (node.children.size === 0 && node.word === null) parent.children.delete(ch);
  }
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) dfs(r, c, root);
  return found.sort();
}`,
      explanation: "The trie turns many independent searches into one: a path is extended only while its letters form a prefix of some word, so most branches die after one or two steps. The '#' mark doubles as the visited check, because no trie node has a '#' child. Clearing found words and deleting empty leaves shrinks the trie as the search progresses. **Time:** O(m · n · 3^(L−1)) in the worst case for maximum word length L (four directions first, then three), but typically far less thanks to pruning, plus O(total word characters) to build the trie. **Space:** O(total word characters) for the trie and O(L) recursion depth.",
    },
  ],

  quiz: [
    {
      id: "trie-q1",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "A trie holds 1,000,000 words. What is the time to check whether a word of length 8 is present?",
      options: ["O(1)", "O(8), independent of the number of words", "O(log 1,000,000)", "O(1,000,000)"],
      answer: 1,
      explanation: "A lookup follows one edge per character, so it depends only on the query length.",
    },
    {
      id: "trie-q2",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Using the Trie from this lesson, what is printed?",
      code: { language: "javascript", code: `const t = new Trie();\nt.insert("team");\nt.insert("tea");\nconsole.log(t.search("te"), t.startsWith("te"), t.search("tea"));` },
      options: ["true true true", "false true true", "false false true", "false true false"],
      answer: 1,
      explanation: "\"te\" is a prefix but not an inserted word; \"tea\" was inserted, so its end flag is set even though \"team\" continues past it.",
    },
    {
      id: "trie-q3",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "For exact-membership checks only, a trie usually uses less memory than a JavaScript Set of the same strings.",
      answer: false,
      explanation: "A trie allocates an object (and a children structure) per distinct prefix character, which usually costs much more memory than storing flat strings in a Set. Tries win on prefix queries, not memory.",
    },
    {
      id: "trie-q4",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which problems are a natural fit for a trie? (Select all that apply)",
      options: [
        "Suggest completions for a search box",
        "Find the most specific route for an IP address",
        "Check whether a user id appears in a blocklist",
        "Find which dictionary words occur as paths in a letter grid",
      ],
      answers: [0, 1, 3],
      optionNotes: [null, null, "Exact membership: a Set is simpler and faster.", null],
      explanation: "Autocomplete, longest-prefix match and prefix-pruned search all need prefix queries. Exact lookups are a hash set's job.",
    },
    {
      id: "trie-q5",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "What is the name of a trie where chains of single-child nodes are merged into one edge labelled with a substring? (two words, or the name of its well-known variant)",
      accepted: ["radix tree", "radix trie", "compressed trie", "patricia trie", "patricia tree", "patricia"],
      explanation: "A radix (compressed, Patricia) tree keeps at most about 2n nodes for n keys and is used by HTTP routers and routing tables.",
    },
  ],

  recap: [
    "A trie stores strings as paths of characters; shared prefixes share nodes; an end flag marks complete words.",
    "insert, search and startsWith are O(L) for a key of length L, independent of how many keys are stored.",
    "Per-node data (prefix counts, cached top-k, stored values) makes prefix queries and autocomplete O(L + k).",
    "Delete by clearing the flag and pruning nodes no other word uses.",
    "Trie-guided backtracking prunes grid and word searches to dictionary prefixes (Word Search II).",
    "Tries cost more memory than Sets; radix trees compress single-child chains; binary tries give longest-prefix match for IP routing.",
  ],

  flashcards: [
    { id: "trie-fc1", kind: "definition", front: "Trie", back: "A tree where each edge is a character and each root-to-node path spells a prefix; nodes are flagged where stored words end." },
    { id: "trie-fc2", kind: "concept", front: "Cost of trie search for a key of length L", back: "O(L), independent of the number of stored keys." },
    { id: "trie-fc3", kind: "mistake", front: "search(word) returns true for prefixes", back: "Reaching a node is not enough; also check its end-of-word flag." },
    { id: "trie-fc4", kind: "concept", front: "Longest-prefix match", back: "Walk the key through the trie and remember the deepest node that carried a value. Used in IP routing and tokenisers." },
    { id: "trie-fc5", kind: "interview", front: "Why a trie for Word Search II?", back: "One backtracking DFS walks the trie alongside the grid and abandons any path that is not a dictionary prefix." },
  ],

  references: [
    { label: "MDN: Map", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map" },
    { label: "Wikipedia: Trie", url: "https://en.wikipedia.org/wiki/Trie" },
    { label: "Wikipedia: Radix tree", url: "https://en.wikipedia.org/wiki/Radix_tree" },
    { label: "find-my-way: radix-tree HTTP router used by Fastify", url: "https://github.com/delvedor/find-my-way" },
  ],
};

export default lesson;
