# Run every browser suite and both Python suites, one after another, and
# print a single PASS/FAIL line per file. Any suite that exits non-zero is
# reported but does not stop the run: one broken screen should not hide the
# state of the other sixteen.
param(
    [switch] $SkipBrowser
)

$ErrorActionPreference = 'Continue'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Split-Path -Parent $here
# Override with $env:NODE_EXE / $env:PY_EXE when node or python is not on PATH.
$node = if ($env:NODE_EXE) { $env:NODE_EXE } else { 'node' }
$py = if ($env:PY_EXE) { $env:PY_EXE } else { 'python' }

$browser = @(
    'test_routes.js', 'test_wiring.js', 'test_migration.js', 'test_orders.js',
    'test_chat_ui.js', 'test_delete.js', 'test_nav.js', 'test_photo_upload.js',
    'test_price.js', 'test_auth.js', 'test_account.js'
)
$againstServer = @('test_google_ui.js', 'test_mail_config.js', 'test_setup_page.js', 'test_sync.js')
$pythonSuites = @('test_google_token.py', 'test_tunnel_guard.py')

$results = @()
function Record($name, $code, $tail) {
    $script:results += [pscustomobject]@{ Suite = $name; Code = $code; Note = $tail }
}

if (-not $SkipBrowser) {
    foreach ($f in $browser) {
        Write-Host "`n=== $f" -ForegroundColor Cyan
        $out = & $node (Join-Path $here $f) 2>&1
        $code = $LASTEXITCODE
        $out | ForEach-Object { Write-Host $_ }
        $tail = ($out | Where-Object { $_ -match 'passed|verified|consistent|safe|FAIL' } | Select-Object -Last 2) -join ' | '
        Record $f $code $tail
    }
    foreach ($f in $againstServer) {
        Write-Host "`n=== $f" -ForegroundColor Cyan
        $out = & $node (Join-Path $here $f) 2>&1
        $code = $LASTEXITCODE
        $out | ForEach-Object { Write-Host $_ }
        $tail = ($out | Where-Object { $_ -match 'passed|verified|consistent|safe|FAIL' } | Select-Object -Last 2) -join ' | '
        Record $f $code $tail
    }
}

foreach ($f in $pythonSuites) {
    Write-Host "`n=== $f" -ForegroundColor Cyan
    $out = & $py (Join-Path $here $f) 2>&1
    $code = $LASTEXITCODE
    $out | ForEach-Object { Write-Host $_ }
    $tail = ($out | Where-Object { $_ -match 'proved|verified|checks|FAIL' } | Select-Object -Last 1) -join ' | '
    Record $f $code $tail
}

Write-Host "`n════════ SUMMARY ════════" -ForegroundColor Yellow
$results | ForEach-Object {
    $mark = if ($_.Code -eq 0) { 'PASS' } else { 'FAIL' }
    $colour = if ($_.Code -eq 0) { 'Green' } else { 'Red' }
    Write-Host ("{0}  {1,-24} {2}" -f $mark, $_.Suite, $_.Note) -ForegroundColor $colour
}
$bad = ($results | Where-Object { $_.Code -ne 0 }).Count
Write-Host ("`n{0} suites, {1} failed" -f $results.Count, $bad) -ForegroundColor $(if ($bad) { 'Red' } else { 'Green' })
exit $bad
