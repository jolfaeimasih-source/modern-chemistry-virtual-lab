$ErrorActionPreference = 'Stop'
if (-not (Get-Command ollama -ErrorAction SilentlyContinue)) {
  $installer = 'https://ollama.com/install.ps1'
  Write-Host "Installing Ollama from the official installer: $installer"
  Invoke-Expression (Invoke-RestMethod $installer)
}
if (-not (Get-Command ollama -ErrorAction SilentlyContinue)) {
  throw 'Ollama CLI was not found after installation. Restart PowerShell and run this script again.'
}
ollama --version
