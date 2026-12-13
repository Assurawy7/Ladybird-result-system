/* In-memory implementation of the fees STORE interface (see netlify/functions/_fees-service.js).
   Deliberately as strict as the real database: unique indexes, append-only tables, serialized
   transactions (like row locks) with ROLLBACK on error. Used by the fast test-suite; the same suite
   runs against the real PostgreSQL store when TEST_DATABASE_URL is provided. */
"use strict";
const { FeesError } = require("../../netlify/functions/_fees-service");

const clone = (x) => JSON.parse(JSON.stringify(x));
const norm = (s) => String(s || "").trim().toLowerCase();

function createMemoryStore(refs, opts) {
  opts = opts || {};
  const clock = opts.now || (() => new Date());
  const db = { categories: [], structures: [], structStudents: [], history: [], invoices: [], items: [], adjustments: [], payments: [], reversals: [], audit: [], invSeq: 0, rcSeq: 0 };
  let chain = Promise.resolve();
  const iso = () => clock().toISOString();

  const totalsOf = (invoiceId) => {
    const items = db.items.filter((i) => i.invoiceId === invoiceId).reduce((a, i) => a + i.amountKobo, 0);
    const adj = db.adjustments.filter((a) => a.invoiceId === invoiceId && a.status === "APPROVED").reduce((a, x) => a + x.amountKobo, 0);
    const paid = db.payments.filter((p) => p.invoiceId === invoiceId && !db.reversals.some((r) => r.paymentId === p.id)).reduce((a, p) => a + p.amountKobo, 0);
    return { itemsKobo: items, adjustmentsKobo: adj, paidKobo: paid };
  };

  const t = {
    refs: async () => clone(refs),
    listAudit: async (n) => clone(db.audit).reverse().slice(0, n || 100),
    audit: async (e) => { db.audit.push(Object.assign({ id: db.audit.length + 1, at: iso() }, clone(e))); },

    listCategories: async () => clone(db.categories).sort((a, b) => a.name.localeCompare(b.name)),
    findCategoryByName: async (n) => clone(db.categories.find((c) => norm(c.name) === norm(n)) || null),
    getCategory: async (id) => clone(db.categories.find((c) => c.id === id) || null),
    insertCategory: async (c) => { if (db.categories.some((x) => norm(x.name) === norm(c.name))) throw new FeesError(409, "duplicate category", "DUP_NAME"); const r = Object.assign({ createdAt: iso() }, clone(c)); db.categories.push(r); return clone(r); },
    updateCategory: async (id, p) => { const c = db.categories.find((x) => x.id === id); Object.assign(c, clone(p)); return clone(c); },

    listStructures: async (f) => clone(db.structures.filter((s) => (!f.sessionId || s.sessionId === f.sessionId) && (!f.termId || s.termId === f.termId) && (f.active == null || s.active === f.active))),
    getStructure: async (id) => clone(db.structures.find((s) => s.id === id) || null),
    insertStructure: async (s) => { const r = Object.assign({ createdAt: iso(), updatedAt: iso() }, clone(s)); delete r.studentIds; db.structures.push(r); return clone(r); },
    updateStructure: async (id, p) => { const s = db.structures.find((x) => x.id === id); const q = clone(p); delete q.studentIds; Object.assign(s, q, { updatedAt: iso() }); return clone(s); },
    getStructureStudents: async (id) => db.structStudents.filter((x) => x.feeId === id).map((x) => x.studentId),
    replaceStructureStudents: async (id, ids) => { db.structStudents = db.structStudents.filter((x) => x.feeId !== id).concat(ids.map((s) => ({ feeId: id, studentId: s }))); },
    insertHistory: async (h) => { db.history.push(Object.assign({ id: db.history.length + 1, changedAt: iso() }, clone(h))); },
    listHistory: async (id) => clone(db.history.filter((h) => h.feeId === id)),

    listInvoiceKeys: async (f) => db.invoices.filter((i) => !i.voidAt && i.sessionId === f.sessionId && i.termId === f.termId).map((i) => ({ id: i.id, studentId: i.studentId })),
    listInvoiceFeeIds: async (f) => { const ids = new Set(db.invoices.filter((i) => !i.voidAt && i.sessionId === f.sessionId && i.termId === f.termId).map((i) => i.id)); return db.items.filter((i) => ids.has(i.invoiceId) && i.feeId).map((i) => ({ invoiceId: i.invoiceId, feeId: i.feeId })); },
    insertInvoice: async (v) => {
      if (db.invoices.some((i) => !i.voidAt && i.studentId === v.studentId && i.sessionId === v.sessionId && i.termId === v.termId)) throw new FeesError(409, "duplicate invoice", "DUP_INVOICE");
      const r = Object.assign({ createdAt: iso(), voidAt: null, voidBy: null, voidReason: null }, clone(v), { invoiceNo: "INV-" + clock().getUTCFullYear() + "-" + String(++db.invSeq).padStart(6, "0") });
      db.invoices.push(r); return clone(r);
    },
    getInvoice: async (id) => clone(db.invoices.find((i) => i.id === id) || null),
    voidInvoice: async (id, by, reason) => { const i = db.invoices.find((x) => x.id === id); i.voidAt = iso(); i.voidBy = by; i.voidReason = reason; },
    insertItem: async (v) => { if (v.feeId && db.items.some((i) => i.invoiceId === v.invoiceId && i.feeId === v.feeId)) throw new FeesError(409, "duplicate item", "DUP_ITEM"); db.items.push(clone(v)); return clone(v); },
    listInvoiceItems: async (id) => clone(db.items.filter((i) => i.invoiceId === id)),
    invoiceTotals: async (id) => totalsOf(id),
    listInvoiceTotals: async (f) => db.invoices
      .filter((i) => (!f.sessionId || i.sessionId === f.sessionId) && (!f.termId || i.termId === f.termId) && (!f.classArmId || i.classArmId === f.classArmId) && (!f.studentId || i.studentId === f.studentId))
      .map((i) => ({ invoice: clone(i), totals: totalsOf(i.id) })),

    insertAdjustment: async (a) => { const r = Object.assign({ requestedAt: iso(), decidedAt: a.status === "APPROVED" ? iso() : null }, clone(a)); db.adjustments.push(r); return clone(r); },
    getAdjustment: async (id) => clone(db.adjustments.find((a) => a.id === id) || null),
    decideAdjustment: async (id, d) => { const a = db.adjustments.find((x) => x.id === id); Object.assign(a, { status: d.status, decidedBy: d.by, decidedAt: iso(), decisionNote: d.note }); return clone(a); },
    listPendingAdjustments: async () => db.adjustments.filter((a) => a.status === "PENDING").map((a) => ({ adjustment: clone(a), invoice: clone(db.invoices.find((i) => i.id === a.invoiceId)) })),
    listAdjustments: async (id) => clone(db.adjustments.filter((a) => a.invoiceId === id)),

    findPaymentByOp: async (op) => clone(db.payments.find((p) => p.clientOpId === op) || null),
    findPaymentByReference: async (ref) => clone(db.payments.find((p) => p.reference && norm(p.reference) === norm(ref)) || null),
    insertPayment: async (p) => {
      if (p.reference && db.payments.some((x) => x.reference && norm(x.reference) === norm(p.reference))) throw new FeesError(409, "That reference was already used.", "DUP_REFERENCE");
      if (p.clientOpId && db.payments.some((x) => x.clientOpId === p.clientOpId)) throw new FeesError(409, "duplicate op", "DUP_OP");
      const r = Object.assign({ recordedAt: iso() }, clone(p), { receiptNo: "RCT-" + clock().getUTCFullYear() + "-" + String(++db.rcSeq).padStart(6, "0") });
      db.payments.push(r); return clone(r);
    },
    getPayment: async (id) => clone(db.payments.find((p) => p.id === id) || null),
    listPayments: async (invoiceId) => clone(db.payments.filter((p) => p.invoiceId === invoiceId).sort((a, b) => a.receiptNo.localeCompare(b.receiptNo))
      .map((p) => Object.assign({}, p, { reversal: db.reversals.find((r) => r.paymentId === p.id) || null }))),
    getReversal: async (paymentId) => clone(db.reversals.find((r) => r.paymentId === paymentId) || null),
    insertReversal: async (r) => { if (db.reversals.some((x) => x.paymentId === r.paymentId)) throw new FeesError(409, "already reversed", "ALREADY_REVERSED"); const v = Object.assign({ reversedAt: iso() }, clone(r)); db.reversals.push(v); return clone(v); },
    listPaymentsForReport: async (f) => db.payments.filter((p) => p.paidOn >= f.from && p.paidOn <= f.to).map((p) => {
      const inv = db.invoices.find((i) => i.id === p.invoiceId);
      return { id: p.id, receiptNo: p.receiptNo, amountKobo: p.amountKobo, method: p.method, paidOn: p.paidOn, reversed: db.reversals.some((r) => r.paymentId === p.id),
        studentId: inv.studentId, studentName: inv.studentName, classLabel: inv.classLabel, sessionName: inv.sessionName, termName: inv.termName };
    }),
  };

  return {
    _db: db,
    read: (fn) => fn(t),
    tx: (fn) => { const run = chain.then(async () => { const snap = clone(db); try { return await fn(t); } catch (e) { Object.keys(snap).forEach((k) => { db[k] = snap[k]; }); throw e; } }); chain = run.catch(() => {}); return run; },
  };
}

module.exports = { createMemoryStore };
