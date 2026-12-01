# Get Tenfold Typing and open it in your browser. On Windows, from Command
# Prompt or PowerShell:
#
#   powershell -c "irm https://raw.githubusercontent.com/d-soerensen/tenfold-typing/main/start.ps1 | iex"
#
# It clones the repository into .\tenfold-typing (or updates the copy that is
# already there) and opens index.html. Nothing else is installed.
$ErrorActionPreference = 'Stop'

$repo = if ($env:TENFOLD_REPO) { $env:TENFOLD_REPO } else { 'https://github.com/d-soerensen/tenfold-typing.git' }
$dir = if ($env:TENFOLD_DIR) { $env:TENFOLD_DIR } else { 'tenfold-typing' }

if ((Test-Path 'index.html') -and (Test-Path 'js/engine.js')) {
  $dir = '.' # already inside a copy
} else {
  if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    throw 'git is needed to download Tenfold Typing: https://git-scm.com/downloads'
  }
  if (Test-Path (Join-Path $dir '.git')) {
    git -C $dir pull --ff-only --quiet
    if ($LASTEXITCODE -ne 0) { Write-Host 'Could not update; opening the copy you already have.' }
  } elseif (Test-Path $dir) {
    throw "'$dir' already exists and is not a copy of Tenfold Typing. Run this from another folder."
  } else {
    git clone --depth 1 --quiet $repo $dir
    if ($LASTEXITCODE -ne 0) { throw 'Download failed.' }
  }
}

$page = Join-Path (Resolve-Path $dir) 'index.html'
Start-Process $page
Write-Host "Tenfold Typing: $page"
