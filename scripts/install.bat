@echo off
echo 🚀 Installing Page Agent Script Runner...
echo.

REM Check if Node.js is installed
where node >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo ❌ Node.js is not installed. Please install it first:
    echo    https://nodejs.org/
    exit /b 1
)

echo ✅ Node.js version:
node --version
echo.

REM Install Playwright
echo 📦 Installing Playwright...
call npm install playwright

echo.
echo ✅ Installation complete!
echo.
echo 🎯 Usage:
echo    node scripts/run-script.js ^<script-path^>
echo.
echo    Example:
echo    node scripts/run-script.js my-script.spec.ts
echo    node scripts/run-script.js my-script.spec.ts --headless
echo.
pause
