param([switch]$AllowMissingModel)
$ErrorActionPreference = 'Stop'
$model = if ($env:LOCAL_AI_MODEL) { $env:LOCAL_AI_MODEL } else { 'qwen3.5-4b-local:latest' }
$browserOrigins = 'https://modern-chemistry-virtual-lab.jolfaeimasih.workers.dev,https://modern-chemistry-virtual-lab.vercel.app,http://localhost:3000,http://127.0.0.1:3000'
[Environment]::SetEnvironmentVariable('OLLAMA_ORIGINS', $browserOrigins, 'User')
$env:OLLAMA_ORIGINS = $browserOrigins

$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$models = Join-Path $root 'models'
$engineDir = Join-Path $root 'engine'
$pidPath = Join-Path $engineDir 'ollama.pid'
New-Item -ItemType Directory -Force -Path $models,$engineDir | Out-Null
if (-not (Get-Command ollama -ErrorAction SilentlyContinue)) {
  throw 'Install Ollama first with local-ai/scripts/install.ps1.'
}

function Test-OllamaBrowserOrigin {
  param([string]$Origin)
  try {
    $response = Invoke-WebRequest -Uri 'http://127.0.0.1:11434/api/chat' -Method Options -Headers @{
      Origin = $Origin
      'Access-Control-Request-Method' = 'POST'
      'Access-Control-Request-Headers' = 'content-type'
    } -TimeoutSec 5
    return ($response.Headers['Access-Control-Allow-Origin'] -eq $Origin)
  } catch {
    return $false
  }
}

$version = $null
try {
  $version = Invoke-RestMethod 'http://127.0.0.1:11434/api/version' -TimeoutSec 2
} catch { }

if ($version -and ((-not (Test-OllamaBrowserOrigin 'https://modern-chemistry-virtual-lab.jolfaeimasih.workers.dev')) -or (-not (Test-OllamaBrowserOrigin 'https://modern-chemistry-virtual-lab.vercel.app')))) {
  $managedPid = 0
  if (Test-Path -LiteralPath $pidPath) {
    [void][int]::TryParse((Get-Content -LiteralPath $pidPath -Raw).Trim(), [ref]$managedPid)
  }
  $managedProcess = if ($managedPid -gt 0) {
    Get-Process -Id $managedPid -ErrorAction SilentlyContinue
  } else {
    $null
  }

  if ($managedProcess -and $managedProcess.ProcessName -eq 'ollama') {
    Stop-Process -Id $managedPid -Force
    Remove-Item -LiteralPath $pidPath -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 2
    $version = $null
    Write-Host 'Restarting the project-managed Ollama process with the restricted browser origin list.'
  } else {
    Write-Warning 'Ollama is already running without permission for the Modern Chemistry site. Its process was not stopped. Quit Ollama from the system tray, then run this script again to start it with the restricted origin list.'
  }
}

if ($version) {
  Write-Host "Using the already-running local Ollama service (version $($version.version))."
} else {
  $env:OLLAMA_MODELS = $models
  $process = Start-Process -FilePath (Get-Command ollama).Source -ArgumentList 'serve' -PassThru -WindowStyle Hidden -RedirectStandardOutput (Join-Path $engineDir 'ollama.stdout.log') -RedirectStandardError (Join-Path $engineDir 'ollama.stderr.log')
  Set-Content -LiteralPath $pidPath -Value $process.Id -Encoding ascii
  for ($i=0; $i -lt 30; $i++) {
    if ($process.HasExited) {
      throw 'Ollama exited during startup. Check local-ai/engine/ollama.stderr.log.'
    }
    try {
      $version = Invoke-RestMethod 'http://127.0.0.1:11434/api/version' -TimeoutSec 2
      break
    } catch {
      Start-Sleep -Seconds 1
    }
  }
  if (-not $version) {
    throw 'Ollama did not become ready within 30 seconds.'
  }
  Write-Host "Started local Ollama (version $($version.version)); model path: $models"
}

if ((-not (Test-OllamaBrowserOrigin 'https://modern-chemistry-virtual-lab.jolfaeimasih.workers.dev')) -or (-not (Test-OllamaBrowserOrigin 'https://modern-chemistry-virtual-lab.vercel.app'))) {
  Write-Warning 'Ollama is running, but the browser origin check failed. The sales report page will explain the connection issue; do not set OLLAMA_ORIGINS to a wildcard.'
} else {
  Write-Host 'Secure browser connection for the Modern Chemistry site is enabled.'
}

$tags = Invoke-RestMethod 'http://127.0.0.1:11434/api/tags' -TimeoutSec 10
$names = @($tags.models | ForEach-Object { if ($_.name) { $_.name } else { $_.model } })
$candidates = @($model)
if ($model.EndsWith(':latest')) { $candidates += $model.Substring(0, $model.Length - 7) }
$candidates += @('qwen3.5-4b-local:latest','qwen3.5-4b-local','qwen3.5-4b-cpu','qwen3-vl:2b')
$selectedModel = $candidates | Where-Object { $names -contains $_ } | Select-Object -First 1
if (-not $selectedModel -and -not $AllowMissingModel) {
  throw "Ollama is running, but no supported local Qwen model is installed. No model was downloaded."
}
if ($selectedModel) {
  Write-Host "Available local Qwen model: $selectedModel"
}
$modelFiles = @(Get-ChildItem -LiteralPath $models -File -Recurse -ErrorAction SilentlyContinue)
if ($modelFiles.Count -gt 0) {
  $totalBytes = ($modelFiles | Measure-Object -Property Length -Sum).Sum
  Write-Host "Project model directory contains $totalBytes bytes: $models"
} else {
  Write-Warning "No local model files were found under $models. The active Ollama server may use a different model directory."
}
if ($modelPresent) {
  Write-Host "Model '$model' is available."
}
