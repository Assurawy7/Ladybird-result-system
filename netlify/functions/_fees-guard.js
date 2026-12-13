/* ==========================================================================
   _fees-guard.js   (UPGRADE, slice 3)
   A student who has fee records (any invoice, even a voided one) must never disappear from the school
   record: their invoices and payments would be orphaned and the audit trail broken.
   state-save calls protectStudentsWithFees() on every save. If a save would DELETE such a student, the
   server quietly puts the student back (with their scores, comments and attendance, which the client
   removes together with the student) and tells the person why. Everything else in the save still applies.
   To remove a student from active lists, mark them Inactive / Transferred / Graduated instead.
   If the fees tables do not exist yet (migration 0003 not applied), nothing is protected and nothing is queried.
   ========================================================================== */
"use strict";

const PER_STUDENT_MAPS = ["studentComments", "domainScores", "attendance"];

async function protectStudentsWithFees(client, serverState, finalState) {
  const before = (serverState && serverState.students) || [];
  const afterIds = new Set(((finalState && finalState.students) || []).map((s) => s && s.id));
  const removed = before.filter((s) => s && s.id && !afterIds.has(s.id));
  if (!removed.length) return [];

  const reg = await client.query("SELECT to_regclass('public.invoices') AS t");       // never query a missing table inside a transaction (it would abort it)
  if (!reg.rows[0] || !reg.rows[0].t) return [];
  const res = await client.query("SELECT DISTINCT student_id FROM invoices WHERE student_id = ANY($1::text[])", [removed.map((s) => s.id)]);
  const blocked = new Set(res.rows.map((r) => r.student_id));
  if (!blocked.size) return [];

  const restored = [];
  finalState.students = finalState.students || [];
  removed.forEach((s) => { if (blocked.has(s.id)) { finalState.students.push(s); restored.push({ id: s.id, name: s.name }); } });

  finalState.scores = finalState.scores || [];
  const haveScore = new Set(finalState.scores.map((r) => r && r.id));
  (serverState.scores || []).forEach((r) => { if (r && blocked.has(r.studentId) && !haveScore.has(r.id)) finalState.scores.push(r); });

  PER_STUDENT_MAPS.forEach((m) => {
    const src = serverState[m] || {};
    finalState[m] = finalState[m] || {};
    Object.keys(src).forEach((k) => { if (blocked.has(String(k).split("::")[0]) && !(k in finalState[m])) finalState[m][k] = src[k]; });
  });
  return restored;
}

const noticeFor = (restored) => restored.length === 1
  ? restored[0].name + " has fee records, so they were not deleted. To take a student off the active lists, change their status to Inactive, Transferred or Graduated instead."
  : restored.length + " students have fee records, so they were not deleted (" + restored.slice(0, 3).map((r) => r.name).join(", ") + (restored.length > 3 ? ", ..." : "") + "). Change their status to Inactive, Transferred or Graduated instead.";

module.exports = { protectStudentsWithFees, noticeFor };
