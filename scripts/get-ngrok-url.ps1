# Prints the current ngrok public HTTPS URL (run while ngrok is active)
try {
  $tunnels = Invoke-RestMethod -Uri "http://127.0.0.1:4040/api/tunnels" -TimeoutSec 3
  $https = $tunnels.tunnels | Where-Object { $_.proto -eq "https" } | Select-Object -First 1
  if ($https) {
    Write-Host $https.public_url
  } else {
    Write-Host "No HTTPS tunnel found. Start ngrok first: scripts/start-ngrok.ps1" -ForegroundColor Yellow
    exit 1
  }
} catch {
  Write-Host "ngrok not running. Start it: powershell -File scripts/start-ngrok.ps1" -ForegroundColor Yellow
  exit 1
}
