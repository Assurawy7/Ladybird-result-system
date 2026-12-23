/* ==========================================================================
   _audit-archive.js - keeps the audit log inside the school record small.
   The app caps it at 500 on the device, but the server merge is append-only, so it grew without limit
   (3.5 MB of a 3.8 MB record). Here: newest first; entries beyond KEEP are copied into
   audit_log_archive (migration 0021) and only THEN removed from the record. No table, or a failed
   copy = nothing is removed.
   ========================================================================== */
"use strict";

const crypto = require("crypto");

const KEEP = 500;
const CHUNK = 2000;
const RECHECK_MS = 30000;
let ready = false;
let lastNegativeAt = 0;

async function archiveReady(db) {
  if (/^(off|false|0|no)$/i.test(String(process.env.AUDIT_ARCHIVE || ""))) return false;
  if (ready) return true;
  if (lastNegativeAt && Date.now() - lastNegativeAt < RECHECK_MS) return false;
  try {
    const r = await db.query("SELECT to_regclass('public.audit_log_archive') IS NOT NULL AS audit_ready");
    if (r.rows[0] && r.rows[0].audit_ready) { ready = true; return true; }
  } catch (_) { /* optional feature: never break a save because of it */ }
  lastNegativeAt = Date.now();
  return false;
}

const newestFirst = (a, b) => {
  const x = String((a && a.time) || ""), y = String((b && b.time) || "");
  return x < y ? 1 : x > y ? -1 : 0;
};

/* Call inside the save transaction. Replaces state.auditLog; returns how many entries were moved. */
async function trimAuditLog(client, state, canArchive) {
  if (!state || !Array.isArray(state.auditLog)) return 0;
  const sorted = state.auditLog.slice().sort(newestFirst);
  state.auditLog = sorted;
  if (!canArchive || sorted.length <= KEEP) return 0;
  const old = sorted.slice(KEEP);
  try {
    await client.query("SAVEPOINT audit_archive");
    for (let i = 0; i < old.length; i += CHUNK) {
      const part = old.slice(i, i + CHUNK);
      const json = part.map((e) => JSON.stringify(e));
      await client.query(
        "INSERT INTO audit_log_archive (entry_key, logged_at, entry) " +
        "SELECT k, t, e::jsonb FROM unnest($1::text[], $2::text[], $3::text[]) AS x(k, t, e) ON CONFLICT (entry_key) DO NOTHING",
        [json.map((j) => crypto.createHash("sha256").update(j).digest("hex")), part.map((e) => String((e && e.time) || "")), json]
      );
    }
    await client.query("RELEASE SAVEPOINT audit_archive");
  } catch (err) {
    try { await client.query("ROLLBACK TO SAVEPOINT audit_archive"); } catch (_) { /* ignore */ }
    console.error("audit archive skipped, nothing removed", err && err.message);
    return 0;
  }
  state.auditLog = sorted.slice(0, KEEP);
  console.log("[audit-archive] moved " + old.length + " old entries to audit_log_archive");
  return old.length;
}

function _resetForTests() { ready = false; lastNegativeAt = 0; }

module.exports = { archiveReady, trimAuditLog, KEEP, _resetForTests };
