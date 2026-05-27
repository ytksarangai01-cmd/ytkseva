# Configure Windows Firewall for LAN access to YTK Daily Seva (run as Administrator)
$ErrorActionPreference = "Stop"

$RuleName = "YTK Daily Seva (Apache HTTP 80)"

$ip = (Get-NetIPConfiguration -ErrorAction SilentlyContinue |
    Where-Object {
        $_.IPv4DefaultGateway -and
        $_.NetAdapter.Status -eq "Up" -and
        $_.InterfaceAlias -notmatch "vEthernet|Virtual|Loopback"
    } |
    Select-Object -First 1 -ExpandProperty IPv4Address).IPAddress

Write-Host ""
Write-Host "=== YTK Daily Seva — LAN setup ===" -ForegroundColor Cyan
Write-Host ""

# Firewall rule (requires Administrator)
$existing = Get-NetFirewallRule -DisplayName $RuleName -ErrorAction SilentlyContinue
if ($existing) {
    Write-Host "Firewall rule already exists: $RuleName" -ForegroundColor Yellow
} else {
    try {
        New-NetFirewallRule -DisplayName $RuleName -Direction Inbound -Action Allow -Protocol TCP -LocalPort 80 -Profile Private |
            Out-Null
        Write-Host "Firewall: allowed inbound TCP 80 on Private network." -ForegroundColor Green
    } catch {
        Write-Host "Could not add firewall rule (run PowerShell as Administrator):" -ForegroundColor Red
        Write-Host $_.Exception.Message
        Write-Host ""
        Write-Host "Manual: Windows Security -> Firewall -> Allow an app -> Apache HTTP Server (Private)" -ForegroundColor Yellow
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
Write-Host "  1. XAMPP: Apache + MySQL Running"
Write-Host "  2. Router: DHCP reservation for this PC (keeps same IP after reboot)"
Write-Host "  3. Other PC/phone: same Wi-Fi, open URL above"
Write-Host "  4. Login as different users on two devices at once"
Write-Host ""

# Quick local API test
try {
    $health = Invoke-WebRequest -Uri "http://localhost/ytkdailyseva/api/health.php" -UseBasicParsing -TimeoutSec 5
    if ($health.StatusCode -eq 200) {
        Write-Host "Local API: OK ($($health.Content.Trim()))" -ForegroundColor Green
    }
} catch {
    Write-Host "Local API: FAILED — start Apache in XAMPP and run: npm run deploy" -ForegroundColor Red
}

Write-Host ""
