@echo off
rem CampusLoop — email setup, in its own console window so the password prompt works.
rem Double-click this file, or run it from PowerShell.
chcp 65001 >nul
setlocal

set "PY=C:\Users\16976\.dsh\dsh-runtimes\dsh-plugin-desktop-primary-runtime\dependencies\python\python.exe"
if not exist "%PY%" set "PY=python"

echo.
echo CampusLoop — email setup
echo ============================================
echo.

"%PY%" "%~dp0setup_mail.py"
echo.
echo --------------------------------------------
echo Done. Restart the server (serve.ps1) so it picks up mail.config.json.
echo.
pause
