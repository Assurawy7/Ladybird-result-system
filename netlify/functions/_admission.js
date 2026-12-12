/* ==========================================================================
   _admission.js   (UPGRADE, decision D7)
   Pure helpers for sequential admission numbers  PREFIX/YY/NNNN  (e.g. LBS/26/0001).
   Existing numbers (LB/1234 ...) are never rewritten. Only NEW students get the new format.
   ========================================================================== */
"use strict";

/** School-chosen prefix if valid, else initials of the school name (max 4), else first letters of a one-word name, else "ADM". */
function derivePrefix(setting, schoolName) {
  const s = String(setting || "").trim().toUpperCase();
  if (/^[A-Z0-9]{2,6}$/.test(s)) return s;
  const initials = String(schoolName || "").replace(/[^A-Za-z\s]/g, " ").split(/\s+/)
    .filter((w) => w && !/^(the|of|and|school|schools)$/i.test(w)).map((w) => w[0].toUpperCase()).join("").slice(0, 4);
  if (initials.length >= 2) return initials;
  const word = (String(schoolName || "").match(/[A-Za-z]{2,}/) || [""])[0].toUpperCase().slice(0, 3);   // one-word name: LADYBIRD -> LAD
  return word.length >= 2 ? word : "ADM";
}
const yy = (date) => String((date || new Date()).getUTCFullYear() % 100).padStart(2, "0");
const counterKey = (prefix, year2) => "ADM:" + prefix + "/" + year2;
const formatNumber = (prefix, year2, n) => prefix + "/" + year2 + "/" + String(n).padStart(4, "0");
const normalize = (v) => String(v == null ? "" : v).trim().toUpperCase();

/**
 * Backstop used by state-save: a NEW student (or one whose number just changed) may not reuse
 * another student's admission number. Existing duplicates that nobody touched are left alone
 * (reported, never auto-changed).
 */
function findAdmissionConflicts(serverState, finalState) {
  const before = {};
  (serverState.students || []).forEach((s) => { if (s && s.id) before[s.id] = normalize(s.admissionNo); });
  const owners = {};
  (finalState.students || []).forEach((s) => { const n = normalize(s && s.admissionNo); if (n) (owners[n] = owners[n] || []).push(s); });
  const conflicts = [];
  (finalState.students || []).forEach((s) => {
    if (!s || !s.id) return;
    const n = normalize(s.admissionNo);
    if (!n) return;
    const isNewOrChanged = !(s.id in before) || before[s.id] !== n;
    if (isNewOrChanged && owners[n].length > 1) {
      const other = owners[n].find((x) => x.id !== s.id);
      conflicts.push({ admissionNo: s.admissionNo, name: s.name, otherName: other && other.name });
    }
  });
  return conflicts;
}

module.exports = { derivePrefix, yy, counterKey, formatNumber, normalize, findAdmissionConflicts };
