# Database

Import **`mariadb_schema.sql`** once in phpMyAdmin on the server PC.

- Database name: `ytkdailyseva`
- Charset: `utf8mb4`

To reset everything (deletes all data):

1. Drop database `ytkdailyseva` in phpMyAdmin
2. Re-import `mariadb_schema.sql`
3. POST `http://localhost/ytkdailyseva/api/seed-admin.php`
