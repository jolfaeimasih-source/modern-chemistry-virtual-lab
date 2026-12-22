$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$pidPath = Join-Path $root 'engine/ollama.pid'
if (-not (Test-Path -LiteralPath $pidPath)) { Write-Host 'No project-started Ollama process was recorded.'; exit 0 }
$processId = [int](Get-Content -LiteralPath $pidPath -Raw)
$process = Get-Process -Id $processId -ErrorAction SilentlyContinue
if ($process -and $process.ProcessName -like 'ollama*') { Stop-Process -Id $processId -Force }
Remove-Item -LiteralPath $pidPath -Force -ErrorAction SilentlyContinue
Write-Host 'Project-started Ollama stopped.'
