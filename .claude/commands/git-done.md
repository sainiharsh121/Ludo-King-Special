---
description: Kaam khatam - commit, main mein merge, GitHub par push, aur branch delete
argument-hint: "[commit message, optional]"
disable-model-invocation: true
---

The user typed this command to finish the current work on GitHub. Typing it is their approval for the
commit, merge, push and branch deletion described below, and for nothing beyond that.
Reply in Hinglish, in short plain sentences.

Commit message from the user (may be empty): $ARGUMENTS

## 1. Look first
- Run `git status --short`, `git branch --show-current`, `git diff HEAD --stat` and `git fetch origin`.
- Call the current branch WORK.
- If there is nothing to commit, nothing to push and WORK is `main`, say so and stop.
- Read the list of changed and new files. Stop and ask if any looks like a secret (`.env`, keys, keystores,
  passwords) or does not belong to the project.

## 2. Check
- Run `npx tsc --noEmit` and `npm test`.
- If either fails, stop. Show what failed. Do not commit, merge or push.

## 3. Commit
- If there are changes, stage them with `git add -A` and commit on WORK.
- Use the user's message if given. Otherwise write one in the repo's style (`feat: ...`, `fix: ...`, `docs: ...`)
  that covers everything in the commit.
- Add the attribution line if the session gives one.

## 4. Merge and push
- If WORK is `main`: run `git pull --no-rebase origin main`, then `git push origin main`. Go to step 6.
- Otherwise:
  1. `git push -u origin WORK` (backup before merging)
  2. `git switch main`
  3. `git pull --no-rebase origin main`
  4. `git merge --no-ff WORK -m "Merge branch 'WORK'"`
  5. If the merge or the pull brought in commits that WORK did not have, run the step 2 checks again.
  6. `git push origin main`
- On a conflict, stop, list the files and ask. Never pick a side silently.

## 5. Delete the branch
Only after `main` is pushed, and only WORK:
- Confirm it is merged: `git merge-base --is-ancestor WORK origin/main` must succeed. If not, keep it and say why.
- `git branch -d WORK`
- `git push origin --delete WORK`

## 6. Report
- Run `git status -sb` and `git branch -a`.
- Tell the user: the commit hash and message, whether `main` is on GitHub, which branch was deleted, and
  anything that was skipped.

## Never
- Never force push, `git reset --hard`, `git branch -D`, `--no-verify`, or delete `main`.
- Never delete any branch other than WORK.
