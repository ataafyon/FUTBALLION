# FUTBALLION - run one GitHub issue with Codex (headless, codex exec).
# Usage:
#   codex-run.ps1 -Worktree C:\dev\FUTBALLION-codex -Issue 26 -Branch codex/26-bot-menajer
#   codex-run.ps1 ... -Continue -Extra "fix instructions..."   (fix-up round on the same branch)
# NOTE: keep this file ASCII-only; Windows PowerShell 5.1 misreads UTF-8 without BOM.
param(
  [Parameter(Mandatory)] [string]$Worktree,
  [Parameter(Mandatory)] [int]$Issue,
  [Parameter(Mandatory)] [string]$Branch,
  [switch]$Continue,
  [string]$Extra = ""
)
$ErrorActionPreference = "Stop"
$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')
$logDir = "C:\dev\futballion-tools\logs"
New-Item -ItemType Directory -Force $logDir | Out-Null
$suffix = ""
if ($Continue) { $suffix = "-fix" }
$log = Join-Path $logDir ("issue-{0}{1}.log" -f $Issue, $suffix)

Set-Location $Worktree
if (-not $Continue) {
  # Onceki islerin kayitsiz degisiklikleri yeni karta karismasin: silmeden kenara al (stash).
  $dirty = git status --porcelain
  if ($dirty) { git stash push -u -q -m "auto-stash before #$Issue" | Out-Null }
  if (git status --porcelain) { "ABORT: calisma klasoru temizlenemedi (#$Issue)"; exit 8 }
  git fetch -q origin
  git checkout -q -B $Branch origin/main
  $current = (git branch --show-current).Trim()
  if ($current -ne $Branch) { "ABORT: dal $Branch degil ($current)"; exit 9 }
  pnpm install --frozen-lockfile 2>&1 | Out-Null
}

$issueJson = gh issue view $Issue -R ataafyon/FUTBALLION --json title,body | ConvertFrom-Json
$header = @"
You are a developer on the FUTBALLION project, working on GitHub issue #$Issue in this folder ($Worktree).

First read AGENTS.md, docs/GAME_DESIGN.md, docs/BRAND.md and the existing code you will build on. Follow AGENTS.md strictly. Use LF line endings.

Rules for this run:
- The git branch '$Branch' is ALREADY checked out. Do NOT run git commands that write (no checkout/commit/push). Your sandbox cannot write .git and has no network.
- Do NOT edit pnpm-lock.yaml and do NOT run pnpm install. If you create a new package or add a dependency, only edit the package.json files; the reviewer will install. If imports of a brand-new workspace package cannot resolve yet, say so in your summary.
- Stay strictly inside the folders listed in the issue's "Klasor" section (plus package.json dependency lines when required). If you think something outside is needed, do NOT change it; mention it in the summary.
- Put game logic in pure, tested functions (vitest). Inside apps/web, tests must import with RELATIVE paths (the @/ alias does not work in vitest).
- Import other workspace packages ONLY by package name (e.g. "@futballion/shared"), NEVER by a relative path into another package (no "../../shared/src"). If it does not resolve because the package is new, leave it and say so.
- UI: only brand tokens from apps/web/src/app/globals.css (bg-brand-*, text-brand-*, font-display). All user-facing text in Turkish.
- Verify with: pnpm --filter <package-name> lint  and  pnpm --filter <package-name> test . Do NOT run pnpm build.
- At the end print a short summary IN TURKISH: files created/changed, test results, anything you were unsure about.

=== GitHub issue #${Issue}: $($issueJson.title) ===
$($issueJson.body)
"@
if ($Extra) { $header += "`n`n=== REVIEWER FEEDBACK - fix these on the same branch ===`n$Extra`n" }

$promptFile = Join-Path $logDir ("issue-{0}.prompt.txt" -f $Issue)
[System.IO.File]::WriteAllText($promptFile, $header, (New-Object System.Text.UTF8Encoding $false))
# Feed the prompt file as raw UTF-8 bytes via cmd (PowerShell 5.1 piping would re-encode Turkish
# characters and treat Codex's stderr info lines as errors).
$ErrorActionPreference = "Continue"
# Kartin gorselleri: cards\images\<issue>.txt icindeki her satir bir resim yolu (codex -i).
$imageArgs = ""
$imageList = "C:\dev\futballion-tools\cards\images\$Issue.txt"
if (Test-Path $imageList) {
  foreach ($img in Get-Content $imageList) { if ($img.Trim() -and (Test-Path $img.Trim())) { $imageArgs += " -i `"$($img.Trim())`"" } }
}
cmd /c "codex exec -s workspace-write$imageArgs < `"$promptFile`" > `"$log`" 2>&1"
"codex exit=$LASTEXITCODE log=$log"
exit $LASTEXITCODE
