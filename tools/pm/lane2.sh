#!/usr/bin/env bash
# Tek serit: kartlari sirayla Codex'e yazdirir, inceler, birlestirir.
# Birlesmezse CI hatasiyla en fazla 2 duzeltme turu yapar; yine olmazsa seridi DURDURUR
# (bagimli kartlar eksik temel uzerine yazilmasin).
# Kullanim: lane.sh <worktree> <etiket> [fix:<pr>:<branch>] <issue> <issue> ...
#   wait:<issue>  -> o issue kapanana kadar bekle
export PATH="/c/Program Files/Git/cmd:/c/Program Files/GitHub CLI:$PATH"
R=ataafyon/FUTBALLION; T=/c/dev/futballion-tools
wt=$1; tag=$2; shift 2

state() { gh pr view $1 -R $R --json state -q .state < /dev/null; }

failure_text() { # pr -> CI hata ozeti
  local run=$(gh pr checks $1 -R $R --json name,state,link -q '.[] | select(.state=="FAILURE") | .link' < /dev/null | head -1 | sed -E 's#.*/runs/([0-9]+)/.*#\1#')
  [ -n "$run" ] && gh run view $run -R $R --log-failed < /dev/null 2>/dev/null \
    | grep -E "×|FAIL|Error|error|Expected|Received|expected|✗" | sed -E 's/^[^\t]*\t[^\t]*\t[0-9TZ:.-]+ //' | head -40 | cut -c1-400
}

billing_run() { # pr -> GitHub odeme/limit yuzunden baslatilmamis CI calismasinin kimligi (yoksa bos)
  local run=$(gh pr checks $1 -R $R --json link -q '.[0].link' < /dev/null 2>/dev/null | sed -E 's#.*/runs/([0-9]+)/.*#\1#')
  [ -n "$run" ] && gh run view $run -R $R < /dev/null 2>/dev/null | grep -q "spending limit" && echo $run
}

merge() { # pr -> 0 if merged
  bash $T/review-pr.sh $1 < /dev/null 2>&1 | grep -E "RESULT" | tail -1
  bash $T/merge-pr.sh $1 < /dev/null > /dev/null 2>&1
  # CI kod yuzunden degil GitHub odeme/limit yuzunden calismadiysa Codex'i bosuna duzeltmeye sokma:
  # CI yeniden calisabilene kadar 15 dakikada bir tekrar dene.
  local run=$(billing_run $1)
  while [ -n "$run" ] && [ "$(state $1)" != MERGED ]; do
    echo "$(date +%H:%M) PR#$1 CI GitHub limiti yuzunden bekliyor"
    sleep 900
    gh run rerun $run -R $R < /dev/null > /dev/null 2>&1
    bash $T/merge-pr.sh $1 < /dev/null > /dev/null 2>&1
    run=$(billing_run $1)
  done
  [ "$(state $1)" = MERGED ]
}

fixround() { # pr branch issue
  local pr=$1 br=$2 issue=$3
  local why=$(failure_text $pr)
  [ -z "$why" ] && why="Yerel kontrol (lint/test/build) veya CI basarisiz. pnpm lint && pnpm test && pnpm build calistirip hatalari duzelt."
  cd "$wt" || return 1
  git fetch -q origin && git checkout -q -f -B "$br" "origin/$br" && git clean -fdq
  # main'deki yeni degisiklikleri al; cakisma varsa Codex cozsun
  local conflict=""
  if ! git merge -q --no-edit origin/main > /dev/null 2>&1; then
    conflict="Dal main ile CAKISIYOR; birlestirme yarim birakildi. Cakisan dosyalar: $(git diff --name-only --diff-filter=U | tr '\n' ' '). Cakisma isaretlerini iki tarafin amacini koruyarak coz, main'deki yeni degisiklikleri silme."
  fi
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File 'C:\dev\futballion-tools\codex-run.ps1' -Worktree "$wt" -Issue "$issue" -Branch "$br" -Continue \
    -Extra "Bu PR birlesemedi. $conflict CI/yerel kontrol hatasi asagida. Kartin amacini koruyarak hatayi duzelt; mevcut testleri (ozellikle ball-contact.test.ts gibi kabul testleri) zayiflatma, gerekiyorsa kod mantigini duzelt. Bu duzeltme turunda kartta adi gecmeyen dosyalara da (or. packages/match-script/src/build/buildScript.ts, packages/match-script/src/formation.ts) dokunabilirsin; sorunun kok nedeni neredeyse orada duzelt. Hata: $why" < /dev/null > /dev/null 2>&1
  pnpm install --no-frozen-lockfile < /dev/null > /dev/null 2>&1
  # Codex cakismayi cozemediyse isaretli dosyalar gonderilmesin.
  git grep -qE '^(<<<<<<<|>>>>>>>) ' -- . 2>/dev/null && git merge --abort > /dev/null 2>&1
  git add -A && git commit -q -m "Duzeltme: kontrol hatalari (#$issue)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" ; git push -q origin "$br" 2>&1 | tail -1
  cd - > /dev/null
}

card() { # issue [pr branch]
  local issue=$1 pr=$2 br=${3:-codex/gor-$1}
  if [ -z "$pr" ]; then
    bash $T/codex-queue.sh "$wt" "$issue|$br" < /dev/null > $T/logs/$tag-$issue.log 2>&1
    pr=$(gh pr list -R $R --head "$br" --state open --json number -q '.[0].number' < /dev/null)
    [ -z "$pr" ] && { echo "$(date +%H:%M) NOPR #$issue"; return 1; }
    merge $pr && { echo "$(date +%H:%M) #$issue PR#$pr MERGED"; return 0; }
  fi
  [ -n "$2" ] && merge $pr && { echo "$(date +%H:%M) #$issue PR#$pr MERGED"; return 0; }
  for round in 1 2; do
    echo "$(date +%H:%M) #$issue PR#$pr FIX $round"
    fixround $pr $br $issue
    merge $pr && { echo "$(date +%H:%M) #$issue PR#$pr MERGED"; return 0; }
  done
  echo "$(date +%H:%M) #$issue PR#$pr FAILED"; return 1
}

for item in "$@"; do
  case $item in
    wait:*) i=${item#wait:}; until [ "$(gh issue view $i -R $R --json state -q .state < /dev/null)" = CLOSED ]; do sleep 120; done ;;
    fix:*) IFS=: read -r _ pr br issue <<< "$item"; card $issue $pr $br || { echo "LANE $tag STOPPED"; exit 1; } ;;
    *) card $item || { echo "LANE $tag STOPPED"; exit 1; } ;;
  esac
done
echo "LANE $tag DONE"
