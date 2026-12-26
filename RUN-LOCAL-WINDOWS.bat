@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 22 ou superior nao foi encontrado.
  echo Instale em https://nodejs.org/en/download
  pause
  exit /b 1
)
node tools\static-preview.mjs 4175
