# Lumenova: start backend and frontend on this computer (Windows PowerShell).
# Usage: right-click > Run with PowerShell, or:  powershell -ExecutionPolicy Bypass -File .\start.ps1
# Needs Python 3.12+ and Node 22+. Keys are asked for here and kept only in this session.
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

$rf = Read-Host "Roboflow API key (Enter to skip)"
$gm = Read-Host "Gemini API key (Enter to skip)"

Write-Host "Setting up backend..." -ForegroundColor Cyan
Push-Location backend
if (-not (Test-Path .venv)) { python -m venv .venv }
.\.venv\Scripts\python.exe -m pip install -q -r requirements.txt
Pop-Location

Write-Host "Setting up frontend..." -ForegroundColor Cyan
if (-not (Test-Path node_modules)) { npm install --no-audit --no-fund }

$backendCmd = "`$env:ROBOFLOW_API_KEY='$rf'; `$env:GEMINI_API_KEY='$gm'; `$env:CORS_ORIGINS='http://localhost:5173'; " +
  "Set-Location '$PSScriptRoot\backend'; .\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8000"
Start-Process powershell -ArgumentList "-NoExit", "-Command", $backendCmd
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$PSScriptRoot'; npm run dev"

Start-Sleep -Seconds 8
Start-Process "http://localhost:5173"
Write-Host "Lumenova is running at http://localhost:5173 (close the two windows to stop)." -ForegroundColor Green
