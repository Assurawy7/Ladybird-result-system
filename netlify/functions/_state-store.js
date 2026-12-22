/* ==========================================================================
   _state-store.js - the ONE place that reads the whole school record out of Neon.

   WHY: every Netlify function (state-get, state-save, state-changes) and every
   concurrent instance keeps its own in-memory copy, so after each save each of
   them re-read the full ~1 MB JSONB document from Neon (Neon bills that as network
   transfer). Order of preference now:
     1. this instance's memory copy (same revision + updated_at)      -> 0 bytes from Neon
     2. school_state_gz, a gzip copy (~17x smaller), ONLY when its
        revision and updated_at equal school_state's                   -> ~65 KB
     3. the original JSONB document (legacy path, always correct)      -> ~1 MB
   Step 2 needs migration 0020. Without it (or if the copy is stale or unreadable)
   behaviour is exactly the old one. Nothing here ever changes school_state.
   ========================================================================== */
"use strict";

const zlib = require("zlib");
const stateCache = require("./_cache");

const REQUIRED = ["id", "revision", "updated_at", "gz"];
const RECHECK_MS = 30000;
let ready = false;
let lastNegativeAt = 0;

function copyEnabled() { return !/^(off|false|0|no)$/i.test(String(process.env.STATE_GZ_COPY || "")); }

async function copyReady(db, now) {
  if (!copyEnabled()) return false;
  if (ready) return true;
  const t = typeof now === "number" ? now : Date.now();
  if (lastNegativeAt && t - lastNegativeAt < RECHECK_MS) return false;
  try {
    const r = await db.query(
      "SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name='school_state_gz' AND column_name = ANY($1::text[])",
      [REQUIRED]
    );
    const found = new Set((r.rows || []).map((x) => x.column_name));
    if (REQUIRED.every((x) => found.has(x))) { ready = true; lastNegativeAt = 0; return true; }
  } catch (_) { /* optional feature: never break a read because of it */ }
  lastNegativeAt = t;
  return false;
}

/* Best-effort. Never replaces a newer copy with an older one. */
async function writeCopy(db, revision, updatedAt, stateJson) {
  const gz = zlib.gzipSync(Buffer.from(typeof stateJson === "string" ? stateJson : JSON.stringify(stateJson)), { level: 6 });
  await db.query(
    "INSERT INTO school_state_gz (id, revision, updated_at, gz) VALUES (1, $1, $2, $3) " +
    "ON CONFLICT (id) DO UPDATE SET revision = EXCLUDED.revision, updated_at = EXCLUDED.updated_at, gz = EXCLUDED.gz " +
    "WHERE school_state_gz.revision < EXCLUDED.revision",
    [Number(revision), updatedAt, gz]
  );
}

/* Used inside the save transaction: a failure here must not fail or poison the save. */
async function writeCopyInTransaction(client, revision, updatedAt, stateJson) {
  try {
    await client.query("SAVEPOINT state_gz_copy");
    await writeCopy(client, revision, updatedAt, stateJson);
    await client.query("RELEASE SAVEPOINT state_gz_copy");
    return true;
  } catch (err) {
    try { await client.query("ROLLBACK TO SAVEPOINT state_gz_copy"); } catch (_) { /* ignore */ }
    console.error("state gz copy skipped", err && err.message);
    return false;
  }
}

/* Returns the parsed school record for exactly (revision, updatedAt), or null if the copy is not usable. */
async function readCopy(db, revision, updatedAt) {
  try {
    const r = await db.query("SELECT gz, revision, updated_at FROM school_state_gz WHERE id = 1");
    const row = r.rows && r.rows[0];
    if (!row || !row.gz) return null;
    if (stateCache.keyOf(row.revision, row.updated_at) !== stateCache.keyOf(revision, updatedAt)) return null;
    const buf = Buffer.isBuffer(row.gz) ? row.gz : Buffer.from(row.gz);
    return { json: zlib.gunzipSync(buf).toString("utf8"), bytes: buf.length };
  } catch (_) { return null; }
}

/* db = { query }.  who = short label for the log line.
   opts.refreshCopy (default true) rewrites the gzip copy after a full read, so the next instance is cheap. */
async function readFullState(db, revision, updatedAt, who, opts) {
  const o = opts || {};
  const mem = stateCache.getState(revision, updatedAt);
  if (mem) return { state: mem, revision: Number(revision), updatedAt, source: "memory" };

  if (await copyReady(db)) {
    const c = await readCopy(db, revision, updatedAt);
    if (c) {
      stateCache.setState(revision, updatedAt, c.json);
      console.log("[neon-read] " + (who || "?") + " source=gz bytes=" + c.bytes + " revision=" + revision);
      return { state: JSON.parse(c.json), revision: Number(revision), updatedAt, source: "gz" };
    }
  }

  // stateOnly: the caller already holds the row lock and knows revision/updated_at (state-save), so it needs only the document.
  const res = await db.query(o.stateOnly ? "SELECT state FROM school_state WHERE id = 1" : "SELECT state, revision, updated_at FROM school_state WHERE id = 1");
  let row = res.rows && res.rows[0];
  if (!row) return null;
  if (o.stateOnly) row = { state: row.state, revision: revision, updated_at: updatedAt };
  const state = row.state || {};
  const json = JSON.stringify(state);
  stateCache.setState(row.revision, row.updated_at, json);
  console.log("[neon-read] " + (who || "?") + " source=full bytes=" + json.length + " revision=" + row.revision);
  if (o.refreshCopy !== false && ready && Object.keys(state).length) {
    try { await writeCopy(db, row.revision, row.updated_at, json); } catch (e) { console.error("state gz refresh failed", e && e.message); }
  }
  return { state, revision: Number(row.revision), updatedAt: row.updated_at, source: "full" };
}

function _resetForTests() { ready = false; lastNegativeAt = 0; }

module.exports = { readFullState, copyReady, writeCopy, writeCopyInTransaction, readCopy, _resetForTests };
