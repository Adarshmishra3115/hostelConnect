@echo off
setlocal enabledelayedexpansion
title HostelConnect LAN Server

echo ==================================================
echo   HOSTELCONNECT - OFFLINE LAN SERVER
echo ==================================================

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js is not installed or not on PATH.
  echo         Install Node.js LTS and try again.
  pause
  exit /b 1
)

if not exist ".env" (
  echo [ERROR] Missing .env file.
  echo         Copy .env.example to .env and set your MySQL credentials.
  pause
  exit /b 1
)

if not exist "backend\node_modules" (
  echo [INFO] Installing backend dependencies...
  call npm install --prefix backend || (echo [ERROR] Backend install failed. & pause & exit /b 1)
)

if not exist "frontend\node_modules" (
  echo [INFO] Installing frontend dependencies...
  call npm install --prefix frontend || (echo [ERROR] Frontend install failed. & pause & exit /b 1)
)

if not exist "frontend\dist\index.html" (
  echo [INFO] Building React frontend for production LAN serving...
  call npm run build --prefix frontend || (echo [ERROR] Frontend build failed. & pause & exit /b 1)
)

set NODE_ENV=production
echo [INFO] Starting HostelConnect server...
echo [INFO] Students connect via the LAN URL printed below.
echo [INFO] Press Ctrl+C to stop the server.
echo.
node backend\server.js
if errorlevel 1 (
  echo.
  echo [ERROR] Server exited with an error. Check MySQL service, .env, and port availability.
  pause
)
