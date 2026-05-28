# Operations — 24/7 server PC

## Daily (automatic)

Schedule `scripts\backup-database.ps1` in Windows Task Scheduler:

1. Task Scheduler → Create Task
2. Trigger: Daily at 2:00 AM
3. Action: Start program  
   `powershell.exe`  
   Arguments: `-ExecutionPolicy Bypass -File "C:\Users\YTK Admin\Desktop\New\ytkdailyseva-CC\scripts\backup-database.ps1"`
4. Run whether user is logged on or not

Backups go to: `C:\xampp\htdocs\ytkdailyseva-backups\`

## After code changes

```powershell
cd "C:\Users\YTK Admin\Desktop\New\ytkdailyseva-CC"
npm run deploy
```

Users refresh the browser — no reinstall on client PCs.

## Server PC checklist

| Task | How |
|------|-----|
| Start services | XAMPP → Apache + MySQL **Running** |
| Static IP (recommended) | Router DHCP reservation for this PC |
| Firewall | Allow Apache (port 80) on Private network |
| LAN URL | `http://SERVER_IP/ytkdailyseva/` |
| Change admin password | Users page → edit Admin (after login) |

## Restore database from backup

1. phpMyAdmin → database `ytkdailyseva` → Import
2. Choose file from `ytkdailyseva-backups\`
3. Or command line:

```powershell
C:\xampp\mysql\bin\mysql.exe -u root ytkdailyseva < "C:\xampp\htdocs\ytkdailyseva-backups\ytkdailyseva_YYYY-MM-DD_HHMM.sql"
```

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| Site down | Start Apache + MySQL in XAMPP |
| Login fails | Re-run seed-admin POST; check `profiles` table |
| Empty data | Re-import `database/mariadb_schema.sql` (destroys data) |
| LAN can't connect | Firewall + correct server IP |
