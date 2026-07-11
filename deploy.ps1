# ===== Discord Bot Cloud Host - Deployment Script =====
# شغّل هذا السكربت كـ Administrator على الخادم
# Right-click PowerShell -> Run as Administrator

$ErrorActionPreference = "Stop"

Write-Host "============================================" -ForegroundColor Cyan
Write-Host "  Discord Bot Cloud Host - Auto Deployer" -ForegroundColor Cyan
Write-Host "============================================" -ForegroundColor Cyan
Write-Host ""

# 1. Check if Node.js is installed
Write-Host "[1/5] Checking Node.js installation..." -ForegroundColor Yellow
$nodeExists = Get-Command node -ErrorAction SilentlyContinue
if ($nodeExists) {
    $nodeVersion = node --version
    Write-Host "  Node.js found: $nodeVersion" -ForegroundColor Green
} else {
    Write-Host "  Node.js not found. Installing..." -ForegroundColor Yellow
    
    # Download and install Node.js LTS
    $nodeUrl = "https://nodejs.org/dist/v20.11.0/node-v20.11.0-x64.msi"
    $nodeInstaller = "$env:TEMP\node-installer.msi"
    
    Write-Host "  Downloading Node.js v20.11.0 LTS..."
    Invoke-WebRequest -Uri $nodeUrl -OutFile $nodeInstaller -UseBasicParsing
    
    Write-Host "  Installing Node.js (this may take a minute)..."
    Start-Process msiexec.exe -Wait -ArgumentList "/i `"$nodeInstaller`" /quiet /norestart"
    
    # Refresh PATH
    $env:Path = [System.Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path", "User")
    
    Remove-Item $nodeInstaller -Force
    Write-Host "  Node.js installed successfully!" -ForegroundColor Green
}

# 2. Create project directory
Write-Host "[2/5] Setting up project directory..." -ForegroundColor Yellow
$projectDir = "C:\DiscordBotHost"
if (-not (Test-Path $projectDir)) {
    New-Item -ItemType Directory -Path $projectDir -Force | Out-Null
}
Write-Host "  Project directory: $projectDir" -ForegroundColor Green

# 3. Check if project files exist locally or need copying
Write-Host "[3/5] Checking project files..." -ForegroundColor Yellow

# Check if files are already in place
if (-not (Test-Path "$projectDir\package.json")) {
    Write-Host "  Project files not found in $projectDir" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "  IMPORTANT: You need to copy the project files to: $projectDir" -ForegroundColor Red
    Write-Host ""
    Write-Host "  To copy via RDP:" -ForegroundColor White
    Write-Host "  1. When connecting to RDP, click 'Show Options'" -ForegroundColor White
    Write-Host "  2. Go to 'Local Resources' tab" -ForegroundColor White
    Write-Host "  3. Under 'Local devices and resources', click 'More'" -ForegroundColor White
    Write-Host "  4. Check 'Drives' and expand to select your C: drive" -ForegroundColor White
    Write-Host "  5. After connecting, open File Explorer on the server" -ForegroundColor White
    Write-Host "  6. Navigate to your C: drive (redirected) -> Users -> MBM -> Desktop -> استضافه" -ForegroundColor White
    Write-Host "  7. Copy all files to: $projectDir" -ForegroundColor White
    Write-Host ""
    Write-Host "  After copying files, run this script again!" -ForegroundColor Yellow
    Read-Host "  Press Enter to exit"
    exit 0
} else {
    Write-Host "  Project files found!" -ForegroundColor Green
}

# 4. Install npm dependencies
Write-Host "[4/5] Installing npm dependencies..." -ForegroundColor Yellow
Set-Location $projectDir
npm install
if ($LASTEXITCODE -ne 0) {
    Write-Host "  npm install failed!" -ForegroundColor Red
    Read-Host "  Press Enter to exit"
    exit 1
}
Write-Host "  Dependencies installed!" -ForegroundColor Green

# 5. Build and start
Write-Host "[5/5] Building project..." -ForegroundColor Yellow
npm run build
if ($LASTEXITCODE -ne 0) {
    Write-Host "  Build failed!" -ForegroundColor Red
    Read-Host "  Press Enter to exit"
    exit 1
}
Write-Host "  Build successful!" -ForegroundColor Green

Write-Host ""
Write-Host "============================================" -ForegroundColor Green
Write-Host "  Deployment Complete!" -ForegroundColor Green
Write-Host "============================================" -ForegroundColor Green
Write-Host ""
Write-Host "To start the server, run:" -ForegroundColor Cyan
Write-Host "  cd $projectDir" -ForegroundColor White
Write-Host "  npm start" -ForegroundColor White
Write-Host ""
Write-Host "The site will be available at:" -ForegroundColor Cyan
Write-Host "  http://45.137.98.73:3000" -ForegroundColor White
Write-Host ""
Write-Host "To run as a background service, use:" -ForegroundColor Cyan
Write-Host "  npx pm2 start dist/server.cjs --name discord-bot-host" -ForegroundColor White
Write-Host ""

Read-Host "Press Enter to exit"
