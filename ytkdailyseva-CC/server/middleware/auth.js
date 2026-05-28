import crypto from "crypto";
import { pool } from "../db.js";
import { config } from "../config.js";
import { fail } from "../utils/http.js";

function getBearerToken(req) {
  const auth = req.get("authorization") || "";
  if (auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  const xToken = req.get("x-ytk-token");
  if (xToken) return xToken.trim();
  if (req.cookies?.ytk_session) return String(req.cookies.ytk_session);
  return null;
}

export async function requireUser(req, res, next) {
  try {
    const token = getBearerToken(req);
    if (!token) return fail(res, "Not authenticated", 401);

    const [rows] = await pool.query(
      `SELECT s.user_id, s.expires_at, p.id, p.email, p.username, p.display_name,
              p.parent_user_id, p.login_enabled, p.employee_id, p.department, p.pc_number
       FROM sessions s
       JOIN profiles p ON p.id = s.user_id
       WHERE s.token = ?
       LIMIT 1`,
      [token]
    );

    const row = rows[0];
    if (!row) return fail(res, "Invalid session", 401);
    if (new Date(row.expires_at).getTime() < Date.now()) {
      await pool.query("DELETE FROM sessions WHERE token = ?", [token]);
      return fail(res, "Session expired", 401);
    }
    if (!row.login_enabled) return fail(res, "Login disabled", 403);

    const [roleRows] = await pool.query("SELECT role FROM user_roles WHERE user_id = ?", [row.id]);
    const roles = roleRows.map((r) => r.role);

    const expiresAt = new Date(Date.now() + config.sessionTtlSeconds * 1000);
    await pool.query("UPDATE sessions SET expires_at = ? WHERE token = ?", [expiresAt, token]);

    req.auth = {
      id: row.id,
      email: row.email,
      username: row.username,
      display_name: row.display_name,
      parent_user_id: row.parent_user_id,
      employee_id: row.employee_id,
      department: row.department,
      pc_number: row.pc_number,
      roles,
      token,
    };
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAdmin(req, res, next) {
  if (!req.auth?.roles?.includes("admin")) return fail(res, "Forbidden: admin only", 403);
  next();
}

export function createSessionToken() {
  return crypto.randomBytes(32).toString("hex");
}
