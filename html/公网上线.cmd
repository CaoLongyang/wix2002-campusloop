@echo off
chcp 65001 >nul
title CampusLoop - public tunnel
cd /d "%~dp0"

echo.
echo   Starting the server and a Cloudflare tunnel.
echo   The public https address will be printed in the new window.
echo   Keep that window open; closing it takes the site offline.
echo.

start "CampusLoop tunnel" powershell -NoProfile -ExecutionPolicy Bypass -NoExit -File "%~dp0tunnel.ps1"
timeout /t 3 >nul
start "" "http://localhost:8000/"

echo   Two windows are now open:
echo     - "CampusLoop tunnel"  holds the server and the public address
echo     - a browser on the local copy
echo.
timeout /t 7 >nul
