/* ==========================================================================
   _publish-notify.js   (UPGRADE, slice 4)
   When a class's results move to PUBLISHED, every parent with a child in that class gets ONE in-app alert
   ("First Term 2026/2027 results are now available"). Called by state-save inside the same transaction.
   - Does nothing (and runs no query) unless some class has JUST become published in this save.
   - Does nothing if the parent-portal tables do not exist yet (migration 0004 not applied).
   - Re-publishing the same class never alerts twice (one alert per parent per class/term, enforced by the database).
   ========================================================================== */
"use strict";

const isPub = (s) => s === "PUBLISHED" || s === "LOCKED";

function newlyPublished(serverState, finalState) {
  const before = (serverState && serverState.classApproval) || {}, after = (finalState && finalState.classApproval) || {};
  return Object.keys(after).filter((k) => after[k] && isPub(after[k].status) && !(before[k] && isPub(before[k].status)));
}

async function notifyPublished(client, serverState, finalState) {
  const keys = newlyPublished(serverState, finalState);
  if (!keys.length) return 0;
  const reg = await client.query("SELECT to_regclass('public.portal_notifications') AS t");
  if (!reg.rows[0] || !reg.rows[0].t) return 0;
  const byId = (list, id) => (list || []).filter((x) => x.id === id)[0] || {};
  let total = 0;
  for (const k of keys) {
    const [armId, sesId, termId] = k.split("::");
    const ids = (finalState.students || []).filter((s) => s.classArmId === armId && (s.status === "Active" || s.status === "Repeated")).map((s) => s.id);
    if (!ids.length) continue;
    const title = "Results published: " + (byId(finalState.terms, termId).name || "term") + " " + (byId(finalState.sessions, sesId).name || "");
    const r = await client.query(
      "INSERT INTO portal_notifications (id, account_id, kind, title, body, ref_id) " +
      "SELECT 'ntf_' || md5(random()::text || clock_timestamp()::text || a.id), a.id, 'RESULTS_PUBLISHED', $1, $2, $3 FROM portal_accounts a " +
      "WHERE a.active AND a.account_type = 'PARENT' AND EXISTS (SELECT 1 FROM guardian_students g WHERE g.account_id = a.id AND g.active AND g.student_id = ANY($4::text[])) " +
      "ON CONFLICT (account_id, kind, ref_id) WHERE ref_id IS NOT NULL DO NOTHING RETURNING id",
      [title.trim(), "The report card is now available in the Results tab.", k, ids]);
    total += r.rows.length;
  }
  return total;
}

module.exports = { notifyPublished, newlyPublished };
