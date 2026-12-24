@echo off
rem Creates the UstodAI administrator or changes the password.
chcp 65001 >nul
cd /d "%~dp0backend"
.venv\Scripts\python.exe -m app.create_admin
pause
