# YTK Daily Seva — Offline LAN deployment (server PC)

## What you do on the server PC (parallel checklist)

1. Install **XAMPP** (Apache + MariaDB).
2. Start **Apache** and **MySQL** in XAMPP Control Panel.
3. Open **phpMyAdmin** → Import `database/mariadb_schema.sql`.
4. Copy `api/config.example.php` → `api/config.php` and set DB password if needed.
5. Copy project to htdocs, e.g. `C:\xampp\htdocs\ytkdailyseva\`:
   - `api/` folder → `htdocs/ytkdailyseva/api/`
   - After `npm run build`, copy `dist/*` → `htdocs/ytkdailyseva/`
6. Test API: `http://localhost/ytkdailyseva/api/health.php`
7. Seed admin (once): POST `http://localhost/ytkdailyseva/api/seed-admin.php`
8. LAN clients: `http://YOUR_LAN_IP/ytkdailyseva/` (e.g. `http://192.168.1.10/ytkdailyseva/`)

## Default admin (after seed)

| Field | Value |
|-------|--------|
| Username | `Admin` |
| Password | `Admin@ytk26` |

Change the password after first login once the Users page uses the new API.

## Build frontend

```bash
npm install
npm run build
```

Copy `dist/` contents into `htdocs/ytkdailyseva/`.

## API endpoints

| Purpose | Method | URL |
|---------|--------|-----|
| Health | GET | `/api/health.php` |
| Seed admin | POST | `/api/seed-admin.php` |
| Login | POST | `/api/auth/login.php` |
| Logout | POST | `/api/auth/logout.php` |
| Session | GET | `/api/auth/me.php` |
| Read table | GET | `/api/query.php?table=entries&order=entry_date&order_dir=desc` |
| Insert | POST | `/api/mutate.php` body `{ "table", "data" }` |
| Update | PATCH | `/api/mutate.php` body `{ "table", "id", "data" }` |
| Delete | DELETE | `/api/mutate.php` body `{ "table", "id" }` |
| Create user | POST | `/api/admin/create-user.php` |
| Update user | POST | `/api/admin/update-user.php` |
| Delete user | POST | `/api/admin/delete-user.php` |
| Enable login | POST | `/api/admin/set-login.php` |

## Next step (frontend migration)

Replace `supabase.from()` with `dbSelect` / `dbInsert` from `src/lib/api.ts`, and `AuthContext` with `/api/auth/*`.
