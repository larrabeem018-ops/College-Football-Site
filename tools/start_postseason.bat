@echo off
cd /d "%~dp0.."
python tools\start_postseason.py %*
echo.
pause
