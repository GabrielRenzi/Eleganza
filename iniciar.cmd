@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Eleganza Semijoias

where node >nul 2>&1
if errorlevel 1 (
  echo O Eleganza precisa do Node.js neste computador.
  echo Peça para quem instalou o programa configurar o Node e tente de novo.
  echo.
  pause
  exit /b 1
)

if not exist "dist\index.html" (
  echo O catálogo ainda não foi preparado.
  echo.
  pause
  exit /b 1
)

powershell -NoProfile -Command "try { $r = Invoke-WebRequest -Uri http://127.0.0.1:3001/ -UseBasicParsing -TimeoutSec 2; if ($r.StatusCode -ge 200) { exit 0 } else { exit 1 } } catch { exit 1 }"
if not errorlevel 1 goto openonly

echo.
echo Se o Windows perguntar, marque redes privadas e clique em Permitir.
echo.

start "" /b node server\index.mjs --with-client

set tries=0
:waitloop
set /a tries+=1
if %tries% gtr 30 goto failed
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -Uri http://127.0.0.1:3001/ -UseBasicParsing -TimeoutSec 2; if ($r.StatusCode -ge 200) { exit 0 } else { exit 1 } } catch { exit 1 }"
if not errorlevel 1 goto opened
timeout /t 1 /nobreak >nul
goto waitloop

:failed
echo.
echo Não foi possível ligar o catálogo.
echo Feche outras janelas do Eleganza e tente de novo.
echo.
pause
exit /b 1

:opened
call :chrome
echo.
echo Eleganza está aberto.
echo Feche esta janela para desligar o catálogo.
echo.
:hold
powershell -NoProfile -Command "Start-Sleep -Seconds 3600" >nul
goto hold

:openonly
call :chrome
exit /b 0

:chrome
set "URL=http://127.0.0.1:3001"
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
  start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" "%URL%"
  goto :eof
)
if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" (
  start "" "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" "%URL%"
  goto :eof
)
if exist "%LocalAppData%\Google\Chrome\Application\chrome.exe" (
  start "" "%LocalAppData%\Google\Chrome\Application\chrome.exe" "%URL%"
  goto :eof
)
start "" "%URL%"
goto :eof
