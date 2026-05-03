@echo off
title Discord Support Bot
echo ------------------------------------------
echo   Discord Support Bot - Management Panel
echo ------------------------------------------
echo.
echo Installing dependencies (if needed)...
call npm install
echo.
echo Starting the server...
echo.
call npm run dev
pause
