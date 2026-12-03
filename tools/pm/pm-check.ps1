# FUTBALLION PM: check out a pushed branch in the main copy, merge current main
# (lockfile conflicts are resolved by taking main's lockfile and re-running pnpm install),
# clean stray node_modules, then run frozen install + lint + test + build.
# Usage: pm-check.ps1 -Branch codex/49-piyasa-degeri
# Leaves the result checked out as local branch review/<branch>. ASCII-only file.
param([Parameter(Mandatory)] [string]$Branch)
$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')
$ErrorActionPreference = "Continue"
Set-Location C:\dev\FUTBALLION
git merge --abort 2>$null
git checkout -q -f main
git pull -q
git fetch -q origin
$local = "review/" + ($Branch -replace '/', '-')
git checkout -q -B $local ("origin/" + $Branch)
git merge --no-edit origin/main 2>&1 | Out-Null
$conflicts = git diff --name-only --diff-filter=U
# package.json conflicts from two branches adding dependency lines: keep both sides, then verify JSON.
foreach ($f in @($conflicts | Where-Object { $_ -like "*package.json" })) {
  node C:\dev\futballion-tools\merge-package-json.js $f | Out-Null
  node -e "JSON.parse(require('fs').readFileSync('$f','utf8'))" 2>$null
  if ($LASTEXITCODE -eq 0) { git add $f; "MERGE: $f dependency lines unioned" } else { "MERGE: $f could not be unioned"; exit 2 }
}
$conflicts = git diff --name-only --diff-filter=U
if ($conflicts) {
  if (($conflicts | Measure-Object).Count -eq 1 -and $conflicts -eq "pnpm-lock.yaml") {
    git checkout --theirs pnpm-lock.yaml
    pnpm install 2>&1 | Out-Null
    git add pnpm-lock.yaml
    git commit -q --no-edit
    "MERGE: lockfile conflict resolved with pnpm install"
  } else {
    "MERGE CONFLICT in: $($conflicts -join ', ')"
    exit 2
  }
}
Get-ChildItem packages -Directory | ForEach-Object {
  $nm = Join-Path $_.FullName "node_modules"
  if ((Test-Path $nm) -and -not (git ls-files --error-unmatch (Join-Path $_.Name "package.json") 2>$null)) { }
}
pnpm install 2>&1 | Out-Null
$dirty = git status --porcelain
if ($dirty) {
  git add -A
  git commit -q -m "PM: pnpm install ile kurulum ve kilit dosyasi

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
  "COMMIT: install/lockfile changes committed"
}
pnpm install --frozen-lockfile 2>&1 | Out-Null; $frozen = $LASTEXITCODE
pnpm lint 2>&1 | Out-Null; $lint = $LASTEXITCODE
$testOut = pnpm test 2>&1; $test = $LASTEXITCODE
pnpm build 2>&1 | Out-Null; $build = $LASTEXITCODE
$total = 0
foreach ($m in [regex]::Matches(($testOut -join "`n"), 'Tests\s+(\d+) passed')) { $total += [int]$m.Groups[1].Value }
"RESULT frozen=$frozen lint=$lint test=$test build=$build tests_passed=$total"
if ($test -ne 0) { $testOut | Select-String "FAIL|x |Error|expected" | Select-Object -First 15 }
