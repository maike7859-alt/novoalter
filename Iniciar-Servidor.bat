@echo off
chcp 65001 >nul
title Meu Super Pro - Servidor Backend
cls

echo ╔══════════════════════════════════════════════════════════════╗
echo ║           MEU SUPER PRO - Servidor Backend                   ║
echo ╚══════════════════════════════════════════════════════════════╝
echo.

REM Verificar se node_modules existe
if not exist "node_modules" (
    echo ❌ Dependências não instaladas!
    echo.
    echo 💡 Execute primeiro: npm install
    echo.
    pause
    exit /b 1
)

echo 🔄 A iniciar servidor na porta 3001...
echo 📝 Pressione Ctrl+C para parar
echo.

node server/index.js

if errorlevel 1 (
    echo.
    echo ❌ Servidor terminou com erro!
    echo.
    pause
)
