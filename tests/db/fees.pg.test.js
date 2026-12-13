/* ==========================================================================
   Slice 3 - the SAME fees rule-suite, run against REAL PostgreSQL (Neon).
   Run it from your Codespace against a throw-away Neon BRANCH (see docs/upgrade/06-SLICE3-GUIDE.md):

     TEST_DATABASE_URL='postgresql://...test-branch...' FEES_TEST_CONFIRM=yes-this-is-a-test-branch npm run test:db

   SAFETY: it refuses to run unless (1) both variables are set, (2) the address differs from DATABASE_URL,
   (3) migration 0003 is applied, and (4) the fee tables are EMPTY. It empties the fee tables between tests,
   so it must never be pointed at a database that holds real invoices or payments. It never touches school_state.
   If TEST_DATABASE_URL is not set it prints NOT EXECUTED and exits 0 (it is not part of the default `npm test`).
   ========================================================================== */
"use strict";
const url = process.env.TEST_DATABASE_URL;
if (!url) { console.log("NOT EXECUTED: set TEST_DATABASE_URL (a Neon test branch) to run the real-database fee tests."); process.exit(0); }
const die = (m) => { console.error("REFUSING TO RUN: " + m); process.exit(2); };
if (process.env.FEES_TEST_CONFIRM !== "yes-this-is-a-test-branch") die("set FEES_TEST_CONFIRM=yes-this-is-a-test-branch to confirm this database is a disposable test branch.");
if (process.env.DATABASE_URL && process.env.DATABASE_URL === url) die("TEST_DATABASE_URL is the same as DATABASE_URL (that is the live database).");

process.env.DATABASE_URL = url;                       // the store uses the exact production code path (_db.js)
try { const { neonConfig } = require("@neondatabase/serverless"); if (typeof WebSocket === "undefined") neonConfig.webSocketConstructor = require("ws"); } catch (e) { /* newer Node has WebSocket built in */ }

const db = require("../../netlify/functions/_db");
const { createFeesService } = require("../../netlify/functions/_fees-service");
const { createPgStore } = require("../../netlify/functions/_fees-store-pg");
const runSuite = require("../helpers/fees-suite");
const TABLES = "payment_reversals, payments, adjustments, invoice_items, invoices, fee_structure_students, fee_structure_history, fee_structures, fee_categories";

(async () => {
  const host = (url.match(/@([^/?]+)/) || [])[1] || "?";
  console.log("Target database host: " + host);
  const reg = await db.query("SELECT to_regclass('public.payments') AS p, to_regclass('public.invoice_balances') AS v");
  if (!reg.rows[0].p || !reg.rows[0].v) die("migration 0003 is not applied to this database. Run: node --env-file=.env.test scripts/migrate.js");
  const used = await db.query("SELECT (SELECT count(*) FROM invoices) AS i, (SELECT count(*) FROM payments) AS p, (SELECT count(*) FROM fee_structures) AS f");
  const u = used.rows[0];
  if (Number(u.i) + Number(u.p) + Number(u.f) > 0) die("this database already has fee data (" + u.i + " invoices, " + u.p + " payments, " + u.f + " fee items). Use a fresh test branch.");

  const makeEnv = async () => {
    await db.query("TRUNCATE " + TABLES + " RESTART IDENTITY");
    const store = createPgStore({ refsOverride: async () => runSuite.refs() });
    return { store, svc: createFeesService(store, { now: () => runSuite.NOW }), raw: (sql, p) => db.query(sql, p) };
  };
  const r = await runSuite("REAL PostgreSQL @ " + host, makeEnv, { hasRawSql: true })();
  await db.query("TRUNCATE " + TABLES + " RESTART IDENTITY");   // leave the test branch clean
  await db.getPool().end();
  process.exit(r.fail ? 1 : 0);
})().catch((e) => { console.error("HARNESS ERROR:", e && e.message); process.exit(2); });
