# CampusLoop — serve the prototype over HTTP so phones on the same Wi-Fi can open it.
#
#   Right-click -> Run with PowerShell, or:
#     powershell -ExecutionPolicy Bypass -File serve.ps1
#
# Then open the printed address on the phone. Ctrl+C stops the server.

param(
    [int] $Port = 8000
)

$ErrorActionPreference = 'Stop'

$Root = Join-Path $PSScriptRoot 'prototype'
if (-not (Test-Path (Join-Path $Root 'index.html'))) {
    Write-Host "index.html not found under $Root" -ForegroundColor Red
    exit 1
}

# Prefer the bundled runtime; fall back to whatever python is on PATH.
$python = 'C:\Users\16976\.dsh\dsh-runtimes\dsh-plugin-desktop-primary-runtime\dependencies\python\python.exe'
if (-not (Test-Path $python)) {
    $cmd = Get-Command python -ErrorAction SilentlyContinue
    if (-not $cmd) { Write-Host 'No python found. Install Python or edit $python in this file.' -ForegroundColor Red; exit 1 }
    $python = $cmd.Source
}

$busy = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
if ($busy) {
    Write-Host ''
    Write-Host "  Port $Port is already in use." -ForegroundColor Yellow
    Write-Host "  If CampusLoop is already running, just open http://localhost:$Port/" -ForegroundColor Cyan
    Write-Host "  Otherwise stop that process (pid $($busy.OwningProcess -join ',')), or run: .\serve.ps1 -Port 8001" -ForegroundColor DarkGray
    Write-Host ''
    exit 1
}

# Every non-loopback IPv4 this machine has, so the user can pick the right one.
$ips = Get-NetIPAddress -AddressFamily IPv4 |
    Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } |
    Select-Object -ExpandProperty IPAddress

Write-Host ''
Write-Host '  CampusLoop prototype' -ForegroundColor Green
Write-Host "  served from  $Root"
Write-Host ''
Write-Host "  this computer   http://localhost:$Port/" -ForegroundColor Cyan
foreach ($ip in $ips) {
    Write-Host "  other computer  http://${ip}:$Port/" -ForegroundColor Cyan
}
Write-Host ''
Write-Host '  Same Wi-Fi, no VPN. Ctrl+C to stop.' -ForegroundColor DarkGray
Write-Host "  shared data     $(Join-Path $PSScriptRoot 'data.json')" -ForegroundColor DarkGray
Write-Host '                  every browser on this address sees the same listings.' -ForegroundColor DarkGray
if (-not (Test-Path (Join-Path $PSScriptRoot 'mail.config.json'))) {
    Write-Host '  No mail.config.json: sign-in codes are shown on the page.' -ForegroundColor DarkGray
}
Write-Host ''

& $python (Join-Path $PSScriptRoot 'server.py') $Port
