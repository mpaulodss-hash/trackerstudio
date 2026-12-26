@echo off
chcp 65001 >nul
setlocal
pushd "%~dp0"
where node.exe >nul 2>nul
if not errorlevel 1 goto node
where py.exe >nul 2>nul
if not errorlevel 1 (
    py -3 -c "import sys; assert sys.version_info >= (3,8)" >nul 2>nul
    if not errorlevel 1 goto py
)
where python.exe >nul 2>nul
if not errorlevel 1 (
    python -c "import sys; assert sys.version_info >= (3,8)" >nul 2>nul
    if not errorlevel 1 goto python
)
echo Esta previa precisa de Node.js ou Python 3.8+ ja instalado.
echo Nenhum programa foi instalado. Voce tambem pode usar a branch no Codespaces.
goto end
:node
node iniciar.mjs %*
goto end
:py
py -3 iniciar.py %*
goto end
:python
python iniciar.py %*
:end
popd
pause
