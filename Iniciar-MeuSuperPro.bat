@echo off
setlocal EnableExtensions EnableDelayedExpansion
title Meu Super Pro - Gestao de Faturas
cd /d "%~dp0"
cls
color 0B

echo ==============================================================
echo            MEU SUPER PRO - GESTAO DE FATURAS
echo ==============================================================
echo.

:: =====================================================
:: VERIFICAR NODE
:: =====================================================
where node >nul 2>&1
if errorlevel 1 (
    color 0C
    echo ERRO: Node.js nao esta instalado ou nao esta no PATH.
    echo Instale a versao LTS em https://nodejs.org/
    pause
    exit /b 1
)

echo Node OK

:: =====================================================
:: VERIFICAR PACKAGE.JSON
:: =====================================================
if not exist "package.json" (
    color 0C
    echo ERRO: package.json nao encontrado.
    echo Certifique-se que este ficheiro .bat esta na pasta do projeto.
    pause
    exit /b 1
)

:: =====================================================
:: VERIFICAR DEPENDENCIAS
:: =====================================================
if not exist "node_modules" (
    echo.
    echo A instalar dependencias...
    call npm install
    if errorlevel 1 (
        color 0C
        echo ERRO ao instalar dependencias.
        pause
        exit /b 1
    )
)

echo Dependencias OK

:: =====================================================
:: VERIFICAR CONFIGURACAO BD
:: =====================================================
if not exist "config\database.json" (
    echo.
    echo Primeira execucao - configurar base de dados.
    if exist "scripts\setup-database.js" (
        node scripts\setup-database.js
        if errorlevel 1 (
            color 0C
            echo ERRO na configuracao da base de dados.
            pause
            exit /b 1
        )
    ) else (
        echo Script setup-database.js nao encontrado.
    )
)

:: =====================================================
:: INICIAR SERVIDOR
:: =====================================================
echo.
echo A iniciar servidor...
echo.

:: Abrir numa nova janela para nao fechar automaticamente
start "MeuSuperPro" cmd /k "npm run server"

echo.
echo Servidor iniciado numa nova janela.
echo.
echo Se nao abrir automaticamente, aceda a:
echo http://localhost:3001
echo.
pause