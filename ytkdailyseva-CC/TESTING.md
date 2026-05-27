# Feature test checklist (after login)

Work through this on `http://localhost/ytkdailyseva/` as **Admin**.

## Auth & users

- [ ] Log out and log back in
- [ ] Users → create a **user** account
- [ ] Users → create a **sub_user** under that user
- [ ] Toggle login disabled / enabled on a test user
- [ ] Change Admin password (Users → edit Admin)

## Master data (sub-user approval)

- [ ] Log in as **sub_user** → Projects → Add → item shows **pending** badge
- [ ] Log in as parent **user** → Projects → same item visible with ✓ Approve, ✗ Reject, Edit, Delete
- [ ] Approve → log in as sub_user → badge shows **approved**
- [ ] Reject (optional reason) → sub_user sees **rejected** and reason
- [ ] Parent **user** edits sub_user project → reassign to other sub_users only → original sub_user no longer sees it
- [ ] Parent **user** deletes an approved sub_user project
- [ ] Repeat for **Seva Types** and **Sevak Seva**
- [ ] **Admin** sees all pending items and can approve/reject/edit/delete any

## Master data (general)

- [ ] Projects → add, edit, assign users, delete (as admin/user)
- [ ] Seva Types → same

## Entries

- [ ] Entries → new entry with tasks, hours, project
- [ ] Pin / unpin entry
- [ ] Edit entry, delete entry
- [ ] Export Excel
- [ ] Import Excel (small sample)

## Attendance

- [ ] Punch in → start break → end break → punch out
- [ ] History tab shows today's record

## Dashboard

- [ ] Charts load with entry data
- [ ] Filters work (person, project, date range)

## LAN (second PC or phone on Wi‑Fi)

- [ ] Open `http://SERVER_IP/ytkdailyseva/`
- [ ] Login as different user on two browsers simultaneously

Mark any failure — note the page and error message.
