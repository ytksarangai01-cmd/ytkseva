import { Router } from "express";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { pool } from "../db.js";
import { config } from "../config.js";
import { createSessionToken, requireUser } from "../middleware/auth.js";
import { fail, ok } from "../utils/http.js";

const router = Router();

function usernameToEmail(username) {
  return `${username.toLowerCase().replace(/[^a-z0-9_.-]/g, "")}@ytk.local`;
}

router.post("/login.php", async (req, res, next) => {
  try {
    const username = String(req.body?.username || "").trim();
    const password = String(req.body?.password || "");
    if (!username || !password) return fail(res, "Username and password required");

    const email = usernameToEmail(username);
    const [rows] = await pool.query(
      `SELECT id, email, password_hash, username, display_name, parent_user_id, login_enabled
       FROM profiles
       WHERE email = ? OR username = ?
       LIMIT 1`,
      [email, username]
    );
    const profile = rows[0];
    if (!profile || !profile.login_enabled) return fail(res, "Invalid credentials", 401);

    const passOk = await bcrypt.compare(password, profile.password_hash);
    if (!passOk) return fail(res, "Invalid credentials", 401);

    const token = createSessionToken();
    const sessionId = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + config.sessionTtlSeconds * 1000);
    await pool.query(
      "INSERT INTO sessions (id, user_id, token, expires_at) VALUES (?, ?, ?, ?)",
      [sessionId, profile.id, token, expiresAt]
    );

    const [roleRows] = await pool.query("SELECT role FROM user_roles WHERE user_id = ?", [profile.id]);
    const roles = roleRows.map((r) => r.role);

    res.cookie("ytk_session", token, {
      httpOnly: true,
      sameSite: "lax",
      secure: false,
      maxAge: config.sessionTtlSeconds * 1000,
      path: `${config.appBasePath}/`,
    });

    return ok(res, {
      ok: true,
      token,
      user: { id: profile.id, email: profile.email },
      profile: {
        id: profile.id,
        username: profile.username,
        display_name: profile.display_name,
        parent_user_id: profile.parent_user_id,
        login_enabled: profile.login_enabled,
      },
      roles,
    });
  } catch (err) {
    next(err);
  }
});

router.post("/logout.php", requireUser, async (req, res, next) => {
  try {
    await pool.query("DELETE FROM sessions WHERE token = ?", [req.auth.token]);
    res.clearCookie("ytk_session", { path: `${config.appBasePath}/` });
    return ok(res, { ok: true });
  } catch (err) {
    next(err);
  }
});

router.get("/me.php", requireUser, async (req, res) => {
  return ok(res, {
    ok: true,
    user: { id: req.auth.id, email: req.auth.email },
    profile: {
      id: req.auth.id,
      username: req.auth.username,
      display_name: req.auth.display_name,
      parent_user_id: req.auth.parent_user_id,
      login_enabled: true,
      employee_id: req.auth.employee_id,
      department: req.auth.department,
      pc_number: req.auth.pc_number,
    },
    roles: req.auth.roles,
  });
});

export default router;
