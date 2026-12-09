import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Version control fundamentals and Git's architecture              */
/* -------------------------------------------------------------------------- */

const versionControlAndArchitecture: Lesson = {
  slug: "version-control-and-git-architecture",
  title: "Version Control Fundamentals and Git's Object Model",
  level: "beginner",
  minutes: 30,
  summary: "Why version control exists, how distributed systems differ from centralised ones, and how Git stores history as content-addressed blobs, trees and commits.",
  objectives: [
    "Explain the problems version control solves and compare centralised and distributed systems",
    "Describe Git's four object types: blob, tree, commit and annotated tag",
    "Explain content addressing and why identical content is stored only once",
    "Describe what refs and HEAD are and how they point into the object graph",
  ],
  keyConcepts: ["Version control", "Distributed VCS", "Snapshot", "Content addressing", "Blob", "Tree", "Commit", "Ref", "HEAD", "Object database"],

  what: `**Version control** records every change to a set of files so you can see who changed what, when and why, return to any earlier state, and let many people work on the same project at once.

**Git** is a *distributed* version control system created by Linus Torvalds in 2005 for Linux kernel development. Every clone contains the **complete history** of the project, not just the latest files.

Internally Git is a small **content-addressed object database** (in \`.git/objects\`) plus a set of **references** (in \`.git/refs\`) that name particular commits. Everything else (branches, merges, rebases, tags) is built on those two pieces.`,

  why: `Without version control, teams email zip files, overwrite each other's work and cannot answer "what changed between Tuesday's release and today's outage?".

Version control gives you:

- **History and blame**: every line can be traced to the commit (and the reason) that introduced it.
- **Safe experimentation**: branches let you try an idea without touching the working product.
- **Collaboration**: changes from many people are merged in a controlled, reviewable way.
- **Recovery**: a bad deploy can be rolled back to a known-good commit in seconds.

Understanding Git's object model is what turns Git from a set of magic incantations into a predictable tool: once you know that a branch is a 41-byte file holding a commit id, commands like \`reset\`, \`rebase\` and \`reflog\` stop being scary.`,

  how: `Git stores **snapshots**, not diffs. Each commit records the full state of the project at that moment, but cheaply, because unchanged files are shared between snapshots.

1. Each file's contents become a **blob** object.
2. Each directory becomes a **tree** object: a list of entries \`(mode, type, id, name)\` pointing at blobs and sub-trees.
3. A **commit** object points at one root tree and records its parent commit(s), author, committer, timestamps and message.
4. Every object is identified by the **hash of its content** (SHA-1 by default, SHA-256 in repositories created with \`--object-format=sha256\`). The id is computed over a header \`"<type> <size>\\0"\` followed by the content.
5. A **ref** such as \`refs/heads/main\` is a name that stores a commit id. **HEAD** names the ref (or commit) you currently have checked out.

Because ids are derived from content, the same file in 1,000 commits is stored once, and changing a single byte produces a new id for that blob, its tree, every parent tree and the commit: history is **tamper-evident**.`,

  subtopics: [
    {
      title: "Centralised vs distributed version control",
      body: `**Centralised** systems (CVS, Subversion, Perforce) keep history on one server. Clients check out a working copy; most operations (log, diff against old revisions, commit) need the network, and the server is a single point of failure.

**Distributed** systems (Git, Mercurial) give every clone the full history. Commits, branches, log and diff are **local and fast**; sharing happens explicitly with \`fetch\`, \`pull\` and \`push\`. Every clone is effectively a backup.

| | Centralised (SVN) | Distributed (Git) |
|---|---|---|
| Full history locally | No | Yes |
| Commit offline | No | Yes |
| Branching cost | Directory copy on server | Creating a 41-byte ref file |
| Single source of truth | The server | A convention (e.g. the GitHub repo) |`,
    },
    {
      title: "Snapshots, not deltas",
      body: `Older systems stored each file as a base version plus a chain of deltas. Git's *logical* model is a full snapshot per commit. That makes checkout, branching and diffing between any two commits simple: compare two trees.

Physically, Git still compresses: loose objects are zlib-compressed, and \`git gc\` packs objects into **packfiles** where similar objects are stored as deltas against each other. Delta compression is a storage detail; the model you reason about is always "a commit is a snapshot".`,
    },
    {
      title: "The four object types",
      body: `- **blob**: raw file contents. No file name, no permissions: just bytes. Two files with identical contents share one blob.
- **tree**: a directory listing. Each entry has a mode (\`100644\` regular file, \`100755\` executable, \`120000\` symlink, \`040000\` sub-tree, \`160000\` submodule commit), a type, an object id and a name.
- **commit**: a root tree id, zero or more parent ids (zero for the first commit, two or more for merges), author and committer (name, email, timestamp, timezone) and the message.
- **tag** (annotated): points at another object (usually a commit) with a tagger, date, message and optional signature. Lightweight tags are just refs, not objects.`,
      code: {
        language: "bash",
        code: `$ git cat-file -t 3b18e51          # type of an object
blob
$ git cat-file -p HEAD             # pretty-print the current commit
tree 8f94139338f9404f26296befa88755fc2598c289
parent 1a410efbd13591db07496601ebc7a059dd55cfe9
author Ada Lovelace <ada@example.com> 1733650000 +0000
committer Ada Lovelace <ada@example.com> 1733650000 +0000

Add greeting
$ git cat-file -p 8f94139
100644 blob 3b18e512dba79e4c8300dd08aeb37f8e728b8dad    README.md
040000 tree 5d1b2a8c1e3f7a9b0c4d6e8f1a2b3c4d5e6f7a8b    src`,
      },
    },
    {
      title: "Refs and HEAD",
      body: `A **ref** is a human-friendly name for a commit id, stored as a file under \`.git/refs/\` or as a line in \`.git/packed-refs\`:

- \`refs/heads/<name>\`: local branches
- \`refs/remotes/<remote>/<name>\`: remote-tracking branches such as \`origin/main\`
- \`refs/tags/<name>\`: tags

**HEAD** (\`.git/HEAD\`) is usually a *symbolic ref* containing \`ref: refs/heads/main\`. Committing writes a new commit and moves the branch HEAD points to. If HEAD contains a raw commit id instead, you are in **detached HEAD** state: new commits are not on any branch and are easy to lose (see the Reflog lesson).`,
      code: {
        language: "bash",
        code: `$ cat .git/HEAD
ref: refs/heads/main
$ cat .git/refs/heads/main
1a410efbd13591db07496601ebc7a059dd55cfe9
$ git rev-parse HEAD main~1
1a410efbd13591db07496601ebc7a059dd55cfe9
9fceb02d0ae598e95dc970b74767f19372d61af8`,
      },
    },
  ],

  syntax: {
    body: "Plumbing commands let you inspect and even build objects by hand. You rarely need them day to day, but they make the model visible.",
    code: {
      language: "bash",
      code: `git hash-object README.md          # compute a blob id (add -w to store it)
git cat-file -t <id>               # object type: blob | tree | commit | tag
git cat-file -p <id>               # pretty-print an object
git ls-tree HEAD                   # list the root tree of the current commit
git rev-parse HEAD                 # resolve a name to a full commit id
git count-objects -vH              # loose vs packed object statistics`,
    },
  },

  examples: [
    {
      id: "blob-id",
      title: "Content addressing with a toy hash",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A toy 32-bit FNV-1a hash stands in for SHA-1 so the example is short.
function toyHash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

// Git hashes "<type> <size>\\0<content>", exactly like this:
function objectId(type, content) {
  return toyHash(type + " " + content.length + "\\0" + content);
}

console.log(objectId("blob", "hello\\n"));
console.log(objectId("blob", "hello\\n")); // same content, same id
console.log(objectId("blob", "Hello\\n")); // one byte differs, new id`,
      expectedOutput: `5401e40e
5401e40e
815d85ee`,
      explanation: "The id depends only on the type, size and bytes. Hashing the same content twice yields the same id, which is how Git deduplicates. Changing one character produces an unrelated id. Real Git uses SHA-1 (40 hex chars) or SHA-256 (64 hex chars), but the header format `blob <size>\\0` is the real one: `printf 'hello\\n' | git hash-object --stdin` prints `ce013625030ba8dba906f756967f9e9ca394464a`.",
    },
    {
      id: "plumbing-tour",
      title: "Building a commit with plumbing commands",
      level: "intermediate",
      language: "bash",
      code: `$ git init demo && cd demo
$ echo 'hello' > greeting.txt
$ git hash-object -w greeting.txt          # store blob
ce013625030ba8dba906f756967f9e9ca394464a
$ git update-index --add greeting.txt      # stage it
$ git write-tree                           # snapshot index as a tree
f1c9a1f7c6a2f2f4d8f3b6e7d0d7e6a1b2c3d4e5
$ echo 'First commit' | git commit-tree f1c9a1f
6f3a8b2c9d1e0f4a5b6c7d8e9f0a1b2c3d4e5f60
$ git update-ref refs/heads/main 6f3a8b2
$ git log --oneline
6f3a8b2 (HEAD -> main) First commit`,
      explanation: "`git commit` is a convenience wrapper around exactly these steps: write blobs, write the index as a tree, create a commit object pointing at that tree and the previous commit, then move the current branch ref. (The tree and commit ids shown depend on your author, time and Git version; only the blob id for `hello\\n` is fixed.)",
    },
    {
      id: "snapshot-sharing",
      title: "Snapshots share unchanged blobs",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function toyHash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}
const db = new Map(); // id -> { type, content }
function write(type, content) {
  const id = toyHash(type + " " + content.length + "\\0" + content);
  db.set(id, { type, content });
  return id;
}
function commitSnapshot(files, parent, message) {
  const entries = Object.keys(files).sort()
    .map((name) => "100644 blob " + write("blob", files[name]) + "\\t" + name);
  const tree = write("tree", entries.join("\\n"));
  const body = "tree " + tree + (parent ? "\\nparent " + parent : "") + "\\n\\n" + message;
  return write("commit", body);
}

const c1 = commitSnapshot({ "a.txt": "A", "b.txt": "B" }, null, "first");
const before = db.size;
const c2 = commitSnapshot({ "a.txt": "A", "b.txt": "B2" }, c1, "edit b");
console.log("objects after first commit:", before);
console.log("new objects in second commit:", db.size - before);
console.log("commits differ:", c1 !== c2);`,
      expectedOutput: `objects after first commit: 4
new objects in second commit: 3
commits differ: true`,
      explanation: "The first commit creates 2 blobs, 1 tree and 1 commit. The second commit only adds what changed: a new blob for `b.txt`, a new tree (its entry for `b.txt` changed) and the new commit. The blob for `a.txt` is reused by id. This is why Git snapshots are cheap and why a change deep in a directory rewrites every tree on the path up to the root.",
    },
    {
      id: "inspect-real-repo",
      title: "Real-world: inspecting a repository's storage",
      level: "real-world",
      language: "bash",
      code: `$ git count-objects -vH
count: 312
size: 1.21 MiB
in-pack: 48210
packs: 3
size-pack: 92.40 MiB
prune-packable: 0
garbage: 0
size-garbage: 0 bytes
$ git gc --prune=now      # pack loose objects, delete unreachable ones
$ git count-objects -vH | head -2
count: 0
size: 0 bytes`,
      explanation: "New objects are first written as individual zlib-compressed *loose* files under `.git/objects/xx/yyyy…`. `git gc` (also run automatically) packs them into packfiles with delta compression and removes unreachable objects older than the prune expiry. This is why a large repository's `.git` folder is often smaller than its checked-out files.",
    },
  ],

  internals: `### On disk

\`\`\`text
.git/
├── HEAD               # "ref: refs/heads/main"
├── config             # repository settings, remotes
├── index              # the staging area (binary file)
├── objects/
│   ├── ce/013625030ba8dba906f756967f9e9ca394464a   # loose object (zlib)
│   └── pack/          # packfiles (.pack) + indexes (.idx)
├── refs/
│   ├── heads/main     # branch: one commit id
│   ├── remotes/origin/main
│   └── tags/v1.0.0
├── packed-refs        # many refs in one file
└── logs/              # reflogs: history of where refs pointed
\`\`\`

A loose object's path is its id split as \`xx/yyyy…\` to avoid huge directories. Its file is \`zlib(header + content)\`.

### Hash function transition

SHA-1 is cryptographically broken (the 2017 SHAttered collision). Git mitigates this with **collision-detecting SHA-1** (it refuses objects that look like known collision attacks) and supports **SHA-256 repositories** (\`git init --object-format=sha256\`). Git 3.0 is planned to make SHA-256 the default; hosting support for SHA-256 is still limited, so most repositories today use SHA-1.

### Reachability

An object is *reachable* if you can get to it by following pointers from a ref, HEAD, the index or a reflog entry. Unreachable objects are garbage and are deleted by \`git gc\` after a grace period (default two weeks for loose objects, 90/30 days for reflog entries). This one rule explains when "lost" work can still be recovered.

> [!NOTE]
> Blobs store no file name or permissions. Renames are not recorded: Git *detects* them when diffing by comparing content similarity between deleted and added paths.`,

  mistakes: [
    {
      title: "Thinking a commit stores a diff",
      explanation: "A commit stores a snapshot (a root tree). Diffs are computed on demand by comparing two trees. This matters for cherry-pick and revert: they *compute* a diff between a commit and its parent, then apply it, which is why they can conflict.",
    },
    {
      title: "Thinking a branch contains commits",
      explanation: "A branch is a pointer to one commit. The commits \"on\" a branch are those reachable by following parent links from that pointer. Deleting a branch deletes only the pointer; the commits remain until they become unreachable and are garbage-collected.",
      wrong: { language: "bash", code: `# "Deleting the branch deletes my work forever"\ngit branch -D experiment` },
      right: { language: "bash", code: `# The commits still exist; find the tip in the reflog and recreate the pointer\ngit reflog | grep experiment\ngit branch experiment 4e1c2ab` },
    },
    {
      title: "Committing large binaries or generated files",
      explanation: "Every version of every blob lives in history forever and is downloaded by every clone. Ignore build output with `.gitignore`, and store large binary assets with Git LFS or an artifact store instead.",
    },
  ],

  bestPractices: [
    "Think in snapshots and pointers: a commit is a snapshot plus parents, a branch is a movable pointer.",
    "Keep generated files, dependencies (`node_modules`) and secrets out of the repository with `.gitignore`.",
    "Use `git cat-file -p` and `git log --graph` to inspect what actually exists rather than guessing.",
    "Treat the hosted repository (e.g. on GitHub) as the shared source of truth and your clone as a full, private workspace.",
    "Never edit files inside `.git/` by hand on a real repository; use plumbing commands such as `git update-ref`.",
  ],

  interview: [
    {
      question: "What are the main object types in Git and how do they relate?",
      answer: "Blobs store file contents, trees store directory listings (names, modes and ids of blobs and sub-trees), commits point at a root tree plus parent commits with metadata and a message, and annotated tags point at an object with tagger metadata. All are content-addressed by their hash, forming a Merkle DAG.",
      level: "beginner",
    },
    {
      question: "Why is creating a branch in Git so cheap compared with Subversion?",
      answer: "A Git branch is just a ref: a small file containing a commit id. Creating one writes that file; no files are copied. In Subversion a branch is a server-side copy of a directory tree (cheap copy, but still a server operation and a path in the repository).",
      level: "beginner",
    },
    {
      question: "If you change one character in a file three directories deep, which objects change?",
      answer: "A new blob for the file, a new tree for each directory on the path from that file up to the root (because each tree's entry for its child now has a new id), and a new commit pointing at the new root tree. All other blobs and sub-trees are reused unchanged.",
      level: "intermediate",
    },
    {
      question: "How does Git deal with SHA-1 being broken?",
      answer: "It uses a hardened, collision-detecting SHA-1 implementation that rejects objects matching known collision attack patterns, and it supports SHA-256 object format repositories. The object model is unchanged; only the hash function and id length differ.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "object-id",
      title: "Compute a Git-style object id",
      difficulty: "easy",
      language: "javascript",
      prompt: "Using the provided `toyHash`, implement `objectId(type, content)` exactly the way Git does: hash the header `\"<type> <length>\\0\"` followed by the content. Return the hex string.",
      requirements: ["Use the header format `type + \" \" + length + \"\\0\"`", "Hash header and content together", "Return the 8-character hex id"],
      input: `objectId("blob", "hello\\n")`,
      expectedOutput: `"5401e40e"`,
      starter: `function toyHash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

function objectId(type, content) {
  // Build the header and hash header + content.
  return toyHash(content);
}
`,
      hints: [
        "The header contains the type, a space, the content length and a NUL character (`\\0`).",
        "Concatenate: `type + \" \" + content.length + \"\\0\" + content`.",
        "Pass the full string to `toyHash` and return its result.",
      ],
      tests: [
        { description: "blob 'hello\\n'", call: `objectId("blob", "hello\\n")`, expected: "5401e40e" },
        { description: "empty blob", call: `objectId("blob", "")`, expected: "0f3d42be" },
        { description: "type is part of the id", call: `objectId("tree", "x") !== objectId("blob", "x")`, expected: true },
        { description: "commit 'msg'", call: `objectId("commit", "msg")`, expected: "319b3048", hidden: true },
      ],
      solution: `function toyHash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

function objectId(type, content) {
  const header = type + " " + content.length + "\\0";
  return toyHash(header + content);
}`,
      explanation: "Git never hashes raw content alone: the header makes the type and size part of the identity, so a blob and a tree with identical bytes still get different ids. (Real Git measures size in bytes; for ASCII content that equals `length`.)",
    },
    {
      kind: "code",
      id: "count-blobs",
      title: "How many blobs does history need?",
      difficulty: "medium",
      language: "javascript",
      prompt: "Each element of `snapshots` is an object mapping file paths to contents, one per commit. Implement `countBlobs(snapshots)` returning how many **distinct blob objects** Git must store for all of them. Blobs are deduplicated by content only (file names do not matter).",
      requirements: ["Deduplicate by content, not by path", "Count across all snapshots", "Return a number"],
      input: `countBlobs([{ "a.txt": "1", "b.txt": "1" }, { "a.txt": "2", "b.txt": "1" }])`,
      expectedOutput: "2",
      starter: `function countBlobs(snapshots) {
  let count = 0;
  for (const snap of snapshots) {
    count += Object.keys(snap).length;
  }
  return count;
}
`,
      hints: [
        "A blob is identified by content alone, so you need a set of contents you have already seen.",
        "Iterate `Object.values(snap)` for each snapshot and add each value to a `Set`.",
        "Return the set's `size`.",
      ],
      tests: [
        { description: "same content in two files shares a blob", call: `countBlobs([{ "a.txt": "1", "b.txt": "1" }, { "a.txt": "2", "b.txt": "1" }])`, expected: 2 },
        { description: "renaming a file needs no new blob", call: `countBlobs([{ "old.md": "doc" }, { "new.md": "doc" }])`, expected: 1 },
        { description: "no snapshots", call: `countBlobs([])`, expected: 0 },
        { description: "three distinct contents", call: `countBlobs([{ x: "a" }, { x: "b" }, { x: "c", y: "a" }])`, expected: 3, hidden: true },
      ],
      solution: `function countBlobs(snapshots) {
  const seen = new Set();
  for (const snap of snapshots) {
    for (const content of Object.values(snap)) {
      seen.add(content);
    }
  }
  return seen.size;
}`,
      explanation: "Because blob ids are derived only from content, any file that has the same bytes as one already stored (in any commit, at any path) reuses the existing blob. Renames therefore cost nothing in storage, and reverting a file to an earlier version reuses its old blob.",
    },
    {
      kind: "self-check",
      id: "explore-objects",
      title: "Explore a real .git directory",
      difficulty: "medium",
      language: "bash",
      prompt: "In a scratch directory, create a repository, commit two files, then use plumbing commands to walk from HEAD to a blob. Write down each command and what it printed.",
      requirements: ["Create a repo with two commits", "Walk HEAD → branch → commit → tree → blob", "Verify one blob id with `git hash-object`"],
      hints: ["Start with `cat .git/HEAD` and follow what it says.", "`git cat-file -p <commit>` shows the tree id; `git cat-file -p <tree>` lists blob ids."],
      checklist: [
        "`cat .git/HEAD` shows `ref: refs/heads/main` (or master)",
        "`cat .git/refs/heads/main` (or `git rev-parse main`) shows the same id as `git rev-parse HEAD`",
        "`git cat-file -p HEAD` shows a `tree` line and a `parent` line (second commit)",
        "`git cat-file -p <tree-id>` lists your two files with mode `100644` and type `blob`",
        "`git hash-object <file>` prints exactly the blob id listed in the tree",
      ],
      solution: `mkdir objdemo && cd objdemo && git init
echo one > a.txt && git add a.txt && git commit -m "Add a"
echo two > b.txt && git add b.txt && git commit -m "Add b"
cat .git/HEAD                  # ref: refs/heads/main
git rev-parse HEAD             # <commit id>
git cat-file -p HEAD           # tree <tree id>, parent <first commit>, author ..., "Add b"
git cat-file -p HEAD^{tree}    # 100644 blob <id-a> a.txt / 100644 blob <id-b> b.txt
git hash-object b.txt          # equals <id-b>`,
      explanation: "This walk is exactly what Git does when you run `git checkout`: resolve HEAD to a commit, read its tree, then read each blob to recreate the files.",
    },
  ],

  quiz: [
    {
      id: "q-branch-what",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is a Git branch, physically?",
      options: ["A copy of the project's files", "A ref: a name that stores a single commit id", "A list of all commits made on it", "A diff against main"],
      answer: 1,
      optionNotes: ["Nothing is copied when you branch.", null, "Commits are found by following parents from the tip; the branch does not store a list.", "Git stores snapshots, and a branch is not a diff."],
      explanation: "`refs/heads/<name>` contains one commit id. The branch's history is everything reachable from that commit via parent links.",
    },
    {
      id: "q-blob-name",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A blob object stores both the file's contents and its file name.",
      answer: false,
      explanation: "Blobs store only contents. Names (and modes) live in the tree entry that points at the blob, which is why two files with the same contents share one blob.",
    },
    {
      id: "q-objects-changed",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A repo has `src/app/main.js` and nothing else. You edit `main.js` and commit. How many **new** objects are written?",
      options: ["1 (the blob)", "2 (blob and commit)", "4 (blob, two trees, commit)", "5 (blob, three trees, commit)"],
      answer: 3,
      explanation: "New blob for `main.js`, new trees for `src/app`, `src` and the root (each contains a changed child id), and a new commit: 1 + 3 + 1 = 5.",
    },
    {
      id: "q-detached",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "When `.git/HEAD` contains a raw commit id instead of `ref: refs/heads/...`, the repository is in a ______ HEAD state.",
      accepted: ["detached", "detached HEAD"],
      explanation: "Detached HEAD means HEAD points directly at a commit. New commits are not on any branch until you create one with `git switch -c <name>`.",
    },
    {
      id: "q-distributed",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which operations work fully offline in Git? (Select all that apply)",
      options: ["git commit", "git log", "git push", "git diff HEAD~5", "git fetch"],
      answers: [0, 1, 3],
      explanation: "Every clone has the full history, so commit, log and diff are local. `push` and `fetch` exchange objects with a remote and need the network.",
    },
  ],

  recap: [
    "Version control records history, enables collaboration and makes recovery possible.",
    "Git is distributed: every clone holds the full history, so most operations are local.",
    "Objects: blob (contents), tree (directory), commit (tree + parents + metadata), annotated tag.",
    "Ids are hashes of `\"<type> <size>\\0\" + content`, so identical content is stored once and history is tamper-evident.",
    "Refs (branches, tags, remote-tracking branches) name commits; HEAD names what is checked out.",
    "Unreachable objects are eventually garbage-collected; reachable ones are never lost.",
  ],

  flashcards: [
    { id: "fc-blob", kind: "definition", front: "What is a blob?", back: "A Git object holding raw file contents, with no name or mode. Identified by the hash of `blob <size>\\0<content>`." },
    { id: "fc-tree", kind: "definition", front: "What does a tree entry contain?", back: "Mode, object type, object id and name, e.g. `100644 blob ce0136… README.md`." },
    { id: "fc-commit", kind: "concept", front: "What does a commit object contain?", back: "Root tree id, parent id(s), author, committer (with timestamps) and the message." },
    { id: "fc-head", kind: "concept", front: "What is HEAD?", back: "A (usually symbolic) ref naming the currently checked-out branch, e.g. `ref: refs/heads/main`. Detached HEAD points straight at a commit." },
    { id: "fc-catfile", kind: "syntax", front: "How do you pretty-print any Git object?", back: "`git cat-file -p <id-or-name>` (and `-t` for its type)." },
  ],

  references: [
    { label: "Pro Git: Git Internals - Git Objects", url: "https://git-scm.com/book/en/v2/Git-Internals-Git-Objects" },
    { label: "Pro Git: Git References", url: "https://git-scm.com/book/en/v2/Git-Internals-Git-References" },
    { label: "git-scm: hash-function-transition", url: "https://git-scm.com/docs/hash-function-transition" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: The three trees                                                  */
/* -------------------------------------------------------------------------- */

const theThreeTrees: Lesson = {
  slug: "working-directory-staging-area-repository",
  title: "The Three Trees: Working Directory, Staging Area and Repository",
  level: "beginner",
  minutes: 30,
  summary: "Understand the working directory, the index (staging area) and the HEAD commit, and how `git status` compares them.",
  objectives: [
    "Name the three trees Git manages and what each one holds",
    "Explain what the index is and why Git has a staging step",
    "Predict `git status` output by comparing HEAD, index and working directory",
    "Describe the lifecycle of a file: untracked, unmodified, modified, staged",
  ],
  keyConcepts: ["Working directory", "Index / staging area", "HEAD commit", "Tracked vs untracked", "git status", "Partial staging"],

  what: `Git manages three versions of your project at the same time, often called **the three trees**:

1. **HEAD**: the snapshot of the last commit on the current branch (the *repository* side).
2. **The index** (also called the **staging area** or *cache*): the snapshot you are *proposing* for the next commit, stored in \`.git/index\`.
3. **The working directory** (working tree): the actual files on disk that you edit.

Every everyday command moves content between these three: \`git add\` copies working directory → index, \`git commit\` turns the index into a new commit and moves HEAD's branch, and \`git restore\` / \`git checkout\` copy content back the other way.`,

  why: `The staging area lets you **craft commits deliberately**. You might have fixed a bug, added debug logging and started a refactor in the same session. With the index you can commit only the bug fix (even only *some* lines of a file with \`git add -p\`), producing a focused commit that is easy to review, revert or cherry-pick.

Knowing which tree a command touches is also the key to undoing things safely: \`git restore --staged\` only touches the index, \`git restore\` overwrites the working directory, and \`git reset --hard\` overwrites both. Confusing them is the number one source of lost work.`,

  how: `\`git status\` performs **two comparisons**:

1. **HEAD vs index** → "Changes to be committed" (staged).
2. **Index vs working directory** → "Changes not staged for commit" (unstaged).

Files present in the working directory but absent from the index (and not ignored) are **untracked**.

The index is a sorted binary list of entries: path, blob id, mode, and cached file-system metadata (size, mtime, ctime, inode). That cached metadata lets \`git status\` skip re-hashing files whose stat data has not changed, which is why it is fast even in large repositories.

When you run \`git add file\`, Git hashes the file, writes a blob into the object database **immediately**, and updates the file's index entry to point at that blob. \`git commit\` then builds tree objects from the index, writes a commit, and moves the branch.`,

  subtopics: [
    {
      title: "Working directory",
      body: `The working directory is a normal folder: your editor, build tools and tests only ever see these files. It can contain **tracked** files (present in the index) and **untracked** files (new files Git has not been told about). Files matching \`.gitignore\` patterns are *ignored*: \`status\` does not report them and \`git add .\` skips them.

Switching branches rewrites tracked files in the working directory to match the target commit. Git refuses to switch if that would overwrite uncommitted changes to those files.`,
      code: {
        language: "bash",
        code: `# .gitignore
node_modules/
dist/
.env
*.log
!keep.log        # negation: do track this one`,
      },
    },
    {
      title: "Staging area (the index)",
      body: `The index is a full snapshot, not a list of changes. Right after a commit, the index is identical to HEAD. Staging a file replaces that file's entry with the new blob id.

Because the index holds *a copy* of the content at the moment you ran \`git add\`, editing the file again afterwards leaves you with a file that is **both staged and modified**: the staged version is the old edit, and the newer edit is unstaged. You must \`git add\` again to include it.

\`git add -p\` (patch mode) lets you stage individual hunks, so one file can contribute only some of its changes to a commit.`,
      code: {
        language: "bash",
        code: `$ git add -p app.js
@@ -10,6 +10,7 @@ function total(items) {
   let sum = 0;
+  console.log("debug", items);
   for (const item of items) {
Stage this hunk [y,n,q,a,d,s,e,?]? n
@@ -20,7 +21,7 @@ function total(items) {
-  return sum;
+  return Math.round(sum * 100) / 100;
Stage this hunk [y,n,q,a,d,s,e,?]? y`,
      },
    },
    {
      title: "Repository (HEAD and the object database)",
      body: `The repository is the \`.git\` directory: the object database, refs, HEAD and configuration. Committing is the only way content becomes part of history. Before that, a staged blob exists in \`.git/objects\` but nothing references it from history; if you overwrite the index entry, that blob becomes unreachable and is eventually pruned.

A **bare repository** (\`git init --bare\`, typical on servers) has no working directory and no index for editing, only the repository part.`,
    },
    {
      title: "Reading git status",
      body: `\`git status\` shows the result of both comparisons. \`git status -s\` prints two columns: the **left column is HEAD vs index** (staged) and the **right column is index vs working directory** (unstaged). \`??\` means untracked.

| Short code | Meaning |
|---|---|
| \`M \` | modified and staged |
| \` M\` | modified, not staged |
| \`MM\` | staged, then modified again |
| \`A \` | new file, staged |
| \` D\` | deleted in working directory, not staged |
| \`??\` | untracked |`,
      code: {
        language: "bash",
        code: `$ git status -s
M  src/cart.js
 M src/api.js
MM README.md
A  src/discount.js
?? notes.txt`,
      },
    },
  ],

  syntax: {
    body: "Commands grouped by which tree they read from and write to.",
    code: {
      language: "bash",
      code: `git status [-s]                 # compare HEAD↔index and index↔workdir
git add <path>                  # workdir  → index
git add -p                      # stage selected hunks
git restore --staged <path>     # HEAD     → index   (unstage)
git restore <path>              # index    → workdir (discard unstaged edits)
git commit -m "msg"             # index    → new commit; branch moves
git diff                        # index vs workdir   (unstaged changes)
git diff --staged               # HEAD  vs index     (what will be committed)
git ls-files -s                 # dump the index: mode, blob id, stage, path`,
    },
  },

  examples: [
    {
      id: "file-lifecycle",
      title: "A file's journey through the three trees",
      level: "basic",
      language: "bash",
      code: `$ echo "v1" > notes.md
$ git status -s
?? notes.md                  # untracked: only in workdir
$ git add notes.md
$ git status -s
A  notes.md                  # staged: index differs from HEAD
$ git commit -qm "Add notes"
$ git status -s              # clean: all three trees agree
$ echo "v2" >> notes.md
$ git status -s
 M notes.md                  # modified: workdir differs from index
$ git add notes.md && echo "v3" >> notes.md
$ git status -s
MM notes.md                  # staged v2, unstaged v3`,
      explanation: "Read each line as two comparisons. `MM` is the classic surprise: you staged the file, then kept editing. The commit will contain the staged version (with v2) unless you run `git add` again.",
    },
    {
      id: "status-model",
      title: "Modelling git status in JavaScript",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Each tree maps path -> content (standing in for blob ids).
const head = { "a.js": "1", "b.js": "1", "c.js": "1" };
const index = { "a.js": "2", "b.js": "1", "c.js": "1" };
const workdir = { "a.js": "2", "b.js": "9", "new.js": "x" };

for (const path of Object.keys({ ...head, ...index, ...workdir }).sort()) {
  const staged = head[path] !== index[path];
  const unstaged = path in index && index[path] !== workdir[path];
  const untracked = !(path in index) && path in workdir;
  if (untracked) console.log("??", path);
  else if (staged || unstaged) console.log((staged ? "M" : " ") + (unstaged ? "M" : " "), path);
}`,
      expectedOutput: `M  a.js
 M b.js
 M c.js
?? new.js`,
      explanation: "`a.js` differs between HEAD and index (staged). `b.js` differs between index and workdir (unstaged). `c.js` was deleted from the workdir; real Git would print ` D` rather than ` M`, which you will handle in the exercise. `new.js` is not in the index, so it is untracked.",
    },
    {
      id: "partial-commit",
      title: "Committing only the bug fix",
      level: "advanced",
      language: "bash",
      code: `$ git diff --stat
 src/cart.js | 6 ++++--
 1 file changed, 4 insertions(+), 2 deletions(-)
$ git add -p src/cart.js          # stage only the rounding fix hunk
$ git diff --staged --stat
 src/cart.js | 2 +-
$ git commit -m "fix(cart): round totals to 2 decimals"
$ git diff --stat                 # debug logging remains, uncommitted
 src/cart.js | 4 +++-`,
      explanation: "The working directory keeps all your edits while the commit receives only the hunk you staged. `git diff --staged` is the last thing to check before committing: it is exactly what the commit will contain.",
    },
    {
      id: "inspect-index",
      title: "Real-world: looking inside the index",
      level: "real-world",
      language: "bash",
      code: `$ git ls-files -s
100644 0c1e3b7c4f0d55a6c3a0f2b0c2e3b1c9d8a7f6e5 0	package.json
100644 8d0e41234f24b6da002d962a26c2495ea16a425f 0	src/cart.js
100755 2b1f09a3e1c4d5f6a7b8c9d0e1f2a3b4c5d6e7f8 0	scripts/deploy.sh
$ git update-index --chmod=+x scripts/release.sh   # record executable bit
$ git rm --cached .env                            # stop tracking, keep file
rm '.env'`,
      explanation: "Each index line shows mode, blob id, **stage number** and path. Stage `0` is normal; stages 1, 2 and 3 appear only during a merge conflict (base, ours, theirs). `git rm --cached` removes a path from the index without deleting the file, the standard fix when a secret file was accidentally tracked (you must also rotate the secret, since it stays in history).",
    },
  ],

  internals: `### The index file format

\`.git/index\` starts with the signature \`DIRC\`, a version number (2, 3 or 4) and an entry count. Each entry stores ctime, mtime, device, inode, mode, uid, gid, file size, the blob id, flags (including the **stage** number used during conflicts) and the path. Entries are sorted by path. Optional extensions follow, such as the **cache tree** (pre-computed tree ids so \`git commit\` need not re-hash unchanged directories) and the **untracked cache**.

### How status stays fast

For each tracked file Git compares the stat data in the index with \`lstat()\` on disk. If size and mtime match, the file is assumed unchanged and is not re-hashed. Only files with changed stat data are read and hashed. Large repositories can go further with \`core.fsmonitor\` (a file-system watcher) and \`core.untrackedCache\`.

> [!WARNING]
> The "racy Git" problem: a file modified within the same second as the index was written could have identical mtime. Git detects this case and re-hashes such files, so you never get a false "unchanged".

### Where staged content lives

\`git add\` writes the blob into \`.git/objects\` straight away. That is why \`git fsck --lost-found\` can sometimes recover content that was staged but never committed and later discarded with \`reset --hard\`.`,

  mistakes: [
    {
      title: "Forgetting to re-add after editing a staged file",
      explanation: "The index stores the content as it was when you ran `git add`. Later edits are not included until you stage them again.",
      wrong: { language: "bash", code: `git add config.js\n# ...fix one more typo in config.js...\ngit commit -m "Update config"   # the typo fix is NOT in this commit` },
      right: { language: "bash", code: `git add config.js\n# ...fix one more typo...\ngit add config.js               # or: git commit -a for tracked files\ngit diff --staged               # verify, then commit\ngit commit -m "Update config"` },
    },
    {
      title: "Using `git add .` blindly",
      explanation: "Staging everything sweeps in debug code, local config and sometimes secrets. Review with `git status` and `git diff --staged` before committing, and keep `.gitignore` up to date.",
    },
    {
      title: "Expecting .gitignore to untrack already-tracked files",
      explanation: "`.gitignore` only affects untracked files. A file already in the index stays tracked until you remove it from the index with `git rm --cached <path>` and commit.",
      wrong: { language: "bash", code: `echo ".env" >> .gitignore\ngit status   # .env still shows as modified` },
      right: { language: "bash", code: `echo ".env" >> .gitignore\ngit rm --cached .env\ngit commit -m "chore: stop tracking .env"` },
    },
  ],

  bestPractices: [
    "Run `git status` before and after every command you are unsure about; it is free and always tells you the state of all three trees.",
    "Review `git diff --staged` before every commit: it is exactly what you are about to record.",
    "Use `git add -p` to build focused commits from mixed working-directory changes.",
    "Commit a `.gitignore` early (dependencies, build output, env files, editor folders).",
    "Prefer `git restore` / `git restore --staged` over older `git checkout -- file` and `git reset HEAD file` forms: the intent is clearer.",
  ],

  interview: [
    {
      question: "What are Git's three trees?",
      answer: "HEAD (the last commit's snapshot), the index or staging area (the proposed next commit) and the working directory (files on disk). `add` moves content workdir → index, `commit` turns the index into a commit, and restore/reset/checkout copy content back the other way.",
      level: "beginner",
    },
    {
      question: "Why does Git have a staging area at all?",
      answer: "It decouples editing from committing, letting you build a commit from a subset of changes (even individual hunks) so each commit is focused and reviewable. It is also where merge conflicts are recorded (stages 1–3) and it caches file metadata so `status` is fast.",
      level: "intermediate",
    },
    {
      question: "A file shows `MM` in `git status -s`. What does that mean and what will `git commit` record?",
      answer: "The file was staged (HEAD ≠ index) and then modified again (index ≠ workdir). `git commit` records the staged version only; the newer edits stay in the working directory as unstaged changes.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "status-calc",
      title: "Implement git status",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`status(head, index, workdir)\`. Each argument maps a path to its content. Return an object \`{ staged, unstaged, untracked }\` where each value is a **sorted** array of paths:

- **staged**: paths whose index content differs from HEAD (including paths added to or removed from the index).
- **unstaged**: paths that are in the index but whose working-directory content differs (including deleted from workdir).
- **untracked**: paths in the working directory but not in the index.`,
      requirements: ["Compare HEAD with index for staged", "Compare index with workdir for unstaged", "Untracked = in workdir, not in index", "Sort each array"],
      input: `status({ a: "1" }, { a: "2" }, { a: "3", b: "x" })`,
      expectedOutput: `{ staged: ["a"], unstaged: ["a"], untracked: ["b"] }`,
      starter: `function status(head, index, workdir) {
  const staged = [];
  const unstaged = [];
  const untracked = [];
  // Collect every path from all three trees, then classify it.
  return { staged, unstaged, untracked };
}
`,
      hints: [
        "Build the set of all paths with `new Set([...Object.keys(head), ...Object.keys(index), ...Object.keys(workdir)])`.",
        "A path is staged when `head[p] !== index[p]` (undefined counts as different from a string).",
        "Unstaged needs `p in index && index[p] !== workdir[p]`; untracked needs `!(p in index) && p in workdir`. Sort at the end.",
      ],
      tests: [
        { description: "staged and modified again", call: `status({ a: "1" }, { a: "2" }, { a: "3", b: "x" })`, expected: { staged: ["a"], unstaged: ["a"], untracked: ["b"] } },
        { description: "clean tree", call: `status({ a: "1" }, { a: "1" }, { a: "1" })`, expected: { staged: [], unstaged: [], untracked: [] } },
        { description: "new file staged", call: `status({}, { n: "1" }, { n: "1" })`, expected: { staged: ["n"], unstaged: [], untracked: [] } },
        { description: "deleted from workdir only", call: `status({ d: "1" }, { d: "1" }, {})`, expected: { staged: [], unstaged: ["d"], untracked: [] } },
        { description: "git rm --cached: staged deletion and untracked", call: `status({ e: "1" }, {}, { e: "1" })`, expected: { staged: ["e"], unstaged: [], untracked: ["e"] }, hidden: true },
        { description: "results are sorted", call: `status({}, {}, { z: "1", a: "1", m: "1" }).untracked`, expected: ["a", "m", "z"], hidden: true },
      ],
      solution: `function status(head, index, workdir) {
  const staged = [];
  const unstaged = [];
  const untracked = [];
  const paths = new Set([...Object.keys(head), ...Object.keys(index), ...Object.keys(workdir)]);
  for (const p of paths) {
    if (head[p] !== index[p]) staged.push(p);
    if (p in index && index[p] !== workdir[p]) unstaged.push(p);
    if (!(p in index) && p in workdir) untracked.push(p);
  }
  return { staged: staged.sort(), unstaged: unstaged.sort(), untracked: untracked.sort() };
}`,
      explanation: "This is precisely Git's algorithm: one diff between HEAD's tree and the index, one diff between the index and the working directory, plus a scan for files missing from the index. The hidden `git rm --cached` case shows that a path can be both a staged deletion and untracked at the same time.",
    },
    {
      kind: "self-check",
      id: "craft-commits",
      title: "Split mixed changes into two commits",
      difficulty: "easy",
      language: "bash",
      prompt: "In a repository with one tracked file `app.js`, make two unrelated edits in different parts of the file (a bug fix and a new comment). Use the staging area to create two separate commits, one per change.",
      requirements: ["Use patch mode to stage one hunk", "Verify the staged diff before committing", "End with a clean working tree"],
      hints: ["`git add -p app.js` asks about each hunk.", "Check `git diff --staged` before the first commit, then stage the rest."],
      checklist: [
        "Used `git add -p` and answered `y` to only one hunk",
        "`git status -s` showed `MM app.js` before the first commit",
        "`git diff --staged` showed only the bug-fix hunk",
        "`git log --oneline` shows two new commits with distinct messages",
        "`git status` reports a clean working tree at the end",
      ],
      solution: `git add -p app.js          # y for the fix hunk, n for the comment hunk
git status -s              # MM app.js
git diff --staged          # only the fix
git commit -m "fix: handle empty cart"
git add app.js
git commit -m "docs: explain total calculation"
git status                 # nothing to commit, working tree clean`,
      explanation: "The index let you stage part of a file. After the first commit, HEAD and index contain the fix, and the workdir still has the comment; staging and committing again records it separately.",
    },
  ],

  quiz: [
    {
      id: "q-diff-staged",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which command shows exactly what the next `git commit` will record?",
      options: ["git diff", "git diff --staged", "git status -s", "git log -p"],
      answer: 1,
      optionNotes: ["Plain `git diff` compares the index with the working directory: the *unstaged* changes.", null, "Status lists paths, not content.", "That shows past commits."],
      explanation: "`git diff --staged` (alias `--cached`) compares HEAD with the index, which is what a commit captures.",
    },
    {
      id: "q-mm",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does `git status -s` print after these commands in a clean repo where `a.txt` is tracked?",
      code: { language: "bash", code: `echo x >> a.txt\ngit add a.txt\necho y >> a.txt\ngit status -s` },
      options: ["M  a.txt", " M a.txt", "MM a.txt", "A  a.txt"],
      answer: 2,
      explanation: "The first edit is staged (left M); the second edit makes the working copy differ from the index (right M).",
    },
    {
      id: "q-gitignore-tracked",
      format: "boolean",
      category: "bug",
      difficulty: "medium",
      prompt: "Adding an already-tracked file to `.gitignore` stops Git from tracking changes to it.",
      answer: false,
      explanation: "Ignore rules apply only to untracked files. You must `git rm --cached <file>` and commit for Git to stop tracking it.",
    },
    {
      id: "q-add-writes",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "When does Git write a blob object for a file's new content?",
      options: ["When you save the file", "When you run `git add`", "When you run `git commit`", "When you run `git push`"],
      answer: 1,
      explanation: "`git add` hashes the content, writes the blob into `.git/objects` and updates the index entry. `commit` only writes trees and the commit object.",
    },
  ],

  recap: [
    "HEAD = last commit, index = proposed next commit, working directory = files on disk.",
    "`git status` compares HEAD↔index (staged) and index↔workdir (unstaged); paths not in the index are untracked.",
    "`git add` writes blobs immediately and updates the index; `git commit` snapshots the index.",
    "`git add -p` stages individual hunks for focused commits.",
    "`.gitignore` only affects untracked files; use `git rm --cached` to stop tracking.",
  ],

  flashcards: [
    { id: "fc-index", kind: "definition", front: "What is the index?", back: "The staging area: a full snapshot (path → blob id + metadata) of what the next commit will contain, stored in `.git/index`." },
    { id: "fc-status-cols", kind: "syntax", front: "In `git status -s`, what do the two columns mean?", back: "Left: HEAD vs index (staged). Right: index vs working directory (unstaged). `??` = untracked." },
    { id: "fc-diff-staged", kind: "syntax", front: "Show staged changes?", back: "`git diff --staged` (or `--cached`)." },
    { id: "fc-rm-cached", kind: "mistake", front: "How do you stop tracking a file but keep it on disk?", back: "`git rm --cached <path>`, add it to `.gitignore`, and commit." },
  ],

  references: [
    { label: "Pro Git: Recording Changes to the Repository", url: "https://git-scm.com/book/en/v2/Git-Basics-Recording-Changes-to-the-Repository" },
    { label: "Pro Git: Reset Demystified (the three trees)", url: "https://git-scm.com/book/en/v2/Git-Tools-Reset-Demystified" },
    { label: "git-scm: git-status", url: "https://git-scm.com/docs/git-status" },
  ],
};

const gitFoundations: Module = {
  slug: "git-foundations",
  title: "Git Foundations: Version Control and the Object Model",
  level: "beginner",
  introduction: `Before learning commands, learn the model. This module explains why version control exists, how Git stores history as content-addressed snapshots, and the three trees (HEAD, index, working directory) that every command reads from and writes to. Everything later in the course, from merging to recovering lost commits, is an application of these ideas.`,
  objectives: [
    "Explain centralised vs distributed version control",
    "Describe blobs, trees, commits, refs and HEAD",
    "Explain the working directory, staging area and repository",
    "Predict `git status` output from the state of the three trees",
  ],
  lessons: [versionControlAndArchitecture, theThreeTrees],
  quiz: [
    {
      id: "m1-snapshot",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Conceptually, each Git commit stores a full snapshot of the project rather than a diff.",
      answer: true,
      explanation: "A commit points at a root tree describing every file. Unchanged files share blobs, so snapshots are cheap; packfiles add delta compression as a storage detail.",
    },
    {
      id: "m1-ref-file",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What does `.git/refs/heads/main` contain?",
      options: ["A list of commits on main", "The id of the commit at the tip of main", "The contents of all files on main", "The name of the remote"],
      answer: 1,
      explanation: "A branch ref holds a single commit id. History is found by following parent pointers.",
    },
    {
      id: "m1-unstage",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You staged `secrets.json` by accident but have not committed. Which command unstages it without touching the file on disk?",
      options: ["git restore secrets.json", "git restore --staged secrets.json", "git reset --hard", "git rm secrets.json"],
      answer: 1,
      optionNotes: ["This copies index → workdir, discarding unstaged edits; it does not unstage.", null, "This discards all uncommitted work.", "This deletes the file from disk and stages the deletion."],
      explanation: "`git restore --staged` copies the HEAD version into the index for that path, leaving the working directory unchanged.",
    },
    {
      id: "m1-dedupe",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about content addressing are true? (Select all that apply)",
      options: [
        "Two files with identical contents share one blob",
        "Renaming a file creates a new blob",
        "Changing a file changes the id of every tree above it",
        "An object's id includes its type and size",
      ],
      answers: [0, 2, 3],
      explanation: "Blob ids depend only on content (plus the type/size header), so renames reuse blobs. A changed child id changes the parent tree's content and therefore its id, all the way to the root.",
    },
    {
      id: "m1-untracked",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "In `git status -s`, which two-character code marks an untracked file?",
      accepted: ["??"],
      explanation: "`??` means the path exists in the working directory but not in the index.",
    },
  ],
  assignment: {
    title: "Map a repository by hand",
    brief: "Create a small repository with a nested directory and three commits, then draw (on paper or in a text file) the full object graph: every commit, tree and blob with abbreviated ids, plus the refs and HEAD.",
    requirements: [
      "Create at least one nested directory (e.g. `src/utils/`) and three commits that change different files",
      "Use `git cat-file -p` and `git ls-tree -r` to discover every object id",
      "Draw arrows commit → tree → sub-tree/blob and commit → parent",
      "Show `git status -s` output for a state that has staged, unstaged and untracked changes at once",
    ],
    acceptanceCriteria: [
      "The drawing shows blobs reused between commits where file content did not change",
      "Every tree on the path to a changed file has a new id in the next commit, and you can explain why",
      "You can explain each column of your `git status -s` output in terms of HEAD, index and workdir",
    ],
    stretchGoals: ["Recreate one commit using only plumbing commands (`hash-object -w`, `update-index`, `write-tree`, `commit-tree`, `update-ref`)."],
  },
  summary: [
    "Git is a distributed VCS: full history in every clone, most operations local.",
    "History is a DAG of content-addressed objects: blobs, trees, commits and tags.",
    "Branches and tags are refs (names for commit ids); HEAD names what is checked out.",
    "HEAD, index and working directory are the three trees; `status` compares them pairwise.",
  ],
};

export default gitFoundations;
