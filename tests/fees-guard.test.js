/* Slice 3 - students with fee records can never be deleted. Mocked database (no real Postgres here). */
const path = require("path"), Module = require("module");
const R = path.join(__dirname, "..");
const DB = { state: null, revision: 1, hasInvoices: true, invoiceStudents: [], queries: [] };
{ const o = Module._load; Module._load = function (rq, ...a) {
  if (rq === "@neondatabase/serverless") return { Pool: class {}, neonConfig: {} }; if (rq === "ws") return function () {};
  if (rq === "bcryptjs") return { hash: async (p) => "H:" + p, compare: async () => true, hashSync: (p) => "H:" + p };
  if (rq === "./_auth") return { getAuthedUser: async () => ({ user: { id: "ad", role: "ADMIN", username: "ad", name: "Adm" } }) };
  if (rq === "./_db") return { query: async () => ({ rows: [] }), withTransaction: async (fn) => fn({ query: async (sql, p) => {
      DB.queries.push(sql.slice(0, 50));
      if (/FROM term_archives/.test(sql)) return { rows: [] }; // no archived terms in this fees-guard simulation
      if (/FROM term_archive_restores/.test(sql)) return { rows: [] }; // restore migration is not part of this fees-guard simulation
      if (/SELECT revision, updated_at FROM school_state/.test(sql)) return { rows: [{ revision: DB.revision, updated_at: "u" + DB.revision }] };
      if (/SELECT state FROM school_state/.test(sql)) return { rows: [{ state: JSON.parse(JSON.stringify(DB.state)) }] };
      if (/to_regclass\('public.invoices'\)/.test(sql)) return { rows: [{ t: DB.hasInvoices ? "invoices" : null }] };
      if (/FROM invoices WHERE student_id = ANY/.test(sql)) return { rows: p[0].filter((id) => DB.invoiceStudents.indexOf(id) > -1).map((id) => ({ student_id: id })) };
      if (/UPDATE school_state/.test(sql)) { DB.state = JSON.parse(p[0]); DB.revision = p[1]; return { rows: [{ updated_at: "u" + DB.revision }] }; }
      throw new Error("unmocked SQL " + sql.slice(0, 70)); } }) };
  return o.call(this, rq, ...a); }; }
const G = require(R + "/netlify/functions/_fees-guard.js");
let pass = 0, fail = 0; const t = (n, c, x) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c || !x ? "" : "  -> " + String(x).slice(0, 250))); };
const clone = (x) => JSON.parse(JSON.stringify(x));
const world = () => ({ school: { name: "L" }, users: [{ id: "ad", username: "ad", role: "ADMIN", active: true, passwordHash: "x" }],
  students: [{ id: "s1", name: "Aisha", classArmId: "c" }, { id: "s2", name: "Musa", classArmId: "c" }, { id: "s3", name: "Ngozi", classArmId: "c" }],
  scores: [{ id: "r1", studentId: "s1", subjectId: "e" }, { id: "r2", studentId: "s2", subjectId: "e" }, { id: "r3", studentId: "s1", subjectId: "m" }],
  studentComments: { "s1::a::b": { c: 1 }, "s2::a::b": { c: 2 } }, domainScores: { "s1::a::b": { d: 1 } }, attendance: { "s1::a::b": { p: 5 }, "s2::a::b": { p: 6 } }, auditLog: [], notifications: [] });
const fakeClient = (hasTable, owners) => ({ query: async (sql, p) => { fakeClient.log.push(sql.slice(0, 40)); if (/to_regclass/.test(sql)) return { rows: [{ t: hasTable ? "invoices" : null }] }; return { rows: p[0].filter((i) => owners.indexOf(i) > -1).map((i) => ({ student_id: i })) }; } });
fakeClient.log = [];

(async () => {
  let srv = world(), fin = world(); fakeClient.log = [];
  t("G1 a save that deletes nobody costs no database queries", (await G.protectStudentsWithFees(fakeClient(true, ["s1"]), srv, fin)).length === 0 && fakeClient.log.length === 0);
  fin = world(); fin.students = fin.students.filter((s) => s.id !== "s3");
  t("G2 deleting a student WITHOUT fee records is allowed", (await G.protectStudentsWithFees(fakeClient(true, ["s1"]), srv, fin)).length === 0 && fin.students.length === 2);
  fin = world(); fin.students = fin.students.filter((s) => s.id !== "s1"); fin.scores = fin.scores.filter((r) => r.studentId !== "s1"); delete fin.studentComments["s1::a::b"]; delete fin.domainScores["s1::a::b"]; delete fin.attendance["s1::a::b"];
  let r = await G.protectStudentsWithFees(fakeClient(true, ["s1"]), srv, fin);
  t("G3 deleting a student WITH fee records puts them back, with their scores, comments, domains and attendance", r.length === 1 && r[0].name === "Aisha" && fin.students.some((s) => s.id === "s1") && fin.scores.filter((x) => x.studentId === "s1").length === 2 && !!fin.studentComments["s1::a::b"] && !!fin.domainScores["s1::a::b"] && !!fin.attendance["s1::a::b"]);
  t("G4 ...and does not duplicate or disturb anyone else's records", fin.students.length === 3 && fin.scores.length === 3 && fin.studentComments["s2::a::b"].c === 2);
  fin = world(); fin.students = fin.students.filter((s) => s.id === "s3"); fakeClient.log = [];
  r = await G.protectStudentsWithFees(fakeClient(true, ["s1"]), srv, fin);
  t("G5 two deleted, one with fees: only that one comes back", r.length === 1 && fin.students.map((s) => s.id).sort().join() === "s1,s3");
  fin = world(); fin.students = []; fakeClient.log = [];
  r = await G.protectStudentsWithFees(fakeClient(false, ["s1"]), srv, fin);
  t("G6 if the fees tables do not exist (migration 0003 not applied) nothing is protected and the invoices table is never queried", r.length === 0 && fin.students.length === 0 && fakeClient.log.length === 1 && /to_regclass/.test(fakeClient.log[0]));
  t("G7 the message names the student and says what to do instead", /Aisha has fee records/.test(G.noticeFor([{ name: "Aisha" }])) && /Inactive, Transferred or Graduated/.test(G.noticeFor([{ name: "Aisha" }])) && /3 students/.test(G.noticeFor([{ name: "a" }, { name: "b" }, { name: "c" }])));

  // ---- the real state-save handler
  const save = require(R + "/netlify/functions/state-save.js").handler;
  const post = (body) => save({ httpMethod: "POST", headers: { cookie: "ladybird_session=x" }, body: JSON.stringify(body) });
  const j = (x) => JSON.parse(x.body);
  const patchDeleteS1 = () => { const a = world(); const b = world(); b.students = b.students.filter((s) => s.id !== "s1"); return { state: b, baseRevision: 1 }; };
  DB.state = world(); DB.revision = 1; DB.hasInvoices = true; DB.invoiceStudents = ["s1"];
  let res = await post(patchDeleteS1()); let b = j(res);
  t("G8 state-save: deleting a student with fee records returns 200, flags 'merged', carries the message, and hands back the corrected record", res.statusCode === 200 && b.ok && b.merged === true && /Aisha has fee records/.test(b.notice) && b.state.students.some((s) => s.id === "s1"), res.body.slice(0, 200));
  t("G9 ...and the saved record still contains that student (and their scores)", DB.state.students.some((s) => s.id === "s1") && DB.state.scores.filter((r) => r.studentId === "s1").length === 2 && DB.revision === 2);
  DB.state = world(); DB.revision = 1; DB.invoiceStudents = [];
  res = await post(patchDeleteS1()); b = j(res);
  t("G10 state-save: deleting a student with NO fee records works exactly as before (no notice, not merged)", b.ok && !b.notice && b.merged === false && !DB.state.students.some((s) => s.id === "s1"));
  DB.state = world(); DB.revision = 1; DB.hasInvoices = false; DB.invoiceStudents = ["s1"]; DB.queries.length = 0;
  res = await post(patchDeleteS1()); b = j(res);
  t("G11 state-save on a school WITHOUT fees installed: deletion works as before and no invoices query is made", b.ok && !b.notice && !DB.state.students.some((s) => s.id === "s1") && !DB.queries.some((q) => /FROM invoices/.test(q)));
  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error("HARNESS ERROR", e); process.exit(2); });
