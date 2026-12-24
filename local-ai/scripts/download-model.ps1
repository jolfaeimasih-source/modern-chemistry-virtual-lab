param([switch]$PullIfMissing)
$ErrorActionPreference = 'Stop'
$model = if ($env:LOCAL_AI_MODEL) { $env:LOCAL_AI_MODEL } else { 'qwen3.5-4b-local:latest' }
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$models = Join-Path $root 'models'
New-Item -ItemType Directory -Force -Path $models | Out-Null
if (-not (Get-Command ollama -ErrorAction SilentlyContinue)) { throw 'Install Ollama first with local-ai/scripts/install.ps1.' }

$serverRunning = $false
try { Invoke-RestMethod 'http://127.0.0.1:11434/api/version' -TimeoutSec 2 | Out-Null; $serverRunning = $true } catch { }
if (-not $serverRunning) { & (Join-Path $PSScriptRoot 'start-engine.ps1') -AllowMissingModel }
$tags = Invoke-RestMethod 'http://127.0.0.1:11434/api/tags' -TimeoutSec 10
$names = @($tags.models | ForEach-Object { if ($_.name) { $_.name } else { $_.model } })
$modelPresent = $names -contains $model
if (-not $modelPresent -and $model.EndsWith(':latest')) { $modelPresent = $names -contains $model.Substring(0, $model.Length - 7) }

if (-not $modelPresent -and -not $PullIfMissing) {
  throw "Model '$model' is missing. To explicitly allow a download, rerun with -PullIfMissing."
}
if (-not $modelPresent) {
  $env:OLLAMA_MODELS = $models
  ollama pull $model
  if ($LASTEXITCODE -ne 0) { throw "Model download failed: $model" }
  ollama show $model | Out-Host
  if ($LASTEXITCODE -ne 0) { throw "Model verification failed: $model" }
}
$modelFiles = @(Get-ChildItem -LiteralPath $models -File -Recurse -ErrorAction SilentlyContinue)
$totalBytes = if ($modelFiles.Count) { ($modelFiles | Measure-Object -Property Length -Sum).Sum } else { 0 }
if ($totalBytes -lt 1000000000) {
  throw "Model is listed by Ollama, but model data under local-ai/models is missing or unexpectedly small ($totalBytes bytes). No download was attempted unless -PullIfMissing was supplied."
}
Write-Host "Verified existing local model '$model'; $totalBytes bytes in $models. No download was needed."
