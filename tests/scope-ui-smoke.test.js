/* UPGRADE D1 - UI smoke test: every screen must still render when the user holds ONLY their scoped data. */
const fs = require("fs"), vm = require("vm"), path = require("path"), Module = require("module");
const R = path.join(__dirname, "..");
{ const o = Module._load; Module._load = function (rq, ...a) {
  if (rq === "@neondatabase/serverless") return { Pool: class {}, neonConfig: {} }; if (rq === "ws") return function () {};
  if (rq === "bcryptjs") return { hash: async (p) => "H:" + p, compare: async () => true, hashSync: (p) => "H:" + p };
  if (rq === "./_db") return { query: async () => ({ rows: [] }), withTransaction: async () => ({}) }; return o.call(this, rq, ...a); }; }
const SC = require(R + "/netlify/functions/_scope.js");
let pass = 0, fail = 0; const t = (n, c, x) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c || !x ? "" : "  -> " + String(x).slice(0, 300))); };
const mk = () => { const ctx = { console, Date, JSON, Promise, Object, Array, Math, Set, String, Number, Error, RegExp, parseInt, parseFloat, isNaN,
  document: { getElementById: () => null, querySelectorAll: () => [], addEventListener() {}, createElement: () => ({ style: {} }), body: { appendChild() {} } },
  localStorage: { setItem() {}, getItem() { return null; }, removeItem() {} }, navigator: { onLine: true }, window: { addEventListener() {}, confirm: () => true }, alert() {},
  setTimeout: () => 0, clearTimeout() {}, setInterval() { return 1; }, clearInterval() {}, fetch: () => Promise.reject(new Error("x")) };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(R + "/app.js", "utf8"), ctx); return ctx; };
const ctx = mk(); const run = (c) => vm.runInContext(c, ctx);

// a full "server" record from the app's own seed (demo school: 7 users, students, teacher + form-teacher assignments)
const serverState = JSON.parse(run("JSON.stringify((function(){ var s = seedState(); s.currentUser = null; return s; })())"));
// give the demo some scores so score-entry/report screens have real data
const withScores = JSON.parse(run(`JSON.stringify((function(){ state = seedState(); var s = state;
  s.students.slice(0, 12).forEach(function(stu){ s.subjects.slice(0,3).forEach(function(su){ var rec = ensureScoreRecord(stu.id, su.id, stu.classArmId, s.currentSessionId, s.currentTermId); var c={}; (getAssessmentScheme(null, byId(s.classArms, stu.classArmId)).components||[]).forEach(function(k){ c[k.id]=Math.round(k.max*0.6); }); rec.components=c; }); });
  s.currentUser = null; return s; })())`));
const base = withScores.students.length ? withScores : serverState;
const VIEWS = ["dashboard", "students", "score-entry", "form-review", "reports", "teachers", "approvals", "analytics", "settings", "audit", "fees"];
const byRole = (role, username) => base.users.find((u) => (!username || u.username === username) && u.role === role);

function openAs(user) {
  const view = SC.projectStateForUser(base, user);
  ctx.__P = view; run("state = __P; state.currentUser = state.users.filter(function(u){return u.id===" + JSON.stringify(user.id) + "})[0]; state.viewParams = {};");
}
function renderAll(label, user, allowed) {
  openAs(user);
  let bad = [];
  if (!run("state.currentSessionId") || !run("state.currentTermId")) bad.push("no current session/term after scoping");
  VIEWS.forEach((v) => {
    if (allowed.indexOf(v) === -1) return;
    let html; try { run('state.view = "' + v + '"'); html = run("renderCurrentView()"); } catch (e) { bad.push(v + ": THROW " + e.message); return; }
    if (/Something went wrong rendering/.test(html)) bad.push(v + ": " + (html.match(/<p>([^<]*)<\/p>/) || [])[1]);
  });
  t(label + " - all " + allowed.length + " permitted screens render with scoped data", bad.length === 0, bad.join(" | "));
}
const unclassified = Object.keys(serverState).filter((k) => SC.SHARED_CONFIG.indexOf(k) === -1 && SC.PRIVATE_KEYS.indexOf(k) === -1 && SC.CLIENT_ONLY_KEYS.indexOf(k) === -1);
t("U-drift the app's REAL top-level fields are all classified in _scope.js (add any new field to SHARED_CONFIG or PRIVATE_KEYS)", unclassified.length === 0, unclassified.join());
const teachers = base.users.filter((u) => u.role === "TEACHER");
t("U0 fixture: the demo school has teachers, students and assignments to test with", teachers.length >= 3 && base.students.length > 5 && base.teacherAssignments.length > 0 && base.formTeacherAssignments.length > 0);
teachers.forEach((u) => {
  const proj = SC.projectStateForUser(base, u);
  renderAll("Teacher '" + u.name + "' (" + proj.students.length + " of " + base.students.length + " students visible)", u, ["dashboard", "students", "score-entry", "form-review", "reports"]);
});
const anyTeacherScoped = teachers.some((u) => SC.projectStateForUser(base, u).students.length < base.students.length);
t("U1 at least one teacher really is narrowed (the smoke test is exercising scoping, not a no-op)", anyTeacherScoped);
renderAll("Principal", byRole("PRINCIPAL"), VIEWS.filter((v) => ["settings", "audit", "fees"].indexOf(v) === -1));
renderAll("Academic Supervisor", byRole("ACADEMIC_SUPERVISOR"), VIEWS.filter((v) => ["settings", "audit", "fees"].indexOf(v) === -1));
renderAll("Admin", byRole("ADMIN"), VIEWS);
const prop = { id: "ow", name: "Owner", role: "PROPRIETOR", active: true }, acct = { id: "ac", name: "Bursar", role: "ACCOUNTANT", active: true };
const b2 = JSON.parse(JSON.stringify(base)); b2.users.push(prop, acct);
const keep = base.users; base.users = b2.users;
renderAll("Proprietor", prop, ["dashboard", "students", "reports", "analytics", "fees"]);
renderAll("Accountant", acct, ["dashboard", "students", "fees"]);
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
