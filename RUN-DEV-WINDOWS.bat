@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 22.12 ou superior nao foi encontrado.
  echo Instale em https://nodejs.org/en/download
  pause
  exit /b 1
)
node -e "const v=process.versions.node.split('.').map(Number); if(v[0]<22 || (v[0]===22 && v[1]<12)){console.error('Use Node 22.12+');process.exit(1)}"
if errorlevel 1 (
  pause
  exit /b 1
)
if not exist node_modules\vite (
  echo Instalando dependencias de desenvolvimento...
  npm install
  if errorlevel 1 (
    pause
    exit /b 1
  )
)
npm run dev
