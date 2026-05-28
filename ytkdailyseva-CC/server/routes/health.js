import { Router } from "express";
import { healthcheckDb } from "../db.js";
import { ok, fail } from "../utils/http.js";

const router = Router();

router.get("/", async (_req, res, next) => {
  try {
    await healthcheckDb();
    return ok(res, {
      ok: true,
      service: "ytkdailyseva-node-api",
      database: "connected",
      time: new Date().toISOString(),
    });
  } catch (err) {
    return fail(res, "Database connection failed", 500, {
      details: err instanceof Error ? err.message : String(err),
    });
  }
});

export default router;
