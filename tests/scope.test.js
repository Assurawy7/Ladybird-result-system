/* UPGRADE D1 - role-scoped reads. Mocked DB (no real Postgres here). */
const fs = require("fs"), vm = require("vm"), path = require("path"), Module = require("module"), zlib = require("zlib");
const R = path.join(__dirname, "..");
const DB = { state: null, revision: 5, sessions: {} };
{ const o = Module._load; Module._load = function (rq, ...a) {
  if (rq === "@neondatabase/serverless") return { Pool: class {}, neonConfig: {} };
  if (rq === "ws") return function () {};
  if (rq === "bcryptjs") return { hash: async (p) => "H:" + p, compare: async () => true, hashSync: (p) => "H:" + p };
  if (rq === "./_db") return { query: async (sql, p) => {
      if (/SELECT revision, updated_at FROM school_state/.test(sql)) return { rows: [{ revision: DB.revision, updated_at: "t" + DB.revision }] };
      if (/SELECT state, revision, updated_at FROM school_state/.test(sql)) return { rows: [{ state: JSON.parse(JSON.stringify(DB.state)), revision: DB.revision, updated_at: "t" + DB.revision }] };
      if (/FROM sessions/.test(sql)) { const u = DB.sessions[p[0]]; return { rows: u ? [{ user_id: u }] : [] }; }
      throw new Error("unmocked SQL " + sql.slice(0, 60)); }, withTransaction: async () => ({}) };
  return o.call(this, rq, ...a); }; }
let pass = 0, fail = 0; const t = (n, c, x) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c || !x ? "" : "  -> " + x)); };
const clone = (v) => JSON.parse(JSON.stringify(v));
const ctx = { console, Date, JSON, Promise, Object, Array, Math, Set, String, Number,
  document: { getElementById: () => null, querySelectorAll: () => [], addEventListener() {}, createElement: () => ({ style: {} }), body: { appendChild() {} } },
  localStorage: { setItem() {}, getItem() { return null; }, removeItem() {} }, navigator: { onLine: true }, window: { addEventListener() {}, confirm: () => true }, alert() {},
  setTimeout: () => 0, clearTimeout() {}, setInterval() { return 1; }, clearInterval() {}, fetch: () => Promise.reject(new Error("x")) };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(R + "/app.js", "utf8"), ctx);
const build = (b, c) => vm.runInContext("deltaBuild", ctx)(b, c);
const { applyPatch } = require(R + "/netlify/functions/_patch.js");
const S = require(R + "/netlify/functions/_state.js");
const SC = require(R + "/netlify/functions/_scope.js");

const U = (id, role, name, extra) => Object.assign({ id, role, name, active: true, username: id + "-login", passwordHash: "SECRET-" + id, photo: "", signature: "" }, extra || {});
const world = () => ({
  school: { name: "Ladybird", motto: "M" }, rankingConfig: { basis: "average" }, isDemoData: false, __app: "ladybird", __version: 3, currentSessionId: "s1", currentTermId: "t1",
  users: [U("sa", "SUPER_ADMIN", "Boss"), U("ad", "ADMIN", "Adm"), U("pr", "PRINCIPAL", "Prin"), U("su", "ACADEMIC_SUPERVISOR", "Sup"),
    U("t1", "TEACHER", "Eng Teacher"), U("t2", "TEACHER", "Form Teacher A"), U("t3", "TEACHER", "Idle Teacher"), U("t4", "TEACHER", "Form Teacher B"),
    U("ow", "PROPRIETOR", "Owner"), U("ac", "ACCOUNTANT", "Bursar")],
  students: [
    { id: "s1", name: "Aisha", classArmId: "cA", admissionNo: "LB/1", dob: "2012-01-01", guardianPhone: "0801", address: "1 Road", custom: { x: 1 } },
    { id: "s2", name: "Musa", classArmId: "cA", admissionNo: "LB/2", dob: "2012-02-02", guardianPhone: "0802", address: "2 Road" },
    { id: "s3", name: "Ngozi", classArmId: "cB", admissionNo: "LB/3", dob: "2011-03-03", guardianPhone: "0803", address: "3 Road" }],
  scores: [{ id: "r1", studentId: "s1", subjectId: "eng", classArmId: "cA", sessionId:"s", termId:"t", components: { ca: 10 } }, { id: "r2", studentId: "s2", subjectId: "eng", classArmId: "cA", sessionId:"s", termId:"t", components: { ca: 12 } },
    { id: "r3", studentId: "s1", subjectId: "mth", classArmId: "cA", sessionId:"s", termId:"t", components: { ca: 9 } }, { id: "r4", studentId: "s3", subjectId: "eng", classArmId: "cB", sessionId:"s", termId:"t", components: { ca: 20 } }],
  teacherAssignments: [{ id: "a1", teacherId: "t1", subjectId: "eng", classArmId: "cA", sessionId:"s", termId:"t", active: true }, { id: "a2", teacherId: "t2", subjectId: "mth", classArmId: "cA", sessionId:"s", termId:"t", active: true }, { id: "a3", teacherId: "t4", subjectId: "eng", classArmId: "cB", sessionId:"s", termId:"t", active: true }],
  formTeacherAssignments: [{ id: "f1", teacherId: "t2", classArmId: "cA", active: true }, { id: "f2", teacherId: "t4", classArmId: "cB", active: true }],
  classSubjectStatus: { "cA::eng::s::t": "PENDING", "cA::mth::s::t": "SUBMITTED", "cB::eng::s::t": "PENDING" },
  subjectProgress: { "cA::eng::s::t": { percent: 50 }, "cB::eng::s::t": { percent: 70 } },
  classApproval: { "cA::s::t": { status: "IN_PROGRESS" }, "cB::s::t": { status: "IN_PROGRESS" } },
  studentComments: { "s1::s::t": { formTeacherComment: "good" }, "s3::s::t": { formTeacherComment: "other class" } },
  domainScores: { "s1::s::t": { affective: {} }, "s3::s::t": { affective: {} } }, attendance: { "s1::s::t": { present: 50 }, "s3::s::t": { present: 40 } },
  sections: [{ id: "sec" }], classArms: [{ id: "cA" }, { id: "cB" }], subjects: [{ id: "eng" }, { id: "mth" }], sessions: [], terms: [], departments: [], assessmentSchemes: [], gradingSchemes: [],
  commentTemplates: [], signatures: [], affectiveDomains: [], psychomotorDomains: [], ratingLevels: ["A"], customFieldDefs: [], reportTemplates: [],
  auditLog: [{ id: "l1", user: "Adm", action: "Reset password of someone" }], notifications: [] });
const user = (id) => world().users.find((u) => u.id === id);
const P = (id) => SC.projectStateForUser(world(), user(id));
const ids = (a) => (a || []).map((x) => x.id).sort().join(",");

// ---- projections
const full = SC.projectStateForUser(world(), user("ad"));
t("D1-1 whole-school roles receive exactly what they received before", ["sa", "ad", "pr", "su"].every((r) => JSON.stringify(P(r)) === JSON.stringify(S.sanitizeStateForClient(world()))) && full.students.length === 3);
let t1 = P("t1");
t("D1-2 a SUBJECT teacher gets only the students of the class they teach", ids(t1.students) === "s1,s2");
t("D1-3 ...without guardian phone, address, date of birth or custom fields", t1.students.every((s) => !("guardianPhone" in s) && !("address" in s) && !("dob" in s) && !("custom" in s)));
t("D1-4 ...only the scores of their own subject x class", ids(t1.scores) === "r1,r2");
t("D1-5 ...no comments, domain scores or attendance, no approvals", !Object.keys(t1.studentComments).length && !Object.keys(t1.domainScores).length && !Object.keys(t1.attendance).length && !Object.keys(t1.classApproval).length);
t("D1-6 ...status/progress only for their own subject x class", Object.keys(t1.classSubjectStatus).join() === "cA::eng::s::t" && Object.keys(t1.subjectProgress).join() === "cA::eng::s::t");
t("D1-7 ...never the audit log, and only their own assignments", t1.auditLog.length === 0 && ids(t1.teacherAssignments) === "a1" && t1.formTeacherAssignments.length === 0);
t("D1-8 ...colleagues appear by name only (no login names), their own record is complete", t1.users.find((u) => u.id === "t2").username === undefined && t1.users.find((u) => u.id === "t1").username === "t1-login");
t("D1-9 the school structure (classes, subjects, grading) is still delivered so the app can draw itself", t1.classArms.length === 2 && t1.subjects.length === 2 && t1.school.name === "Ladybird");
let t2 = P("t2");
t("D1-10 a FORM teacher gets their own class in full detail (phone, address...)", ids(t2.students) === "s1,s2" && t2.students[0].guardianPhone === "0801");
t("D1-11 ...every score of their class (all subjects) for report cards", ids(t2.scores) === "r1,r2,r3");
t("D1-12 ...their class's comments, domain scores, attendance and approval - not the other class's", Object.keys(t2.studentComments).join() === "s1::s::t" && Object.keys(t2.attendance).join() === "s1::s::t" && Object.keys(t2.classApproval).join() === "cA::s::t");
t("D1-13 a teacher with no assignments receives no students, scores or comments", P("t3").students.length === 0 && P("t3").scores.length === 0);
t("D1-14 a form teacher of ANOTHER class sees nothing of class A", !P("t4").students.some((s) => s.classArmId === "cA") && !P("t4").scores.some((r) => r.classArmId === "cA"));
let ac = P("ac");
t("D1-15 ACCOUNTANT: all students for billing, but no dob/address, and no scores/comments/attendance/assignments", ac.students.length === 3 && ac.students.every((s) => !("dob" in s) && !("address" in s)) && ac.students[0].guardianPhone === "0801" && !ac.scores.length && !Object.keys(ac.studentComments).length && !Object.keys(ac.attendance).length && !ac.teacherAssignments.length && !ac.auditLog.length);
let ow = P("ow");
t("D1-16 PROPRIETOR: full academic overview, no login names, audit log kept", ow.students.length === 3 && ow.scores.length === 4 && ow.users.every((u) => u.id === "ow" || u.username === undefined));
t("D1-17 an unknown role (e.g. a parent hitting this by mistake) gets the school name only", (() => { const x = SC.projectStateForUser(world(), { id: "p", role: "PARENT" }); return x.students.length === 0 && x.scores.length === 0 && x.school.name === "Ladybird" && !x.users.length; })());
t("D1-18 no password or hash is ever in any projection", ["sa", "ad", "t1", "t2", "t3", "ow", "ac"].every((r) => !/SECRET-|passwordHash/.test(JSON.stringify(P(r)))));
t("D1-19 projection does not mutate the source record", (() => { const w = world(); const before = JSON.stringify(w); SC.projectStateForUser(w, user("t1")); return JSON.stringify(w) === before; })());

t("D1-19b every role keeps the plain fields the app needs to start: current session/term, app marker, version", ["t1", "t2", "t3", "ac", "ow", "ad"].every((r) => { const x = P(r); return x.currentSessionId === "s1" && x.currentTermId === "t1" && x.__app === "ladybird" && x.__version === 3; }));
t("D1-19c every top-level field is classified as shared or private (a new unclassified field would be silently dropped for scoped users)", Object.keys(world()).every((k) => SC.SHARED_CONFIG.indexOf(k) > -1 || SC.PRIVATE_KEYS.indexOf(k) > -1), Object.keys(world()).filter((k) => SC.SHARED_CONFIG.indexOf(k) === -1 && SC.PRIVATE_KEYS.indexOf(k) === -1).join());
// ---- the flag
delete process.env.SCOPED_READS;
t("D1-20 flag OFF (default): a teacher still receives the old full record (nothing changes until switched on)", SC.stateForClient(world(), user("t1")).students.length === 3);
process.env.SCOPED_READS = "on";
t("D1-21 flag ON: the same teacher is scoped", SC.stateForClient(world(), user("t1")).students.length === 2);

// ---- round trip: the REAL client delta builder against the REAL server rules, on a scoped base
const server = () => world();
function saveAs(id, mutate) {
  const baseView = SC.projectStateForUser(server(), user(id));
  const cur = clone(baseView); mutate(cur);
  const patch = build(baseView, cur);
  return S.buildAuthorizedState({ user: user(id) }, server(), applyPatch(server(), patch), false);
}
let r = saveAs("t1", (s) => { s.scores.find((x) => x.id === "r1").components.ca = 18; });
t("D1-22 round trip: a scoped subject teacher saves a score; it lands on the full record", r.scores.find((x) => x.id === "r1").components.ca === 18);
t("D1-23 ...and nothing they could not see was lost or changed (students, other scores, comments, audit log)", r.students.length === 3 && r.scores.length === 4 && r.scores.find((x) => x.id === "r4").components.ca === 20 && Object.keys(r.studentComments).length === 2 && r.auditLog.length === 1 && r.attendance["s3::s::t"].present === 40);
r = saveAs("t2", (s) => { s.studentComments["s1::s::t"].formTeacherComment = "excellent"; s.attendance["s1::s::t"].present = 51; });
t("D1-24 round trip: a scoped form teacher saves comment and attendance for their class", r.studentComments["s1::s::t"].formTeacherComment === "excellent" && r.attendance["s1::s::t"].present === 51 && r.studentComments["s3::s::t"].formTeacherComment === "other class");
r = saveAs("t2", (s) => { s.studentComments["s9::s::t"] = { formTeacherComment: "new student note" }; });
t("D1-25 server still refuses writes outside scope (comment for a student who is not in their class)", !r.studentComments["s9::s::t"]);
// forged: a teacher crafts a patch against records they never received
{ const forged = build({ students: [], scores: [] }, { students: [], scores: [{ id: "r4", studentId: "s3", subjectId: "eng", classArmId: "cB", components: { ca: 99 } }] });
  const fin = S.buildAuthorizedState({ user: user("t1") }, server(), applyPatch(server(), forged), false);
  t("D1-26 a forged patch for another class's score is ignored by the server", fin.scores.find((x) => x.id === "r4").components.ca === 20); }
r = S.buildAuthorizedState({ user: user("ow") }, server(), (() => { const p = world(); p.students[0].name = "HACK"; p.users.find((u) => u.id === "ow").name = "Owner Renamed"; return p; })(), false);
t("D1-27 PROPRIETOR is read-only (record edits ignored) but may update their own profile", r.students[0].name === "Aisha" && r.users.find((u) => u.id === "ow").name === "Owner Renamed");
r = S.buildAuthorizedState({ user: user("ac") }, server(), (() => { const p = world(); p.scores[0].components.ca = 99; p.users.find((u) => u.id === "ad").role = "SUPER_ADMIN"; return p; })(), false);
t("D1-28 ACCOUNTANT cannot change scores or anyone's role through the school-record save", r.scores[0].components.ca === 10 && r.users.find((u) => u.id === "ad").role === "ADMIN");

// ---- principal / academic supervisor: explicit fail-closed write allowlist
for (const roleId of ["pr", "su"]) {
  const incoming = world();
  incoming.students[0].name = "Updated academic record";
  incoming.scores[0].components.ca = 17;
  incoming.studentComments["s1::s::t"].formTeacherComment = "Updated comment";
  incoming.users.find((u) => u.id === roleId).name = "Updated own profile";
  incoming.users.find((u) => u.id === "ad").role = "SUPER_ADMIN";
  incoming.school.name = "FORGED SCHOOL";
  incoming.rankingConfig = { basis: "forged" };
  incoming.currentSessionId = "forged-session";
  incoming.classArms = [{ id: "forged-class" }];
  incoming.sections = [{ id: "forged-section" }];
  incoming.isDemoData = true;
  incoming.injectedAdminFlag = true;
  const secured = S.buildAuthorizedState({ user: user(roleId) }, world(), incoming, false);
  t(roleId + " can still update permitted student, score and comment records",
    secured.students[0].name === "Updated academic record" &&
    secured.scores[0].components.ca === 17 &&
    secured.studentComments["s1::s::t"].formTeacherComment === "Updated comment");
  t(roleId + " can update own profile but cannot change another user's role",
    secured.users.find((u) => u.id === roleId).name === "Updated own profile" &&
    secured.users.find((u) => u.id === "ad").role === "ADMIN");
  t(roleId + " cannot alter shared configuration or inject unknown top-level fields",
    secured.school.name === "Ladybird" &&
    secured.rankingConfig.basis === "average" &&
    secured.currentSessionId === "s1" &&
    secured.classArms[0].id === "cA" &&
    secured.sections[0].id === "sec" &&
    secured.isDemoData === false &&
    !Object.prototype.hasOwnProperty.call(secured, "injectedAdminFlag"));
}

// A score record cannot be edited by borrowing an assignment from another term.
{
  const w=world(), teacher=user("t1"), incoming=clone(w);
  incoming.scores[0].sessionId="other-session";
  incoming.scores[0].termId="other-term";
  incoming.scores[0].components.ca=99;
  const secured=S.buildAuthorizedState({user:teacher},w,incoming,false);
  t("D1-32 a teacher cannot move an assigned score into another session/term",secured.scores.find((x)=>x.id==="r1").sessionId==="s" && secured.scores.find((x)=>x.id==="r1").termId==="t" && secured.scores.find((x)=>x.id==="r1").components.ca===10);
  const forged=clone(w);
  forged.scores.push({id:"cross-term-score",studentId:"s1",subjectId:"eng",classArmId:"cA",sessionId:"other-session",termId:"other-term",components:{ca:99}});
  const added=S.buildAuthorizedState({user:teacher},w,forged,false);
  t("D1-33 a teacher cannot add a score outside the exact assigned session/term",!added.scores.some((x)=>x.id==="cross-term-score"));
  forged.subjectProgress["cA::eng::other-session::other-term"]={percent:100,by:"t1"};
  const progress=S.buildAuthorizedState({user:teacher},w,forged,false);
  t("D1-34 a teacher cannot submit progress for an unassigned academic period",!progress.subjectProgress["cA::eng::other-session::other-term"]);
}

// ---- server-side teacher assignment validation (no DB writes)
{
  const base=world();
  base.sessions=[{id:"s",name:"2026/2027"}];
  base.terms=[{id:"t",sessionId:"s",name:"First Term"}];
  base.sections=[{id:"sec"}];
  base.classArms=[{id:"cA",sectionId:"sec",active:true}];
  base.subjects=[{id:"eng",sectionIds:["sec"],departmentIds:[],active:true}];
  base.teacherAssignments=[]; base.formTeacherAssignments=[];
  const valid=clone(base);
  valid.teacherAssignments.push({id:"new-valid",teacherId:"t1",subjectId:"eng",classArmId:"cA",sessionId:"s",termId:"t",active:true});
  t("D1-35 server accepts a valid new teacher assignment",!(()=>{try{S.validateAssignmentChanges(base,valid);return false;}catch(e){return true;}})());
  // Department-specific subjects can be assigned to a mixed class. Individual
  // student department membership, not classArm.departmentId, controls visibility.
  base.departments=[{id:"science",sectionId:"sec",active:true},{id:"commercial",sectionId:"sec",active:true}];
  base.classArms[0].departmentId="commercial";
  base.subjects[0].departmentIds=["science"];
  const mixedClass=clone(base);
  mixedClass.teacherAssignments.push({id:"mixed-dept-assignment",teacherId:"t1",subjectId:"eng",classArmId:"cA",sessionId:"s",termId:"t",active:true});
  t("D1-48 server accepts department-specific subject assignment to a mixed class",!(()=>{try{S.validateAssignmentChanges(base,mixedClass);return false;}catch(e){return true;}})());
  const wrongTerm=clone(base);
  wrongTerm.teacherAssignments.push({id:"new-wrong-term",teacherId:"t1",subjectId:"eng",classArmId:"cA",sessionId:"s",termId:"unknown",active:true});
  t("D1-36 server rejects an assignment with an unknown/mismatched term",(()=>{try{S.validateAssignmentChanges(base,wrongTerm);return false;}catch(e){return e.status===422;}})());
  const inactive=clone(base);
  inactive.users.find((u)=>u.id==="t1").active=false;
  inactive.teacherAssignments.push({id:"new-inactive",teacherId:"t1",subjectId:"eng",classArmId:"cA",sessionId:"s",termId:"t",active:true});
  t("D1-37 server rejects assignments to inactive teachers",(()=>{try{S.validateAssignmentChanges(base,inactive);return false;}catch(e){return e.status===422;}})());
  const co=clone(base);
  co.teacherAssignments.push({id:"co1",teacherId:"t1",subjectId:"eng",classArmId:"cA",sessionId:"s",termId:"t",active:true,coTeaching:true});
  co.teacherAssignments.push({id:"co2",teacherId:"t2",subjectId:"eng",classArmId:"cA",sessionId:"s",termId:"t",active:true,coTeaching:true});
  t("D1-38 server accepts explicit co-teaching assignments",!(()=>{try{S.validateAssignmentChanges(base,co);return false;}catch(e){return true;}})());
  const noCo=clone(base);
  noCo.teacherAssignments.push({id:"nc1",teacherId:"t1",subjectId:"eng",classArmId:"cA",sessionId:"s",termId:"t",active:true});
  noCo.teacherAssignments.push({id:"nc2",teacherId:"t2",subjectId:"eng",classArmId:"cA",sessionId:"s",termId:"t",active:true});
  t("D1-39 server blocks conflicting teachers unless both explicitly allow co-teaching",(()=>{try{S.validateAssignmentChanges(base,noCo);return false;}catch(e){return e.status===422;}})());
}

// Assignment identity cannot be overwritten; changes are represented by deactivation plus a new record.
{
  const base=world();
  base.sessions=[{id:"s",name:"2026/2027"}]; base.terms=[{id:"t",sessionId:"s",name:"Term"}];
  const moved=clone(base);
  moved.teacherAssignments.find((a)=>a.id==="a1").teacherId="t2";
  t("D1-46 server rejects changing the teacher on an existing historical assignment",(()=>{try{S.validateAssignmentChanges(base,moved);return false;}catch(e){return e.status===422 && /cannot be edited/.test(e.message);}})());
  const formMoved=clone(base);
  formMoved.formTeacherAssignments.find((a)=>a.id==="f1").teacherId="t1";
  t("D1-47 server rejects changing the teacher on a form-teacher history record",(()=>{try{S.validateAssignmentChanges(base,formMoved);return false;}catch(e){return e.status===422 && /cannot be edited/.test(e.message);}})());
}

// Subject configuration is checked before an administrator's state is persisted.
{
  const base=world();
  base.sections=[{id:"sec"}]; base.departments=[{id:"science",sectionId:"sec",active:true}];
  base.classArms=[{id:"cA",sectionId:"sec",departmentId:"science",active:true}];
  base.subjects=[{id:"eng",code:"ENG",sectionIds:["sec"],departmentIds:["science"],passMark:40,active:true}];
  base.teacherAssignments=[];
  const duplicate=clone(base); duplicate.subjects.push({id:"new",code:"eng",sectionIds:["sec"],departmentIds:[],passMark:40,active:true});
  t("D1-43 server rejects duplicate subject codes",(()=>{try{S.validateSubjectChanges(base,duplicate);return false;}catch(e){return e.status===422;}})());
  const badPass=clone(base); badPass.subjects[0].passMark=101;
  t("D1-44 server rejects pass marks outside 0-100",(()=>{try{S.validateSubjectChanges(base,badPass);return false;}catch(e){return e.status===422;}})());
  const badDept=clone(base); badDept.subjects[0].departmentIds=["unknown"];
  t("D1-45 server rejects departments outside applicable sections",(()=>{try{S.validateSubjectChanges(base,badDept);return false;}catch(e){return e.status===422;}})());
  const mixedBase=clone(base);
  mixedBase.departments=[{id:"science",sectionId:"sec",active:true},{id:"commercial",sectionId:"sec",active:true}];
  mixedBase.classArms=[{id:"cA",sectionId:"sec",departmentId:"commercial",active:true}];
  mixedBase.subjects=[{id:"bio",code:"BIO",sectionIds:["sec"],departmentIds:["science"],passMark:40,active:true}];
  mixedBase.teacherAssignments=[{id:"bio-ta",teacherId:"t1",subjectId:"bio",classArmId:"cA",sessionId:"s",termId:"t",active:true}];
  const deptCorrection=clone(mixedBase);
  deptCorrection.subjects[0].departmentIds=["commercial"];
  t("D1-49 subject department can be corrected without invalidating a mixed-class teacher assignment",!(()=>{try{S.validateSubjectChanges(mixedBase,deptCorrection);return false;}catch(e){return true;}})());
}

// Historical assignment, teacher and subject records cannot be hard-deleted by a stale/admin payload.
{
  const before=world(), after=clone(before);
  after.teacherAssignments=[]; after.formTeacherAssignments=[];
  after.users=after.users.filter((u)=>u.role!=="TEACHER");
  after.subjects=after.subjects.filter((su)=>su.id!=="eng");
  S.preserveAssignmentHistory(before,after);
  S.protectTeachersWithAssignmentHistory(before,after);
  S.protectSubjectsWithAcademicHistory(before,after);
  t("D1-40 removed assignments are retained as inactive history",after.teacherAssignments.length===before.teacherAssignments.length && after.teacherAssignments.every((a)=>a.active===false));
  t("D1-41 teachers referenced by assignment history cannot be hard-deleted",["t1","t2","t4"].every((id)=>after.users.some((u)=>u.id===id)));
  t("D1-42 subjects referenced by scores/assignments cannot be hard-deleted",after.subjects.some((su)=>su.id==="eng"));
}

// ---- the real state-get handler
const stateGet = require(R + "/netlify/functions/state-get.js").handler;
DB.state = world(); DB.sessions = { [require("crypto").createHash("sha256").update("tok-t1").digest("hex")]: "t1", [require("crypto").createHash("sha256").update("tok-ad").digest("hex")]: "ad" };
const ev = (tok) => ({ httpMethod: "GET", headers: { cookie: "ladybird_session=" + tok, "accept-encoding": "" }, queryStringParameters: { since: "-1" } });
const body = (res) => JSON.parse(res.isBase64Encoded ? zlib.gunzipSync(Buffer.from(res.body, "base64")).toString() : res.body);
(async () => {
  process.env.SCOPED_READS = "on";
  let g = body(await stateGet(ev("tok-t1")));
  t("D1-29 state-get (flag on): the teacher's HTTP response contains only their students", g.ok && ids(g.state.students) === "s1,s2" && !/SECRET-|0803/.test(JSON.stringify(g)));
  g = body(await stateGet(ev("tok-ad")));
  t("D1-30 state-get (flag on): the administrator still gets everything", g.state.students.length === 3);
  process.env.SCOPED_READS = "off";
  g = body(await stateGet(ev("tok-t1")));
  t("D1-31 state-get (flag off): behaviour is exactly the old one (teacher receives all 3 students)", g.state.students.length === 3);
  delete process.env.SCOPED_READS;
  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error("HARNESS ERROR", e); process.exit(2); });
