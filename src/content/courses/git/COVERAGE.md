# Git and GitHub course: curriculum coverage

Curriculum source: `task.md`, "COURSE 09: Git and GitHub".
7 modules, 16 lessons. Every curriculum bullet maps to a module, a lesson and (where useful) a subtopic.

| # | Curriculum bullet | Module | Lesson (subtopic) | Status |
|---|---|---|---|---|
| 1 | Version control fundamentals | 01 git-foundations | version-control-and-git-architecture (Centralised vs distributed version control; Snapshots, not deltas) | ✅ |
| 2 | Git architecture | 01 git-foundations | version-control-and-git-architecture (The four object types; Refs and HEAD) | ✅ |
| 3 | Working directory | 01 git-foundations | working-directory-staging-area-repository (Working directory) | ✅ |
| 4 | Staging area | 01 git-foundations | working-directory-staging-area-repository (Staging area (the index)) | ✅ |
| 5 | Repository | 01 git-foundations | working-directory-staging-area-repository (Repository (HEAD and the object database)) | ✅ |
| 6 | init | 02 everyday-git | init-clone-add-commit (git init and first-time configuration) | ✅ |
| 7 | clone | 02 everyday-git | init-clone-add-commit (git clone and remotes); partial/blobless clones expanded in 07 hooks-submodules-large-repos | ✅ |
| 8 | add | 02 everyday-git | init-clone-add-commit (git add, git rm and git mv) | ✅ |
| 9 | commit | 02 everyday-git | init-clone-add-commit (git commit and amending) | ✅ |
| 10 | status | 01 git-foundations | working-directory-staging-area-repository (Reading git status) | ✅ |
| 11 | log | 02 everyday-git | log-and-diff (git log: formatting and filtering; Revision syntax; Ranges) | ✅ |
| 12 | diff | 02 everyday-git | log-and-diff (git diff: which trees are compared) | ✅ |
| 13 | branch | 03 branching-and-merging | branch-checkout-switch | ✅ |
| 14 | checkout | 03 branching-and-merging | branch-checkout-switch | ✅ |
| 15 | switch | 03 branching-and-merging | branch-checkout-switch | ✅ |
| 16 | merge | 03 branching-and-merging | git-merge (fast-forward, three-way merges, merge base) | ✅ |
| 17 | rebase | 04 rebase-cherry-pick-stash | git-rebase (incl. interactive rebase, golden rule) | ✅ |
| 18 | cherry-pick | 04 rebase-cherry-pick-stash | cherry-pick-and-stash | ✅ |
| 19 | reset | 05 undoing-and-recovery | reset-revert-restore (soft, mixed, hard) | ✅ |
| 20 | revert | 05 undoing-and-recovery | reset-revert-restore | ✅ |
| 21 | stash | 04 rebase-cherry-pick-stash | cherry-pick-and-stash | ✅ |
| 22 | reflog | 05 undoing-and-recovery | reflog-and-recovery | ✅ |
| 23 | Merge conflicts | 03 branching-and-merging | merge-conflicts | ✅ |
| 24 | Pull requests | 06 collaboration-on-github | pull-requests-and-code-review (fetch, pull and push; Writing a good pull request; CODEOWNERS and merge methods) | ✅ |
| 25 | Code reviews | 06 collaboration-on-github | pull-requests-and-code-review (Reviewing code effectively) | ✅ |
| 26 | GitHub Actions | 06 collaboration-on-github | github-actions-and-branch-protection | ✅ |
| 27 | Branch protection | 06 collaboration-on-github | github-actions-and-branch-protection (branch protection and rulesets) | ✅ |
| 28 | Conventional commits | 06 collaboration-on-github | conventional-commits-and-git-workflows | ✅ |
| 29 | Git workflows | 06 collaboration-on-github | conventional-commits-and-git-workflows (trunk-based, GitHub flow, Gitflow) | ✅ |
| 30 | Visual Git branching playground | 02, 03, 04, 07 | `git-graph` visualization in log-and-diff, branch-checkout-switch, git-merge, git-rebase and bisect-blame-worktrees-tags | ✅ |

## Additions beyond the curriculum

Module 07 `advanced-git` adds topics that working engineers need but the bullet list leaves out:

| Topic | Lesson (subtopic) |
|---|---|
| git bisect (manual and `bisect run`) | bisect-blame-worktrees-tags (git bisect: manual and automated) |
| blame, `.git-blame-ignore-revs`, pickaxe `log -S/-G`, `log -L` | bisect-blame-worktrees-tags (Archaeology: blame, pickaxe and log -L) |
| git worktree | bisect-blame-worktrees-tags (git worktree) |
| Lightweight vs annotated tags, SSH/GPG signing, Verified commits | bisect-blame-worktrees-tags (Tags and signed releases) |
| Client and server hooks, `core.hooksPath`, Husky + lint-staged | hooks-submodules-large-repos (Git hooks and sharing them with a team) |
| Submodules and subtrees | hooks-submodules-large-repos (Submodules and subtrees) |
| Git LFS and GitHub file-size limits | hooks-submodules-large-repos (Large files: Git LFS and the hosting limits) |
| Removing files and leaked secrets with git filter-repo | hooks-submodules-large-repos (Removing files and secrets from history) |
| Monorepos: partial clone, sparse-checkout, `git maintenance`, Scalar | hooks-submodules-large-repos (Scaling monorepos) |

## Deliberate merges

- "Working directory", "Staging area", "Repository" and "status" share one lesson because `git status` is defined as the comparison between those three trees.
- "branch", "checkout" and "switch" share one lesson; `switch`/`restore` are presented as the modern split of `checkout`.
- "cherry-pick" and "stash" share one lesson (both move individual changes between places).
- "reset" and "revert" share one lesson with `restore`, framed as a decision guide for undoing.
- "GitHub Actions" and "Branch protection" share one lesson because required status checks connect them.
- "Conventional commits" and "Git workflows" share one lesson (commit conventions drive release automation in each workflow).
