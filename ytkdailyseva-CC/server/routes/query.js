import { Router } from "express";
import { requireUser } from "../middleware/auth.js";
import { fail, ok } from "../utils/http.js";
import { listRows } from "../services/queryService.js";

const router = Router();

router.get("/query.php", requireUser, async (req, res, next) => {
  try {
    const table = String(req.query.table || "");
    if (!table) return fail(res, "table query param required");

    let eq = req.query.eq;
    if (typeof eq === "string") {
      try {
        eq = JSON.parse(eq);
      } catch {
        eq = undefined;
      }
    }

    const rows = await listRows(table, req.auth.id, {
      ...req.query,
      eq,
    });
    return ok(res, { ok: true, data: rows });
  } catch (err) {
    next(err);
  }
});

export default router;
