/* Shared fees test-suite. Run by tests/fees.test.js (in-memory store, always) and
   tests/db/fees.pg.test.js (real PostgreSQL, only when TEST_DATABASE_URL is set).
   makeEnv() must return a FRESH, EMPTY environment: { svc, store, raw? }.  raw(sql, params) exists only on real databases. */
"use strict";
const { FeesError } = require("../../netlify/functions/_fees-service");

const NOW = new Date("2026-12-12T10:00:00Z");
const A = (id, role) => ({ id, role, name: role + " " + id });
const SA = A("sa", "SUPER_ADMIN"), AD = A("ad", "ADMIN"), AC = A("ac", "ACCOUNTANT"), AC2 = A("ac2", "ACCOUNTANT"), PR = A("pr", "PROPRIETOR"), PN = A("pn", "PRINCIPAL"), TC = A("tc", "TEACHER");
const NAIRA = (n) => n * 100;   // naira -> kobo

const refs = () => ({
  school: { name: "Ladybird Schools" },
  sessions: [{ id: "ses1", name: "2026/2027" }, { id: "ses0", name: "2025/2026" }],
  terms: [{ id: "t1", sessionId: "ses1", name: "First Term" }, { id: "t2", sessionId: "ses1", name: "Second Term" }, { id: "t0", sessionId: "ses0", name: "Third Term" }],
  classArms: [{ id: "jss1a", name: "JSS 1A" }, { id: "jss1b", name: "JSS 1B" }],
  students: [
    { id: "s1", name: "Aisha Bello", admissionNo: "LAD/26/0001", classArmId: "jss1a", status: "Active" },
    { id: "s2", name: "Musa Ibrahim", admissionNo: "LAD/26/0002", classArmId: "jss1a", status: "Active" },
    { id: "s3", name: "Ngozi Eze", admissionNo: "LAD/26/0003", classArmId: "jss1a", status: "Repeated" },
    { id: "s4", name: "Tunde Ade", admissionNo: "LAD/26/0004", classArmId: "jss1b", status: "Active" },
    { id: "s5", name: "Grace Obi", admissionNo: "LAD/26/0005", classArmId: "jss1a", status: "Graduated" },
    { id: "s6", name: "Kemi Ola", admissionNo: "LAD/26/0006", classArmId: "jss1a", status: "Inactive" },
  ],
});

module.exports = function runFeesSuite(label, makeEnv, opts) {
  opts = opts || {};
  const tests = [];
  const T = (name, fn, o) => tests.push({ name, fn, dbOnly: !!(o && o.dbOnly) });
  const ok = (c, m) => { if (!c) throw new Error(m || "assertion failed"); };
  const rejects = async (p, status, code) => {
    try { await p; } catch (e) {
      if (!(e instanceof FeesError)) throw new Error("expected a FeesError, got: " + (e && e.message));
      if (status && e.status !== status) throw new Error("expected HTTP " + status + " but got " + e.status + " (" + e.message + ")");
      if (code && e.code !== code) throw new Error("expected code " + code + " but got " + e.code);
      return e;
    }
    throw new Error("expected the call to be refused, but it succeeded");
  };

  /* ---- reusable setup ---- */
  async function base(env) {
    const { svc } = env;
    const cat = await svc.saveCategory(AC, { name: "School Fees" });
    const tuition = await svc.saveStructure(AC, { categoryId: cat.id, name: "Tuition", amountKobo: NAIRA(100000), scope: "ALL", sessionId: "ses1", termId: "t1", dueDate: "2026-12-20" });
    const lab = await svc.saveStructure(AC, { categoryId: cat.id, name: "JSS1A Laboratory", amountKobo: NAIRA(5000), scope: "CLASS", classArmId: "jss1a", sessionId: "ses1", termId: "t1" });
    return { cat, tuition, lab };
  }
  async function invoiced(env) {
    const b = await base(env);
    const g = await env.svc.generateInvoices(AC, { sessionId: "ses1", termId: "t1" });
    const list = (await env.svc.listInvoices(AC, { sessionId: "ses1", termId: "t1" })).invoices;
    const inv = (sid) => list.find((x) => x.studentId === sid);
    return Object.assign({ g, list, inv }, b);
  }
  const pay = (env, actor, invoiceId, amountNaira, extra) => env.svc.recordPayment(actor, Object.assign({ invoiceId, amountKobo: NAIRA(amountNaira), method: "CASH", paidOn: "2026-12-01" }, extra || {}));

  /* ================= categories & fee items ================= */
  T("C1 accountant creates the main 'School Fees' category; names are unique ignoring case/space", async (env) => {
    const c = await env.svc.saveCategory(AC, { name: "School Fees", description: "main" });
    ok(c.id && c.name === "School Fees");
    await rejects(env.svc.saveCategory(AC, { name: "  school fees " }), 409, "DUP_NAME");
    await rejects(env.svc.saveCategory(AC, { name: "   " }), 400);
  });
  T("C2 the school may add ANY extra category it wants (no hardcoded list)", async (env) => {
    for (const n of ["Registration", "Uniform", "Excursion 2027", "Extra Lessons"]) ok((await env.svc.saveCategory(AD, { name: n })).name === n);
    ok((await env.svc.listCategories(AC)).length === 4);
  });
  T("C3 only Super Admin, Administrator and Accountant may configure fees (principal, teacher, proprietor may not)", async (env) => {
    for (const a of [PN, TC, PR]) await rejects(env.svc.saveCategory(a, { name: "X" }), 403);
    for (const a of [SA, AD, AC]) ok((await env.svc.saveCategory(a, { name: "By " + a.role })).id);
  });
  T("C4 fee validation: amounts must be whole kobo, scope/session/term/class/students must be real", async (env) => {
    const { cat } = await base(env);
    const good = { categoryId: cat.id, name: "Bus", amountKobo: 1000, scope: "ALL", sessionId: "ses1" };
    for (const [patch, why] of [[{ amountKobo: -1 }, "negative"], [{ amountKobo: 10.5 }, "fractional kobo"], [{ amountKobo: "100" }, "text amount"], [{ amountKobo: NaN }, "NaN"], [{ amountKobo: 1e15 }, "absurd amount"],
      [{ name: " " }, "no name"], [{ scope: "EVERYONE" }, "bad scope"], [{ sessionId: "nope" }, "bad session"], [{ termId: "t0" }, "term of another session"],
      [{ scope: "CLASS" }, "class scope without class"], [{ scope: "CLASS", classArmId: "zzz" }, "unknown class"], [{ scope: "STUDENTS", studentIds: [] }, "no students"],
      [{ scope: "STUDENTS", studentIds: ["s1", "ghost"] }, "unknown student"], [{ dueDate: "2026-02-30" }, "impossible date"], [{ dueDate: "tomorrow" }, "bad date text"], [{ categoryId: "ghost" }, "unknown category"]]) {
      try { await env.svc.saveStructure(AC, Object.assign({}, good, patch)); } catch (e) { ok(e instanceof FeesError && e.status === 400, why + " should be a 400, got " + e.message); continue; }
      throw new Error("accepted invalid fee: " + why);
    }
    ok((await env.svc.saveStructure(AC, good)).amountKobo === 1000);
    ok((await env.svc.saveStructure(AC, Object.assign({}, good, { name: "Free item", amountKobo: 0 }))).amountKobo === 0);
  });
  T("C5 configuration history: every create / update / deactivate / activate is kept, and audited", async (env) => {
    const { tuition } = await base(env);
    await env.svc.saveStructure(AC, Object.assign({}, tuition, { id: tuition.id, categoryId: tuition.categoryId, amountKobo: NAIRA(120000) }));
    await env.svc.setStructureActive(AC, tuition.id, false);
    await env.svc.setStructureActive(AC, tuition.id, true);
    const h = await env.svc.structureHistory(AC, tuition.id);
    ok(h.map((x) => x.action).join() === "FEE_CREATED,FEE_UPDATED,FEE_DEACTIVATED,FEE_ACTIVATED", h.map((x) => x.action).join());
    ok(h[1].snapshot.amountKobo === NAIRA(120000) && h[0].snapshot.amountKobo === NAIRA(100000), "history keeps old and new amounts");
    const au = await env.store.read((t) => t.listAudit(50));
    ok(au.some((e) => e.action === "FEE_UPDATED" && e.actorId === "ac" && e.category === "FINANCE"), "audit has actor");
  });
  T("C6 a fee can target selected students (a group or one individual)", async (env) => {
    const { cat } = await base(env);
    const f = await env.svc.saveStructure(AC, { categoryId: cat.id, name: "Scholarship exam", amountKobo: NAIRA(2000), scope: "STUDENTS", studentIds: ["s1", "s4", "s1"], sessionId: "ses1", termId: "t1" });
    ok(f.studentIds.length === 2);
    ok((await env.svc.listStructures(AC, { sessionId: "ses1" })).find((x) => x.id === f.id).studentIds.length === 2);
  });

  /* ================= invoices ================= */
  T("I1 invoices are generated only for billable students (Active/Repeated) with the right fees", async (env) => {
    const x = await invoiced(env);
    ok(x.g.invoicesCreated === 4 && x.g.done === true, JSON.stringify(x.g));        // s1,s2,s3,s4 (not Graduated s5 / Inactive s6)
    ok(x.inv("s1").totalKobo === NAIRA(105000), "class 1A pays tuition + lab");
    ok(x.inv("s4").totalKobo === NAIRA(100000), "class 1B pays tuition only");
    ok(!x.inv("s5") && !x.inv("s6"), "no invoice for graduated / inactive");
    ok(x.inv("s1").status === "UNPAID" && x.inv("s1").balanceKobo === NAIRA(105000));
  });
  T("I2 generating again changes nothing (safe to repeat)", async (env) => {
    const x = await invoiced(env);
    const g2 = await env.svc.generateInvoices(AC, { sessionId: "ses1", termId: "t1" });
    ok(g2.invoicesCreated === 0 && g2.itemsAdded === 0 && g2.done, JSON.stringify(g2));
    ok((await env.svc.listInvoices(AC, {})).total === 4);
  });
  T("I3 a fee added later is added to existing invoices only (no duplicates, no second invoice)", async (env) => {
    const x = await invoiced(env);
    await env.svc.saveStructure(AC, { categoryId: x.cat.id, name: "Sports levy", amountKobo: NAIRA(3000), scope: "ALL", sessionId: "ses1", termId: "t1" });
    const g = await env.svc.generateInvoices(AC, { sessionId: "ses1", termId: "t1" });
    ok(g.invoicesCreated === 0 && g.itemsAdded === 4, JSON.stringify(g));
    const d = await env.svc.getInvoice(AC, x.inv("s1").id);
    ok(d.items.length === 3 && d.invoice.totalKobo === NAIRA(108000));
  });
  T("I4 term-specific, session-specific, inactive and selected-student fees apply exactly where they should", async (env) => {
    const x = await invoiced(env);
    const mk = (o) => env.svc.saveStructure(AC, Object.assign({ categoryId: x.cat.id, amountKobo: NAIRA(1000), scope: "ALL", sessionId: "ses1" }, o));
    await mk({ name: "Term2 only", termId: "t2" });
    await mk({ name: "Old session", sessionId: "ses0", termId: "t0" });
    const off = await mk({ name: "Switched off", termId: "t1" }); await env.svc.setStructureActive(AC, off.id, false);
    await mk({ name: "Only Tunde", termId: "t1", scope: "STUDENTS", studentIds: ["s4"], amountKobo: NAIRA(500) });
    await mk({ name: "Whole session", termId: null, amountKobo: NAIRA(200) });
    await env.svc.generateInvoices(AC, { sessionId: "ses1", termId: "t1" });
    const names = async (sid) => (await env.svc.getInvoice(AC, (await env.svc.listInvoices(AC, { studentId: sid })).invoices[0].id)).items.map((i) => i.description).sort().join("|");
    ok(await names("s1") === "JSS1A Laboratory|Tuition|Whole session", await names("s1"));
    ok(await names("s4") === "Only Tunde|Tuition|Whole session", await names("s4"));
  });
  T("I5 changing a fee's price later does NOT change invoices already issued", async (env) => {
    const x = await invoiced(env);
    await env.svc.saveStructure(AC, { id: x.tuition.id, categoryId: x.cat.id, name: "Tuition", amountKobo: NAIRA(999999), scope: "ALL", sessionId: "ses1", termId: "t1" });
    await env.svc.generateInvoices(AC, { sessionId: "ses1", termId: "t1" });
    ok((await env.svc.getInvoice(AC, x.inv("s4").id)).invoice.totalKobo === NAIRA(100000));
  });
  T("I6 big schools: generation runs in safe batches and finishes with no duplicates", async (env) => {
    await base(env);
    const r = refs(); // 4 billable students; batch of 3 -> two calls
    const g1 = await env.svc.generateInvoices(AC, { sessionId: "ses1", termId: "t1", batchSize: 3 });
    ok(g1.invoicesCreated === 3 && g1.done === false && g1.remaining === 1, JSON.stringify(g1));
    const g2 = await env.svc.generateInvoices(AC, { sessionId: "ses1", termId: "t1", batchSize: 3 });
    ok(g2.invoicesCreated === 1 && g2.done === true && g2.remaining === 0, JSON.stringify(g2));
    const nos = (await env.svc.listInvoices(AC, {})).invoices.map((i) => i.invoiceNo);
    ok(nos.length === 4 && new Set(nos).size === 4, "unique invoice numbers");
  });
  T("I7 generating for one class / one student only", async (env) => {
    await base(env);
    ok((await env.svc.generateInvoices(AC, { sessionId: "ses1", termId: "t1", classArmId: "jss1b" })).invoicesCreated === 1);
    ok((await env.svc.generateInvoices(AC, { sessionId: "ses1", termId: "t1", studentId: "s2" })).invoicesCreated === 1);
    ok((await env.svc.listInvoices(AC, {})).total === 2);
  });
  T("I8 invoice shows student snapshot (name, admission no., class, session, term) and the earliest deadline", async (env) => {
    const x = await invoiced(env); const i = x.inv("s1");
    ok(i.studentName === "Aisha Bello" && i.admissionNo === "LAD/26/0001" && i.classLabel === "JSS 1A" && i.sessionName === "2026/2027" && i.termName === "First Term" && i.dueDate === "2026-12-20");
    ok(/^INV-\d{4}-\d{6}$/.test(i.invoiceNo), i.invoiceNo);
  });
  T("I9 invoice list filters: class, status, search", async (env) => {
    const x = await invoiced(env);
    ok((await env.svc.listInvoices(AC, { classArmId: "jss1b" })).total === 1);
    ok((await env.svc.listInvoices(AC, { search: "musa" })).invoices[0].studentId === "s2");
    ok((await env.svc.listInvoices(AC, { search: "LAD/26/0004" })).total === 1);
    await pay(env, AC, x.inv("s4").id, 100000);
    ok((await env.svc.listInvoices(AC, { status: "PAID" })).total === 1 && (await env.svc.listInvoices(AC, { status: "UNPAID" })).total === 3);
  });
  T("I10 generating needs a valid session+term and an allowed role", async (env) => {
    await base(env);
    await rejects(env.svc.generateInvoices(AC, { sessionId: "nope", termId: "t1" }), 400);
    await rejects(env.svc.generateInvoices(AC, { sessionId: "ses1", termId: "t0" }), 400);
    await rejects(env.svc.generateInvoices(TC, { sessionId: "ses1", termId: "t1" }), 403);
    await rejects(env.svc.generateInvoices(PR, { sessionId: "ses1", termId: "t1" }), 403);
  });

  /* ================= payments ================= */
  T("P1 full payment: balance zero, status PAID, a receipt number is issued", async (env) => {
    const x = await invoiced(env);
    const r = await pay(env, AC, x.inv("s4").id, 100000);
    ok(r.payment.receiptNo.indexOf("RCT-") === 0 && r.balanceKobo === 0 && r.duplicate === false);
    ok((await env.svc.getInvoice(AC, x.inv("s4").id)).invoice.status === "PAID");
  });
  T("P2 installments: part payments move UNPAID -> PART_PAID -> PAID; receipts are distinct", async (env) => {
    const x = await invoiced(env); const id = x.inv("s1").id;
    const p1 = await pay(env, AC, id, 40000); ok(p1.balanceKobo === NAIRA(65000));
    ok((await env.svc.getInvoice(AC, id)).invoice.status === "PART_PAID");
    const p2 = await pay(env, AC, id, 30000, { method: "TRANSFER", reference: "TRF-001" });
    const p3 = await pay(env, AC, id, 35000, { method: "POS", reference: "POS-9" });
    ok(p3.balanceKobo === 0 && (await env.svc.getInvoice(AC, id)).invoice.status === "PAID");
    ok(new Set([p1, p2, p3].map((p) => p.payment.receiptNo)).size === 3);
  });
  T("P3 paying more than the balance is refused and nothing is recorded", async (env) => {
    const x = await invoiced(env); const id = x.inv("s4").id;
    await rejects(pay(env, AC, id, 100001), 422, "EXCEEDS_BALANCE");
    await pay(env, AC, id, 60000);
    await rejects(pay(env, AC, id, 40001), 422, "EXCEEDS_BALANCE");
    ok((await env.svc.getInvoice(AC, id)).payments.length === 1);
    ok((await pay(env, AC, id, 40000)).balanceKobo === 0);
    await rejects(pay(env, AC, id, 1), 422, "EXCEEDS_BALANCE");   // a settled invoice accepts nothing more
  });
  T("P4 a transaction reference can never be used twice (case/space-insensitive, even on another student)", async (env) => {
    const x = await invoiced(env);
    await pay(env, AC, x.inv("s1").id, 1000, { method: "TRANSFER", reference: "FBN-77821" });
    await rejects(pay(env, AC, x.inv("s1").id, 1000, { method: "TRANSFER", reference: "fbn-77821 " }), 409, "DUP_REFERENCE");
    await rejects(pay(env, AC, x.inv("s2").id, 1000, { method: "POS", reference: "FBN-77821" }), 409, "DUP_REFERENCE");
    await pay(env, AC, x.inv("s1").id, 1000);          // cash needs no reference...
    await pay(env, AC, x.inv("s1").id, 1000);          // ...and several cash payments are fine
    ok((await env.svc.getInvoice(AC, x.inv("s1").id)).payments.length === 3);
  });
  T("P5 bank transfer / POS need a reference; ONLY cash, transfer and POS exist (no online/card methods)", async (env) => {
    const x = await invoiced(env); const id = x.inv("s1").id;
    await rejects(pay(env, AC, id, 10, { method: "TRANSFER" }), 400);
    await rejects(pay(env, AC, id, 10, { method: "POS", reference: "   " }), 400);
    for (const m of ["ONLINE", "CARD", "PAYSTACK", "FLUTTERWAVE", "cash", "", null, undefined]) await rejects(pay(env, AC, id, 10, { method: m }), 400);
  });
  T("P6 amounts must be positive whole kobo", async (env) => {
    const x = await invoiced(env); const id = x.inv("s1").id;
    for (const a of [0, -100, 10.5, "500", NaN, Infinity, null, 1e15]) await rejects(env.svc.recordPayment(AC, { invoiceId: id, amountKobo: a, method: "CASH", paidOn: "2026-12-01" }), 400);
  });
  T("P7 payment dates: real dates only, not in the future, not absurdly old", async (env) => {
    const x = await invoiced(env); const id = x.inv("s1").id;
    for (const d of ["2027-01-15", "2026-13-01", "12/12/2026", "", null, "2026-02-30", "1990-01-01"]) await rejects(pay(env, AC, id, 10, { paidOn: d }), 400);
    ok((await pay(env, AC, id, 10, { paidOn: "2026-12-12" })).payment.paidOn === "2026-12-12");
  });
  T("P8 a retried submission (same opId) records ONE payment, and reusing an opId for different money is refused", async (env) => {
    const x = await invoiced(env); const id = x.inv("s1").id;
    const a = await pay(env, AC, id, 5000, { opId: "op-123" });
    const b = await pay(env, AC, id, 5000, { opId: "op-123" });
    ok(a.duplicate === false && b.duplicate === true && a.payment.id === b.payment.id && a.payment.receiptNo === b.payment.receiptNo);
    ok((await env.svc.getInvoice(AC, id)).payments.length === 1);
    await rejects(pay(env, AC, id, 6000, { opId: "op-123" }), 409, "OP_REUSED");
  });
  T("P9 two people paying at the same instant cannot overpay: exactly one succeeds", async (env) => {
    const x = await invoiced(env); const id = x.inv("s4").id;     // balance 100,000
    const rs = await Promise.allSettled([pay(env, AC, id, 60000), pay(env, AC2, id, 60000)]);
    ok(rs.filter((r) => r.status === "fulfilled").length === 1, rs.map((r) => r.status).join());
    const d = await env.svc.getInvoice(AC, id);
    ok(d.invoice.paidKobo === NAIRA(60000) && d.invoice.balanceKobo === NAIRA(40000));
  });
  T("P10 two people using the same reference at the same instant: exactly one succeeds", async (env) => {
    const x = await invoiced(env);
    const rs = await Promise.allSettled([pay(env, AC, x.inv("s1").id, 1000, { method: "TRANSFER", reference: "RACE-1" }), pay(env, AC2, x.inv("s2").id, 1000, { method: "TRANSFER", reference: "RACE-1" })]);
    ok(rs.filter((r) => r.status === "fulfilled").length === 1, rs.map((r) => r.status).join());
  });
  T("P11 only Accountant and Super Admin may record payments", async (env) => {
    const x = await invoiced(env); const id = x.inv("s4").id;
    for (const a of [AD, PR, PN, TC]) await rejects(pay(env, a, id, 10), 403);
    ok((await pay(env, SA, id, 10)).payment.recordedBy === "sa");
    ok((await pay(env, AC, id, 10)).payment.recordedByName === "ACCOUNTANT ac", "records who recorded it");
  });
  T("P12 a payment against an unknown invoice is a clean 404", async (env) => { await rejects(pay(env, AC, "ghost", 10), 404); });
  T("P13 the store itself also refuses a duplicate reference (backstop if two app instances race)", async (env) => {
    const x = await invoiced(env);
    await pay(env, AC, x.inv("s1").id, 100, { method: "TRANSFER", reference: "DUP-X" });
    await rejects(env.store.tx((t) => t.insertPayment({ id: "pay_manual", invoiceId: x.inv("s2").id, amountKobo: 100, method: "TRANSFER", reference: "dup-x", paidOn: "2026-12-01", note: "", recordedBy: "ac", recordedByName: "", clientOpId: null })), 409, "DUP_REFERENCE");
  });

  /* ================= reversals ================= */
  T("V1 reversing a payment restores the balance; the payment is NOT deleted; reason is required", async (env) => {
    const x = await invoiced(env); const id = x.inv("s4").id;
    const p = await pay(env, AC, id, 100000, { method: "TRANSFER", reference: "WRONG-1" });
    await rejects(env.svc.reversePayment(AC, { paymentId: p.payment.id, reason: "  " }), 400);
    await rejects(env.svc.reversePayment(AC, { paymentId: p.payment.id, reason: "oops" }), 400);
    await env.svc.reversePayment(AC, { paymentId: p.payment.id, reason: "Entered against the wrong student" });
    const d = await env.svc.getInvoice(AC, id);
    ok(d.invoice.balanceKobo === NAIRA(100000) && d.invoice.status === "UNPAID", "balance restored");
    ok(d.payments.length === 1 && d.payments[0].reversal && /wrong student/.test(d.payments[0].reversal.reason), "payment still listed, marked reversed");
  });
  T("V2 a payment can only be reversed once; unknown payment is 404", async (env) => {
    const x = await invoiced(env); const p = await pay(env, AC, x.inv("s4").id, 500);
    await env.svc.reversePayment(AC, { paymentId: p.payment.id, reason: "duplicate entry" });
    await rejects(env.svc.reversePayment(AC, { paymentId: p.payment.id, reason: "again please" }), 409, "ALREADY_REVERSED");
    await rejects(env.svc.reversePayment(AC, { paymentId: "ghost", reason: "does not exist" }), 404);
  });
  T("V3 only Accountant and Super Admin may reverse", async (env) => {
    const x = await invoiced(env); const p = await pay(env, AC, x.inv("s4").id, 500);
    for (const a of [AD, PR, PN, TC]) await rejects(env.svc.reversePayment(a, { paymentId: p.payment.id, reason: "not allowed" }), 403);
    ok((await env.svc.reversePayment(SA, { paymentId: p.payment.id, reason: "super admin correction" })).reversal.reversedBy === "sa");
  });
  T("V4 a reversed payment's reference stays used (it cannot be recycled to hide a mistake)", async (env) => {
    const x = await invoiced(env);
    const p = await pay(env, AC, x.inv("s1").id, 500, { method: "TRANSFER", reference: "KEEP-1" });
    await env.svc.reversePayment(AC, { paymentId: p.payment.id, reason: "entered twice" });
    await rejects(pay(env, AC, x.inv("s1").id, 500, { method: "TRANSFER", reference: "KEEP-1" }), 409, "DUP_REFERENCE");
  });

  /* ================= discounts / scholarships / waivers ================= */
  T("A1 accountant requests -> PENDING (no effect); administrator approves -> balance drops; approval history kept", async (env) => {
    const x = await invoiced(env); const id = x.inv("s1").id;
    const a = await env.svc.requestAdjustment(AC, { invoiceId: id, kind: "SCHOLARSHIP", amountKobo: NAIRA(20000), reason: "Merit scholarship" });
    ok(a.status === "PENDING" && (await env.svc.getInvoice(AC, id)).invoice.balanceKobo === NAIRA(105000), "pending changes nothing");
    await env.svc.decideAdjustment(AD, { adjustmentId: a.id, approve: true, note: "Approved by head" });
    const d = await env.svc.getInvoice(AC, id);
    ok(d.invoice.balanceKobo === NAIRA(85000) && d.invoice.adjustmentsKobo === NAIRA(20000));
    ok(d.adjustments[0].status === "APPROVED" && d.adjustments[0].decidedBy === "ad" && d.adjustments[0].requestedBy === "ac" && d.adjustments[0].decisionNote === "Approved by head");
  });
  T("A2 rejecting leaves the balance alone; a decision cannot be made twice", async (env) => {
    const x = await invoiced(env); const id = x.inv("s1").id;
    const a = await env.svc.requestAdjustment(AC, { invoiceId: id, kind: "DISCOUNT", amountKobo: 1000, reason: "sibling discount" });
    await env.svc.decideAdjustment(AD, { adjustmentId: a.id, approve: false, note: "No" });
    ok((await env.svc.getInvoice(AC, id)).invoice.balanceKobo === NAIRA(105000));
    await rejects(env.svc.decideAdjustment(SA, { adjustmentId: a.id, approve: true }), 409, "ALREADY_DECIDED");
  });
  T("A7 the approvals work-list shows pending requests with student and invoice, and empties as they are decided", async (env) => {
    const x = await invoiced(env);
    const a = await env.svc.requestAdjustment(AC, { invoiceId: x.inv("s1").id, kind: "SCHOLARSHIP", amountKobo: 1000, reason: "needs approval" });
    await env.svc.requestAdjustment(SA, { invoiceId: x.inv("s2").id, kind: "WAIVER", amountKobo: 1000, reason: "auto approved" });   // not pending
    const w = await env.svc.pendingAdjustments(AD);
    ok(w.length === 1 && w[0].id === a.id && w[0].studentName === "Aisha Bello" && /^INV-/.test(w[0].invoiceNo) && w[0].kind === "SCHOLARSHIP" && w[0].classLabel === "JSS 1A", JSON.stringify(w));
    await env.svc.decideAdjustment(AD, { adjustmentId: a.id, approve: false });
    ok((await env.svc.pendingAdjustments(AD)).length === 0);
    await rejects(env.svc.pendingAdjustments(TC), 403);
  });
  T("A3 the Super Admin's own request is approved on the spot (and recorded as such)", async (env) => {
    const x = await invoiced(env); const id = x.inv("s1").id;
    const a = await env.svc.requestAdjustment(SA, { invoiceId: id, kind: "WAIVER", amountKobo: NAIRA(5000), reason: "Staff child waiver" });
    ok(a.status === "APPROVED" && (await env.svc.getInvoice(AC, id)).invoice.balanceKobo === NAIRA(100000));
  });
  T("A4 a full waiver settles the invoice (status PAID); amounts beyond the balance are refused", async (env) => {
    const x = await invoiced(env); const id = x.inv("s4").id;
    await rejects(env.svc.requestAdjustment(SA, { invoiceId: id, kind: "WAIVER", amountKobo: NAIRA(100001), reason: "too much" }), 422, "EXCEEDS_BALANCE");
    await env.svc.requestAdjustment(SA, { invoiceId: id, kind: "WAIVER", amountKobo: NAIRA(100000), reason: "Full waiver - orphan" });
    const d = await env.svc.getInvoice(AC, id); ok(d.invoice.balanceKobo === 0 && d.invoice.status === "PAID");
  });
  T("A5 approving can never push an invoice below what is already paid", async (env) => {
    const x = await invoiced(env); const id = x.inv("s4").id;
    const a = await env.svc.requestAdjustment(AC, { invoiceId: id, kind: "DISCOUNT", amountKobo: NAIRA(60000), reason: "bursary request" });
    await pay(env, AC, id, 70000);                                           // balance now 30,000 < 60,000
    await rejects(env.svc.decideAdjustment(AD, { adjustmentId: a.id, approve: true }), 422, "EXCEEDS_BALANCE");
    ok((await env.svc.getInvoice(AC, id)).adjustments[0].status === "PENDING");
  });
  T("A6 adjustment rules: valid kind, positive whole kobo, reason; roles", async (env) => {
    const x = await invoiced(env); const id = x.inv("s1").id;
    const mk = (o) => env.svc.requestAdjustment(AC, Object.assign({ invoiceId: id, kind: "DISCOUNT", amountKobo: 1000, reason: "valid reason" }, o));
    for (const o of [{ kind: "BRIBE" }, { amountKobo: 0 }, { amountKobo: -5 }, { amountKobo: 1.5 }, { reason: "no" }]) await rejects(mk(o), 400);
    await rejects(env.svc.requestAdjustment(AD, { invoiceId: id, kind: "DISCOUNT", amountKobo: 10, reason: "valid reason" }), 403);   // administrators approve, they do not request
    const a = await mk({});
    await rejects(env.svc.decideAdjustment(AC, { adjustmentId: a.id, approve: true }), 403);
    await rejects(env.svc.decideAdjustment(TC, { adjustmentId: a.id, approve: true }), 403);
  });

  T("X2 Admin and Accountant can bulk-void all invoices or one class; paid invoices are skipped and audit is retained", async (env) => {
    const x = await invoiced(env);
    await pay(env, AC, x.inv("s1").id, 1000);
    await rejects(env.svc.bulkVoidInvoices(PR, {sessionId:"ses1",termId:"t1",reason:"bulk cleanup"}), 403);
    await rejects(env.svc.bulkVoidInvoices(AC, {sessionId:"ses1",termId:"t1",classArmId:"jss1a",reason:"no"}), 400);
    const result = await env.svc.bulkVoidInvoices(AC, {sessionId:"ses1",termId:"t1",classArmId:"jss1a",reason:"duplicate class invoices"});
    ok(result.voided===2 && result.skippedPaid===1 && result.skippedVoid===0 && result.total===3,JSON.stringify(result));
    const remaining = await env.svc.listInvoices(AC,{sessionId:"ses1",termId:"t1"});
    ok(remaining.invoices.find(i=>i.studentId==="s1").status==="PART_PAID","paid invoice was not voided");
    ok(remaining.invoices.filter(i=>i.classLabel==="JSS 1A"&&i.status==="VOID").length===2,"selected class invoices were voided");
    ok(remaining.invoices.find(i=>i.studentId==="s4").status==="UNPAID","other classes were untouched");
    const audit=await env.store.read(t=>t.listAudit(50));
    ok(audit.some(e=>e.action==="INVOICES_BULK_VOIDED"&&e.actorId==="ac"),"bulk action audit entry exists");
  });
  /* ================= void ================= */
  T("X1 only the Super Admin may void; not with live payments; reason required; a corrected invoice can follow", async (env) => {
    const x = await invoiced(env); const id = x.inv("s4").id;
    await rejects(env.svc.voidInvoice(AC, { invoiceId: id, reason: "wrong class" }), 403);
    await rejects(env.svc.voidInvoice(SA, { invoiceId: id, reason: "no" }), 400);
    const p = await pay(env, AC, id, 100);
    await rejects(env.svc.voidInvoice(SA, { invoiceId: id, reason: "wrong class" }), 409, "HAS_PAYMENTS");
    await env.svc.reversePayment(AC, { paymentId: p.payment.id, reason: "entered in error" });
    await env.svc.voidInvoice(SA, { invoiceId: id, reason: "wrong class" });
    await rejects(pay(env, AC, id, 100), 409);                                                       // void invoice takes no payments
    ok((await env.svc.getInvoice(AC, id)).invoice.status === "VOID");
    const g = await env.svc.generateInvoices(AC, { sessionId: "ses1", termId: "t1" });                // re-issue
    ok(g.invoicesCreated === 1, JSON.stringify(g));
  });

  /* ================= receipts ================= */
  T("R1 receipt: student, items, amount, method, reference, date, receipt no., and outstanding balance AFTER that payment", async (env) => {
    const x = await invoiced(env); const id = x.inv("s1").id;
    const p1 = await pay(env, AC, id, 40000, { method: "TRANSFER", reference: "GTB-1", paidOn: "2026-12-02" });
    const p2 = await pay(env, AC, id, 5000, { paidOn: "2026-12-03" });
    const r1 = await env.svc.getReceipt(AC, p1.payment.id), r2 = await env.svc.getReceipt(AC, p2.payment.id);
    ok(r1.payment.reference === "GTB-1" && r1.payment.method === "TRANSFER" && r1.invoice.studentName === "Aisha Bello" && r1.items.length === 2);
    ok(r1.balanceAfterKobo === NAIRA(65000) && r2.balanceAfterKobo === NAIRA(60000) && r2.currentBalanceKobo === NAIRA(60000), "balance after each installment");
    ok(r1.payment.reversal === null);
  });
  T("R2 a reversed payment's receipt says so", async (env) => {
    const x = await invoiced(env); const p = await pay(env, AC, x.inv("s4").id, 500);
    await env.svc.reversePayment(AC, { paymentId: p.payment.id, reason: "recorded twice" });
    ok((await env.svc.getReceipt(AC, p.payment.id)).payment.reversal.reason === "recorded twice");
  });
  T("R3 receipts/invoices are for Super Admin, Administrator and Accountant only (proprietor sees reports, not individual receipts)", async (env) => {
    const x = await invoiced(env); const p = await pay(env, AC, x.inv("s4").id, 500);
    for (const a of [PR, PN, TC]) { await rejects(env.svc.getReceipt(a, p.payment.id), 403); await rejects(env.svc.listInvoices(a, {}), 403); await rejects(env.svc.getInvoice(a, x.inv("s4").id), 403); }
    for (const a of [SA, AD, AC]) ok((await env.svc.getReceipt(a, p.payment.id)).payment.id === p.payment.id);
  });

  /* ================= reports ================= */
  async function reportWorld(env) {
    const x = await invoiced(env);
    await pay(env, AC, x.inv("s1").id, 50000, { paidOn: "2026-12-01" });                                        // Tue 1 Dec  cash
    await pay(env, AC, x.inv("s2").id, 20000, { paidOn: "2026-12-01", method: "TRANSFER", reference: "R-1" }); // Tue 1 Dec  transfer
    await pay(env, AC, x.inv("s2").id, 10000, { paidOn: "2026-12-03", method: "POS", reference: "R-2" });      // Thu 3 Dec  POS
    await pay(env, AC, x.inv("s4").id, 100000, { paidOn: "2026-12-10" });                                      // Thu 10 Dec cash
    const wrong = await pay(env, AC, x.inv("s3").id, 9000, { paidOn: "2026-12-04" });                          // reversed below
    await env.svc.reversePayment(AC, { paymentId: wrong.payment.id, reason: "wrong student" });
    return x;
  }
  T("RP1 collections: daily / weekly / monthly / yearly / termly, with method split; reversed money excluded", async (env) => {
    await reportWorld(env);
    const q = (g) => env.svc.reports(AC, { type: "collections", groupBy: g, from: "2026-01-01", to: "2026-12-31" });
    const day = await q("day");
    ok(day.rows.length === 3 && day.rows[0].key === "2026-12-01" && day.rows[0].totalKobo === NAIRA(70000) && day.rows[0].byMethod.CASH === NAIRA(50000) && day.rows[0].byMethod.TRANSFER === NAIRA(20000), JSON.stringify(day.rows));
    ok(day.totalKobo === NAIRA(180000) && day.reversedKobo === NAIRA(9000), "total excludes the reversed 9,000");
    const week = await q("week"); ok(week.rows.map((r) => r.key + ":" + r.totalKobo / 100).join() === "2026-11-30:80000,2026-12-07:100000", week.rows.map((r) => r.key).join());
    const month = await q("month"); ok(month.rows.length === 1 && month.rows[0].key === "2026-12" && month.rows[0].count === 4);
    const year = await q("year"); ok(year.rows[0].key === "2026" && year.rows[0].totalKobo === NAIRA(180000));
    const term = await q("term"); ok(term.rows[0].key === "2026/2027 - First Term" && term.rows[0].totalKobo === NAIRA(180000));
  });
  T("RP2 collections respect the date range; bad ranges are refused", async (env) => {
    await reportWorld(env);
    const r = await env.svc.reports(AC, { type: "collections", groupBy: "day", from: "2026-12-02", to: "2026-12-09" });
    ok(r.totalKobo === NAIRA(10000) && r.rows.length === 1);
    await rejects(env.svc.reports(AC, { type: "collections", from: "2026-12-09", to: "2026-12-02" }), 400);
    await rejects(env.svc.reports(AC, { type: "collections", from: "soon", to: "later" }), 400);
    await rejects(env.svc.reports(AC, { type: "nonsense" }), 400);
  });
  T("RP3 payment-method summary", async (env) => {
    await reportWorld(env);
    const m = await env.svc.reports(AC, { type: "methods", from: "2026-12-01", to: "2026-12-31" });
    const by = {}; m.rows.forEach((r) => { by[r.method] = r; });
    ok(by.CASH.totalKobo === NAIRA(150000) && by.CASH.count === 2 && by.TRANSFER.totalKobo === NAIRA(20000) && by.POS.totalKobo === NAIRA(10000) && m.totalKobo === NAIRA(180000) && m.reversedKobo === NAIRA(9000));
  });
  T("RP4 outstanding balances and the student debtor list (biggest debt first; settled students absent)", async (env) => {
    await reportWorld(env);
    const o = await env.svc.reports(AC, { type: "outstanding", sessionId: "ses1", termId: "t1" });
    ok(o.rows.length === 3 && o.rows[0].balanceKobo >= o.rows[1].balanceKobo && !o.rows.some((r) => r.studentId === "s4"), "Tunde paid in full");
    ok(o.totalKobo === NAIRA(55000 + 75000 + 105000), "s1 owes 55,000; s2 owes 75,000; s3 owes 105,000 (reversed payment restored)");
    const d = await env.svc.reports(AC, { type: "debtors", sessionId: "ses1" });
    ok(d.rows[0].studentId === "s3" && d.rows[0].balanceKobo === NAIRA(105000) && d.totalKobo === o.totalKobo);
  });
  T("RP5 a student owing in two terms appears ONCE in the debtor report with the combined debt", async (env) => {
    const x = await invoiced(env);
    await env.svc.saveStructure(AC, { categoryId: x.cat.id, name: "T2 tuition", amountKobo: NAIRA(50000), scope: "ALL", sessionId: "ses1", termId: "t2" });
    await env.svc.generateInvoices(AC, { sessionId: "ses1", termId: "t2" });
    const d = await env.svc.reports(AC, { type: "debtors", sessionId: "ses1" });
    const s4 = d.rows.find((r) => r.studentId === "s4");
    ok(d.rows.length === 4 && s4.invoices === 2 && s4.balanceKobo === NAIRA(150000), JSON.stringify(s4));
  });
  T("RP6 class summary: billed = collected + outstanding", async (env) => {
    await reportWorld(env);
    const c = await env.svc.reports(AC, { type: "class", sessionId: "ses1", termId: "t1" });
    ok(c.billedKobo === c.collectedKobo + c.outstandingKobo && c.collectedKobo === NAIRA(180000) && c.rows.map((r) => r.classLabel).join() === "JSS 1A,JSS 1B", JSON.stringify(c));
  });
  T("RP7 dashboard summary uses real records (voided invoices excluded)", async (env) => {
    await reportWorld(env);
    const s = await env.svc.summary(AC, { sessionId: "ses1", termId: "t1" });
    ok(s.invoices === 4 && s.collectedKobo === NAIRA(180000) && s.billedKobo === NAIRA(105000 * 3 + 100000) && s.outstandingKobo === s.billedKobo - s.collectedKobo && s.studentsOwing === 3, JSON.stringify(s));
  });
  T("RP8 report access: Proprietor may read reports; teacher / principal may not", async (env) => {
    await reportWorld(env);
    ok((await env.svc.reports(PR, { type: "methods", from: "2026-12-01", to: "2026-12-31" })).totalKobo === NAIRA(180000));
    ok((await env.svc.summary(PR, {})).invoices === 4);
    for (const a of [TC, PN]) { await rejects(env.svc.reports(a, { type: "outstanding" }), 403); await rejects(env.svc.summary(a, {}), 403); }
  });

  /* ================= audit & immutability ================= */
  T("U1 every financial action leaves an audit record naming who did it", async (env) => {
    const x = await invoiced(env);
    const p = await pay(env, AC, x.inv("s1").id, 100, { method: "TRANSFER", reference: "AUD-1" });
    await env.svc.reversePayment(SA, { paymentId: p.payment.id, reason: "audit test reversal" });
    const a = await env.svc.requestAdjustment(AC, { invoiceId: x.inv("s2").id, kind: "DISCOUNT", amountKobo: 100, reason: "audit test adj" });
    await env.svc.decideAdjustment(AD, { adjustmentId: a.id, approve: true });
    const log = await env.store.read((t) => t.listAudit(200));
    const has = (act, who) => log.some((e) => e.action === act && e.actorId === who && e.category === "FINANCE");
    ok(has("INVOICES_GENERATED", "ac") && has("PAYMENT_RECORDED", "ac") && has("PAYMENT_REVERSED", "sa") && has("ADJUSTMENT_REQUESTED", "ac") && has("ADJUSTMENT_APPROVED", "ad"), log.map((e) => e.action + "/" + e.actorId).join());
    const rec = log.find((e) => e.action === "PAYMENT_RECORDED");
    ok(/^RCT-/.test((rec.details || {}).receiptNo) && (rec.details || {}).amountKobo === NAIRA(100), "payment audit carries receipt no. and amount");
  });
  T("U2 a refused action (e.g. overpayment) writes nothing: no payment, no audit entry", async (env) => {
    const x = await invoiced(env); const id = x.inv("s4").id;
    const before = (await env.store.read((t) => t.listAudit(500))).length;
    await rejects(pay(env, AC, id, 999999), 422);
    ok((await env.store.read((t) => t.listAudit(500))).length === before && (await env.svc.getInvoice(AC, id)).payments.length === 0);
  });
  T("D1 [database] payments, reversals, fee history and invoice items can never be altered or deleted at the database level", async (env) => {
    const x = await invoiced(env); const id = x.inv("s1").id;
    const p = await pay(env, AC, id, 1000);
    await env.svc.reversePayment(AC, { paymentId: p.payment.id, reason: "immutability test" });
    await env.svc.requestAdjustment(AC, { invoiceId: x.inv("s2").id, kind: "DISCOUNT", amountKobo: 100, reason: "immutability test" });   // so the DELETE below has a row to refuse
    const must = async (sql, params) => { try { await env.raw(sql, params); } catch (e) { return /append-only|never be deleted/.test(e.message); } return false; };
    ok(await must("UPDATE payments SET amount_kobo = 1 WHERE id = $1", [p.payment.id]), "UPDATE payments");
    ok(await must("DELETE FROM payments WHERE id = $1", [p.payment.id]), "DELETE payments");
    ok(await must("UPDATE payment_reversals SET reason = 'edited reason' WHERE payment_id = $1", [p.payment.id]), "UPDATE reversals");
    ok(await must("DELETE FROM payment_reversals WHERE payment_id = $1", [p.payment.id]), "DELETE reversals");
    ok(await must("UPDATE invoice_items SET amount_kobo = 1", []), "UPDATE invoice_items");
    ok(await must("DELETE FROM invoice_items", []), "DELETE invoice_items");
    ok(await must("UPDATE fee_structure_history SET action = 'x'", []), "UPDATE history");
    ok(await must("DELETE FROM invoices WHERE id = $1", [id]), "DELETE invoices");
    ok(await must("DELETE FROM adjustments", []), "DELETE adjustments");
    ok(await must("UPDATE audit_events SET action = 'x'", []), "UPDATE audit_events");
    ok(await must("DELETE FROM audit_events", []), "DELETE audit_events");
  }, { dbOnly: true });
  T("D2 [database] CHECK constraints reject impossible rows even if the application is bypassed", async (env) => {
    const x = await invoiced(env); const id = x.inv("s1").id;
    const bad = async (sql, params) => { try { await env.raw(sql, params); } catch (e) { return true; } return false; };
    ok(await bad("INSERT INTO payments (id, receipt_no, invoice_id, amount_kobo, method, reference, paid_on, recorded_by) VALUES ('p_neg','RCT-X-1',$1,-5,'CASH',NULL,'2026-12-01','x')", [id]), "negative amount");
    ok(await bad("INSERT INTO payments (id, receipt_no, invoice_id, amount_kobo, method, reference, paid_on, recorded_by) VALUES ('p_card','RCT-X-2',$1,5,'CARD',NULL,'2026-12-01','x')", [id]), "card method");
    ok(await bad("INSERT INTO payments (id, receipt_no, invoice_id, amount_kobo, method, reference, paid_on, recorded_by) VALUES ('p_noref','RCT-X-3',$1,5,'TRANSFER',NULL,'2026-12-01','x')", [id]), "transfer without reference");
    ok(await bad("INSERT INTO payment_reversals (id, payment_id, reason, reversed_by) VALUES ('r1','ghost','long enough reason','x')", []), "reversal of a payment that does not exist");
  }, { dbOnly: true });

  /* ================= runner ================= */
  return async function run() {
    let pass = 0, fail = 0, skipped = 0;
    for (const t of tests) {
      if (t.dbOnly && !opts.hasRawSql) { skipped++; console.log("SKIP " + t.name + "  (needs a real database - not executed here)"); continue; }
      let env;
      try { env = await makeEnv(); await t.fn(env); pass++; console.log("PASS " + t.name); }
      catch (e) { fail++; console.log("FAIL " + t.name + "  -> " + (e && e.message)); if (process.env.FEES_TRACE) console.log(e && e.stack); }
      finally { if (env && env.cleanup) await env.cleanup(); }
    }
    console.log("\n[" + label + "] " + pass + " passed, " + fail + " failed" + (skipped ? ", " + skipped + " not executed (database-only)" : ""));
    return { pass, fail, skipped };
  };
};

module.exports.refs = refs;
module.exports.NOW = NOW;
