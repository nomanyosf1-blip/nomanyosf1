@echo off
echo ============================================
echo   Discord Bot Cloud Host - Quick Deploy
echo ============================================
echo.

:: Check if running as admin
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo Requesting Administrator privileges...
    powershell -Command "Start-Process '%~f0' -Verb RunAs"
    exit /b
)

:: Check Node.js
echo [Step 1] Checking Node.js...
node --version >nul 2>&1
if %errorLevel% neq 0 (
    echo Node.js not found! Downloading...
    powershell -Command "Invoke-WebRequest -Uri 'https://nodejs.org/dist/v20.11.0/node-v20.11.0-x64.msi' -OutFile '%TEMP%\node.msi' -UseBasicParsing; Start-Process msiexec.exe -Wait -ArgumentList '/i %TEMP%\node.msi /quiet /norestart'; del '%TEMP%\node.msi'"
    echo Node.js installed! You may need to restart this script.
    echo.
    pause
    exit /b
)
echo Node.js found!

:: Set project directory
set PROJECT_DIR=C:\DiscordBotHost

echo [Step 2] Setting up project directory...
if not exist "%PROJECT_DIR%" mkdir "%PROJECT_DIR%"

:: Check for project files
if not exist "%PROJECT_DIR%\package.json" (
    echo.
    echo =============================================
    echo  IMPORTANT: Copy project files first!
    echo =============================================
    echo.
    echo Copy your project files to: %PROJECT_DIR%
    echo.
    echo EASIEST WAY:
    echo 1. Open the project folder on your local PC
    echo 2. Zip all files into discord-host.zip
    echo 3. In RDP, copy the zip to the server desktop
    echo 4. Extract to: %PROJECT_DIR%
    echo.
    echo AFTER COPYING - Run this script again!
    echo.
    pause
    exit /b
)

echo [Step 3] Installing dependencies...
cd /d "%PROJECT_DIR%"
call npm install

echo [Step 4] Building project...
call npm run build

echo.
echo =============================================
echo  DEPLOYMENT COMPLETE!
echo =============================================
echo.
echo Start the server with:
echo   cd %PROJECT_DIR%
echo   npm start
echo.
echo Site will be at: http://45.137.98.73:3000
echo.
pause
