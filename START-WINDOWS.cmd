@echo off
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0START-WINDOWS.ps1"
if errorlevel 1 (
  echo.
  echo A setup error occurred. Copy the error output into ChatGPT.
)
pause
