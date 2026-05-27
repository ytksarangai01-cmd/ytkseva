# Phase B — LAN access (other PCs on Wi‑Fi)

Your server PC’s current LAN IP (may change after reboot unless you set a DHCP reservation):

**`http://10.116.1.59/ytkdailyseva/`**

---

## One-time setup (server PC)

### 1. Deploy latest app

```powershell
cd "C:\Users\YTK Admin\Desktop\New\ytkdailyseva-CC"
npm run deploy
```

### 1b. If you see "Internal Server Error" (500)

Usually a bad `.htaccess`. Redeploy fixes it:

```powershell
npm run deploy
```

Or delete `C:\xampp\htdocs\ytkdailyseva\.htaccess` and refresh.

### 2. Allow LAN through firewall

Right-click **PowerShell → Run as administrator**, then:

```powershell
cd "C:\Users\YTK Admin\Desktop\New\ytkdailyseva-CC"
powershell -ExecutionPolicy Bypass -File scripts\setup-lan.ps1
```

### 3. Keep a stable IP (recommended)

On your router admin page:

- Find this PC’s MAC address (`ipconfig /all` → Physical Address for **Ethernet**)
- Add **DHCP reservation** → always assign e.g. `10.116.1.59`

### 4. XAMPP always running

- XAMPP Control Panel → **Apache** and **MySQL** → Start
- Optional: check **Svc** column to install as Windows services (starts on boot)

---

## Test from another device

1. Connect phone or second PC to the **same Wi‑Fi/LAN** as the server.
2. Open browser: `http://10.116.1.59/ytkdailyseva/`
3. Log in as a **user** on device 1 and **sub_user** on device 2.
4. Confirm both can use Entries, Projects, etc.

If it does not load:

| Check | Action |
|-------|--------|
| Wrong IP | On server: `ipconfig` → use **Ethernet** IPv4 |
| Firewall | Re-run `setup-lan.ps1` as Administrator |
| Apache stopped | XAMPP → Start Apache |
| Different network | Guest Wi‑Fi often blocks device-to-device access |

---

## Phase C — Daily backups

Run **once** as Administrator:

```powershell
cd "C:\Users\YTK Admin\Desktop\New\ytkdailyseva-CC"
powershell -ExecutionPolicy Bypass -File scripts\setup-backup-task.ps1
```

Manual test:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\backup-database.ps1
```

Backups: `C:\xampp\htdocs\ytkdailyseva-backups\`

See **[OPERATIONS.md](OPERATIONS.md)** for restore steps.

---

## After any code change

```powershell
npm run deploy
```

All LAN clients: **refresh browser** (Ctrl+F5). No reinstall on other PCs.
