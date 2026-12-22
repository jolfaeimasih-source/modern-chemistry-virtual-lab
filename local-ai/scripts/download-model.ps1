$ErrorActionPreference = 'Stop'
$model = 'qwen3.5:4b'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$models = Join-Path $root 'models'
New-Item -ItemType Directory -Force -Path $models | Out-Null
try {
  Invoke-RestMethod 'http://127.0.0.1:11434/api/version' -TimeoutSec 2 | Out-Null
  throw 'An Ollama server is already active. Stop it before downloading so model files go into local-ai/models.'
} catch {
  if ($_.Exception.Message -like 'An Ollama server*') { throw }
}
& (Join-Path $PSScriptRoot 'start-engine.ps1')
if ($LASTEXITCODE -and $LASTEXITCODE -ne 0) { throw 'Could not start Ollama.' }
$env:OLLAMA_MODELS = $models
ollama pull $model
if ($LASTEXITCODE -ne 0) { throw "Model download failed: $model" }
ollama show $model | Out-Host
if ($LASTEXITCODE -ne 0) { throw "Model verification failed: $model" }
Write-Host "Verified local model: $model"
