"use strict";
const path = require("path");
const express = require("express");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const cookieParser = require("cookie-parser");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { Pool } = require("pg");
const { RATES, EXTRAS, MIN_CHARGE, priceQuote } = require("./pricing");

const PROD = process.env.NODE_ENV === "production";
if (PROD && !process.env.JWT_SECRET) {
  console.warn("WARNING: JWT_SECRET environment variable is not set. Using a fallback secret.");
}
const SECRET = process.env.JWT_SECRET || "dev-only-secret-do-not-use-in-production";
const COOKIE = "inala_session";
const EMAIL_RE = /^[^@\s\/]+@[^@\s\/]+\.[^@\s\/]+$/;

const dbUser = process.env.INALA_DB_USER || process.env.INALA_DB_UER || process.env.PGUSER;
const dbPassword = process.env.INALA_DB_PASSWORD || process.env.PGPASSWORD;
const dbHost = process.env.DB_HOST || process.env.PGHOST;
const dbPort = parseInt(process.env.DB_PORT || process.env.PGPORT, 10) || 5432;
const dbName = process.env.DB_NAME || process.env.PGDATABASE;

const poolConfig = process.env.DATABASE_URL
  ? {
      connectionString: process.env.DATABASE_URL,
      ssl: PROD ? { rejectUnauthorized: false } : undefined
    }
  : dbUser && dbPassword
  ? {
      user: dbUser,
      password: dbPassword,
      host: dbHost,
      port: dbPort,
      database: dbName,
      ssl: PROD && dbHost && !dbHost.startsWith("/") && dbHost !== "localhost" && dbHost !== "127.0.0.1" ? { rejectUnauthorized: false } : undefined
    }
  : undefined;

const pool = new Pool(poolConfig);
pool.on("error", (err) => console.error("Unexpected error on idle database client", err));

async function initDb() {
  if (!process.env.DATABASE_URL && !(dbUser && dbPassword) && !process.env.PGHOST) {
    console.warn("WARNING: Database credentials are not set. Database operations will fail until configured.");
    return;
  }
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      email VARCHAR(255) PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS quotes (
      id SERIAL PRIMARY KEY,
      email VARCHAR(255) NOT NULL REFERENCES users(email) ON DELETE CASCADE,
      sqft NUMERIC NOT NULL,
      carpet_type VARCHAR(50) NOT NULL,
      extras JSONB NOT NULL DEFAULT '[]'::jsonb,
      extra_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
      total NUMERIC(10, 2) NOT NULL,
      status VARCHAR(50) NOT NULL DEFAULT 'submitted',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_quotes_email ON quotes(email);
  `);
}

const app = express();
app.set("trust proxy", 1);

app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      "default-src": ["'self'"],
      "script-src": ["'self'"],
      "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      "font-src": ["https://fonts.gstatic.com"],
      "img-src": ["'self'", "data:"],
      "upgrade-insecure-requests": PROD ? [] : null
    }
  }
}));
app.use(express.json({ limit: "20kb" }));
app.use(cookieParser());

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false,
  message: { error: "Too many attempts. Please wait a few minutes and try again." }
});

const apiLimiter = rateLimit({ windowMs: 60 * 1000, limit: 120, standardHeaders: true, legacyHeaders: false });
app.use("/api", apiLimiter);

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const normEmail = (v) => String(v || "").trim().toLowerCase();

function startSession(res, email) {
  const token = jwt.sign({ email }, SECRET, { expiresIn: "7d" });
  res.cookie(COOKIE, token, { httpOnly: true, secure: PROD, sameSite: "lax", maxAge: 7 * 24 * 3600 * 1000 });
}

function sessionEmail(req) {
  try { return jwt.verify(req.cookies[COOKIE] || "", SECRET).email; } catch (e) { return null; }
}

function requireAuth(req, res, next) {
  const email = sessionEmail(req);
  if (!email) return res.status(401).json({ error: "Please sign in to continue." });
  req.userEmail = email;
  next();
}

app.get("/healthz", (req, res) => res.send("ok"));

app.get("/api/config", (req, res) => {
  res.json({ rates: RATES, extras: EXTRAS, minCharge: MIN_CHARGE });
});

app.get("/api/me", wrap(async (req, res) => {
  const email = sessionEmail(req);
  if (!email) return res.json({ user: null });
  const { rows } = await pool.query("SELECT email, name FROM users WHERE email = $1", [email]);
  if (rows.length === 0) return res.json({ user: null });
  res.json({ user: { email: rows[0].email, name: rows[0].name } });
}));

app.post("/api/register", authLimiter, wrap(async (req, res) => {
  const name = String(req.body.name || "").trim().slice(0, 100);
  const email = normEmail(req.body.email);
  const password = String(req.body.password || "");
  if (!name) return res.status(400).json({ error: "Enter your full name." });
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: "Enter a valid email address." });
  if (password.length < 8 || password.length > 200) {
    return res.status(400).json({ error: "Use a password with 8 to 200 characters." });
  }
  const passwordHash = await bcrypt.hash(password, 12);
  try {
    await pool.query(
      "INSERT INTO users (email, name, password_hash, created_at) VALUES ($1, $2, $3, NOW())",
      [email, name, passwordHash]
    );
  } catch (e) {
    if (e.code === "23505") return res.status(409).json({ error: "That email already has an account. Sign in instead." });
    throw e;
  }
  startSession(res, email);
  res.status(201).json({ user: { email, name } });
}));

app.post("/api/login", authLimiter, wrap(async (req, res) => {
  const email = normEmail(req.body.email);
  const password = String(req.body.password || "");
  const bad = () => res.status(401).json({ error: "Email or password is incorrect." });

  if (!EMAIL_RE.test(email) || !password || password.length > 200) return bad();

  const { rows } = await pool.query(
    "SELECT email, name, password_hash FROM users WHERE email = $1",
    [email]
  );

  if (rows.length === 0) return bad();
  const ok = await bcrypt.compare(password, rows[0].password_hash);
  if (!ok) return bad();
  startSession(res, email);
  res.json({ user: { email, name: rows[0].name } });
}));

app.post("/api/logout", (req, res) => {
  res.clearCookie(COOKIE, { httpOnly: true, secure: PROD, sameSite: "lax" });
  res.json({ ok: true });
});

app.post("/api/quotes", requireAuth, wrap(async (req, res) => {
  const q = priceQuote(req.body.sqft, req.body.carpetType, req.body.extras);

  if (q.error) return res.status(400).json({ error: q.error });

  const { rows } = await pool.query(
    `INSERT INTO quotes (email, sqft, carpet_type, extras, extra_ids, total, status, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
     RETURNING id, created_at`,
    [req.userEmail, q.sqft, q.carpetType, JSON.stringify(q.extras), JSON.stringify(q.extraIds), q.total, "submitted"]
  );
  const doc = {
    id: String(rows[0].id),
    email: req.userEmail,
    sqft: q.sqft, carpetType: q.carpetType, extras: q.extras, extraIds: q.extraIds,
    total: q.total, status: "submitted", createdAt: rows[0].created_at.toISOString()
  };
  // TODO: send a notification email to Inala staff here (SendGrid, Mailgun, etc.).
  res.status(201).json({ quote: doc });
}));

app.get("/api/quotes", requireAuth, wrap(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT id, sqft, carpet_type AS "carpetType", extras, total, status, created_at AS "createdAt"
     FROM quotes
     WHERE email = $1
     ORDER BY created_at DESC
     LIMIT 100`,
    [req.userEmail]
  );
  const quotes = rows.map((r) => ({
    id: String(r.id),
    createdAt: new Date(r.createdAt).toISOString(),
    sqft: Number(r.sqft),
    carpetType: r.carpetType,
    extras: r.extras || [],
    total: Number(r.total),
    status: r.status
  }));
  res.json({ quotes });
}));

app.use("/api", (req, res) => res.status(404).json({ error: "Not found." }));
app.use(express.static(path.join(__dirname, "..", "client", "dist"), { maxAge: "1h" }));

// SPA catch-all: serve index.html for any frontend client routes
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "..", "client", "dist", "index.html"));
});

app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  console.error(err);
  res.status(500).json({ error: "Something went wrong. Please try again." });
});

const PORT = parseInt(process.env.PORT, 10) || 8080;
const HOST = "0.0.0.0";

app.listen(PORT, HOST, () => {
  console.log(`Inala website listening on http://${HOST}:${PORT}`);
  initDb().catch((err) => console.error("Database initialization failed:", err));
});
