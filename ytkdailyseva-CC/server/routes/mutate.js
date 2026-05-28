import { Router } from "express";
import { requireUser } from "../middleware/auth.js";
import { fail, ok } from "../utils/http.js";
import { deleteRow, insertRow, updateRow } from "../services/queryService.js";

const router = Router();

router.all("/mutate.php", requireUser, async (req, res, next) => {
  try {
    const method = req.method.toUpperCase();
    const body = req.body || {};
    const table = String(body.table || "");
    if (!table) return fail(res, "table required");

    if (method === "POST") {
      const data = body.data || {};
      if (typeof data !== "object" || Array.isArray(data)) {
        return fail(res, "data must be object");
      }
      if (table === "entries") {
        data.created_by = data.created_by || req.auth.id;
        if (req.auth.roles.includes("admin")) data.creator_role = data.creator_role || "admin";
        else if (req.auth.roles.includes("user")) data.creator_role = data.creator_role || "user";
        else data.creator_role = data.creator_role || "sub_user";
      }
      if (table === "attendance" && !data.breaks) data.breaks = [];
      if (table === "sevak_seva" && !data.assigned_users) data.assigned_users = [];
      const row = await insertRow(table, req.auth.id, data);
      return ok(res, { ok: true, data: row });
    }

    if (method === "PATCH" || method === "PUT") {
      const id = String(body.id || "");
      const data = body.data || {};
      if (!id || typeof data !== "object" || Array.isArray(data)) {
        return fail(res, "id and data required");
      }
      const row = await updateRow(table, req.auth.id, id, data);
      return ok(res, { ok: true, data: row });
    }

    if (method === "DELETE") {
      const id = String(body.id || req.query.id || "");
      if (!id) return fail(res, "id required");
      await deleteRow(table, req.auth.id, id);
      return ok(res, { ok: true });
    }

    return fail(res, "Method not allowed", 405);
  } catch (err) {
    next(err);
  }
});

export default router;
