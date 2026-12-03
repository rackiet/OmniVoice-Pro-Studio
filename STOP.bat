@echo off
setlocal
title Stop OmniVoice Studio v1.0.0
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\stop_omnivoice.ps1"
set "omniExit=%ERRORLEVEL%"
echo.
pause
exit /b %omniExit%
