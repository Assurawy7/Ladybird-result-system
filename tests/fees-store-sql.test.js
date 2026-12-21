/* Slice 3 - static checks of the PostgreSQL store's SQL (recording fake; NO database involved).
   Catches parameter mix-ups, SQL injection, missing row locks and wrong error mapping. It does NOT prove the SQL is
   valid PostgreSQL - that is what tests/db/fees.pg.test.js is for (run it on a Neon test branch). */
const { makeT } = require("../netlify/functions/_fees-store-pg");
const { FeesError } = require("../netlify/functions/_fees-service");
let pass = 0, fail = 0; const t = (n, c, x) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c || !x ? "" : "  -> " + x)); };
const EVIL = "x'; DROP TABLE payments; --";

const seen = [];
const rec = (rows) => async (sql, params) => { seen.push({ sql, params: params || [] }); return { rows: rows || [] }; };
const T0 = makeT(rec(), {});
const inv = { id: "i", studentId: EVIL, studentName: EVIL, admissionNo: EVIL, classArmId: "c", classLabel: EVIL, sessionId: "s", sessionName: EVIL, termId: "t", termName: EVIL, dueDate: "2026-01-01", createdBy: "u" };
const pay = { id: "p", invoiceId: "i", amountKobo: 5, method: "CASH", reference: EVIL, paidOn: "2026-12-01", note: EVIL, recordedBy: "u", recordedByName: EVIL, clientOpId: EVIL };
const struct = { id: "f", categoryId: "c", name: EVIL, description: EVIL, amountKobo: 9, scope: "ALL", classArmId: null, sessionId: "s", termId: null, dueDate: null, active: true, createdBy: "u" };

(async () => {
  const calls = {
    audit: () => T0.audit({ actorId: "a", actorRole: "R", category: "FINANCE", action: EVIL, subject: EVIL, details: { x: EVIL } }),
    listAudit: () => T0.listAudit(5),
    listCategories: () => T0.listCategories(), findCategoryByName: () => T0.findCategoryByName(EVIL), getCategory: () => T0.getCategory(EVIL),
    insertCategory: () => T0.insertCategory({ id: "c", name: EVIL, description: EVIL, active: true, createdBy: "u" }),
    updateCategory: () => T0.updateCategory("c", { name: EVIL, description: EVIL, active: false }),
    listStructures: () => T0.listStructures({ sessionId: EVIL, termId: EVIL, active: true }), listStructuresNone: () => T0.listStructures({}),
    getStructure: () => T0.getStructure(EVIL), insertStructure: () => T0.insertStructure(struct),
    updateStructure: () => T0.updateStructure("f", { name: EVIL, amountKobo: 1, active: false, dueDate: null }),
    getStructureStudents: () => T0.getStructureStudents(EVIL), replaceStructureStudents: () => T0.replaceStructureStudents("f", [EVIL, "b"]),
    insertHistory: () => T0.insertHistory({ feeId: "f", by: "u", action: EVIL, snapshot: { a: EVIL } }), listHistory: () => T0.listHistory(EVIL),
    listInvoiceKeys: () => T0.listInvoiceKeys({ sessionId: EVIL, termId: EVIL }), listInvoiceFeeIds: () => T0.listInvoiceFeeIds({ sessionId: EVIL, termId: EVIL }),
    insertInvoice: () => T0.insertInvoice(inv), getInvoice: () => T0.getInvoice(EVIL), getInvoiceLocked: () => T0.getInvoice("i", { lock: true }),
    voidInvoice: () => T0.voidInvoice("i", "u", EVIL), insertItem: () => T0.insertItem({ id: "x", invoiceId: "i", feeId: "f", category: EVIL, description: EVIL, amountKobo: 1 }),
    listInvoiceItems: () => T0.listInvoiceItems(EVIL), invoiceTotals: () => T0.invoiceTotals(EVIL),
    listInvoiceTotals: () => T0.listInvoiceTotals({ sessionId: EVIL, termId: EVIL, classArmId: EVIL, studentId: EVIL }), listInvoiceTotalsNone: () => T0.listInvoiceTotals({}),
    insertAdjustment: () => T0.insertAdjustment({ id: "a", invoiceId: "i", kind: "DISCOUNT", amountKobo: 1, reason: EVIL, status: "PENDING", requestedBy: "u", decidedBy: null, decisionNote: null }),
    listPendingAdjustments: () => T0.listPendingAdjustments(),
    getAdjustment: () => T0.getAdjustment("a", { lock: true }), decideAdjustment: () => T0.decideAdjustment("a", { status: "APPROVED", by: "u", note: EVIL }), listAdjustments: () => T0.listAdjustments(EVIL),
    findPaymentByOp: () => T0.findPaymentByOp(EVIL), findPaymentByReference: () => T0.findPaymentByReference(EVIL), insertPayment: () => T0.insertPayment(pay),
    getPayment: () => T0.getPayment(EVIL), listPayments: () => T0.listPayments(EVIL), getReversal: () => T0.getReversal(EVIL),
    insertReversal: () => T0.insertReversal({ id: "r", paymentId: "p", reason: EVIL, reversedBy: "u", reversedByName: EVIL }),
    listPaymentsForReport: () => T0.listPaymentsForReport({ from: "2026-01-01", to: "2026-12-31" }),
  };
  const names = Object.keys(calls);
  for (const k of names) { seen.length = 0; await calls[k](); calls[k].q = seen.slice(); }

  t("Q1 every store method ran and produced at least one statement (" + names.length + " scenarios)", names.every((k) => calls[k].q.length >= 1));
  const badParams = [];
  names.forEach((k) => calls[k].q.forEach((q) => {
    const used = new Set((q.sql.match(/\$(\d+)/g) || []).map((s) => +s.slice(1)));
    const max = used.size ? Math.max.apply(null, Array.from(used)) : 0;
    if (!(used.size === q.params.length && max === q.params.length)) badParams.push(k + ": " + used.size + " placeholders vs " + q.params.length + " params");
  }));
  t("Q2 every statement uses exactly the parameters it is given (no unused / missing $n)", badParams.length === 0, badParams.join(" | "));
  t("Q3 hostile text never appears inside SQL text (all values are bound parameters)", names.every((k) => calls[k].q.every((q) => q.sql.indexOf("DROP TABLE") === -1 && q.sql.indexOf(EVIL) === -1)));
  t("Q4 row locks are requested exactly where the service asks (FOR UPDATE)", /FOR UPDATE/.test(calls.getInvoiceLocked.q[0].sql) && /FOR UPDATE/.test(calls.getAdjustment.q[0].sql) && !/FOR UPDATE/.test(calls.getInvoice.q[0].sql));
  t("Q5 dates are fetched as text (no timezone shifting): due_date, paid_on", /due_date::text/.test(calls.getInvoice.q[0].sql) && /paid_on::text/.test(calls.getPayment.q[0].sql) && /paid_on::text/.test(calls.listPaymentsForReport.q[0].sql));
  t("Q6 invoice and receipt numbers come from database sequences (never computed by the app)", /nextval\('invoice_no_seq'\)/.test(calls.insertInvoice.q[0].sql) && /nextval\('receipt_no_seq'\)/.test(calls.insertPayment.q[0].sql));
  t("Q7 balances are read from the derived view, never from a stored/typed balance", /invoice_balances/.test(calls.invoiceTotals.q[0].sql) && /invoice_balances/.test(calls.listInvoiceTotals.q[0].sql));
  const page = await makeT(rec([{ total: "125" }]), {}).listInvoiceTotalsPage({ sessionId: "s", termId: "t", status: "UNPAID", search: "Ali", limit: 25, offset: 50 });
  const pageQueries = seen.slice(-2);
  t("Q7b invoice list filters, counts and paginates in PostgreSQL before returning rows",
    page.total === 125 && page.limit === 25 && page.offset === 50 &&
    /COUNT\(\*\)/.test(pageQueries[0].sql) && /LIMIT \$4 OFFSET \$5/.test(pageQueries[1].sql) &&
    /lower\(i.student_name\)/.test(pageQueries[0].sql) && /b.paid_kobo = 0/.test(pageQueries[0].sql) &&
    pageQueries[1].params.slice(-2).join(",") === "25,50");
  t("Q8 NO statement anywhere updates or deletes payments, reversals, invoice items or fee history", names.every((k) => calls[k].q.every((q) => !/(UPDATE|DELETE\s+FROM)\s+(payments|payment_reversals|invoice_items|fee_structure_history|audit_events)\b/i.test(q.sql))));
  t("Q9 the structure update only sets the columns it is given", /SET name = \$2, amount_kobo = \$3, due_date = \$4, active = \$5, updated_at = NOW\(\)/.test(calls.updateStructure.q[0].sql.replace(/\s+/g, " ")), calls.updateStructure.q[0].sql);
  t("Q10 the status filter lists only live invoices when planning generation (void ones free the slot)", /void_at IS NULL/.test(calls.listInvoiceKeys.q[0].sql) && /void_at IS NULL/.test(calls.listInvoiceFeeIds.q[0].sql));
  t("Q11 no money is ever cast through floating point in SQL", names.every((k) => calls[k].q.every((q) => !/::(float|double|real|numeric|decimal)/i.test(q.sql))));

  // ---- error mapping
  const throwing = (code, constraint) => makeT(async () => { const e = new Error("pg"); e.code = code; e.constraint = constraint; throw e; }, {});
  const mapped = async (code, constraint, fn) => { try { await fn(throwing(code, constraint)); } catch (e) { return e instanceof FeesError ? e.code : "RAW:" + e.message; } return "NO-ERROR"; };
  t("Q12 unique violation on the reference index -> DUP_REFERENCE (409)", await mapped("23505", "ux_payments_reference", (x) => x.insertPayment(pay)) === "DUP_REFERENCE");
  t("Q13 ...on the client-op index -> DUP_OP; invoice slot -> DUP_INVOICE; item -> DUP_ITEM; category -> DUP_NAME; reversal -> ALREADY_REVERSED",
    await mapped("23505", "ux_payments_client_op", (x) => x.insertPayment(pay)) === "DUP_OP" && await mapped("23505", "ux_invoices_student_term", (x) => x.insertInvoice(inv)) === "DUP_INVOICE" &&
    await mapped("23505", "ux_invoice_items_fee", (x) => x.insertItem({ id: "i", invoiceId: "i", feeId: "f", category: "", description: "d", amountKobo: 1 })) === "DUP_ITEM" &&
    await mapped("23505", "ux_fee_categories_name", (x) => x.insertCategory({ id: "c", name: "n", description: "", active: true, createdBy: "u" })) === "DUP_NAME" &&
    await mapped("23505", "payment_reversals_payment_id_key", (x) => x.insertReversal({ id: "r", paymentId: "p", reason: "reason here", reversedBy: "u", reversedByName: "" })) === "ALREADY_REVERSED");
  t("Q14 any other database error passes through untouched (the handler turns it into a generic 500)", (await mapped("57014", "", (x) => x.insertPayment(pay))).indexOf("RAW:") === 0);

  // ---- mapping of what PostgreSQL returns
  const row = { id: "p1", receipt_no: "RCT-2026-000009", invoice_id: "i1", amount_kobo: "123456789012", method: "CASH", reference: null, paid_on: "2026-12-01", note: "", recorded_by: "u", recorded_by_name: "N", recorded_at: new Date("2026-12-01T09:00:00Z"), client_op_id: null };
  const p = await makeT(rec([row]), {}).getPayment("p1");
  t("Q15 BIGINT text from PostgreSQL becomes a real number; timestamps become ISO strings; dates stay text", p.amountKobo === 123456789012 && typeof p.amountKobo === "number" && p.recordedAt === "2026-12-01T09:00:00.000Z" && p.paidOn === "2026-12-01");
  const tot = await makeT(rec([{ items_kobo: "10000", adjustments_kobo: null, paid_kobo: "2500" }]), {}).invoiceTotals("i");
  t("Q16 totals: NULL sums read as zero, text as numbers", tot.itemsKobo === 10000 && tot.adjustmentsKobo === 0 && tot.paidKobo === 2500);
  const ov = await makeT(rec(), { refsOverride: async () => ({ marker: 1 }) }).refs();
  t("Q17 test-only refs override works and the real path reads school_state (read-only SELECT)", ov.marker === 1 && /SELECT state->'school'/.test((seen.length = 0, await T0.refs(), seen[0].sql)) && !/UPDATE|INSERT|DELETE/i.test(seen[0].sql));

  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error("HARNESS ERROR", e); process.exit(2); });
