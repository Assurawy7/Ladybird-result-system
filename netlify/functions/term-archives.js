"use strict";

const crypto = require("crypto");
const { withTransaction, query } = require("./_db");
const { getAuthedUserLight } = require("./_auth");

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
      if (k.includes(termId) || (value && value.termId === termId &&
          (!value.sessionId || value.sessionId === sessionId))) result[key][k] = value;
    });
  });
  return result;
}

function archiveClassSummary(snapshot) {
  const refs = snapshot.referenceData || {};
  const scores = (snapshot.academic && snapshot.academic.scores) || [];
  return (refs.classArms || []).map((ca) => ({
    id: ca.id,
    name: ca.name,
    students: Array.from(new Set(scores.filter((x) => x.classArmId === ca.id).map((x) => x.studentId))).length
  })).filter((ca) => ca.students > 0);
}
function sliceSnapshotForClass(snapshot, classArmId) {
  const copy = JSON.parse(JSON.stringify(snapshot));
  const academic = copy.academic || {};
  const refs = copy.referenceData || {};
  const scores = (academic.scores || []).filter((x) => x.classArmId === classArmId);
  const studentIds = new Set(scores.map((x) => x.studentId));
  refs.students = (refs.students || []).filter((x) => x.classArmId === classArmId || studentIds.has(x.id));
  refs.classArms = (refs.classArms || []).filter((x) => x.id === classArmId);
  academic.scores = scores;
  academic.teacherAssignments = (academic.teacherAssignments || []).filter((x) => x.classArmId === classArmId);
  academic.subjectProgress = Object.fromEntries(Object.entries(academic.subjectProgress || {}).filter(([k]) => k.includes(classArmId)));
  academic.classSubjectStatus = Object.fromEntries(Object.entries(academic.classSubjectStatus || {}).filter(([k]) => k.includes(classArmId)));
  academic.classApproval = Object.fromEntries(Object.entries(academic.classApproval || {}).filter(([k]) => k.includes(classArmId)));
  ["studentComments", "domainScores", "attendance"].forEach((key) => {
    academic[key] = Object.fromEntries(Object.entries(academic[key] || {}).filter(([k]) =>
      Array.from(studentIds).some((id) => k.startsWith(id + "_"))
    ));
  });
  // Financial ledgers and raw attendance remain available in the original
  // tables; report-card printing only needs the compact academic snapshot.
  delete copy.relational;
  copy.academic = academic;
  copy.referenceData = refs;
  return copy;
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
        const metaCols = "id, session_id, term_id, session_name, term_name, source_revision, archived_by_name, archived_at, record_counts, checksum";
        if (q.summary === "1") {
          const summarySql = "SELECT " + metaCols + ", " +
            "(SELECT COALESCE(jsonb_agg(jsonb_build_object(" +
            "'id', ca->>'id', 'name', ca->>'name', 'students', " +
            "(SELECT COUNT(DISTINCT sc->>'studentId') FROM jsonb_array_elements(a.snapshot->'academic'->'scores') sc WHERE sc->>'classArmId'=ca->>'id')" +
            ") ORDER BY ca->>'name'), '[]'::jsonb) FROM jsonb_array_elements(snapshot->'referenceData'->'classArms') ca " +
            "WHERE EXISTS (SELECT 1 FROM jsonb_array_elements(snapshot->'academic'->'scores') sc WHERE sc->>'classArmId'=ca->>'id')) AS classes " +
            "FROM term_archives a WHERE id=$1 AND status='COMPLETE'";
          const r = await query(summarySql, [id]);
          if (!r.rows.length) return out(404, { ok: false, error: "Archive not found." });
          const row = r.rows[0];
          return out(200, { ok: true, archive: {
            id: row.id, session_id: row.session_id, term_id: row.term_id,
            session_name: row.session_name, term_name: row.term_name,
            source_revision: row.source_revision, archived_by_name: row.archived_by_name,
            archived_at: row.archived_at, record_counts: row.record_counts, checksum: row.checksum
          }, classes: row.classes || [] });
        }
        if (q.classArmId) {
          const classSql = "SELECT " + metaCols + ", jsonb_build_object(" +
            "'formatVersion', snapshot->'formatVersion', 'capturedAt', snapshot->'capturedAt', " +
            "'session', snapshot->'session', 'term', snapshot->'term', " +
            "'referenceData', jsonb_set(jsonb_set(snapshot->'referenceData', '{students}', " +
              "COALESCE((SELECT jsonb_agg(stu) FROM jsonb_array_elements(snapshot->'referenceData'->'students') stu " +
              "WHERE stu->>'classArmId'=$2 OR EXISTS (SELECT 1 FROM jsonb_array_elements(snapshot->'academic'->'scores') sc WHERE sc->>'studentId'=stu->>'id' AND sc->>'classArmId'=$2)), '[]'::jsonb)), " +
              "'{classArms}', COALESCE((SELECT jsonb_agg(ca) FROM jsonb_array_elements(snapshot->'referenceData'->'classArms') ca WHERE ca->>'id'=$2), '[]'::jsonb)), " +
            "'academic', jsonb_build_object(" +
              "'scores', COALESCE((SELECT jsonb_agg(sc) FROM jsonb_array_elements(snapshot->'academic'->'scores') sc WHERE sc->>'classArmId'=$2), '[]'::jsonb), " +
              "'teacherAssignments', COALESCE((SELECT jsonb_agg(x) FROM jsonb_array_elements(snapshot->'academic'->'teacherAssignments') x WHERE x->>'classArmId'=$2), '[]'::jsonb), " +
              "'subjectProgress', COALESCE((SELECT jsonb_object_agg(k,v) FROM jsonb_each(snapshot->'academic'->'subjectProgress') e(k,v) WHERE k LIKE '%'||$2||'%'), '{}'::jsonb), " +
              "'classSubjectStatus', COALESCE((SELECT jsonb_object_agg(k,v) FROM jsonb_each(snapshot->'academic'->'classSubjectStatus') e(k,v) WHERE k LIKE '%'||$2||'%'), '{}'::jsonb), " +
              "'classApproval', COALESCE((SELECT jsonb_object_agg(k,v) FROM jsonb_each(snapshot->'academic'->'classApproval') e(k,v) WHERE k LIKE '%'||$2||'%'), '{}'::jsonb), " +
              "'studentComments', COALESCE((SELECT jsonb_object_agg(k,v) FROM jsonb_each(snapshot->'academic'->'studentComments') e(k,v) WHERE EXISTS (SELECT 1 FROM jsonb_array_elements(snapshot->'referenceData'->'students') stu WHERE (stu->>'classArmId'=$2 OR EXISTS (SELECT 1 FROM jsonb_array_elements(snapshot->'academic'->'scores') sc WHERE sc->>'studentId'=stu->>'id' AND sc->>'classArmId'=$2)) AND left(k,length(stu->>'id')+1)=(stu->>'id')||'_' )), '{}'::jsonb), " +
              "'domainScores', COALESCE((SELECT jsonb_object_agg(k,v) FROM jsonb_each(snapshot->'academic'->'domainScores') e(k,v) WHERE EXISTS (SELECT 1 FROM jsonb_array_elements(snapshot->'referenceData'->'students') stu WHERE (stu->>'classArmId'=$2 OR EXISTS (SELECT 1 FROM jsonb_array_elements(snapshot->'academic'->'scores') sc WHERE sc->>'studentId'=stu->>'id' AND sc->>'classArmId'=$2)) AND left(k,length(stu->>'id')+1)=(stu->>'id')||'_')), '{}'::jsonb), " +
              "'attendance', COALESCE((SELECT jsonb_object_agg(k,v) FROM jsonb_each(snapshot->'academic'->'attendance') e(k,v) WHERE EXISTS (SELECT 1 FROM jsonb_array_elements(snapshot->'referenceData'->'students') stu WHERE (stu->>'classArmId'=$2 OR EXISTS (SELECT 1 FROM jsonb_array_elements(snapshot->'academic'->'scores') sc WHERE sc->>'studentId'=stu->>'id' AND sc->>'classArmId'=$2)) AND left(k,length(stu->>'id')+1)=(stu->>'id')||'_')), '{}'::jsonb)" +
            ")) AS class_snapshot FROM term_archives WHERE id=$1 AND status='COMPLETE'";
          const r = await query(classSql, [id, q.classArmId]);
          if (!r.rows.length || !r.rows[0].class_snapshot ||
              !(r.rows[0].class_snapshot.referenceData.classArms || []).length) {
            return out(404, { ok: false, error: "Archive or class not found." });
          }
          const row = r.rows[0];
          return out(200, { ok: true, archive: {
            id: row.id, session_id: row.session_id, term_id: row.term_id,
            session_name: row.session_name, term_name: row.term_name,
            source_revision: row.source_revision, archived_by_name: row.archived_by_name,
            archived_at: row.archived_at, record_counts: row.record_counts, checksum: row.checksum
          }, snapshot: row.class_snapshot });
        }
        const r = await query("SELECT " + metaCols + " FROM term_archives WHERE id=$1 AND status='COMPLETE'", [id]);
        if (!r.rows.length) return out(404, { ok: false, error: "Archive not found." });
        return out(200, { ok: true, archive: r.rows[0], message: "Request summary=1 or a classArmId to load only the required archive data." });
      }      const r = await query("SELECT id, session_id, term_id, session_name, term_name, source_revision, archived_by_name, archived_at, record_counts, checksum, status FROM term_archives ORDER BY archived_at DESC");
      return out(200, { ok: true, archives: r.rows });
    }

    if (event.httpMethod !== "POST") return out(405, { ok: false, error: "Method not allowed." });
    if (crossSite(event)) return out(403, { ok: false, error: "Cross-site request refused." });
    const body = JSON.parse(event.body || "{}");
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
      const existing = await client.query("SELECT id FROM term_archives WHERE session_id=$1 AND term_id=$2", [body.sessionId, body.termId]);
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
      await client.query(
        "INSERT INTO term_archives (id, session_id, term_id, session_name, term_name, source_revision, archived_by, archived_by_name, record_counts, checksum, snapshot, status) " +
        "VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11::jsonb,'COMPLETE')",
        [id, session.id, term.id, session.name, term.name, Number(locked.rows[0].revision), auth.user.id, auth.user.name || auth.user.username || "", JSON.stringify(counts), checksum, serialized]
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
        Object.keys(map).forEach((k) => { if (k.includes(term.id)) delete map[k]; });
        active[key] = map;
      });
      const nextRevision = Number(locked.rows[0].revision) + 1;
      const verified = await client.query(
        "SELECT checksum, snapshot, jsonb_typeof(snapshot) AS snapshot_type, " +
        "jsonb_array_length(snapshot->'relational'->'attendance'->'registers') AS saved_registers, " +
        "jsonb_array_length(snapshot->'relational'->'finance'->'invoices') AS saved_invoices " +
        "FROM term_archives WHERE id=$1",
        [id]
      );
      if (!verified.rows.length || verified.rows[0].checksum !== checksum ||
          crypto.createHash("sha256").update(stableStringify(verified.rows[0].snapshot)).digest("hex") !== checksum ||
          verified.rows[0].snapshot_type !== "object" ||
          Number(verified.rows[0].saved_registers) !== relational.counts.attendanceRegisters ||
          Number(verified.rows[0].saved_invoices) !== relational.counts.invoices) {
        throw fail(500, "Archive verification failed. No active data was removed.");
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
    if (err && err.status) return out(err.status, { ok: false, error: err.message });
    if (err && err.code === "42P01") return out(503, { ok: false, error: "Term archives are not installed yet. The database migrations must be applied by the administrator." });
    if (err && err.code === "55000") return out(409, { ok: false, error: "This academic term is archived and read-only." });
    if (err && err.code === "23505") return out(409, { ok: false, error: "This term already has an archive." });
    console.error("term-archives error", err);
    return out(500, { ok: false, error: "Could not complete the archive request." });
  }
};

exports._internals = { termStateSlice, loadRelationalHistory };
