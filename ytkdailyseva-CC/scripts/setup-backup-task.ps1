# Register daily database backup in Windows Task Scheduler (run as Administrator)
$ErrorActionPreference = "Stop"

$ProjectRoot = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$BackupScript = Join-Path $ProjectRoot "scripts\backup-database.ps1"
$TaskName = "YTK Daily Seva DB Backup"

if (-not (Test-Path $BackupScript)) {
    Write-Host "ERROR: Backup script not found: $BackupScript" -ForegroundColor Red
    exit 1
}

$action = New-ScheduledTaskAction -Execute "powershell.exe" `
    -Argument "-ExecutionPolicy Bypass -File `"$BackupScript`""

$trigger = New-ScheduledTaskTrigger -Daily -At "02:00"

$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -DontStopOnIdleEnd

Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Settings $settings -Force |
    Out-Null

Write-Host "Scheduled task created: $TaskName" -ForegroundColor Green
Write-Host "Runs daily at 2:00 AM"
Write-Host "Backups: C:\xampp\htdocs\ytkdailyseva-backups\"
Write-Host ""
Write-Host "Test now:" -ForegroundColor Cyan
Write-Host "  powershell -ExecutionPolicy Bypass -File `"$BackupScript`""
