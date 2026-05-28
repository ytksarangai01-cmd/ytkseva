import dotenv from "dotenv";

dotenv.config();

function required(name, fallback = "") {
  const value = process.env[name] ?? fallback;
  if (!value) {
    throw new Error(`Missing required env variable: ${name}`);
  }
  return value;
}

export const config = {
  port: Number(process.env.PORT ?? 80),
  bindHost: process.env.BIND_HOST ?? "0.0.0.0",
  appBasePath: process.env.APP_BASE_PATH ?? "/ytkdailyseva",
  sessionTtlSeconds: Number(process.env.SESSION_TTL_SECONDS ?? 604800),
  db: {
    host: required("DB_HOST", "127.0.0.1"),
    port: Number(process.env.DB_PORT ?? 3306),
    user: required("DB_USER", "root"),
    password: process.env.DB_PASSWORD ?? "",
    database: required("DB_NAME", "ytkdailyseva"),
    connectionLimit: Number(process.env.DB_CONNECTION_LIMIT ?? 10),
  },
};
