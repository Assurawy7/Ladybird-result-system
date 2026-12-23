/* Timetable version history + restore-as-new-draft. FAKE in-memory database (no PostgreSQL in this sandbox);
   proves the service/handler logic, not real SQL. Real-SQL equivalents belong in tests/db (CI). */
"use strict";
const path = require("path");
const root = path.join(__dirname, "../netlify/functions");
let pass = 0, fail = 0;
const t = (n, c) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n); };
const mock = (f, e) => { const id = require.resolve(path.join(root, f)); require.cache[id] = { id, filename: id, loaded: true, exports: e }; };

class FeesError extends Error { constructor(status, message, code) { super(message); this.status = status; this.code = code; } }
let DB;
function freshDb() {
  return {
    school: { classes: [{ id: "c1", name: "JSS 1" }], subjects: [{ id: "s1", name: "English" }, { id: "s2", name: "Maths" }],
      users: [{ id: "t1", name: "Teacher One", role: "TEACHER", active: true }, { id: "t2", name: "Teacher Two", role: "TEACHER", active: true }],
      ta: [{ active: true, teacherId: "t1", subjectId: "s1", classArmId: "c1" }, { active: true, teacherId: "t2", subjectId: "s2", classArmId: "c1" }], fta: [] },
    versions: [{ id: "tt_pub", title: "Term 1 timetable", status: "PUBLISHED", created_at: "2026-09-01", published_at: "2026-09-02" },
               { id: "tt_old", title: "Old", status: "ARCHIVED", created_at: "2026-01-01", published_at: "2026-01-02" },
               { id: "tt_draft", title: "WIP", status: "DRAFT", created_at: "2026-10-01", published_at: null },
               { id: "tt_empty", title: "Empty", status: "PUBLISHED", created_at: "2026-02-01", published_at: "2026-02-02" }],
    slots: [{ id: "a1", version_id: "tt_pub", day_of_week: 1, period_no: 1, starts_at: "08:00:00", ends_at: "08:40:00", class_arm_id: "c1", subject_id: "s1", teacher_id: "t1", room: "A1" },
            { id: "a2", version_id: "tt_pub", day_of_week: 1, period_no: 2, starts_at: "08:40:00", ends_at: "09:20:00", class_arm_id: "c1", subject_id: "s2", teacher_id: "t2", room: null },
            { id: "o1", version_id: "tt_old", day_of_week: 3, period_no: 1, starts_at: "09:00:00", ends_at: "09:40:00", class_arm_id: "c1", subject_id: "s1", teacher_id: "t1", room: "B2" },
            { id: "d1", version_id: "tt_draft", day_of_week: 2, period_no: 1, starts_at: "08:00:00", ends_at: "08:40:00", class_arm_id: "c1", subject_id: "s1", teacher_id: "t1", room: null }],
    audit: [], sqlLog: [],
  };
}
const q = async (sql, p) => {
  const s = sql.replace(/\s+/g, " ").trim(); p = p || []; DB.sqlLog.push(s);
  if (/FROM school_state WHERE id=1/.test(s)) { const x = DB.school; return { rows: [{ classes: x.classes, subjects: x.subjects, users: x.users, ta: x.ta, fta: x.fta }] }; }
  if (/^SELECT id,title,status,created_at,created_by FROM tt_versions WHERE id=\$1$/.test(s)) return { rows: DB.versions.filter((v) => v.id === p[0]).map((v) => ({ id: v.id, title: v.title, status: v.status, created_at: v.created_at, created_by: v.created_by })) };
  if (/^SELECT id,title,status FROM tt_versions WHERE id=\$1$/.test(s)) return { rows: DB.versions.filter((v) => v.id === p[0]).map((v) => ({ id: v.id, title: v.title, status: v.status })) };
  if (/^SELECT id,status(?:,created_by)? FROM tt_versions WHERE id=\$1 FOR UPDATE/.test(s)) return { rows: DB.versions.filter((v) => v.id === p[0]).map((v) => ({ id: v.id, status: v.status, created_by: v.created_by })) };
  if (/FROM tt_slots WHERE version_id=\$1 ORDER BY day_of_week/.test(s)) return { rows: DB.slots.filter((x) => x.version_id === p[0]) };
  if (/^SELECT id,title FROM tt_versions WHERE status='PUBLISHED'/.test(s)) { const v=DB.versions.filter((x)=>x.status==="PUBLISHED").sort((a,b)=>String(b.published_at).localeCompare(String(a.published_at)))[0]; return { rows: v?[{id:v.id,title:v.title}]:[] }; }
  if (/^INSERT INTO tt_versions\(id,status,created_by,title\)/.test(s)) { DB.versions.push({ id: p[0], status: "DRAFT", created_by: p[1], title: p[2], created_at: "now", published_at: null }); return { rows: [] }; }
  if (/^INSERT INTO tt_slots/.test(s)) {
    if (DB.slots.some((x) => x.id === p[0])) throw new Error("duplicate key value violates unique constraint tt_slots_pkey");
    DB.slots.push({ id: p[0], version_id: p[1], day_of_week: p[2], period_no: p[3], starts_at: p[4], ends_at: p[5], class_arm_id: p[6], subject_id: p[7], teacher_id: p[8], room: p[9] }); return { rows: [] };
  }
  if (/^INSERT INTO audit_events/.test(s)) {
    if (/'DRAFT_RESTORED_FROM'/.test(s)) DB.audit.push({ action: "DRAFT_RESTORED_FROM", subject: p[2], details: JSON.parse(p[3]) });   // action is a SQL literal here
    else DB.audit.push({ action: p[2], subject: p[3], details: p[4] ? JSON.parse(p[4]) : null });
    return { rows: [] };
  }
  if (/status IN \('PUBLISHED','ARCHIVED'\)/.test(s)) {
    const rows = DB.versions.filter((v) => v.status === "PUBLISHED" || v.status === "ARCHIVED").map((v) => Object.assign({}, v, { slots: DB.slots.filter((x) => x.version_id === v.id).length }));
    rows.sort((a, b) => String(b.published_at).localeCompare(String(a.published_at))); return { rows };
  }
  if (/^SELECT count\(\*\)::int AS n FROM tt_slots/.test(s)) return { rows: [{ n: DB.slots.filter((x) => x.version_id === p[0]).length }] };
  if (/^UPDATE tt_versions SET status='ARCHIVED'/.test(s)) { DB.versions.filter((v)=>v.status==="PUBLISHED"&&v.id!==p[0]).forEach((v)=>v.status="ARCHIVED"); return { rows: [] }; }
  if (/^UPDATE tt_versions SET status='PUBLISHED'/.test(s)) { DB.versions.find((v) => v.id === p[0]).status = "PUBLISHED"; return { rows: [] }; }
  if (/^DELETE FROM tt_slots/.test(s)) { DB.slots = DB.slots.filter((x) => x.version_id !== p[0]); return { rows: [] }; }
  if (/^UPDATE tt_versions SET title/.test(s)) return { rows: [] };
  throw new Error("UNEXPECTED SQL in fake: " + s.slice(0, 90));
};
mock("_db.js", { query: q, withTransaction: async (fn) => { const snapV = JSON.stringify(DB.versions), snapS = JSON.stringify(DB.slots); try { return await fn({ query: q }); } catch (e) { DB.versions = JSON.parse(snapV); DB.slots = JSON.parse(snapS); throw e; } } });
mock("_fees-service.js", { FeesError });
let AUTH = null;
mock("_auth.js", { getAuthedUserLight: async () => AUTH });
const T = require(path.join(root, "_timetable-service.js"));
const H = require(path.join(root, "timetable.js")).handler;
const admin = { id: "u-admin", role: "ADMIN", name: "Admin" }, teacher = { id: "t1", role: "TEACHER", name: "T" };
const rej = async (p) => { try { await p; return null; } catch (e) { return e; } };

(async () => {
  DB = freshDb();
  let r = await T.listVersions(admin);
  t("V1 lists published and archived versions with period counts, newest first, drafts excluded", r.versions.map((v) => v.id).join() === "tt_pub,tt_empty,tt_old" && r.versions[0].slots === 2 && r.versions[2].slots === 1);
  t("V2 a teacher cannot list versions (403)", (await rej(T.listVersions(teacher))).status === 403);

  const before = JSON.stringify(DB.slots.filter((x) => x.version_id === "tt_pub"));
  r = await T.restoreVersion(admin, { versionId: "tt_pub" });
  const nv = DB.versions.find((v) => v.id === r.versionId);
  t("R1 restoring a PUBLISHED version creates a NEW DRAFT", nv && nv.status === "DRAFT" && r.status === "DRAFT" && r.restoredFrom === "tt_pub" && r.versionId !== "tt_pub");
  t("R2 the draft is titled from the source", nv.title === "Restored: Term 1 timetable");
  const ns = DB.slots.filter((x) => x.version_id === r.versionId);
  t("R3 all periods were copied faithfully (day, period, times, class, subject, teacher, room)", ns.length === 2 && ns.some((x) => x.period_no === 1 && x.teacher_id === "t1" && x.room === "A1" && x.starts_at === "08:00" && x.ends_at === "08:40") && ns.some((x) => x.period_no === 2 && x.subject_id === "s2" && x.room === null));
  t("R4 every copied period has a fresh id (originals are primary keys)", ns.every((x) => !["a1", "a2"].includes(x.id)) && new Set(ns.map((x) => x.id)).size === 2);
  t("R5 the source version and its periods are completely unchanged", JSON.stringify(DB.slots.filter((x) => x.version_id === "tt_pub")) === before && DB.versions.find((v) => v.id === "tt_pub").status === "PUBLISHED");
  t("R6 an audit record names the source version", DB.audit.some((a) => a.action === "DRAFT_RESTORED_FROM" && a.subject === r.versionId && a.details.sourceVersionId === "tt_pub"));
  const rOld = await T.restoreVersion(admin, { versionId: "tt_old" });
  t("R7 restoring an ARCHIVED version works too (new draft, its own period copied)", rOld.status === "DRAFT" && rOld.restoredFrom === "tt_old" && DB.slots.some((x) => x.version_id === rOld.versionId && x.room === "B2" && x.period_no === 1));
  t("R8 no write ever targeted the source version (no UPDATE/DELETE on it)", !DB.sqlLog.some((s) => /^(UPDATE|DELETE)/.test(s) && /tt_pub/.test(s)));

  const pub = await T.publish(admin, { versionId: r.versionId });
  t("R9 the restored draft can be reviewed and published through the normal path", pub.status === "PUBLISHED" && DB.versions.find((v) => v.id === r.versionId).status === "PUBLISHED");
  t("R10 the previously published version is retained as immutable ARCHIVED history", DB.versions.find((v) => v.id === "tt_pub").status === "ARCHIVED");


  // Form Teacher editing: clone the whole published version, permit changes
  // only inside the assigned class, and retain all other classes unchanged.
  DB = freshDb();
  DB.school.classes.push({ id: "c2", name: "JSS 2" });
  DB.school.ta.push(
    { active: true, teacherId: "t2", subjectId: "s2", classArmId: "c2" },
    { active: true, teacherId: "t1", subjectId: "s1", classArmId: "c2" }
  );
  DB.school.fta = [{ active: true, teacherId: "t1", classArmId: "c1" }];
  DB.slots.push({ id: "a3", version_id: "tt_pub", day_of_week: 2, period_no: 1, starts_at: "08:00:00", ends_at: "08:40:00", class_arm_id: "c2", subject_id: "s2", teacher_id: "t2", room: "C2" });
  const teacherDraft = await T.clonePublishedForEdit(teacher);
  const teacherLoaded = await T.getDraft(teacher, teacherDraft.versionId);
  t("FT1 a Form Teacher can clone the published whole-school timetable into a new draft", teacherDraft.status === "DRAFT" && teacherLoaded.slots.length === 3);
  const editedSlots = teacherLoaded.slots.map(x => x.classArmId === "c1" && x.periodNo === 1 ? Object.assign({}, x, { subjectId: "s2", teacherId: "t2" }) : x);
  const teacherSaved = await T.saveDraft(teacher, { versionId: teacherDraft.versionId, title: "Form Teacher revision", slots: editedSlots });
  t("FT2 a Form Teacher can save an assigned-class change while preserving all other classes", teacherSaved.slots === 3 && DB.slots.some(x => x.version_id === teacherDraft.versionId && x.class_arm_id === "c2" && x.teacher_id === "t2"));
  const tamperedSlots = editedSlots.map(x => x.classArmId === "c2" ? Object.assign({}, x, { subjectId: "s1", teacherId: "t1" }) : x);
  let e = await rej(T.saveDraft(teacher, { versionId: teacherDraft.versionId, title: "Tampered", slots: tamperedSlots }));
  t("FT3 a Form Teacher cannot alter an unassigned class even when the replacement teacher is otherwise valid", e && e.status === 403 && e.code === "FORM_TEACHER_SCOPE");
  const teacherPublished = await T.publish(teacher, { versionId: teacherDraft.versionId });
  t("FT4 the Form Teacher can publish their revision for the whole school while the old version is archived", teacherPublished.status === "PUBLISHED" && DB.versions.find(v => v.id === "tt_pub").status === "ARCHIVED");

  // A Form Teacher may create the first timetable when no published version exists.
  DB = freshDb();
  DB.versions.forEach(v => { if (v.status === "PUBLISHED") v.status = "ARCHIVED"; });
  DB.school.fta = [{ active: true, teacherId: "t1", classArmId: "c1" }];
  const blankDraft = await T.clonePublishedForEdit(teacher);
  t("FT5 a Form Teacher can start a blank draft when the school has no published timetable", blankDraft.status === "DRAFT" && blankDraft.slots === 0 && blankDraft.sourceVersionId === null);
  const initialSaved = await T.saveDraft(teacher, { versionId: blankDraft.versionId, title: "Initial timetable", slots: [
    { dayOfWeek: 1, periodNo: 1, startsAt: "08:00", endsAt: "08:40", classArmId: "c1", subjectId: "s1", teacherId: "t1", room: "" }
  ] });
  const initialPublished = await T.publish(teacher, { versionId: blankDraft.versionId });
  t("FT6 the initial Form Teacher timetable can be saved and published for the whole school", initialSaved.slots === 1 && initialPublished.status === "PUBLISHED");
  // failure paths (the Form Teacher assignment above must not leak into the plain-teacher checks)
  DB.school.fta = [];
  e = await rej(T.restoreVersion(admin, { versionId: "tt_draft" })); t("F1 restoring a DRAFT is refused (409 ALREADY_DRAFT)", e && e.status === 409 && e.code === "ALREADY_DRAFT");
  e = await rej(T.restoreVersion(admin, { versionId: "nope" })); t("F2 unknown version -> 404", e && e.status === 404);
  e = await rej(T.restoreVersion(admin, {})); t("F3 missing version id -> 400", e && e.status === 400);
  e = await rej(T.restoreVersion(teacher, { versionId: "tt_pub" })); t("F4 a teacher cannot restore (403)", e && e.status === 403);
  { const n = DB.sqlLog.length; e = await rej(T.restoreVersion(teacher, { versionId: "does-not-exist" }));
    t("F4a an unauthorised caller gets 403 (not 404) for an unknown id and NO database query is issued (no existence probing)", e && e.status === 403 && DB.sqlLog.length === n);
    const n2 = DB.sqlLog.length; e = await rej(T.listVersions(teacher)); t("F4c listVersions refuses a caller who is neither a manager nor an assigned Form Teacher (403) and writes nothing", e.status === 403 && DB.sqlLog.slice(n2).every((q) => /^\s*SELECT/i.test(typeof q === "string" ? q : (q && q.sql) || ""))); }
  e = await rej(T.restoreVersion({ id: "p", role: "PRINCIPAL" }, { versionId: "tt_pub" })); t("F4b principals cannot restore either (managers only)", e && e.status === 403);
  e = await rej(T.restoreVersion(admin, { versionId: "tt_empty" })); t("F5 a version with no periods -> 400", e && e.status === 400);

  const draftsBefore = DB.versions.filter((v) => v.status === "DRAFT").length, slotsBefore = DB.slots.length;
  DB.school.users.find((u) => u.id === "t2").active = false;     // a teacher left since this timetable was published
  e = await rej(T.restoreVersion(admin, { versionId: "tt_pub" }));
  t("F6 a version that is no longer valid (teacher deactivated) is refused with 409 RESTORE_INVALID", e && e.status === 409 && e.code === "RESTORE_INVALID" && /no longer be restored/.test(e.message));
  t("F7 the refused restore left NO partial draft or slots behind", DB.versions.filter((v) => v.status === "DRAFT").length === draftsBefore && DB.slots.length === slotsBefore);

  // handler
  DB = freshDb(); AUTH = { user: { id: "u-admin", role: "ADMIN", username: "a" } };
  let res = await H({ httpMethod: "GET", queryStringParameters: { action: "versions" }, headers: {} });
  t("H1 GET ?action=versions returns the list", res.statusCode === 200 && JSON.parse(res.body).versions.length === 3);
  res = await H({ httpMethod: "POST", headers: { origin: "https://evil.example", host: "school.example" }, body: JSON.stringify({ action: "restore-version", versionId: "tt_pub" }) });
  t("H2 a cross-site restore is refused (403) and creates nothing", res.statusCode === 403 && DB.versions.length === 4);
  res = await H({ httpMethod: "POST", headers: {}, body: JSON.stringify({ action: "restore-version", versionId: "tt_pub" }) });
  t("H3 POST restore-version succeeds same-origin", res.statusCode === 200 && JSON.parse(res.body).status === "DRAFT");
  AUTH = { user: { id: "t1", role: "TEACHER", username: "t" } };
  res = await H({ httpMethod: "POST", headers: {}, body: JSON.stringify({ action: "restore-version", versionId: "tt_pub" }) });
  t("H4 a teacher gets 403 through the handler", res.statusCode === 403);
  AUTH = null; res = await H({ httpMethod: "GET", queryStringParameters: { action: "versions" }, headers: {} });
  t("H5 signed-out request gets 401", res.statusCode === 401);

  // UI wiring (static)
  const ui = require("fs").readFileSync(path.join(__dirname, "../source/34-timetable.js"), "utf8");
  t("U1 UI exposes load + restore functions and a confirm step", /function loadTimetableVersions\(/.test(ui) && /function restoreTimetableVersion\(/.test(ui) && /window\.confirm\("Copy this version/.test(ui) && /action:"restore-version"/.test(ui));
  t("U2 the manager screen renders the versions card", /Previous timetable versions/.test(ui));
  t("U3 Form Teachers see the scoped timetable editor", ui.includes('var canEdit=manager||(user.role==="TEACHER"&&formIds.length>0)') && ui.includes("timetableEditableClassArms"));
  t("U4 a published timetable is cloned into a draft before editing", ui.includes("function beginPublishedTimetableEdit(") && ui.includes('action:"edit-published"'));
  t("U5 clearing a class can remove its periods while preserving the rest of the draft", ui.includes('if(!slots.length&&!allSlots.length)'));
  console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})().catch((x) => { console.error(x); process.exit(1); });
