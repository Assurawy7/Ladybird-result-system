/* Shared attendance + parent-portal suite. Run by tests/portal.test.js (in-memory) and tests/db/portal.pg.test.js (real PostgreSQL).
   makeEnv() must return a FRESH, EMPTY environment: { att, portal, fees, store, now(), setNow(d) }. */
"use strict";
const { FeesError } = require("../../netlify/functions/_fees-service");

const NOW0 = new Date("2026-12-10T09:00:00Z");
const A = (id, role) => ({ id, role, name: role + " " + id });
const SA = A("sa", "SUPER_ADMIN"), AD = A("ad", "ADMIN"), PN = A("pn", "PRINCIPAL"), AC = A("ac", "ACCOUNTANT"), PR = A("pr", "PROPRIETOR");
const TA = A("tA", "TEACHER"), TB = A("tB", "TEACHER"), TC = A("tC", "TEACHER");   // TA form teacher of jss1a, TB of jss1b, TC subject-only

const refs = () => ({
  school: { name: "Ladybird Schools" }, currentSessionId: "ses1", currentTermId: "t1",
  sessions: [{ id: "ses1", name: "2026/2027" }],
  terms: [{ id: "t1", sessionId: "ses1", name: "First Term" }, { id: "t2", sessionId: "ses1", name: "Second Term" }],
  classArms: [{ id: "jss1a", name: "JSS 1A" }, { id: "jss1b", name: "JSS 1B" }],
  formTeacherAssignments: [{ teacherId: "tA", classArmId: "jss1a", active: true }, { teacherId: "tB", classArmId: "jss1b", active: true }, { teacherId: "tOld", classArmId: "jss1a", active: false }],
  students: [
    { id: "s1", name: "Aisha Bello", admissionNo: "L/1", classArmId: "jss1a", status: "Active" },
    { id: "s2", name: "Musa Ibrahim", admissionNo: "L/2", classArmId: "jss1a", status: "Active" },
    { id: "s3", name: "Ngozi Eze", admissionNo: "L/3", classArmId: "jss1a", status: "Repeated" },
    { id: "s4", name: "Tunde Ade", admissionNo: "L/4", classArmId: "jss1b", status: "Active" },
    { id: "s5", name: "Grace Obi", admissionNo: "L/5", classArmId: "jss1a", status: "Graduated" },
  ],
});
const ids = (m) => ({ P: "P", A: "A", L: "L", E: "E" }[m]);

module.exports = function runPortalSuite(label, makeEnv, opts) {
  opts = opts || {};
  const tests = [];
  const T = (name, fn) => tests.push({ name, fn });
  const ok = (c, m) => { if (!c) throw new Error(m || "assertion failed"); };
  const rejects = async (p, status, code) => {
    try { await p; } catch (e) {
      if (!(e instanceof FeesError)) throw new Error("expected a handled error, got: " + (e && e.message));
      if (status && e.status !== status) throw new Error("expected HTTP " + status + " but got " + e.status + " (" + e.message + ")");
      if (code && e.code !== code) throw new Error("expected code " + code + " but got " + e.code);
      return e;
    }
    throw new Error("expected the call to be refused, but it succeeded");
  };
  const day = (env, daysAgo) => { const t = new Date(env.now().getTime() - daysAgo * 86400000); return t.toISOString().slice(0, 10); };
  const marks = (m) => Object.keys(m).map((id) => ({ studentId: id, status: m[id] }));
  const classA = { s1: "P", s2: "P", s3: "P" };                       // active students of jss1a (s5 graduated is not on the register)
  const take = (env, actor, classArmId, date, m, extra) => env.att.saveRegister(actor, Object.assign({ classArmId, date, marks: marks(m || classA) }, extra || {}));
  async function parent(env, o) {
    const r = await env.portal.createParent(AD, Object.assign({ name: "Mrs Bello", phone: "08031112222", studentIds: ["s1"], relationship: "Mother" }, o || {}));
    const login = await env.portal.login({ identifier: r.username, password: r.temporaryPassword });
    return Object.assign({ r, login, auth: await env.portal.authenticate(login.token) });
  }

  /* ============================ ATTENDANCE ============================ */
  T("AT1 the Form Teacher takes today's register for their own class", async (env) => {
    const r = await take(env, TA, "jss1a", day(env, 0));
    ok(r.created === true && r.changed === 3);
    const g = await env.att.getRegister(TA, { classArmId: "jss1a", date: day(env, 0) });
    ok(g.exists && g.students.length === 3 && g.students.every((s) => s.status === "P") && g.takenBy === "TEACHER tA" && g.canEdit);
    ok(!g.students.some((s) => s.id === "s5"), "a graduated student is not on the register");
  });
  T("AT2 a register must be complete and valid: every active student marked, real statuses, real dates", async (env) => {
    const d = day(env, 0);
    await rejects(take(env, TA, "jss1a", d, { s1: "P", s2: "A" }), 422, "INCOMPLETE");
    await rejects(env.att.saveRegister(TA, { classArmId: "jss1a", date: d, marks: [] }), 400);
    await rejects(take(env, TA, "jss1a", d, { s1: "P", s2: "P", s3: "X" }), 400);
    await rejects(take(env, TA, "jss1a", d, { s1: "P", s2: "P", s3: "P", s4: "P" }), 400);          // s4 is in another class
    await rejects(env.att.saveRegister(TA, { classArmId: "jss1a", date: d, marks: [{ studentId: "s1", status: "P" }, { studentId: "s1", status: "A" }, { studentId: "s2", status: "P" }, { studentId: "s3", status: "P" }] }), 400);
    await rejects(take(env, TA, "jss1a", "2026-12-25"), 400);                                          // the future
    await rejects(take(env, TA, "jss1a", "2026-02-30"), 400);
    await rejects(take(env, TA, "nope", d), 400);
    ok((await env.att.getRegister(TA, { classArmId: "jss1a", date: d })).exists === false, "nothing was saved by the refused attempts");
  });
  T("AT3 only that class's Form Teacher (and whole-school roles) may take or read a register", async (env) => {
    const d = day(env, 0);
    for (const a of [TB, TC, AC, PR, { id: "tOld", role: "TEACHER", name: "Old" }]) { await rejects(take(env, a, "jss1a", d), 403); await rejects(env.att.getRegister(a, { classArmId: "jss1a", date: d }), 403); }
    for (const a of [SA, AD, PN, A("su", "ACADEMIC_SUPERVISOR")]) { ok((await take(env, a, "jss1a", day(env, [SA, AD, PN].indexOf(a) + 1))).created); }
    ok((await take(env, TB, "jss1b", d, { s4: "P" })).created, "another form teacher can take THEIR class");
  });
  T("AT4 correcting a mark needs a reason, is logged, and an unchanged resubmission is a no-op", async (env) => {
    const d = day(env, 1); await take(env, TA, "jss1a", d, { s1: "P", s2: "P", s3: "A" });
    const same = await take(env, TA, "jss1a", d, { s1: "P", s2: "P", s3: "A" });
    ok(same.changed === 0 && same.created === false);
    await rejects(take(env, TA, "jss1a", d, { s3: "E" }), 400, "REASON_REQUIRED");
    await rejects(take(env, TA, "jss1a", d, { s3: "E" }, { reason: "no" }), 400, "REASON_REQUIRED");
    const c = await take(env, TA, "jss1a", d, { s3: "E" }, { reason: "Parent phoned: she was ill" });
    ok(c.changed === 1);
    const g = await env.att.getRegister(TA, { classArmId: "jss1a", date: d });
    ok(g.students.find((s) => s.id === "s3").status === "E" && g.corrections.length === 1 && g.corrections[0].oldStatus === "A" && g.corrections[0].newStatus === "E" && /ill/.test(g.corrections[0].reason) && g.corrections[0].correctedBy === "tA");
  });
  T("AT5 time limits: a Form Teacher may take/correct only the last 7 days; an Administrator can go further back", async (env) => {
    await rejects(take(env, TA, "jss1a", day(env, 9)), 403);
    ok((await take(env, TA, "jss1a", day(env, 7))).created);
    ok((await take(env, AD, "jss1a", day(env, 30))).created);
    await take(env, AD, "jss1a", day(env, 20));
    await rejects(take(env, TA, "jss1a", day(env, 20), { s1: "A" }, { reason: "late correction" }), 403);
    ok((await take(env, AD, "jss1a", day(env, 20), { s1: "A" }, { reason: "corrected by admin" })).changed === 1);
    await rejects(take(env, SA, "jss1a", day(env, 900)), 403);
    ok((await env.att.getRegister(TA, { classArmId: "jss1a", date: day(env, 20) })).canEdit === false, "the screen is told it is read-only for the teacher");
  });
  T("AT6 absence alerts: each linked parent is told ONCE per child and day (never twice, never for present/late/excused)", async (env) => {
    const p1 = await parent(env); const p2 = await parent(env, { name: "Mr Bello", phone: "08033334444" });
    await env.portal.linkStudent(AD, { accountId: p1.r.account.id, studentId: "s2", relationship: "Mother" });   // p1 has s1 + s2; p2 has s1
    const d = day(env, 0);
    await take(env, TA, "jss1a", d, { s1: "A", s2: "L", s3: "E" });
    const n = async (p) => (await env.portal.notifications(p.auth)).notifications.filter((x) => x.kind === "ABSENCE");
    ok((await n(p1)).length === 1 && (await n(p2)).length === 1 && /Aisha/.test((await n(p1))[0].title), "only the ABSENT child triggers an alert");
    await take(env, TA, "jss1a", d, { s1: "P" }, { reason: "marked by mistake" });
    await take(env, TA, "jss1a", d, { s1: "A" }, { reason: "actually absent after all" });
    ok((await n(p1)).length === 1, "A -> P -> A does not alert again");
    await take(env, TA, "jss1a", day(env, 1), { s1: "A", s2: "P", s3: "P" });
    ok((await n(p1)).length === 2, "a different day alerts again");
    const stranger = await parent(env, { name: "Mr Eze", phone: "08055556666", studentIds: ["s3"] });
    ok((await n(stranger)).length === 0 || (await n(stranger)).every((x) => /Ngozi/.test(x.title)), "an unrelated parent is never alerted about someone else's child");
  });
  T("AT7 deactivated parents and unlinked children get no alerts", async (env) => {
    const p = await parent(env);
    await env.portal.unlinkStudent(AD, { accountId: p.r.account.id, studentId: "s1" });
    await take(env, TA, "jss1a", day(env, 0), { s1: "A", s2: "P", s3: "P" });
    ok((await env.portal.notifications(p.auth)).notifications.length === 0);
  });
  T("AT8 summary: counts, attendance rate (excused days are left out of the rate), class rate", async (env) => {
    const marksByDay = [{ s1: "P", s2: "P", s3: "A" }, { s1: "P", s2: "L", s3: "E" }, { s1: "A", s2: "P", s3: "P" }, { s1: "P", s2: "A", s3: "P" }];
    for (let i = 0; i < marksByDay.length; i++) await take(env, TA, "jss1a", day(env, i + 1), marksByDay[i]);
    const s = await env.att.summary(TA, { classArmId: "jss1a", from: day(env, 10), to: day(env, 0) });
    const r = (id) => s.rows.find((x) => x.studentId === id);
    ok(s.registers === 4 && r("s1").present === 3 && r("s1").absent === 1 && r("s1").ratePercent === 75, JSON.stringify(r("s1")));
    ok(r("s2").late === 1 && r("s2").present === 2 && r("s2").absent === 1 && r("s2").ratePercent === 75);
    ok(r("s3").excused === 1 && r("s3").absent === 1 && r("s3").present === 2 && r("s3").ratePercent === 66.7, "excused day not in the denominator: 2/3 = 66.7%: " + JSON.stringify(r("s3")));
    ok(s.classRatePercent === 72.7, String(s.classRatePercent));
  });
  T("AT9 warnings: 3 unexcused absences in a row, or a low rate over at least 10 days", async (env) => {
    for (let i = 0; i < 3; i++) await take(env, TA, "jss1a", day(env, 3 - i), { s1: "A", s2: "P", s3: "P" });
    let s = await env.att.summary(TA, { classArmId: "jss1a", from: day(env, 30), to: day(env, 0) });
    ok(s.warnings.length === 1 && s.warnings[0].studentId === "s1" && /3 unexcused absences in a row/.test(s.warnings[0].reasons[0]), JSON.stringify(s.warnings));
    await take(env, TA, "jss1a", day(env, 1), { s1: "P" }, { reason: "was present that day" });
    s = await env.att.summary(TA, { classArmId: "jss1a", from: day(env, 30), to: day(env, 0) });
    ok(s.warnings.length === 0, "a present day breaks the run; 75% over only 3-4 days is too few days to flag");
    for (let i = 5; i < 14; i++) await take(env, AD, "jss1a", day(env, i), { s1: i % 2 ? "A" : "P", s2: "P", s3: "P" });
    s = await env.att.summary(TA, { classArmId: "jss1a", from: day(env, 30), to: day(env, 0) });
    ok(s.warnings.some((w) => w.studentId === "s1" && /attendance rate/.test(w.reasons.join())), JSON.stringify(s.warnings));
  });
  T("AT10 monthly summary and one student's history", async (env) => {
    await take(env, TA, "jss1a", "2026-12-08", { s1: "A", s2: "P", s3: "P" }); await take(env, TA, "jss1a", "2026-12-09", { s1: "P", s2: "P", s3: "P" });
    const m = await env.att.monthly(TA, { classArmId: "jss1a", month: "2026-12" });
    ok(m.registers === 2 && m.from === "2026-12-01" && m.to === "2026-12-31");
    await rejects(env.att.monthly(TA, { classArmId: "jss1a", month: "Dec" }), 400);
    const h = await env.att.studentHistory(TA, { studentId: "s1" });
    ok(h.counts.A === 1 && h.counts.P === 1 && h.days[0].date === "2026-12-09" && h.ratePercent === 50);
    await rejects(env.att.studentHistory(TB, { studentId: "s1" }), 403);
    await rejects(env.att.studentHistory(TA, { studentId: "ghost" }), 404);
  });
  T("AT11 the proprietor may read summaries but not registers or take attendance; others see nothing", async (env) => {
    await take(env, TA, "jss1a", day(env, 0));
    ok((await env.att.summary(PR, { classArmId: "jss1a", from: day(env, 5), to: day(env, 0) })).registers === 1);
    await rejects(env.att.getRegister(PR, { classArmId: "jss1a", date: day(env, 0) }), 403);
    await rejects(take(env, PR, "jss1a", day(env, 1)), 403);
    for (const a of [AC, TB, TC]) await rejects(env.att.summary(a, { classArmId: "jss1a", from: day(env, 5), to: day(env, 0) }), 403);
    await rejects(env.att.summary(TA, { classArmId: "jss1a", from: day(env, 0), to: day(env, 5) }), 400);
  });
  T("AT12 term totals in the exact shape the report card uses (total days, present, absent, late)", async (env) => {
    await take(env, TA, "jss1a", day(env, 2), { s1: "P", s2: "A", s3: "E" }); await take(env, TA, "jss1a", day(env, 1), { s1: "L", s2: "P", s3: "P" });
    const t = await env.att.termSummary(TA, { classArmId: "jss1a" });
    const r = (id) => t.students.find((x) => x.studentId === id);
    ok(t.totalDays === 2 && r("s1").present === 2 && r("s1").late === 1 && r("s1").absent === 0 && r("s2").absent === 1 && r("s3").absent === 1 && r("s3").present === 1 && r("s1").totalDays === 2, JSON.stringify(t));
    await rejects(env.att.termSummary(TB, { classArmId: "jss1a" }), 403);
  });
  T("AT13 two people taking the same register at the same instant create ONE register", async (env) => {
    const d = day(env, 0);
    const rs = await Promise.allSettled([take(env, TA, "jss1a", d), take(env, AD, "jss1a", d)]);
    ok(rs.filter((r) => r.status === "fulfilled" && r.value.created).length === 1, rs.map((r) => r.status + (r.reason ? ":" + r.reason.message : "")).join(" | "));
    ok((await env.att.getRegister(AD, { classArmId: "jss1a", date: d })).students.length === 3);
  });
  T("AT14 every register and correction is audited with who did it", async (env) => {
    const d = day(env, 0); await take(env, TA, "jss1a", d); await take(env, TA, "jss1a", d, { s1: "A" }, { reason: "marked wrongly earlier" });
    const log = await env.store.read((t) => t.listAudit(50));
    ok(log.some((e) => e.action === "REGISTER_TAKEN" && e.actorId === "tA" && e.category === "ATTENDANCE") && log.some((e) => e.action === "REGISTER_CORRECTED" && e.details.reason === "marked wrongly earlier"));
  });

  /* ============================ PARENT ACCOUNTS ============================ */
  T("PS1 only Super Admin and Administrator manage parent accounts", async (env) => {
    for (const a of [PN, AC, PR, TA, TB]) { await rejects(env.portal.createParent(a, { name: "X", phone: "0801", studentIds: ["s1"] }), 403); await rejects(env.portal.listParents(a, {}), 403); await rejects(env.portal.issueResetCode(a, { accountId: "x" }), 403); }
    ok((await env.portal.createParent(SA, { name: "Mrs Bello", phone: "08031112222", studentIds: ["s1"] })).username === "08031112222");
  });
  T("PS2 creating a parent: one-time temporary password (stored only as a hash), must-change flag, linked children", async (env) => {
    const r = await env.portal.createParent(AD, { name: "Mrs Bello", phone: "0803 111 2222", email: "Bello@Example.com", studentIds: ["s1", "s2", "s1"], relationship: "Mother" });
    ok(r.temporaryPassword.length === 10 && r.account.mustChangePassword === true && r.username === "08031112222");
    const acc = (await env.store.read((t) => t.listAccounts("PARENT")))[0];
    ok(acc.passwordHash !== r.temporaryPassword && acc.passwordHash.indexOf(r.temporaryPassword) === -1 || /^H:/.test(acc.passwordHash), "the password is stored hashed");
    ok(JSON.stringify(acc).indexOf(r.temporaryPassword) === -1 || /^H:/.test(acc.passwordHash));
    ok((await env.store.read((t) => t.listLinks(acc.id))).length === 2, "the repeated child is linked once");
    const l = await env.portal.listParents(AD, {}); ok(l.parents[0].children.map((c) => c.name).sort().join() === "Aisha Bello,Musa Ibrahim");
  });
  T("PS3 parent creation validation and duplicates", async (env) => {
    const mk = (o) => env.portal.createParent(AD, Object.assign({ name: "Mrs Bello", phone: "08031112222", studentIds: ["s1"] }, o));
    await rejects(mk({ name: " " }), 400); await rejects(mk({ studentIds: [] }), 400); await rejects(mk({ studentIds: ["ghost"] }), 400); await rejects(mk({ phone: "", email: "", username: "" }), 400);
    await mk({});
    await rejects(mk({ name: "Someone else" }), 409, "DUP_ACCOUNT");                                // same phone
    await rejects(mk({ phone: "0809", email: "x@y.z", username: "08031112222" }), 409, "DUP_ACCOUNT");   // same username
    const e = await env.portal.createParent(AD, { name: "A", email: "a@b.co", studentIds: ["s1"] });
    await rejects(env.portal.createParent(AD, { name: "B", email: "A@B.CO", studentIds: ["s2"] }), 409, "DUP_ACCOUNT");
    ok(e.username === "a");
  });

  /* ============================ SIGN-IN ============================ */
  T("PS4 sign-in works with username, phone or email; wrong details give ONE generic message", async (env) => {
    const r = await env.portal.createParent(AD, { name: "Mrs Bello", phone: "08031112222", email: "bello@example.com", username: "mrsbello", studentIds: ["s1"] });
    for (const ident of ["mrsbello", "MRSBELLO", "08031112222", "bello@example.com"]) ok((await env.portal.login({ identifier: ident, password: r.temporaryPassword })).token.length === 64, ident);
    const e1 = await rejects(env.portal.login({ identifier: "mrsbello", password: "wrong-password" }), 401);
    const e2 = await rejects(env.portal.login({ identifier: "nobody", password: "whatever123" }), 401);
    ok(e1.message === e2.message, "a wrong password and an unknown user look identical");
    await rejects(env.portal.login({ identifier: "", password: "x" }), 400);
  });
  T("PS5 sessions: valid while fresh; expire; logout ends them; a deactivated account is signed out at once", async (env) => {
    const p = await parent(env);
    ok(p.auth && p.auth.studentIds.join() === "s1" && p.auth.account.mustChangePassword === true);
    ok((await env.portal.authenticate("garbage")) === null && (await env.portal.authenticate(null)) === null);
    await env.portal.setAccountActive(AD, { accountId: p.r.account.id, active: false });
    ok((await env.portal.authenticate(p.login.token)) === null, "deactivating kills the live session");
    await rejects(env.portal.login({ identifier: p.r.username, password: p.r.temporaryPassword }), 401);
    await env.portal.setAccountActive(AD, { accountId: p.r.account.id, active: true });
    const again = await env.portal.login({ identifier: p.r.username, password: p.r.temporaryPassword });
    await env.portal.logout(again.token); ok((await env.portal.authenticate(again.token)) === null);
    const old = await env.portal.login({ identifier: p.r.username, password: p.r.temporaryPassword });
    env.setNow(new Date(env.now().getTime() + 15 * 86400000)); ok((await env.portal.authenticate(old.token)) === null, "a session expires after 14 days");
  });
  T("PS5b safety net: a session is refused if its account is deactivated, even if the session itself was somehow left behind", async (env) => {
    const p = await parent(env);
    await env.store.tx((t) => t.setAccountActive(p.r.account.id, false));          // bypasses the service, so the session row survives
    ok((await env.portal.authenticate(p.login.token)) === null);
  });
  T("PS6 changing password: needs the current one, enforces a sensible new one, clears the must-change flag, signs out other devices", async (env) => {
    const p = await parent(env); const second = await env.portal.login({ identifier: p.r.username, password: p.r.temporaryPassword });
    await rejects(env.portal.changePassword(p.auth, { currentPassword: "nope", newPassword: "A-good-pass-1" }, p.login.token), 401);
    for (const bad of ["short", "12345678", "aaaaaaaa", "password", p.r.username, "x".repeat(101)]) await rejects(env.portal.changePassword(p.auth, { currentPassword: p.r.temporaryPassword, newPassword: bad }, p.login.token), 400);
    await env.portal.changePassword(p.auth, { currentPassword: p.r.temporaryPassword, newPassword: "A-good-pass-1" }, p.login.token);
    ok((await env.portal.authenticate(p.login.token)).account.mustChangePassword === false, "this device stays signed in, flag cleared");
    ok((await env.portal.authenticate(second.token)) === null, "the other device was signed out");
    await rejects(env.portal.login({ identifier: p.r.username, password: p.r.temporaryPassword }), 401);
    ok((await env.portal.login({ identifier: p.r.username, password: "A-good-pass-1" })).token);
  });
  T("PS7 forgotten password: staff issue a one-time code (hashed, 24 h, single use); wrong/expired/reused codes fail with one message", async (env) => {
    const p = await parent(env);
    const { code } = await env.portal.issueResetCode(AD, { accountId: p.r.account.id });
    ok(code.length === 8);
    ok(!JSON.stringify(await env.store.read((t) => t.listResetCodes(p.r.account.id))).includes(code) || /^H:/.test((await env.store.read((t) => t.listResetCodes(p.r.account.id)))[0].codeHash), "stored hashed");
    const e1 = await rejects(env.portal.resetWithCode({ identifier: p.r.username, code: "WRONGCODE", newPassword: "Another-pass-2" }), 400, "BAD_CODE");
    const e2 = await rejects(env.portal.resetWithCode({ identifier: "nobody", code, newPassword: "Another-pass-2" }), 400, "BAD_CODE");
    ok(e1.message === e2.message);
    await rejects(env.portal.resetWithCode({ identifier: p.r.username, code, newPassword: "short" }), 400);
    await env.portal.resetWithCode({ identifier: p.r.username, code, newPassword: "Another-pass-2" });
    ok((await env.portal.authenticate(p.login.token)) === null, "all old sessions end");
    ok((await env.portal.login({ identifier: p.r.username, password: "Another-pass-2" })).token);
    await rejects(env.portal.resetWithCode({ identifier: p.r.username, code, newPassword: "Third-pass-3" }), 400, "BAD_CODE");
    const c2 = await env.portal.issueResetCode(AD, { accountId: p.r.account.id });
    env.setNow(new Date(env.now().getTime() + 25 * 3600000));
    await rejects(env.portal.resetWithCode({ identifier: p.r.username, code: c2.code, newPassword: "Fourth-pass-4" }), 400, "BAD_CODE");
  });

  /* ============================ ISOLATION ============================ */
  T("PS8 a parent sees ONLY their own children; every other child id is 'not found' (same answer as an id that does not exist)", async (env) => {
    const a = await parent(env, { studentIds: ["s1"] }); const b = await parent(env, { name: "Mr Ade", phone: "08077778888", studentIds: ["s4"] });
    ok((await env.portal.children(a.auth)).children.map((c) => c.name).join() === "Aisha Bello" && (await env.portal.children(b.auth)).children.map((c) => c.name).join() === "Tunde Ade");
    const calls = [(id) => env.portal.results(a.auth, id), (id) => env.portal.reportCard(a.auth, id, "ses1", "t1"), (id) => env.portal.fees(a.auth, id), (id) => env.portal.attendance(a.auth, id)];
    for (const call of calls) { const other = await rejects(call("s4"), 404), ghost = await rejects(call("ghost"), 404); ok(other.message === ghost.message, "no way to tell whether an id exists"); await rejects(call("s2"), 404); }
    ok((await env.portal.children(a.auth)).children[0].classLabel === "JSS 1A" && (await env.portal.children(a.auth)).children[0].relationship === "Mother");
  });
  T("PS9 siblings: one parent account sees all their children; unlinking removes access immediately, even with a live session", async (env) => {
    const p = await parent(env, { studentIds: ["s1", "s4"] });
    ok((await env.portal.children(p.auth)).children.length === 2);
    await env.portal.unlinkStudent(AD, { accountId: p.r.account.id, studentId: "s4" });
    const fresh = await env.portal.authenticate(p.login.token);
    ok((await env.portal.children(fresh)).children.length === 1);
    await rejects(env.portal.fees(fresh, "s4"), 404);
    await env.portal.linkStudent(AD, { accountId: p.r.account.id, studentId: "s4", relationship: "Aunt" });
    const back = await env.portal.authenticate(p.login.token);
    ok((await env.portal.children(back)).children.find((c) => c.id === "s4").relationship === "Aunt");
    await rejects(env.portal.linkStudent(AD, { accountId: p.r.account.id, studentId: "ghost" }), 400);
    await rejects(env.portal.linkStudent(AD, { accountId: "ghost", studentId: "s1" }), 404);
  });

  /* ============================ RESULTS ============================ */
  T("PS10 only PUBLISHED results are ever shown (a parent cannot see, or guess their way to, an unpublished term)", async (env) => {
    const p = await parent(env);
    ok((await env.portal.results(p.auth, "s1")).terms.length === 0);
    await rejects(env.portal.reportCard(p.auth, "s1", "ses1", "t1"), 404);
    env.publish("s1", true);
    const r = await env.portal.results(p.auth, "s1"); ok(r.terms.length === 1 && r.terms[0].termId === "t1");
    ok(/CARD s1/.test((await env.portal.reportCard(p.auth, "s1", "ses1", "t1")).html));
    await rejects(env.portal.reportCard(p.auth, "s1", "ses1", "t2"), 404);
    env.publish("s1", false);
    await rejects(env.portal.reportCard(p.auth, "s1", "ses1", "t1"), 404);
  });

  /* ============================ FEES (read-only for parents) ============================ */
  async function billed(env) {
    const cat = await env.fees.saveCategory(AC, { name: "School Fees" });
    await env.fees.saveStructure(AC, { categoryId: cat.id, name: "Tuition", amountKobo: 10000000, scope: "ALL", sessionId: "ses1", termId: "t1" });
    await env.fees.generateInvoices(AC, { sessionId: "ses1", termId: "t1" });
    const inv = async (sid) => (await env.fees.listInvoices(AC, { studentId: sid })).invoices[0];
    return { inv };
  }
  T("PS11 a parent sees their child's invoices, payments and receipts (read-only) - and nobody else's", async (env) => {
    const { inv } = await billed(env); const p = await parent(env, { studentIds: ["s1"] });
    const i1 = await inv("s1"), i4 = await inv("s4");
    const pay = await env.fees.recordPayment(AC, { invoiceId: i1.id, amountKobo: 4000000, method: "TRANSFER", reference: "P-1", paidOn: "2026-12-01" });
    const bad = await env.fees.recordPayment(AC, { invoiceId: i1.id, amountKobo: 100000, method: "CASH", paidOn: "2026-12-02" });
    await env.fees.reversePayment(AC, { paymentId: bad.payment.id, reason: "entered twice by mistake" });
    const other = await env.fees.recordPayment(AC, { invoiceId: i4.id, amountKobo: 5000, method: "CASH", paidOn: "2026-12-01" });
    const f = await env.portal.fees(p.auth, "s1");
    ok(f.invoices.length === 1 && f.invoices[0].invoice.balanceKobo === 6000000 && f.outstandingKobo === 6000000 && f.invoices[0].items.length === 1);
    ok(f.invoices[0].payments.length === 2 && f.invoices[0].payments.some((x) => x.reversal), "reversed payments are shown as reversed");
    const rc = await env.portal.receipt(p.auth, pay.payment.id);
    ok(rc.payment.receiptNo === pay.payment.receiptNo && rc.balanceAfterKobo === 6000000 && rc.invoice.studentName === "Aisha Bello");
    await rejects(env.portal.receipt(p.auth, other.payment.id), 404);
    await rejects(env.portal.receipt(p.auth, "ghost"), 404);
    ok(typeof env.portal.recordPayment === "undefined" && typeof env.portal.reversePayment === "undefined", "the portal has no way to change money");
  });
  T("PS12 void invoices are hidden from parents", async (env) => {
    const { inv } = await billed(env); const p = await parent(env);
    await env.fees.voidInvoice(SA, { invoiceId: (await inv("s1")).id, reason: "wrong class billed" });
    ok((await env.portal.fees(p.auth, "s1")).invoices.length === 0);
  });

  /* ============================ ATTENDANCE (parent view) ============================ */
  T("PS13 a parent sees their child's attendance record only", async (env) => {
    const p = await parent(env);
    await take(env, TA, "jss1a", day(env, 2), { s1: "P", s2: "A", s3: "P" }); await take(env, TA, "jss1a", day(env, 1), { s1: "A", s2: "P", s3: "P" });
    const a = await env.portal.attendance(p.auth, "s1");
    ok(a.counts.P === 1 && a.counts.A === 1 && a.ratePercent === 50 && a.days.length === 2 && a.days[0].date === day(env, 1));
    ok(!JSON.stringify(a).includes("s2") && !JSON.stringify(a).includes("Musa"), "nothing about classmates");
  });

  /* ============================ ANNOUNCEMENTS & ALERTS ============================ */
  T("PS14 announcements reach the right parents: everyone, or one class; each gets one alert", async (env) => {
    const pa = await parent(env, { studentIds: ["s1"] }); const pb = await parent(env, { name: "Mr Ade", phone: "08077778888", studentIds: ["s4"] });
    const all = await env.portal.postAnnouncement(PN, { title: "Resumption", body: "School resumes on 8 January.", audience: "PARENTS" });
    ok(all.notified === 2);
    const cls = await env.portal.postAnnouncement(TA, { title: "Trip", body: "JSS 1A visits the museum Friday.", audience: "CLASS", classArmId: "jss1a" });
    ok(cls.notified === 1);
    const titles = async (p) => (await env.portal.announcements(p.auth)).announcements.map((x) => x.title).sort().join();
    ok(await titles(pa) === "Resumption,Trip" && await titles(pb) === "Resumption", "a class announcement is invisible to other classes' parents");
    ok((await env.portal.notifications(pb.auth)).notifications.map((n) => n.kind).join() === "ANNOUNCEMENT");
  });
  T("PS15 who may announce: Principal/Admin to everyone; a Form Teacher to their own class only; nobody else", async (env) => {
    await parent(env);
    const m = { title: "Hello", body: "Message body here", audience: "PARENTS" };
    for (const a of [TA, TB, TC, AC, PR]) await rejects(env.portal.postAnnouncement(a, m), 403);
    for (const a of [SA, AD, PN]) ok((await env.portal.postAnnouncement(a, m)).announcement.id);
    const c = Object.assign({}, m, { audience: "CLASS", classArmId: "jss1a" });
    for (const a of [TB, TC, AC, PR]) await rejects(env.portal.postAnnouncement(a, c), 403);
    ok((await env.portal.postAnnouncement(TA, c)).announcement.classArmId === "jss1a");
    await rejects(env.portal.postAnnouncement(TA, Object.assign({}, c, { classArmId: "jss1b" })), 403);
    await rejects(env.portal.postAnnouncement(AD, { title: " ", body: "x", audience: "PARENTS" }), 400);
    await rejects(env.portal.postAnnouncement(AD, { title: "t", body: "b", audience: "EVERYONE" }), 400);
    await rejects(env.portal.postAnnouncement(AD, { title: "t", body: "b", audience: "CLASS", classArmId: "nope" }), 400);
  });
  T("PS16 notifications: a parent can mark only their own as read", async (env) => {
    const a = await parent(env, { studentIds: ["s1"] }); const b = await parent(env, { name: "Mr Ade", phone: "08077778888", studentIds: ["s4"] });
    await env.portal.postAnnouncement(AD, { title: "Hi", body: "All parents", audience: "PARENTS" });
    const na = (await env.portal.notifications(a.auth)).notifications[0], nb = (await env.portal.notifications(b.auth)).notifications[0];
    await env.portal.markRead(a.auth, [na.id, nb.id]);
    ok((await env.portal.notifications(a.auth)).notifications[0].readAt && !(await env.portal.notifications(b.auth)).notifications[0].readAt, "someone else's notification is untouched");
  });
  T("PS17 parent management is audited with who did it", async (env) => {
    const p = await parent(env); await env.portal.issueResetCode(AD, { accountId: p.r.account.id }); await env.portal.unlinkStudent(AD, { accountId: p.r.account.id, studentId: "s1" });
    const log = await env.store.read((t) => t.listAudit(50)); const has = (a) => log.some((e) => e.action === a && e.actorId === "ad" && e.category === "PARENT_PORTAL");
    ok(has("PARENT_CREATED") && has("PARENT_RESET_CODE_ISSUED") && has("PARENT_UNLINKED"));
    ok(!JSON.stringify(log).includes(p.r.temporaryPassword), "no password or code ever appears in the audit trail");
  });
  T("PS18 the parent-list screen: search by parent, phone or child; deactivated parents are shown as such", async (env) => {
    await parent(env); const x = await parent(env, { name: "Mr Ade", phone: "08077778888", studentIds: ["s4"] });
    ok((await env.portal.listParents(AD, { search: "tunde" })).parents.length === 1 && (await env.portal.listParents(AD, { search: "0803" })).parents.length === 1 && (await env.portal.listParents(AD, {})).parents.length === 2);
    await env.portal.setAccountActive(AD, { accountId: x.r.account.id, active: false });
    ok((await env.portal.listParents(AD, {})).parents.find((p) => p.name === "Mr Ade").active === false);
  });

  /* ============================ runner ============================ */
  return async function run() {
    let pass = 0, fail = 0;
    for (const t of tests) {
      let env;
      try { env = await makeEnv(); await t.fn(env); pass++; console.log("PASS " + t.name); }
      catch (e) { fail++; console.log("FAIL " + t.name + "  -> " + (e && e.message)); if (process.env.PORTAL_TRACE) console.log(e && e.stack); }
      finally { if (env && env.cleanup) await env.cleanup(); }
    }
    console.log("\n[" + label + "] " + pass + " passed, " + fail + " failed");
    return { pass, fail };
  };
};
module.exports.refs = refs; module.exports.NOW0 = NOW0;
