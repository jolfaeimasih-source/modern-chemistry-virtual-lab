$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$speech = Join-Path $root 'speech'
$python = Join-Path $speech '.venv\Scripts\python.exe'
$pidPath = Join-Path $speech 'speech.pid'
$logOut = Join-Path $speech 'speech.stdout.log'
$logErr = Join-Path $speech 'speech.stderr.log'
if (-not (Test-Path $python)) { throw 'Install speech dependencies first with install-speech.ps1.' }
if (-not (Test-Path (Join-Path $root 'models\whisper-base\model.bin'))) { throw 'Download speech models first with download-speech-models.ps1.' }
try {
  Invoke-RestMethod 'http://127.0.0.1:8765/health' -TimeoutSec 2 | Out-Null
  throw 'Another service already uses port 8765.'
} catch { if ($_.Exception.Message -like 'Another service*') { throw } }
$env:PATH = (Join-Path $speech '.venv\\Scripts') + ';' + $env:PATH
$process = Start-Process -FilePath $python -ArgumentList @('-m','uvicorn','server:app','--app-dir',(Join-Path $speech ''),'--host','127.0.0.1','--port','8765') -WorkingDirectory $speech -PassThru -WindowStyle Hidden -RedirectStandardOutput $logOut -RedirectStandardError $logErr
Set-Content -LiteralPath $pidPath -Value $process.Id -Encoding ascii
for ($i=0; $i -lt 45; $i++) {
  if ($process.HasExited) { throw 'Speech service exited during startup. Check local-ai/speech/speech.stderr.log.' }
  try {
    Invoke-RestMethod 'http://127.0.0.1:8765/health' -TimeoutSec 2 | Out-Null
    Write-Host 'Persian speech service is ready at http://127.0.0.1:8765.'
    exit 0
  } catch { Start-Sleep -Seconds 1 }
}
throw 'Speech service did not become ready within 45 seconds.'
