param([switch]$Cpu)
$ErrorActionPreference = 'Stop'
$model = if ($env:LOCAL_AI_MODEL) { $env:LOCAL_AI_MODEL } else { 'qwen3.5-4b-local:latest' }
$logPath = Join-Path $env:LOCALAPPDATA 'Ollama/server.log'
$tags = Invoke-RestMethod 'http://127.0.0.1:11434/api/tags' -TimeoutSec 10
$names = @($tags.models | ForEach-Object { if ($_.name) { $_.name } else { $_.model } })
$modelPresent = $names -contains $model
if (-not $modelPresent -and $model.EndsWith(':latest')) { $modelPresent = $names -contains $model.Substring(0, $model.Length - 7) }
if (-not $modelPresent) { throw "Model '$model' is not installed in the active Ollama server. No download was attempted." }

$options = @{ num_predict = 96; temperature = 0.2 }
if ($Cpu) { $options.num_gpu = 0 }
$mode = if ($Cpu) { 'CPU (num_gpu=0)' } else { 'automatic GPU/CPU' }
$body = @{
  model = $model
  stream = $false
  messages = @(@{ role='user'; content='به فارسی و در یک جمله توضیح بده آزمایشگاه مجازی شیمی چه کمکی به یادگیری می‌کند.' })
  options = $options
} | ConvertTo-Json -Depth 6

try {
  $result = Invoke-RestMethod 'http://127.0.0.1:11434/api/chat' -Method Post -ContentType 'application/json' -TimeoutSec 300 -Body $body
  if (-not $result.message.content) { throw 'Ollama returned no assistant text.' }
  Write-Host "Qwen Persian response ($mode):"
  Write-Host $result.message.content
  Write-Host 'Ollama process placement after the request:'
  ollama ps
} catch {
  Write-Error "Local Qwen request failed in $mode mode: $($_.Exception.Message)"
  if (Test-Path -LiteralPath $logPath) {
    Write-Host 'Recent Ollama server log lines related to CUDA or runner failure:'
    Get-Content -LiteralPath $logPath -Tail 250 | Select-String -Pattern 'CUDA|llama-server|0xc0000409|error|runner|crash' | Select-Object -Last 60
  }
  throw
}
