import { Router } from "express";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { pool } from "../db.js";
import { requireAdmin, requireUser } from "../middleware/auth.js";
import { fail, ok } from "../utils/http.js";
import { canManageProfile } from "../services/permissions.js";
import { bumpSyncRevision } from "../services/syncService.js";

const router = Router();

function usernameToEmail(username) {
  return `${username.toLowerCase().replace(/[^a-z0-9_.-]/g, "")}@ytk.local`;
}

router.post("/admin/create-user.php", requireUser, async (req, res, next) => {
  try {
    const username = String(req.body?.username || "").trim();
    const password = String(req.body?.password || "");
    const displayName = String(req.body?.display_name || username).trim();
    const role = String(req.body?.role || "");
    const parentUserId = req.body?.parent_user_id ? String(req.body.parent_user_id) : null;

    if (!username || !password || !role) return fail(res, "Missing fields");
    if (!["user", "sub_user"].includes(role)) return fail(res, "Invalid role");

    const callerRoles = req.auth.roles;
    const isAdminCaller = callerRoles.includes("admin");
    const isUserCaller = callerRoles.includes("user");
    if (!isAdminCaller && !isUserCaller) return fail(res, "Forbidden", 403);
    if (!isAdminCaller && role !== "sub_user") return fail(res, "Only admins can create users", 403);

    const parent = isAdminCaller ? parentUserId : req.auth.id;
    const email = usernameToEmail(username);
    const [dupRows] = await pool.query(
      "SELECT id FROM profiles WHERE email = ? OR username = ? LIMIT 1",
      [email, username]
    );
    if (dupRows.length) return fail(res, "Username already exists");

    const id = crypto.randomUUID();
    const hash = await bcrypt.hash(password, 10);
    await pool.query(
      `INSERT INTO profiles
      (id, email, password_hash, username, display_name, parent_user_id, login_enabled, plaintext_password)
      VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
      [id, email, hash, username, displayName, role === "sub_user" ? parent : null, password]
    );
    await pool.query("INSERT INTO user_roles (id, user_id, role) VALUES (?, ?, ?)", [
      crypto.randomUUID(),
      id,
      role,
    ]);
    await bumpSyncRevision();
    return ok(res, { ok: true, id, email });
  } catch (err) {
    next(err);
  }
});

router.post("/admin/update-user.php", requireUser, requireAdmin, async (req, res, next) => {
  try {
    const targetId = String(req.body?.target_user_id || "");
    if (!targetId) return fail(res, "Missing target_user_id");

    const [rows] = await pool.query("SELECT id FROM profiles WHERE id = ? LIMIT 1", [targetId]);
    if (!rows.length) return fail(res, "User not found", 404);

    const updates = [];
    const params = [];
    if (typeof req.body?.username === "string" && req.body.username.trim()) {
      const clean = req.body.username.trim();
      updates.push("username = ?");
      params.push(clean);
      updates.push("email = ?");
      params.push(usernameToEmail(clean));
    }
    if (typeof req.body?.display_name === "string") {
      updates.push("display_name = ?");
      params.push(req.body.display_name);
    }
    if (typeof req.body?.password === "string" && req.body.password !== "") {
      updates.push("password_hash = ?");
      params.push(await bcrypt.hash(req.body.password, 10));
      updates.push("plaintext_password = ?");
      params.push(req.body.password);
    }

    if (updates.length) {
      await pool.query(`UPDATE profiles SET ${updates.join(", ")} WHERE id = ?`, [...params, targetId]);
      await bumpSyncRevision();
    }
    return ok(res, { ok: true });
  } catch (err) {
    next(err);
  }
});

router.post("/admin/delete-user.php", requireUser, async (req, res, next) => {
  try {
    const targetId = String(req.body?.target_user_id || "");
    if (!targetId) return fail(res, "target_user_id required");

    if (!req.auth.roles.includes("admin")) {
      const can = await canManageProfile(req.auth.id, targetId);
      if (!can) return fail(res, "Forbidden", 403);
    }
    await pool.query("DELETE FROM profiles WHERE id = ?", [targetId]);
    await bumpSyncRevision();
    return ok(res, { ok: true });
  } catch (err) {
    next(err);
  }
});

router.post("/admin/set-login.php", requireUser, async (req, res, next) => {
  try {
    const targetId = String(req.body?.target_user_id || "");
    const enabled = req.body?.enabled;
    if (!targetId || typeof enabled !== "boolean") return fail(res, "Bad request");

    if (!req.auth.roles.includes("admin")) {
      const can = await canManageProfile(req.auth.id, targetId);
      if (!can) return fail(res, "Forbidden", 403);
    }

    await pool.query("UPDATE profiles SET login_enabled = ? WHERE id = ?", [enabled ? 1 : 0, targetId]);
    if (!enabled) {
      await pool.query("DELETE FROM sessions WHERE user_id = ?", [targetId]);
    }
    await bumpSyncRevision();
    return ok(res, { ok: true });
  } catch (err) {
    next(err);
  }
});

router.post("/seed-admin.php", async (req, res, next) => {
  try {
    const ADMIN_EMAIL = "admin@ytk.local";
    const ADMIN_USERNAME = "Admin";
    const ADMIN_PASSWORD = "Admin@ytk26";

    const [adminRows] = await pool.query("SELECT user_id FROM user_roles WHERE role = 'admin' LIMIT 1");
    if (adminRows.length) {
      return ok(res, { ok: true, message: "Admin already exists" });
    }

    const [profileRows] = await pool.query("SELECT id FROM profiles WHERE email = ? LIMIT 1", [ADMIN_EMAIL]);
    let userId = profileRows[0]?.id;
    if (!userId) {
      userId = crypto.randomUUID();
      const hash = await bcrypt.hash(ADMIN_PASSWORD, 10);
      await pool.query(
        `INSERT INTO profiles
        (id, email, password_hash, username, display_name, login_enabled, plaintext_password)
        VALUES (?, ?, ?, ?, ?, 1, ?)`,
        [userId, ADMIN_EMAIL, hash, ADMIN_USERNAME, "Admin", ADMIN_PASSWORD]
      );
    } else {
      await pool.query("UPDATE profiles SET login_enabled = 1 WHERE id = ?", [userId]);
    }

    const [roleRows] = await pool.query(
      "SELECT 1 FROM user_roles WHERE user_id = ? AND role = 'admin' LIMIT 1",
      [userId]
    );
    if (!roleRows.length) {
      await pool.query("INSERT INTO user_roles (id, user_id, role) VALUES (?, ?, 'admin')", [
        crypto.randomUUID(),
        userId,
      ]);
    }
    await bumpSyncRevision();
    return ok(res, { ok: true, message: "Admin seeded", username: ADMIN_USERNAME });
  } catch (err) {
    next(err);
  }
});

export default router;
