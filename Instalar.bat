@echo off
setlocal EnableExtensions EnableDelayedExpansion
title Meu Super Pro - Instalacao Automatica
cd /d "%~dp0"

color 0B
cls

echo ==============================================================
echo            MEU SUPER PRO - INSTALADOR AUTOMATICO
echo ==============================================================
echo.

set MIN_NODE_MAJOR=18

:: ==============================================================
:: 1 - VERIFICAR NODE
:: ==============================================================

echo [1/6] A verificar Node.js...

where node >nul 2>&1
if errorlevel 1 (
color 0C
echo.
echo ERRO: Node.js nao encontrado.
echo Instale em: https://nodejs.org
echo.
pause
exit
)

for /f "tokens=1 delims=v." %%a in ('node -v') do set NODE_MAJOR=%%a

if !NODE_MAJOR! LSS %MIN_NODE_MAJOR% (
color 0C
echo.
echo ERRO: Node.js precisa ser versao %MIN_NODE_MAJOR% ou superior.
echo Atualize o Node.js.
echo.
pause
exit
)

echo Node OK
echo.

:: ==============================================================
:: 2 - FECHAR NODE
:: ==============================================================

echo [2/6] A fechar processos Node...
taskkill /f /im node.exe >nul 2>&1

:: ==============================================================
:: 3 - LIMPAR PROJETO
:: ==============================================================

echo [3/6] A limpar dependencias antigas...

if exist node_modules (
echo Removendo node_modules...
rmdir /s /q node_modules
)

if exist package-lock.json (
echo Removendo package-lock.json...
del package-lock.json
)

if exist node_modules.vite (
echo Limpando cache Vite...
rmdir /s /q node_modules.vite
)

echo Limpeza concluida.
echo.

:: ==============================================================
:: 4 - INSTALAR DEPENDENCIAS
:: ==============================================================

echo [4/6] A instalar dependencias...

call npm install

if errorlevel 1 (
color 0C
echo.
echo ERRO ao instalar dependencias.
echo.
pause
exit
)

echo Dependencias instaladas.
echo.

:: ==============================================================
:: 5 - CRIAR ESTRUTURA
:: ==============================================================

echo [5/6] A verificar estrutura do sistema...

if not exist config mkdir config
if not exist certificados mkdir certificados

echo Estrutura OK.
echo.

:: ==============================================================
:: 6 - BASE DE DADOS (OPCIONAL)
:: ==============================================================

echo.
set /p db=Deseja criar/configurar a base de dados agora? (S/N):

if /i "%db%"=="S" (
if exist scripts\setup-database.js (
echo.
echo A configurar base de dados...
node scripts\setup-database.js
) else (
echo Script de base de dados nao encontrado.
)
) else (
echo Base de dados sera configurada manualmente.
)

echo.

:: ==============================================================
:: INSTALACAO FINALIZADA
:: ==============================================================

color 0A
echo ==============================================================
echo              INSTALACAO CONCLUIDA COM SUCESSO
echo ==============================================================
echo.
echo Para iniciar o sistema execute:
echo.
echo npm run server
echo.
echo Depois abra no navegador:
echo http://localhost:3001
echo.
pause
exit
