/* ==========================================================================
   _fees-service.js   (UPGRADE, slice 3: school fees)

   ALL fee business rules live here, written once against a small "store"
   interface (see _fees-store-pg.js for the PostgreSQL implementation and
   tests/helpers/fees-memory-store.js for the in-memory test double). The same
   test-suite runs against both, so the rules that matter - balances,
   overpayment protection, duplicate references, idempotent retries, reversals -
   can be proven on a real database from your Codespace.

   Decisions honoured:
     D4  money is whole KOBO (integers) - never decimals.
     D5  NO online payments: payments are recorded by staff (cash / transfer / POS).
   Nothing in this file touches card numbers, bank credentials or any gateway.
   ========================================================================== */
"use strict";

const crypto = require("crypto");

/* ----------------------------------------------------------------- errors */
class FeesError extends Error {
  constructor(status, message, code) { super(message); this.status = status; this.code = code || null; }
}
const bad = (m, code) => new FeesError(400, m, code);
const forbidden = (m) => new FeesError(403, m || "You are not allowed to do that.", "FORBIDDEN");
const notFound = (m) => new FeesError(404, m, "NOT_FOUND");
const conflict = (m, code) => new FeesError(409, m, code);
const unprocessable = (m, code) => new FeesError(422, m, code);

/* ------------------------------------------------------------------ money */
const MAX_KOBO = 10000000000000;   // 100 billion naira: a sanity ceiling, not a business rule
const isKobo = (n) => typeof n === "number" && Number.isSafeInteger(n) && n >= 0 && n <= MAX_KOBO;
function formatNaira(kobo) {
  const neg = kobo < 0; const k = Math.abs(Math.round(Number(kobo) || 0));
  const whole = String(Math.floor(k / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return (neg ? "-" : "") + "\u20A6" + whole + "." + String(k % 100).padStart(2, "0");
}

/* ------------------------------------------------------------------ dates */
const isIsoDate = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + "T00:00:00Z")) && new Date(s + "T00:00:00Z").toISOString().slice(0, 10) === s;
const todayIso = (now) => now().toISOString().slice(0, 10);
function addDaysIso(iso, d) { const t = new Date(iso + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + d); return t.toISOString().slice(0, 10); }
function weekStartIso(iso) { const t = new Date(iso + "T00:00:00Z"); const dow = (t.getUTCDay() + 6) % 7; return addDaysIso(iso, -dow); }   // Monday

/* ------------------------------------------------------------------ roles */
const R = {
  CONFIG: ["SUPER_ADMIN", "ADMIN", "ACCOUNTANT"],          // fee categories & fee items ("Administrator or authorized Accountant")
  INVOICE: ["SUPER_ADMIN", "ADMIN", "ACCOUNTANT"],         // generate invoices
  MONEY: ["SUPER_ADMIN", "ACCOUNTANT"],                    // record / reverse payments, request adjustments
  APPROVE: ["SUPER_ADMIN", "ADMIN"],                       // approve / reject adjustments
  VOID: ["SUPER_ADMIN", "ADMIN"],
  BULK_VOID: ["SUPER_ADMIN", "ADMIN", "ACCOUNTANT"],
  EDIT_INVOICE: ["SUPER_ADMIN", "ADMIN"],
  READ: ["SUPER_ADMIN", "ADMIN", "ACCOUNTANT"],            // invoices, payments, receipts
  REPORT: ["SUPER_ADMIN", "ADMIN", "ACCOUNTANT", "PROPRIETOR"],   // Proprietor: reports only
};
function need(actor, roles) {
  if (!actor || roles.indexOf(actor.role) === -1) throw forbidden();
}

const METHODS = ["CASH", "TRANSFER", "POS"];
const ADJ_KINDS = ["DISCOUNT", "SCHOLARSHIP", "WAIVER", "REDUCTION"];
const BILLABLE = ["Active", "Repeated"];
const str = (v, max) => String(v == null ? "" : v).trim().slice(0, max || 300);

/* ---------------------------------------------------------- derived values */
const balanceOf = (t) => t.itemsKobo - t.adjustmentsKobo - t.paidKobo;
function statusOf(inv, t) {
  if (inv.voidAt) return "VOID";
  const bal = balanceOf(t);
  if (t.itemsKobo > 0 && bal <= 0) return "PAID";
  if (t.paidKobo > 0) return "PART_PAID";
  return "UNPAID";
}
const withTotals = (inv, t) => Object.assign({}, inv, {
  itemsKobo: t.itemsKobo, adjustmentsKobo: t.adjustmentsKobo, paidKobo: t.paidKobo,
  totalKobo: t.itemsKobo - t.adjustmentsKobo, balanceKobo: balanceOf(t), status: statusOf(inv, t),
});

/** Receipt data for one payment (also used, with its own access check, by the parent portal). */
async function buildReceipt(t, paymentId) {
  const p = await t.getPayment(paymentId); if (!p) throw notFound("Receipt not found.");
  const inv = await t.getInvoice(p.invoiceId, { lock: false }); if (!inv) throw notFound("Invoice not found.");
  const totals = await t.invoiceTotals(p.invoiceId);
  const all = await t.listPayments(inv.id);          // ordered oldest first
  const reversal = all.find((x) => x.id === p.id).reversal || null;
  let paidThrough = 0;
  for (const x of all) { if (!x.reversal) paidThrough += x.amountKobo; if (x.id === p.id) break; }
  const items = await t.listInvoiceItems(inv.id);
  return {
    payment: Object.assign({}, p, { reversal }), invoice: withTotals(inv, totals), items,
    totalKobo: totals.itemsKobo - totals.adjustmentsKobo,
    balanceAfterKobo: totals.itemsKobo - totals.adjustmentsKobo - paidThrough,
    currentBalanceKobo: balanceOf(totals),
  };
}

/* ====================================================================== */
function createFeesService(store, opts) {
  opts = opts || {};
  const now = opts.now || (() => new Date());
  const newId = opts.newId || ((p) => p + "_" + crypto.randomBytes(8).toString("hex"));
  const audit = (t, actor, action, subject, details) =>
    t.audit({ actorId: actor.id, actorRole: actor.role, category: "FINANCE", action, subject: subject || null, details: details || {} });

  /* ---------------------------------------------------------- categories */
  async function listCategories(actor) {
    need(actor, R.READ);
    return store.read((t) => t.listCategories());
  }
  async function saveCategory(actor, input) {
    need(actor, R.CONFIG);
    const name = str(input.name, 80); if (!name) throw bad("Give the fee category a name.");
    const description = str(input.description, 300);
    return store.tx(async (t) => {
      const same = await t.findCategoryByName(name);
      if (input.id) {
        const cur = await t.getCategory(input.id); if (!cur) throw notFound("Fee category not found.");
        if (same && same.id !== cur.id) throw conflict("Another fee category already has that name.", "DUP_NAME");
        const upd = await t.updateCategory(cur.id, { name, description, active: input.active !== false });
        await audit(t, actor, "FEE_CATEGORY_UPDATED", cur.id, { name });
        return upd;
      }
      if (same) throw conflict("A fee category called '" + same.name + "' already exists.", "DUP_NAME");
      const c = await t.insertCategory({ id: newId("fcat"), name, description, active: input.active !== false, createdBy: actor.id });
      await audit(t, actor, "FEE_CATEGORY_CREATED", c.id, { name });
      return c;
    });
  }

  /* ---------------------------------------------------------- structures */
  function cleanStructure(input, refs) {
    const name = str(input.name, 120); if (!name) throw bad("Give the fee a name.");
    if (!input.categoryId) throw bad("Choose a fee category.");
    if (!isKobo(input.amountKobo)) throw bad("The amount must be a whole number of kobo, zero or more.");
    if (["ALL", "CLASS", "STUDENTS"].indexOf(input.scope) === -1) throw bad("Choose who the fee applies to.");
    if (!input.sessionId || !refs.sessions.some((s) => s.id === input.sessionId)) throw bad("Choose a valid academic session.");
    if (input.termId && !refs.terms.some((x) => x.id === input.termId && x.sessionId === input.sessionId)) throw bad("That term does not belong to the chosen session.");
    if (input.scope === "CLASS" && !refs.classArms.some((c) => c.id === input.classArmId)) throw bad("Choose a valid class.");
    if (input.dueDate && !isIsoDate(input.dueDate)) throw bad("The deadline must be a valid date (YYYY-MM-DD).");
    let studentIds = [];
    if (input.scope === "STUDENTS") {
      studentIds = Array.from(new Set((input.studentIds || []).map(String)));
      if (!studentIds.length) throw bad("Select at least one student.");
      const known = new Set(refs.students.map((s) => s.id));
      const unknown = studentIds.filter((id) => !known.has(id));
      if (unknown.length) throw bad(unknown.length + " selected student(s) were not found.");
    }
    return {
      categoryId: input.categoryId, name, description: str(input.description, 300), amountKobo: input.amountKobo,
      scope: input.scope, classArmId: input.scope === "CLASS" ? input.classArmId : null,
      sessionId: input.sessionId, termId: input.termId || null, dueDate: input.dueDate || null, active: input.active !== false, studentIds,
    };
  }
  async function listStructures(actor, filter) {
    need(actor, R.READ);
    return store.read(async (t) => {
      const rows = await t.listStructures(filter || {});
      for (const r of rows) r.studentIds = r.scope === "STUDENTS" ? await t.getStructureStudents(r.id) : [];
      return rows;
    });
  }
  async function saveStructure(actor, input) {
    need(actor, R.CONFIG);
    return store.tx(async (t) => {
      const refs = await t.refs();
      const v = cleanStructure(input, refs);
      const cat = await t.getCategory(v.categoryId); if (!cat) throw bad("That fee category does not exist.");
      let row, action;
      if (input.id) {
        const cur = await t.getStructure(input.id); if (!cur) throw notFound("Fee not found.");
        row = await t.updateStructure(cur.id, v); action = "FEE_UPDATED";
      } else {
        row = await t.insertStructure(Object.assign({ id: newId("fee"), createdBy: actor.id }, v)); action = "FEE_CREATED";
      }
      await t.replaceStructureStudents(row.id, v.studentIds);
      await t.insertHistory({ feeId: row.id, by: actor.id, action, snapshot: Object.assign({}, v, { id: row.id }) });
      await audit(t, actor, action, row.id, { name: v.name, amountKobo: v.amountKobo, scope: v.scope });
      return Object.assign({}, row, { studentIds: v.studentIds });
    });
  }
  async function setStructureActive(actor, id, active) {
    need(actor, R.CONFIG);
    return store.tx(async (t) => {
      const cur = await t.getStructure(id); if (!cur) throw notFound("Fee not found.");
      const upd = await t.updateStructure(id, { active: !!active });
      const ids = cur.scope === "STUDENTS" ? await t.getStructureStudents(id) : [];
      await t.insertHistory({ feeId: id, by: actor.id, action: active ? "FEE_ACTIVATED" : "FEE_DEACTIVATED", snapshot: Object.assign({}, upd, { studentIds: ids }) });
      await audit(t, actor, active ? "FEE_ACTIVATED" : "FEE_DEACTIVATED", id, { name: cur.name });
      return upd;
    });
  }
  async function structureHistory(actor, id) {
    need(actor, R.READ);
    return store.read((t) => t.listHistory(id));
  }

  /* ------------------------------------------------------------ invoices */
  const applies = (fee, student, sessionId, termId, fixed) =>
    fee.active && fee.sessionId === sessionId && (!fee.termId || fee.termId === termId) &&
    (fee.scope === "ALL" || (fee.scope === "CLASS" && fee.classArmId === student.classArmId) || (fee.scope === "STUDENTS" && fixed[fee.id] && fixed[fee.id].has(student.id)));

  /** Creates missing invoices / adds missing fee items. Safe to run again and again. Works in small batches (serverless time limit). */
  async function generateInvoices(actor, input) {
    need(actor, R.INVOICE);
    const batch = Math.min(Math.max(parseInt(input.batchSize, 10) || 40, 1), 100);
    return store.tx(async (t) => {
      const refs = await t.refs();
      const session = refs.sessions.find((s) => s.id === input.sessionId); if (!session) throw bad("Choose a valid academic session.");
      const term = refs.terms.find((x) => x.id === input.termId && x.sessionId === input.sessionId); if (!term) throw bad("Choose a valid term of that session.");
      const arms = {}; refs.classArms.forEach((c) => { arms[c.id] = c; });
      const fees = (await t.listStructures({ sessionId: input.sessionId, active: true })).filter((f) => !f.termId || f.termId === input.termId);
      const fixed = {}; for (const f of fees) if (f.scope === "STUDENTS") fixed[f.id] = new Set(await t.getStructureStudents(f.id));
      let students = refs.students.filter((s) => BILLABLE.indexOf(s.status) > -1 && s.classArmId);
      if (input.classArmId) students = students.filter((s) => s.classArmId === input.classArmId);
      if (input.studentId) students = students.filter((s) => s.id === input.studentId);

      const existing = {}; (await t.listInvoiceKeys({ sessionId: input.sessionId, termId: input.termId })).forEach((k) => { existing[k.studentId] = k.id; });
      const have = {}; (await t.listInvoiceFeeIds({ sessionId: input.sessionId, termId: input.termId })).forEach((x) => { (have[x.invoiceId] = have[x.invoiceId] || new Set()).add(x.feeId); });

      const todo = [];
      let noFees = 0;
      for (const s of students) {
        const due = fees.filter((f) => applies(f, s, input.sessionId, input.termId, fixed));
        if (!due.length) { noFees++; continue; }
        const invId = existing[s.id];
        const missing = invId ? due.filter((f) => !(have[invId] && have[invId].has(f.id))) : due;
        if (missing.length) todo.push({ s, invId, missing });
      }
      const slice = todo.slice(0, batch);
      let invoicesCreated = 0, itemsAdded = 0;
      const cats = {}; (await t.listCategories()).forEach((c) => { cats[c.id] = c.name; });
      for (const w of slice) {
        let invId = w.invId;
        if (!invId) {
          const dues = w.missing.map((f) => f.dueDate).filter(Boolean).sort();
          const inv = await t.insertInvoice({
            id: newId("inv"), studentId: w.s.id, studentName: w.s.name, admissionNo: w.s.admissionNo || "",
            classArmId: w.s.classArmId, classLabel: (arms[w.s.classArmId] || {}).name || "",
            sessionId: input.sessionId, sessionName: session.name || "", termId: input.termId, termName: term.name || "",
            dueDate: dues[0] || null, createdBy: actor.id,
          });
          invId = inv.id; invoicesCreated++;
        }
        for (const f of w.missing) {
          await t.insertItem({ id: newId("itm"), invoiceId: invId, feeId: f.id, category: cats[f.categoryId] || "", description: f.name, amountKobo: f.amountKobo });
          itemsAdded++;
        }
      }
      if (slice.length) await audit(t, actor, "INVOICES_GENERATED", input.sessionId + "/" + input.termId, { invoicesCreated, itemsAdded, classArmId: input.classArmId || null });
      return { invoicesCreated, itemsAdded, studentsWithoutFees: noFees, remaining: todo.length - slice.length, done: todo.length <= batch };
    });
  }

  async function listInvoices(actor, filter) {
    need(actor, R.READ);
    filter = filter || {};
    return store.read(async (t) => {
      const limit = Math.min(Math.max(parseInt(filter.limit, 10) || 300, 1), 1000);
      const offset = Math.min(Math.max(parseInt(filter.offset, 10) || 0, 0), Number.MAX_SAFE_INTEGER);
      if (typeof t.listInvoiceTotalsPage === "function") {
        const page = await t.listInvoiceTotalsPage(Object.assign({}, filter, { limit, offset }));
        return { total: page.total, invoices: page.rows.map((r) => withTotals(r.invoice, r.totals)), limit: page.limit, offset: page.offset, hasMore: page.offset + page.rows.length < page.total };
      }
      let rows = (await t.listInvoiceTotals(filter)).map((r) => withTotals(r.invoice, r.totals));
      if (filter.status) rows = rows.filter((r) => r.status === filter.status);
      if (filter.search) { const q = String(filter.search).toLowerCase(); rows = rows.filter((r) => (r.studentName + " " + r.admissionNo + " " + r.invoiceNo).toLowerCase().indexOf(q) > -1); }
      rows.sort((a, b) => (a.classLabel + a.studentName).localeCompare(b.classLabel + b.studentName));
      return { total: rows.length, invoices: rows.slice(offset, offset + limit), limit, offset, hasMore: offset + limit < rows.length };
    });
  }

  async function loadInvoiceDetail(t, id, lock) {
    const inv = await t.getInvoice(id, { lock: !!lock }); if (!inv) throw notFound("Invoice not found.");
    const totals = await t.invoiceTotals(id);
    return { inv, totals };
  }
  async function getInvoice(actor, id) {
    need(actor, R.READ);
    return store.read(async (t) => {
      const { inv, totals } = await loadInvoiceDetail(t, id, false);
      return { invoice: withTotals(inv, totals), items: await t.listInvoiceItems(id), adjustments: await t.listAdjustments(id), payments: await t.listPayments(id) };
    });
  }

  async function voidInvoice(actor, input) {
    need(actor, R.VOID);
    const reason = str(input.reason, 300); if (reason.length < 5) throw bad("Give a reason (at least 5 characters).");
    return store.tx(async (t) => {
      const { inv, totals } = await loadInvoiceDetail(t, input.invoiceId, true);
      if (inv.voidAt) throw conflict("This invoice is already void.");
      if (totals.paidKobo > 0) throw conflict("This invoice has payments. Reverse them first, then void it.", "HAS_PAYMENTS");
      await t.voidInvoice(inv.id, actor.id, reason);
      await audit(t, actor, "INVOICE_VOIDED", inv.id, { invoiceNo: inv.invoiceNo, reason });
      return { ok: true };
    });
  }

  /* Bulk void preserves financial history and refuses every invoice with a payment. */
  async function bulkVoidInvoices(actor, input) {
    need(actor, R.BULK_VOID);
    const reason = str(input.reason, 300);
    if (reason.length < 5) throw bad("Give a reason (at least 5 characters).");
    if (!input.sessionId || !input.termId) throw bad("Choose a valid academic session and term.");
    return store.tx(async (t) => {
      const rows = await t.listInvoiceTotals({sessionId:input.sessionId,termId:input.termId,classArmId:input.classArmId||undefined});
      let voided=0, skippedPaid=0, skippedVoid=0;
      for (const row of rows) {
        if (row.invoice.voidAt) { skippedVoid++; continue; }
        if (row.totals.paidKobo > 0) { skippedPaid++; continue; }
        await t.voidInvoice(row.invoice.id, actor.id, reason);
        voided++;
      }
      await audit(t, actor, "INVOICES_BULK_VOIDED", input.classArmId || input.sessionId+"/"+input.termId, {
        sessionId:input.sessionId, termId:input.termId, classArmId:input.classArmId||null,
        voided, skippedPaid, skippedVoid, reason
      });
      return { ok:true, voided, skippedPaid, skippedVoid, total:rows.length };
    });
  }

  async function editInvoice(actor, input) {
    need(actor, R.EDIT_INVOICE);
    const dueDate = input.dueDate ? str(input.dueDate, 10) : null;
    if (dueDate && !isIsoDate(dueDate)) throw bad("Enter a valid invoice due date.");
    return store.tx(async (t) => {
      const { inv, totals } = await loadInvoiceDetail(t, input.invoiceId, true);
      if (inv.voidAt) throw conflict("A void invoice cannot be edited.");
      if (totals.paidKobo > 0) throw conflict("An invoice with payments cannot be edited. Reverse payments first.");
      const before = inv.dueDate || null;
      const updated = await t.updateInvoiceDueDate(inv.id, dueDate);
      await audit(t, actor, "INVOICE_DUE_DATE_UPDATED", inv.id, { before, after: dueDate });
      return { ok: true, dueDate: updated.dueDate };
    });
  }

  /* --------------------------------------------------------- adjustments */
  async function requestAdjustment(actor, input) {
    need(actor, R.MONEY);
    if (ADJ_KINDS.indexOf(input.kind) === -1) throw bad("Choose discount, scholarship, waiver or reduction.");
    if (!isKobo(input.amountKobo) || input.amountKobo <= 0) throw bad("The amount must be more than zero.");
    const reason = str(input.reason, 300); if (reason.length < 5) throw bad("Give a reason (at least 5 characters).");
    return store.tx(async (t) => {
      const { inv, totals } = await loadInvoiceDetail(t, input.invoiceId, true);
      if (inv.voidAt) throw conflict("This invoice is void.");
      if (input.amountKobo > balanceOf(totals)) throw unprocessable("The reduction is more than the outstanding balance (" + formatNaira(balanceOf(totals)) + ").", "EXCEEDS_BALANCE");
      const auto = actor.role === "SUPER_ADMIN";   // the Super Admin's own request is approved on the spot (and recorded as such)
      const a = await t.insertAdjustment({
        id: newId("adj"), invoiceId: inv.id, kind: input.kind, amountKobo: input.amountKobo, reason,
        status: auto ? "APPROVED" : "PENDING", requestedBy: actor.id, decidedBy: auto ? actor.id : null, decisionNote: auto ? "Approved by Super Admin at request" : null,
      });
      await audit(t, actor, "ADJUSTMENT_REQUESTED", a.id, { invoiceNo: inv.invoiceNo, kind: input.kind, amountKobo: input.amountKobo, status: a.status });
      return a;
    });
  }
  /** Everything waiting for a decision (Administrator / Super Admin work-list; the Accountant can see their own requests' status). */
  async function pendingAdjustments(actor) {
    need(actor, R.READ);
    return store.read(async (t) => {
      const rows = await t.listPendingAdjustments();
      return rows.map((r) => Object.assign({}, r.adjustment, { invoiceNo: r.invoice.invoiceNo, studentName: r.invoice.studentName, classLabel: r.invoice.classLabel }));
    });
  }
  async function decideAdjustment(actor, input) {
    need(actor, R.APPROVE);
    return store.tx(async (t) => {
      const a = await t.getAdjustment(input.adjustmentId, { lock: true }); if (!a) throw notFound("Adjustment not found.");
      if (a.status !== "PENDING") throw conflict("This adjustment has already been decided.", "ALREADY_DECIDED");
      if (a.requestedBy === actor.id && actor.role !== "SUPER_ADMIN") throw forbidden("You cannot approve your own request.");
      const { inv, totals } = await loadInvoiceDetail(t, a.invoiceId, true);
      if (input.approve) {
        if (inv.voidAt) throw conflict("The invoice is void.");
        if (a.amountKobo > balanceOf(totals)) throw unprocessable("Approving this would reduce the invoice below what has already been paid.", "EXCEEDS_BALANCE");
      }
      const upd = await t.decideAdjustment(a.id, { status: input.approve ? "APPROVED" : "REJECTED", by: actor.id, note: str(input.note, 300) });
      await audit(t, actor, input.approve ? "ADJUSTMENT_APPROVED" : "ADJUSTMENT_REJECTED", a.id, { invoiceNo: inv.invoiceNo, amountKobo: a.amountKobo });
      return upd;
    });
  }

  /* ------------------------------------------------------------ payments */
  async function recordPayment(actor, input) {
    need(actor, R.MONEY);
    if (!isKobo(input.amountKobo) || input.amountKobo <= 0) throw bad("The amount must be more than zero.");
    if (METHODS.indexOf(input.method) === -1) throw bad("Choose cash, bank transfer or POS.");
    const reference = str(input.reference, 80);
    if (input.method !== "CASH" && !reference) throw bad("A transaction reference is required for bank transfers and POS payments.");
    if (!isIsoDate(input.paidOn)) throw bad("Enter the payment date.");
    if (input.paidOn > addDaysIso(todayIso(now), 1)) throw bad("The payment date cannot be in the future.");
    if (input.paidOn < addDaysIso(todayIso(now), -3660)) throw bad("The payment date is too far in the past.");
    const opId = input.opId ? str(input.opId, 80) : null;
    return store.tx(async (t) => {
      if (opId) {
        const dup = await t.findPaymentByOp(opId);
        if (dup) {
          if (dup.invoiceId !== input.invoiceId || dup.amountKobo !== input.amountKobo) throw conflict("This submission id was already used for a different payment.", "OP_REUSED");
          return { payment: dup, duplicate: true };
        }
      }
      const { inv, totals } = await loadInvoiceDetail(t, input.invoiceId, true);
      if (inv.voidAt) throw conflict("This invoice is void.");
      const bal = balanceOf(totals);
      if (input.amountKobo > bal) throw unprocessable("The amount is more than the outstanding balance (" + formatNaira(bal) + ").", "EXCEEDS_BALANCE");
      if (reference) {
        const used = await t.findPaymentByReference(reference);
        if (used) throw conflict("That reference was already used on receipt " + used.receiptNo + ".", "DUP_REFERENCE");
      }
      const p = await t.insertPayment({
        id: newId("pay"), invoiceId: inv.id, amountKobo: input.amountKobo, method: input.method, reference: reference || null,
        paidOn: input.paidOn, note: str(input.note, 300), recordedBy: actor.id, recordedByName: actor.name || "", clientOpId: opId,
      });
      await audit(t, actor, "PAYMENT_RECORDED", p.id, { receiptNo: p.receiptNo, invoiceNo: inv.invoiceNo, studentName: inv.studentName, amountKobo: p.amountKobo, method: p.method, reference: p.reference });
      return { payment: p, balanceKobo: bal - p.amountKobo, duplicate: false };
    });
  }

  async function reversePayment(actor, input) {
    need(actor, R.MONEY);
    const reason = str(input.reason, 300); if (reason.length < 5) throw bad("Give a reason for the reversal (at least 5 characters).");
    return store.tx(async (t) => {
      const p = await t.getPayment(input.paymentId); if (!p) throw notFound("Payment not found.");
      const inv = await t.getInvoice(p.invoiceId, { lock: true });
      const already = await t.getReversal(p.id);
      if (already) throw conflict("This payment has already been reversed.", "ALREADY_REVERSED");
      const r = await t.insertReversal({ id: newId("rev"), paymentId: p.id, reason, reversedBy: actor.id, reversedByName: actor.name || "" });
      await audit(t, actor, "PAYMENT_REVERSED", p.id, { receiptNo: p.receiptNo, invoiceNo: inv.invoiceNo, studentName: inv.studentName, amountKobo: p.amountKobo, reason });
      return { reversal: r };
    });
  }

  /* ------------------------------------------------------------- receipt */
  async function getReceipt(actor, paymentId) {
    need(actor, R.READ);
    return store.read((t) => buildReceipt(t, paymentId));
  }

  /* ------------------------------------------------------------- reports */
  async function reports(actor, input) {
    need(actor, R.REPORT);
    const type = input.type;
    return store.read(async (t) => {
      if (type === "collections" || type === "methods") {
        const from = input.from, to = input.to;
        if (!isIsoDate(from) || !isIsoDate(to) || from > to) throw bad("Choose a valid date range.");
        const rows = await t.listPaymentsForReport({ from, to });
        const live = rows.filter((r) => !r.reversed);
        const reversedTotal = rows.filter((r) => r.reversed).reduce((a, r) => a + r.amountKobo, 0);
        if (type === "methods") {
          const m = {}; METHODS.forEach((k) => { m[k] = { method: k, count: 0, totalKobo: 0 }; });
          live.forEach((r) => { m[r.method].count++; m[r.method].totalKobo += r.amountKobo; });
          return { from, to, rows: METHODS.map((k) => m[k]), totalKobo: live.reduce((a, r) => a + r.amountKobo, 0), reversedKobo: reversedTotal };
        }
        const groupBy = ["day", "week", "month", "term", "year"].indexOf(input.groupBy) > -1 ? input.groupBy : "day";
        const key = (r) => groupBy === "day" ? r.paidOn : groupBy === "week" ? weekStartIso(r.paidOn) : groupBy === "month" ? r.paidOn.slice(0, 7) : groupBy === "year" ? r.paidOn.slice(0, 4) : (r.sessionName + " - " + r.termName);
        const g = {};
        live.forEach((r) => {
          const k = key(r); const b = g[k] || (g[k] = { key: k, count: 0, totalKobo: 0, byMethod: { CASH: 0, TRANSFER: 0, POS: 0 } });
          b.count++; b.totalKobo += r.amountKobo; b.byMethod[r.method] += r.amountKobo;
        });
        const out = Object.keys(g).sort().map((k) => g[k]);
        return { from, to, groupBy, rows: out, totalKobo: live.reduce((a, r) => a + r.amountKobo, 0), reversedKobo: reversedTotal };
      }
      const invs = (await t.listInvoiceTotals({ sessionId: input.sessionId, termId: input.termId, classArmId: input.classArmId })).map((r) => withTotals(r.invoice, r.totals)).filter((r) => r.status !== "VOID");
      if (type === "outstanding") {
        const rows = invs.filter((r) => r.balanceKobo > 0).sort((a, b) => b.balanceKobo - a.balanceKobo);
        return { rows, totalKobo: rows.reduce((a, r) => a + r.balanceKobo, 0) };
      }
      if (type === "debtors") {
        const d = {};
        invs.filter((r) => r.balanceKobo > 0).forEach((r) => {
          const x = d[r.studentId] || (d[r.studentId] = { studentId: r.studentId, studentName: r.studentName, admissionNo: r.admissionNo, classLabel: r.classLabel, invoices: 0, billedKobo: 0, paidKobo: 0, balanceKobo: 0 });
          x.invoices++; x.billedKobo += r.totalKobo; x.paidKobo += r.paidKobo; x.balanceKobo += r.balanceKobo;
        });
        const rows = Object.keys(d).map((k) => d[k]).sort((a, b) => b.balanceKobo - a.balanceKobo);
        return { rows, totalKobo: rows.reduce((a, r) => a + r.balanceKobo, 0) };
      }
      if (type === "class") {
        const c = {};
        invs.forEach((r) => {
          const x = c[r.classLabel || "(no class)"] || (c[r.classLabel || "(no class)"] = { classLabel: r.classLabel || "(no class)", invoices: 0, billedKobo: 0, collectedKobo: 0, outstandingKobo: 0 });
          x.invoices++; x.billedKobo += r.totalKobo; x.collectedKobo += r.paidKobo; x.outstandingKobo += r.balanceKobo;
        });
        const rows = Object.keys(c).sort().map((k) => c[k]);
        return { rows, billedKobo: rows.reduce((a, r) => a + r.billedKobo, 0), collectedKobo: rows.reduce((a, r) => a + r.collectedKobo, 0), outstandingKobo: rows.reduce((a, r) => a + r.outstandingKobo, 0) };
      }
      throw bad("Unknown report.");
    });
  }

  /** Headline figures for dashboards (all real records). */
  async function summary(actor, input) {
    need(actor, R.REPORT);
    return store.read(async (t) => {
      const invs = (await t.listInvoiceTotals({ sessionId: input && input.sessionId, termId: input && input.termId })).map((r) => withTotals(r.invoice, r.totals)).filter((r) => r.status !== "VOID");
      return {
        invoices: invs.length,
        billedKobo: invs.reduce((a, r) => a + r.totalKobo, 0),
        collectedKobo: invs.reduce((a, r) => a + r.paidKobo, 0),
        outstandingKobo: invs.reduce((a, r) => a + Math.max(0, r.balanceKobo), 0),
        studentsOwing: new Set(invs.filter((r) => r.balanceKobo > 0).map((r) => r.studentId)).size,
      };
    });
  }

  return {
    listCategories, saveCategory, listStructures, saveStructure, setStructureActive, structureHistory,
    generateInvoices, listInvoices, getInvoice, voidInvoice, bulkVoidInvoices, editInvoice, requestAdjustment, pendingAdjustments, decideAdjustment,
    recordPayment, reversePayment, getReceipt, reports, summary,
  };
}

module.exports = { createFeesService, FeesError, buildReceipt, withTotals, isKobo, formatNaira, isIsoDate, balanceOf, statusOf, weekStartIso, R };
