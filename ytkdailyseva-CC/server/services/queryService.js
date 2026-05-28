import crypto from "crypto";
import { pool } from "../db.js";
import {
  applyApprovalDefaults,
  canInsertEntry,
  canModifyEntry,
  canModifyMasterRow,
  isAdmin,
  subordinateIds,
  tableVisibilityClause,
} from "./permissions.js";
import { bumpSyncRevision } from "./syncService.js";

const TABLES = new Set([
  "profiles",
  "user_roles",
  "entries",
  "projects",
  "project_assignments",
  "seva_types",
  "seva_type_assignments",
  "sevak_seva",
  "attendance",
]);

const HIDDEN_PROFILE_COLS = new Set(["password_hash", "plaintext_password"]);

function sanitizeColumnName(column, fallback = "created_at") {
  const safe = String(column || "").toLowerCase().replace(/[^a-z0-9_]/g, "");
  return safe || fallback;
}

export function assertTable(table) {
  if (!TABLES.has(table)) {
    const error = new Error("Unknown table");
    error.statusCode = 400;
    throw error;
  }
}

function normalizeRow(table, row) {
  const out = { ...row };
  if (table === "profiles") {
    for (const col of HIDDEN_PROFILE_COLS) delete out[col];
  }
  if (table === "sevak_seva" && typeof out.assigned_users === "string") {
    try {
      out.assigned_users = JSON.parse(out.assigned_users) || [];
    } catch {
      out.assigned_users = [];
    }
  }
  if (table === "attendance" && typeof out.breaks === "string") {
    try {
      out.breaks = JSON.parse(out.breaks) || [];
    } catch {
      out.breaks = [];
    }
  }
  for (const [k, v] of Object.entries(out)) {
    if (typeof v === "string" && /^\d{4}-\d{2}-\d{2} /.test(v)) {
      out[k] = `${v.replace(" ", "T")}Z`;
    }
  }
  return out;
}

export async function listRows(table, callerId, query) {
  assertTable(table);

  const whereParts = ["1=1"];
  const params = [];

  if (query.id) {
    whereParts.push("id = ?");
    params.push(String(query.id));
  }
  if (query.user_id) {
    whereParts.push("user_id = ?");
    params.push(String(query.user_id));
  }
  if (query.eq && typeof query.eq === "object") {
    for (const [key, value] of Object.entries(query.eq)) {
      const col = sanitizeColumnName(key, "");
      if (!col) continue;
      whereParts.push(`\`${col}\` = ?`);
      params.push(value);
    }
  }

  const visibility = await tableVisibilityClause(table, callerId);
  whereParts.push(`(${visibility.sql})`);
  params.push(...visibility.params);

  const orderCol = sanitizeColumnName(query.order, "created_at");
  const orderDir = String(query.order_dir || "ASC").toUpperCase() === "DESC" ? "DESC" : "ASC";
  let limit = Number(query.limit || 0);
  if (limit <= 0 && table === "entries") limit = 2000;
  if (limit > 5000) limit = 5000;

  let sql = `SELECT * FROM \`${table}\` WHERE ${whereParts.join(" AND ")} ORDER BY \`${orderCol}\` ${orderDir}`;
  if (limit > 0) sql += ` LIMIT ${limit}`;

  const [rows] = await pool.query(sql, params);
  return rows.map((r) => normalizeRow(table, r));
}

async function getRaw(table, id) {
  const [rows] = await pool.query(`SELECT * FROM \`${table}\` WHERE id = ? LIMIT 1`, [id]);
  return rows[0] || null;
}

async function getOne(table, callerId, id) {
  const rows = await listRows(table, callerId, { id, limit: 1 });
  if (!rows.length) {
    const error = new Error("Not found");
    error.statusCode = 404;
    throw error;
  }
  return rows[0];
}

async function assertWrite(table, callerId, data, existing, isInsert, isDelete = false) {
  switch (table) {
    case "profiles":
    case "user_roles":
      if (!(await isAdmin(callerId))) {
        const error = new Error("Forbidden");
        error.statusCode = 403;
        throw error;
      }
      break;
    case "entries":
      if (isDelete || !isInsert) {
        if (!existing || !(await canModifyEntry(callerId, existing))) {
          const error = new Error("Forbidden");
          error.statusCode = 403;
          throw error;
        }
      } else {
        const assigned = String(data.assigned_to || "");
        if (!(await canInsertEntry(callerId, assigned))) {
          const error = new Error("Forbidden");
          error.statusCode = 403;
          throw error;
        }
      }
      break;
    case "attendance": {
      const uid = isInsert ? String(data.user_id || "") : String(existing?.user_id || "");
      if (!uid && isInsert) {
        const error = new Error("user_id required");
        error.statusCode = 400;
        throw error;
      }
      if (uid !== callerId && !(await isAdmin(callerId))) {
        const subs = await subordinateIds(callerId);
        if (!subs.includes(uid) && uid !== callerId) {
          const error = new Error("Forbidden");
          error.statusCode = 403;
          throw error;
        }
      }
      break;
    }
    case "projects":
    case "seva_types":
    case "sevak_seva":
      if (existing && (isDelete || !isInsert)) {
        if (!(await canModifyMasterRow(callerId, existing))) {
          const error = new Error("Forbidden");
          error.statusCode = 403;
          throw error;
        }
      }
      break;
    case "project_assignments":
    case "seva_type_assignments":
      if (isDelete && existing) {
        if (
          !(await isAdmin(callerId)) &&
          existing.assigned_by !== callerId &&
          existing.assigned_to !== callerId
        ) {
          const error = new Error("Forbidden");
          error.statusCode = 403;
          throw error;
        }
      }
      break;
    default:
      break;
  }
}

const SYNC_TABLES = new Set([
  "entries",
  "projects",
  "seva_types",
  "sevak_seva",
  "attendance",
  "project_assignments",
  "seva_type_assignments",
  "profiles",
  "user_roles",
]);

async function bumpSyncIfNeeded(table) {
  if (SYNC_TABLES.has(table)) {
    await bumpSyncRevision();
  }
}

export async function insertRow(table, callerId, data) {
  assertTable(table);
  await assertWrite(table, callerId, data, null, true);

  const next = { ...data };
  if (!next.id) next.id = crypto.randomUUID();

  if (["projects", "seva_types", "sevak_seva"].includes(table)) {
    Object.assign(next, await applyApprovalDefaults(callerId, next, true));
  }
  if (table === "sevak_seva" && Array.isArray(next.assigned_users)) {
    next.assigned_users = JSON.stringify([...next.assigned_users]);
  }
  if (table === "attendance" && Array.isArray(next.breaks)) {
    next.breaks = JSON.stringify(next.breaks);
  }

  const cols = Object.keys(next);
  const placeholders = cols.map(() => "?").join(",");
  const colList = cols.map((c) => `\`${c}\``).join(",");
  const sql = `INSERT INTO \`${table}\` (${colList}) VALUES (${placeholders})`;
  await pool.query(sql, cols.map((c) => next[c]));
  await bumpSyncIfNeeded(table);
  return getOne(table, callerId, String(next.id));
}

export async function updateRow(table, callerId, id, data) {
  assertTable(table);
  const existing = await getRaw(table, id);
  if (!existing) {
    const error = new Error("Not found");
    error.statusCode = 404;
    throw error;
  }
  await assertWrite(table, callerId, data, existing, false);

  const next = { ...data };
  delete next.id;
  if (table === "sevak_seva" && Array.isArray(next.assigned_users)) {
    next.assigned_users = JSON.stringify([...next.assigned_users]);
  }
  if (table === "attendance" && Array.isArray(next.breaks)) {
    next.breaks = JSON.stringify(next.breaks);
  }

  const cols = Object.keys(next);
  if (cols.length) {
    const sets = cols.map((c) => `\`${c}\` = ?`).join(",");
    await pool.query(`UPDATE \`${table}\` SET ${sets} WHERE id = ?`, [...cols.map((c) => next[c]), id]);
  }
  await bumpSyncIfNeeded(table);
  return getOne(table, callerId, id);
}

export async function deleteRow(table, callerId, id) {
  assertTable(table);
  const existing = await getRaw(table, id);
  if (!existing) {
    const error = new Error("Not found");
    error.statusCode = 404;
    throw error;
  }
  await assertWrite(table, callerId, {}, existing, false, true);
  await pool.query(`DELETE FROM \`${table}\` WHERE id = ?`, [id]);
  await bumpSyncIfNeeded(table);
}
