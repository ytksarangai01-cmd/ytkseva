# YTK Daily Seva — Offline LAN Management System

React (Vite) frontend + PHP API + MariaDB on a single **server PC** (XAMPP). Other PCs on the LAN use a browser only — no install.

## Stack

| Layer | Technology |
|-------|------------|
| Frontend | React, Vite, shadcn/ui |
| API | PHP (XAMPP `htdocs`) |
| Database | MariaDB |
| Access | `http://SERVER_IP/ytkdailyseva/` |

## Quick start (server PC)

1. Follow **[SETUP-XAMPP.md](SETUP-XAMPP.md)** — install XAMPP, import DB, deploy.
2. Login: **Admin** / **Admin@ytk26** (change password after first login).
3. Run through **[TESTING.md](TESTING.md)**.
4. Daily ops: **[OPERATIONS.md](OPERATIONS.md)**.

## Commands

```powershell
npm install          # first time
npm run dev          # dev UI (port 8080, proxies API to XAMPP)
npm run build        # production build
npm run deploy       # build + copy to C:\xampp\htdocs\ytkdailyseva
```

## Project layout

```
database/mariadb_schema.sql   # DB schema (import once)
api/                          # PHP REST API
src/                          # React app
scripts/deploy-to-xampp.ps1   # Deploy to XAMPP
scripts/backup-database.ps1   # mysqldump backup
```

## Status

- Offline LAN architecture: **done**
- Frontend migrated from Supabase: **done**
- Feature testing + sub-user approval: **done**
- **Current phase:** [LAN-SETUP.md](LAN-SETUP.md) (LAN clients) + [OPERATIONS.md](OPERATIONS.md) (backups)
