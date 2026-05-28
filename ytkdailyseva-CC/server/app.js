import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import morgan from "morgan";
import { config } from "./config.js";
import healthRoutes from "./routes/health.js";
import authRoutes from "./routes/auth.js";
import queryRoutes from "./routes/query.js";
import mutateRoutes from "./routes/mutate.js";
import syncRoutes from "./routes/sync.js";
import adminRoutes from "./routes/admin.js";
import { fail } from "./utils/http.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");

export const app = express();

app.use(
  helmet({
    contentSecurityPolicy: false,
  })
);
app.use(morgan("tiny"));
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

const apiBase = `${config.appBasePath}/api`;

app.use(`${apiBase}/health.php`, healthRoutes);
app.use(`${apiBase}/auth`, authRoutes);
app.use(apiBase, queryRoutes);
app.use(apiBase, mutateRoutes);
app.use(apiBase, syncRoutes);
app.use(apiBase, adminRoutes);

app.use(config.appBasePath, express.static(distDir, { index: false }));

app.get(`${config.appBasePath}/`, (_req, res) => {
  res.sendFile(path.join(distDir, "index.html"));
});

// SPA fallback for LAN clients refreshing non-root app routes.
app.use((req, res, next) => {
  if (req.method !== "GET") return next();
  if (!req.path.startsWith(`${config.appBasePath}/`)) return next();
  if (req.path.startsWith(`${apiBase}/`)) return next();
  return res.sendFile(path.join(distDir, "index.html"));
});

app.use((req, res) => {
  return fail(res, `Not found: ${req.method} ${req.originalUrl}`, 404);
});

app.use((err, _req, res, _next) => {
  // Keep response shape close to current PHP API error behavior.
  const message = err instanceof Error ? err.message : "Internal server error";
  const status =
    typeof err === "object" && err && "statusCode" in err && Number(err.statusCode)
      ? Number(err.statusCode)
      : 500;
  return fail(res, message, status);
});
