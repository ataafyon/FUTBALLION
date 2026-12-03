#!/usr/bin/env bash
# Review + merge one PR end to end:
# pm-check (merge main, pnpm install, frozen install, lint, test, build) -> push fixes to the PR branch
# -> approve with a short note -> wait CI -> squash merge.
# Usage: review-pr.sh <pr-number> "<approval note>"
export PATH="/c/Program Files/Git/cmd:/c/Program Files/GitHub CLI:$PATH"
R=ataafyon/FUTBALLION
n=$1; note=$2
# Ayni inceleme klasorunu (C:/dev/FUTBALLION) iki is ayni anda kullanmasin.
LOCK=/c/dev/futballion-tools/review.lock
until mkdir $LOCK 2>/dev/null; do sleep 20; done
trap "rmdir $LOCK 2>/dev/null" EXIT
branch=$(gh pr view "$n" -R $R --json headRefName -q .headRefName) || { echo "#$n: okunamadi"; exit 1; }
out=$(powershell.exe -NoProfile -ExecutionPolicy Bypass -File 'C:\dev\futballion-tools\pm-check.ps1' -Branch "$branch" 2>&1)
echo "$out" | grep -E "RESULT|MERGE|COMMIT|FAIL|Error" | head -8
if ! echo "$out" | grep -q "RESULT frozen=0 lint=0 test=0 build=0"; then echo "#$n: KONTROLLER BASARISIZ - birlestirilmedi"; exit 2; fi
tests=$(echo "$out" | grep -o "tests_passed=[0-9]*" | cut -d= -f2)
cd /c/dev/FUTBALLION
if [ "$(git rev-parse HEAD)" != "$(git rev-parse "origin/$branch")" ]; then git push -q origin "HEAD:$branch" 2>&1 | tail -1; echo "#$n: main ile birlestirme/kilit dosyasi dala gonderildi"; fi
gh pr review "$n" -R $R --approve --body "✅ **PM incelemesi (Claude Code):** $note

Güncel main ile birlikte frozen install, lint, build ve ${tests} test geçti. Birleştiriyorum. 🎉" >/dev/null 2>&1
rmdir $LOCK 2>/dev/null
bash /c/dev/futballion-tools/merge-pr.sh "$n"
