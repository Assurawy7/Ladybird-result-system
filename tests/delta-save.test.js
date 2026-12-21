/* Lost-update protection: "someone else's save must never erase mine". */
const fs = require("fs"), vm = require("vm"), path = require("path"), Module = require("module");
const R = path.join(__dirname, "..");
{ const o = Module._load; Module._load = function (rq, ...a) { if (rq === "@neondatabase/serverless") return { Pool: class { query() { throw new Error("no db in unit test"); } }, neonConfig: {} };
  if (rq === "ws") return function () {};
  if (rq === "bcryptjs") return { hash: async (p) => "hash:" + p, compare: async () => true, hashSync: (p) => "hash:" + p, compareSync: () => true }; return o.call(this, rq, ...a); }; }   // real hashing is irrelevant here
let pass = 0, fail = 0; const t = (n, c, x) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c || !x ? "" : "  -> " + x)); };

/* browser side: the real bundled app.js */
const ctx = { console, Date, JSON, Promise, Object, Array, Math, Set, String, Number,
  document: { getElementById: () => null, querySelectorAll: () => [], addEventListener() {}, createElement: () => ({ style: {} }), body: { appendChild() {} } },
  localStorage: { setItem() {}, getItem() { return null; }, removeItem() {} }, navigator: { onLine: true }, window: { addEventListener() {}, confirm: () => true }, alert() {},
  setTimeout: () => 0, clearTimeout() {}, setInterval() { return 1; }, clearInterval() {}, fetch: () => Promise.reject(new Error("x")) };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(R + "/app.js", "utf8"), ctx);
const build = (b, c) => vm.runInContext("deltaBuild", ctx)(b, c);
const clone = (v) => JSON.parse(JSON.stringify(v));

/* server side */
const { applyPatch } = require(R + "/netlify/functions/_patch.js");
const S = require(R + "/netlify/functions/_state.js");

const base = () => ({
  school: { name: "Ladybird", motto: "M" },
  users: [{ id: "u1", name: "Admin", role: "ADMIN", active: true }, { id: "t1", name: "Teacher A", role: "TEACHER", active: true }, { id: "t2", name: "Teacher B", role: "TEACHER", active: true }, { id: "p1", name: "Principal", role: "PRINCIPAL", active: true }],
  students: [{ id: "s1", name: "Aisha", classArmId: "c1" }, { id: "s2", name: "Musa", classArmId: "c1" }, { id: "s3", name: "Ngozi", classArmId: "c2" }],
  scores: [{ id: "r1", studentId: "s1", subjectId: "eng", classArmId: "c1", sessionId: "ses", termId: "t1", components: { ca: 10, exam: 50 } }, { id: "r2", studentId: "s2", subjectId: "eng", classArmId: "c1", sessionId: "ses", termId: "t1", components: { ca: 12, exam: 40 } }, { id: "r3", studentId: "s1", subjectId: "mth", classArmId: "c1", sessionId: "ses", termId: "t1", components: { ca: 9, exam: 30 } }],
  teacherAssignments: [{ id: "a1", teacherId: "t1", subjectId: "eng", classArmId: "c1", sessionId: "ses", termId: "t1", active: true }, { id: "a2", teacherId: "t2", subjectId: "mth", classArmId: "c1", sessionId: "ses", termId: "t1", active: true }],
  formTeacherAssignments: [{ id: "f1", teacherId: "t2", classArmId: "c1", active: true }],
  studentComments: { "s1::ses::t1": { formTeacherComment: "old", principalComment: "oldp", nextFees: 5000 } },
  classSubjectStatus: {}, classApproval: {}, domainScores: {}, attendance: {}, subjectProgress: {}, auditLog: [{ at: 1, msg: "boot" }], notifications: [],
  ratingLevels: ["Excellent", "Good", "Poor"], sections: [{id:"sec",name:"Secondary"}], classArms: [{id:"c1",sectionId:"sec",active:true},{id:"c2",sectionId:"sec",active:true}], subjects: [{id:"eng",code:"ENG",sectionIds:["sec"],departmentIds:[],passMark:40,active:true},{id:"mth",code:"MTH",sectionIds:["sec"],departmentIds:[],passMark:40,active:true}], terms: [{id:"t1",sessionId:"ses"}], sessions: [{id:"ses"}], departments: [], assessmentSchemes: [], gradingSchemes: [], commentTemplates: [], signatures: [], affectiveDomains: [], psychomotorDomains: [], customFieldDefs: [], reportTemplates: [],
});
const asUser = (id) => { const u = base().users.find((x) => x.id === id); return { user: u }; };
/* what the server does for a patch save */
const serverApply = (auth, serverState, patch) => S.buildAuthorizedState(auth, serverState, applyPatch(serverState, patch), false);
/* what the OLD server did with a whole-record save from a stale screen */
const oldApply = (auth, serverState, payload) => S.buildAuthorizedState(auth, serverState, payload, true);

/* ---------- 1. round trips ---------- */
const b0 = base();
t("D1 nothing changed -> no save at all", build(b0, clone(b0)) === null);
let c = clone(b0); c.school.motto = "New"; c.students.push({ id: "s9", name: "New Kid", classArmId: "c1" }); c.students = c.students.filter((s) => s.id !== "s3"); c.scores[0].components.exam = 55; c.studentComments["s2::ses::t1"] = { formTeacherComment: "hi" }; c.auditLog.push({ at: 2, msg: "x" });
let patch = build(b0, c);
const out = applyPatch(b0, patch);
const norm = (s) => JSON.stringify(s, Object.keys(s).sort());
t("D2 diff then apply onto the same base reproduces exactly the edited record", JSON.stringify(out.students) === JSON.stringify(c.students) && JSON.stringify(out.scores) === JSON.stringify(c.scores) && JSON.stringify(out.studentComments) === JSON.stringify(c.studentComments) && out.school.motto === "New" && out.auditLog.length === 2);
t("D3 the patch is tiny - it names only what changed (no untouched students/scores)", JSON.stringify(patch).length < JSON.stringify(c).length / 3 && !JSON.stringify(patch).includes("Musa") && !JSON.stringify(patch).includes('"r2"'));
let ok = true;
for (let i = 0; i < 300; i++) {            // random edits always round-trip
  const a = base(), m = clone(a), r = (n) => Math.floor(Math.random() * n);
  for (let k = 0; k < 1 + r(5); k++) {
    const w = r(7);
    if (w === 0 && m.scores.length) m.scores[r(m.scores.length)].components.ca = r(20);
    else if (w === 1) m.students.push({ id: "n" + i + k, name: "N" + k, classArmId: "c1" });
    else if (w === 2 && m.students.length) m.students.splice(r(m.students.length), 1);
    else if (w === 3) m.studentComments["k" + r(4)] = { formTeacherComment: "c" + r(9) };
    else if (w === 4) delete m.studentComments["s1::ses::t1"];
    else if (w === 5) m.ratingLevels = ["A", "B"].slice(0, 1 + r(2));
    else m.school.name = "Name" + r(9);
  }
  const p = build(a, m), res = p ? applyPatch(a, p) : a;
  if (JSON.stringify(res.students) !== JSON.stringify(m.students) || JSON.stringify(res.scores) !== JSON.stringify(m.scores) || JSON.stringify(res.studentComments) !== JSON.stringify(m.studentComments) || JSON.stringify(res.ratingLevels) !== JSON.stringify(m.ratingLevels) || res.school.name !== m.school.name) { ok = false; break; }
}
t("D4 300 random edit sessions: applying the patch always reproduces the edited record", ok);

/* ---------- 2. the reported bug: a stale screen erasing newer work ---------- */
{ // Teacher A enters/changes a score (server now has it). Admin's screen is stale and saves an unrelated change.
  const server = base(); server.scores[0].components.exam = 77;                     // Teacher A's NEW score, already saved
  const adminStale = base(); adminStale.school.motto = "Admin edit";                 // admin's old copy + their one change
  const adminBase = base();
  const old = oldApply(asUser("u1"), server, adminStale);
  t("B1 (OLD method) a stale admin save ERASES the teacher's newer score  <- the bug", old.scores[0].components.exam === 50);
  const neu = serverApply(asUser("u1"), server, build(adminBase, adminStale));
  t("B2 (NEW method) the same stale admin save keeps the teacher's score AND applies the admin's change", neu.scores[0].components.exam === 77 && neu.school.motto === "Admin edit");
}
{ // Form teacher edits a comment; principal's stale screen saves a different student's comment
  const server = base(); server.studentComments["s1::ses::t1"].formTeacherComment = "Form teacher NEW";
  const prStale = base(); prStale.studentComments["s2::ses::t1"] = { principalComment: "Principal note" };
  const old = oldApply(asUser("p1"), server, prStale);
  t("B3 (OLD) the principal's stale save erases the form teacher's new comment  <- the bug", old.studentComments["s1::ses::t1"].formTeacherComment === "old");
  const neu = serverApply(asUser("p1"), server, build(base(), prStale));
  t("B4 (NEW) both comments survive", neu.studentComments["s1::ses::t1"].formTeacherComment === "Form teacher NEW" && neu.studentComments["s2::ses::t1"].principalComment === "Principal note");
}
{ // SAME record, DIFFERENT fields: form teacher writes their comment while the principal writes theirs
  let server = base();
  const ftBase = base(), ftLocal = clone(ftBase); ftLocal.studentComments["s1::ses::t1"].formTeacherComment = "FT text";
  const prBase = base(), prLocal = clone(prBase); prLocal.studentComments["s1::ses::t1"].principalComment = "PR text";
  server = serverApply(asUser("t2"), server, build(ftBase, ftLocal));             // t2 is Form Teacher of c1
  server = serverApply(asUser("p1"), server, build(prBase, prLocal));             // principal saved from an equally old screen
  const cm = server.studentComments["s1::ses::t1"];
  t("B5 two people editing different fields of the same student's comment record both keep their text", cm.formTeacherComment === "FT text" && cm.principalComment === "PR text" && cm.nextFees === 5000);
}
{ // both write the FIRST comment for the same student (record did not exist when either screen loaded)
  let server = base();
  const bb = base(); delete bb.studentComments["s1::ses::t1"];
  server.studentComments = {}; 
  const a = clone(bb); a.studentComments["s1::ses::t1"] = { formTeacherComment: "FT first" };
  const b = clone(bb); b.studentComments["s1::ses::t1"] = { principalComment: "PR first" };
  server = serverApply(asUser("t2"), server, build(bb, a));
  server = serverApply(asUser("p1"), server, build(bb, b));
  const cm = server.studentComments["s1::ses::t1"];
  t("B5b two people creating the SAME brand-new record at once: both fields kept", cm.formTeacherComment === "FT first" && cm.principalComment === "PR first", JSON.stringify(cm));
}
{ // two teachers on two devices, different subjects
  let server = base();
  const aBase = base(), aLocal = clone(aBase); aLocal.scores[0].components.ca = 15;      // t1: English
  const bBase = base(), bLocal = clone(bBase); bLocal.scores[2].components.ca = 7;       // t2: Maths
  server = serverApply(asUser("t1"), server, build(aBase, aLocal));
  server = serverApply(asUser("t2"), server, build(bBase, bLocal));
  t("B6 two teachers saving at the same time from the same old copy: both teachers' scores are kept", server.scores[0].components.ca === 15 && server.scores[2].components.ca === 7);
}
{ // deletions
  let server = base();
  const aBase = base(), aLocal = clone(aBase); aLocal.students = aLocal.students.filter((s) => s.id !== "s3");
  server = serverApply(asUser("u1"), server, build(aBase, aLocal));
  t("B7 an admin's deletion sticks (the old stale-merge brought deleted students back)", !server.students.some((s) => s.id === "s3") && server.students.length === 2);
  const bOld = oldApply(asUser("u1"), base(), aLocal);
  t("B8 (OLD) confirms the deleted student used to come back", bOld.students.some((s) => s.id === "s3"));
}
{ // record deleted by someone else while I edit it
  const server = base(); server.students = server.students.filter((s) => s.id !== "s2");
  const bBase = base(), bLocal = clone(bBase); bLocal.students[1].name = "Musa Renamed";
  let res; try { res = serverApply(asUser("u1"), server, build(bBase, bLocal)); } catch (e) { res = null; }
  t("B9 editing a record someone else just deleted does not crash or resurrect it", res && !res.students.some((s) => s.id === "s2"));
}

/* ---------- 3. permissions still hold ---------- */
{ const server = base(), aBase = base(), l = clone(aBase);
  l.scores[1].components.ca = 1;     // t1 is English c1 -> r2 is English c1  (allowed)
  l.scores[2].components.ca = 99;    // r3 is Maths c1 (NOT t1's)
  l.studentComments["s1::ses::t1"].formTeacherComment = "hack";   // t1 is not form teacher
  l.school.name = "Hacked";
  const res = serverApply(asUser("t1"), server, build(aBase, l));
  t("P1 a teacher's patch only changes their own subject/class scores", res.scores[1].components.ca === 1 && res.scores[2].components.ca === 9);
  t("P2 a teacher cannot change comments of a class they are not Form Teacher of, nor school settings", res.studentComments["s1::ses::t1"].formTeacherComment === "old" && res.school.name === "Ladybird");
  const ft = serverApply(asUser("t2"), base(), build(aBase, (() => { const x = clone(aBase); x.studentComments["s1::ses::t1"].formTeacherComment = "ok"; x.attendance["s1::ses::t1"] = { present: 50, totalDays: 60 }; return x; })()));
  t("P3 the Form Teacher CAN write comments and attendance for their own class", ft.studentComments["s1::ses::t1"].formTeacherComment === "ok" && ft.attendance["s1::ses::t1"].present === 50);
}
{ const evil = { v: 1, o: { users: { a: { u: [{ id: "u1", n: { o: { passwordHash: { "=": "pwned" }, role: { "=": "SUPER_ADMIN" } } } }] } }, __proto__: { o: { polluted: { "=": 1 } } } } };
  const out2 = applyPatch(base(), evil);
  t("P4 a patch can never set a password hash, and cannot pollute prototypes", !("passwordHash" in out2.users[0]) && ({}).polluted === undefined);
  t("P5 malformed patches are rejected with a clean 400 (not a crash)", (() => { try { applyPatch(base(), { v: 1, o: { scores: { a: { u: [{ nope: 1 }] } } } }); return false; } catch (e) { return e.status === 400; } })() && (() => { try { applyPatch(base(), { v: 2 }); return false; } catch (e) { return e.status === 400; } })());
}

/* ---------- 4. the real state-save handler, in-memory database ---------- */
(async () => {
  const DB = { state: base(), revision: 5, users: base().users };
  const mocks = {
    "./_db": { withTransaction: async (fn) => { const snap = { state: JSON.stringify(DB.state), rev: DB.revision }; const client = { query: async (sql, p) => { if (/SELECT revision, updated_at/.test(sql)) return { rows: [{ revision: snap.rev, updated_at: "t" + snap.rev }] }; if (/SELECT state FROM/.test(sql)) return { rows: [{ state: JSON.parse(snap.state) }] };
      if (/SELECT session_id, term_id, id FROM term_archives/.test(sql)) return { rows: [] }; if (/SELECT archive_id FROM term_archive_restores/.test(sql)) return { rows: [] }; if (/UPDATE school_state/.test(sql)) { DB.state = JSON.parse(p[0]); DB.revision = p[1]; return { rows: [{ updated_at: "t" + p[1] }] }; } throw new Error("sql " + sql); } }; return fn(client); }, query: async () => ({ rows: [] }) },
    "./_auth": { getAuthedUser: async (event) => ({ user: DB.state.users.find((u) => u.id === event.headers["x-user"]) }), hashPassword: async (p) => "hash:" + p, getAuthedUserLight: async () => null, isWholeSchoolRole: () => true },
  };
  const orig = Module._load; Module._load = function (rq, ...a) { return mocks[rq] || orig.call(this, rq, ...a); };
  delete require.cache[require.resolve(R + "/netlify/functions/state-save.js")]; require(R + "/netlify/functions/_cache.js").clear();
  const H = require(R + "/netlify/functions/state-save.js").handler;
  const save = async (user, body) => { const r = await H({ httpMethod: "POST", headers: { "x-user": user }, body: JSON.stringify(body) }); return { code: r.statusCode, ...JSON.parse(r.body) }; };

  const A0 = base(); const B0 = base();                        // two devices, both loaded revision 5
  const A1 = clone(A0); A1.scores[0].components.exam = 71;      // teacher t1 changes a score
  const B1 = clone(B0); B1.school.motto = "Admin motto"; B1.students.push({ id: "s7", name: "Late Joiner", classArmId: "c1" });   // admin, same old copy
  const r1 = await save("t1", { patch: build(A0, A1), baseRevision: 5 });
  t("H1 first save: ok, not merged, and the response does not re-send the whole school record", r1.ok && r1.merged === false && r1.state === undefined && r1.revision === 6);
  const r2 = await save("u1", { patch: build(B0, B1), baseRevision: 5 });
  t("H2 second save from the same old copy: ok, reported as merged (so the browser refreshes)", r2.ok && r2.merged === true && r2.revision === 7 && r2.state && r2.state.scores[0].components.exam === 71);
  t("H3 database holds BOTH people's work", DB.state.scores[0].components.exam === 71 && DB.state.school.motto === "Admin motto" && DB.state.students.some((s) => s.id === "s7"));
  const legacy = await save("u1", { state: (() => { const x = clone(DB.state); x.school.motto = "legacy"; return x; })(), baseRevision: 7 });
  t("H4 older cached copies of the app (whole-record saves) still work", legacy.ok && DB.state.school.motto === "legacy");
  const bad = await save("u1", { patch: { v: 9 }, baseRevision: 8 });
  t("H5 a malformed patch gets 400 and changes nothing", bad.code === 400 && DB.state.school.motto === "legacy");
  Module._load = orig;
  console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})();
