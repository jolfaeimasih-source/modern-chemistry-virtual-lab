$ErrorActionPreference = 'Stop'
$model = 'qwen3.5:4b'
$tags = Invoke-RestMethod 'http://127.0.0.1:11434/api/tags' -TimeoutSec 10
if (-not ($tags.models | Where-Object { $_.name -eq $model -or $_.model -eq $model })) {
  throw "Model $model is not installed. Run local-ai/scripts/download-model.ps1 first."
}
$result = Invoke-RestMethod 'http://127.0.0.1:11434/api/chat' -Method Post -ContentType 'application/json' -TimeoutSec 120 -Body (@{
  model = $model
  stream = $false
  messages = @(@{ role='user'; content='Reply with exactly: LOCAL_MODEL_OK' })
  options = @{ num_predict=24; temperature=0 }
} | ConvertTo-Json -Depth 6)
if (-not $result.message.content) { throw 'Ollama returned no assistant text.' }
Write-Host 'Connection test passed against the local Ollama server.'
Write-Host "Model responded: $($result.message.content)"
