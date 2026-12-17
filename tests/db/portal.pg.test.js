/* ==========================================================================
   Slice 4 - the SAME attendance + parent-portal rule-suite, run against REAL PostgreSQL (Neon).
   Run it on a throw-away Neon COPY of your database (see docs/upgrade/08-SLICE4-GUIDE.md):

     TEST_DATABASE_URL='postgresql://...copy...' FEES_TEST_CONFIRM=yes-this-is-a-test-branch npm run test:db:portal

   SAFETY (same as the fees test): refuses unless both variables are set, the address differs from DATABASE_URL, migrations
   0003 and 0004 are applied, and the fee / attendance / parent tables are EMPTY. It empties those tables between tests, so
   never point it at a database with real data in them. It never touches school_state.
   Password hashing is faked (so the test exercises the DATABASE, not bcrypt); everything else is the production code path.
   ========================================================================== */
"use strict";
const url = process.env.TEST_DATABASE_URL;
if (!url) { console.log("NOT EXECUTED: set TEST_DATABASE_URL (a Neon test copy) to run the real-database attendance/portal tests."); process.exit(0); }
const die = (m) => { console.error("REFUSING TO RUN: " + m); process.exit(2); };
if (process.env.FEES_TEST_CONFIRM !== "yes-this-is-a-test-branch") die("set FEES_TEST_CONFIRM=yes-this-is-a-test-branch to confirm this database is a disposable test copy.");
if (process.env.DATABASE_URL && process.env.DATABASE_URL === url) die("TEST_DATABASE_URL is the same as DATABASE_URL (that is the live database).");

process.env.DATABASE_URL = url;
try { const { neonConfig } = require("@neondatabase/serverless"); if (typeof WebSocket === "undefined") neonConfig.webSocketConstructor = require("ws"); } catch (e) { /* newer Node has WebSocket built in */ }

const db = require("../../netlify/functions/_db");
const { createAttendanceService } = require("../../netlify/functions/_attendance-service");
const { createPortalService } = require("../../netlify/functions/_portal-service");
const { createFeesService } = require("../../netlify/functions/_fees-service");
const { createPortalPgStore } = require("../../netlify/functions/_portal-store-pg");
const suite = require("../helpers/portal-suite");
const TABLES = "portal_notifications, announcements, portal_reset_codes, portal_sessions, guardian_students, portal_accounts, attendance_corrections, attendance_marks, attendance_registers, " +
  "payment_reversals, payments, adjustments, invoice_items, invoices, fee_structure_students, fee_structure_history, fee_structures, fee_categories";

(async () => {
  const host = (url.match(/@([^/?]+)/) || [])[1] || "?";
  console.log("Target database host: " + host);
  const reg = await db.query("SELECT to_regclass('public.attendance_registers') AS a, to_regclass('public.portal_sessions') AS p, to_regclass('public.payments') AS f");
  if (!reg.rows[0].a || !reg.rows[0].p || !reg.rows[0].f) die("migrations 0003 and 0004 are not both applied to this database. Run: node --env-file=.env.test scripts/migrate.js");
  const used = (await db.query("SELECT (SELECT count(*) FROM attendance_registers) AS a, (SELECT count(*) FROM portal_accounts) AS p, (SELECT count(*) FROM invoices) AS i, (SELECT count(*) FROM announcements) AS n")).rows[0];
  if (Number(used.a) + Number(used.p) + Number(used.i) + Number(used.n) > 0) die("this database already holds attendance, parent or fee data (" + JSON.stringify(used) + "). Use a fresh test copy.");

  const makeEnv = async () => {
    await db.query("TRUNCATE " + TABLES + " RESTART IDENTITY CASCADE");
    let cur = new Date(suite.NOW0); const clock = () => cur; const pub = {};
    const store = createPortalPgStore({ refsOverride: async () => suite.refs(), fullStateOverride: async () => ({}) });
    const deps = { now: clock, hash: async (p) => "H:" + p, compare: async (p, h) => h === "H:" + p,
      published: async (full, sid) => (pub[sid] ? [{ sessionId: "ses1", termId: "t1", sessionName: "2026/2027", termName: "First Term", classLabel: "JSS 1A", average: 71.5, position: 3, outOf: 30 }] : []),
      reportCardHtml: async (full, sid, ses, term) => (pub[sid] && ses === "ses1" && term === "t1" ? "<div>CARD " + sid + "</div>" : null) };
    return { store, att: createAttendanceService(store, { now: clock }), portal: createPortalService(store, deps), fees: createFeesService(store, { now: clock }),
      now: () => cur, setNow: (d) => { cur = d; }, publish: (sid, on) => { pub[sid] = !!on; } };
  };
  const r = await suite("REAL PostgreSQL @ " + host, makeEnv, {})();
  await db.query("TRUNCATE " + TABLES + " RESTART IDENTITY CASCADE");
  await db.getPool().end();
  process.exit(r.fail ? 1 : 0);
})().catch((e) => { console.error("HARNESS ERROR:", e && e.message); process.exit(2); });
