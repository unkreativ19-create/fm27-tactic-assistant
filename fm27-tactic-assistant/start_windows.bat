@echo off
setlocal
cd /d "%~dp0"

where py >nul 2>nul
if errorlevel 1 (
  echo Python fehlt. Bitte Python 3.12 von python.org installieren.
  pause
  exit /b 1
)

if not exist "dist\index.html" (
  echo Oberflaeche wird gebaut ...
  call npm install
  call npm run build
)

py -3.12 -m pip install -q fmsave
py -3.12 app_server.py
pause
