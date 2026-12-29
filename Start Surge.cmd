@echo off
setlocal
cd /d "%~dp0"
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 24 ? 0 : 1)" >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 24 or newer from https://nodejs.org/ and open this file again.
  pause
  exit /b 1
)
if not exist "node_modules\vite\package.json" (
  echo Installing Surge dependencies for the first launch...
  call npm.cmd ci --no-audit --no-fund
  if errorlevel 1 goto failed
)
call npm.cmd run showcase -- --open
if not errorlevel 1 exit /b 0
:failed
echo Surge could not start. See the error above.
pause
exit /b 1
