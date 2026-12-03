#!/usr/bin/env bash
# Claim an issue for Codex and start the worker ONLY if nobody else has it.
# Usage: start-card.sh <worktree> <issue> <branch> [extra-instructions]
export PATH="/c/Program Files/GitHub CLI:$PATH"
R=ataafyon/FUTBALLION
wt=$1; issue=$2; branch=$3; extra=${4:-}
assignees=$(gh issue view "$issue" -R $R --json assignees,state -q 'select(.state=="OPEN") | [.assignees[].login] | join(",")') || { echo "ABORT: #$issue okunamadi"; exit 3; }
if [ -n "$assignees" ] && [ "$assignees" != "ataafyon" ]; then echo "ABORT: #$issue zaten $assignees'da"; exit 4; fi
gh issue edit "$issue" -R $R --add-assignee @me >/dev/null || { echo "ABORT: atanamadi"; exit 5; }
if [ -z "$assignees" ]; then
  gh issue comment "$issue" -R $R --body "🤖 **Codex** bu kart üzerinde çalışıyor (proje yöneticisi kontrol edip birleştirecek). Lütfen bu karta dokunmayın." >/dev/null
fi
echo "CLAIMED #$issue -> $wt ($branch)"
if [ -n "$extra" ]; then
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File 'C:\dev\futballion-tools\codex-run.ps1' -Worktree "$wt" -Issue "$issue" -Branch "$branch" -Extra "$extra"
else
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File 'C:\dev\futballion-tools\codex-run.ps1' -Worktree "$wt" -Issue "$issue" -Branch "$branch"
fi
