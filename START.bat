@echo off
setlocal
title OmniVoice Studio v1.0.0
set "PYTHONUTF8=1"
set "PYTHONUNBUFFERED=1"
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\start_omnivoice.ps1"
set "omniExit=%ERRORLEVEL%"
echo.
pause
exit /b %omniExit%
