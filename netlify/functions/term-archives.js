"use strict";

const crypto = require("crypto");
const { withTransaction, query } = require("./_db");
const { getAuthedUserLight } = require("./_auth");
const { putArchive, getArchive } = require("./_r2");

const out = (statusCode, body) => ({
  statusCode,
  headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  body: JSON.stringify(body),
});
const fail = (status, message) => Object.assign(new Error(message), { status });
function stableStringify(value) {
  if (Array.isArray(value)) return "[" + value.map(stableStringify).join(",") + "]";
  if (value && typeof value === "object") {
    return "{" + Object.keys(value).sort().map((key) =>
      JSON.stringify(key) + ":" + stableStringify(value[key])
    ).join(",") + "}";
  }
  return JSON.stringify(value);
}

function isManager(auth) {
  return auth && auth.user && ["SUPER_ADMIN", "ADMIN"].includes(auth.user.role);
}
function crossSite(event) {
  const h = event.headers || {};
  if (!h.origin) return false;
  try { return new URL(h.origin).host !== String(h.host || "").toLowerCase(); }
  catch (_) { return true; }
}
function keyBelongsToTerm(key, value, termId, sessionId) {
  const text = String(key || "");
  // Current records use "::" segments. Older saved records used a
  // underscore-delimited suffix. Match a complete term token, never a
  // substring (term-1 must not match term-10).
  const segments = text.split("::");
  const keyMatch = (segments.indexOf(String(termId)) > -1 &&
      segments.indexOf(String(sessionId)) > -1) ||
    text.endsWith("_" + String(sessionId) + "_" + String(termId));
  if (keyMatch) return true;
  return !!(value && typeof value === "object" &&
    value.termId === termId &&
    (!value.sessionId || value.sessionId === sessionId));
}

function termStateSlice(state, sessionId, termId) {
  const result = {};
  ["scores", "teacherAssignments"].forEach((key) => {
    const rows = Array.isArray(state[key]) ? state[key] : [];
    result[key] = rows.filter((row) => row && row.termId === termId &&
      (!row.sessionId || row.sessionId === sessionId));
  });
  ["subjectProgress", "classSubjectStatus", "classApproval", "studentComments", "domainScores", "attendance"].forEach((key) => {
    const source = state[key] && typeof state[key] === "object" ? state[key] : {};
    result[key] = {};
    Object.keys(source).forEach((k) => {
      const value = source[k];
      if (keyBelongsToTerm(k, value, termId, sessionId)) result[key][k] = value;
    });
  });
  return result;
}


function archiveClassSummary(snapshot) {
  const refs = snapshot.referenceData || {};
  const scores = (snapshot.academic && snapshot.academic.scores) || [];
  return (refs.classArms || []).map((ca) => ({
    id: ca.id, name: ca.name,
    students: Array.from(new Set(scores.filter((x) => x.classArmId === ca.id).map((x) => x.studentId))).length
  })).filter((ca) => ca.students > 0);
}
function keyBelongsToClass(key, classArmId) {
  const text = String(key || "");
  const segments = text.split("::");
  return segments[0] === String(classArmId) ||
    text.startsWith(String(classArmId) + "_");
}
function keyBelongsToStudent(key, studentId) {
  const text = String(key || "");
  const segments = text.split("::");
  return segments[0] === String(studentId) ||
    text.startsWith(String(studentId) + "_");
}

function sliceSnapshotForClass(snapshot, classArmId) {
  const copy = JSON.parse(JSON.stringify(snapshot));
  const academic = copy.academic || {}, refs = copy.referenceData || {};
  const scores = (academic.scores || []).filter((x) => x.classArmId === classArmId);
  const studentIds = new Set(scores.map((x) => x.studentId));
  refs.students = (refs.students || []).filter((x) => x.classArmId === classArmId || studentIds.has(x.id));
  refs.classArms = (refs.classArms || []).filter((x) => x.id === classArmId);
  academic.scores = scores;
  academic.teacherAssignments = (academic.teacherAssignments || []).filter((x) => x.classArmId === classArmId);
  ["subjectProgress", "classSubjectStatus", "classApproval"].forEach((key) => {
    academic[key] = Object.fromEntries(Object.entries(academic[key] || {}).filter(([k]) => keyBelongsToClass(k, classArmId)));
  });
  ["studentComments", "domainScores", "attendance"].forEach((key) => {
    academic[key] = Object.fromEntries(Object.entries(academic[key] || {}).filter(([k]) =>
      Array.from(studentIds).some((id) => keyBelongsToStudent(k, id))
    ));
  });
  delete copy.relational;
  copy.academic = academic;
  copy.referenceData = refs;
  return copy;
}
async function readVerifiedArchive(row) {
  if (!row.storage_key) throw fail(503, "This archive has no R2 snapshot pointer. Contact the system administrator.");
  const snapshot = await getArchive(row.storage_key);
  const checksum = crypto.createHash("sha256").update(stableStringify(snapshot)).digest("hex");
  if (checksum !== row.checksum) throw fail(500, "Archive integrity verification failed. The original has not been changed.");
  return snapshot;
}



function mergeArchivedAcademicState(currentState, snapshot) {
  const active = JSON.parse(JSON.stringify(currentState || {}));
  const academic = snapshot.academic || {};
  ["sessions", "terms"].forEach((key) => {
    if (!Array.isArray(active[key])) active[key] = [];
  });
  if (!(active.sessions || []).some((x) => x.id === snapshot.session.id)) active.sessions.push(snapshot.session);
  if (!(active.terms || []).some((x) => x.id === snapshot.term.id)) active.terms.push(snapshot.term);
  ["scores", "teacherAssignments"].forEach((key) => {
    const existing = Array.isArray(active[key]) ? active[key] : [];
    const ids = new Set(existing.map((x) => x && x.id).filter(Boolean));
    (academic[key] || []).forEach((row) => { if (!row.id || !ids.has(row.id)) existing.push(row); });
    active[key] = existing;
  });
  ["subjectProgress", "classSubjectStatus", "classApproval", "studentComments", "domainScores", "attendance"].forEach((key) => {
    active[key] = Object.assign({}, active[key] || {}, academic[key] || {});
  });
  const historicalStudents = (snapshot.referenceData && snapshot.referenceData.students) || [];
  if (!Array.isArray(active.students)) active.students = [];
  const studentIds = new Set(active.students.map((x) => x.id));
  historicalStudents.forEach((student) => { if (!studentIds.has(student.id)) active.students.push(student); });
  return active;
}

async function restoreArchivedTerm(auth, archiveId) {
  if (!archiveId) throw fail(400, "Choose an archived term to restore.");
  return withTransaction(async (client) => {
    const locked = await client.query("SELECT state, revision FROM school_state WHERE id=1 FOR UPDATE");
    if (!locked.rows.length) throw fail(500, "School data is not available.");
    const archiveResult = await client.query(
      "SELECT id, session_id, term_id, checksum, storage_key, session_name, term_name FROM term_archive_snapshots WHERE id=$1 AND status='COMPLETE' FOR UPDATE",
      [archiveId]
    );
    if (!archiveResult.rows.length) throw fail(404, "The archived term was not found.");
    const archive = archiveResult.rows[0];
    const restored = await client.query("SELECT snapshot_id FROM term_archive_snapshot_restores WHERE snapshot_id=$1", [archiveId]);
    if (restored.rows.length) throw fail(409, "This archive has already been restored.");
    const snapshot = await readVerifiedArchive(archive);
    const active = mergeArchivedAcademicState(locked.rows[0].state || {}, snapshot);
    const revision = Number(locked.rows[0].revision) + 1;
    await client.query("UPDATE school_state SET state=$1::jsonb, revision=$2, updated_at=NOW(), updated_by=$3 WHERE id=1",
      [JSON.stringify(active), revision, auth.user.username || auth.user.id]);
    await client.query(
      "INSERT INTO term_archive_snapshot_restores (snapshot_id, restored_by, restored_by_name, restored_revision) VALUES ($1,$2,$3,$4)",
      [archiveId, auth.user.id, auth.user.name || auth.user.username || "", revision]
    );
    await client.query(
      "INSERT INTO audit_events (actor_id, actor_role, category, action, subject, details) VALUES ($1,$2,'ACADEMIC','TERM_ARCHIVE_RESTORED',$3,$4::jsonb)",
      [auth.user.id, auth.user.role, archiveId, JSON.stringify({sessionId:archive.session_id,termId:archive.term_id,revision})]
    );
    return { archiveId, sessionId:archive.session_id, termId:archive.term_id,
      sessionName:archive.session_name, termName:archive.term_name, revision };
  });
}

async function loadRelationalHistory(client, sessionId, termId) {
  const registers = await client.query(
    "SELECT id, class_arm_id, att_date::text AS date, session_id, term_id, taken_by, taken_by_name, taken_at " +
    "FROM attendance_registers WHERE session_id=$1 AND term_id=$2 ORDER BY att_date, id",
    [sessionId, termId]
  );
  const ids = registers.rows.map((r) => r.id);
  let marks = [], corrections = [];
  if (ids.length) {
    marks = (await client.query(
      "SELECT register_id, student_id, status, note FROM attendance_marks WHERE register_id=ANY($1::text[]) ORDER BY register_id, student_id",
      [ids]
    )).rows;
    corrections = (await client.query(
      "SELECT id, register_id, student_id, old_status, new_status, reason, corrected_by, corrected_by_name, corrected_at " +
      "FROM attendance_corrections WHERE register_id=ANY($1::text[]) ORDER BY id",
      [ids]
    )).rows;
  }
  const invoices = (await client.query(
    "SELECT i.*, b.items_kobo, b.adjustments_kobo, b.paid_kobo FROM invoices i " +
    "JOIN invoice_balances b ON b.invoice_id=i.id WHERE i.session_id=$1 AND i.term_id=$2 ORDER BY i.created_at, i.id",
    [sessionId, termId]
  )).rows;
  const invoiceIds = invoices.map((r) => r.id);
  let items = [], adjustments = [], payments = [], reversals = [];
  if (invoiceIds.length) {
    items = (await client.query("SELECT * FROM invoice_items WHERE invoice_id=ANY($1::text[]) ORDER BY invoice_id,id", [invoiceIds])).rows;
    adjustments = (await client.query("SELECT * FROM adjustments WHERE invoice_id=ANY($1::text[]) ORDER BY invoice_id,requested_at,id", [invoiceIds])).rows;
    payments = (await client.query("SELECT * FROM payments WHERE invoice_id=ANY($1::text[]) ORDER BY invoice_id,receipt_no", [invoiceIds])).rows;
    const paymentIds = payments.map((r) => r.id);
    if (paymentIds.length) reversals = (await client.query("SELECT * FROM payment_reversals WHERE payment_id=ANY($1::text[]) ORDER BY payment_id", [paymentIds])).rows;
  }
  return {
    attendance: { registers: registers.rows, marks, corrections },
    finance: { invoices, items, adjustments, payments, reversals, preservedInOriginalTables: true },
    counts: {
      attendanceRegisters: registers.rowCount, attendanceMarks: marks.length, attendanceCorrections: corrections.length,
      invoices: invoices.length, invoiceItems: items.length, adjustments: adjustments.length,
      payments: payments.length, reversals: reversals.length,
    },
  };
}

exports.handler = async (event) => {
  try {
    const auth = await getAuthedUserLight(event);
    if (!auth) return out(401, { ok: false, error: "Not signed in." });
    if (!isManager(auth)) return out(403, { ok: false, error: "Only an Administrator or Super Admin can manage term archives." });

    if (event.httpMethod === "GET") {
      const id = (event.queryStringParameters || {}).id;
      if (id) {
        const q = event.queryStringParameters || {};
        const r = await query(
          "SELECT id, session_id, term_id, session_name, term_name, source_revision, archived_by_name, archived_at, record_counts, checksum, storage_key " +
          "FROM term_archive_snapshots WHERE id=$1 AND status='COMPLETE'",
          [id]
        );
        if (!r.rows.length) return out(404, { ok: false, error: "Archive not found." });
        const row = r.rows[0];
        const meta = {
          id: row.id, session_id: row.session_id, term_id: row.term_id,
          session_name: row.session_name, term_name: row.term_name,
          source_revision: row.source_revision, archived_by_name: row.archived_by_name,
          archived_at: row.archived_at, record_counts: row.record_counts, checksum: row.checksum
        };
        if (q.summary === "1" || q.classArmId) {
          const snapshot = await readVerifiedArchive(row);
          if (q.summary === "1") return out(200, { ok: true, archive: meta, classes: archiveClassSummary(snapshot) });
          const found = (snapshot.referenceData.classArms || []).some((x) => x.id === q.classArmId);
          if (!found) return out(404, { ok: false, error: "Class not found in this archive." });
          return out(200, { ok: true, archive: meta, snapshot: sliceSnapshotForClass(snapshot, q.classArmId) });
        }
        return out(200, { ok: true, archive: meta });
      }
      let r;
      try {
        r = await query("SELECT a.id, a.session_id, a.term_id, a.session_name, a.term_name, a.source_revision, a.archived_by_name, a.archived_at, a.record_counts, a.checksum, a.status, (r.snapshot_id IS NOT NULL) AS restored FROM term_archive_snapshots a LEFT JOIN term_archive_snapshot_restores r ON r.snapshot_id=a.id ORDER BY a.archived_at DESC");
      } catch (listError) {
        if (listError.code !== "42P01") throw listError;
        r = await query("SELECT id, session_id, term_id, session_name, term_name, source_revision, archived_by_name, archived_at, record_counts, checksum, status, FALSE AS restored FROM term_archive_snapshots ORDER BY archived_at DESC");
      }
      return out(200, { ok: true, archives: r.rows });
    }

    if (event.httpMethod !== "POST") return out(405, { ok: false, error: "Method not allowed." });
    if (crossSite(event)) return out(403, { ok: false, error: "Cross-site request refused." });
    const body = JSON.parse(event.body || "{}");
    if (body.action === "restore") {
      const restored = await restoreArchivedTerm(auth, body.archiveId);
      return out(200, { ok: true, restored });
    }
    if (!body.sessionId || !body.termId) return out(400, { ok: false, error: "Choose the session and term to archive." });

    const created = await withTransaction(async (client) => {
      // Same per-term lock as the database write guards: no attendance or
      // finance transaction can slip in while this term is being captured.
      await client.query(
        "SELECT pg_advisory_xact_lock(hashtext('ladybird-term-archive'), hashtext($1 || ':' || $2))",
        [body.sessionId, body.termId]
      );
      const locked = await client.query("SELECT state, revision FROM school_state WHERE id=1 FOR UPDATE");
      if (!locked.rows.length) throw fail(500, "School data is not available.");
      const state = locked.rows[0].state || {};
      const session = (state.sessions || []).find((x) => x.id === body.sessionId);
      const term = (state.terms || []).find((x) => x.id === body.termId && x.sessionId === body.sessionId);
      if (!session || !term) throw fail(404, "The selected session or term was not found.");
      const currentSessionIndex = (state.sessions || []).findIndex((x) => x.id === state.currentSessionId);
      const targetSessionIndex = (state.sessions || []).findIndex((x) => x.id === body.sessionId);
      const currentTerm = (state.terms || []).find((x) => x.id === state.currentTermId && x.sessionId === state.currentSessionId);
      if (targetSessionIndex > currentSessionIndex ||
          (body.sessionId === state.currentSessionId && currentTerm && term.order >= currentTerm.order)) {
        throw fail(409, "Only a completed term before the current term can be archived.");
      }
      const existing = await client.query("SELECT a.id FROM term_archive_snapshots a WHERE a.session_id=$1 AND a.term_id=$2 AND a.status='COMPLETE' AND NOT EXISTS (SELECT 1 FROM term_archive_snapshot_restores r WHERE r.snapshot_id=a.id) LIMIT 1", [body.sessionId, body.termId]);
      if (existing.rows.length) throw fail(409, "This term has already been archived.");
      const academic = termStateSlice(state, body.sessionId, body.termId);
      const relational = await loadRelationalHistory(client, body.sessionId, body.termId);
      const snapshot = {
        formatVersion: 1,
        session: { id: session.id, name: session.name },
        term: { id: term.id, name: term.name, order: term.order, nextTermStartDate: term.nextTermStartDate || "" },
        sourceRevision: Number(locked.rows[0].revision),
        capturedAt: new Date().toISOString(),
        // Preserve reference data required to render old report cards after
        // students, classes, subjects or templates change in later terms.
        referenceData: {
          school: state.school || {},
          students: state.students || [],
          sections: state.sections || [],
          classArms: state.classArms || [],
          subjects: state.subjects || [],
          assessmentSchemes: state.assessmentSchemes || [],
          gradingSchemes: state.gradingSchemes || [],
          rankingConfig: state.rankingConfig || {},
          reportTemplates: state.reportTemplates || [],
          signatures: state.signatures || [],
          affectiveDomains: state.affectiveDomains || [],
          psychomotorDomains: state.psychomotorDomains || [],
          ratingLevels: state.ratingLevels || []
        },
        academic,
        relational: { attendance: relational.attendance, finance: relational.finance },
      };
      const counts = Object.assign({}, relational.counts, {
        scores: academic.scores.length,
        teacherAssignments: academic.teacherAssignments.length,
        studentComments: Object.keys(academic.studentComments).length,
        domainScores: Object.keys(academic.domainScores).length,
        attendanceSummaries: Object.keys(academic.attendance).length,
      });
      // Normalize dates and driver-specific values exactly as JSONB will store them.
      const normalizedSnapshot = JSON.parse(JSON.stringify(snapshot));
      const serialized = JSON.stringify(normalizedSnapshot);
      const checksum = crypto.createHash("sha256").update(stableStringify(normalizedSnapshot)).digest("hex");
      const id = "archive_" + crypto.randomBytes(12).toString("hex");
      const storageKey = "term-archives/" + id + ".json";
      // Upload the immutable payload to the school's private R2 bucket. Neon
      // receives only a small pointer and metadata, avoiding archive egress.
      await putArchive(storageKey, serialized);
      const r2Copy = await getArchive(storageKey);
      const r2Checksum = crypto.createHash("sha256").update(stableStringify(r2Copy)).digest("hex");
      if (r2Checksum !== checksum) throw fail(500, "Archive verification failed in private storage. No active data was removed.");
      const pointer = JSON.stringify({ formatVersion: 1, storage: "R2" });
      await client.query(
        "INSERT INTO term_archive_snapshots (id, session_id, term_id, session_name, term_name, source_revision, archived_by, archived_by_name, record_counts, checksum, snapshot, storage_key, status) " +
        "VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11::jsonb,$12,'COMPLETE')",
        [id, session.id, term.id, session.name, term.name, Number(locked.rows[0].revision), auth.user.id, auth.user.name || auth.user.username || "", JSON.stringify(counts), checksum, pointer, storageKey]
      );
      // Remove this term's historical data from the frequently-polled document only
      // after the immutable snapshot and relational history have been captured.
      const active = JSON.parse(JSON.stringify(state));
      ["scores", "teacherAssignments"].forEach((key) => {
        active[key] = (active[key] || []).filter((row) => !(row && row.termId === term.id &&
          (!row.sessionId || row.sessionId === session.id)));
      });
      ["subjectProgress", "classSubjectStatus", "classApproval", "studentComments", "domainScores", "attendance"].forEach((key) => {
        const map = active[key] && typeof active[key] === "object" ? active[key] : {};
        Object.keys(map).forEach((k) => {
          if (keyBelongsToTerm(k, map[k], term.id, session.id)) delete map[k];
        });
        active[key] = map;
      });
      const nextRevision = Number(locked.rows[0].revision) + 1;
      const verified = await client.query(
        "SELECT checksum, storage_key, snapshot FROM term_archive_snapshots WHERE id=$1",
        [id]
      );
      if (!verified.rows.length || verified.rows[0].checksum !== checksum ||
          verified.rows[0].storage_key !== storageKey ||
          verified.rows[0].snapshot.storage !== "R2" ||
          counts.attendanceRegisters !== relational.counts.attendanceRegisters ||
          counts.invoices !== relational.counts.invoices) {
        throw fail(500, "Archive index verification failed. No active data was removed.");
      }
      await client.query(
        "UPDATE school_state SET state=$1::jsonb, revision=$2, updated_at=NOW(), updated_by=$3 WHERE id=1",
        [JSON.stringify(active), nextRevision, auth.user.username || auth.user.id]
      );
      await client.query(
        "INSERT INTO audit_events (actor_id, actor_role, category, action, subject, details) VALUES ($1,$2,'ACADEMIC','TERM_ARCHIVED',$3,$4::jsonb)",
        [auth.user.id, auth.user.role, id, JSON.stringify({ sessionId: session.id, termId: term.id, counts, checksum })]
      );
      return { id, sessionName: session.name, termName: term.name, counts, checksum, sourceRevision: Number(locked.rows[0].revision), revision: nextRevision };
    });
    return out(201, { ok: true, archive: created });
  } catch (err) {
    // Do not delete an uploaded R2 object after a transaction error. A failed
    // COMMIT acknowledgement can be ambiguous: PostgreSQL may have committed
    // the archive row and school_state update even if the client saw an error.
    // Deleting here could therefore leave a committed archive pointing to a
    // missing object. Unreferenced uploads must be reconciled separately.
    if (err && err.status) return out(err.status, { ok: false, error: err.message });
    if (err && (err.code === "42P01" || err.code === "42703")) return out(503, { ok: false, error: "Term archive database migrations are not installed yet. The administrator must apply the pending migrations." });
    if (err && /R2_ACCOUNT_ID|R2_ACCESS_KEY_ID|R2_SECRET_ACCESS_KEY|R2_BUCKET_NAME/.test(err.message || "")) return out(503, { ok: false, error: "Private archive storage is not configured. Check the school's existing R2 connection." });
    if (err && err.code === "55000") return out(409, { ok: false, error: "This academic term is archived and read-only." });
    if (err && err.code === "23505") return out(409, { ok: false, error: "This term already has an archive." });
    console.error("term-archives error", err);
    return out(500, { ok: false, error: "Could not complete the archive request." });
  }
};

exports._internals = { keyBelongsToClass, keyBelongsToStudent, keyBelongsToTerm, termStateSlice, loadRelationalHistory, archiveClassSummary, sliceSnapshotForClass, stableStringify, restoreArchivedTerm, mergeArchivedAcademicState };
