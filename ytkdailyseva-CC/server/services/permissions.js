import { pool } from "../db.js";

export async function rolesFor(userId) {
  const [rows] = await pool.query("SELECT role FROM user_roles WHERE user_id = ?", [userId]);
  return rows.map((r) => r.role);
}

export async function isAdmin(userId) {
  const roles = await rolesFor(userId);
  return roles.includes("admin");
}

export async function isSubUser(userId) {
  const [rows] = await pool.query(
    "SELECT 1 FROM profiles WHERE id = ? AND parent_user_id IS NOT NULL LIMIT 1",
    [userId]
  );
  return rows.length > 0;
}

export async function subordinateIds(userId) {
  if (await isAdmin(userId)) {
    const [rows] = await pool.query("SELECT id FROM profiles");
    return rows.map((r) => r.id);
  }
  const [rows] = await pool.query("SELECT id FROM profiles WHERE parent_user_id = ?", [userId]);
  return rows.map((r) => r.id);
}

export async function canManageProfile(callerId, targetId) {
  if (callerId === targetId) return true;
  if (await isAdmin(callerId)) return true;
  const [rows] = await pool.query("SELECT parent_user_id FROM profiles WHERE id = ? LIMIT 1", [targetId]);
  return rows[0]?.parent_user_id === callerId;
}

export async function canInsertEntry(callerId, assignedTo) {
  if (await isAdmin(callerId)) return true;
  if (assignedTo === callerId) return true;
  const [rows] = await pool.query(
    "SELECT 1 FROM profiles WHERE id = ? AND parent_user_id = ? LIMIT 1",
    [assignedTo, callerId]
  );
  return rows.length > 0;
}

export async function canModifyEntry(callerId, row) {
  if (await isAdmin(callerId)) return true;
  const createdBy = row.created_by || "";
  const assignedTo = row.assigned_to || "";
  if (createdBy === callerId || assignedTo === callerId) return true;
  const subs = await subordinateIds(callerId);
  return subs.includes(createdBy) || subs.includes(assignedTo);
}

export async function canModifyMasterRow(callerId, row) {
  if (await isAdmin(callerId)) return true;
  if ((row.created_by || "") === callerId) return true;
  if ((row.owner_id || "") === callerId) return true;
  for (const col of ["created_by", "owner_id"]) {
    const profileId = row[col];
    if (!profileId) continue;
    const [rows] = await pool.query("SELECT parent_user_id FROM profiles WHERE id = ? LIMIT 1", [profileId]);
    if (rows[0]?.parent_user_id === callerId) return true;
  }
  return false;
}

export async function applyApprovalDefaults(callerId, row, isInsert) {
  const next = { ...row };
  if (isInsert && !next.created_by) next.created_by = callerId;

  if (isInsert && (await isSubUser(callerId))) {
    next.status = "pending";
    next.approved_by = null;
    next.approved_at = null;
  } else if (isInsert) {
    next.status = next.status || "approved";
    if (next.status === "approved") {
      next.approved_by = callerId;
      next.approved_at = new Date();
    }
  }
  return next;
}

function selectClauseForTable(table) {
  switch (table) {
    case "profiles":
      return { sql: "1=1", params: [] };
    case "entries":
      return {
        sql: "(created_by = ? OR assigned_to = ? OR assigned_to IN (SELECT id FROM profiles WHERE parent_user_id = ?) OR created_by IN (SELECT id FROM profiles WHERE parent_user_id = ?))",
        paramBuilder: (userId) => [userId, userId, userId, userId],
      };
    case "attendance":
      return {
        sql: "(user_id = ? OR user_id IN (SELECT id FROM profiles WHERE parent_user_id = ?))",
        paramBuilder: (userId) => [userId, userId],
      };
    case "projects":
      return {
        sql: "(owner_id = ? OR created_by = ? OR EXISTS (SELECT 1 FROM project_assignments pa WHERE pa.project_id = projects.id AND pa.assigned_to = ?) OR created_by IN (SELECT id FROM profiles WHERE parent_user_id = ?) OR owner_id IN (SELECT id FROM profiles WHERE parent_user_id = ?))",
        paramBuilder: (userId) => [userId, userId, userId, userId, userId],
      };
    case "seva_types":
      return {
        sql: "(owner_id = ? OR created_by = ? OR EXISTS (SELECT 1 FROM seva_type_assignments sa WHERE sa.seva_type_id = seva_types.id AND sa.assigned_to = ?) OR created_by IN (SELECT id FROM profiles WHERE parent_user_id = ?) OR owner_id IN (SELECT id FROM profiles WHERE parent_user_id = ?))",
        paramBuilder: (userId) => [userId, userId, userId, userId, userId],
      };
    case "sevak_seva":
      return {
        sql: "(created_by = ? OR JSON_CONTAINS(assigned_users, JSON_QUOTE(?), '$') OR created_by IN (SELECT id FROM profiles WHERE parent_user_id = ?))",
        paramBuilder: (userId) => [userId, userId, userId],
      };
    case "project_assignments":
    case "seva_type_assignments":
      return {
        sql: "(assigned_to = ? OR assigned_by = ?)",
        paramBuilder: (userId) => [userId, userId],
      };
    case "user_roles":
      return {
        sql: "(user_id = ? OR user_id IN (SELECT id FROM profiles WHERE parent_user_id = ?))",
        paramBuilder: (userId) => [userId, userId],
      };
    default:
      return { sql: "1=1", params: [] };
  }
}

export async function tableVisibilityClause(table, userId) {
  if (await isAdmin(userId)) {
    return { sql: "1=1", params: [] };
  }

  if (table === "projects" || table === "seva_types" || table === "sevak_seva") {
    const sub = await isSubUser(userId);
    if (sub) {
      if (table === "projects") {
        return {
          sql: "(owner_id = ? OR (created_by = ? AND owner_id = ?) OR EXISTS (SELECT 1 FROM project_assignments pa WHERE pa.project_id = projects.id AND pa.assigned_to = ?))",
          params: [userId, userId, userId, userId],
        };
      }
      if (table === "seva_types") {
        return {
          sql: "(owner_id = ? OR (created_by = ? AND owner_id = ?) OR EXISTS (SELECT 1 FROM seva_type_assignments sa WHERE sa.seva_type_id = seva_types.id AND sa.assigned_to = ?))",
          params: [userId, userId, userId, userId],
        };
      }
      return {
        sql: "(JSON_CONTAINS(assigned_users, JSON_QUOTE(?), '$') OR (created_by = ? AND status IN ('pending', 'rejected')) OR (created_by = ? AND status = 'approved' AND (JSON_LENGTH(assigned_users) = 0 OR JSON_CONTAINS(assigned_users, JSON_QUOTE(?), '$'))))",
        params: [userId, userId, userId, userId],
      };
    }
  }

  const rule = selectClauseForTable(table);
  if (rule.paramBuilder) {
    return { sql: rule.sql, params: rule.paramBuilder(userId) };
  }
  return { sql: rule.sql, params: rule.params || [] };
}
