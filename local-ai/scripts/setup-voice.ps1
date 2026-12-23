$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$speech = Join-Path $root 'speech'
$venv = Join-Path $speech '.venv'
$venvPython = Join-Path $venv 'Scripts\python.exe'

if (-not (Get-Command python -ErrorAction SilentlyContinue)) {
  if (Get-Command winget -ErrorAction SilentlyContinue) {
    Write-Host 'Python 3.11 is missing; installing it with Windows Package Manager...'
    winget install --id Python.Python.3.11 --exact --silent --accept-package-agreements --accept-source-agreements
    if ($LASTEXITCODE -ne 0) { throw 'Python installation failed. Install Python 3.11 and run this script again.' }
  } else {
    throw 'Python 3.11 is required. Install Python 3.11, reopen PowerShell, and run this script again.'
  }
}
$pythonCommand = Get-Command python -ErrorAction SilentlyContinue
if (-not $pythonCommand) { throw 'Python was installed but is not yet available in PATH. Reopen PowerShell and run setup-voice.ps1 again.' }
$version = & $pythonCommand.Source --version 2>&1
if ($version -notmatch 'Python 3\.(11|12)\.') { throw "Python 3.11 or 3.12 is required; found $version." }

if (-not (Test-Path $venvPython)) {
  New-Item -ItemType Directory -Force -Path $speech | Out-Null
  & $pythonCommand.Source -m venv $venv
  if ($LASTEXITCODE -ne 0) { throw 'Could not create the speech virtual environment.' }
}
Write-Host 'Installing speech engines (faster-whisper and Piper)...'
& $venvPython -m pip install --upgrade pip
if ($LASTEXITCODE -ne 0) { throw 'pip upgrade failed.' }
& $venvPython -m pip install -r (Join-Path $speech 'requirements.txt')
if ($LASTEXITCODE -ne 0) { throw 'Speech engine installation failed.' }

Write-Host 'Downloading Whisper Persian-recognition model and Persian Amir voice...'
& $venvPython (Join-Path $speech 'download_models.py')
if ($LASTEXITCODE -ne 0) { throw 'Speech model download failed. Re-run setup-voice.ps1 to resume missing files.' }

Write-Host 'Starting local Persian speech service...'
& (Join-Path $PSScriptRoot 'start-speech.ps1')
if ($LASTEXITCODE -ne 0) { throw 'Speech service did not start. Check local-ai/speech/speech.stderr.log.' }
Write-Host 'SUCCESS: Persian speech engines and voice are installed.'
Invoke-RestMethod 'http://127.0.0.1:8765/health' | Format-List
