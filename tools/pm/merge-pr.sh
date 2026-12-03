#!/usr/bin/env bash
# Wait for a PR's CI (retrying while checks have not been registered yet) and squash-merge it.
# Usage: merge-pr.sh <pr-number>
export PATH="/c/Program Files/GitHub CLI:$PATH"
R=ataafyon/FUTBALLION
n=$1
for i in $(seq 1 30); do
  count=$(gh pr view "$n" -R $R --json statusCheckRollup --jq '.statusCheckRollup | length' 2>/dev/null)
  [ "${count:-0}" -gt 0 ] && break
  sleep 10
done
gh pr checks "$n" -R $R --watch --fail-fast >/dev/null 2>&1
c=$?
if [ $c -eq 0 ]; then
  # Baska acik PR bu dali taban aliyorsa dali silme (yoksa GitHub o PR'i kapatir).
  head=$(gh pr view "$n" -R $R --json headRefName -q .headRefName)
  if [ -n "$(gh pr list -R $R --base "$head" --json number -q ".[].number")" ]; then
    gh pr merge "$n" -R $R --squash >/dev/null 2>&1
  else
    gh pr merge "$n" -R $R --squash --delete-branch >/dev/null 2>&1
  fi
fi
echo "#$n checks=$c state=$(gh pr view "$n" -R $R --json state -q .state)"
