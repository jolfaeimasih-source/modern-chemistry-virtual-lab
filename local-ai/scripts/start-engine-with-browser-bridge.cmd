@echo off
setlocal
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-engine.ps1"
if errorlevel 1 (
  echo.
  echo Local Ollama startup did not complete. Review the message above.
)
pause
