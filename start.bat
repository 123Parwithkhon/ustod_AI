@echo off
rem Starts the UstodAI backend and frontend, then opens the site.
cd /d "%~dp0"

netstat -ano | findstr /c:":3306 " | findstr LISTENING >nul
if errorlevel 1 echo [!] MySQL is not running. Start OSPanel, then refresh the status page.

netstat -ano | findstr /c:":8000 " | findstr LISTENING >nul
if errorlevel 1 (
  start "UstodAI backend" /d "%~dp0backend" cmd /k .venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
) else (
  echo Port 8000 is already in use: backend looks started.
)

netstat -ano | findstr /c:":3000 " | findstr LISTENING >nul
if errorlevel 1 (
  start "UstodAI frontend" /d "%~dp0frontend" cmd /k npm.cmd run dev
) else (
  echo Port 3000 is already in use: frontend looks started.
)

echo Waiting for the site...
curl.exe -s -o nul --retry 40 --retry-delay 1 --retry-connrefused http://localhost:3000/
start "" http://localhost:3000/
