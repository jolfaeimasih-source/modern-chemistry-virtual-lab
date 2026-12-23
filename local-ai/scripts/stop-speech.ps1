$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$pidPath = Join-Path $root 'speech\speech.pid'
if (-not (Test-Path $pidPath)) { Write-Host 'Speech service PID file not found.'; exit 0 }
$processId = [int](Get-Content -LiteralPath $pidPath -Raw)
$process = Get-Process -Id $processId -ErrorAction SilentlyContinue
if ($process) { Stop-Process -Id $processId -Force; Write-Host 'Speech service stopped.' }
Remove-Item -LiteralPath $pidPath -Force -ErrorAction SilentlyContinue
