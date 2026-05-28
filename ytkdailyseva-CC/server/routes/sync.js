import { Router } from "express";
import { requireUser } from "../middleware/auth.js";
import { pool } from "../db.js";
import { ok } from "../utils/http.js";
import { ensureSyncReady } from "../services/syncService.js";

const router = Router();

router.get("/sync.php", requireUser, async (_req, res, next) => {
  try {
    await ensureSyncReady();
    const [rows] = await pool.query(
      "SELECT revision, updated_at FROM sync_revision WHERE id = 1 LIMIT 1"
    );
    const row = rows[0] || { revision: 0, updated_at: null };
    return ok(res, {
      ok: true,
      revision: Number(row.revision || 0),
      updated_at: row.updated_at,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
