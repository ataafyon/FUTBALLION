#!/usr/bin/env bash
# Run several issues one after another on one Codex worktree; commit+push each and open a PR.
# Usage: codex-queue.sh <worktree> "<issue>|<branch>" "<issue>|<branch>" ...
# Review/merge is done afterwards by the PM (review-pr.sh).
export PATH="/c/Program Files/Git/cmd:/c/Program Files/GitHub CLI:$PATH"
R=ataafyon/FUTBALLION
LOGS=/c/dev/futballion-tools/logs
wt=$1; shift
[ -f "/c/dev/futballion-tools/STOP-$(basename "$wt")" ] && { echo "STOPPED $wt"; exit 0; }
for item in "$@"; do
  issue=${item%%|*}; branch=${item#*|}
  echo "===== #$issue -> $branch ($(date +%H:%M))"
  bash /c/dev/futballion-tools/start-card.sh "$wt" "$issue" "$branch" < /dev/null || { echo "SKIP #$issue"; continue; }
  cd "$wt" || exit 1
  if [ -z "$(git status --porcelain)" ]; then echo "NO CHANGES #$issue"; continue; fi
  find packages -maxdepth 2 -name node_modules -newer pnpm-lock.yaml -type d -prune -exec rm -rf {} + 2>/dev/null
  pnpm install --no-frozen-lockfile < /dev/null > /dev/null 2>&1
  title=$(gh issue view "$issue" -R $R --json title -q .title)
  [ "$(git branch --show-current)" = "$branch" ] || { echo "WRONGBRANCH #$issue $(git branch --show-current)"; continue; }
  git add -A && git commit -q -m "$title (Codex)

Closes #$issue

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" && git push -q -f -u origin "$branch" 2>&1 | tail -1
  summary=$(awk 'BEGIN{RS="";} END{print}' "$LOGS/issue-$issue.log" 2>/dev/null | head -c 1500)
  gh pr create -R $R --base main --head "$branch" --title "$title" --body "**Codex** yazdı, **Claude Code (PM)** kontrol edip birleştiriyor.

**Codex'in özeti:**
$summary

Closes #$issue

🤖 Generated with [Claude Code](https://claude.com/claude-code)" < /dev/null 2>&1 | tail -1
  echo "READY #$issue"
done
echo "QUEUE DONE $wt"
