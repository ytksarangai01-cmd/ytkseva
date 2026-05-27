# XAMPP setup — YTK Daily Seva (exact paths for your PC)

Use these paths on your machine:

| What | Path |
|------|------|
| Project (source code) | `C:\Users\YTK Admin\Desktop\New\ytkdailyseva-CC` |
| XAMPP (default install) | `C:\xampp` |
| Website folder (Apache) | `C:\xampp\htdocs\ytkdailyseva` |
| MariaDB database name | `ytkdailyseva` |
| Browser URL (this PC) | `http://localhost/ytkdailyseva/` |
| Browser URL (other LAN PCs) | `http://YOUR_IP/ytkdailyseva/` |

---

## Part A — Install and start XAMPP (one time)

### Step 1: Run the XAMPP installer

1. Open the XAMPP installer you downloaded.
2. Install to **`C:\xampp`** (keep default if offered).
3. Finish the installer.

### Step 2: Open XAMPP Control Panel

1. Start Menu → **XAMPP Control Panel** (or run `C:\xampp\xampp-control.exe`).
2. Click **Start** next to **Apache**.
3. Click **Start** next to **MySQL**.
4. Both should show green **Running**.

If Apache fails (port 80 in use):

- Click **Config** next to Apache → **httpd.conf**
- Find `Listen 80` and change to `Listen 8080`
- Save, restart Apache
- Then use `http://localhost:8080/ytkdailyseva/` instead of port 80

---

## Part B — Create the database

### Step 3: Open phpMyAdmin

1. In XAMPP Control Panel, click **Admin** next to **MySQL**  
   **OR** open browser: `http://localhost/phpmyadmin`

### Step 4: Import the schema

1. In phpMyAdmin left sidebar, click **New** (optional — script also creates DB).
2. Click tab **Import**.
3. Click **Choose File**.
4. Select:  
   `C:\Users\YTK Admin\Desktop\New\ytkdailyseva-CC\database\mariadb_schema.sql`
5. Scroll down → click **Import**.
6. You should see success. Left sidebar should show database **`ytkdailyseva`** with tables (`profiles`, `entries`, `attendance`, etc.).

---

## Part C — Copy app files to htdocs

### Step 5: Create the website folder

1. Open File Explorer.
2. Go to `C:\xampp\htdocs\`
3. Create folder: **`ytkdailyseva`**  
   Full path: `C:\xampp\htdocs\ytkdailyseva`

### Step 6: Copy the API folder

Copy **the entire folder**:

- **From:** `C:\Users\YTK Admin\Desktop\New\ytkdailyseva-CC\api`  
- **To:** `C:\xampp\htdocs\ytkdailyseva\api`

Result must look like:

```
C:\xampp\htdocs\ytkdailyseva\api\
  auth\login.php
  health.php
  config.php
  ...
```

### Step 7: Check API config

1. Open `C:\xampp\htdocs\ytkdailyseva\api\config.php` in Notepad.
2. Default is fine for XAMPP:

```php
'user' => 'root',
'pass' => '',   // empty password
'name' => 'ytkdailyseva',
```

3. If you set a MariaDB root password in XAMPP, put it in `'pass'`.

### Step 8: Test API in browser

Open:

`http://localhost/ytkdailyseva/api/health.php`

Expected JSON:

```json
{"ok":true,"service":"ytkdailyseva-api","database":"connected",...}
```

If you see **database connection failed**:

- MySQL not running in XAMPP, or
- Schema not imported, or
- Wrong password in `config.php`

### Step 9: Seed the Admin user (once)

**Option A — Browser console** (on any page, F12 → Console):

```javascript
fetch('/ytkdailyseva/api/seed-admin.php', { method: 'POST' })
  .then(r => r.json())
  .then(console.log);
```

**Option B — PowerShell:**

```powershell
Invoke-WebRequest -Uri "http://localhost/ytkdailyseva/api/seed-admin.php" -Method POST | Select-Object -Expand Content
```

Expected: `"message":"Admin seeded"` or `"Admin already exists"`.

**Default login:**

| Username | Password |
|----------|----------|
| Admin | Admin@ytk26 |

---

## Part D — Build and copy the React app

Run on the project folder (PowerShell):

```powershell
cd "C:\Users\YTK Admin\Desktop\New\ytkdailyseva-CC"
npm install
npm run build
```

Copy build output:

- **From:** `C:\Users\YTK Admin\Desktop\New\ytkdailyseva-CC\dist\` (all files inside)  
- **To:** `C:\xampp\htdocs\ytkdailyseva\`

You should have:

```
C:\xampp\htdocs\ytkdailyseva\
  index.html
  api\
  (other dist files if any)
```

**Or run the deploy script** (after build):

```powershell
cd "C:\Users\YTK Admin\Desktop\New\ytkdailyseva-CC"
.\scripts\deploy-to-xampp.ps1
```

### Step 10: Open the app

`http://localhost/ytkdailyseva/`

Log in with **Admin** / **Admin@ytk26**.

---

## Part E — LAN access (other computers)

### Step 11: Find server IP

On the server PC, PowerShell:

```powershell
ipconfig
```

Note **IPv4 Address**, e.g. `192.168.1.10`.

### Step 12: Windows Firewall

1. Windows Security → Firewall → **Allow an app**
2. Allow **Apache HTTP Server** on **Private** networks  
   **OR** run PowerShell as Administrator:

```powershell
netsh advfirewall firewall add rule name="XAMPP Apache" dir=in action=allow protocol=TCP localport=80
```

### Step 13: Other PCs on LAN

Browser:

`http://192.168.1.10/ytkdailyseva/`  
(replace with your IPv4)

No install needed on client PCs — only a browser.

---

## Quick troubleshooting

| Problem | Fix |
|---------|-----|
| Blank page | Check `index.html` exists in `htdocs\ytkdailyseva` |
| 404 on API | API must be at `htdocs\ytkdailyseva\api\` |
| Login fails | Run seed-admin again; check `profiles` table in phpMyAdmin |
| CORS / network error | Use same URL host for app and API (`/ytkdailyseva/api`) |
| Apache won't start | Port 80 busy — use port 8080 (see Step 2) |

---

## After setup (daily use)

1. XAMPP Control Panel → Start **Apache** + **MySQL** (can leave running 24/7).
2. Users open `http://SERVER_IP/ytkdailyseva/`.
3. After code changes: `npm run build` → copy `dist` to `htdocs\ytkdailyseva` again (API only if PHP changed).
