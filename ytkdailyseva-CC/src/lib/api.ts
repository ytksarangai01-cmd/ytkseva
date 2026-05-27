/**
 * LAN API client — replaces @/integrations/supabase/client for data + auth.
 * Base URL: same host as the React app, /api/...
 */

import { notifySessionInvalid } from "@/lib/session";

let markLocalWrite: (() => void) | null = null;

export function setLocalWriteMarker(fn: (() => void) | null) {
  markLocalWrite = fn;
}

function resolveApiBase(): string {
  const env = import.meta.env.VITE_API_BASE as string | undefined;
  if (env) return env.replace(/\/$/, "");
  const seg = window.location.pathname.split("/").filter(Boolean)[0];
  if (seg && seg !== "api") return `/${seg}/api`;
  return "/api";
}

const API_BASE = resolveApiBase();

const TOKEN_KEY = "ytk_auth_token";

export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setAuthToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

function authHeaders(): HeadersInit {
  const token = getAuthToken();
  const h: Record<string, string> = { "Content-Type": "application/json" };
  if (token) {
    h.Authorization = `Bearer ${token}`;
    h["X-YTK-Token"] = token;
  }
  return h;
}

async function parseJson<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (body as { error?: string }).error ?? res.statusText;
    if (res.status === 401) {
      notifySessionInvalid(msg);
    }
    throw new Error(msg);
  }
  return body as T;
}

function afterMutation() {
  markLocalWrite?.();
}

export function apiUrl(path: string): string {
  const p = path.startsWith("/") ? path : `/${path}`;
  return `${API_BASE}${p}`;
}

export async function apiGet<T>(path: string, params?: Record<string, string>): Promise<T> {
  const url = new URL(apiUrl(path), window.location.origin);
  if (params) {
    Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  }
  const res = await fetch(url.toString(), { headers: authHeaders(), credentials: "include" });
  return parseJson<T>(res);
}

export async function apiPost<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(apiUrl(path), {
    method: "POST",
    headers: authHeaders(),
    credentials: "include",
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return parseJson<T>(res);
}

export async function apiPatch<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(apiUrl(path), {
    method: "PATCH",
    headers: authHeaders(),
    credentials: "include",
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return parseJson<T>(res);
}

export async function apiDelete<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(apiUrl(path), {
    method: "DELETE",
    headers: authHeaders(),
    credentials: "include",
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return parseJson<T>(res);
}

/** Supabase-shaped helpers for gradual migration */
export type TableName =
  | "profiles"
  | "user_roles"
  | "entries"
  | "projects"
  | "project_assignments"
  | "seva_types"
  | "seva_type_assignments"
  | "sevak_seva"
  | "attendance";

export async function dbSelect<T>(
  table: TableName,
  opts?: {
    order?: string;
    order_dir?: "asc" | "desc";
    eq?: Record<string, string | number | boolean>;
    limit?: number;
  }
): Promise<T[]> {
  const params: Record<string, string> = { table };
  if (opts?.order) params.order = opts.order;
  if (opts?.order_dir) params.order_dir = opts.order_dir;
  if (opts?.limit) params.limit = String(opts.limit);
  if (opts?.eq) params.eq = JSON.stringify(opts.eq);
  const res = await apiGet<{ ok: boolean; data: T[] }>("query.php", params);
  return res.data;
}

export async function dbInsert<T>(table: TableName, data: Record<string, unknown>): Promise<T> {
  const res = await apiPost<{ ok: boolean; data: T }>("mutate.php", { table, data });
  afterMutation();
  return res.data;
}

export async function dbUpdate<T>(table: TableName, id: string, data: Record<string, unknown>): Promise<T> {
  const res = await apiPatch<{ ok: boolean; data: T }>("mutate.php", { table, id, data });
  afterMutation();
  return res.data;
}

export async function dbDelete(table: TableName, id: string): Promise<void> {
  await apiDelete("mutate.php", { table, id });
  afterMutation();
}

export async function dbDeleteMany(table: TableName, ids: string[]): Promise<void> {
  await Promise.all(ids.map((id) => dbDelete(table, id)));
}

export const usernameToEmail = (username: string) =>
  `${username.toLowerCase().replace(/[^a-z0-9_.-]/g, "")}@ytk.local`;
