@echo off
title Meu Super - Launcher
color 0A

echo ======================================
echo        INICIAR PROJETO MEU SUPER
echo ======================================
echo.

:: Ir para a pasta do projeto
cd /d "C:\Users\Maike Lopes\Desktop\ACABADO MEU SUPER 1\FINAL PRONTO FUNCIONAL MEU SUPER\MEU SUPER FATURAS+BANCO HORAS\MEU SUPER FATURAS+BANCO HORAS\server"

echo Pasta do projeto carregada.
echo.

:: Criar pasta de logs se não existir
if not exist logs mkdir logs

echo Iniciando BACKEND...
start /b cmd /c "npm run server > logs\backend.log 2>&1"

echo Iniciando FRONTEND...
start /b cmd /c "npm run dev > logs\frontend.log 2>&1"

echo.
echo A aguardar inicializacao...
timeout /t 6 /nobreak >nul

echo Abrindo navegador...
start "" http://localhost:5173

echo.
echo ======================================
echo        SERVIDORES EM EXECUCAO
echo ======================================
echo Logs Backend: logs\backend.log
echo Logs Frontend: logs\frontend.log
echo.

echo Para ver os logs em tempo real pressione qualquer tecla...
pause >nul

:loop
cls
echo ========= BACKEND =========
type logs\backend.log
echo.
echo ========= FRONTEND ========
type logs\frontend.log
echo.
echo Atualizando logs...
timeout /t 3 >nul
goto loop