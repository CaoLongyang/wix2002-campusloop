@echo off
chcp 65001 >nul
title CampusLoop server
cd /d "%~dp0"

echo.
echo   Starting the CampusLoop server in a new window...
echo   Close that window (or press Ctrl+C in it) to stop the server.
echo.

start "CampusLoop server" powershell -NoProfile -ExecutionPolicy Bypass -NoExit -File "%~dp0serve.ps1"
timeout /t 2 >nul
start "" "http://localhost:8000/"

echo   A browser window should have opened. If it says the address is
echo   unreachable, wait a second and refresh, or check the other window.
echo.
timeout /t 6 >nul
