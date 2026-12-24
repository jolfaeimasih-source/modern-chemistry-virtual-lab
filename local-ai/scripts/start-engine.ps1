param([switch]$AllowMissingModel)
$ErrorActionPreference = 'Stop'
$model = if ($env:LOCAL_AI_MODEL) { $env:LOCAL_AI_MODEL } else { 'qwen3.5-4b-local:latest' }
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$models = Join-Path $root 'models'
$engineDir = Join-Path $root 'engine'
$pidPath = Join-Path $engineDir 'ollama.pid'
New-Item -ItemType Directory -Force -Path $models,$engineDir | Out-Null
if (-not (Get-Command ollama -ErrorAction SilentlyContinue)) { throw 'Install Ollama first with local-ai/scripts/install.ps1.' }

$version = $null
try { $version = Invoke-RestMethod 'http://127.0.0.1:11434/api/version' -TimeoutSec 2 } catch { }
if ($version) {
  Write-Host "Using the already-running local Ollama service (version $($version.version))."
} else {
  $env:OLLAMA_MODELS = $models
  $process = Start-Process -FilePath (Get-Command ollama).Source -ArgumentList 'serve' -PassThru -WindowStyle Hidden -RedirectStandardOutput (Join-Path $engineDir 'ollama.stdout.log') -RedirectStandardError (Join-Path $engineDir 'ollama.stderr.log')
  Set-Content -LiteralPath $pidPath -Value $process.Id -Encoding ascii
  for ($i=0; $i -lt 30; $i++) {
    if ($process.HasExited) { throw 'Ollama exited during startup. Check local-ai/engine/ollama.stderr.log.' }
    try {
      $version = Invoke-RestMethod 'http://127.0.0.1:11434/api/version' -TimeoutSec 2
      break
    } catch { Start-Sleep -Seconds 1 }
  }
  if (-not $version) { throw 'Ollama did not become ready within 30 seconds.' }
  Write-Host "Started local Ollama (version $($version.version)); model path: $models"
}

$tags = Invoke-RestMethod 'http://127.0.0.1:11434/api/tags' -TimeoutSec 10
$names = @($tags.models | ForEach-Object { if ($_.name) { $_.name } else { $_.model } })
$modelPresent = $names -contains $model
if (-not $modelPresent -and $model.EndsWith(':latest')) { $modelPresent = $names -contains $model.Substring(0, $model.Length - 7) }
if (-not $modelPresent -and -not $AllowMissingModel) {
  throw "Ollama is running, but model '$model' is not installed. No model was downloaded."
}
$modelFiles = @(Get-ChildItem -LiteralPath $models -File -Recurse -ErrorAction SilentlyContinue)
if ($modelFiles.Count -gt 0) {
  $totalBytes = ($modelFiles | Measure-Object -Property Length -Sum).Sum
  Write-Host "Project model directory contains $totalBytes bytes: $models"
} else {
  Write-Warning "No local model files were found under $models. The active Ollama server may use a different model directory."
}
if ($modelPresent) { Write-Host "Model '$model' is available." }
