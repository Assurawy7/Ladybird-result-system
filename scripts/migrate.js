#!/usr/bin/env node
/* ==========================================================================
   scripts/migrate.js     (npm run db:migrate:versioned  |  npm run db:status)

   Versioned, incremental, NON-DESTRUCTIVE migrations for ONE school database
   (the one in DATABASE_URL - schools never share a database).

     1. applies db/schema.sql first  (the original, idempotent baseline - unchanged)
     2. applies db/migrations/NNNN_name.sql in order, each in its own transaction
     3. records version + checksum in schema_migrations

   Safety rules (enforced, not just documented):
     - an already-applied file whose bytes changed  -> STOP (history must not be edited)
     - a pending file older than the newest applied  -> STOP (out-of-order)
     - SQL containing DROP / TRUNCATE / DELETE FROM / ALTER..DROP / UPDATE-without-marker is REFUSED unless the file
       carries the line  "-- DESTRUCTIVE: <reason>"  AND you pass --allow-destructive --backup-confirmed
     - before applying anything, a JSON snapshot of the school record is written to backups/ (skip: --no-snapshot)
     - --dry-run lists what would run and changes nothing; --status shows applied/pending
     - concurrent runs are serialised with a transaction-level advisory lock (safe behind Neon's pooler)

   Usage:  node --env-file=.env.local scripts/migrate.js [--dry-run|--status] [--no-snapshot]
   ========================================================================== */
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const ROOT = path.join(__dirname, "..");
const LOCK_KEY = 727274;   // arbitrary constant shared by all runs against one database
const NAME_RE = /^(\d{4})_[a-z0-9_]+\.sql$/;

const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");

function listMigrations(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort().map((f) => {
    if (!NAME_RE.test(f)) throw new Error("Bad migration file name '" + f + "' - use NNNN_description.sql (lowercase, digits, underscores).");
    const sql = fs.readFileSync(path.join(dir, f), "utf8");
    return { version: f.slice(0, 4), file: f, sql, checksum: sha(sql) };
  });
}

/* Strip comments + string literals, then look for statements that can lose data. */
function destructiveReasons(sql) {
  const body = sql.replace(/--[^\n]*/g, " ").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\$\$[\s\S]*?\$\$/g, " ").replace(/'(?:[^']|'')*'/g, "''");
  const checks = [
    [/\bDROP\s+(TABLE|COLUMN|SCHEMA|DATABASE|INDEX|TRIGGER|FUNCTION)\b/i, "DROP"],
    [/\bTRUNCATE\b/i, "TRUNCATE"],
    [/\bDELETE\s+FROM\b/i, "DELETE FROM"],
    [/\bALTER\s+TABLE\b[^;]*\bDROP\b/i, "ALTER TABLE ... DROP"],
    [/\bALTER\s+TABLE\b[^;]*\bALTER\s+COLUMN\b[^;]*\bTYPE\b/i, "ALTER COLUMN TYPE"],
    [/\bUPDATE\s+(ONLY\s+)?[\w."]+\s+(AS\s+\w+\s+)?SET\b/i, "UPDATE of existing rows"],
  ];
  // DROP TRIGGER IF EXISTS / DROP FUNCTION on OUR OWN re-creatable objects is allowed when followed by CREATE of the same name.
  const reasons = checks.filter(([re]) => re.test(body)).map(([, n]) => n);
  if (reasons.indexOf("DROP") > -1) {
    const onlyRecreate = !/\bDROP\s+(TABLE|COLUMN|SCHEMA|DATABASE|INDEX)\b/i.test(body);
    const recreated = [...body.matchAll(/\bDROP\s+TRIGGER\s+IF\s+EXISTS\s+(\w+)/gi)].every((m) => new RegExp("CREATE\\s+TRIGGER\\s+" + m[1] + "\\b", "i").test(body));
    if (onlyRecreate && recreated) reasons.splice(reasons.indexOf("DROP"), 1);
  }
  return reasons;
}
const hasDestructiveMarker = (sql) => /^\s*--\s*DESTRUCTIVE:\s*\S+/im.test(sql);

async function ensureTracking(client) {
  await client.query("CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY, name TEXT NOT NULL, checksum TEXT NOT NULL, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())");
}
async function appliedMap(client) {
  const r = await client.query("SELECT version, name, checksum FROM schema_migrations ORDER BY version");
  const m = {}; r.rows.forEach((x) => { m[x.version] = x; }); return m;
}

/* Pure planning step: what is applied, what is pending, what is wrong. */
function plan(files, applied) {
  const problems = [], pending = [];
  const maxApplied = Object.keys(applied).sort().pop() || "0000";
  files.forEach((f) => {
    const a = applied[f.version];
    if (a) { if (a.checksum !== f.checksum) problems.push("CHECKSUM MISMATCH: " + f.file + " was edited after it was applied. Never edit an applied migration - add a new one."); return; }
    if (f.version < maxApplied) problems.push("OUT OF ORDER: " + f.file + " is older than the newest applied migration (" + maxApplied + ").");
    const reasons = destructiveReasons(f.sql);
    f.destructive = reasons;
    pending.push(f);
  });
  Object.keys(applied).forEach((v) => { if (!files.some((f) => f.version === v)) problems.push("MISSING FILE: migration " + v + " is recorded as applied but its file is not in db/migrations."); });
  return { pending, problems };
}

async function writeSnapshot(client, dir, log) {
  fs.mkdirSync(dir, { recursive: true });
  const r = await client.query("SELECT state, revision, updated_at FROM school_state WHERE id = 1");
  const row = r.rows[0] || null;
  const file = path.join(dir, "pre-migration-" + new Date().toISOString().replace(/[:.]/g, "-") + ".json");
  fs.writeFileSync(file, JSON.stringify({ takenAt: new Date().toISOString(), kind: "pre-migration school_state snapshot", revision: row && row.revision, updated_at: row && row.updated_at, state: row && row.state }, null, 1), { mode: 0o600 });
  log("Snapshot written: " + path.relative(ROOT, file) + "  (contains school data - keep it private)");
  return file;
}

async function runMigrations(client, opts) {
  opts = opts || {};
  const log = opts.log || console.log;
  const dir = opts.dir || path.join(ROOT, "db", "migrations");
  const files = listMigrations(dir);

  if (opts.baselineSql && !opts.dryRun && !opts.status) await client.query(opts.baselineSql);   // original idempotent schema.sql
  // --status and --dry-run must be strictly read-only: they never create the
  // tracking table. If it does not exist yet, nothing has been applied.
  const readOnly = !!(opts.status || opts.dryRun);
  let appliedRows;
  if (readOnly) {
    const ex = await client.query("SELECT to_regclass('public.schema_migrations') AS t");
    const exists = !!(ex && ex.rows && ex.rows[0] && ex.rows[0].t);
    appliedRows = exists ? await appliedMap(client) : {};
  } else {
    await ensureTracking(client);
    appliedRows = await appliedMap(client);
  }
  const { pending, problems } = plan(files, appliedRows);

  if (opts.status) {
    files.forEach((f) => log((pending.indexOf(f) > -1 ? "PENDING  " : "applied  ") + f.file));
    problems.forEach((p) => log("PROBLEM  " + p));
    return { applied: [], pending: pending.map((f) => f.file), problems };
  }
  if (problems.length) { problems.forEach((p) => log("STOPPED: " + p)); const e = new Error("Migration safety check failed - nothing was applied."); e.problems = problems; throw e; }

  for (const f of pending) {
    if (f.destructive.length) {
      if (!hasDestructiveMarker(f.sql)) { const e = new Error("REFUSED " + f.file + ": contains " + f.destructive.join(", ") + " but has no '-- DESTRUCTIVE: <reason>' marker."); throw e; }
      if (!opts.allowDestructive || !opts.backupConfirmed) { const e = new Error("REFUSED " + f.file + ": destructive migration needs --allow-destructive AND --backup-confirmed (a verified backup you have checked)."); throw e; }
    }
  }
  if (opts.dryRun) { pending.forEach((f) => log("WOULD APPLY " + f.file + (f.destructive.length ? "  [destructive: " + f.destructive.join(", ") + "]" : ""))); return { applied: [], pending: pending.map((f) => f.file), problems: [] }; }
  if (!pending.length) { log("Database is up to date."); return { applied: [], pending: [], problems: [] }; }

  if (opts.snapshot !== false) await writeSnapshot(client, opts.backupDir || path.join(ROOT, "backups"), log);

  const applied = [];
  for (const f of pending) {
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock(" + LOCK_KEY + ")");
      const again = await client.query("SELECT 1 FROM schema_migrations WHERE version = $1", [f.version]);   // another runner may have won the race
      if (!again.rows.length) {
        await client.query(f.sql);
        await client.query("INSERT INTO schema_migrations (version, name, checksum) VALUES ($1, $2, $3)", [f.version, f.file, f.checksum]);
        applied.push(f.file);
        log("APPLIED " + f.file);
      } else log("skipped " + f.file + " (applied by another runner)");
      await client.query("COMMIT");
    } catch (err) {
      try { await client.query("ROLLBACK"); } catch (_) { /* ignore */ }
      log("FAILED " + f.file + " - rolled back, database unchanged by this file: " + err.message);
      throw err;
    }
  }
  return { applied, pending: [], problems: [] };
}

async function main() {
  const argv = process.argv.slice(2), has = (f) => argv.indexOf(f) > -1;
  if (!process.env.DATABASE_URL) { console.error("DATABASE_URL is not set (use --env-file=.env.local)."); process.exit(1); }
  const neon = require("@neondatabase/serverless");
  // Node 22 has a built-in WebSocket (same as the app's own functions use). On older Node, use the "ws" package if installed.
  if (typeof WebSocket === "undefined") { try { neon.neonConfig.webSocketConstructor = require("ws"); } catch (e) { /* not installed */ } }
  const pool = new neon.Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect();
  try {
    const baselineSql = fs.readFileSync(path.join(ROOT, "db", "schema.sql"), "utf8");
    await runMigrations(client, { baselineSql, dryRun: has("--dry-run"), status: has("--status"), snapshot: !has("--no-snapshot"), allowDestructive: has("--allow-destructive"), backupConfirmed: has("--backup-confirmed") });
  } finally { client.release(); await pool.end(); }
}

if (require.main === module) main().catch((e) => { console.error("migrate failed:", e.message); process.exit(1); });
module.exports = { listMigrations, destructiveReasons, hasDestructiveMarker, plan, runMigrations };
