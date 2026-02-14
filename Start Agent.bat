@echo off
title SimilarWeb Onboarding Agent
echo.
echo ========================================
echo   Starting SimilarWeb Onboarding Agent
echo ========================================
echo.

cd /d "%~dp0"

:: Start the server in background and open browser after delay
start "" cmd /c "npm run dev"

echo Waiting for server to start...
timeout /t 5 /nobreak > nul

echo Opening browser...
start http://localhost:3001

echo.
echo Agent is running at http://localhost:3001
echo Close this window to keep the server running in background.
echo.
pause
