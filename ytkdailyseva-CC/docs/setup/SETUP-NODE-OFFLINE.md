# Node Offline Setup and Migration Status

This project now includes a Node backend scaffold to replace XAMPP/PHP while keeping the same URL style:

- `http://SERVER_IP/ytkdailyseva/`
- API base: `/ytkdailyseva/api`

## Final goal

- Replace XAMPP/PHP runtime with Node + MariaDB while keeping:
  - URL style: `http://SERVER_IP/ytkdailyseva/`
  - all existing features and role behavior
  - 100% offline LAN operation (server PC + browser-only client PCs)

## Migration phase tracker

- [x] **Phase 1: Node foundation scaffold**
  - [x] Node server boot + base path `/ytkdailyseva`
  - [x] Static frontend hosting from `dist/`
  - [x] MariaDB pool and healthcheck
  - [x] Environment-based config
  - [x] Auth route structure (`login/logout/me`) scaffold
  - [x] Sync route scaffold
  - [x] Initial docs for offline Node setup
- [ ] **Phase 2: API parity (read path)**
  - [x] Port permission-aware `query.php` behavior (initial parity)
  - [x] Match table visibility rules by role (admin/user/sub_user) (initial parity)
  - [x] Match response formatting and date shaping
  - [ ] Validate every read scenario against legacy PHP results
- [ ] **Phase 3: API parity (write path)**
  - [x] Port `mutate.php` insert/update/delete parity (initial)
  - [x] Port sync revision bump behavior
  - [ ] Port full approval/admin edge-case parity
- [ ] **Phase 4: Admin parity**
  - [x] `create-user`, `update-user`, `delete-user`, `set-login`, `seed-admin` (initial parity)
  - [ ] Validate admin workflows against legacy behavior checklist
- [ ] **Phase 5: Deployment and operations parity**
  - [ ] Service mode startup on server boot
  - [ ] Backup/restore scripts for offline ops
  - [ ] Cutover checklist and rollback notes

## 1) Configure environment

Copy `.env.example` to `.env` and set:

- `PORT=80` (to preserve URL without explicit port)
- `BIND_HOST=0.0.0.0` (required for LAN clients; do not use `127.0.0.1`)
- `APP_BASE_PATH=/ytkdailyseva`
- `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`

## 2) Build frontend

```powershell
npm run build
```

## 3) Start Node backend

```powershell
npm run start:node
```

For development auto-restart:

```powershell
npm run dev:node
```

## 4) Smoke test

Open:

- `http://localhost/ytkdailyseva/api/health.php`

Expected:

- `ok: true`
- `database: connected`

## 5) LAN connectivity hardening (server PC)

Run as Administrator:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\setup-lan-node.ps1
```

This pre-creates Windows firewall allowance for Node HTTP traffic and prints the LAN URL.

## Notes and precautions

- This is an incremental migration branch on `test1`.
- Keep existing XAMPP deployment as rollback until all API parity endpoints are ported and tested.
- Do not cut features; migration target is behavior parity first, cleanup later.
- Node app must run with `PORT=80` to keep URL as `http://SERVER_IP/ytkdailyseva/`.
- Ensure router DHCP reservation so server IP does not change.

## Common other-PC connectivity issues (prevented in advance)

- **Windows firewall blocks Node traffic**  
  Use `scripts/setup-lan-node.ps1` as Administrator.
- **Server binds only localhost**  
  Node listener is bound to `0.0.0.0` for LAN access.
- **Wrong base path or broken refresh on client**  
  App is mounted at `/ytkdailyseva` with SPA fallback.
- **Database reachable locally but not service-ready**  
  Health endpoint checks DB connectivity before client usage.
- **IP changes after reboot**  
  Keep DHCP reservation/static LAN IP on router.
