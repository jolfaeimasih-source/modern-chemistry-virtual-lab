$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$speech = Join-Path $root 'speech'
$venv = Join-Path $speech '.venv'
$python = Get-Command python -ErrorAction SilentlyContinue
if (-not $python) { throw 'Python 3.11 or 3.12 is required. Install Python and retry.' }
$version = & $python.Source --version 2>&1
if ($version -notmatch 'Python 3\.(11|12)\.') { throw "Python 3.11 or 3.12 is required; found $version." }
if (-not (Test-Path (Join-Path $venv 'Scripts\python.exe'))) {
  & $python.Source -m venv $venv
}
$venvPython = Join-Path $venv 'Scripts\python.exe'
& $venvPython -m pip install --upgrade pip
& $venvPython -m pip install -r (Join-Path $speech 'requirements.txt')
if ($LASTEXITCODE -ne 0) { throw 'Speech dependencies installation failed.' }
Write-Host 'Persian speech service dependencies are installed.'
