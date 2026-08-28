# Exposes local API (port 4000) to the internet for Meta/Facebook webhooks.
# 1. Sign up free: https://dashboard.ngrok.com/signup
# 2. Copy authtoken: https://dashboard.ngrok.com/get-started/your-authtoken
# 3. Add to D:\social\.env:  NGROK_AUTHTOKEN=your-token-here
# 4. Run:  powershell -File scripts/start-ngrok.ps1

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$envFile = Join-Path $root ".env"

$token = $env:NGROK_AUTHTOKEN
if (-not $token -and (Test-Path $envFile)) {
  Get-Content $envFile | ForEach-Object {
    if ($_ -match '^\s*NGROK_AUTHTOKEN=(.+)$') { $token = $matches[1].Trim().Trim('"') }
  }
}

if (-not $token) {
  Write-Host ""
  Write-Host "NGROK_AUTHTOKEN not found." -ForegroundColor Yellow
  Write-Host "1. Create free account: https://dashboard.ngrok.com/signup"
  Write-Host "2. Copy token: https://dashboard.ngrok.com/get-started/your-authtoken"
  Write-Host "3. Add to .env:  NGROK_AUTHTOKEN=your-token"
  Write-Host ""
  exit 1
}

$port = $env:API_PORT
if (-not $port -and (Test-Path $envFile)) {
  Get-Content $envFile | ForEach-Object {
    if ($_ -match '^\s*API_PORT=(.+)$') { $port = $matches[1].Trim() }
  }
}
if (-not $port) { $port = "4000" }

Write-Host "Configuring ngrok authtoken..." -ForegroundColor Cyan
& ngrok config add-authtoken $token | Out-Null

Write-Host "Starting tunnel -> http://localhost:$port" -ForegroundColor Green
Write-Host "Dashboard: http://127.0.0.1:4040"
Write-Host ""
Write-Host "After ngrok starts, copy the https URL and paste it in:"
Write-Host "  - Channels page -> Public webhook URL (ngrok)"
Write-Host "  - Meta App VeiTEST -> Webhooks -> Callback URL"
Write-Host ""

& ngrok http $port
