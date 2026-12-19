/* ==========================================================================
   Schema-readiness guard for the offline idempotency ledger (migration 0008).

   WHY: the current client attaches an operation ID to every save. The server
   records those IDs in sync_ops_applied, whose request_hash/response columns
   are added by migration 0008. A deployment that received this code BEFORE
   0008 was applied would otherwise fail every save with "column does not
   exist". This guard lets state-save fall back to the legacy (no-ledger)
   behaviour until the migration has been applied and verified, so shipping the
   code can never block data entry. It only ever READS information_schema.

   Trade-off (documented in docs/upgrade/14-INTEGRATION-STATUS.md): while the
   ledger is unavailable a lost-response retry is not de-duplicated by op ID.
   Saves are still delta patches reconciled against the freshest revision, the
   same behaviour older cached clients already have.
   ========================================================================== */
"use strict";

const REQUIRED_COLUMNS = ["request_hash", "response"];
const RECHECK_MS = 30 * 1000;

let ready = false;          // positive result is permanent for this instance (schema never goes backwards)
let lastNegativeAt = 0;
let lastNegative = false;

/* `db` is anything with .query(sql, params). state-save passes the pooled query function, NOT the transaction's client:
   in PostgreSQL a failed statement aborts the surrounding transaction, so the readiness probe must never run inside the save
   transaction. Any error here means "do not rely on the ledger for this request" (legacy save behaviour); the failure is not cached. */
let warned = false;
async function idempotencyLedgerReady(db, now) {
  if (ready) return true;
  const t = typeof now === "number" ? now : Date.now();
  if (lastNegative && t - lastNegativeAt < RECHECK_MS) return false;
  let r;
  try {
    r = await db.query(
      "SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'sync_ops_applied' AND column_name = ANY($1::text[])",
      [REQUIRED_COLUMNS]
    );
  } catch (e) {
    if (!warned) { warned = true; console.warn("sync-schema: readiness probe failed; saving without the idempotency ledger for this request: " + (e && e.message)); }
    return false;
  }
  const have = new Set((r.rows || []).map((x) => x.column_name));
  if (REQUIRED_COLUMNS.every((c) => have.has(c))) { ready = true; lastNegative = false; return true; }
  lastNegative = true; lastNegativeAt = t;
  return false;
}

function _resetForTests() { ready = false; lastNegative = false; lastNegativeAt = 0; warned = false; }

module.exports = { idempotencyLedgerReady, REQUIRED_COLUMNS, _resetForTests };
