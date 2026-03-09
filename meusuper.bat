@echo off

:: Ir para a pasta do projeto
cd /d "C:\Users\Maike Lopes\Documents\MEU SUPER FATURAS+BANCO HORAS\MEU SUPER FATURAS+BANCO HORAS\server"

:: Criar logs
if not exist logs mkdir logs

:: Iniciar backend em background
start /b npm run server > logs\backend.log 2>&1

:: Iniciar frontend em background
start /b npm run dev > logs\frontend.log 2>&1

:: Esperar iniciar
timeout /t 6 /nobreak >nul

:: Abrir sistema
start http://localhost:5173

exit