# Daily backup of ytkdailyseva MariaDB (run on server PC via Task Scheduler)
$ErrorActionPreference = "Stop"

$MysqlBin = "C:\xampp\mysql\bin\mysqldump.exe"
$DbName   = "ytkdailyseva"
$User     = "root"
$Pass     = ""   # set if you configured a MariaDB password

$BackupDir = "C:\xampp\htdocs\ytkdailyseva-backups"
New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null

$Stamp  = Get-Date -Format "yyyy-MM-dd_HHmm"
$OutFile = Join-Path $BackupDir "ytkdailyseva_$Stamp.sql"

if (-not (Test-Path $MysqlBin)) {
    Write-Host "ERROR: mysqldump not found at $MysqlBin" -ForegroundColor Red
    exit 1
}

$argList = @("-u", $User, $DbName, "--result-file=$OutFile")
if ($Pass) { $argList = @("-u", $User, "-p$Pass", $DbName, "--result-file=$OutFile") }

& $MysqlBin @argList
Write-Host "Backup saved: $OutFile" -ForegroundColor Green

# Keep last 30 backups
Get-ChildItem $BackupDir -Filter "ytkdailyseva_*.sql" |
    Sort-Object LastWriteTime -Descending |
    Select-Object -Skip 30 |
    Remove-Item -Force
