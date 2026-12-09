import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 8: rebase                                                           */
/* -------------------------------------------------------------------------- */

const rebase: Lesson = {
  slug: "git-rebase",
  title: "Rebase: Replaying Commits, Interactive Rebase and the Golden Rule",
  level: "intermediate",
  minutes: 40,
  summary: "Understand rebase as replaying commits onto a new base, compare it with merge, clean up history interactively and rebase safely in a team.",
  objectives: [
    "Explain what rebase does step by step and why it creates new commit ids",
    "Compare merge and rebase and choose between them for a given situation",
    "Use interactive rebase to reorder, squash, fixup, reword and drop commits",
    "Follow the golden rule and use `--force-with-lease` safely",
  ],
  keyConcepts: ["Rebase", "Replay", "Upstream", "--onto", "Interactive rebase", "squash / fixup", "--autosquash", "Golden rule", "--force-with-lease"],

  what: `\`git rebase <upstream>\` takes the commits on your current branch that are not in \`<upstream>\`, and **replays them one by one on top of** \`<upstream>\`'s tip. The result is the same changes, but with a new base, as if you had started your work from the latest upstream.

Because each replayed commit has a different parent, it is a **new commit with a new id**. The old commits still exist (reachable through the reflog and \`ORIG_HEAD\`) until garbage collected.

**Interactive rebase** (\`git rebase -i\`) lets you edit the list of commits being replayed: reorder them, squash several into one, edit messages or drop commits entirely.`,

  why: `Merge and rebase solve the same problem (integrating diverged work) with different history shapes:

- **Merge** preserves history exactly as it happened, adding a merge commit. Truthful but can get noisy with many "Merge branch 'main' into feature" commits.
- **Rebase** produces a **linear history** that reads like a story: each feature's commits sit on top of the latest main. Easier to read, bisect and revert, but rewrites commits.

Interactive rebase is how professionals turn a messy series of "wip", "fix typo", "actually fix it" commits into a clean, reviewable set before opening a pull request.`,

  how: `Running \`git rebase main\` on branch \`feature\`:

1. Find \`merge-base(main, feature)\` and list commits in \`main..feature\` (oldest first), skipping merges by default and skipping commits whose **patch** is already in main (identified by patch-id, e.g. a commit that was cherry-picked into main).
2. Detach HEAD at \`main\`'s tip.
3. For each commit, apply its change (a cherry-pick: diff against its original parent, three-way merged onto the current HEAD) and commit it with the original author, date and message.
4. If a step conflicts, stop. You resolve, \`git add\`, and \`git rebase --continue\` (or \`--skip\` the commit, or \`--abort\` everything).
5. When all commits are applied, move \`refs/heads/feature\` to the new tip and reattach HEAD. \`ORIG_HEAD\` points at the old tip.

\`git rebase --onto <newbase> <upstream> <branch>\` generalises this: replay \`upstream..branch\` onto \`newbase\`.`,

  subtopics: [
    {
      title: "Merge vs rebase",
      body: `| | Merge | Rebase |
|---|---|---|
| History shape | Branching, true record | Linear |
| Rewrites commits | No | Yes (new ids) |
| Conflicts | Resolved once, in the merge commit | Possibly once per replayed commit |
| Safe on shared branches | Yes | Only if nobody else built on the old commits |
| Revert a whole feature | \`git revert -m 1 <merge>\` | Revert each commit (or squash first) |

A common team convention: **rebase your private feature branch onto main** to stay current and keep the PR clean, then **merge (or squash-merge) into main** via the pull request.`,
    },
    {
      title: "The golden rule and force pushing",
      body: `**Never rebase commits that others have based work on.** If you rebase a pushed branch, your local branch and the remote have diverged (same changes, different ids). Pushing requires a force push, and teammates who pulled the old commits now have duplicates to untangle.

On your own feature branch (even if pushed for a PR), rebasing is normal; push with **\`git push --force-with-lease\`**, which refuses to overwrite the remote if it has commits you have not seen (for example, a reviewer pushed a fix). Plain \`--force\` overwrites unconditionally.`,
      code: {
        language: "bash",
        code: `$ git fetch origin
$ git rebase origin/main
Successfully rebased and updated refs/heads/feature/search.
$ git push --force-with-lease
To github.com:acme/shop.git
 + 8b9c0d1...3e4f5a6 feature/search -> feature/search (forced update)`,
      },
    },
    {
      title: "Interactive rebase",
      body: `\`git rebase -i <base>\` opens an editable list of the commits after \`<base>\`, oldest first. Change the command word on each line:

- \`pick\`: keep as is
- \`reword\`: keep, edit the message
- \`edit\`: stop after applying so you can amend or split it
- \`squash\`: meld into the previous commit, combining messages
- \`fixup\`: meld into the previous commit, discarding this message (\`fixup -C\` keeps this message instead)
- \`drop\`: remove the commit
- \`exec <cmd>\`: run a shell command (e.g. tests) at that point

Reordering lines reorders commits. With \`git commit --fixup=<id>\` and \`git rebase -i --autosquash\`, fixup commits are moved and marked automatically.`,
      code: {
        language: "text",
        code: `pick 1a2b3c4 feat(search): add index builder
pick 5d6e7f8 wip
pick 9a0b1c2 feat(search): rank by relevance
pick 3d4e5f6 fix typo in ranking

# Rebase 7e8f9a0..3d4e5f6 onto 7e8f9a0 (4 commands)
#
# Commands:
# p, pick <commit> = use commit
# r, reword <commit> = use commit, but edit the commit message
# e, edit <commit> = use commit, but stop for amending
# s, squash <commit> = use commit, but meld into previous commit
# f, fixup [-C | -c] <commit> = like "squash" but keep only the previous
#                    commit's log message, unless -C is used
# x, exec <command> = run command (the rest of the line) using shell
# d, drop <commit> = remove commit`,
      },
    },
    {
      title: "Conflicts during rebase: ours and theirs are swapped",
      body: `Rebase replays *your* commits onto *upstream*. While it runs, HEAD is the partially rebuilt branch based on upstream. So during a rebase conflict, **"ours" (HEAD, stage 2) is the upstream side** and **"theirs" (stage 3) is the commit of yours being replayed**. \`git checkout --theirs file\` therefore keeps *your* version, the opposite of a merge.

\`git pull --rebase\` (or \`pull.rebase=true\`) uses rebase instead of merge when integrating upstream changes into your local branch, avoiding needless merge commits.`,
    },
  ],

  syntax: {
    code: {
      language: "bash",
      code: `git rebase <upstream>                      # replay current branch onto upstream
git rebase --onto <newbase> <upstream> [<branch>]
git rebase -i <base>                       # interactive
git rebase -i --autosquash <base>          # apply fixup!/squash! commits
git commit --fixup=<commit>                # create a fixup! commit for later
git rebase --continue | --skip | --abort
git rebase --update-refs <upstream>        # also move branches stacked on top
git pull --rebase
git push --force-with-lease`,
    },
  },

  examples: [
    {
      id: "rebase-model",
      title: "Rebase as replaying commits",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const parents = { A: [], B: ["A"], C: ["B"], D: ["C"], X: ["B"], Y: ["X"] };
const branches = { main: "D", feature: "Y" };

const anc = (id, s = new Set()) => {
  if (!s.has(id)) { s.add(id); parents[id].forEach((p) => anc(p, s)); }
  return s;
};

function rebase(branch, onto) {
  const exclude = anc(branches[onto]);
  // commits in onto..branch, oldest first (walk first parents back from the tip)
  const steps = [];
  for (let c = branches[branch]; !exclude.has(c); c = parents[c][0]) steps.unshift(c);
  let base = branches[onto];
  for (const c of steps) {
    const copy = c + "'";          // a new commit: same change, new parent
    parents[copy] = [base];
    base = copy;
  }
  branches[branch] = base;
  return steps;
}

console.log("replayed:", rebase("feature", "main"));
console.log("feature ->", branches.feature, "parent", parents[branches.feature][0]);
console.log("X' parent:", parents["X'"][0]);
console.log("old commits still exist:", "X" in parents && "Y" in parents);`,
      expectedOutput: `replayed: [ 'X', 'Y' ]
feature -> Y' parent X'
X' parent: D
old commits still exist: true`,
      explanation: "Only the commits unique to `feature` are replayed, oldest first, onto `main`'s tip `D`. The copies `X'` and `Y'` are new commits; the originals are untouched and simply no longer referenced by the branch (the reflog and `ORIG_HEAD` still know them). After this, merging feature into main would be a fast-forward.",
    },
    {
      id: "rebase-cli",
      title: "Updating a feature branch with rebase",
      level: "intermediate",
      language: "bash",
      code: `$ git log --oneline --graph --all -6
* 2a3b4c5 (origin/main, main) fix(cart): round totals
| * 8b9c0d1 (HEAD -> feature/search) feat(search): rank by relevance
| * 1d2e3f4 feat(search): add index builder
|/
* 7e8f9a0 fix(api): retry on 503
$ git rebase main
Successfully rebased and updated refs/heads/feature/search.
$ git log --oneline --graph -4
* 3e4f5a6 (HEAD -> feature/search) feat(search): rank by relevance
* 6b7c8d9 feat(search): add index builder
* 2a3b4c5 (origin/main, main) fix(cart): round totals
* 7e8f9a0 fix(api): retry on 503`,
      explanation: "Before: diverged history. After: the two feature commits sit on top of main with new ids. History is linear and a later merge into main can fast-forward. Run the tests after rebasing: each replayed commit is a new snapshot that nobody has tested yet.",
    },
    {
      id: "interactive-cleanup",
      title: "Cleaning up a branch with fixup and autosquash",
      level: "advanced",
      language: "bash",
      code: `$ git log --oneline origin/main..
9a0b1c2 feat(search): rank by relevance
1d2e3f4 feat(search): add index builder
$ # reviewer spotted a bug in the index builder
$ git add src/search/index.js
$ git commit --fixup=1d2e3f4
[feature/search 4f5a6b7] fixup! feat(search): add index builder
$ git rebase -i --autosquash origin/main
# step list is pre-arranged:
#   pick 1d2e3f4 feat(search): add index builder
#   fixup 4f5a6b7 fixup! feat(search): add index builder
#   pick 9a0b1c2 feat(search): rank by relevance
Successfully rebased and updated refs/heads/feature/search.
$ git log --oneline origin/main..
c8d9e0f feat(search): rank by relevance
b7a6c5d feat(search): add index builder
$ git push --force-with-lease`,
      explanation: "`--fixup` records which commit the fix belongs to; `--autosquash` moves it right after its target and marks it `fixup`, so the bug never appears in history. Set `rebase.autoSquash=true` to make this the default for interactive rebases.",
    },
    {
      id: "rebase-onto",
      title: "Real-world: moving a branch with --onto",
      level: "real-world",
      language: "bash",
      code: `# feature/b was branched from feature/a, but feature/a was squash-merged into main.
# Replay only feature/b's own commits onto main:
$ git rebase --onto origin/main feature/a feature/b
Successfully rebased and updated refs/heads/feature/b.

# Stacked branches: rebase the bottom branch and move the ones above it too
$ git switch feature/c        # c is based on b, which is based on a
$ git rebase --update-refs origin/main
Successfully rebased and updated refs/heads/feature/c.
Updated the following refs with --update-refs:
	refs/heads/feature/a
	refs/heads/feature/b`,
      explanation: "`--onto newbase upstream branch` replays `upstream..branch` onto `newbase`: the standard fix when the branch you were based on was squash-merged (its commits will never appear in main, so a plain rebase would replay them again). `--update-refs` (Git 2.38+) keeps a whole stack of dependent branches in sync.",
    },
  ],

  visualization: {
    id: "git-graph",
    caption: "Create a feature branch with two commits, add a commit on main, then rebase the feature onto main. Notice the feature commits are re-created with new ids on top of main, and the old ones are left behind.",
  },

  internals: `### Rebase is a sequence of cherry-picks

Modern rebase uses the **sequencer** (\`.git/rebase-merge/\`): a file listing the remaining steps, a file of completed steps, the original head (\`orig-head\`), the onto commit and author scripts. Each \`pick\` performs a three-way merge using the commit's **parent** as the base, the current HEAD as ours and the commit as theirs. This is why conflicts can occur at each step, and why \`--continue\` can resume after you fix one.

### Skipping already-applied commits

Before replaying, rebase computes a **patch-id** (a hash of the diff with whitespace and line numbers ignored) for each candidate commit and for upstream commits since the merge base. Candidates whose patch-id matches an upstream commit are dropped: if your fix was already cherry-picked into main, it is not applied twice. Use \`--reapply-cherry-picks\` to disable this.

### Merges during rebase

By default rebase **linearises**: merge commits on your branch are dropped and their non-merge ancestors are replayed. \`--rebase-merges\` instead recreates the merge topology using \`label\`, \`reset\` and \`merge\` commands in the step list.

### Dates and identities

Replayed commits keep the original **author** and author date; the **committer** and committer date become you and now. \`--committer-date-is-author-date\` and \`--reset-author-date\` change that.

> [!WARNING]
> \`git push --force-with-lease\` without arguments compares against your remote-tracking ref. If a background job (e.g. your IDE) runs \`git fetch\`, the lease may be satisfied even though you never looked at the new commits. \`--force-if-includes\` (Git 2.30+) adds a check that the remote tip is in your reflog.`,

  mistakes: [
    {
      title: "Rebasing a shared branch",
      explanation: "Rebasing `main` or any branch others have pulled rewrites commits they depend on, creating duplicate commits and confusing conflicts across the team. Only rebase commits that are yours alone.",
      wrong: { language: "bash", code: `git switch main\ngit rebase feature        # rewrites shared main\ngit push --force` },
      right: { language: "bash", code: `git switch feature\ngit rebase origin/main    # rewrite only your branch\ngit push --force-with-lease` },
    },
    {
      title: "Using `--force` instead of `--force-with-lease`",
      explanation: "`--force` silently deletes any commits a teammate pushed to the branch since your last fetch. `--force-with-lease` refuses in that case.",
    },
    {
      title: "Picking the wrong side in a rebase conflict",
      explanation: "During a rebase, `--ours` is the upstream and `--theirs` is your commit. Teams regularly lose their own changes by running `git checkout --ours` expecting to keep their work. Read the zdiff3 markers or the commit being applied (`git status` shows it) before choosing.",
    },
  ],

  bestPractices: [
    "Rebase private branches onto the latest `origin/main` before opening or updating a PR.",
    "Use `git commit --fixup` + `git rebase -i --autosquash` to address review feedback cleanly.",
    "Always push rewritten branches with `--force-with-lease` (optionally `--force-if-includes`).",
    "Run tests after a rebase; consider `git rebase -x \"npm test\"` to test every replayed commit.",
    "If a rebase gets confusing, `git rebase --abort` and try again, or use merge instead.",
  ],

  interview: [
    {
      question: "Merge or rebase: which should you use?",
      answer: "Both integrate changes. Merge preserves exact history with a merge commit and never rewrites commits, so it is safe on shared branches. Rebase replays commits on a new base for a linear history but creates new commit ids, so it should be used only on commits nobody else depends on. A common policy: rebase your feature branch onto main to keep it current, then merge or squash-merge it via a PR.",
      level: "intermediate",
    },
    {
      question: "Why does rebase change commit ids even when there are no conflicts?",
      answer: "A commit id is a hash of its content, which includes the parent id and committer timestamp. Replaying onto a new base changes the parent (and committer date), so every replayed commit is a new object with a new id.",
      level: "beginner",
    },
    {
      question: "What does `git rebase --onto A B C` do?",
      answer: "It takes the commits reachable from C but not from B (`B..C`) and replays them on top of A, then moves branch C to the result. It is used to transplant part of a branch, e.g. when a branch was based on another feature that has since been squash-merged.",
      level: "advanced",
    },
    {
      question: "What is the difference between `--force` and `--force-with-lease`?",
      answer: "`--force` overwrites the remote ref unconditionally. `--force-with-lease` only overwrites if the remote ref still points where your remote-tracking ref says it does, so it fails if someone else pushed in the meantime and protects their work.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "rebase-sim",
      title: "Simulate rebase with patch-id skipping",
      difficulty: "hard",
      language: "javascript",
      prompt: `Commits are \`{ parent, patch }\` (linear history, \`parent\` is an id or \`null\`). Implement \`rebase(commits, branchTip, ontoTip)\`:

1. Collect the commits reachable from \`branchTip\` but not from \`ontoTip\`, **oldest first**.
2. Skip any whose \`patch\` equals the patch of a commit reachable from \`ontoTip\` (already applied upstream).
3. Replay the rest onto \`ontoTip\`: for each, create \`commits[id + "'"] = { parent: <previous new tip>, patch }\`.
4. Return the new tip id (or \`ontoTip\` if nothing was replayed).`,
      requirements: ["Replay oldest first", "Skip commits whose patch already exists upstream", "New ids are original id + \"'\"", "Return the new tip"],
      starter: `function rebase(commits, branchTip, ontoTip) {
  return branchTip;
}
`,
      hints: [
        "Build the set of ids reachable from `ontoTip` by following `parent` until `null`, and a set of their patches.",
        "Walk from `branchTip` backwards until you reach an id in the upstream set; `unshift` each id to get oldest-first order.",
        "Keep `let tip = ontoTip;` and for each kept commit create the copy with `parent: tip`, then set `tip` to the copy's id.",
      ],
      tests: [
        { description: "replays two commits", call: `(() => { const c = { A: { parent: null, patch: "a" }, B: { parent: "A", patch: "b" }, X: { parent: "A", patch: "x" }, Y: { parent: "X", patch: "y" } }; const tip = rebase(c, "Y", "B"); return [tip, c["Y'"].parent, c["X'"].parent]; })()`, expected: ["Y'", "X'", "B"] },
        { description: "skips a patch already upstream", call: `(() => { const c = { A: { parent: null, patch: "a" }, B: { parent: "A", patch: "x" }, X: { parent: "A", patch: "x" }, Y: { parent: "X", patch: "y" } }; const tip = rebase(c, "Y", "B"); return [tip, c["Y'"].parent, "X'" in c]; })()`, expected: ["Y'", "B", false] },
        { description: "already up to date", call: `(() => { const c = { A: { parent: null, patch: "a" }, B: { parent: "A", patch: "b" } }; return rebase(c, "A", "B"); })()`, expected: "B" },
        { description: "originals untouched", call: `(() => { const c = { A: { parent: null, patch: "a" }, B: { parent: "A", patch: "b" }, X: { parent: "A", patch: "x" } }; rebase(c, "X", "B"); return c.X.parent; })()`, expected: "A", hidden: true },
      ],
      solution: `function rebase(commits, branchTip, ontoTip) {
  const upstream = new Set();
  const upstreamPatches = new Set();
  for (let c = ontoTip; c !== null; c = commits[c].parent) {
    upstream.add(c);
    upstreamPatches.add(commits[c].patch);
  }
  const steps = [];
  for (let c = branchTip; c !== null && !upstream.has(c); c = commits[c].parent) {
    steps.unshift(c);
  }
  let tip = ontoTip;
  for (const id of steps) {
    const { patch } = commits[id];
    if (upstreamPatches.has(patch)) continue;
    const copy = id + "'";
    commits[copy] = { parent: tip, patch };
    tip = copy;
  }
  return tip;
}`,
      explanation: "This mirrors `git rebase`: compute `onto..branch`, drop commits whose patch-id is already upstream (e.g. cherry-picked fixes), then cherry-pick the remainder in order. The originals are never modified, which is why `git reset --hard ORIG_HEAD` can undo a rebase.",
    },
    {
      kind: "code",
      id: "interactive-steps",
      title: "Process an interactive rebase step list",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`applyRebasePlan(steps)\` where \`steps\` is an array of \`{ cmd, message }\` with \`cmd\` one of \`pick\`, \`reword\`, \`squash\`, \`fixup\`, \`drop\` (for \`reword\`, \`message\` is already the new message). Return the resulting list of commit messages:

- \`pick\` / \`reword\`: new commit with that message
- \`squash\`: meld into the previous commit; message becomes \`previous + "\\n\\n" + message\`
- \`fixup\`: meld into the previous commit, keep the previous message
- \`drop\`: remove

A \`squash\`/\`fixup\` with no previous commit should throw an \`Error\`.`,
      requirements: ["Support all five commands", "Combine messages for squash", "Throw for squash/fixup at the start"],
      input: `applyRebasePlan([{ cmd: "pick", message: "a" }, { cmd: "fixup", message: "b" }])`,
      expectedOutput: `["a"]`,
      starter: `function applyRebasePlan(steps) {
  return steps.map((t) => t.message);
}
`,
      hints: [
        "Keep a `result` array of messages; squash and fixup modify `result[result.length - 1]`.",
        "Throw `new Error(...)` when `result.length === 0` for squash/fixup.",
      ],
      tests: [
        { description: "fixup keeps previous message", call: `applyRebasePlan([{ cmd: "pick", message: "a" }, { cmd: "fixup", message: "b" }])`, expected: ["a"] },
        { description: "squash combines messages", call: `applyRebasePlan([{ cmd: "pick", message: "feat: x" }, { cmd: "squash", message: "more x" }, { cmd: "pick", message: "feat: y" }])`, expected: ["feat: x\n\nmore x", "feat: y"] },
        { description: "drop and reword", call: `applyRebasePlan([{ cmd: "drop", message: "wip" }, { cmd: "reword", message: "feat: better" }])`, expected: ["feat: better"] },
        { description: "fixup first throws", call: `(() => { try { applyRebasePlan([{ cmd: "fixup", message: "x" }]); return "no error"; } catch (e) { return "error"; } })()`, expected: "error", hidden: true },
        { description: "squash after a dropped first commit throws", call: `(() => { try { applyRebasePlan([{ cmd: "drop", message: "a" }, { cmd: "squash", message: "b" }]); return "no error"; } catch (e) { return "error"; } })()`, expected: "error", hidden: true },
      ],
      solution: `function applyRebasePlan(steps) {
  const result = [];
  for (const { cmd, message } of steps) {
    if (cmd === "pick" || cmd === "reword") result.push(message);
    else if (cmd === "squash" || cmd === "fixup") {
      if (result.length === 0) throw new Error("cannot '" + cmd + "' without a previous commit");
      if (cmd === "squash") result[result.length - 1] += "\\n\\n" + message;
    } else if (cmd !== "drop") throw new Error("unknown command " + cmd);
  }
  return result;
}`,
      explanation: "Interactive rebase executes the edited list top to bottom against a growing new history, which is why squash/fixup always meld into the commit *above* them and why Git refuses a squash on the first line.",
    },
    {
      kind: "self-check",
      id: "clean-branch",
      title: "Clean up a messy branch before review",
      difficulty: "medium",
      language: "bash",
      prompt: "Create a branch with five commits: two real features, a \"wip\" commit, a typo fix for the first feature and a debug commit to remove. Use one interactive rebase to end with exactly two clean commits, then rebase onto an updated main.",
      requirements: ["Use reorder + fixup/squash + drop in one `rebase -i`", "Rebase onto main afterwards", "Push with `--force-with-lease` if the branch is on a remote"],
      hints: ["Move the typo-fix line directly under the commit it fixes and change `pick` to `fixup`.", "Change the debug commit to `drop`."],
      checklist: [
        "`git log --oneline main..` shows exactly two commits with conventional messages",
        "No commit message contains `wip`, `typo` or `debug`",
        "`git diff ORIG_HEAD HEAD` after the interactive rebase shows only the removed debug code",
        "After `git rebase main`, `git merge-base main HEAD` equals `git rev-parse main`",
        "The test suite passes on the final tip",
      ],
      solution: `git rebase -i main
# Edited step list (lines reordered, commands changed):
# pick   a1 feat(search): add index builder
# fixup  d4 fix typo in index builder        <- moved under a1
# pick   c3 feat(search): rank by relevance
# fixup  b2 wip                               <- moved under c3, message discarded
# drop   e5 debug logging
git log --oneline main..                      # two clean commits
git diff ORIG_HEAD HEAD                       # only the debug code disappears
git switch main && git pull --ff-only && git switch -
git rebase main
npm test && git push --force-with-lease`,
      explanation: "Reordering, fixups and drops let you present the *logical* story of the change rather than the chronological one. Checking `merge-base` confirms the branch now sits on main's tip.",
    },
  ],

  quiz: [
    {
      id: "q-rebase-ids",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "After `git rebase main`, your feature commits keep their original commit ids.",
      answer: false,
      explanation: "Replayed commits have new parents (and committer dates), so they are new objects with new ids.",
    },
    {
      id: "q-golden-rule",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Three developers work on `release/2.0`. One of them rebases it onto main and force-pushes. What is the most likely consequence?",
      options: [
        "Nothing; Git reconciles automatically",
        "The other developers' local branches diverge and they risk duplicated or lost commits",
        "The remote rejects the push permanently",
        "Main is modified",
      ],
      answer: 1,
      explanation: "Rewriting a shared branch replaces commits others have; their next pull sees diverged history with duplicate changes. That is why the golden rule exists.",
    },
    {
      id: "q-rebase-theirs",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "During `git rebase origin/main`, a conflict occurs. You run `git checkout --ours src/app.js` to keep *your* feature changes. What did you actually keep?",
      options: ["Your feature commit's version", "The upstream (origin/main) side", "The merge base", "An empty file"],
      answer: 1,
      explanation: "During rebase, HEAD is the new base being built from upstream, so `--ours` is upstream and `--theirs` is the commit being replayed (yours).",
    },
    {
      id: "q-fixup-cmd",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which interactive-rebase command melds a commit into the previous one and **discards** its message?",
      accepted: ["fixup", "f"],
      explanation: "`fixup` discards the message; `squash` combines both messages.",
    },
    {
      id: "q-lease",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Why prefer `--force-with-lease` over `--force`?",
      options: ["It is faster", "It refuses if the remote has commits you have not fetched", "It creates a backup branch", "It avoids rewriting history"],
      answer: 1,
      explanation: "The lease checks that the remote ref still matches your remote-tracking ref, protecting others' pushes.",
    },
  ],

  recap: [
    "Rebase replays `upstream..branch` onto upstream's tip, creating new commits; originals stay in the reflog.",
    "Merge preserves history; rebase linearises it. Never rebase commits others depend on.",
    "Interactive rebase: pick, reword, edit, squash, fixup, drop, exec; `--autosquash` with `commit --fixup`.",
    "During rebase conflicts, ours = upstream and theirs = your commit.",
    "Push rewritten branches with `--force-with-lease`; undo a bad rebase with `ORIG_HEAD` or the reflog.",
  ],

  flashcards: [
    { id: "fc-rebase", kind: "definition", front: "What does `git rebase main` do?", back: "Replays the current branch's commits not in main onto main's tip, creating new commits, then moves the branch." },
    { id: "fc-golden", kind: "concept", front: "The golden rule of rebasing?", back: "Do not rebase commits that exist outside your repository and that others may have based work on." },
    { id: "fc-onto", kind: "syntax", front: "Replay only commits after `feature/a` on `feature/b` onto main?", back: "`git rebase --onto main feature/a feature/b`" },
    { id: "fc-autosquash", kind: "syntax", front: "Create a commit that will auto-squash into a1b2c3?", back: "`git commit --fixup=a1b2c3` then `git rebase -i --autosquash <base>`" },
  ],

  references: [
    { label: "git-scm: git-rebase", url: "https://git-scm.com/docs/git-rebase" },
    { label: "Pro Git: Rebasing", url: "https://git-scm.com/book/en/v2/Git-Branching-Rebasing" },
    { label: "Pro Git: Rewriting History", url: "https://git-scm.com/book/en/v2/Git-Tools-Rewriting-History" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 9: cherry-pick and stash                                            */
/* -------------------------------------------------------------------------- */

const cherryPickAndStash: Lesson = {
  slug: "cherry-pick-and-stash",
  title: "Cherry-Pick and Stash: Moving Individual Changes",
  level: "intermediate",
  minutes: 30,
  summary: "Copy single commits between branches with cherry-pick and park unfinished work with stash, including how both can conflict.",
  objectives: [
    "Apply one or more commits to another branch with `git cherry-pick`",
    "Explain cherry-pick as a three-way merge with the commit's parent as base",
    "Save, list, apply, pop and drop work-in-progress with `git stash`",
    "Recover a dropped stash and avoid stash-related data loss",
  ],
  keyConcepts: ["Cherry-pick", "-x provenance", "Backport", "Stash stack", "stash@{n}", "pop vs apply", "--include-untracked", "stash branch"],

  what: `**\`git cherry-pick <commit>\`** takes the change introduced by a single commit (its diff against its parent) and applies it on top of the current branch as a **new commit** with the same message and author. It is how you backport a bug fix to a release branch without merging everything else.

**\`git stash\`** takes your uncommitted changes (staged and unstaged), saves them as special commits on a stack, and resets your working directory to HEAD. Later, \`git stash pop\` (or \`apply\`) reapplies them, on the same or a different branch.`,

  why: `Real projects need surgical moves:

- A critical fix landed on \`main\`, and the \`release/2.3\` branch that customers run needs it **without** the unreleased features merged since. Cherry-pick the fix.
- You are halfway through a change when an urgent review or hotfix arrives. You do not want a half-baked commit. Stash, switch, deal with it, come back and pop.
- You started coding on the wrong branch. Stash, switch, pop.

Both tools copy changes rather than history, so they come with trade-offs (duplicate commits, conflicts) worth understanding.`,

  how: `**Cherry-pick** performs a three-way merge where:

- **base** = the picked commit's parent,
- **ours** = current HEAD,
- **theirs** = the picked commit.

Effectively "apply the diff parent→commit onto HEAD". If HEAD changed the same lines, it conflicts; resolve, \`git add\`, \`git cherry-pick --continue\`. For a merge commit you must say which parent is the base: \`-m 1\`.

**Stash** creates (up to) three commits and stores the top one in \`refs/stash\`:

1. an **index commit** recording the staged state,
2. optionally an **untracked commit** (with \`-u\`),
3. a **WIP commit** whose tree is the working directory, with parents HEAD, the index commit (and the untracked commit).

Older entries live in the reflog of \`refs/stash\`, which is why they are named \`stash@{0}\`, \`stash@{1}\`, …. \`apply\` merges the stashed changes into the current working tree; \`pop\` applies and then drops the entry **only if it applied without conflicts**.`,

  subtopics: [
    {
      title: "git cherry-pick",
      body: `- \`git cherry-pick <id>\`: apply one commit.
- \`git cherry-pick A..B\`: apply the commits after A up to B (A excluded), oldest first. Use \`A^..B\` to include A.
- \`-x\`: append "(cherry picked from commit …)" to the message: recommended for backports so the provenance is traceable.
- \`-n\` / \`--no-commit\`: apply changes to index and working tree without committing (combine several picks into one commit).
- \`--continue\`, \`--skip\`, \`--abort\`: control a multi-commit pick that stopped on a conflict.

The new commit has a different id from the original (different parent), so the same change now exists twice in the graph. When the branches are later merged, Git usually handles this cleanly because both sides made the identical change.`,
      code: {
        language: "bash",
        code: `$ git switch release/2.3
$ git cherry-pick -x 7e8f9a0
[release/2.3 c1d2e3f] fix(api): retry on 503
 Date: Tue Nov 18 14:02:11 2025 +0000
 1 file changed, 12 insertions(+), 2 deletions(-)
$ git log -1 --format=%B
fix(api): retry on 503

The payments provider returns 503 during deploys.

(cherry picked from commit 7e8f9a0c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a)`,
      },
    },
    {
      title: "git stash basics",
      body: `- \`git stash\` (= \`git stash push\`): stash tracked changes, staged and unstaged.
- \`git stash push -m "msg" -- path\`: stash only some paths with a description.
- \`-u\` / \`--include-untracked\`: also stash untracked files; \`-a\` also ignored files.
- \`--staged\` (2.35+): stash only what is staged; \`--keep-index\`: stash everything but leave the staged changes in place.
- \`git stash list\`, \`git stash show -p stash@{1}\`: inspect.
- \`git stash apply [stash@{n}]\`: reapply, keep the entry. \`pop\`: reapply and drop. \`drop\`: delete. \`clear\`: delete all.
- \`git stash branch <name> [stash@{n}]\`: create a branch at the commit where the stash was made and pop it there: conflict-free by construction.

By default \`apply\` does not restore which changes were staged; use \`--index\` to try.`,
      code: {
        language: "bash",
        code: `$ git stash push -u -m "search: half-done ranking"
Saved working directory and index state On feature/search: search: half-done ranking
$ git stash list
stash@{0}: On feature/search: search: half-done ranking
stash@{1}: WIP on main: 2a3b4c5 fix(cart): round totals
$ git stash pop
On branch feature/search
Changes not staged for commit:
	modified:   src/search/rank.js
Untracked files:
	src/search/weights.json
Dropped refs/stash@{0} (4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c)`,
      },
    },
    {
      title: "Stash pitfalls and recovery",
      body: `- Untracked files are **not** stashed by default. Switching branches afterwards leaves them behind and they may get mixed into the wrong work.
- A conflicting \`pop\` leaves the entry on the stack; after resolving, drop it manually (\`git stash drop\`).
- Stashes are local and easy to forget; a stack of ten unnamed stashes is a smell. Prefer a WIP commit on a branch for anything longer than a few hours.
- A dropped or cleared stash is an unreachable commit and can still be found until garbage collection: \`git fsck --unreachable | grep commit\`, then inspect and \`git stash apply <id>\`.`,
    },
  ],

  syntax: {
    code: {
      language: "bash",
      code: `git cherry-pick [-x] [-n] <commit>…      # apply commit(s)
git cherry-pick A^..B                     # a range, including A
git cherry-pick -m 1 <merge-commit>       # pick a merge relative to parent 1
git cherry-pick --continue | --skip | --abort

git stash [push] [-u] [-m "msg"] [-- <paths>]
git stash list | show -p [stash@{n}]
git stash apply [--index] [stash@{n}]  |  git stash pop  |  git stash drop [stash@{n}]
git stash branch <new-branch> [stash@{n}]`,
    },
  },

  examples: [
    {
      id: "cherry-pick-apply",
      title: "Cherry-pick applies a diff, not a snapshot",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Files are objects of key -> value. A commit's change is the diff from its parent.
const parentOfFix = { timeout: 30, retries: 1, region: "eu" };
const fix = { timeout: 30, retries: 3, region: "eu" };   // the fix changed retries only

function diff(before, after) {
  const changes = {};
  for (const k of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (before[k] !== after[k]) changes[k] = { from: before[k], to: after[k] };
  }
  return changes;
}

function cherryPick(target, changes) {
  const result = { ...target };
  const conflicts = [];
  for (const [k, { from, to }] of Object.entries(changes)) {
    if (result[k] === from || result[k] === to) result[k] = to;
    else conflicts.push(k);
  }
  return { result, conflicts };
}

const release = { timeout: 60, retries: 1, region: "eu" }; // release branch has its own timeout
console.log(cherryPick(release, diff(parentOfFix, fix)));
const legacy = { timeout: 30, retries: 2, region: "us" };   // someone changed retries here too
console.log(cherryPick(legacy, diff(parentOfFix, fix)));`,
      expectedOutput: `{ result: { timeout: 60, retries: 3, region: 'eu' }, conflicts: [] }
{ result: { timeout: 30, retries: 2, region: 'us' }, conflicts: [ 'retries' ] }`,
      explanation: "Only the change (`retries: 1 → 3`) travels, so the release branch keeps its own `timeout: 60`. If the target branch also changed `retries`, the base (`1`) matches neither side and Git reports a conflict. This is the three-way merge with the commit's parent as base.",
    },
    {
      id: "stash-model",
      title: "The stash is a stack",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const stack = []; // index 0 is stash@{0}, the most recent
const push = (msg) => stack.unshift(msg);
const list = () => stack.map((m, i) => \`stash@{\${i}}: \${m}\`);
const pop = (n = 0) => stack.splice(n, 1)[0];

push("WIP on main: fix header");
push("On feature: half-done ranking");
console.log(list());
console.log("popped:", pop(1));   // git stash pop stash@{1}
console.log(list());`,
      expectedOutput: `[ 'stash@{0}: On feature: half-done ranking', 'stash@{1}: WIP on main: fix header' ]
popped: WIP on main: fix header
[ 'stash@{0}: On feature: half-done ranking' ]`,
      explanation: "New stashes go on top as `stash@{0}` and everything else shifts down, so `stash@{n}` names change over time. Always use `git stash list` (and stash messages with `-m`) before popping a specific entry.",
    },
    {
      id: "backport-range",
      title: "Backporting several commits with conflicts",
      level: "advanced",
      language: "bash",
      code: `$ git switch release/2.3
$ git cherry-pick -x 1a2b3c4^..5d6e7f8      # three fix commits, oldest first
[release/2.3 9e8d7c6] fix(auth): expire sessions on password change
CONFLICT (content): Merge conflict in src/auth/session.js
error: could not apply 3c4d5e6... fix(auth): hash session tokens
hint: After resolving the conflicts, mark them with
hint: "git add/rm <pathspec>", then run
hint: "git cherry-pick --continue".
$ # resolve src/auth/session.js
$ git add src/auth/session.js
$ git cherry-pick --continue
[release/2.3 b1c2d3e] fix(auth): hash session tokens
[release/2.3 f4a5b6c] fix(auth): rotate token on login`,
      explanation: "Cherry-picking a range uses the same sequencer as rebase: each commit is applied in order, and a conflict pauses the sequence. `-x` records provenance in every message, so release managers can audit which fixes reached the branch.",
    },
    {
      id: "wrong-branch",
      title: "Real-world: started on the wrong branch",
      level: "real-world",
      language: "bash",
      code: `$ git status -sb
## main...origin/main
 M src/search/rank.js
?? src/search/weights.json
$ git stash push -u -m "ranking work started on main"
$ git switch -c feature/ranking origin/main
$ git stash pop
$ git status -sb
## feature/ranking...origin/main
 M src/search/rank.js
?? src/search/weights.json

# If you had already COMMITTED on main by mistake:
$ git branch feature/ranking           # keep the commit on a new branch
$ git reset --hard origin/main         # move main back (commit was never pushed)
$ git switch feature/ranking`,
      explanation: "For uncommitted work, stash with `-u` (so the new untracked file travels too), switch and pop. For a mistaken commit, create the branch at the current commit first, then move main back with reset (Module 5). Note that `git switch -c` alone also carries uncommitted changes along when they do not conflict; stashing is the method that works in every case.",
    },
  ],

  internals: `### Stash objects

\`\`\`text
refs/stash ──► W (WIP commit: working tree)
               ├─ parent 1: HEAD at stash time
               ├─ parent 2: I (index commit: staged state)
               └─ parent 3: U (untracked files, only with -u)
\`\`\`

\`git stash list\` is literally \`git log --format="%gd: %gs" -g refs/stash\`: a view of the stash ref's reflog. \`drop\` removes a reflog entry; the W/I/U commits become unreachable and are collected by \`gc\` later.

### apply is a merge

\`git stash apply\` runs a three-way merge with base = the stash's parent HEAD, ours = current working tree state, theirs = the WIP tree. That is why stashes can be applied on a different branch and why they can conflict.

### Cherry-pick and the sequencer

Multi-commit picks store their state in \`.git/sequencer/\` (the remaining steps, head, opts), the same machinery as \`revert\` ranges. \`CHERRY_PICK_HEAD\` records the commit being applied while a conflict is pending.

### Equivalent patches

\`git cherry -v upstream branch\` uses patch-ids to mark commits on \`branch\` as \`-\` (an equivalent change already exists upstream) or \`+\` (not yet upstream): handy to verify a backport set.`,

  mistakes: [
    {
      title: "Using cherry-pick as a substitute for merging",
      explanation: "Cherry-picking many commits between long-lived branches creates duplicate commits, loses the merge relationship and makes later merges conflict-prone. Use cherry-pick for small targeted backports; merge or rebase to integrate branches.",
    },
    {
      title: "Forgetting untracked files when stashing",
      explanation: "Plain `git stash` leaves untracked files in place; they then follow you to whatever branch you switch to.",
      wrong: { language: "bash", code: `git stash            # new-file.js stays behind\ngit switch hotfix    # new-file.js now pollutes the hotfix` },
      right: { language: "bash", code: `git stash push -u -m "feature wip"\ngit switch hotfix` },
    },
    {
      title: "Assuming pop always drops the stash",
      explanation: "If `git stash pop` hits a conflict, the entry is kept. After resolving you must `git stash drop` yourself, otherwise you may re-apply the same changes later.",
    },
  ],

  bestPractices: [
    "Use `cherry-pick -x` for backports so the original commit is traceable.",
    "Prefer fixing on main first and cherry-picking to release branches (\"upstream first\").",
    "Always name stashes (`-m`) and include untracked files (`-u`) when switching context.",
    "Prefer `git stash branch` when a stash no longer applies cleanly.",
    "Don't let stashes live long: turn longer-lived work into a WIP commit on a branch.",
  ],

  interview: [
    {
      question: "How does cherry-pick work internally?",
      answer: "It performs a three-way merge with the picked commit's parent as the base, the current HEAD as ours and the picked commit as theirs, then commits the result reusing the original message and author. The new commit has a new id because it has a different parent.",
      level: "intermediate",
    },
    {
      question: "What is the difference between `git stash pop` and `git stash apply`?",
      answer: "Both reapply the stashed changes. `apply` keeps the entry on the stash stack; `pop` drops it after a successful application (and keeps it if there was a conflict).",
      level: "beginner",
    },
    {
      question: "How would you recover a stash you dropped by accident?",
      answer: "`git stash drop` prints the dropped commit id; reapply it with `git stash apply <id>`. If the id is lost, list unreachable commits with `git fsck --unreachable --no-reflogs | grep commit`, inspect candidates with `git show`, and apply the WIP commit. This works until garbage collection prunes it.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "cherry-pick-sim",
      title: "Apply a commit's change to another branch",
      difficulty: "medium",
      language: "javascript",
      prompt: `Files are modelled as objects mapping keys to values (a missing key means "absent"). Implement \`cherryPick(parent, commit, target)\` that applies the change from \`parent\` → \`commit\` onto \`target\`:

- For every key whose value differs between \`parent\` and \`commit\`: if \`target\` still has the parent's value (or already has the commit's value), take the commit's value (deleting the key if the commit removed it); otherwise record a conflict.
- Keys the commit did not change keep the target's value.

Return \`{ result, conflicts }\` with \`conflicts\` sorted.`,
      requirements: ["Only changed keys are applied", "Support additions and deletions", "Report conflicts when the target diverged"],
      starter: `function cherryPick(parent, commit, target) {
  return { result: { ...commit }, conflicts: [] };
}
`,
      hints: [
        "Iterate over the union of keys of `parent` and `commit`; skip keys where `parent[k] === commit[k]`.",
        "A key is safe to update when `target[k] === parent[k] || target[k] === commit[k]`.",
        "To apply a deletion (`commit[k] === undefined`), `delete result[k]`.",
      ],
      tests: [
        { description: "applies only the change", call: `cherryPick({ a: 1, b: 1 }, { a: 1, b: 2 }, { a: 9, b: 1 })`, expected: { result: { a: 9, b: 2 }, conflicts: [] } },
        { description: "conflict when target changed the same key", call: `cherryPick({ a: 1 }, { a: 2 }, { a: 5 })`, expected: { result: { a: 5 }, conflicts: ["a"] } },
        { description: "addition", call: `cherryPick({}, { flag: true }, { x: 1 })`, expected: { result: { x: 1, flag: true }, conflicts: [] } },
        { description: "deletion", call: `cherryPick({ old: 1, k: 0 }, { k: 0 }, { old: 1, k: 7 })`, expected: { result: { k: 7 }, conflicts: [] } },
        { description: "already applied is not a conflict", call: `cherryPick({ a: 1 }, { a: 2 }, { a: 2 })`, expected: { result: { a: 2 }, conflicts: [] }, hidden: true },
        { description: "conflicts sorted", call: `cherryPick({ b: 1, a: 1 }, { b: 2, a: 2 }, { b: 3, a: 3 }).conflicts`, expected: ["a", "b"], hidden: true },
      ],
      solution: `function cherryPick(parent, commit, target) {
  const result = { ...target };
  const conflicts = [];
  const keys = new Set([...Object.keys(parent), ...Object.keys(commit)]);
  for (const k of keys) {
    if (parent[k] === commit[k]) continue;
    if (target[k] === parent[k] || target[k] === commit[k]) {
      if (commit[k] === undefined) delete result[k];
      else result[k] = commit[k];
    } else {
      conflicts.push(k);
    }
  }
  return { result, conflicts: conflicts.sort() };
}`,
      explanation: "This is a three-way merge with base = the commit's parent. Taking the commit's whole snapshot (as the starter does) would silently revert every other difference on the target branch, which is exactly what cherry-pick avoids.",
    },
    {
      kind: "code",
      id: "stash-stack",
      title: "Implement a stash stack",
      difficulty: "easy",
      language: "javascript",
      prompt: `Implement \`createStash()\` returning an object with:

- \`push(message)\`: add an entry on top
- \`list()\`: array of strings \`"stash@{n}: message"\`, newest first
- \`apply(n = 0)\`: return the message of \`stash@{n}\` without removing it
- \`pop(n = 0)\`: return and remove \`stash@{n}\`
- \`drop(n = 0)\`: remove without returning (return \`undefined\`)

\`apply\`/\`pop\`/\`drop\` on a missing entry must throw an \`Error\`.`,
      requirements: ["Newest entry is stash@{0}", "Indices shift after pop/drop", "Throw on missing entries"],
      starter: `function createStash() {
  const entries = [];
  return {
    push(message) { entries.push(message); },
    list() { return entries; },
    apply(n = 0) { return entries[n]; },
    pop(n = 0) { return entries[n]; },
    drop(n = 0) {},
  };
}
`,
      hints: [
        "Use `unshift` so the newest entry is at index 0.",
        "`splice(n, 1)` removes an entry and shifts the rest.",
        "Check `n < 0 || n >= entries.length` before apply/pop/drop and throw.",
      ],
      tests: [
        { description: "list is newest first", call: `(() => { const s = createStash(); s.push("a"); s.push("b"); return s.list(); })()`, expected: ["stash@{0}: b", "stash@{1}: a"] },
        { description: "pop removes and shifts", call: `(() => { const s = createStash(); s.push("a"); s.push("b"); s.push("c"); const p = s.pop(1); return [p, s.list()]; })()`, expected: ["b", ["stash@{0}: c", "stash@{1}: a"]] },
        { description: "apply keeps entry", call: `(() => { const s = createStash(); s.push("a"); s.apply(); return s.list().length; })()`, expected: 1 },
        { description: "pop on empty throws", call: `(() => { try { createStash().pop(); return "no error"; } catch (e) { return "error"; } })()`, expected: "error" },
        { description: "drop returns undefined and removes", call: `(() => { const s = createStash(); s.push("a"); s.push("b"); const r = s.drop(); return [r === undefined, s.list()]; })()`, expected: [true, ["stash@{0}: a"]], hidden: true },
      ],
      solution: `function createStash() {
  const entries = [];
  const check = (n) => {
    if (!Number.isInteger(n) || n < 0 || n >= entries.length) {
      throw new Error("stash@{" + n + "} is not a valid reference");
    }
  };
  return {
    push(message) { entries.unshift(message); },
    list() { return entries.map((m, i) => "stash@{" + i + "}: " + m); },
    apply(n = 0) { check(n); return entries[n]; },
    pop(n = 0) { check(n); return entries.splice(n, 1)[0]; },
    drop(n = 0) { check(n); entries.splice(n, 1); },
  };
}`,
      explanation: "Git's stash list is the reflog of `refs/stash`, so it behaves exactly like this: newest at `{0}`, and removing an entry renumbers the ones below it. The error message mirrors Git's own.",
    },
  ],

  quiz: [
    {
      id: "q-cherry-base",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "In the three-way merge performed by `git cherry-pick C`, what is the base?",
      options: ["The merge base of HEAD and C", "C's parent", "HEAD's parent", "The root commit"],
      answer: 1,
      explanation: "Cherry-pick applies the change parent(C) → C, so the base is C's parent.",
    },
    {
      id: "q-cherry-range",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "History is `A ← B ← C ← D`. Which commits does `git cherry-pick B..D` apply?",
      options: ["B, C, D", "C, D", "B, C", "D only"],
      answer: 1,
      explanation: "`B..D` excludes B and everything reachable from it. Use `B^..D` to include B.",
    },
    {
      id: "q-stash-untracked",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`git stash` with no options stashes untracked files too.",
      answer: false,
      explanation: "Untracked files are only stashed with `-u` (`--include-untracked`) or `-a` (`--all`).",
    },
    {
      id: "q-pop-conflict",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "`git stash pop` reports a conflict. After resolving it, what else should you do?",
      options: ["Nothing", "Run `git stash drop`, because the entry was kept", "Run `git stash pop` again", "Run `git stash clear`"],
      answer: 1,
      explanation: "On conflict, pop applies but does not drop. Drop it once you have resolved to avoid reapplying it later.",
    },
  ],

  recap: [
    "Cherry-pick copies a commit's change (parent → commit) onto HEAD as a new commit.",
    "Use `-x` for backports; avoid cherry-pick as a replacement for merging.",
    "Stash saves index and working-tree changes as commits on `refs/stash`; `-u` includes untracked files.",
    "`apply` keeps the entry, `pop` drops it (unless it conflicted); `stash branch` avoids conflicts.",
    "Dropped stashes and lost picks are unreachable commits, recoverable until garbage collection.",
  ],

  flashcards: [
    { id: "fc-cp-x", kind: "syntax", front: "Cherry-pick while recording the source commit?", back: "`git cherry-pick -x <id>`" },
    { id: "fc-stash-u", kind: "syntax", front: "Stash including untracked files with a message?", back: "`git stash push -u -m \"msg\"`" },
    { id: "fc-pop-apply", kind: "concept", front: "pop vs apply?", back: "Both reapply; pop also drops the entry if the apply was conflict-free." },
    { id: "fc-stash-branch", kind: "concept", front: "When to use `git stash branch`?", back: "When a stash conflicts with the current branch: it creates a branch at the stash's original commit and pops it there cleanly." },
  ],

  references: [
    { label: "git-scm: git-cherry-pick", url: "https://git-scm.com/docs/git-cherry-pick" },
    { label: "git-scm: git-stash", url: "https://git-scm.com/docs/git-stash" },
    { label: "Pro Git: Stashing and Cleaning", url: "https://git-scm.com/book/en/v2/Git-Tools-Stashing-and-Cleaning" },
  ],
};

const rewritingHistory: Module = {
  slug: "rebase-cherry-pick-stash",
  title: "Rewriting and Moving Changes: Rebase, Cherry-Pick and Stash",
  level: "intermediate",
  introduction: `Merging is not the only way to move work around. This module covers rebase (replaying commits onto a new base for a linear history), interactive rebase for cleaning up a branch before review, cherry-pick for surgical backports, and stash for parking unfinished work. All of them create new commits from existing changes, so you will also learn when rewriting history is safe and when it is not.`,
  objectives: [
    "Rebase a feature branch and explain why commit ids change",
    "Clean up a branch with interactive rebase and autosquash",
    "Backport fixes with cherry-pick",
    "Park and restore work-in-progress with stash",
  ],
  lessons: [rebase, cherryPickAndStash],
  quiz: [
    {
      id: "m4-rebase-vs-merge",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Your private feature branch is 20 commits behind main. You want a linear history before opening a PR. What should you do?",
      options: ["git merge main", "git rebase origin/main (after fetching)", "git cherry-pick main", "git stash"],
      answer: 1,
      explanation: "Rebasing your private branch onto the latest main replays your commits on top, giving a linear history without merge commits.",
    },
    {
      id: "m4-backport",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "A security fix on main must reach `release/1.8` without any other main changes. Which command?",
      options: ["git merge main", "git rebase main", "git cherry-pick -x <fix-commit>", "git stash apply"],
      answer: 2,
      explanation: "Cherry-pick copies just that commit's change; `-x` records its origin.",
    },
    {
      id: "m4-new-ids",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which operations create new commits with new ids from existing changes? (Select all that apply)",
      options: ["git rebase", "git cherry-pick", "git commit --amend", "git branch new-name"],
      answers: [0, 1, 2],
      explanation: "Rebase, cherry-pick and amend all write new commit objects. Creating a branch only writes a ref.",
    },
    {
      id: "m4-stash-ref",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "The most recent stash entry is referred to as `stash@{_}`.",
      accepted: ["0"],
      explanation: "`stash@{0}` is the newest entry; older ones have higher numbers.",
    },
  ],
  assignment: {
    title: "Maintain a release branch and a feature branch",
    brief: "Simulate a product with `main` and `release/1.x`. Develop a feature with messy commits, receive review feedback, backport two fixes, and handle an interruption using stash.",
    requirements: [
      "Create a feature branch with at least 5 commits including fixups, then produce 2–3 clean commits with `rebase -i --autosquash`",
      "Rebase the feature onto an updated main and push with `--force-with-lease` (to any remote, e.g. a bare local repo)",
      "Cherry-pick two fixes from main to `release/1.x` with `-x`, resolving at least one conflict",
      "Interrupt your feature work with a stash (`-u`), fix something on another branch, then restore your work",
    ],
    acceptanceCriteria: [
      "`git log --oneline main..feature` shows only clean, conventional commit messages",
      "`git log release/1.x` shows `(cherry picked from commit …)` lines for both backports",
      "`git cherry -v main release/1.x` marks the backported commits with `-`",
      "`git stash list` is empty at the end and no work was lost",
    ],
    stretchGoals: ["Use `git rebase --update-refs` on a stack of two dependent branches."],
  },
  summary: [
    "Rebase replays commits onto a new base; it rewrites ids, so keep it to private branches.",
    "Interactive rebase turns a messy work log into a clean, reviewable story.",
    "Cherry-pick applies one commit's change elsewhere; use `-x` for traceable backports.",
    "Stash parks uncommitted changes on a stack; name entries and include untracked files.",
  ],
};

export default rewritingHistory;
