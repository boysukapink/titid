@echo off
title LP GENERATOR STUDIO — Master Template System
cd /d "%~dp0"
echo =======================================================
echo   LP GENERATOR STUDIO — Starting Local Studio Server...
echo =======================================================
start "" cmd /c "timeout /t 2 /nobreak >nul && start http://127.0.0.1:3777"
node server.js
pause
