# Hermes managed runtime smoke checks (spec §12 / W1–W4)
param(
    [switch]$Install
)

$ErrorActionPreference = "Stop"
$root = Join-Path $env:LOCALAPPDATA "AionUi\runtimes\hermes"
$manifestPath = Join-Path $root "manifest.json"
$venvHermes = Join-Path $root "venv\Scripts\hermes.exe"
$wrapper = Join-Path $root "venv\Scripts\hermes-managed.cmd"

Write-Host "Runtime root: $root"

if (-not (Test-Path $manifestPath)) {
    Write-Host "FAIL: manifest.json missing at $manifestPath"
    if (-not $Install) { exit 1 }
    Write-Host "Run install from AionUi settings or: npm run dev, then Install to AionUi"
    exit 1
}

$manifest = Get-Content $manifestPath -Raw | ConvertFrom-Json
Write-Host "manifest.installedVersion: $($manifest.installedVersion)"

if (-not (Test-Path $venvHermes)) {
    Write-Host "FAIL: hermes.exe not found at $venvHermes"
    exit 1
}

$hermesHome = Join-Path $root "home"
$env:HERMES_HOME = $hermesHome
$env:PATH = "$(Split-Path $venvHermes);$env:PATH"

Write-Host "--- hermes version (venv) ---"
& $venvHermes version
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

if (Test-Path $wrapper) {
    Write-Host "--- hermes version (wrapper) ---"
    & $wrapper version
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

Write-Host "--- hermes update --check ---"
& $venvHermes update --check
Write-Host "update --check exit: $LASTEXITCODE"

Write-Host "OK: managed Hermes smoke checks passed."
