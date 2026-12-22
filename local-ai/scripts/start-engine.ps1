$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$models = Join-Path $root 'models'
$engineDir = Join-Path $root 'engine'
$pidPath = Join-Path $engineDir 'ollama.pid'
New-Item -ItemType Directory -Force -Path $models,$engineDir | Out-Null
if (-not (Get-Command ollama -ErrorAction SilentlyContinue)) { throw 'Install Ollama first with local-ai/scripts/install.ps1.' }
try {
  Invoke-RestMethod 'http://127.0.0.1:11434/api/version' -TimeoutSec 2 | Out-Null
  throw 'Another Ollama server already uses port 11434. Stop it first, then run this script to use the project models folder.'
} catch {
  if ($_.Exception.Message -like 'Another Ollama server*') { throw }
}
$env:OLLAMA_MODELS = $models
$process = Start-Process -FilePath (Get-Command ollama).Source -ArgumentList 'serve' -PassThru -WindowStyle Hidden -RedirectStandardOutput (Join-Path $engineDir 'ollama.stdout.log') -RedirectStandardError (Join-Path $engineDir 'ollama.stderr.log')
Set-Content -LiteralPath $pidPath -Value $process.Id -Encoding ascii
for ($i=0; $i -lt 30; $i++) {
  if ($process.HasExited) { throw 'Ollama exited during startup. Check local-ai/engine/ollama.stderr.log.' }
  try {
    Invoke-RestMethod 'http://127.0.0.1:11434/api/version' -TimeoutSec 2 | Out-Null
    Write-Host "Ollama is ready; model storage: $models"
    exit 0
  } catch { Start-Sleep -Seconds 1 }
}
throw 'Ollama did not become ready within 30 seconds.'
