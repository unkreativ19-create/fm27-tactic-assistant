@echo off
setlocal
cd /d "%~dp0"

echo === FM27 Tactic Assistant - EXE bauen ===
where py >nul 2>nul
if errorlevel 1 (
  echo Python fehlt. Bitte Python 3.12 von python.org installieren und "Add to PATH" waehlen.
  pause
  exit /b 1
)

echo [1/4] Python-Pakete installieren ...
py -3.12 -m pip install --upgrade fmsave pyinstaller || goto :error

echo [2/4] Oberflaeche bauen ...
call npm install || goto :error
call npm run build || goto :error

echo [3/4] EXE erzeugen ...
py -3.12 -m PyInstaller --noconfirm --onefile --name FM27TacticAssistant ^
  --distpath release --workpath build\pyi --specpath build ^
  --add-data "dist;dist" --add-data "bridge;bridge" ^
  app_server.py || goto :error

echo [4/4] Fertig.
echo.
echo   release\FM27TacticAssistant.exe
echo.
echo Doppelklick startet die App und oeffnet den Browser auf http://127.0.0.1:8765
pause
exit /b 0

:error
echo.
echo Fehler beim Bauen. Meldung oben pruefen.
pause
exit /b 1
