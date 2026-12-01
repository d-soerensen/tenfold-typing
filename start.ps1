# Get Tenfold Typing and open it in your browser. On Windows, from Command
# Prompt or PowerShell:
#
#   powershell -c "irm https://raw.githubusercontent.com/d-soerensen/tenfold-typing/main/start.ps1 | iex"
#
# It downloads the project into .\tenfold-typing (or updates the copy that is
# already there) and opens index.html. Nothing is installed: git is used when
# you have it, otherwise the project is fetched as a plain zip file.
$ErrorActionPreference = 'Stop'

$repo = if ($env:TENFOLD_REPO) { $env:TENFOLD_REPO } else { 'https://github.com/d-soerensen/tenfold-typing.git' }
$archive = if ($env:TENFOLD_ARCHIVE) { $env:TENFOLD_ARCHIVE } else { 'https://github.com/d-soerensen/tenfold-typing/archive/refs/heads/main.zip' }
$dir = if ($env:TENFOLD_DIR) { $env:TENFOLD_DIR } else { 'tenfold-typing' }

$haveGit = [bool](Get-Command git -ErrorAction SilentlyContinue)
function Test-Copy($path) { (Test-Path (Join-Path $path 'index.html')) -and (Test-Path (Join-Path $path 'js/engine.js')) }

# Fetch the zip and unpack it into $dir, over an older copy if there is one
function Get-Download {
  $tmp = Join-Path ([IO.Path]::GetTempPath()) ('tenfold-' + [Guid]::NewGuid().ToString('N'))
  New-Item -ItemType Directory -Path $tmp | Out-Null
  try {
    $zip = Join-Path $tmp 'tenfold.zip'
    Invoke-WebRequest -Uri $archive -OutFile $zip -UseBasicParsing
    Expand-Archive -Path $zip -DestinationPath $tmp -Force
    $unpacked = Get-ChildItem -Path $tmp -Directory | Select-Object -First 1
    New-Item -ItemType Directory -Path $dir -Force | Out-Null
    Copy-Item -Path (Join-Path $unpacked.FullName '*') -Destination $dir -Recurse -Force
  } finally {
    Remove-Item -Path $tmp -Recurse -Force -ErrorAction SilentlyContinue
  }
}

if (Test-Copy '.') {
  $dir = '.' # already inside a copy
} elseif ((Test-Path (Join-Path $dir '.git')) -and $haveGit) {
  git -C $dir pull --ff-only --quiet
  if ($LASTEXITCODE -ne 0) { Write-Host 'Could not update; opening the copy you already have.' }
} elseif (Test-Copy $dir) {
  try { Get-Download } catch { Write-Host 'Could not update; opening the copy you already have.' }
} elseif (Test-Path $dir) {
  throw "'$dir' already exists and is not a copy of Tenfold Typing. Run this from another folder."
} elseif ($haveGit) {
  git clone --depth 1 --quiet $repo $dir
  if ($LASTEXITCODE -ne 0) { throw 'The download failed. Check your internet connection and try again.' }
} else {
  try { Get-Download } catch { throw 'The download failed. Check your internet connection and try again.' }
}

$page = Join-Path (Resolve-Path $dir) 'index.html'
Start-Process $page
Write-Host "Tenfold Typing: $page"
