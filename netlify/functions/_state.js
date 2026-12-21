/* ==========================================================================
   _state.js
   - sanitizeStateForClient(): strips secrets before a state row is ever
     sent to the browser.
   - hashIncomingPasswords() / preserveExistingPasswordHashes(): the
     compatibility trick that lets the existing frontend keep doing
     `user.password = pw` unmodified while the server transparently
     converts it to a bcrypt hash, and never lets a save that doesn't know
     about a hash accidentally erase it.
   - MERGE_BY_ID_COLLECTIONS / MERGE_BY_KEY_MAPS / mergeArraysById /
     mergeStale: ported from the old client-side merge logic, still used
     for SUPER_ADMIN/ADMIN saves (see buildAuthorizedState()).
   - buildAuthorizedState(): the real backend authorization for
     state-save.js. NOT a throw-or-reject gate — a real live multi-user
     school means a Form Teacher's copy of the shared document is almost
     never perfectly current, so comparing their whole save against the
     live database and rejecting on any mismatch (the first version of
     this file did that) meant real saves kept silently failing. Instead,
     this reconciles: it starts from the freshest server state and layers
     in only the specific, validated changes this role is allowed to make
     (own subject/class scores, own form class, own account, etc.) —
     everything else, including other people's concurrent unrelated work,
     is left exactly as it was in the database.
   ========================================================================== */
"use strict";

const { hashPassword } = require("./_auth");

/* ---------------- sanitize ---------------- */

function sanitizeStateForClient(state) {
  const clone = JSON.parse(JSON.stringify(state || {}));
  (clone.users || []).forEach((u) => {
    delete u.password;
    delete u.passwordHash;
  });
  return clone;
}

/* ---------------- password compatibility shim ---------------- */

async function hashIncomingPasswords(payload) {
  const users = payload.users || [];
  for (const u of users) {
    if (u.password) {
      u.passwordHash = await hashPassword(u.password);
      delete u.password;
    }
  }
}

/**
 * CRITICAL: sanitizeStateForClient() strips password/passwordHash before
 * the state is ever sent to the browser (correct - the browser must never
 * see a hash). But the frontend still saves the WHOLE state object back on
 * every change (see persistNow() in source/02-state.js) - including right
 * after login, when it just fetched a freshly-sanitized copy of itself
 * (see refreshFullStateAfterLogin()) and then immediately logs an audit
 * entry and saves. Without this function, that save would silently
 * overwrite every user's real passwordHash in Neon with nothing, because
 * the payload never had it to begin with.
 *
 * Fix: a passwordHash is "sticky" - once set, only an explicit new
 * plaintext `password` field (hashed above) can change it. If neither
 * `password` nor `passwordHash` is present on an existing user, restore
 * their last-known passwordHash from the database before saving.
 */
function preserveExistingPasswordHashes(serverState, payload) {
  const serverUsers = serverState.users || [];
  (payload.users || []).forEach((u) => {
    if (!u.password && !u.passwordHash) {
      const prev = serverUsers.find((su) => su.id === u.id);
      if (prev && prev.passwordHash) u.passwordHash = prev.passwordHash;
    }
  });
}

/* ---------------- stale-write merge (ported from source/02-state.js) ---------------- */

const MERGE_BY_ID_COLLECTIONS = [
  "sections", "classArms", "departments", "subjects",
  "assessmentSchemes", "gradingSchemes", "sessions", "terms", "users", "students",
  "teacherAssignments", "formTeacherAssignments", "scores", "commentTemplates",
  "signatures", "affectiveDomains", "psychomotorDomains", "customFieldDefs",
  "reportTemplates",
];
const MERGE_BY_KEY_MAPS = [
  "classSubjectStatus", "classApproval", "studentComments", "domainScores", "attendance",
  "subjectProgress",
];

function mergeArraysById(serverArr, localArr) {
  const map = {};
  const order = [];
  (serverArr || []).forEach((item) => {
    if (item && item.id && !(item.id in map)) order.push(item.id);
    if (item && item.id) map[item.id] = item;
  });
  (localArr || []).forEach((item) => {
    if (item && item.id && !(item.id in map)) order.push(item.id);
    if (item && item.id) map[item.id] = item;
  });
  return order.map((id) => map[id]);
}

function mergeStale(serverState, payload) {
  const merged = Object.assign({}, payload);
  MERGE_BY_ID_COLLECTIONS.forEach((key) => {
    merged[key] = mergeArraysById(serverState[key], payload[key]);
  });
  MERGE_BY_KEY_MAPS.forEach((key) => {
    merged[key] = Object.assign({}, serverState[key] || {}, payload[key] || {});
  });
  return merged;
}

/* ---------------- append-only merge (auditLog, notifications) ---------------- */

/**
 * auditLog and notifications grow from actions happening all over the
 * school constantly - "my copy doesn't match the server's right now" is
 * the NORMAL state for these, not a sign of a conflict. Always reconcile
 * them by taking the server's entries plus any genuinely new ones from the
 * payload, for every save, regardless of role - never let one person's
 * save erase entries that arrived from someone else in the meantime.
 */
function mergeAppendOnly(serverArr, payloadArr) {
  const server = serverArr || [];
  const incoming = payloadArr || [];
  const known = new Set(server.map((x) => jstr(x)));
  const additions = incoming.filter((x) => !known.has(jstr(x)));
  return server.concat(additions);
}

function validateSubjectChanges(serverState, finalState) {
  const oldSubjects = new Map((serverState.subjects || []).map((su) => [su.id, su]));
  const changed = (finalState.subjects || []).filter((su) => !oldSubjects.has(su.id) || jstr(oldSubjects.get(su.id)) !== jstr(su));
  for (const su of changed) {
    const code = String(su.code || "").trim().toUpperCase();
    if (!code) throw Object.assign(new Error("Subject code is required."), { status: 422 });
    if ((finalState.subjects || []).some((other) => other.id !== su.id && String(other.code || "").trim().toUpperCase() === code)) throw Object.assign(new Error("Subject code "+code+" is already in use."), { status: 422 });
    const passMark = Number(su.passMark);
    if (!Number.isFinite(passMark) || passMark < 0 || passMark > 100) throw Object.assign(new Error("Subject pass mark must be between 0 and 100."), { status: 422 });
    if (!Array.isArray(su.sectionIds) || !su.sectionIds.length) throw Object.assign(new Error("Every subject must have at least one applicable section."), { status: 422 });
    for (const deptId of su.departmentIds || []) {
      const dept = byId(finalState.departments, deptId);
      if (!dept || !su.sectionIds.includes(dept.sectionId)) throw Object.assign(new Error("Each subject department must belong to an applicable section."), { status: 422 });
    }
    const incompatible = (finalState.teacherAssignments || []).some((a) => a.active && a.subjectId === su.id && (() => {
      const cls = byId(finalState.classArms, a.classArmId);
      return !cls || !su.sectionIds.includes(cls.sectionId) || (cls.departmentId && (su.departmentIds || []).length && !su.departmentIds.includes(cls.departmentId));
    })());
    if (incompatible) throw Object.assign(new Error("Subject sections/departments conflict with an existing active teacher assignment."), { status: 422 });
  }
}

function preserveAssignmentHistory(serverState, finalState) {
  const keepMissing = (key) => {
    if (!Array.isArray(finalState[key])) { finalState[key] = deepClone(serverState[key] || []); return; }
    const current = new Set(finalState[key].map((a) => a && a.id).filter(Boolean));
    (serverState[key] || []).forEach((a) => {
      if (a && a.id && !current.has(a.id)) {
        finalState[key] = finalState[key] || [];
        finalState[key].push(Object.assign({}, a, { active: false }));
      }
    });
  };
  keepMissing("teacherAssignments");
  keepMissing("formTeacherAssignments");
}
function protectTeachersWithAssignmentHistory(serverState, finalState) {
  if (!Array.isArray(finalState.users)) { finalState.users = deepClone(serverState.users || []); return; }
  const refs = new Set();
  (finalState.teacherAssignments || []).concat(finalState.formTeacherAssignments || []).forEach((a) => { if (a && a.teacherId) refs.add(a.teacherId); });
  const current = new Set((finalState.users || []).map((u) => u && u.id));
  (serverState.users || []).forEach((u) => {
    if (u && u.role === "TEACHER" && refs.has(u.id) && !current.has(u.id)) {
      finalState.users = finalState.users || [];
      finalState.users.push(u);
    }
  });
}
function protectSubjectsWithAcademicHistory(serverState, finalState) {
  if (!Array.isArray(finalState.subjects)) { finalState.subjects = deepClone(serverState.subjects || []); return; }
  const refs = new Set();
  (serverState.scores || []).concat(finalState.scores || []).forEach((r) => { if (r && r.subjectId) refs.add(r.subjectId); });
  (serverState.teacherAssignments || []).concat(finalState.teacherAssignments || []).forEach((r) => { if (r && r.subjectId) refs.add(r.subjectId); });
  ["classSubjectStatus", "subjectProgress"].forEach((key) => {
    [serverState[key] || {}, finalState[key] || {}].forEach((map) => {
      Object.keys(map).forEach((k) => { const id = k.split("::")[1]; if (id) refs.add(id); });
    });
  });
  const current = new Set((finalState.subjects || []).map((x) => x && x.id));
  (serverState.subjects || []).forEach((su) => {
    if (su && refs.has(su.id) && !current.has(su.id)) {
      finalState.subjects = finalState.subjects || [];
      finalState.subjects.push(su);
    }
  });
}

function validateAssignmentChanges(serverState, finalState) {
  const oldTeacher = new Map((serverState.teacherAssignments || []).map((a) => [a.id, a]));
  const changedTeacher = (finalState.teacherAssignments || []).filter((a) => !oldTeacher.has(a.id) || jstr(oldTeacher.get(a.id)) !== jstr(a));
  for (const a of changedTeacher) {
    const before = oldTeacher.get(a.id);
    if (before && ["teacherId", "subjectId", "classArmId", "sessionId", "termId"].some((key) => before[key] !== a[key])) {
      throw Object.assign(new Error("An assignment's teacher, subject, class, session and term are historical identity fields and cannot be edited. Deactivate it and create a new assignment instead."), { status: 422 });
    }
    if (!a.active) continue;
    const teacher = byId(finalState.users, a.teacherId);
    const subject = byId(finalState.subjects, a.subjectId);
    const classArm = byId(finalState.classArms, a.classArmId);
    const session = byId(finalState.sessions, a.sessionId);
    const term = byId(finalState.terms, a.termId);
    if (!teacher || teacher.role !== "TEACHER" || teacher.active === false) throw Object.assign(new Error("Assignment requires an active teacher account."), { status: 422 });
    if (!subject || subject.active === false) throw Object.assign(new Error("Assignment requires an active subject."), { status: 422 });
    if (!classArm || classArm.active === false) throw Object.assign(new Error("Assignment requires an active class."), { status: 422 });
    if (!session || !term || term.sessionId !== a.sessionId || !a.sessionId || !a.termId) throw Object.assign(new Error("Assignment session and term must exist and belong together."), { status: 422 });
    if (!(subject.sectionIds || []).includes(classArm.sectionId)) throw Object.assign(new Error("The subject is not applicable to the selected class section."), { status: 422 });
    if (classArm.departmentId) {
      const classDepartment = byId(finalState.departments, classArm.departmentId);
      if (!classDepartment || classDepartment.sectionId !== classArm.sectionId) throw Object.assign(new Error("The class department must belong to the class section."), { status: 422 });
      if ((subject.departmentIds || []).length && !subject.departmentIds.includes(classArm.departmentId)) throw Object.assign(new Error("The subject is not applicable to the selected class department."), { status: 422 });
    }
  }
  const changedKeys = new Set(changedTeacher.filter((a) => a.active).map((a) => [a.subjectId, a.classArmId, a.sessionId, a.termId].join("::")));
  const groups = new Map();
  (finalState.teacherAssignments || []).filter((a) => a && a.active).forEach((a) => {
    const key = [a.subjectId, a.classArmId, a.sessionId, a.termId].join("::");
    if (!changedKeys.has(key)) return;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(a);
  });
  for (const group of groups.values()) {
    const teachers = new Set(group.map((a) => a.teacherId));
    if (teachers.size !== group.length) throw Object.assign(new Error("Duplicate active teacher assignment detected."), { status: 422 });
    if (group.length > 1 && !group.every((a) => a.coTeaching === true)) throw Object.assign(new Error("Multiple teachers may share a subject/class/term only when co-teaching is enabled on every assignment."), { status: 422 });
  }

  const oldForms = new Map((serverState.formTeacherAssignments || []).map((a) => [a.id, a]));
  const changedForms = (finalState.formTeacherAssignments || []).filter((a) => !oldForms.has(a.id) || jstr(oldForms.get(a.id)) !== jstr(a));
  for (const a of changedForms) {
    const before = oldForms.get(a.id);
    if (before && ["teacherId", "classArmId", "sessionId"].some((key) => before[key] !== a[key])) {
      throw Object.assign(new Error("A form-teacher assignment's teacher, class and session cannot be edited. Deactivate it and create a new assignment instead."), { status: 422 });
    }
    if (!a.active) continue;
    const teacher = byId(finalState.users, a.teacherId);
    const classArm = byId(finalState.classArms, a.classArmId);
    if (!teacher || teacher.role !== "TEACHER" || teacher.active === false || !classArm || classArm.active === false) throw Object.assign(new Error("Form-teacher assignment requires an active teacher and active class."), { status: 422 });
    if (a.sessionId && !byId(finalState.sessions, a.sessionId)) throw Object.assign(new Error("Form-teacher assignment references an unknown session."), { status: 422 });
  }
}

/* ---------------- authorization: reconcile, don't reject ---------------- */

// Only these school-record fields are writable by PRINCIPAL and ACADEMIC_SUPERVISOR.
// Shared configuration (school identity, sessions, grading, assignments, etc.) is
// deliberately read-only for these roles. Unknown/future fields fail closed.
const ACADEMIC_WRITE_KEYS = [
  "students", "scores", "classSubjectStatus", "classApproval",
  "studentComments", "domainScores", "attendance", "subjectProgress", "users",
];


function jstr(v) { return JSON.stringify(v === undefined ? null : v); }

function byId(arr, id) { return (arr || []).find((x) => x && x.id === id) || null; }

function studentClassArmId(serverState, incomingState, studentId) {
  const s = byId(incomingState.students, studentId) || byId(serverState.students, studentId);
  return s ? s.classArmId : null;
}

function deepClone(v) { return JSON.parse(JSON.stringify(v)); }

/**
 * Overlay changes onto an id-keyed array, but only where `isAllowed`
 * (given the record in question) says the acting user may touch it.
 * Anything they're not allowed to touch (an edit, an addition, or a
 * deletion) is silently kept at the server's current value instead of
 * failing the whole save - a Form Teacher's legitimate save should never
 * be blocked by, say, a different teacher's unrelated record having moved
 * on since this teacher's browser last fetched.
 */
function overlayArrayById(serverArr, payloadArr, isAllowed) {
  serverArr = serverArr || []; payloadArr = payloadArr || [];
  const payloadMap = {};
  payloadArr.forEach((r) => { if (r && r.id) payloadMap[r.id] = r; });
  const result = {};
  const order = [];

  serverArr.forEach((rec) => {
    if (!rec || !rec.id) return;
    order.push(rec.id);
    const incoming = payloadMap[rec.id];
    if (incoming === undefined) {
      // payload wants to delete this record
      result[rec.id] = isAllowed(rec) ? null : rec;
      return;
    }
    if (jstr(incoming) === jstr(rec)) { result[rec.id] = rec; return; }
    result[rec.id] = (isAllowed(incoming) || isAllowed(rec)) ? incoming : rec;
  });

  payloadArr.forEach((rec) => {
    if (!rec || !rec.id || rec.id in result) return; // new record
    if (isAllowed(rec)) { result[rec.id] = rec; order.push(rec.id); }
  });

  return order.map((id) => result[id]).filter((r) => r !== null);
}

/**
 * Same idea as overlayArrayById, for the key -> value maps
 * (classSubjectStatus, classApproval, studentComments, domainScores,
 * attendance). `isAllowed(key)` decides whether this actor may touch that
 * key at all; the optional publish-gate params additionally block a
 * disallowed PUBLISHED/reopen transition even on a key the actor otherwise
 * owns (e.g. their own form class), keeping just that transition at the
 * server's current value instead of failing the whole save.
 */
function overlayAssignedScoreRecords(serverArr, payloadArr, isAllowed) {
  serverArr = serverArr || [];
  payloadArr = payloadArr || [];
  const incomingById = new Map();
  payloadArr.forEach((r) => { if (r && r.id) incomingById.set(r.id, r); });
  const result = [];
  const seen = new Set();
  const sameScope = (a, b) => ["studentId", "subjectId", "classArmId", "sessionId", "termId"].every((k) => a[k] === b[k]);
  serverArr.forEach((before) => {
    if (!before || !before.id) return;
    seen.add(before.id);
    const after = incomingById.get(before.id);
    if (!after) {
      if (!isAllowed(before)) result.push(before);
      return;
    }
    if (jstr(before) === jstr(after)) { result.push(before); return; }
    if (isAllowed(before) && isAllowed(after) && sameScope(before, after)) result.push(after);
    else result.push(before);
  });
  payloadArr.forEach((after) => {
    if (!after || !after.id || seen.has(after.id)) return;
    if (isAllowed(after)) result.push(after);
  });
  return result;
}

function overlayMapByKey(serverMap, payloadMap, isAllowed, publishGate) {
  serverMap = serverMap || {}; payloadMap = payloadMap || {};
  const result = Object.assign({}, serverMap);
  const keys = new Set([...Object.keys(serverMap), ...Object.keys(payloadMap)]);
  keys.forEach((key) => {
    const before = serverMap[key];
    const after = payloadMap[key];
    if (jstr(before) === jstr(after)) return;
    if (!isAllowed(key)) return; // not theirs - keep server's value
    if (publishGate && !publishGate(before, after)) return; // disallowed publish/reopen - keep server's value
    if (after === undefined) delete result[key];
    else result[key] = after;
  });
  return result;
}

function publishGateForStatusString(canPublish, canReopen) {
  return function (before, after) {
    const beforeStatus = before || "PENDING";
    if (after === "PUBLISHED" && !canPublish) return false;
    if (beforeStatus === "PUBLISHED" && after !== "PUBLISHED" && !canReopen) return false;
    return true;
  };
}
function publishGateForApprovalObject(canPublish, canReopen) {
  return function (before, after) {
    const beforeStatus = (before && before.status) || "IN_PROGRESS";
    const afterStatus = after && after.status;
    if (afterStatus === "PUBLISHED" && !canPublish) return false;
    if (beforeStatus === "PUBLISHED" && afterStatus !== "PUBLISHED" && !canReopen) return false;
    return true;
  };
}

/** A user may only ever change their OWN record, and only these fields. */
function overlayOwnUserRecord(serverUsers, payloadUsers, actingUser) {
  serverUsers = serverUsers || [];
  const payloadMap = {};
  (payloadUsers || []).forEach((u) => { if (u && u.id) payloadMap[u.id] = u; });
  const allowedFields = ["name", "password", "passwordHash", "photo", "signature"];
  return serverUsers.map((u) => {
    if (u.id !== actingUser.id) return u; // everyone else's record: untouched
    const incoming = payloadMap[u.id];
    if (!incoming) return u;
    const merged = Object.assign({}, u);
    allowedFields.forEach((f) => { if (f in incoming) merged[f] = incoming[f]; });
    return merged;
  });
}

/**
 * UPGRADE (security): server-side guard so only a SUPER_ADMIN can touch
 * SUPER_ADMIN accounts. Applied to ADMIN saves. Existing SUPER_ADMIN records
 * are always kept exactly as the server holds them; anyone newly labelled
 * SUPER_ADMIN is reverted to their stored record (or dropped if brand new).
 */
function protectSuperAdmins(serverUsers, outUsers) {
  serverUsers = serverUsers || [];
  const supers = {};
  const serverById = {};
  serverUsers.forEach((u) => { if (u && u.id) { serverById[u.id] = u; if (u.role === "SUPER_ADMIN") supers[u.id] = u; } });
  const seen = {};
  const result = [];
  (outUsers || []).forEach((u) => {
    if (!u || !u.id) return;
    if (supers[u.id]) { result.push(supers[u.id]); seen[u.id] = true; return; }   // untouchable
    if (u.role === "SUPER_ADMIN") {                                               // newly minted / promoted
      if (serverById[u.id]) result.push(serverById[u.id]);                        // revert to stored record
      return;                                                                     // brand new: dropped
    }
    result.push(u);
  });
  Object.keys(supers).forEach((id) => { if (!seen[id]) result.push(supers[id]); }); // un-delete
  return result;
}

/**
 * The real backend authorization for state-save.js. Returns the state that
 * will actually be written - NOT a throw-or-allow gate. Starts from the
 * freshest server state and layers in only the specific, validated changes
 * this role is allowed to make; everything else (including other people's
 * concurrent, unrelated work) is left exactly as it was in the database.
 * This is what makes it safe to run on every save, every time, regardless
 * of whether the caller's copy of the shared document happens to be
 * perfectly current - which, in a real live multi-user school, it almost
 * never is.
 */
function buildAuthorizedState(auth, serverState, payload, wasStale) {
  const { user } = auth;
  const role = user.role;

  const appendOnly = {
    auditLog: mergeAppendOnly(serverState.auditLog, payload.auditLog),
    notifications: mergeAppendOnly(serverState.notifications, payload.notifications),
  };

  if (role === "SUPER_ADMIN" || role === "ADMIN") {
    const base = wasStale ? mergeStale(serverState, payload) : payload;
    const result = Object.assign({}, base, appendOnly);
    // UPGRADE (security): an ADMIN may manage users, but must never be able to
    // create, promote, demote, edit or delete a SUPER_ADMIN account.
    if (role === "ADMIN") result.users = protectSuperAdmins(serverState.users, result.users);
    preserveAssignmentHistory(serverState, result);
    protectTeachersWithAssignmentHistory(serverState, result);
    protectSubjectsWithAcademicHistory(serverState, result);
    validateSubjectChanges(serverState, result);
    validateAssignmentChanges(serverState, result);
    return result;
  }

  // UPGRADE: Proprietor (oversight) and Accountant are read-only on the school record. Their
  // only permitted change is their own profile; fee data lives in its own tables, not here.
  if (role === "PROPRIETOR" || role === "ACCOUNTANT") {
    const readOnly = deepClone(serverState);
    Object.assign(readOnly, appendOnly);
    readOnly.users = overlayOwnUserRecord(serverState.users, payload.users, user);
    return readOnly;
  }

  const canPublish = role === "PRINCIPAL"; // SUPER_ADMIN/ADMIN handled above
  const canReopen = false; // only SUPER_ADMIN/ADMIN, handled above

  const formClassArmIds = (serverState.formTeacherAssignments || [])
    .filter((a) => a.teacherId === user.id && a.active).map((a) => a.classArmId);
  const subjectAssignments = (serverState.teacherAssignments || [])
    .filter((a) => a.teacherId === user.id && a.active);
  function isMyFormClassArm(id) { return formClassArmIds.indexOf(id) > -1; }
  function isMySubjectClassPair(subjectId, classArmId, sessionId, termId) {
    const subject = byId(serverState.subjects, subjectId);
    const classArm = byId(serverState.classArms, classArmId);
    if (!subject || subject.active === false || !classArm || classArm.active === false) return false;
    return subjectAssignments.some((a) => a.subjectId === subjectId && a.classArmId === classArmId &&
      (sessionId == null ? a.sessionId == null : a.sessionId === sessionId) &&
      (termId == null ? a.termId == null : a.termId === termId));
  }
  function isMySubjectRecord(rec) {
    return !!rec && isMySubjectClassPair(rec.subjectId, rec.classArmId, rec.sessionId, rec.termId);
  }
  function isMySubjectStatusKey(key) {
    const parts = String(key).split("::");
    return parts.length >= 4 && isMySubjectClassPair(parts[1], parts[0], parts[2], parts[3]);
  }

  const finalState = deepClone(serverState);
  Object.assign(finalState, appendOnly);

  if (role === "PRINCIPAL" || role === "ACADEMIC_SUPERVISOR") {
    // Whole-school academic access, but settings-type collections and
    // publish/reopen are still gated - matches canManageSettings()/
    // canPublish() being false for these roles client-side.
    ACADEMIC_WRITE_KEYS.forEach((key) => {
      // Missing fields are not writes. This fixed allowlist prevents shared
      // settings, runtime metadata, and unknown/future properties from being
      // copied from a client-controlled payload into the persisted record.
      if (!Object.prototype.hasOwnProperty.call(payload, key)) return;
      if (key === "users") { finalState.users = overlayOwnUserRecord(serverState.users, payload.users, user); return; }
      if (key === "classSubjectStatus") {
        finalState.classSubjectStatus = overlayMapByKey(
          serverState.classSubjectStatus, payload.classSubjectStatus,
          () => true, publishGateForStatusString(canPublish, canReopen)
        );
        return;
      }
      if (key === "classApproval") {
        finalState.classApproval = overlayMapByKey(
          serverState.classApproval, payload.classApproval,
          () => true, publishGateForApprovalObject(canPublish, canReopen)
        );
        return;
      }
      if (MERGE_BY_ID_COLLECTIONS.indexOf(key) > -1) { finalState[key] = mergeArraysById(serverState[key], payload[key]); return; }
      if (MERGE_BY_KEY_MAPS.indexOf(key) > -1) { finalState[key] = Object.assign({}, serverState[key] || {}, payload[key] || {}); return; }
      finalState[key] = payload[key];
    });
    return finalState;
  }

  // TEACHER: narrowest role - only these collections, each validated
  // record-by-record against real assignments in serverState (never the
  // client's own possibly-stale claim about its assignments).
  finalState.scores = overlayAssignedScoreRecords(serverState.scores, payload.scores, isMySubjectRecord);
  finalState.classSubjectStatus = overlayMapByKey(
    serverState.classSubjectStatus, payload.classSubjectStatus,
    (key) => { const parts = key.split("::"); return isMyFormClassArm(parts[0]) || isMySubjectStatusKey(key); },
    publishGateForStatusString(canPublish, canReopen)
  );
  finalState.classApproval = overlayMapByKey(
    serverState.classApproval, payload.classApproval,
    (key) => isMyFormClassArm(key.split("::")[0]),
    publishGateForApprovalObject(canPublish, canReopen)
  );
  // "Progress submitted" notes: only the teacher assigned to that subject/class may write them.
  finalState.subjectProgress = overlayMapByKey(
    serverState.subjectProgress, payload.subjectProgress,
    isMySubjectStatusKey
  );
  ["studentComments", "domainScores", "attendance"].forEach((mapKey) => {
    finalState[mapKey] = overlayMapByKey(serverState[mapKey], payload[mapKey], (key) => {
      const studentId = key.split("::")[0];
      const classArmId = studentClassArmId(serverState, payload, studentId);
      return !!classArmId && isMyFormClassArm(classArmId);
    });
  });
  finalState.students = overlayArrayById(serverState.students, payload.students, (rec) => isMyFormClassArm(rec.classArmId));
  finalState.users = overlayOwnUserRecord(serverState.users, payload.users, user);

  return finalState;
}


module.exports = {
  sanitizeStateForClient,
  hashIncomingPasswords,
  preserveExistingPasswordHashes,
  mergeStale,
  mergeAppendOnly,
  buildAuthorizedState,
  protectSuperAdmins,
  validateAssignmentChanges,
  validateSubjectChanges,
  preserveAssignmentHistory,
  protectTeachersWithAssignmentHistory,
  protectSubjectsWithAcademicHistory,
};
