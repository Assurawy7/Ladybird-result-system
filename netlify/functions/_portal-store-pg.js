/* ==========================================================================
   _portal-store-pg.js   (UPGRADE, slice 4)
   PostgreSQL implementation of the store used by _attendance-service.js and _portal-service.js.
   Composed with the fees store (parents read invoices and receipts through the same methods).
   Every statement is parameterised. Dates are read as text (no timezone shifting).
   ========================================================================== */
"use strict";
const { FeesError } = require("./_fees-service");
const { makeT: makeFeesT } = require("./_fees-store-pg");

const iso = (v) => (v instanceof Date ? v.toISOString() : v == null ? null : String(v));

const REG = "id, class_arm_id, att_date::text AS att_date, session_id, term_id, taken_by, taken_by_name, taken_at";
const ACC = "id, account_type, username, email, phone, password_hash, display_name, student_id, active, verified_at, must_change_password, last_login_at";
const mReg = (r) => r && ({ id: r.id, classArmId: r.class_arm_id, date: r.att_date, sessionId: r.session_id, termId: r.term_id, takenBy: r.taken_by, takenByName: r.taken_by_name, takenAt: iso(r.taken_at) });
const mAcc = (r) => r && ({ id: r.id, accountType: r.account_type, username: r.username, email: r.email, phone: r.phone, passwordHash: r.password_hash, displayName: r.display_name, studentId: r.student_id, active: r.active, mustChangePassword: r.must_change_password, lastLoginAt: iso(r.last_login_at), smsOptIn: !!r.sms_opt_in });
const mLink = (r) => ({ accountId: r.account_id, studentId: r.student_id, relationship: r.relationship, active: r.active });
const mAnn = (r) => r && ({ id: r.id, title: r.title, body: r.body, audience: r.audience, classArmId: r.class_arm_id, createdBy: r.created_by, createdByName: r.created_by_name, createdAt: iso(r.created_at) });
const mNtf = (r) => ({ id: r.id, kind: r.kind, title: r.title, body: r.body, refId: r.ref_id, createdAt: iso(r.created_at), readAt: iso(r.read_at) });

async function guard(promise) {
  try { return await promise; }
  catch (e) {
    if (e && e.code === "23505") {
      const c = String(e.constraint || "");
      if (/attendance_register_day/.test(c)) throw new FeesError(409, "A register already exists for that class and day. Reload and try again.", "DUP_REGISTER");
      if (/portal_accounts/.test(c)) throw new FeesError(409, "A parent account with that username, phone or email already exists.", "DUP_ACCOUNT");
    }
    throw e;
  }
}

function makeT(q, opts) {
  const fees = makeFeesT(q, opts);
  const one = async (sql, p, m) => { const r = await q(sql, p); return r.rows.length ? m(r.rows[0]) : null; };
  const many = async (sql, p, m) => (await q(sql, p)).rows.map(m);
  const arr = (x) => (Array.isArray(x) ? x : []);
  let smsColumnAvailable;
  async function hasSmsColumn() {
    if (smsColumnAvailable === undefined) {
      const r = await q("SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='portal_accounts' AND column_name='sms_opt_in') AS ok");
      smsColumnAvailable = !!(r.rows[0] && r.rows[0].ok);
    }
    return smsColumnAvailable;
  }
  async function accountFields() { return ACC + (await hasSmsColumn() ? ", sms_opt_in" : ""); }
  const smsMigrationRequired = () => new FeesError(503, "Parent SMS requires database migration 0012. It has not been applied to this school yet.", "SMS_NOT_MIGRATED");

  return Object.assign({}, fees, {
    /* ---- school record (read-only) ---- */
    async refs() {
      if (opts && opts.refsOverride) return opts.refsOverride();
      const r = await q("SELECT state->'school' AS school, state->'students' AS students, state->'classArms' AS arms, state->'sessions' AS sessions, state->'terms' AS terms, " +
        "state->'formTeacherAssignments' AS fta, state->>'currentSessionId' AS cs, state->>'currentTermId' AS ct FROM school_state WHERE id = 1");
      const row = r.rows[0] || {};
      return {
        school: row.school || {}, currentSessionId: row.cs || "", currentTermId: row.ct || "",
        students: arr(row.students).map((s) => ({ id: s.id, name: s.name, admissionNo: s.admissionNo, classArmId: s.classArmId, status: s.status })),
        classArms: arr(row.arms).map((c) => ({ id: c.id, name: c.name })),
        sessions: arr(row.sessions).map((s) => ({ id: s.id, name: s.name })),
        terms: arr(row.terms).map((x) => ({ id: x.id, name: x.name, sessionId: x.sessionId })),
        formTeacherAssignments: arr(row.fta).map((a) => ({ teacherId: a.teacherId, classArmId: a.classArmId, active: !!a.active })),
      };
    },
    async fullState() {
      if (opts && opts.fullStateOverride) return opts.fullStateOverride();
      const { sanitizeStateForClient } = require("./_state");
      const r = await q("SELECT state FROM school_state WHERE id = 1");
      return sanitizeStateForClient((r.rows[0] || {}).state || {});     // password hashes removed
    },

    /* ---- attendance ---- */
    getRegister: (classArmId, date) => one("SELECT " + REG + " FROM attendance_registers WHERE class_arm_id = $1 AND att_date = $2::date", [classArmId, date], mReg),
    insertRegister: (r) => guard(one("INSERT INTO attendance_registers (id, class_arm_id, att_date, session_id, term_id, taken_by, taken_by_name) VALUES ($1,$2,$3::date,$4,$5,$6,$7) RETURNING " + REG,
      [r.id, r.classArmId, r.date, r.sessionId, r.termId, r.takenBy, r.takenByName], mReg)),
    listMarks: (id) => many("SELECT register_id, student_id, status, note FROM attendance_marks WHERE register_id = $1", [id], (r) => ({ registerId: r.register_id, studentId: r.student_id, status: r.status, note: r.note })),
    async insertMark(m) { await q("INSERT INTO attendance_marks (register_id, student_id, status, note) VALUES ($1,$2,$3,$4)", [m.registerId, m.studentId, m.status, m.note]); },
    async upsertMark(m) { await q("INSERT INTO attendance_marks (register_id, student_id, status, note) VALUES ($1,$2,$3,$4) ON CONFLICT (register_id, student_id) DO UPDATE SET status = EXCLUDED.status, note = EXCLUDED.note", [m.registerId, m.studentId, m.status, m.note]); },
    async insertCorrection(c) { await q("INSERT INTO attendance_corrections (register_id, student_id, old_status, new_status, reason, corrected_by, corrected_by_name) VALUES ($1,$2,$3,$4,$5,$6,$7)", [c.registerId, c.studentId, c.oldStatus, c.newStatus, c.reason, c.correctedBy, c.correctedByName]); },
    listCorrections: (id) => many("SELECT id, register_id, student_id, old_status, new_status, reason, corrected_by, corrected_by_name, corrected_at FROM attendance_corrections WHERE register_id = $1 ORDER BY id", [id],
      (r) => ({ id: Number(r.id), registerId: r.register_id, studentId: r.student_id, oldStatus: r.old_status, newStatus: r.new_status, reason: r.reason, correctedBy: r.corrected_by, correctedByName: r.corrected_by_name, correctedAt: iso(r.corrected_at) })),
    listRegisters: (f) => many("SELECT " + REG + " FROM attendance_registers WHERE class_arm_id = $1 AND att_date BETWEEN $2::date AND $3::date ORDER BY att_date", [f.classArmId, f.from, f.to], mReg),
    listRegistersForTerm: (f) => many("SELECT " + REG + " FROM attendance_registers WHERE class_arm_id = $1 AND session_id = $2 AND term_id = $3 ORDER BY att_date", [f.classArmId, f.sessionId, f.termId], mReg),
    async listMarksForRegisters(ids) {
      if (!ids.length) return [];
      return many("SELECT register_id, student_id, status, note FROM attendance_marks WHERE register_id = ANY($1::text[])", [ids], (r) => ({ registerId: r.register_id, studentId: r.student_id, status: r.status, note: r.note }));
    },
    async listStudentAttendance(f) {
      return many("SELECT r.att_date::text AS date, m.status FROM attendance_marks m JOIN attendance_registers r ON r.id = m.register_id " +
        "WHERE r.class_arm_id = $1 AND m.student_id = $2 AND r.att_date BETWEEN $3::date AND $4::date ORDER BY r.att_date DESC",
        [f.classArmId, f.studentId, f.from, f.to], (r) => ({ date: r.date, status: r.status }));
    },
    async attendanceCountsForTerm(f) {
      const r = await q("SELECT COUNT(*)::int AS total_days FROM attendance_registers WHERE class_arm_id=$1 AND session_id=$2 AND term_id=$3",
        [f.classArmId, f.sessionId, f.termId]);
      const rows = await q("SELECT m.student_id, COUNT(*) FILTER (WHERE m.status='P')::int AS p, " +
        "COUNT(*) FILTER (WHERE m.status='A')::int AS a, COUNT(*) FILTER (WHERE m.status='L')::int AS l, " +
        "COUNT(*) FILTER (WHERE m.status='E')::int AS e FROM attendance_marks m JOIN attendance_registers r ON r.id=m.register_id " +
        "WHERE r.class_arm_id=$1 AND r.session_id=$2 AND r.term_id=$3 GROUP BY m.student_id",
        [f.classArmId, f.sessionId, f.termId]);
      return { totalDays:Number(r.rows[0] && r.rows[0].total_days || 0), rows:rows.rows.map(x=>({studentId:x.student_id,P:Number(x.p),A:Number(x.a),L:Number(x.l),E:Number(x.e)})) };
    },
    async attendanceSummaryForRange(f) {
      const r = await q("WITH register_total AS (" +
        "SELECT COUNT(*)::int AS total FROM attendance_registers WHERE class_arm_id=$1 AND att_date BETWEEN $2::date AND $3::date), " +
        "range_marks AS (SELECT m.student_id, r.att_date::text AS date, m.status FROM attendance_marks m " +
        "JOIN attendance_registers r ON r.id=m.register_id WHERE r.class_arm_id=$1 AND r.att_date BETWEEN $2::date AND $3::date) " +
        "SELECT range_marks.student_id, range_marks.date, range_marks.status, register_total.total AS register_total " +
        "FROM register_total LEFT JOIN range_marks ON TRUE ORDER BY range_marks.student_id, range_marks.date",
        [f.classArmId, f.from, f.to]);
      const first = r.rows[0];
      return { totalRegisters:Number(first && first.register_total || 0),
        rows:r.rows.filter(x=>x.student_id != null).map(x=>({studentId:x.student_id,date:x.date,status:x.status})) };
    },
    async linkedAccounts(studentId) {
      return (await q("SELECT g.account_id FROM guardian_students g JOIN portal_accounts a ON a.id = g.account_id WHERE g.student_id = $1 AND g.active AND a.active", [studentId])).rows.map((r) => r.account_id);
    },
    async insertPortalNotification(n) {
      const r = await q("INSERT INTO portal_notifications (id, account_id, kind, title, body, ref_id) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (account_id, kind, ref_id) WHERE ref_id IS NOT NULL DO NOTHING RETURNING id",
        [n.id, n.accountId, n.kind, n.title, n.body || "", n.refId || null]);
      return r.rows.length > 0;
    },

    /* ---- parent accounts ---- */
    findAccount: async (ident) => one("SELECT " + await accountFields() + " FROM portal_accounts WHERE lower(username) = $1 OR lower(email) = $1 OR phone = $1 LIMIT 1", [String(ident).toLowerCase()], mAcc),
    getAccount: async (id) => one("SELECT " + await accountFields() + " FROM portal_accounts WHERE id = $1", [id], mAcc),
    insertAccount: async (a) => {
      const hasSms = await hasSmsColumn();
      if (a.smsOptIn && !hasSms) throw smsMigrationRequired();
      if (hasSms) return guard(one("INSERT INTO portal_accounts (id, account_type, username, email, phone, password_hash, display_name, student_id, created_by, must_change_password, verified_at, sms_opt_in) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10, NOW(), $11) RETURNING " + ACC + ", sms_opt_in",
        [a.id, a.accountType, a.username, a.email || null, a.phone || null, a.passwordHash, a.displayName, a.studentId || null, a.createdBy, !!a.mustChangePassword, !!a.smsOptIn], mAcc));
      return guard(one("INSERT INTO portal_accounts (id, account_type, username, email, phone, password_hash, display_name, student_id, created_by, must_change_password, verified_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10, NOW()) RETURNING " + ACC,
        [a.id, a.accountType, a.username, a.email || null, a.phone || null, a.passwordHash, a.displayName, a.studentId || null, a.createdBy, !!a.mustChangePassword], mAcc));
    },
    async setAccountActive(id, active) { await q("UPDATE portal_accounts SET active = $2 WHERE id = $1", [id, active]); },
    async setSmsConsent(id, enabled) { if (!(await hasSmsColumn())) throw smsMigrationRequired(); await q("UPDATE portal_accounts SET sms_opt_in = $2 WHERE id = $1", [id, !!enabled]); },
    async listSmsRecipients(studentIds) {
      if (!(await hasSmsColumn())) throw smsMigrationRequired();
      const r = await q("SELECT DISTINCT a.id, a.phone FROM portal_accounts a JOIN guardian_students g ON g.account_id=a.id WHERE a.active AND a.account_type='PARENT' AND a.sms_opt_in AND a.phone IS NOT NULL AND btrim(a.phone)<>'' AND ($1::text[] IS NULL OR g.student_id=ANY($1::text[])) ORDER BY a.id", [studentIds || null]);
      return r.rows.map(x => ({ accountId:x.id, phone:x.phone }));
    },
    async recordParentSmsDelivery(d) {
      if (!(await hasSmsColumn())) throw smsMigrationRequired();
      await q("INSERT INTO parent_sms_deliveries(id,announcement_id,account_id,phone_snapshot,status,provider_reference,failure_reason) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (announcement_id,account_id) DO UPDATE SET status=EXCLUDED.status,provider_reference=EXCLUDED.provider_reference,failure_reason=EXCLUDED.failure_reason,updated_at=NOW()",
        [d.id,d.announcementId,d.accountId,d.phone,d.status,d.providerReference||null,d.failureReason||null]);
    },
    listAccounts: async (type) => many("SELECT " + await accountFields() + " FROM portal_accounts WHERE account_type = $1 ORDER BY display_name", [type], mAcc),
    async upsertLink(l) {
      await q("INSERT INTO guardian_students (account_id, student_id, relationship, active, verified_by, verified_at) VALUES ($1,$2,$3,$4,$5, NOW()) " +
        "ON CONFLICT (account_id, student_id) DO UPDATE SET active = EXCLUDED.active, relationship = CASE WHEN $6::boolean THEN guardian_students.relationship ELSE EXCLUDED.relationship END, verified_by = EXCLUDED.verified_by, verified_at = NOW()",
        [l.accountId, l.studentId, l.relationship || "Guardian", l.active, l.verifiedBy, !!l.keepRelationship]);
    },
    listLinks: (accountId) => many("SELECT account_id, student_id, relationship, active FROM guardian_students WHERE account_id = $1", [accountId], mLink),
    async insertSession(s) { await q("INSERT INTO portal_sessions (token_hash, account_id, expires_at, user_agent) VALUES ($1,$2,$3,$4)", [s.tokenHash, s.accountId, s.expiresAt, s.userAgent || ""]); },
    findSession: (hash) => one("SELECT token_hash, account_id, expires_at FROM portal_sessions WHERE token_hash = $1", [hash], (r) => ({ tokenHash: r.token_hash, accountId: r.account_id, expiresAt: iso(r.expires_at) })),
    async deleteSession(hash) { await q("DELETE FROM portal_sessions WHERE token_hash = $1", [hash]); },
    async deleteSessionsFor(accountId, exceptHash) { await q("DELETE FROM portal_sessions WHERE account_id = $1 AND ($2::text IS NULL OR token_hash <> $2)", [accountId, exceptHash || null]); },
    async touchLogin(id) { await q("UPDATE portal_accounts SET last_login_at = NOW() WHERE id = $1", [id]); },
    async setPassword(id, hash, mustChange) { await q("UPDATE portal_accounts SET password_hash = $2, must_change_password = $3 WHERE id = $1", [id, hash, !!mustChange]); },
    async insertResetCode(c) { await q("INSERT INTO portal_reset_codes (id, account_id, code_hash, expires_at, created_by) VALUES ($1,$2,$3,$4,$5)", [c.id, c.accountId, c.codeHash, c.expiresAt, c.createdBy]); },
    listResetCodes: (accountId) => many("SELECT id, account_id, code_hash, expires_at, used_at FROM portal_reset_codes WHERE account_id = $1 ORDER BY created_at DESC LIMIT 5", [accountId],
      (r) => ({ id: r.id, accountId: r.account_id, codeHash: r.code_hash, expiresAt: iso(r.expires_at), usedAt: iso(r.used_at) })),
    async markResetCodeUsed(id) { await q("UPDATE portal_reset_codes SET used_at = NOW() WHERE id = $1", [id]); },

    /* ---- announcements & notifications ---- */
    insertAnnouncement: (a) => one("INSERT INTO announcements (id, title, body, audience, class_arm_id, created_by, created_by_name) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id, title, body, audience, class_arm_id, created_by, created_by_name, created_at",
      [a.id, a.title, a.body, a.audience, a.classArmId, a.createdBy, a.createdByName], mAnn),
    listAnnouncementsFor: (f) => many("SELECT id, title, body, audience, class_arm_id, created_by, created_by_name, created_at FROM announcements WHERE audience = 'PARENTS' OR (audience = 'CLASS' AND class_arm_id = ANY($1::text[])) ORDER BY created_at DESC LIMIT $2",
      [f.classArmIds, f.limit || 50], mAnn),
    async notifyParents(n) {
      const r = await q("INSERT INTO portal_notifications (id, account_id, kind, title, body, ref_id) " +
        "SELECT 'ntf_' || md5(random()::text || clock_timestamp()::text || a.id), a.id, $1, $2, $3, $4 FROM portal_accounts a " +
        "WHERE a.active AND a.account_type = 'PARENT' AND ($5::text[] IS NULL OR EXISTS (SELECT 1 FROM guardian_students g WHERE g.account_id = a.id AND g.active AND g.student_id = ANY($5::text[]))) " +
        "ON CONFLICT (account_id, kind, ref_id) WHERE ref_id IS NOT NULL DO NOTHING RETURNING id",
        [n.kind, n.title, n.body || "", n.refId || null, n.studentIds || null]);
      return r.rows.length;
    },
    listPortalNotifications: (accountId, limit) => many("SELECT id, kind, title, body, ref_id, created_at, read_at FROM portal_notifications WHERE account_id = $1 ORDER BY created_at DESC LIMIT $2", [accountId, limit || 50], mNtf),
    async markNotificationsRead(accountId, ids) { if (ids.length) await q("UPDATE portal_notifications SET read_at = NOW() WHERE account_id = $1 AND read_at IS NULL AND id = ANY($2::text[])", [accountId, ids]); },
  });
}

function createPortalPgStore(opts) {
  const db = require("./_db");
  return {
    read: (fn) => fn(makeT((sql, p) => db.query(sql, p), opts)),
    tx: (fn) => db.withTransaction((client) => fn(makeT((sql, p) => client.query(sql, p), opts))),
  };
}

module.exports = { createPortalPgStore, makeT };
