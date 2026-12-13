/* ==========================================================================
   _scope.js   (UPGRADE, decision D1: role-scoped reads)

   projectStateForUser(state, user) -> the part of the school record this user
   is allowed to RECEIVE. Before this, every signed-in user (including an
   ordinary teacher) was sent the entire school record: every student, guardian
   phone, address, score and comment of every class.

   It mirrors the rules state-save already enforces for WRITES (_state.js):
     SUPER_ADMIN / ADMIN / PRINCIPAL / ACADEMIC_SUPERVISOR   everything (unchanged)
     PROPRIETOR     read-only oversight: all academic data, no login names
     ACCOUNTANT     student billing identity + school structure only; no scores,
                    comments, attendance, assignments or audit log
     TEACHER        subject teacher: students/scores of the classes+subjects assigned;
                    form teacher: their own class in full (+ comments/attendance/approval);
                    other classes' students never leave the server
     any other role (e.g. a future PARENT/STUDENT must never call this): school name only

   Switched on per school with the environment variable SCOPED_READS=on.
   Default OFF = byte-for-byte the old behaviour, so existing schools are unaffected
   until the owner turns it on after verifying their school.

   Pure functions (no I/O) so they are fully unit-testable.
   ========================================================================== */
"use strict";

const { sanitizeStateForClient } = require("./_state");

const WHOLE = ["SUPER_ADMIN", "ADMIN", "PRINCIPAL", "ACADEMIC_SUPERVISOR"];
const scopedReadsEnabled = () => /^(on|true|1|yes)$/i.test(String(process.env.SCOPED_READS || ""));

/* Collections every staff role needs just to draw the app (names of classes, subjects, grades...). */
const SHARED_CONFIG = [
  "sections", "classArms", "departments", "subjects", "assessmentSchemes", "gradingSchemes",
  "sessions", "terms", "commentTemplates", "signatures", "affectiveDomains", "psychomotorDomains",
  "ratingLevels", "customFieldDefs", "reportTemplates", "school", "rankingConfig", "isDemoData",
  // plain fields the app needs to start at all (omitting these broke the current session/term for scoped users)
  "__app", "__version", "currentSessionId", "currentTermId",
];
/* Everything else in the school record is private per role and is filtered individually below.
   tests/scope-ui-smoke.test.js fails if the app ever gains a top-level field that is in NEITHER list. */
const PRIVATE_KEYS = [
  "users", "students", "scores", "teacherAssignments", "formTeacherAssignments", "subjectProgress",
  "classSubjectStatus", "classApproval", "studentComments", "domainScores", "attendance", "auditLog", "notifications",
];
/* Fields that only ever exist in the browser, never in the saved record. */
const CLIENT_ONLY_KEYS = ["currentUser", "view", "viewParams"];
const PRIVATE_STUDENT_FIELDS = ["guardianPhone", "address", "dob", "custom", "customFields", "customFieldValues"];

const first = (key) => String(key).split("::")[0];
const second = (key) => String(key).split("::")[1];

function colleagueView(u, selfId) {
  const o = { id: u.id, name: u.name, role: u.role, active: u.active };
  if (u.photo) o.photo = u.photo;
  if (u.signature) o.signature = u.signature;
  if (u.id === selfId) Object.assign(o, u);           // your own record is complete
  return o;
}
const stripPrivate = (s) => { const o = Object.assign({}, s); PRIVATE_STUDENT_FIELDS.forEach((f) => { delete o[f]; }); return o; };
const pickKeys = (map, keep) => { const o = {}; Object.keys(map || {}).forEach((k) => { if (keep(k)) o[k] = map[k]; }); return o; };

function emptyShell(clean) {
  const out = {};
  SHARED_CONFIG.forEach((k) => { if (clean[k] !== undefined) out[k] = clean[k]; });
  Object.assign(out, {
    users: [], students: [], scores: [], teacherAssignments: [], formTeacherAssignments: [],
    subjectProgress: {}, classSubjectStatus: {}, classApproval: {}, studentComments: {},
    domainScores: {}, attendance: {}, auditLog: [], notifications: [],
  });
  return out;
}

function projectStateForUser(state, user) {
  const clean = sanitizeStateForClient(state);          // deep clone, passwords already removed
  if (!user) return emptyShell({ school: { name: (clean.school || {}).name || "", motto: (clean.school || {}).motto || "" } });
  const role = user.role;

  if (WHOLE.indexOf(role) > -1) return clean;

  if (role === "PROPRIETOR") {
    clean.users = (clean.users || []).map((u) => colleagueView(u, user.id));
    return clean;
  }

  if (role === "ACCOUNTANT") {
    const out = emptyShell(clean);
    out.users = (clean.users || []).map((u) => colleagueView(u, user.id));
    out.students = (clean.students || []).map((s) => {
      const o = stripPrivate(s);
      if (s.guardianPhone) o.guardianPhone = s.guardianPhone;   // needed for fee reminders
      return o;
    });
    return out;
  }

  if (role === "TEACHER") {
    const formArms = (clean.formTeacherAssignments || []).filter((a) => a.teacherId === user.id && a.active).map((a) => a.classArmId);
    const mySubj = (clean.teacherAssignments || []).filter((a) => a.teacherId === user.id && a.active);
    const subjArms = mySubj.map((a) => a.classArmId);
    const isForm = (arm) => formArms.indexOf(arm) > -1;
    const isPair = (subjectId, arm) => mySubj.some((a) => a.subjectId === subjectId && a.classArmId === arm);
    const out = emptyShell(clean);

    out.users = (clean.users || []).map((u) => colleagueView(u, user.id));
    out.teacherAssignments = (clean.teacherAssignments || []).filter((a) => a.teacherId === user.id);
    out.formTeacherAssignments = (clean.formTeacherAssignments || []).filter((a) => a.teacherId === user.id);
    out.students = (clean.students || [])
      .filter((s) => isForm(s.classArmId) || subjArms.indexOf(s.classArmId) > -1)
      .map((s) => (isForm(s.classArmId) ? s : stripPrivate(s)));
    const visible = {}; out.students.forEach((s) => { visible[s.id] = s; });

    out.scores = (clean.scores || []).filter((r) => visible[r.studentId] && (isForm(r.classArmId) || isPair(r.subjectId, r.classArmId)));
    out.classSubjectStatus = pickKeys(clean.classSubjectStatus, (k) => isForm(first(k)) || isPair(second(k), first(k)));
    out.subjectProgress = pickKeys(clean.subjectProgress, (k) => isForm(first(k)) || isPair(second(k), first(k)));
    out.classApproval = pickKeys(clean.classApproval, (k) => isForm(first(k)));
    ["studentComments", "domainScores", "attendance"].forEach((m) => {
      out[m] = pickKeys(clean[m], (k) => !!visible[first(k)] && isForm(visible[first(k)].classArmId));
    });
    return out;
  }

  // Unknown role: never hand out school data.
  return emptyShell({ school: { name: (clean.school || {}).name || "", motto: (clean.school || {}).motto || "" } });
}

/* What state-get / state-save send. Flag off -> exactly the old behaviour. */
function stateForClient(state, user) {
  return scopedReadsEnabled() && user ? projectStateForUser(state, user) : sanitizeStateForClient(state);
}

module.exports = { projectStateForUser, stateForClient, scopedReadsEnabled, SHARED_CONFIG, PRIVATE_KEYS, CLIENT_ONLY_KEYS };
