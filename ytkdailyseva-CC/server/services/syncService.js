import { pool } from "../db.js";

let ready = false;

export async function ensureSyncReady() {
  if (ready) return;
  await pool.query(
    `CREATE TABLE IF NOT EXISTS sync_revision (
      id TINYINT NOT NULL PRIMARY KEY DEFAULT 1,
      revision BIGINT UNSIGNED NOT NULL DEFAULT 0,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB`
  );
  await pool.query("INSERT IGNORE INTO sync_revision (id, revision) VALUES (1, 0)");
  ready = true;
}

export async function bumpSyncRevision() {
  await ensureSyncReady();
  await pool.query(
    "UPDATE sync_revision SET revision = revision + 1, updated_at = NOW() WHERE id = 1"
  );
}
