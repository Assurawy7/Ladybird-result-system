/* ==========================================================================
   _portal-service.js   (UPGRADE, slice 4: parents & guardians portal)

   Parents are NOT staff users. They have their own accounts, their own sessions and their own endpoints,
   and they can never reach the staff endpoints or the school record. Every read a parent makes is limited
   to children linked to THEIR account (re-checked on every request - a guessed id gets "not found"), and
   results are shown only when the class's results are PUBLISHED.

   Staff side (Administrator / Super Admin): create a parent account (with a one-time temporary password),
   link or unlink children, deactivate, issue a one-time reset code.
   Parent side: sign in, change password, children, published results + report card, fee invoices, receipts,
   attendance, announcements, notifications.
   Passwords are hashed (bcrypt in production); reset codes are hashed, expire in 24 h and work once.
   ========================================================================== */
"use strict";
const crypto = require("crypto");
const { FeesError: HttpError, buildReceipt, withTotals } = require("./_fees-service");
const { collect, warningFor, emptyCounts, rate } = require("./_attendance-service");
const Timetable = require("./_timetable-service");

const MANAGERS = ["SUPER_ADMIN", "ADMIN"];
const ANNOUNCERS = ["SUPER_ADMIN", "ADMIN", "PRINCIPAL"];
const SESSION_DAYS = 14;
const RESET_HOURS = 24;
const PASSWORD_MIN = 8;

const bad = (m, code) => new HttpError(400, m, code);
const forbidden = (m) => new HttpError(403, m || "You are not allowed to do that.", "FORBIDDEN");
const notFound = (m) => new HttpError(404, m || "Not found.", "NOT_FOUND");
const conflict = (m, code) => new HttpError(409, m, code);
const unauthorized = (m) => new HttpError(401, m || "Please sign in.", "UNAUTHORIZED");
const clean = (v, n) => String(v == null ? "" : v).trim().slice(0, n || 200);
const sha = (x) => crypto.createHash("sha256").update(x).digest("hex");
const todayIso = (now) => now().toISOString().slice(0, 10);
const addDays = (iso, d) => { const t = new Date(iso + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + d); return t.toISOString().slice(0, 10); };

/* readable, unambiguous characters (no 0/O, 1/l/I) */
const ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function randomText(n) { const b = crypto.randomBytes(n); let s = ""; for (let i = 0; i < n; i++) s += ALPHABET[b[i] % ALPHABET.length]; return s; }
const normPhone = (p) => { const d = String(p || "").replace(/[^\d+]/g, ""); return d || null; };
const normEmail = (e) => { const v = clean(e, 120).toLowerCase(); return v || null; };

function passwordProblem(pw, account) {
  if (typeof pw !== "string" || pw.length < PASSWORD_MIN) return "Use at least " + PASSWORD_MIN + " characters.";
  if (pw.length > 100) return "That password is too long.";
  const low = pw.toLowerCase();
  if (account && account.username && low === String(account.username).toLowerCase()) return "The password cannot be your username.";
  if (/^(.)\1+$/.test(pw) || ["password", "12345678", "123456789", "qwertyui", "11111111"].indexOf(low) > -1) return "That password is too easy to guess.";
  return null;
}

function createPortalService(store, deps) {
  deps = deps || {};
  const now = deps.now || (() => new Date());
  const getClassTimetable = deps.getClassTimetable || Timetable.getClassTimetable;
  const newId = deps.newId || ((p) => p + "_" + crypto.randomBytes(8).toString("hex"));
  const hash = deps.hash || (async () => { throw new Error("hash not configured"); });
  const compare = deps.compare || (async () => false);
  const DUMMY = deps.dummyHash || "$2a$10$abcdefghijklmnopqrstuuG1Y2sGq5V2Zr9v9wU1m7z8w0Jk0ZBLy";   // makes unknown-user logins cost the same as real ones

  const needManager = (actor) => { if (!actor || MANAGERS.indexOf(actor.role) === -1) throw forbidden(); };
  const audit = (t, actor, action, subject, details) => t.audit({ actorId: actor.id, actorRole: actor.role, category: "PARENT_PORTAL", action, subject: subject || null, details: details || {} });
  const publicAccount = (a) => ({ id: a.id, name: a.displayName, username: a.username, email: a.email, phone: a.phone, smsOptIn: !!a.smsOptIn, active: a.active, mustChangePassword: !!a.mustChangePassword });

  /* ============================== staff side ============================== */
  async function createParent(actor, input) {
    needManager(actor);
    const name = clean(input.name, 100); if (!name) throw bad("Enter the parent's name.");
    const phone = normPhone(input.phone), email = normEmail(input.email);
    let username = clean(input.username, 40).toLowerCase().replace(/[^a-z0-9._-]/g, "");
    if (!phone && !email && !username) throw bad("Enter a phone number, an email address or a username so the parent can sign in.");
    const ids = Array.from(new Set((input.studentIds || []).map(String)));
    if (!ids.length) throw bad("Link at least one child.");
    return store.tx(async (t) => {
      const refs = await t.refs();
      const known = new Set((refs.students || []).map((s) => s.id));
      const unknown = ids.filter((id) => !known.has(id));
      if (unknown.length) throw bad("A selected child was not found.");
      if (!username) username = phone ? phone.replace(/\D/g, "") : email.split("@")[0].replace(/[^a-z0-9._-]/g, "");
      if (await t.findAccount(username) || (phone && await t.findAccount(phone)) || (email && await t.findAccount(email))) throw conflict("A parent account with that username, phone or email already exists. Open it and link the child instead.", "DUP_ACCOUNT");
      const temp = randomText(10);
      const acc = await t.insertAccount({ id: newId("pa"), accountType: "PARENT", username, email, phone, passwordHash: await hash(temp), displayName: name, createdBy: actor.id, mustChangePassword: true, smsOptIn: !!input.smsOptIn });
      for (const sid of ids) await t.upsertLink({ accountId: acc.id, studentId: sid, relationship: clean(input.relationship, 40) || "Guardian", active: true, verifiedBy: actor.id });
      await audit(t, actor, "PARENT_CREATED", acc.id, { name, children: ids.length });
      return { account: publicAccount(acc), temporaryPassword: temp, username };
    });
  }
  async function linkStudent(actor, input) {
    needManager(actor);
    return store.tx(async (t) => {
      const acc = await t.getAccount(input.accountId); if (!acc || acc.accountType !== "PARENT") throw notFound("Parent account not found.");
      if (!(await t.refs()).students.some((s) => s.id === input.studentId)) throw bad("Student not found.");
      await t.upsertLink({ accountId: acc.id, studentId: input.studentId, relationship: clean(input.relationship, 40) || "Guardian", active: true, verifiedBy: actor.id });
      await audit(t, actor, "PARENT_LINKED", acc.id, { studentId: input.studentId });
      return { ok: true };
    });
  }
  async function unlinkStudent(actor, input) {
    needManager(actor);
    return store.tx(async (t) => {
      const acc = await t.getAccount(input.accountId); if (!acc) throw notFound("Parent account not found.");
      await t.upsertLink({ accountId: acc.id, studentId: input.studentId, relationship: "", active: false, verifiedBy: actor.id, keepRelationship: true });
      await audit(t, actor, "PARENT_UNLINKED", acc.id, { studentId: input.studentId });
      return { ok: true };
    });
  }
  async function setAccountActive(actor, input) {
    needManager(actor);
    return store.tx(async (t) => {
      const acc = await t.getAccount(input.accountId); if (!acc || acc.accountType !== "PARENT") throw notFound("Parent account not found.");
      await t.setAccountActive(acc.id, !!input.active);
      if (!input.active) await t.deleteSessionsFor(acc.id);
      await audit(t, actor, input.active ? "PARENT_ACTIVATED" : "PARENT_DEACTIVATED", acc.id, {});
      return { ok: true };
    });
  }
  async function issueResetCode(actor, input) {
    needManager(actor);
    return store.tx(async (t) => {
      const acc = await t.getAccount(input.accountId); if (!acc || acc.accountType !== "PARENT") throw notFound("Parent account not found.");
      const code = randomText(8);
      await t.insertResetCode({ id: newId("rc"), accountId: acc.id, codeHash: await hash(code), expiresAt: new Date(now().getTime() + RESET_HOURS * 3600000).toISOString(), createdBy: actor.id });
      await audit(t, actor, "PARENT_RESET_CODE_ISSUED", acc.id, {});
      return { code, expiresInHours: RESET_HOURS, username: acc.username };
    });
  }
  async function listParents(actor, input) {
    needManager(actor);
    return store.read(async (t) => {
      const refs = await t.refs(); const stu = {}; refs.students.forEach((s) => { stu[s.id] = s; });
      const q = clean(input && input.search, 60).toLowerCase();
      const out = [];
      for (const a of await t.listAccounts("PARENT")) {
        const kids = (await t.listLinks(a.id)).filter((l) => l.active).map((l) => ({ studentId: l.studentId, name: (stu[l.studentId] || {}).name || "(removed)", relationship: l.relationship }));
        const row = Object.assign(publicAccount(a), { children: kids });
        if (!q || (row.name + " " + (row.username || "") + " " + (row.phone || "") + " " + kids.map((k) => k.name).join(" ")).toLowerCase().indexOf(q) > -1) out.push(row);
      }
      return { parents: out.sort((a, b) => a.name.localeCompare(b.name)) };
    });
  }

  /* announcements (staff) */
  async function postAnnouncement(actor, input) {
    const title = clean(input.title, 120), body = clean(input.body, 2000);
    if (!title || !body) throw bad("Write a title and a message.");
    if (["PARENTS", "CLASS"].indexOf(input.audience) === -1) throw bad("Choose who should receive it.");
    const sendSms = input.sendSms === true;
    if (sendSms && ANNOUNCERS.indexOf(actor.role) === -1) throw forbidden("Only school leadership can send paid parent SMS messages.");
    if (sendSms && (!deps.smsConfigured || !deps.smsConfigured())) throw bad("Parent SMS is not configured for this school. Configure Termii SMS credentials first.", "CHANNEL_NOT_CONFIGURED");
    const created = await store.tx(async (t) => {
      const refs = await t.refs();
      let studentIds = null;
      if (input.audience === "CLASS") {
        if (!(refs.classArms || []).some((c) => c.id === input.classArmId)) throw bad("Choose a valid class.");
        const formOk = actor.role === "TEACHER" && (refs.formTeacherAssignments || []).some((a) => a.teacherId === actor.id && a.classArmId === input.classArmId && a.active);
        if (ANNOUNCERS.indexOf(actor.role) === -1 && !formOk) throw forbidden("You can only send announcements to your own class.");
        studentIds = refs.students.filter((s) => s.classArmId === input.classArmId).map((s) => s.id);
      } else if (ANNOUNCERS.indexOf(actor.role) === -1) throw forbidden("Only the Principal or an Administrator can message all parents.");
      const a = await t.insertAnnouncement({ id: newId("ann"), title, body, audience: input.audience, classArmId: input.audience === "CLASS" ? input.classArmId : null, createdBy: actor.id, createdByName: actor.name || "" });
      const notified = await t.notifyParents({ studentIds, kind: "ANNOUNCEMENT", title, body: body.slice(0, 200), refId: a.id });
      await audit(t, actor, "ANNOUNCEMENT_POSTED", a.id, { audience: input.audience, notified, smsRequested: sendSms });
      return { announcement: a, notified, studentIds };
    });
    if (!sendSms) return { announcement: created.announcement, notified: created.notified };
    const recipients = await store.read((t) => t.listSmsRecipients(created.studentIds));
    let sent=0, failed=0;
    for (let i=0; i<recipients.length; i+=5) {
      await Promise.all(recipients.slice(i,i+5).map(async (r) => {
        let status="FAILED", providerReference=null, failureReason=null;
        try {
          if (!deps.sendSms) throw new Error("SMS provider is unavailable.");
          const response=await deps.sendSms({to:r.phone,subject:title,text:body});
          status="SENT"; providerReference=response.providerReference;
        } catch(e) { failureReason=String(e&&e.message||"SMS delivery failed").replace(/\\s+/g," ").slice(0,180); }
        await store.tx((t)=>t.recordParentSmsDelivery({id:newId("psms"),announcementId:created.announcement.id,accountId:r.accountId,phone:r.phone,status,providerReference,failureReason}));
        if(status==="SENT")sent++;else failed++;
      }));
    }
    return { announcement: created.announcement, notified: created.notified, sms: { eligible:recipients.length, sent, failed } };
  }

  async function setSmsConsent(actor, input) {
    needManager(actor);
    return store.tx(async (t) => {
      const acc=await t.getAccount(clean(input.accountId,100));
      if(!acc||acc.accountType!=="PARENT")throw notFound("Parent account not found.");
      await t.setSmsConsent(acc.id,!!input.smsOptIn);
      await audit(t,actor,input.smsOptIn?"PARENT_SMS_OPT_IN":"PARENT_SMS_OPT_OUT",acc.id,{});
      return {ok:true,smsOptIn:!!input.smsOptIn};
    });
  }

  /* ============================== parent auth ============================== */
  async function login(input) {
    const ident = clean(input.identifier, 120).toLowerCase(); const password = String(input.password || "");
    if (!ident || !password) throw bad("Enter your username (or phone/email) and password.");
    return store.tx(async (t) => {
      const acc = await t.findAccount(ident) || await t.findAccount(normPhone(ident) || "\u0000");
      const ok = await compare(password, acc ? acc.passwordHash : DUMMY);
      if (!acc || !ok || !acc.active || acc.accountType !== "PARENT") throw unauthorized("Wrong username or password.");
      const token = crypto.randomBytes(32).toString("hex");
      const expiresAt = new Date(now().getTime() + SESSION_DAYS * 86400000);
      await t.insertSession({ tokenHash: sha(token), accountId: acc.id, expiresAt: expiresAt.toISOString(), userAgent: clean(input.userAgent, 200) });
      await t.touchLogin(acc.id);
      return { token, expiresAt, account: publicAccount(acc) };
    });
  }
  async function authenticate(token) {
    if (!token) return null;
    return store.read(async (t) => {
      const s = await t.findSession(sha(String(token)));
      if (!s || new Date(s.expiresAt) <= now()) return null;
      const acc = await t.getAccount(s.accountId);
      if (!acc || !acc.active || acc.accountType !== "PARENT") return null;
      const links = (await t.listLinks(acc.id)).filter((l) => l.active);
      return { accountId: acc.id, account: publicAccount(acc), studentIds: links.map((l) => l.studentId), relationships: links.reduce((m, l) => { m[l.studentId] = l.relationship; return m; }, {}) };
    });
  }
  async function logout(token) { if (token) await store.tx((t) => t.deleteSession(sha(String(token)))); return { ok: true }; }
  async function changePassword(auth, input, currentToken) {
    return store.tx(async (t) => {
      const acc = await t.getAccount(auth.accountId);
      if (!(await compare(String(input.currentPassword || ""), acc.passwordHash))) throw unauthorized("Your current password is not correct.");
      const problem = passwordProblem(input.newPassword, acc); if (problem) throw bad(problem);
      await t.setPassword(acc.id, await hash(input.newPassword), false);
      await t.deleteSessionsFor(acc.id, currentToken ? sha(String(currentToken)) : null);   // every other device is signed out
      return { ok: true };
    });
  }
  async function resetWithCode(input) {
    const ident = clean(input.identifier, 120).toLowerCase(), code = String(input.code || "").trim();
    const generic = bad("That code is not valid or has expired. Ask the school for a new one.", "BAD_CODE");
    if (!ident || !code) throw generic;
    return store.tx(async (t) => {
      const acc = await t.findAccount(ident) || await t.findAccount(normPhone(ident) || "\u0000");
      let matched = null;
      if (acc && acc.active) for (const c of await t.listResetCodes(acc.id)) { if (!c.usedAt && new Date(c.expiresAt) > now() && await compare(code, c.codeHash)) { matched = c; break; } }
      if (!matched) { await compare(code, DUMMY); throw generic; }
      const problem = passwordProblem(input.newPassword, acc); if (problem) throw bad(problem);
      await t.markResetCodeUsed(matched.id);
      await t.setPassword(acc.id, await hash(input.newPassword), false);
      await t.deleteSessionsFor(acc.id);
      return { ok: true };
    });
  }

  /* ============================== parent reads ============================== */
  const linkedOnly = (auth, studentId) => { if (!auth || auth.studentIds.indexOf(studentId) === -1) throw notFound("Child not found."); };

  async function children(auth) {
    return store.read(async (t) => {
      const refs = await t.refs(); const arms = {}; refs.classArms.forEach((c) => { arms[c.id] = c.name; });
      return { children: refs.students.filter((s) => auth.studentIds.indexOf(s.id) > -1).map((s) => ({ id: s.id, name: s.name, admissionNo: s.admissionNo || "", classLabel: arms[s.classArmId] || "", status: s.status, relationship: auth.relationships[s.id] || "" })) };
    });
  }
  async function results(auth, studentId) {
    linkedOnly(auth, studentId);
    if (!deps.published) throw new HttpError(503, "Results are not available yet.");
    return { terms: await deps.published(await store.read((t) => t.fullState()), studentId) };
  }
  async function reportCard(auth, studentId, sessionId, termId) {
    linkedOnly(auth, studentId);
    if (!deps.reportCardHtml) throw new HttpError(503, "Report cards are not available yet.");
    const html = await deps.reportCardHtml(await store.read((t) => t.fullState()), studentId, sessionId, termId);
    if (!html) throw notFound("These results have not been published.");
    return { html };
  }
  async function fees(auth, studentId) {
    linkedOnly(auth, studentId);
    return store.read(async (t) => {
      const rows = (await t.listInvoiceTotals({ studentId })).map((r) => withTotals(r.invoice, r.totals)).filter((i) => i.status !== "VOID");
      const out = [];
      for (const inv of rows.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))) out.push({ invoice: inv, items: await t.listInvoiceItems(inv.id), payments: await t.listPayments(inv.id) });
      return { invoices: out, outstandingKobo: rows.reduce((a, i) => a + Math.max(0, i.balanceKobo), 0) };
    });
  }
  async function receipt(auth, paymentId) {
    return store.read(async (t) => {
      const p = await t.getPayment(paymentId); if (!p) throw notFound("Receipt not found.");
      const inv = await t.getInvoice(p.invoiceId, { lock: false });
      if (!inv || auth.studentIds.indexOf(inv.studentId) === -1) throw notFound("Receipt not found.");     // not yours = does not exist
      return buildReceipt(t, paymentId);
    });
  }
  async function attendance(auth, studentId, range) {
    linkedOnly(auth, studentId);
    return store.read(async (t) => {
      const refs = await t.refs(); const stu = refs.students.find((s) => s.id === studentId);
      const from = (range && range.from) || addDays(todayIso(now), -120), to = (range && range.to) || todayIso(now);
      const { per } = await collect(t, refs, stu.classArmId, from, to);
      const e = per[studentId] || { counts: emptyCounts(), days: [] };
      return { studentId, from, to, counts: e.counts, ratePercent: rate(e.counts), days: e.days.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 200) };
    });
  }
  async function timetable(auth, studentId) {
    linkedOnly(auth, studentId);
    const child = await store.read(async (t) => {
      const refs = await t.refs();
      const student = (refs.students || []).find((s) => s.id === studentId);
      if (!student) throw notFound("Child not found.");
      return { classArmId: student.classArmId || "" };
    });
    if (!child.classArmId) return { version: null, slots: [] };
    try {
      const result = await getClassTimetable(child.classArmId);
      return { version: result && result.version || null, slots: result && Array.isArray(result.slots) ? result.slots : [] };
    } catch (err) {
      // Timetable is an optional feature until migration 0009 is applied.
      if (err && err.code === "42P01") return { version: null, slots: [] };
      throw err;
    }
  }
  async function announcements(auth) {
    return store.read(async (t) => {
      const refs = await t.refs();
      const arms = Array.from(new Set(refs.students.filter((s) => auth.studentIds.indexOf(s.id) > -1).map((s) => s.classArmId)));
      return { announcements: await t.listAnnouncementsFor({ classArmIds: arms, limit: 50 }) };
    });
  }
  async function notifications(auth) { return store.read(async (t) => ({ notifications: await t.listPortalNotifications(auth.accountId, 50) })); }
  async function markRead(auth, ids) { return store.tx(async (t) => { await t.markNotificationsRead(auth.accountId, (ids || []).map(String)); return { ok: true }; }); }

  /** Only the school's name and motto - safe to show before anyone has signed in. */
  async function publicInfo() {
    return store.read(async (t) => { const sc = (await t.refs()).school || {}; return { name: String(sc.name || ""), motto: String(sc.motto || "") }; });
  }

  return { publicInfo, createParent, linkStudent, unlinkStudent, setAccountActive, issueResetCode, listParents, postAnnouncement,
           login, authenticate, logout, changePassword, resetWithCode, children, results, reportCard, fees, receipt, attendance, timetable, announcements, notifications, markRead, setSmsConsent };
}

module.exports = { createPortalService, passwordProblem, SESSION_DAYS };
