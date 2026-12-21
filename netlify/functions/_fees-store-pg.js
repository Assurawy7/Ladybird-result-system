/* ==========================================================================
   _fees-store-pg.js   (UPGRADE, slice 3)
   PostgreSQL implementation of the fees STORE interface used by _fees-service.js.
   Every statement is parameterised ($1, $2 ...) - no value is ever concatenated into SQL.
   Money is BIGINT kobo (returned by the driver as text, converted with Number()).
   Dates are selected as text (YYYY-MM-DD) so no timezone shifting can happen.
   ========================================================================== */
"use strict";

const { FeesError } = require("./_fees-service");

const n = (v) => (v == null ? 0 : Number(v));
const iso = (v) => (v instanceof Date ? v.toISOString() : v == null ? null : String(v));

/* column lists (shared by SELECT and RETURNING) */
const CAT = "id, name, description, active, created_by AS \"createdBy\", created_at";
const STRUCT = "id, category_id, name, description, amount_kobo, scope, class_arm_id, session_id, term_id, due_date::text AS due_date, active, created_by, created_at";
const INV = "id, invoice_no, student_id, student_name, admission_no, class_arm_id, class_label, session_id, session_name, term_id, term_name, due_date::text AS due_date, created_by, created_at, void_at, void_by, void_reason";
const ITEM = "id, invoice_id, fee_id, category, description, amount_kobo";
const ADJ = "id, invoice_id, kind, amount_kobo, reason, status, requested_by, requested_at, decided_by, decided_at, decision_note";
const PAY = "id, receipt_no, invoice_id, amount_kobo, method, reference, paid_on::text AS paid_on, note, recorded_by, recorded_by_name, recorded_at, client_op_id";
const REV = "id, payment_id, reason, reversed_by, reversed_by_name, reversed_at";

const mCat = (r) => r && ({ id: r.id, name: r.name, description: r.description, active: r.active, createdBy: r.createdBy, createdAt: iso(r.created_at) });
const mStruct = (r) => r && ({ id: r.id, categoryId: r.category_id, name: r.name, description: r.description, amountKobo: n(r.amount_kobo), scope: r.scope, classArmId: r.class_arm_id, sessionId: r.session_id, termId: r.term_id, dueDate: r.due_date, active: r.active, createdBy: r.created_by, createdAt: iso(r.created_at) });
const mInv = (r) => r && ({ id: r.id, invoiceNo: r.invoice_no, studentId: r.student_id, studentName: r.student_name, admissionNo: r.admission_no, classArmId: r.class_arm_id, classLabel: r.class_label, sessionId: r.session_id, sessionName: r.session_name, termId: r.term_id, termName: r.term_name, dueDate: r.due_date, createdBy: r.created_by, createdAt: iso(r.created_at), voidAt: iso(r.void_at), voidBy: r.void_by, voidReason: r.void_reason });
const mItem = (r) => r && ({ id: r.id, invoiceId: r.invoice_id, feeId: r.fee_id, category: r.category, description: r.description, amountKobo: n(r.amount_kobo) });
const mAdj = (r) => r && ({ id: r.id, invoiceId: r.invoice_id, kind: r.kind, amountKobo: n(r.amount_kobo), reason: r.reason, status: r.status, requestedBy: r.requested_by, requestedAt: iso(r.requested_at), decidedBy: r.decided_by, decidedAt: iso(r.decided_at), decisionNote: r.decision_note });
const mPay = (r) => r && ({ id: r.id, receiptNo: r.receipt_no, invoiceId: r.invoice_id, amountKobo: n(r.amount_kobo), method: r.method, reference: r.reference, paidOn: r.paid_on, note: r.note, recordedBy: r.recorded_by, recordedByName: r.recorded_by_name, recordedAt: iso(r.recorded_at), clientOpId: r.client_op_id });
const mRev = (r) => r && ({ id: r.id, paymentId: r.payment_id, reason: r.reason, reversedBy: r.reversed_by, reversedByName: r.reversed_by_name, reversedAt: iso(r.reversed_at) });

/* translate PostgreSQL unique-violations into the service's typed errors */
async function guard(promise) {
  try { return await promise; }
  catch (e) {
    if (e && e.code === "23505") {
      const c = String(e.constraint || "");
      if (/payments_reference/.test(c)) throw new FeesError(409, "That reference was already used on another receipt.", "DUP_REFERENCE");
      if (/payments_client_op/.test(c)) throw new FeesError(409, "That submission was already recorded.", "DUP_OP");
      if (/invoices_student_term/.test(c)) throw new FeesError(409, "This student already has an invoice for that term.", "DUP_INVOICE");
      if (/invoice_items_fee/.test(c)) throw new FeesError(409, "That fee is already on the invoice.", "DUP_ITEM");
      if (/fee_categories_name/.test(c)) throw new FeesError(409, "A fee category with that name already exists.", "DUP_NAME");
      if (/payment_reversals/.test(c)) throw new FeesError(409, "This payment has already been reversed.", "ALREADY_REVERSED");
    }
    throw e;
  }
}

/** q(sql, params) -> {rows}. Builds the table-level interface on top of any query function. */
function makeT(q, opts) {
  const lock = (o) => (o && o.lock ? " FOR UPDATE" : "");
  const one = async (sql, p, mapper) => { const r = await q(sql, p); return r.rows.length ? mapper(r.rows[0]) : null; };
  const many = async (sql, p, mapper) => (await q(sql, p)).rows.map(mapper);

  return {
    async refs() {
      if (opts && opts.refsOverride) return opts.refsOverride();
      const r = await q("SELECT state->'school' AS school, state->'students' AS students, state->'classArms' AS arms, state->'sessions' AS sessions, state->'terms' AS terms FROM school_state WHERE id = 1");
      const row = r.rows[0] || {};
      const arr = (x) => (Array.isArray(x) ? x : []);
      return {
        school: row.school || {},
        students: arr(row.students).map((s) => ({ id: s.id, name: s.name, admissionNo: s.admissionNo, classArmId: s.classArmId, status: s.status })),
        classArms: arr(row.arms).map((c) => ({ id: c.id, name: c.name })),
        sessions: arr(row.sessions).map((s) => ({ id: s.id, name: s.name })),
        terms: arr(row.terms).map((x) => ({ id: x.id, name: x.name, sessionId: x.sessionId })),
      };
    },
    async audit(e) {
      await q("INSERT INTO audit_events (actor_id, actor_role, category, action, subject, details) VALUES ($1, $2, $3, $4, $5, $6::jsonb)",
        [e.actorId, e.actorRole, e.category, e.action, e.subject, JSON.stringify(e.details || {})]);
    },
    async listAudit(limit) {
      return many("SELECT id, at, actor_id, actor_role, category, action, subject, details FROM audit_events ORDER BY id DESC LIMIT $1", [limit || 100],
        (r) => ({ id: Number(r.id), at: iso(r.at), actorId: r.actor_id, actorRole: r.actor_role, category: r.category, action: r.action, subject: r.subject, details: r.details }));
    },

    /* ---- categories */
    listCategories: () => many("SELECT " + CAT + " FROM fee_categories ORDER BY lower(name)", [], mCat),
    findCategoryByName: (name) => one("SELECT " + CAT + " FROM fee_categories WHERE lower(name) = lower($1)", [name], mCat),
    getCategory: (id) => one("SELECT " + CAT + " FROM fee_categories WHERE id = $1", [id], mCat),
    insertCategory: (c) => guard(one("INSERT INTO fee_categories (id, name, description, active, created_by) VALUES ($1, $2, $3, $4, $5) RETURNING " + CAT, [c.id, c.name, c.description, c.active, c.createdBy], mCat)),
    updateCategory: (id, p) => guard(one("UPDATE fee_categories SET name = $2, description = $3, active = $4 WHERE id = $1 RETURNING " + CAT, [id, p.name, p.description, p.active], mCat)),

    /* ---- structures */
    async listStructures(f) {
      const w = [], p = [];
      if (f.sessionId) { p.push(f.sessionId); w.push("session_id = $" + p.length); }
      if (f.termId) { p.push(f.termId); w.push("term_id = $" + p.length); }
      if (f.active != null) { p.push(!!f.active); w.push("active = $" + p.length); }
      return many("SELECT " + STRUCT + " FROM fee_structures" + (w.length ? " WHERE " + w.join(" AND ") : "") + " ORDER BY name", p, mStruct);
    },
    getStructure: (id) => one("SELECT " + STRUCT + " FROM fee_structures WHERE id = $1", [id], mStruct),
    insertStructure: (s) => one("INSERT INTO fee_structures (id, category_id, name, description, amount_kobo, scope, class_arm_id, session_id, term_id, due_date, active, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING " + STRUCT,
      [s.id, s.categoryId, s.name, s.description, s.amountKobo, s.scope, s.classArmId, s.sessionId, s.termId, s.dueDate, s.active, s.createdBy], mStruct),
    async updateStructure(id, patch) {
      const cols = { categoryId: "category_id", name: "name", description: "description", amountKobo: "amount_kobo", scope: "scope", classArmId: "class_arm_id", sessionId: "session_id", termId: "term_id", dueDate: "due_date", active: "active" };
      const set = [], p = [id];
      Object.keys(cols).forEach((k) => { if (k in patch) { p.push(patch[k]); set.push(cols[k] + " = $" + p.length); } });
      set.push("updated_at = NOW()");
      return one("UPDATE fee_structures SET " + set.join(", ") + " WHERE id = $1 RETURNING " + STRUCT, p, mStruct);
    },
    async getStructureStudents(id) { return (await q("SELECT student_id FROM fee_structure_students WHERE fee_id = $1 ORDER BY student_id", [id])).rows.map((r) => r.student_id); },
    async replaceStructureStudents(id, ids) {
      await q("DELETE FROM fee_structure_students WHERE fee_id = $1", [id]);
      if (ids.length) await q("INSERT INTO fee_structure_students (fee_id, student_id) SELECT $1, unnest($2::text[])", [id, ids]);
    },
    async insertHistory(h) { await q("INSERT INTO fee_structure_history (fee_id, changed_by, action, snapshot) VALUES ($1, $2, $3, $4::jsonb)", [h.feeId, h.by, h.action, JSON.stringify(h.snapshot)]); },
    listHistory: (id) => many("SELECT id, fee_id, changed_by, changed_at, action, snapshot FROM fee_structure_history WHERE fee_id = $1 ORDER BY id", [id],
      (r) => ({ id: Number(r.id), feeId: r.fee_id, changedBy: r.changed_by, changedAt: iso(r.changed_at), action: r.action, snapshot: r.snapshot })),

    /* ---- invoices */
    listInvoiceKeys: (f) => many("SELECT id, student_id FROM invoices WHERE session_id = $1 AND term_id = $2 AND void_at IS NULL", [f.sessionId, f.termId], (r) => ({ id: r.id, studentId: r.student_id })),
    listInvoiceFeeIds: (f) => many("SELECT it.invoice_id, it.fee_id FROM invoice_items it JOIN invoices i ON i.id = it.invoice_id WHERE i.session_id = $1 AND i.term_id = $2 AND i.void_at IS NULL AND it.fee_id IS NOT NULL", [f.sessionId, f.termId], (r) => ({ invoiceId: r.invoice_id, feeId: r.fee_id })),
    insertInvoice: (v) => guard(one("INSERT INTO invoices (id, invoice_no, student_id, student_name, admission_no, class_arm_id, class_label, session_id, session_name, term_id, term_name, due_date, created_by) " +
      "VALUES ($1, 'INV-' || to_char(NOW(), 'YYYY') || '-' || lpad(nextval('invoice_no_seq')::text, 6, '0'), $2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING " + INV,
      [v.id, v.studentId, v.studentName, v.admissionNo, v.classArmId, v.classLabel, v.sessionId, v.sessionName, v.termId, v.termName, v.dueDate, v.createdBy], mInv)),
    getInvoice: (id, o) => one("SELECT " + INV + " FROM invoices WHERE id = $1" + lock(o), [id], mInv),
    async voidInvoice(id, by, reason) { await q("UPDATE invoices SET void_at = NOW(), void_by = $2, void_reason = $3 WHERE id = $1", [id, by, reason]); },
    updateInvoiceDueDate: (id, dueDate) => one("UPDATE invoices SET due_date = $2 WHERE id = $1 RETURNING " + INV, [id, dueDate], mInv),
    insertItem: (v) => guard(one("INSERT INTO invoice_items (id, invoice_id, fee_id, category, description, amount_kobo) VALUES ($1,$2,$3,$4,$5,$6) RETURNING " + ITEM, [v.id, v.invoiceId, v.feeId, v.category, v.description, v.amountKobo], mItem)),
    listInvoiceItems: (id) => many("SELECT " + ITEM + " FROM invoice_items WHERE invoice_id = $1 ORDER BY description, id", [id], mItem),
    async invoiceTotals(id) {
      const r = (await q("SELECT items_kobo, adjustments_kobo, paid_kobo FROM invoice_balances WHERE invoice_id = $1", [id])).rows[0] || {};
      return { itemsKobo: n(r.items_kobo), adjustmentsKobo: n(r.adjustments_kobo), paidKobo: n(r.paid_kobo) };
    },
    async listInvoiceTotals(f) {
      const w = [], p = [];
      if (f.sessionId) { p.push(f.sessionId); w.push("i.session_id = $" + p.length); }
      if (f.termId) { p.push(f.termId); w.push("i.term_id = $" + p.length); }
      if (f.classArmId) { p.push(f.classArmId); w.push("i.class_arm_id = $" + p.length); }
      if (f.studentId) { p.push(f.studentId); w.push("i.student_id = $" + p.length); }
      const cols = INV.split(", ").map((c) => "i." + c).join(", ");
      const r = await q("SELECT " + cols + ", b.items_kobo, b.adjustments_kobo, b.paid_kobo FROM invoices i JOIN invoice_balances b ON b.invoice_id = i.id" + (w.length ? " WHERE " + w.join(" AND ") : ""), p);
      return r.rows.map((x) => ({ invoice: mInv(x), totals: { itemsKobo: n(x.items_kobo), adjustmentsKobo: n(x.adjustments_kobo), paidKobo: n(x.paid_kobo) } }));
    },
    async listInvoiceTotalsPage(f) {
      f = f || {};
      const w = [], p = [];
      if (f.sessionId) { p.push(f.sessionId); w.push("i.session_id = $" + p.length); }
      if (f.termId) { p.push(f.termId); w.push("i.term_id = $" + p.length); }
      if (f.classArmId) { p.push(f.classArmId); w.push("i.class_arm_id = $" + p.length); }
      if (f.studentId) { p.push(f.studentId); w.push("i.student_id = $" + p.length); }
      if (f.search) {
        p.push("%" + String(f.search).trim().toLowerCase() + "%");
        const n = "$" + p.length;
        w.push("(lower(i.student_name) LIKE " + n + " OR lower(i.admission_no) LIKE " + n + " OR lower(i.invoice_no) LIKE " + n + ")");
      }
      const status = String(f.status || "").toUpperCase();
      if (status === "VOID") w.push("i.void_at IS NOT NULL");
      else if (status === "PAID") w.push("i.void_at IS NULL AND b.items_kobo > 0 AND (b.items_kobo - b.adjustments_kobo - b.paid_kobo) <= 0");
      else if (status === "PART_PAID") w.push("i.void_at IS NULL AND b.paid_kobo > 0 AND (b.items_kobo - b.adjustments_kobo - b.paid_kobo) > 0");
      else if (status === "UNPAID") w.push("i.void_at IS NULL AND b.paid_kobo = 0 AND (b.items_kobo <= 0 OR (b.items_kobo - b.adjustments_kobo - b.paid_kobo) > 0)");
      const where = w.length ? " WHERE " + w.join(" AND ") : "";
      const base = " FROM invoices i JOIN invoice_balances b ON b.invoice_id = i.id" + where;
      const count = await q("SELECT COUNT(*)::bigint AS total" + base, p);
      const limit = Math.min(Math.max(parseInt(f.limit, 10) || 300, 1), 1000);
      const offset = Math.min(Math.max(parseInt(f.offset, 10) || 0, 0), Number.MAX_SAFE_INTEGER);
      const pageParams = p.concat([limit, offset]);
      const cols = INV.split(", ").map((c) => "i." + c).join(", ");
      const rows = await q("SELECT " + cols + ", b.items_kobo, b.adjustments_kobo, b.paid_kobo" + base +
        " ORDER BY lower(i.class_label), lower(i.student_name), i.id LIMIT $" + (p.length + 1) + " OFFSET $" + (p.length + 2), pageParams);
      return {
        total: Number(count.rows[0] && count.rows[0].total || 0),
        rows: rows.rows.map((x) => ({ invoice: mInv(x), totals: { itemsKobo: n(x.items_kobo), adjustmentsKobo: n(x.adjustments_kobo), paidKobo: n(x.paid_kobo) } })),
        limit, offset,
      };
    },

    /* ---- adjustments */
    insertAdjustment: (a) => one("INSERT INTO adjustments (id, invoice_id, kind, amount_kobo, reason, status, requested_by, decided_by, decided_at, decision_note) VALUES ($1,$2,$3,$4,$5,$6,$7,$8, CASE WHEN $6 = 'APPROVED' THEN NOW() ELSE NULL END, $9) RETURNING " + ADJ,
      [a.id, a.invoiceId, a.kind, a.amountKobo, a.reason, a.status, a.requestedBy, a.decidedBy, a.decisionNote], mAdj),
    getAdjustment: (id, o) => one("SELECT " + ADJ + " FROM adjustments WHERE id = $1" + lock(o), [id], mAdj),
    decideAdjustment: (id, d) => one("UPDATE adjustments SET status = $2, decided_by = $3, decided_at = NOW(), decision_note = $4 WHERE id = $1 RETURNING " + ADJ, [id, d.status, d.by, d.note], mAdj),
    async listPendingAdjustments() {
      const cols = ADJ.split(", ").map((c) => "a." + c).join(", ");
      const r = await q("SELECT " + cols + ", i.invoice_no, i.student_name, i.class_label FROM adjustments a JOIN invoices i ON i.id = a.invoice_id WHERE a.status = 'PENDING' ORDER BY a.requested_at, a.id");
      return r.rows.map((x) => ({ adjustment: mAdj(x), invoice: { invoiceNo: x.invoice_no, studentName: x.student_name, classLabel: x.class_label } }));
    },
    listAdjustments: (id) => many("SELECT " + ADJ + " FROM adjustments WHERE invoice_id = $1 ORDER BY requested_at, id", [id], mAdj),

    /* ---- payments (append-only) */
    findPaymentByOp: (op) => one("SELECT " + PAY + " FROM payments WHERE client_op_id = $1", [op], mPay),
    findPaymentByReference: (ref) => one("SELECT " + PAY + " FROM payments WHERE reference IS NOT NULL AND lower(btrim(reference)) = lower(btrim($1))", [ref], mPay),
    insertPayment: (p) => guard(one("INSERT INTO payments (id, receipt_no, invoice_id, amount_kobo, method, reference, paid_on, note, recorded_by, recorded_by_name, client_op_id) " +
      "VALUES ($1, 'RCT-' || to_char(NOW(), 'YYYY') || '-' || lpad(nextval('receipt_no_seq')::text, 6, '0'), $2,$3,$4,$5,$6::date,$7,$8,$9,$10) RETURNING " + PAY,
      [p.id, p.invoiceId, p.amountKobo, p.method, p.reference, p.paidOn, p.note, p.recordedBy, p.recordedByName, p.clientOpId], mPay)),
    getPayment: (id) => one("SELECT " + PAY + " FROM payments WHERE id = $1", [id], mPay),
    async listPayments(invoiceId) {
      const cols = PAY.split(", ").map((c) => "p." + c).join(", ");
      const r = await q("SELECT " + cols + ", r.id AS rev_id, r.reason AS rev_reason, r.reversed_by AS rev_by, r.reversed_by_name AS rev_by_name, r.reversed_at AS rev_at " +
        "FROM payments p LEFT JOIN payment_reversals r ON r.payment_id = p.id WHERE p.invoice_id = $1 ORDER BY p.receipt_no", [invoiceId]);
      return r.rows.map((x) => Object.assign(mPay(x), { reversal: x.rev_id ? { id: x.rev_id, paymentId: x.id, reason: x.rev_reason, reversedBy: x.rev_by, reversedByName: x.rev_by_name, reversedAt: iso(x.rev_at) } : null }));
    },
    getReversal: (paymentId) => one("SELECT " + REV + " FROM payment_reversals WHERE payment_id = $1", [paymentId], mRev),
    insertReversal: (r) => guard(one("INSERT INTO payment_reversals (id, payment_id, reason, reversed_by, reversed_by_name) VALUES ($1,$2,$3,$4,$5) RETURNING " + REV, [r.id, r.paymentId, r.reason, r.reversedBy, r.reversedByName], mRev)),
    async listPaymentsForReport(f) {
      const r = await q("SELECT p.id, p.receipt_no, p.amount_kobo, p.method, p.paid_on::text AS paid_on, i.student_id, i.student_name, i.class_label, i.session_name, i.term_name, " +
        "EXISTS (SELECT 1 FROM payment_reversals x WHERE x.payment_id = p.id) AS reversed " +
        "FROM payments p JOIN invoices i ON i.id = p.invoice_id WHERE p.paid_on BETWEEN $1::date AND $2::date ORDER BY p.paid_on, p.receipt_no", [f.from, f.to]);
      return r.rows.map((x) => ({ id: x.id, receiptNo: x.receipt_no, amountKobo: n(x.amount_kobo), method: x.method, paidOn: x.paid_on, reversed: x.reversed, studentId: x.student_id, studentName: x.student_name, classLabel: x.class_label, sessionName: x.session_name, termName: x.term_name }));
    },
  };
}

/** The real store. `opts.refsOverride` exists only so the database test-suite can use fixture students without touching school_state. */
function createPgStore(opts) {
  const db = require("./_db");
  return {
    read: (fn) => fn(makeT((sql, p) => db.query(sql, p), opts)),
    tx: (fn) => db.withTransaction((client) => fn(makeT((sql, p) => client.query(sql, p), opts))),
  };
}

module.exports = { createPgStore, makeT };
