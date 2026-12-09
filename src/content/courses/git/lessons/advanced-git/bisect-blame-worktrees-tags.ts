import type { Lesson } from "@/types/content";

const bisectBlameWorktreesTags: Lesson = {
  slug: "bisect-blame-worktrees-tags",
  title: "Power Tools: bisect, blame, pickaxe, worktrees and signed tags",
  level: "advanced",
  minutes: 45,
  summary: "Find the commit that introduced a bug with git bisect, trace lines and strings through history, work on several branches at once with worktrees, and mark releases with annotated, signed tags.",
  objectives: [
    "Run a manual and an automated (`git bisect run`) bisection and interpret its exit-code protocol",
    "Answer 'who changed this and why' with blame, `log -S`, `log -G` and `log -L`",
    "Use `git worktree` to work on a hotfix without stashing or cloning again",
    "Create annotated and signed tags and verify signatures on commits and tags",
  ],
  keyConcepts: ["git bisect", "bisect run", "git blame", ".git-blame-ignore-revs", "Pickaxe (log -S)", "log -L", "git worktree", "Annotated tag", "Lightweight tag", "SSH signing", "Verified badge"],

  what: `This lesson covers the tools experienced engineers reach for once everyday commands are second nature:

- **\`git bisect\`** performs a binary search over history to find the exact commit that introduced a bug. You mark one commit good and one bad; Git checks out the midpoint and you (or a script) say whether it is good or bad, until one commit remains.
- **\`git blame\`** shows, for every line of a file, the commit and author that last changed it. The **pickaxe** options \`git log -S\` / \`-G\` find commits that added or removed a string, and \`git log -L\` follows the history of a range of lines or a function.
- **\`git worktree\`** checks out additional branches into separate directories that share one repository, so you can fix a production bug without disturbing your half-finished feature.
- **Tags** name specific commits permanently, usually releases. **Annotated** tags are full objects with a tagger, date and message, and can be **signed** with GPG or SSH keys so others can verify who created them.`,

  why: `Real debugging is often archaeology. "Checkout worked last month and now it times out" is a question about history, not about the current code. Reading 400 commits by hand is hopeless; bisect answers it in about nine test runs (log2 400 is roughly 8.6), and \`git bisect run\` makes it fully automatic.

Before changing a strange-looking line, \`blame\` and \`log -S\` tell you which PR introduced it and why, which prevents re-introducing a bug someone already fixed.

Worktrees remove the costly context switch of stash, switch, rebuild, switch back, pop. Tags give deployment pipelines, changelogs and package registries a stable name for "what we shipped as v2.4.0", and signatures protect that name from tampering in supply-chain attacks.`,

  how: `**Bisect** keeps two sets of refs under \`refs/bisect/\`: \`bad\` and \`good-<sha>\`. Each step Git picks the commit that most evenly splits the remaining *candidate* commits (those reachable from bad but not from any good), checks it out in detached HEAD, and waits for a verdict. Because each verdict halves the candidates, n commits need about log2(n) steps. \`git bisect reset\` returns HEAD to where you started.

**Blame** walks history backwards from the current file, attributing each line to the newest commit whose diff introduced it. \`-w\` ignores whitespace changes, \`-M\` detects lines moved within a file and \`-C\` detects lines moved or copied from other files.

**Worktrees** add a second working directory with its own HEAD and index, stored in \`.git/worktrees/<name>\`, while all objects and refs are shared. A branch can be checked out in only one worktree at a time, which prevents two directories from moving the same ref.

**Tags** are refs under \`refs/tags/\`. A lightweight tag points straight at a commit; an annotated tag points at a **tag object** that stores the target, tagger, date, message and optional signature.`,

  subtopics: [
    {
      title: "git bisect: manual and automated",
      body: `Start with a known-bad commit (often \`HEAD\`) and a known-good one (often the last release tag). At each step build and test, then answer \`git bisect good\` or \`git bisect bad\`. Use \`git bisect skip\` when a commit cannot be tested (for example it does not compile); Git picks a nearby commit instead.

\`git bisect run <cmd>\` automates the loop using the command's **exit code**: \`0\` means good, \`1\` to \`127\` (except \`125\`) means bad, \`125\` means skip, and anything else aborts the bisection. Write a small script that reproduces the bug and exits non-zero when it is present.

Useful extras: \`git bisect log\` (replayable record), \`git bisect visualize\`, \`git bisect start --first-parent\` (since Git 2.29, only test merge commits on the main line, ideal when every PR is merged with a merge commit), and \`git bisect terms --term-old=fast --term-new=slow\` when you hunt for a change that is not a "bug", such as a performance regression.`,
      code: {
        language: "bash",
        code: `$ git bisect start
$ git bisect bad HEAD
$ git bisect good v2.3.0
Bisecting: 112 revisions left to test after this (roughly 7 steps)
[4c1e9a2] refactor(cart): extract price rounding

# Fully automatic: the script exits 1 when the bug reproduces
$ git bisect run sh -c 'npm ci --silent && node scripts/repro-rounding.js'
...
9f3b7d1e is the first bad commit
commit 9f3b7d1e
    fix(cart): round each line item before summing
bisect found first bad commit

$ git bisect reset          # back to the branch you started on`,
      },
    },
    {
      title: "Archaeology: blame, pickaxe and log -L",
      body: `\`git blame -w -C -C -M file\` gives the most useful attribution: it ignores whitespace and follows code that was moved or copied from other files (repeating \`-C\` widens the search). Large formatting commits (for example running Prettier on the whole repo) pollute blame; list their ids in \`.git-blame-ignore-revs\` and run \`git config blame.ignoreRevsFile .git-blame-ignore-revs\`. GitHub's blame view honours that file automatically.

When a line no longer exists, blame cannot help. Use the **pickaxe**: \`git log -S'retryCount'\` lists commits where the number of occurrences of that string changed (it was added or removed), and \`git log -G'retry\\w+'\` lists commits whose diff contains a line matching the regex. Add \`-p\` to see the patches.

\`git log -L :calculateTax:src/tax.ts\` shows every commit that touched the function \`calculateTax\`, with the diff restricted to it; \`git log -L 40,60:src/tax.ts\` does the same for a line range.`,
      code: {
        language: "bash",
        code: `$ git blame -w -C -L 40,44 src/tax.ts
a1b2c3d4 (Grace  2026-03-02 40) export function calculateTax(order) {
a1b2c3d4 (Grace  2026-03-02 41)   const rate = ratesFor(order.region);
7e8f9a0b (Linus  2026-05-19 42)   if (order.exempt) return 0;
a1b2c3d4 (Grace  2026-03-02 43)   return round(order.subtotal * rate);
a1b2c3d4 (Grace  2026-03-02 44) }

$ git log -S'legacyRates' --oneline     # when was legacyRates removed?
5d6e7f8 refactor(tax): drop legacyRates table
0a9b8c7 feat(tax): add legacyRates for pre-2024 orders`,
      },
    },
    {
      title: "git worktree: several branches checked out at once",
      body: `\`git worktree add <path> <branch>\` creates a new directory with that branch checked out. Use \`-b <new-branch>\` to create a branch at the same time, for example from \`origin/main\` for a hotfix. Each worktree has its own HEAD, index and untracked files, so builds and \`node_modules\` in one do not affect the other, but commits made in any worktree are immediately visible to all of them because the object database and refs are shared.

\`git worktree list\` shows them, \`git worktree remove <path>\` deletes one cleanly, and \`git worktree prune\` cleans up metadata for directories you deleted by hand. Worktrees are cheaper than a second clone (no second copy of history, no second fetch) and are also handy for reviewing a PR locally or running a long test suite on one branch while coding on another.`,
      code: {
        language: "bash",
        code: `$ git worktree add -b hotfix/checkout-timeout ../shop-hotfix origin/main
Preparing worktree (new branch 'hotfix/checkout-timeout')
$ cd ../shop-hotfix && npm ci && npm test
$ git commit -am "fix(checkout): raise gateway timeout to 10s"
$ git push -u origin hotfix/checkout-timeout
$ cd ../shop && git worktree list
/home/ada/shop          3e4f5a6 [feature/search]
/home/ada/shop-hotfix   b7c8d9e [hotfix/checkout-timeout]
$ git worktree remove ../shop-hotfix`,
      },
    },
    {
      title: "Tags and signed releases",
      body: `\`git tag v2.4.0\` creates a **lightweight** tag (just a ref). \`git tag -a v2.4.0 -m "Release 2.4.0"\` creates an **annotated** tag object with tagger, date and message; release tooling, \`git describe\` and GitHub releases expect annotated tags. Tags are **not pushed by default**: use \`git push origin v2.4.0\`, or \`git push --follow-tags\` to push annotated tags reachable from the pushed commits. Treat published tags as immutable; moving a release tag confuses every cache and package registry that already saw it.

**Signing** proves who created a commit or tag. Modern Git (2.34+) can sign with an SSH key instead of GPG: set \`gpg.format ssh\` and \`user.signingkey\` to your public key path, then \`git commit -S\` / \`git tag -s\` (or \`commit.gpgsign true\` / \`tag.gpgSign true\`). Upload the same key to GitHub as a *signing key* and commits show a **Verified** badge; rulesets can require signed commits. Locally, \`git verify-tag\` and \`git log --show-signature\` check signatures (for SSH this needs a \`gpg.ssh.allowedSignersFile\`).`,
      code: {
        language: "bash",
        code: `$ git config --global gpg.format ssh
$ git config --global user.signingkey ~/.ssh/id_ed25519.pub
$ git config --global commit.gpgsign true
$ git config --global tag.gpgSign true

$ git tag -s v2.4.0 -m "Release 2.4.0"
$ git push origin v2.4.0
$ git describe --tags
v2.4.0-3-g9f3b7d1      # 3 commits after v2.4.0, at 9f3b7d1`,
      },
    },
  ],

  syntax: {
    body: "The commands of this lesson at a glance:",
    code: {
      language: "bash",
      code: `git bisect start [--first-parent] [<bad> [<good>...]]
git bisect good | bad | skip [<rev>]
git bisect run <cmd> [<args>...]     # exit 0 good, 1-127 bad, 125 skip
git bisect reset

git blame [-w] [-M] [-C] [-L <start>,<end>] <file>
git log -S<string> | -G<regex> [-p]
git log -L <start>,<end>:<file> | -L :<funcname>:<file>

git worktree add [-b <new-branch>] <path> [<commit-ish>]
git worktree list | remove <path> | prune

git tag <name> [<commit>]                  # lightweight
git tag -a|-s <name> -m "<message>"        # annotated / signed
git push origin <tag> | --follow-tags
git verify-tag <tag> ; git verify-commit <commit>`,
    },
  },

  examples: [
    {
      id: "bisect-simulation",
      title: "How bisect narrows the search",
      level: "basic",
      language: "javascript",
      runnable: true,
      explanation: "A simulation of bisect over 16 commits where the bug arrived in `c11`. Git keeps a known-good and a known-bad boundary and tests the midpoint each time; four verdicts are enough for 16 commits (log2 16 = 4). Change the index in `isBad` and count the steps.",
      code: `// 16 commits, oldest first. The bug was introduced in c11.
const commits = Array.from({ length: 16 }, (_, i) => "c" + i);
const isBad = (id) => Number(id.slice(1)) >= 11;

let good = 0;                    // index of a known-good commit
let bad = commits.length - 1;    // index of a known-bad commit
let step = 0;
while (bad - good > 1) {
  const mid = Math.floor((good + bad) / 2);
  const verdict = isBad(commits[mid]) ? "bad" : "good";
  step++;
  console.log(\`step \${step}: test \${commits[mid]} -> \${verdict}\`);
  if (verdict === "bad") bad = mid; else good = mid;
}
console.log(\`\${commits[bad]} is the first bad commit\`);`,
      expectedOutput: `step 1: test c7 -> good
step 2: test c11 -> bad
step 3: test c9 -> good
step 4: test c10 -> good
c11 is the first bad commit`,
    },
    {
      id: "bisect-run-script",
      title: "A reproduction script for git bisect run",
      level: "intermediate",
      language: "javascript",
      filename: "scripts/repro-rounding.js",
      explanation: "Run with `git bisect run node scripts/repro-rounding.js`. The script must live outside the tracked tree (or be untracked) so that it exists at every commit bisect checks out; copy it to `/tmp` if needed. It exits `125` when the commit cannot be tested, which tells bisect to skip it rather than wrongly blaming it.",
      code: `// Node.js script: exit 0 = good, 1 = bad, 125 = cannot test (skip)
let cart;
try {
  cart = require("../src/cart.js");
} catch {
  process.exit(125); // this commit does not build or the module moved
}

const total = cart.total([{ price: 0.1, qty: 3 }, { price: 0.2, qty: 1 }]);
if (total !== 0.5) {
  console.error(\`expected 0.5, got \${total}\`);
  process.exit(1);
}
process.exit(0);`,
    },
    {
      id: "blame-ignore-revs",
      title: "Keep blame useful after a mass reformat",
      level: "advanced",
      language: "bash",
      explanation: "After a repo-wide formatting commit every line blames to the formatter. Listing that commit in `.git-blame-ignore-revs` makes blame look through it to the previous meaningful change. Committing the file shares it with the team, and GitHub uses it in the web blame view automatically.",
      code: `$ npx prettier --write . && git commit -am "style: format with prettier"
$ git rev-parse HEAD >> .git-blame-ignore-revs
$ git add .git-blame-ignore-revs && git commit -m "chore: ignore formatting commit in blame"
$ git config blame.ignoreRevsFile .git-blame-ignore-revs
$ git blame src/tax.ts      # attributes lines to their real authors again`,
    },
    {
      id: "worktree-review",
      title: "Review a teammate's PR without touching your branch",
      level: "real-world",
      language: "bash",
      explanation: "GitHub exposes every PR head as `refs/pull/<n>/head`. Fetching it into a local branch and adding a worktree lets you run the PR's tests side by side with your own work, then throw the directory away.",
      code: `$ git fetch origin pull/91/head:review/pr-91
$ git worktree add ../shop-pr-91 review/pr-91
$ (cd ../shop-pr-91 && npm ci && npm test)
$ git worktree remove ../shop-pr-91 && git branch -D review/pr-91`,
    },
  ],

  visualization: {
    id: "git-graph",
    caption: "Make a line of eight or more commits on main, pick one as the 'bug' commit and play bisect by hand: always pick the middle of the remaining range and count how many checkouts you need. Then create a tag on a commit and notice it never moves when you add more commits, unlike a branch.",
  },

  internals: `During bisection Git stores state in \`.git/BISECT_START\` (where you began), \`.git/BISECT_LOG\` (every command, replayable with \`git bisect replay\`) and refs \`refs/bisect/bad\` and \`refs/bisect/good-*\`. The next commit to test is chosen by computing, for each candidate, how many candidates are its ancestors, and picking the one closest to half. With merges in history the candidate set is a DAG, not a line, so the step count can exceed log2(n) slightly.

Blame works by taking the file at HEAD and repeatedly diffing it against parent versions; lines unchanged by a commit's diff are "passed" to the parent, and lines introduced by the diff are assigned to that commit. \`-M\`/\`-C\` add a search for matching blocks elsewhere, which is why they are slower.

A linked worktree has a \`.git\` *file* (not directory) containing \`gitdir: /path/to/main/.git/worktrees/<name>\`. That directory holds the worktree's own \`HEAD\`, \`index\` and logs, while \`commondir\` points back to the shared repository. An annotated tag is an object of type \`tag\` (\`git cat-file -p v2.4.0\` shows \`object\`, \`type\`, \`tag\`, \`tagger\` and the message, followed by the signature block if signed).`,

  mistakes: [
    {
      title: "Forgetting git bisect reset",
      explanation: "After bisect finishes, HEAD is still detached at some old commit. New commits made there belong to no branch and are easy to lose. Always end with `git bisect reset` (it returns to the branch you started from).",
      wrong: { language: "bash", code: `9f3b7d1e is the first bad commit
$ vim src/cart.js && git commit -am "fix rounding"   # committed on detached HEAD` },
      right: { language: "bash", code: `9f3b7d1e is the first bad commit
$ git bisect reset
$ git switch -c fix/rounding && vim src/cart.js && git commit -am "fix(cart): sum before rounding"` },
    },
    {
      title: "A bisect run script that returns the wrong exit codes",
      explanation: "If a build failure exits with code 1, bisect treats it as 'bad' and may blame an unrelated commit that merely broke the build. Exit 125 for untestable commits, and make sure exit codes above 127 (for example a process killed by a signal) are not your 'bad' signal, because they abort the bisection.",
      wrong: { language: "bash", code: `$ git bisect run sh -c 'npm run build && npm test'   # build errors count as "bad"` },
      right: { language: "bash", code: `$ git bisect run sh -c 'npm run build || exit 125; npm test -- cart.test.js'` },
    },
    {
      title: "Expecting git push to publish tags",
      explanation: "Plain `git push` pushes branches only. The release pipeline that triggers on tags never runs, and teammates cannot see the tag.",
      wrong: { language: "bash", code: `$ git tag -a v2.4.0 -m "Release 2.4.0"
$ git push` },
      right: { language: "bash", code: `$ git tag -a v2.4.0 -m "Release 2.4.0"
$ git push origin v2.4.0        # or: git push --follow-tags` },
    },
  ],

  bestPractices: [
    "Write a minimal, fast reproduction script before bisecting; `git bisect run` with a 10-second test beats a manual hour.",
    "Use `git bisect start --first-parent` on repositories that merge PRs with merge commits, so you find the offending PR first and drill in afterwards.",
    "Commit `.git-blame-ignore-revs` alongside large formatting or rename commits so blame stays meaningful.",
    "Prefer `git worktree` over stashing when you need a second branch for more than a few minutes, and remove worktrees when done.",
    "Use annotated (ideally signed) tags for releases, never move a published tag, and push tags explicitly.",
  ],

  interview: [
    {
      question: "How would you find which commit introduced a regression among 2,000 commits?",
      answer: "Use `git bisect`: mark the current commit bad and a known-good release good, then let Git binary-search. Each verdict halves the range, so about 11 steps suffice (log2 2000 is roughly 11). Automate with `git bisect run` and a script that exits 0 for good, 1 for bad and 125 for untestable commits. On a merge-heavy history, `--first-parent` first identifies the guilty PR.",
      level: "intermediate",
    },
    {
      question: "What is the difference between a lightweight and an annotated tag?",
      answer: "A lightweight tag is only a ref pointing at a commit. An annotated tag is a separate tag object with its own hash that stores the tagger, date, message and optionally a GPG or SSH signature, and the ref points at that object. Release tools and `git describe` (by default) use annotated tags.",
      level: "beginner",
    },
    {
      question: "A line looks wrong but `git blame` points to a formatting commit. How do you find the real origin?",
      answer: "Run `git blame <formatting-commit>^ -- file` to blame the parent, or ignore the commit with `--ignore-rev` / a committed `.git-blame-ignore-revs` file. If the logic was moved from elsewhere, add `-C -C -M`. For lines that have since been deleted, use `git log -S` or `-G` to find commits that added or removed the text.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "find-first-bad",
      title: "Implement bisect's search",
      difficulty: "medium",
      language: "javascript",
      prompt: "Implement `findFirstBad(commits, isBad)`. `commits` is an array of commit ids ordered oldest to newest; the **last** commit is known to be bad, and once a commit is bad every later commit is bad too. Return the id of the first bad commit (it may be `commits[0]`). Call `isBad` as few times as possible: for 1,024 commits you may call it at most 11 times.",
      requirements: ["Return the first commit for which `isBad` is true", "Do not test the last commit (it is known to be bad)", "Use O(log n) calls to `isBad`"],
      input: `findFirstBad(["a", "b", "c", "d", "e"], (c) => c >= "d")`,
      expectedOutput: `"d"`,
      starter: `function findFirstBad(commits, isBad) {
  // A linear scan is correct but far too slow for bisect.
  for (const c of commits) {
    if (isBad(c)) return c;
  }
  return commits[commits.length - 1];
}
`,
      hints: [
        "Keep two indexes: the lowest index that could still be the answer, and an index known to be bad.",
        "Start with `lo = 0` and `hi = commits.length - 1`; loop while `lo < hi`.",
        "Test `mid = Math.floor((lo + hi) / 2)`: if it is bad the answer is at or before `mid` (`hi = mid`), otherwise it is after (`lo = mid + 1`).",
      ],
      tests: [
        { description: "bug in the middle", call: `findFirstBad(["a", "b", "c", "d", "e"], (c) => c >= "d")`, expected: "d" },
        { description: "every commit bad", call: `findFirstBad(["a", "b", "c"], () => true)`, expected: "a" },
        { description: "only the last commit bad", call: `findFirstBad(["a", "b", "c", "d"], (c) => c === "d")`, expected: "d" },
        { description: "single commit", call: `findFirstBad(["x"], () => true)`, expected: "x" },
        { description: "1,024 commits in at most 11 tests", call: `(() => { let n = 0; const ids = Array.from({ length: 1024 }, (_, i) => "c" + i); const r = findFirstBad(ids, (c) => { n++; return Number(c.slice(1)) >= 700; }); return [r, n <= 11]; })()`, expected: ["c700", true], hidden: true },
      ],
      solution: `function findFirstBad(commits, isBad) {
  let lo = 0;
  let hi = commits.length - 1; // known bad
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (isBad(commits[mid])) hi = mid;
    else lo = mid + 1;
  }
  return commits[lo];
}`,
      explanation: "This is a lower-bound binary search: the invariant is that the answer is always within `[lo, hi]` and `hi` is bad. Each test halves the range, giving at most ceil(log2 n) calls, which is exactly why `git bisect` scales to thousands of commits. Real bisect generalises this to a commit DAG with merges.",
    },
    {
      kind: "self-check",
      id: "hotfix-with-worktree-and-tag",
      title: "Ship a hotfix with a worktree and a signed tag",
      difficulty: "medium",
      language: "bash",
      prompt: "You are midway through `feature/search` with uncommitted changes. Production (tag `v2.4.0` on main) has a bug. Write the exact command sequence to: find the bad commit since `v2.3.0` using an existing test file `test/checkout.test.js`, fix it on a new branch in a separate worktree based on `origin/main`, push the branch, and after the PR is merged tag `v2.4.1` as a signed annotated tag and publish it. Your feature work must remain untouched.",
      requirements: ["Use git bisect run with sensible exit codes", "Use a worktree rather than stash or a new clone", "Create and push a signed annotated tag", "Clean up the worktree and bisect state"],
      hints: [
        "Bisect inside the new worktree so your feature directory is never checked out to old commits.",
        "`git bisect run sh -c 'npm ci || exit 125; node --test test/checkout.test.js'` is one way to map build failures to skip.",
      ],
      checklist: [
        "Creates a worktree with `git worktree add -b hotfix/... ../dir origin/main`",
        "Runs `git bisect start`, `git bisect bad`, `git bisect good v2.3.0` and `git bisect run` inside the worktree",
        "Maps untestable commits to exit code 125",
        "Runs `git bisect reset` before committing the fix",
        "Tags with `git tag -s v2.4.1 -m ...` on the merged main commit and pushes with `git push origin v2.4.1`",
        "Removes the worktree with `git worktree remove`",
      ],
      solution: `git fetch origin
git worktree add -b hotfix/checkout ../shop-hotfix origin/main
cd ../shop-hotfix

git bisect start
git bisect bad HEAD
git bisect good v2.3.0
git bisect run sh -c 'npm ci --silent || exit 125; node --test test/checkout.test.js'
git bisect reset            # back to hotfix/checkout

# fix the bug identified above, with a regression test
git commit -am "fix(checkout): restore gateway timeout"
git push -u origin hotfix/checkout
gh pr create --fill

# after the PR is merged
git switch main && git pull --ff-only
git tag -s v2.4.1 -m "Release 2.4.1"
git push origin v2.4.1

cd ../shop
git worktree remove ../shop-hotfix`,
      explanation: "The worktree isolates both the bisection (which checks out many old commits) and the fix from your uncommitted feature work. Exit 125 prevents build breakages from being misread as the bug. Tagging after the merge ensures the tag names the exact commit that was reviewed and deployed, and pushing the tag explicitly triggers any tag-based release workflow.",
    },
  ],

  quiz: [
    {
      id: "l13-bisect-steps",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Roughly how many test steps does `git bisect` need to search 1,000 linear commits?",
      options: ["About 10", "About 100", "About 500", "1,000"],
      answer: 0,
      explanation: "Each verdict halves the candidates; log2 1000 is about 10.",
    },
    {
      id: "l13-bisect-exit",
      format: "single",
      category: "completion",
      difficulty: "medium",
      prompt: "In a `git bisect run` script, which exit code tells Git to **skip** the current commit?",
      options: ["0", "1", "125", "128"],
      answer: 2,
      optionNotes: ["0 means good.", "1 means bad.", null, "Codes above 127 abort the bisection."],
      explanation: "125 is reserved for 'cannot test this commit'; Git then tries a neighbouring commit.",
    },
    {
      id: "l13-pickaxe",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A function named `applyLegacyDiscount` existed last year but is gone now. Which command finds the commits that added and removed it?",
      options: ["`git blame src/discount.ts`", "`git log -S'applyLegacyDiscount' --oneline`", "`git show applyLegacyDiscount`", "`git grep applyLegacyDiscount`"],
      answer: 1,
      optionNotes: ["Blame only covers lines that still exist.", null, "That is not a revision name.", "`git grep` searches the current tree (or a given tree), not the history of changes."],
      explanation: "The pickaxe `-S` lists commits where the number of occurrences of the string changed.",
    },
    {
      id: "l13-worktree-same-branch",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "By default Git lets you check out the same branch in two worktrees at once.",
      answer: false,
      explanation: "Git refuses, because two working directories moving one branch ref would corrupt each other's view. Use a different branch or a detached HEAD.",
    },
    {
      id: "l13-tag-push",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the command to push annotated tags reachable from the commits being pushed: `git push --________`",
      accepted: ["follow-tags", "--follow-tags"],
      explanation: "`--follow-tags` pushes annotated tags that point at commits included in the push.",
    },
  ],

  recap: [
    "`git bisect` binary-searches history; `git bisect run` automates it using exit codes 0 (good), 1-127 (bad), 125 (skip).",
    "`blame -w -C -M` attributes current lines; `log -S`/`-G` find added or removed text; `log -L` follows a function or line range.",
    "`.git-blame-ignore-revs` hides formatting commits from blame, on the command line and on GitHub.",
    "Worktrees give extra working directories sharing one repository; a branch can be checked out in only one of them.",
    "Annotated tags are objects with metadata and optional signatures; tags must be pushed explicitly and should never be moved once published.",
  ],

  flashcards: [
    { id: "fc-bisect", kind: "definition", front: "What does `git bisect` do?", back: "Binary search through history between a good and a bad commit to find the first commit that introduced a change." },
    { id: "fc-bisect-codes", kind: "syntax", front: "`git bisect run` exit codes", back: "0 = good, 1-127 except 125 = bad, 125 = skip, >127 = abort." },
    { id: "fc-pickaxe-log-s", kind: "syntax", front: "Find commits that added or removed the string `retryCount`", back: "`git log -S'retryCount'` (add `-p` for patches; `-G` takes a regex)." },
    { id: "fc-worktree", kind: "concept", front: "What is shared and what is separate between worktrees?", back: "Shared: objects, refs, config. Separate: working files, index and HEAD per worktree." },
    { id: "fc-annotated", kind: "concept", front: "Lightweight vs annotated tag", back: "Lightweight: just a ref. Annotated: a tag object with tagger, date, message and optional signature." },
  ],

  references: [
    { label: "git-bisect documentation", url: "https://git-scm.com/docs/git-bisect" },
    { label: "git-blame documentation", url: "https://git-scm.com/docs/git-blame" },
    { label: "git-worktree documentation", url: "https://git-scm.com/docs/git-worktree" },
    { label: "Pro Git: Tagging", url: "https://git-scm.com/book/en/v2/Git-Basics-Tagging" },
    { label: "GitHub Docs: About commit signature verification", url: "https://docs.github.com/en/authentication/managing-commit-signature-verification/about-commit-signature-verification" },
  ],
};

export default bisectBlameWorktreesTags;
