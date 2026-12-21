/* UPGRADE D6 - Proprietor & Accountant roles, plus legacy-role compatibility. Real bundled app.js in a vm. */
const fs = require("fs"), vm = require("vm"), path = require("path");
const R = path.join(__dirname, "..");
let pass = 0, fail = 0; const t = (n, c, x) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c || !x ? "" : "  -> " + x)); };
const ctx = { console, Date, JSON, Promise, Object, Array, Math, Set, String, Number,
  document: { getElementById: () => null, querySelectorAll: () => [], addEventListener() {}, createElement: () => ({ style: {} }), body: { appendChild() {} } },
  localStorage: { setItem() {}, getItem() { return null; }, removeItem() {} }, navigator: { onLine: true }, window: { addEventListener() {}, confirm: () => true }, alert() {},
  setTimeout: () => 0, clearTimeout() {}, setInterval() { return 1; }, clearInterval() {}, fetch: () => Promise.reject(new Error("x")) };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(R + "/app.js", "utf8"), ctx);
vm.runInContext(fs.readFileSync(R + "/tests/helpers/class-world.js", "utf8"), ctx);
const run = (code) => vm.runInContext(code, ctx);
run('__buildClass("Junior Secondary", 12, {})');

const navFor = (role) => JSON.parse(run('JSON.stringify(navVisibleFor({role:"' + role + '"}).map(function(n){return n.id}))'));
t("R1 labels exist for the new roles", run("ROLE_LABELS.PROPRIETOR") === "Proprietor" && run("ROLE_LABELS.ACCOUNTANT") === "Accountant / Bursar");
t("R2 PROPRIETOR navigation = dashboard, students, reports, fees, analytics only", navFor("PROPRIETOR").join() === "dashboard,students,reports,fees,analytics");
t("R3 ACCOUNTANT navigation = dashboard, students, fees only (no scores, reviews, approvals, settings, audit)", navFor("ACCOUNTANT").join() === "dashboard,students,fees");
const sub = (all, old) => { let i = 0; old.forEach((id) => { const j = all.indexOf(id, i); if (j < 0) throw new Error("missing or reordered: " + id); i = j + 1; }); return true; };
t("R4 legacy role menus keep every existing item in its original order while new timetable and messaging entries are added", sub(navFor("ACADEMIC_SUPERVISOR"), ["dashboard", "students", "teachers", "score-entry", "form-review", "approvals", "reports", "analytics"]) && sub(navFor("TEACHER"), ["dashboard", "students", "score-entry", "form-review", "reports"]) && navFor("TEACHER").indexOf("timetable") > -1 && navFor("TEACHER").indexOf("staff-messages") > -1 && sub(navFor("ADMIN"), ["dashboard", "students", "teachers", "score-entry", "form-review", "approvals", "reports", "analytics"]) && navFor("ADMIN").indexOf("fees") > -1 && navFor("PRINCIPAL").indexOf("fees") === -1);
t("R4b a Teacher sees Attendance and Parents ONLY when they are a Form Teacher; Admin/Principal as designed", (() => { const form = run('(function(){ var a = state.formTeacherAssignments.filter(function(x){return x.active})[0]; var u = state.users.filter(function(x){return x.id===a.teacherId})[0]; return JSON.stringify(navVisibleFor(u).map(function(n){return n.id})); })()'); const f = JSON.parse(form); const plain = JSON.parse(run('JSON.stringify(navVisibleFor({role:"TEACHER", id:"nobody"}).map(function(n){return n.id}))')); return f.indexOf("attendance") > -1 && f.indexOf("parents") > -1 && plain.indexOf("attendance") === -1 && plain.indexOf("parents") === -1 && navFor("PRINCIPAL").indexOf("parents") > -1 && navFor("ACCOUNTANT").indexOf("attendance") === -1 && navFor("PROPRIETOR").indexOf("parents") === -1; })());
t("R5 neither new role counts as a whole-school academic role", !run('isWholeSchoolRole("PROPRIETOR")') && !run('isWholeSchoolRole("ACCOUNTANT")') && run('isWholeSchoolRole("ACADEMIC_SUPERVISOR")'));
for (const role of ["PROPRIETOR", "ACCOUNTANT"]) {
  run('state.currentUser = {id:"x", name:"Ola Test", role:"' + role + '", active:true}');
  const html = run("renderDashboard()");
  t("R6 " + role + " gets a working dashboard with real counts", /Active students/.test(html) && /Welcome, Ola/.test(html) && /<div class="stat-value">12<\/div>/.test(html));
}
run('state.currentUser = {id:"x", name:"Ola Test", role:"PROPRIETOR", active:true}');
t("R7 only the Proprietor sees the teaching-staff count", /Teaching staff/.test(run("renderDashboard()")) && (run('state.currentUser.role="ACCOUNTANT"'), !/Teaching staff/.test(run("renderDashboard()"))));
run('state.currentUser = state.users.filter(function(u){return u.role==="SUPER_ADMIN"})[0]');
const dash = run("renderDashboard()");
t("R8 the existing Super Admin dashboard still renders", dash.length > 500 && /Welcome,/.test(dash) && /Personal welcome/.test(dash));
t("R9 an existing TEACHER dashboard still renders", (() => { run('state.currentUser = state.users.filter(function(u){return u.role==="TEACHER"})[0]'); const html = run("renderDashboard()"); return /Welcome,/.test(html) && /Personal welcome/.test(html); })());
run('state.currentUser = state.users.filter(function(u){return u.role==="SUPER_ADMIN"})[0]');
const settings = run("renderUsersSettings()");
t("R10 admins can create Proprietor and Accountant accounts; Academic Supervisor option kept", /value="PROPRIETOR"/.test(settings) && /value="ACCOUNTANT"/.test(settings) && /value="ACADEMIC_SUPERVISOR"/.test(settings));
t("R11 every existing seeded role still has a label (no account is orphaned)", run('state.users.every(function(u){return !!ROLE_LABELS[u.role]})'));
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
