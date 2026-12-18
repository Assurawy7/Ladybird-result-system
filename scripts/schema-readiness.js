#!/usr/bin/env node
/* ==========================================================================
   scripts/schema-readiness.js   (npm run db:readiness)

   STRICTLY READ-ONLY report of which migrations' database objects already exist.
   Safe to point at a production database: it opens a READ ONLY transaction,
   issues only SELECTs (to_regclass / information_schema / pg_trigger), creates
   nothing (unlike `migrate.js --status` on older versions, which created the
   tracking table), and never prints credentials (host + database name only).

   Usage:  DATABASE_URL=... node scripts/schema-readiness.js [--json]
   Exit code: 0 = report produced, 2 = could not connect / bad arguments.
   ========================================================================== */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");

function listMigrationFiles(dir) {
  return fs.readdirSync(dir).filter((f) => /^\d{4}_.+\.sql$/.test(f)).sort();
}
/* What each migration creates, read from its own SQL (tables, triggers, added columns). */
function describeMigration(sql) {
  const uniq = (a) => Array.from(new Set(a));
  const tables = uniq([...sql.matchAll(/CREATE TABLE IF NOT EXISTS\s+([a-z_][a-z0-9_]*)/gi)].map((m) => m[1].toLowerCase()));
  const triggers = uniq([...sql.matchAll(/CREATE TRIGGER\s+([a-z_][a-z0-9_]*)\s/gi)].map((m) => m[1].toLowerCase()));
  const columns = [];
  for (const m of sql.matchAll(/ALTER TABLE\s+([a-z_][a-z0-9_]*)\s+ADD COLUMN IF NOT EXISTS\s+([a-z_][a-z0-9_]*)/gi)) columns.push({ table: m[1].toLowerCase(), column: m[2].toLowerCase() });
  return { tables, triggers, columns };
}

async function assess(client, dir) {
  const files = listMigrationFiles(dir);
  const out = { migrations: [], tracking: { exists: false, applied: null } };
  const reg = await client.query("SELECT to_regclass('public.schema_migrations') AS t");
  out.tracking.exists = !!(reg.rows[0] && reg.rows[0].t);
  if (out.tracking.exists) {
    const a = await client.query("SELECT version FROM schema_migrations ORDER BY version");
    out.tracking.applied = a.rows.map((r) => String(r.version));
  }
  for (const f of files) {
    const d = describeMigration(fs.readFileSync(path.join(dir, f), "utf8"));
    const checks = [];
    for (const tb of d.tables) {
      const r = await client.query("SELECT to_regclass($1) AS t", ["public." + tb]);
      checks.push({ kind: "table", name: tb, present: !!(r.rows[0] && r.rows[0].t) });
    }
    for (const c of d.columns) {
      const r = await client.query("SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name=$1 AND column_name=$2", [c.table, c.column]);
      checks.push({ kind: "column", name: c.table + "." + c.column, present: r.rows.length > 0 });
    }
    for (const tr of d.triggers) {
      const r = await client.query("SELECT 1 FROM pg_trigger WHERE tgname=$1 AND NOT tgisinternal", [tr]);
      checks.push({ kind: "trigger", name: tr, present: r.rows.length > 0 });
    }
    const present = checks.filter((c) => c.present).length;
    const tb = checks.filter((c) => c.kind === "table");
    const tbPresent = tb.filter((c) => c.present).length;
    // COMPLETE: everything there. ABSENT: nothing there. ADDITIVE-PENDING: every table already exists (e.g. the
    // legacy sync_ops_applied) and only added columns/triggers are missing - the normal state before 0008.
    // PARTIAL: some tables exist and others do not - an unexpected, half-applied state that needs a human.
    let state;
    if (!checks.length) state = "NO-OBJECTS";
    else if (present === checks.length) state = "COMPLETE";
    else if (present === 0) state = "ABSENT";
    else if (tb.length && tbPresent === tb.length) state = "ADDITIVE-PENDING";
    else if (!tb.length) state = "ADDITIVE-PENDING";
    else state = "PARTIAL";
    out.migrations.push({ file: f, version: f.slice(0, 4), state, recordedAsApplied: out.tracking.applied ? out.tracking.applied.indexOf(f.slice(0, 4)) > -1 : null, checks });
  }
  return out;
}

function render(report) {
  const lines = [];
  lines.push("tracking table (schema_migrations): " + (report.tracking.exists ? "present" : "ABSENT (migrations were never recorded through scripts/migrate.js)"));
  report.migrations.forEach((m) => {
    const rec = m.recordedAsApplied === null ? "" : (m.recordedAsApplied ? "  [recorded as applied]" : "  [not recorded]");
    lines.push(m.state.padEnd(16) + " " + m.file + rec);
    if (m.state === "PARTIAL" || m.state === "ABSENT" || m.state === "ADDITIVE-PENDING") m.checks.filter((c) => !c.present).forEach((c) => lines.push("                   missing " + c.kind + ": " + c.name));
  });
  const risky = report.migrations.filter((m) => m.state === "PARTIAL");
  if (risky.length) lines.push("\nWARNING: PARTIAL migrations found (" + risky.map((m) => m.version).join(", ") + "). Do not apply anything until this is understood.");
  return lines.join("\n");
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) { console.error("DATABASE_URL is not set."); process.exit(2); }
  let host = "?", db = "?";
  try { const u = new URL(url); host = u.hostname; db = decodeURIComponent(u.pathname.replace(/^\//, "")); } catch (_) { console.error("DATABASE_URL is not a valid URL."); process.exit(2); }
  const { Client } = require("pg");
  const client = new Client({ connectionString: url, ssl: /localhost|127\.0\.0\.1/.test(host) ? undefined : { rejectUnauthorized: false } });
  await client.connect();
  try {
    await client.query("BEGIN READ ONLY");
    await client.query("SET LOCAL statement_timeout = 15000");
    const report = await assess(client, path.join(ROOT, "db", "migrations"));
    await client.query("ROLLBACK");
    console.log("Read-only schema readiness for host=" + host + " database=" + db + "\n");
    console.log(process.argv.includes("--json") ? JSON.stringify(report, null, 2) : render(report));
  } finally { await client.end(); }
}

module.exports = { describeMigration, assess, render };
if (require.main === module) main().catch((e) => { console.error("schema-readiness failed: " + (e && e.message)); process.exit(2); });
