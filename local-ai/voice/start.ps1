$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$python = Join-Path $root '.venv\Scripts\python.exe'
if (-not (Test-Path $python)) { throw 'Run local-ai/voice/install.ps1 first.' }
$env:VOICE_ALLOWED_ORIGINS = if ($env:VOICE_ALLOWED_ORIGINS) { $env:VOICE_ALLOWED_ORIGINS } else { 'http://localhost:3000,http://127.0.0.1:3000' }
$env:VOICE_STT_MODEL = if ($env:VOICE_STT_MODEL) { $env:VOICE_STT_MODEL } else { 'base' }
& $python -m uvicorn server:app --app-dir $root --host 127.0.0.1 --port 8765
