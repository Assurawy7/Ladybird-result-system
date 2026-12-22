/* ==========================================================================
   _cache.js - remembers the school record in this function instance's memory,
   labelled with the revision it belongs to.

   WHY: reading the record out of Neon (~1.2 MB) was happening on EVERY save and
   on EVERY poll that found a change - for every connected phone - and Neon bills
   that as network transfer. The revision number changes on every save, so a
   cached copy is only ever used when its revision matches the database's: the
   cheap "what is the revision?" query still runs first, and the big read is
   skipped whenever this instance already holds that exact revision.

   Safe because state-save.js is the only code that changes the record while the
   app runs (and it refreshes this cache after every successful save). A short
   time limit also covers manual scripts run directly against the database.
   The record is stored as JSON text and parsed on use, so callers can never
   change the cached copy by accident.
   ========================================================================== */
"use strict";

const MAX_AGE_MS = 15 * 60 * 1000;
let entry = null;

/* The key is the revision AND the row's last-updated time, so a database restored to an
   earlier point (same revision number, different contents) can never be mistaken for
   the copy held in memory. */
function keyOf(revision, updatedAt) {
  const t = updatedAt instanceof Date ? updatedAt.toISOString() : String(updatedAt == null ? "" : updatedAt);
  return Number(revision) + "|" + t;
}
function getState(revision, updatedAt) {
  const k = keyOf(revision, updatedAt);
  if (!entry || entry.key !== k) return null;
  if (Date.now() - entry.at > MAX_AGE_MS) { entry = null; return null; }
  return JSON.parse(entry.json);
}
function setState(revision, updatedAt, state) {
  entry = { key: keyOf(revision, updatedAt), json: typeof state === "string" ? state : JSON.stringify(state), at: Date.now() };
}
function clear() { entry = null; }

module.exports = { getState, setState, clear, keyOf };
