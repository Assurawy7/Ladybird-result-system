/* ==========================================================================
   _attendance-service.js   (UPGRADE, slice 4: daily attendance)

   One register per class per day; one mark per student: P present, A absent, L late, E excused.
   Who may do what (enforced here, never only in the browser):
     - SUPER_ADMIN / ADMIN / PRINCIPAL / ACADEMIC_SUPERVISOR : any class, any date they are allowed to correct
     - TEACHER who is the active FORM TEACHER of that class   : that class only (taking it, and correcting it for 7 days)
     - a subject teacher who is not that class's form teacher, other form teachers, accountants, parents: no access
     - PROPRIETOR: read-only school summaries
   A saved mark is never silently changed: every change needs a reason and is written to an append-only log.
   Absences notify the linked parents once (never twice for the same child and day).
   Existing term summaries on report cards (state.attendance) are untouched; a Form Teacher can copy the
   daily totals into them with one button (termSummary below).
   ========================================================================== */
"use strict";
const crypto = require("crypto");
const { FeesError: HttpError } = require("./_fees-service");

const WHOLE = ["SUPER_ADMIN", "ADMIN", "PRINCIPAL", "ACADEMIC_SUPERVISOR"];
const STATUSES = ["P", "A", "L", "E"];
const BILLABLE = ["Active", "Repeated"];
const TEACHER_WINDOW_DAYS = 7;        // a form teacher may take / correct a register up to 7 days back
const WHOLE_WINDOW_DAYS = 400;
const WARN_CONSECUTIVE = 3;           // 3 unexcused absences in a row (most recent days)
const WARN_RATE = 75, WARN_MIN_DAYS = 10;

const bad = (m, code) => new HttpError(400, m, code);
const forbidden = (m) => new HttpError(403, m || "You are not allowed to do that.", "FORBIDDEN");
const notFound = (m) => new HttpError(404, m, "NOT_FOUND");
const conflict = (m, code) => new HttpError(409, m, code);
const unprocessable = (m, code) => new HttpError(422, m, code);

const isIso = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(s + "T00:00:00Z").toISOString().slice(0, 10) === s;
const todayIso = (now) => now().toISOString().slice(0, 10);
const addDays = (iso, d) => { const t = new Date(iso + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + d); return t.toISOString().slice(0, 10); };
const clean = (v, n) => String(v == null ? "" : v).trim().slice(0, n || 200);

/* attendance rate: (present + late) / (all recorded days, with EXCUSED days left out) */
function rate(c) {
  const denom = c.P + c.L + c.A;
  return denom ? Math.round((c.P + c.L) * 1000 / denom) / 10 : null;
}
function emptyCounts() { return { P: 0, A: 0, L: 0, E: 0 }; }

/* shared by the staff screens and the parent portal */
async function collect(t, refs, classArmId, from, to) {
  const regs = await t.listRegisters({ classArmId, from, to });
  const marks = await t.listMarksForRegisters(regs.map((r) => r.id));
  const date = {}; regs.forEach((r) => { date[r.id] = r.date; });
  const per = {};
  marks.forEach((m) => { const p = per[m.studentId] || (per[m.studentId] = { counts: emptyCounts(), days: [] }); p.counts[m.status]++; p.days.push({ date: date[m.registerId], status: m.status }); });
  return { regs, per };
}
function warningFor(entry) {
  const days = entry.days.slice().sort((a, b) => a.date.localeCompare(b.date));
  let run = 0; for (let i = days.length - 1; i >= 0; i--) { if (days[i].status === "A") run++; else break; }
  const r = rate(entry.counts), total = entry.counts.P + entry.counts.L + entry.counts.A;
  const reasons = [];
  if (run >= WARN_CONSECUTIVE) reasons.push(run + " unexcused absences in a row");
  if (r !== null && total >= WARN_MIN_DAYS && r < WARN_RATE) reasons.push("attendance rate " + r + "%");
  return reasons;
}


function createAttendanceService(store, opts) {
  opts = opts || {};
  const now = opts.now || (() => new Date());
  const newId = opts.newId || ((p) => p + "_" + crypto.randomBytes(8).toString("hex"));

  const isFormTeacher = (actor, refs, classArmId) =>
    actor.role === "TEACHER" && (refs.formTeacherAssignments || []).some((a) => a.teacherId === actor.id && a.classArmId === classArmId && a.active);
  const canManage = (actor, refs, classArmId) => WHOLE.indexOf(actor.role) > -1 || isFormTeacher(actor, refs, classArmId);
  const needManage = (actor, refs, classArmId) => { if (!canManage(actor, refs, classArmId)) throw forbidden("You can only manage attendance for the class you are Form Teacher of."); };
  const classStudents = (refs, classArmId) => (refs.students || []).filter((s) => s.classArmId === classArmId);
  const activeStudents = (refs, classArmId) => classStudents(refs, classArmId).filter((s) => BILLABLE.indexOf(s.status) > -1);
  function needClass(refs, classArmId) {
    if (!(refs.classArms || []).some((c) => c.id === classArmId)) throw bad("Choose a valid class.");
  }

  /* ---------------------------------------------------------- register */
  async function getRegister(actor, input) {
    return store.read(async (t) => {
      const refs = await t.refs();
      needClass(refs, input.classArmId); needManage(actor, refs, input.classArmId);
      if (!isIso(input.date)) throw bad("Choose a valid date.");
      const reg = await t.getRegister(input.classArmId, input.date);
      const marks = {}; if (reg) (await t.listMarks(reg.id)).forEach((m) => { marks[m.studentId] = m; });
      const roster = (reg ? classStudents(refs, input.classArmId).filter((s) => BILLABLE.indexOf(s.status) > -1 || marks[s.id]) : activeStudents(refs, input.classArmId));
      const corrections = reg ? await t.listCorrections(reg.id) : [];
      const ageDays = Math.round((new Date(todayIso(now) + "T00:00:00Z") - new Date(input.date + "T00:00:00Z")) / 86400000);
      return {
        classArmId: input.classArmId, date: input.date, exists: !!reg,
        takenBy: reg ? reg.takenByName || reg.takenBy : null, takenAt: reg ? reg.takenAt : null,
        canEdit: WHOLE.indexOf(actor.role) > -1 || ageDays <= TEACHER_WINDOW_DAYS,
        students: roster.map((s) => ({ id: s.id, name: s.name, admissionNo: s.admissionNo || "", status: marks[s.id] ? marks[s.id].status : null, note: marks[s.id] ? marks[s.id].note : "" })).sort((a, b) => a.name.localeCompare(b.name)),
        corrections,
      };
    });
  }

  async function saveRegister(actor, input) {
    const date = input.date, classArmId = input.classArmId;
    if (!isIso(date)) throw bad("Choose a valid date.");
    if (date > addDays(todayIso(now), 1)) throw bad("You cannot take attendance for a future date.");
    if (!Array.isArray(input.marks) || !input.marks.length) throw bad("There are no marks to save.");
    const seen = new Set();
    for (const m of input.marks) {
      if (!m || !m.studentId || STATUSES.indexOf(m.status) === -1) throw bad("Each student needs a status: present, absent, late or excused.");
      if (seen.has(m.studentId)) throw bad("A student appears twice in the register.");
      seen.add(m.studentId);
    }
    return store.tx(async (t) => {
      const refs = await t.refs();
      needClass(refs, classArmId); needManage(actor, refs, classArmId);
      const inClass = new Set(classStudents(refs, classArmId).map((s) => s.id));
      if (input.marks.some((m) => !inClass.has(m.studentId))) throw bad("A student in the list does not belong to this class.");
      const ageDays = Math.round((new Date(todayIso(now) + "T00:00:00Z") - new Date(date + "T00:00:00Z")) / 86400000);
      const window = WHOLE.indexOf(actor.role) > -1 ? WHOLE_WINDOW_DAYS : TEACHER_WINDOW_DAYS;
      if (ageDays > window) throw forbidden(window === TEACHER_WINDOW_DAYS ? "That day is more than " + TEACHER_WINDOW_DAYS + " days ago. Ask an administrator to correct it." : "That date is too far in the past.");

      let reg = await t.getRegister(classArmId, date);
      const stuName = {}; (refs.students || []).forEach((s) => { stuName[s.id] = s.name; });
      const notifyAbsent = async (registerId, studentId) => {
        for (const acc of await t.linkedAccounts(studentId)) {
          await t.insertPortalNotification({ id: newId("ntf"), accountId: acc, kind: "ABSENCE", title: stuName[studentId] + " was marked absent", body: stuName[studentId] + " was marked absent on " + date + ".", refId: registerId + ":" + studentId });
        }
      };

      if (!reg) {
        const missing = activeStudents(refs, classArmId).filter((s) => !seen.has(s.id));
        if (missing.length) throw unprocessable(missing.length + " student(s) have no mark yet (" + missing.slice(0, 3).map((s) => s.name).join(", ") + (missing.length > 3 ? ", ..." : "") + ").", "INCOMPLETE");
        reg = await t.insertRegister({ id: newId("reg"), classArmId, date, sessionId: refs.currentSessionId || "", termId: refs.currentTermId || "", takenBy: actor.id, takenByName: actor.name || "" });
        for (const m of input.marks) {
          await t.insertMark({ registerId: reg.id, studentId: m.studentId, status: m.status, note: clean(m.note, 200) });
          if (m.status === "A") await notifyAbsent(reg.id, m.studentId);
        }
        await t.audit({ actorId: actor.id, actorRole: actor.role, category: "ATTENDANCE", action: "REGISTER_TAKEN", subject: reg.id, details: { classArmId, date, students: input.marks.length } });
        return { created: true, changed: input.marks.length, registerId: reg.id };
      }

      // an existing register: only real changes count, and each needs a reason
      const existing = {}; (await t.listMarks(reg.id)).forEach((m) => { existing[m.studentId] = m; });
      const changes = input.marks.filter((m) => { const e = existing[m.studentId]; return !e || e.status !== m.status || (e.note || "") !== clean(m.note, 200); });
      if (!changes.length) return { created: false, changed: 0, registerId: reg.id };
      const reason = clean(input.reason, 300);
      if (reason.length < 5) throw bad("Give a reason for the correction (at least 5 characters).", "REASON_REQUIRED");
      for (const m of changes) {
        const e = existing[m.studentId];
        if (e && e.status !== m.status) await t.insertCorrection({ registerId: reg.id, studentId: m.studentId, oldStatus: e.status, newStatus: m.status, reason, correctedBy: actor.id, correctedByName: actor.name || "" });
        await t.upsertMark({ registerId: reg.id, studentId: m.studentId, status: m.status, note: clean(m.note, 200) });
        if (m.status === "A" && (!e || e.status !== "A")) await notifyAbsent(reg.id, m.studentId);
      }
      await t.audit({ actorId: actor.id, actorRole: actor.role, category: "ATTENDANCE", action: "REGISTER_CORRECTED", subject: reg.id, details: { classArmId, date, changed: changes.length, reason } });
      return { created: false, changed: changes.length, registerId: reg.id };
    });
  }

  /* ------------------------------------------------------------ reports */
  async function summary(actor, input) {
    return store.read(async (t) => {
      const refs = await t.refs();
      needClass(refs, input.classArmId);
      if (actor.role !== "PROPRIETOR") needManage(actor, refs, input.classArmId);
      if (!isIso(input.from) || !isIso(input.to) || input.from > input.to) throw bad("Choose a valid date range.");
      let registerCount, per = {};
      if (typeof t.attendanceSummaryForRange === "function") {
        const result = await t.attendanceSummaryForRange({ classArmId:input.classArmId, from:input.from, to:input.to });
        registerCount = result.totalRegisters;
        result.rows.forEach((r) => {
          const entry = per[r.studentId] || (per[r.studentId] = { counts:emptyCounts(), days:[] });
          if (entry.counts[r.status] !== undefined) entry.counts[r.status]++;
          entry.days.push({ date:r.date, status:r.status });
        });
      } else {
        const result = await collect(t, refs, input.classArmId, input.from, input.to);
        registerCount = result.regs.length;
        per = result.per;
      }
      const rows = activeStudents(refs, input.classArmId).map((s) => {
        const e = per[s.id] || { counts: emptyCounts(), days: [] };
        return { studentId: s.id, name: s.name, admissionNo: s.admissionNo || "", present: e.counts.P, absent: e.counts.A, late: e.counts.L, excused: e.counts.E, recorded: e.days.length, ratePercent: rate(e.counts), warnings: warningFor(e) };
      }).sort((a, b) => a.name.localeCompare(b.name));
      const tot = emptyCounts(); rows.forEach((r) => { tot.P += r.present; tot.A += r.absent; tot.L += r.late; tot.E += r.excused; });
      return { classArmId: input.classArmId, from: input.from, to: input.to, registers: registerCount, rows, classRatePercent: rate(tot), warnings: rows.filter((r) => r.warnings.length).map((r) => ({ studentId: r.studentId, name: r.name, reasons: r.warnings })) };
    });
  }

  async function monthly(actor, input) {
    if (!/^\d{4}-\d{2}$/.test(input.month || "")) throw bad("Choose a month (YYYY-MM).");
    const from = input.month + "-01"; const d = new Date(from + "T00:00:00Z"); d.setUTCMonth(d.getUTCMonth() + 1); d.setUTCDate(0);
    return summary(actor, { classArmId: input.classArmId, from, to: d.toISOString().slice(0, 10) });
  }

  async function studentHistory(actor, input) {
    return store.read(async (t) => {
      const refs = await t.refs();
      const stu = (refs.students || []).find((s) => s.id === input.studentId); if (!stu) throw notFound("Student not found.");
      if (actor.role !== "PROPRIETOR") needManage(actor, refs, stu.classArmId);
      const from = input.from || addDays(todayIso(now), -120), to = input.to || todayIso(now);
      if (!isIso(from) || !isIso(to) || from > to) throw bad("Choose a valid date range.");
      const span = Math.round((new Date(to + "T00:00:00Z") - new Date(from + "T00:00:00Z")) / 86400000);
      if (span > 400) throw bad("Choose a date range of 400 days or less.");
      let days;
      if (typeof t.listStudentAttendance === "function") {
        days = await t.listStudentAttendance({ classArmId:stu.classArmId, studentId:stu.id, from, to });
      } else {
        const { per } = await collect(t, refs, stu.classArmId, from, to);
        days = (per[stu.id] || { days:[] }).days;
      }
      const counts = emptyCounts();
      days.forEach((d) => { if (counts[d.status] !== undefined) counts[d.status]++; });
      const entry = { counts, days };
      return { studentId: stu.id, name: stu.name, from, to, ratePercent: rate(counts), counts,
        days: days.slice().sort((a, b) => b.date.localeCompare(a.date)), warnings: warningFor(entry) };
    });
  }

  /** Totals in the exact shape the report card already uses: { totalDays, present, absent, late } per student. */
  async function termSummary(actor, input) {
    return store.read(async (t) => {
      const refs = await t.refs();
      needClass(refs, input.classArmId); needManage(actor, refs, input.classArmId);
      const sessionId = input.sessionId || refs.currentSessionId, termId = input.termId || refs.currentTermId;
      let totalDays, per = {};
      if (typeof t.attendanceCountsForTerm === "function") {
        const aggregate = await t.attendanceCountsForTerm({ classArmId:input.classArmId, sessionId, termId });
        totalDays = aggregate.totalDays;
        aggregate.rows.forEach((r) => { per[r.studentId] = { P:r.P, A:r.A, L:r.L, E:r.E }; });
      } else {
        const regs = await t.listRegistersForTerm({ classArmId: input.classArmId, sessionId, termId });
        const marks = await t.listMarksForRegisters(regs.map((r) => r.id));
        totalDays = regs.length;
        marks.forEach((m) => { (per[m.studentId] = per[m.studentId] || emptyCounts())[m.status]++; });
      }
      return {
        sessionId, termId, totalDays,
        students: classStudents(refs, input.classArmId).filter((s) => BILLABLE.indexOf(s.status) > -1).map((s) => {
          const c = per[s.id] || emptyCounts();
          return { studentId: s.id, name: s.name, totalDays, present: c.P + c.L, absent: c.A + c.E, late: c.L };
        }),
      };
    });
  }

  return { getRegister, saveRegister, summary, monthly, studentHistory, termSummary };
}

module.exports = { createAttendanceService, rate, collect, warningFor, emptyCounts, STATUSES, WHOLE };
