"use strict";

// The incremental feed is deliberately opt-in. A missing migration must never
// break existing saves or the legacy full-snapshot polling endpoint.
const REQUIRED = ["revision", "changed_keys", "created_at"];
let ready = false;
let lastNegativeAt = 0;
const RECHECK_MS = 30000;

function enabled() {
  return /^(on|true|1|yes)$/i.test(String(process.env.INCREMENTAL_SYNC || ""));
}

async function changeFeedReady(db, now) {
  if (ready) return true;
  const t = typeof now === "number" ? now : Date.now();
  if (lastNegativeAt && t - lastNegativeAt < RECHECK_MS) return false;
  try {
    const r = await db.query(
      "SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name='school_state_changes' AND column_name = ANY($1::text[])",
      [REQUIRED]
    );
    const found = new Set((r.rows || []).map(x => x.column_name));
    if (REQUIRED.every(x => found.has(x))) { ready = true; lastNegativeAt = 0; return true; }
    lastNegativeAt = t;
    return false;
  } catch (_) {
    // Probe is outside the save transaction. Never let an optional feature
    // disable ordinary state saves when a school has not received its schema.
    return false;
  }
}

function changedRootKeys(before, after) {
  const a = before && typeof before === "object" ? before : {};
  const b = after && typeof after === "object" ? after : {};
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return Array.from(keys).filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k])).sort();
}

// Changes to permissions, structure, or account identity can change which
// records a user is allowed to see. Those always require a fresh projection.
const SNAPSHOT_KEYS = new Set([
  "users", "teacherAssignments", "formTeacherAssignments", "sections",
  "classArms", "departments", "subjects", "sessions", "terms",
  "assessmentSchemes", "gradingSchemes", "school", "__app", "__version",
  "currentSessionId", "currentTermId", "commentTemplates", "signatures",
  "affectiveDomains", "psychomotorDomains", "ratingLevels", "customFieldDefs",
  "reportTemplates", "rankingConfig", "isDemoData"
]);

function requiresSnapshot(keys) {
  return (keys || []).some(k => SNAPSHOT_KEYS.has(k));
}

function buildProjectedPatch(projectedState, changedKeys) {
  const state = projectedState && typeof projectedState === "object" ? projectedState : {};
  const o = {};
  for (const key of changedKeys || []) {
    if (Object.prototype.hasOwnProperty.call(state, key)) o[key] = { "=": state[key] };
    else o[key] = { "=": null };
  }
  return { v: 1, o };
}

module.exports = { enabled, changeFeedReady, changedRootKeys, requiresSnapshot, buildProjectedPatch, SNAPSHOT_KEYS };
