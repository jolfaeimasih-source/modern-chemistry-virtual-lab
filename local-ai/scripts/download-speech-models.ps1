$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$python = Join-Path $root 'speech\.venv\Scripts\python.exe'
if (-not (Test-Path $python)) { throw 'Run install-speech.ps1 before downloading speech models.' }
& $python (Join-Path $root 'speech\download_models.py')
if ($LASTEXITCODE -ne 0) { throw 'Speech model download failed. Re-run this script after checking the connection.' }
