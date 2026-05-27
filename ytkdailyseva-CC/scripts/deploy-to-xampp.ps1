# Deploy YTK Daily Seva to XAMPP htdocs
$ErrorActionPreference = "Stop"

$ProjectRoot = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$XamppRoot   = "C:\xampp\htdocs\ytkdailyseva"

Write-Host "Project: $ProjectRoot"
Write-Host "Target:  $XamppRoot"

if (-not (Test-Path "C:\xampp")) {
    Write-Host "ERROR: XAMPP not found at C:\xampp. Install XAMPP first." -ForegroundColor Red
    exit 1
}

New-Item -ItemType Directory -Force -Path $XamppRoot | Out-Null

Write-Host "Copying api/ ..."
Copy-Item -Path "$ProjectRoot\api\*" -Destination "$XamppRoot\api" -Recurse -Force

if (-not (Test-Path "$ProjectRoot\dist\index.html")) {
    Write-Host "Building frontend (npm run build) ..."
    Push-Location $ProjectRoot
    npm run build
    Pop-Location
}

if (-not (Test-Path "$ProjectRoot\dist\index.html")) {
    Write-Host "ERROR: dist/index.html missing. Run: npm run build" -ForegroundColor Red
    exit 1
}

Write-Host "Copying dist/ ..."
Copy-Item -Path "$ProjectRoot\dist\*" -Destination $XamppRoot -Recurse -Force

$lanIp = (Get-NetIPConfiguration -ErrorAction SilentlyContinue |
    Where-Object {
        $_.IPv4DefaultGateway -and
        $_.NetAdapter.Status -eq "Up" -and
        $_.InterfaceAlias -notmatch "vEthernet|Virtual|Loopback"
    } |
    Select-Object -First 1 -ExpandProperty IPv4Address).IPAddress

Write-Host ""
Write-Host "Done. Open: http://localhost/ytkdailyseva/" -ForegroundColor Green
Write-Host "API test: http://localhost/ytkdailyseva/api/health.php"
if ($lanIp) {
    Write-Host "LAN URL:  http://$lanIp/ytkdailyseva/" -ForegroundColor Cyan
}
