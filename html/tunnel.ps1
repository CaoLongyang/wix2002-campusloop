# CampusLoop - put the prototype on the internet
#
# Starts the local server, then opens a Cloudflare quick tunnel and prints the
# public https address to share. Both processes keep running in this window;
# pressing Ctrl+C stops both, and the public address dies with it.
#
#   powershell -ExecutionPolicy Bypass -File tunnel.ps1
#
# A quick tunnel needs no Cloudflare account, but its name is random every time
# and Cloudflare gives no uptime promise. That is fine for a demo week, not for
# a submission that must still open next month.

param(
    [int] $Port = 8000
)

$ErrorActionPreference = 'Stop'
$Root = $PSScriptRoot
$Server = Join-Path $Root 'server.py'
$Cloudflared = Join-Path $Root '_tools\cloudflared.exe'

if (-not (Test-Path $Server)) {
    Write-Host "server.py is missing from $Root" -ForegroundColor Red
    exit 1
}
if (-not (Test-Path (Join-Path $Root 'prototype\index.html'))) {
    Write-Host "prototype\index.html is missing - run this from the example_html folder." -ForegroundColor Red
    exit 1
}
if (-not (Test-Path $Cloudflared)) {
    Write-Host "cloudflared.exe is missing from _tools." -ForegroundColor Red
    Write-Host "Download it with:" -ForegroundColor DarkGray
    Write-Host "  https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe" -ForegroundColor DarkGray
    Write-Host "and save it as _tools\cloudflared.exe" -ForegroundColor DarkGray
    exit 1
}

# Prefer the bundled Python, fall back to whatever is on PATH.
$python = $null
$bundled = Join-Path $env:USERPROFILE '.dsh\dsh-runtimes\dsh-plugin-desktop-primary-runtime\dependencies\python\python.exe'
if (Test-Path $bundled) {
    $python = $bundled
} else {
    $found = Get-Command python -ErrorAction SilentlyContinue
    if ($found) { $python = $found.Source }
}
if (-not $python) {
    Write-Host "Python is not installed and not on PATH." -ForegroundColor Red
    exit 1
}

# Refuse to start a second server on a port that is already taken.
$busy = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
if ($busy) {
    Write-Host "Port $Port is already in use. Either that is your server already running" -ForegroundColor Yellow
    Write-Host "(in which case only the tunnel is needed), or pick another port with -Port." -ForegroundColor Yellow
    $busy | Select-Object LocalAddress, LocalPort, OwningProcess | Format-Table -AutoSize
    exit 1
}

Write-Host ""
Write-Host "  Starting CampusLoop on port $Port ..." -ForegroundColor Cyan
$server = Start-Process -FilePath $python -ArgumentList @('server.py', "$Port") `
    -WorkingDirectory $Root -PassThru -WindowStyle Hidden

# Wait for the port to answer before asking Cloudflare for a tunnel.
$ready = $false
for ($i = 0; $i -lt 40; $i++) {
    Start-Sleep -Milliseconds 250
    try {
        $health = Invoke-WebRequest -UseBasicParsing -Uri "http://127.0.0.1:$Port/api/health" -TimeoutSec 3
        if ($health.StatusCode -eq 200) { $ready = $true; break }
    } catch { }
}
if (-not $ready) {
    Write-Host "The server did not answer on port $Port." -ForegroundColor Red
    try { Stop-Process -Id $server.Id -Force } catch { }
    exit 1
}

Write-Host "  Server is up. Opening the tunnel ..." -ForegroundColor Cyan
Write-Host ""

$log = Join-Path $env:TEMP ("campusloop-tunnel-" + (Get-Date -Format 'HHmmss') + ".log")
$tunnel = Start-Process -FilePath $Cloudflared `
    -ArgumentList @('tunnel', '--url', "http://localhost:$Port", '--no-autoupdate') `
    -RedirectStandardError $log -RedirectStandardOutput ($log + '.out') `
    -PassThru -WindowStyle Hidden

# cloudflared prints the address on stderr; wait for it to appear.
$url = $null
for ($i = 0; $i -lt 60; $i++) {
    Start-Sleep -Milliseconds 500
    if (Test-Path $log) {
        $text = Get-Content $log -Raw -ErrorAction SilentlyContinue
        if ($text -match '(https://[a-z0-9-]+\.trycloudflare\.com)') {
            $url = $matches[1]
            break
        }
    }
}
if (-not $url) {
    Write-Host "No public address appeared. The log is at $log" -ForegroundColor Red
    try { Stop-Process -Id $tunnel.Id -Force } catch { }
    try { Stop-Process -Id $server.Id -Force } catch { }
    exit 1
}

Write-Host ""
# The quick-tunnel name is random, so the box has to grow with the address.
$inner = [Math]::Max(62, $url.Length + 2)
$bar = '+' + ('-' * $inner) + '+'
$empty = '|' + (' ' * $inner) + '|'
Write-Host ("  " + $bar) -ForegroundColor Green
Write-Host ("  |" + "  CampusLoop is live at:".PadRight($inner) + "|") -ForegroundColor Green
Write-Host ("  " + $empty) -ForegroundColor Green
Write-Host ("  | " + $url.PadRight($inner - 1) + "|") -ForegroundColor Green
Write-Host ("  " + $empty) -ForegroundColor Green
Write-Host ("  " + $bar) -ForegroundColor Green
Write-Host ""
Write-Host "  Share that address. Anyone with it sees the same listings." -ForegroundColor Gray
Write-Host "  Sign-in codes go to the ntfy topic if one is configured," -ForegroundColor Gray
Write-Host "  otherwise they appear on the login page." -ForegroundColor Gray
Write-Host ""
Write-Host "  The address changes every time you run this, and dies when" -ForegroundColor DarkGray
Write-Host "  you close this window. /setup-mail stays local-only." -ForegroundColor DarkGray
Write-Host ""

try {
    Wait-Process -Id $tunnel.Id
} finally {
    Write-Host "  Stopping ..." -ForegroundColor Yellow
    try { Stop-Process -Id $server.Id -Force } catch { }
    try { Stop-Process -Id $tunnel.Id -Force } catch { }
}
