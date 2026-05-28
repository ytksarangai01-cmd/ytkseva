$ErrorActionPreference = "Stop"

$RuleName = "YTK Daily Seva (Node HTTP 80)"
$Port = 80

$ip = (Get-NetIPConfiguration -ErrorAction SilentlyContinue |
    Where-Object {
        $_.IPv4DefaultGateway -and
        $_.NetAdapter.Status -eq "Up" -and
        $_.InterfaceAlias -notmatch "vEthernet|Virtual|Loopback"
    } |
    Select-Object -First 1 -ExpandProperty IPv4Address).IPAddress

Write-Host ""
Write-Host "=== YTK Daily Seva Node LAN setup ===" -ForegroundColor Cyan
Write-Host ""

$existing = Get-NetFirewallRule -DisplayName $RuleName -ErrorAction SilentlyContinue
if ($existing) {
    Write-Host "Firewall rule already exists: $RuleName" -ForegroundColor Yellow
} else {
    try {
        New-NetFirewallRule -DisplayName $RuleName -Direction Inbound -Action Allow -Protocol TCP -LocalPort $Port -Profile Private |
            Out-Null
        Write-Host "Firewall: allowed inbound TCP $Port on Private network." -ForegroundColor Green
    } catch {
        Write-Host "Could not add firewall rule (run PowerShell as Administrator):" -ForegroundColor Red
        Write-Host $_.Exception.Message
    }
}

if (-not $ip) {
    Write-Host "Could not detect LAN IP. Run: ipconfig" -ForegroundColor Yellow
} else {
    Write-Host ""
    Write-Host "Server LAN URL (share with other PCs on same Wi-Fi/LAN):" -ForegroundColor Green
    Write-Host "  http://$ip/ytkdailyseva/" -ForegroundColor White
    Write-Host ""
    Write-Host "API health check:" -ForegroundColor Green
    Write-Host "  http://$ip/ytkdailyseva/api/health.php" -ForegroundColor White
}

Write-Host ""
Write-Host "Checklist:" -ForegroundColor Cyan
Write-Host "  1. MariaDB running and reachable by Node config"
Write-Host "  2. Node app running (npm run start:node)"
Write-Host "  3. This server has static LAN IP / DHCP reservation"
Write-Host "  4. Clients are on same LAN subnet"
Write-Host ""

try {
    $health = Invoke-WebRequest -Uri "http://localhost/ytkdailyseva/api/health.php" -UseBasicParsing -TimeoutSec 5
    if ($health.StatusCode -eq 200) {
        Write-Host "Local API: OK ($($health.Content.Trim()))" -ForegroundColor Green
    }
} catch {
    Write-Host "Local API: FAILED — check Node process and DB config (.env)" -ForegroundColor Red
}

Write-Host ""
