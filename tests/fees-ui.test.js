/* Slice 3 - the Fees SCREENS (real app.js in a vm) talking to the REAL /fees handler (in-memory store). Fake DOM. */
const fs = require("fs"), vm = require("vm"), path = require("path"), Module = require("module");
const R = path.join(__dirname, "..");
const { createMemoryStore } = require("./helpers/fees-memory-store");
let CUR = null, store = null;
const ACC = { id: "ac", role: "ACCOUNTANT", name: "Bursar Ade" }, ADM = { id: "ad", role: "ADMIN", name: "Admin Ola" }, SUP = { id: "sa", role: "SUPER_ADMIN", name: "Boss" }, PRO = { id: "pr", role: "PROPRIETOR", name: "Owner" };
{ const o = Module._load; Module._load = function (rq, ...a) {
  if (rq === "./_auth") return { getAuthedUserLight: async () => (CUR ? { userId: CUR.id, user: Object.assign({}, CUR) } : null) };
  if (rq === "./_fees-store-pg") return { createPgStore: () => ({ read: (fn) => store.read(fn), tx: (fn) => store.tx(fn) }) };
  if (rq === "./_db" || rq === "@neondatabase/serverless" || rq === "bcryptjs") return { query: async () => ({ rows: [] }), Pool: class {} };
  return o.call(this, rq, ...a); }; }
const { handler } = require(R + "/netlify/functions/fees.js");
let pass = 0, fail = 0; const t = (n, c, x) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c || !x ? "" : "  -> " + String(x).slice(0, 300))); };

const net = { down: false, calls: [] };
const ctx = { console, Date, JSON, Promise, Object, Array, Math, Set, String, Number, Error, RegExp, parseInt, parseFloat, isNaN, isFinite, URL, setImmediate,
  document: { getElementById: () => null, querySelectorAll: () => [], addEventListener() {}, createElement: () => ({ style: {} }), body: { appendChild() {} } },
  localStorage: { setItem() {}, getItem() { return null; }, removeItem() {} }, navigator: { onLine: true }, window: { addEventListener() {}, confirm: () => true }, alert() {},
  setTimeout: (f) => { return 0; }, clearTimeout() {}, setInterval() { return 1; }, clearInterval() {},
  fetch: async (url, opts) => {
    opts = opts || {}; const u = new URL("http://school.example.com" + url); const q = {}; u.searchParams.forEach((v, k) => { q[k] = v; });
    net.calls.push({ method: opts.method || "GET", path: u.pathname, q, body: opts.body ? JSON.parse(opts.body) : null });
    if (net.down) throw new Error("offline");
    const r = await handler({ httpMethod: opts.method || "GET", headers: { cookie: "ladybird_session=x", host: "school.example.com", origin: "http://school.example.com" }, queryStringParameters: q, body: opts.body });
    return { ok: r.statusCode < 400, status: r.statusCode, json: async () => JSON.parse(r.body) };
  } };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(R + "/app.js", "utf8"), ctx); vm.runInContext(fs.readFileSync(R + "/tests/helpers/class-world.js", "utf8"), ctx);
const run = (c) => vm.runInContext(c, ctx);
const tick = async (n) => { for (let i = 0; i < (n || 8); i++) await new Promise((r) => setImmediate(r)); };

run('__buildClass("Junior Secondary", 6, {})');
run('state.students[0].name = "<img src=x onerror=alert(1)>"; state.students[0].status = "Active";');
const S = JSON.parse(run("JSON.stringify({students:state.students.map(function(s){return {id:s.id,name:s.name,admissionNo:s.admissionNo,classArmId:s.classArmId,status:s.status}}), classArms:state.classArms.map(function(c){return {id:c.id,name:c.name}}), sessions:state.sessions.map(function(s){return {id:s.id,name:s.name}}), terms:state.terms.map(function(x){return {id:x.id,name:x.name,sessionId:x.sessionId}}), school:state.school, sid:state.currentSessionId, tid:state.currentTermId})"));
store = createMemoryStore({ school: S.school, students: S.students, classArms: S.classArms, sessions: S.sessions, terms: S.terms }, {});

/* fake DOM + capture */
ctx.__els = {}; ctx.__modal = null; ctx.__toasts = []; ctx.__printed = null;
run('el = function(id){ return __els[id] || null; }; openModal = function(h){ __modal = h; }; closeModal = function(){ __modal = null; }; toast = function(m,k){ __toasts.push([m,k]); }; renderApp = function(){}; ' +
    'feesPrint = function(h){ __printed = h; };');
const E = (o) => { ctx.__els = {}; Object.keys(o).forEach((k) => { ctx.__els[k] = typeof o[k] === "object" ? o[k] : { value: o[k] }; }); };
const asUser = (u) => { CUR = u; ctx.__u = u; run("state.currentUser = __u"); };
const lastToast = () => (ctx.__toasts[ctx.__toasts.length - 1] || [])[0] || "";
const posts = () => net.calls.filter((c) => c.method === "POST");

(async () => {
  /* ---------- pure helpers ---------- */
  const P = (s) => run("feesParseNaira(" + JSON.stringify(s) + ")");
  t("UI1 naira text -> exact kobo: '15,000.50'=1500050, '₦85000'=8500000, '0.5'=50, '12.3'=1230", P("15,000.50") === 1500050 && P("\u20A685000") === 8500000 && P("0.5") === 50 && P("12.3") === 1230);
  t("UI2 junk is rejected: '', 'abc', '-5', '1.234', '1e5', '12..5', '1,2,3x'", ["", "abc", "-5", "1.234", "1e5", "12..5", "1,2,3x", null].every((x) => P(x) === null));
  t("UI3 no float drift: 0.1+0.2 style amounts stay exact; display round-trips", P("0.30") === 30 && P("19.99") === 1999 && run("feesFmt(1999)") === "\u20A619.99" && run("feesFmt(0)") === "\u20A60.00" && run("feesFmt(100000000)") === "\u20A61,000,000.00" && run("feesNairaInput(1999)") === "19.99" && run("feesNairaInput(500000)") === "5000");
  const W = (k) => run("feesAmountInWords(" + k + ")");
  t("UI4 amount in words", W(10000000) === "One Hundred Thousand Naira Only" && W(2500000) === "Twenty-Five Thousand Naira Only" && W(105000) === "One Thousand and Fifty Naira Only" && W(1250050) === "Twelve Thousand, Five Hundred Naira and Fifty Kobo Only".replace("Thousand, Five", "Thousand Five") && W(100) === "One Naira Only" && W(50) === "Zero Naira and Fifty Kobo Only", [W(10000000), W(2500000), W(105000), W(1250050), W(100), W(50)].join(" | "));
  t("UI5 CSV cells defend against spreadsheet formula injection and quote properly", run('feesCsvCell("=HYPERLINK(1)")') === "\"'=HYPERLINK(1)\"" && run('feesCsvCell("a \\"b\\", c")') === '"a ""b"", c"' && run('feesCsvCell("\\u20A65,000.00")') === '"5,000.00"');

  /* ---------- accountant sets up fees ---------- */
  asUser(ACC);
  E({ "fc-name": "School Fees", "fc-desc": "", "fc-msg": {}, "fc-go": {} }); run("feesSaveCategory(null)"); await tick();
  const cat = (await store.read((x) => x.listCategories()))[0];
  t("UI6 accountant creates the 'School Fees' category from the screen", !!cat && cat.name === "School Fees" && lastToast() === "Saved.");
  E({ "fc-name": "school fees", "fc-desc": "", "fc-msg": {}, "fc-go": {} }); run("feesSaveCategory(null)"); await tick();
  t("UI7 a duplicate shows the server's message inside the form (not a crash)", /already exists/.test(ctx.__els["fc-msg"].textContent) && ctx.__els["fc-go"].disabled === false);
  run("FEES.cats = null; feesLoadCats();"); await tick();
  E({ "ff-name": "Tuition", "ff-cat": cat.id, "ff-amount": "85,000", "ff-scope": "ALL", "ff-desc": "", "ff-due": "2027-01-31", "ff-term": "", "ff-class": "", "ff-active": { checked: true }, "ff-msg": {}, "ff-go": {} });
  run("FEES.pickStudents = []; feesSaveStructure(null)"); await tick();
  let structs = await store.read((x) => x.listStructures({}));
  t("UI8 'Add fee' sends the amount in exact kobo and the current session", structs.length === 1 && structs[0].amountKobo === 8500000 && structs[0].sessionId === S.sid && structs[0].termId === null && structs[0].dueDate === "2027-01-31", JSON.stringify(structs));
  E({ "ff-name": "Bad", "ff-cat": cat.id, "ff-amount": "eighty", "ff-scope": "ALL", "ff-msg": {}, "ff-go": {}, "ff-desc": { value: "" }, "ff-due": { value: "" }, "ff-term": { value: "" }, "ff-active": { checked: true } });
  const before = posts().length; run("feesSaveStructure(null)");
  t("UI9 an invalid amount is caught on the device, with no request sent", /valid amount/.test(ctx.__els["ff-msg"].textContent) && posts().length === before);

  /* ---------- generate invoices ---------- */
  E({ "fg-go": {}, "fg-class": "", "fg-progress": {} }); run("feesRunGenerate()"); await tick(20);
  const invs = await store.read((x) => x.listInvoiceTotals({}));
  t("UI10 'Generate invoices' creates one invoice per active student and reports it", invs.length === 6 && /6 invoice\(s\) created/.test(lastToast()), lastToast());
  E({ "fg-go": {}, "fg-class": "", "fg-progress": {} }); run("feesRunGenerate()"); await tick(20);
  t("UI11 running it again is harmless ('already up to date')", (await store.read((x) => x.listInvoiceTotals({}))).length === 6 && /up to date/.test(lastToast()), lastToast());

  /* ---------- invoice list ---------- */
  run('FEES.tab = "invoices"; FEES.invoices = null;'); run("renderFeesInvoices()"); await tick();
  let html = run("renderFeesInvoices()");
  t("UI12 the invoice list shows students, balances and statuses", /\u20A685,000\.00/.test(html) && /Unpaid/.test(html) && (html.match(/Open<\/button>/g) || []).length === 6);
  t("UI13 hostile student names are escaped (XSS): the markup is inert text", !/<img src=x/.test(html) && /&lt;img src=x onerror=alert\(1\)&gt;/.test(html));
  t("UI14 phone layout hooks are present (stack-mobile + data-label on every cell)", /stack-mobile/.test(html) && /data-label="Balance"/.test(html) && /data-label="Status"/.test(html));

  /* ---------- pay ---------- */
  const first = (await store.read((x) => x.listInvoiceTotals({}))).find((r) => r.invoice.studentName.indexOf("<img") === -1).invoice;
  run('feesOpenInvoice("' + first.id + '")'); await tick();
  t("UI15 invoice detail opens with fees, payments section and a Record-payment button for the accountant", /Record payment/.test(ctx.__modal) && /Fees/.test(ctx.__modal) && /No payments yet/.test(ctx.__modal) && /Discount \/ waiver/.test(ctx.__modal));
  run("feesOpenPayment()");
  t("UI16 the payment form offers cash, bank transfer and POS only (no online/card)", /value="CASH"/.test(ctx.__modal) && /value="TRANSFER"/.test(ctx.__modal) && /value="POS"/.test(ctx.__modal) && !/ONLINE|CARD|Paystack|Flutterwave|online/i.test(ctx.__modal));
  const opId1 = run("FEES.opId");
  const mk = (o) => E(Object.assign({ "fp-amount": "", "fp-method": "CASH", "fp-ref": "", "fp-date": "2026-12-01", "fp-note": "", "fp-msg": { style: {} }, "fp-save": {} }, o));
  const p0 = posts().length;
  for (const [o, re] of [[{ "fp-amount": "" }, /Enter the amount/], [{ "fp-amount": "abc" }, /Enter the amount/], [{ "fp-amount": "999999" }, /more than the outstanding/], [{ "fp-amount": "100", "fp-method": "TRANSFER" }, /reference/], [{ "fp-amount": "100", "fp-date": "" }, /date/]]) {
    mk(o); run("feesSavePayment()");
    if (!re.test(ctx.__els["fp-msg"].textContent)) t("UI17 validation message for " + JSON.stringify(o), false, ctx.__els["fp-msg"].textContent);
  }
  t("UI17 all bad payment entries are caught on the device with a clear message and send nothing", posts().length === p0);
  mk({ "fp-amount": "25,000", "fp-method": "TRANSFER", "fp-ref": "GTB-5521" });
  net.down = true; run("feesSavePayment()"); await tick();
  t("UI18 on a dead connection the screen says it is safe to press Save again", /never be recorded twice/.test(ctx.__els["fp-msg"].textContent) && ctx.__els["fp-save"].disabled === false);
  net.down = false; run("feesSavePayment()"); await tick();
  const saves = net.calls.filter((c) => c.body && c.body.action === "payment-record" && c.body.reference === "GTB-5521");
  const payRows = (await store.read((x) => x.listPayments(first.id)));
  t("UI19 the retry used the SAME submission id, so exactly ONE payment exists", saves.length === 2 && saves[0].body.opId === saves[1].body.opId && saves[0].body.opId === opId1 && payRows.length === 1 && payRows[0].amountKobo === 2500000);
  t("UI20 after saving, the receipt opens (with the receipt number) and the lists refresh", /RCT-\d{4}-\d{6}/.test(ctx.__modal) && /OFFICIAL RECEIPT/.test(ctx.__modal) && run("FEES.invoices") === null);
  const rc = run("feesReceiptHtml(FEES.receipt)");
  t("UI21 receipt shows student, class, reference, method, amount, amount in words, and balance after payment", /GTB-5521/.test(rc) && /Bank transfer/.test(rc) && /\u20A625,000\.00/.test(rc) && /Twenty-Five Thousand Naira Only/.test(rc) && /\u20A660,000\.00/.test(rc) && /Outstanding balance after this payment/.test(rc) && new RegExp(first.studentName.split(" ")[0]).test(rc));
  run("feesPrintReceipt()");
  t("UI22 Print sends the receipt to the print area (A4 sheet)", /receipt-sheet/.test(ctx.__printed || ""));

  run('state.school.receiptDesign={accent:"#AABBCC",density:"compact",showMotto:false,showContact:false};');
  const designed=run("feesReceiptHtml(FEES.receipt)");
  t("UI23 receipt designer applies safe accent and compact density classes",/--receipt-accent:#AABBCC/.test(designed)&&/rcpt-compact/.test(designed));
  t("UI24 receipt designer hides optional motto/contact but preserves payment details",!/rcpt-motto/.test(designed)&&!/rcpt-contact/.test(designed)&&/GTB-5521/.test(designed)&&/RCT-/.test(designed));
  run('state.school.receiptDesign=null;');
  const dup = net.calls.filter((c) => c.body && c.body.action === "payment-record").length;
  E({ "fp-amount": "5000", "fp-method": "CASH", "fp-ref": "", "fp-date": "2026-12-01", "fp-note": "", "fp-msg": { style: {} }, "fp-save": {} });
  run('FEES.detail = null; feesOpenInvoice("' + first.id + '")'); await tick(); run("feesOpenPayment()"); const opId2 = run("FEES.opId");
  t("UI23 every new payment form gets a fresh submission id", opId2 && opId2 !== opId1);

  /* ---------- reverse ---------- */
  run('feesOpenInvoice("' + first.id + '")'); await tick();
  t("UI24 a recorded payment shows its receipt and a Reverse button (never a Delete)", /Reverse/.test(ctx.__modal) && !/Delete/.test(ctx.__modal) && /GTB-5521/.test(ctx.__modal));
  const pid = payRows[0].id;
  run('feesOpenReverse("' + pid + '")'); E({ "fr-reason": "no", "fr-msg": {}, "fr-go": {} }); run('feesDoReverse("' + pid + '")');
  t("UI25 a reversal needs a real reason", /at least 5/.test(ctx.__els["fr-msg"].textContent));
  E({ "fr-reason": "Bank rejected the transfer", "fr-msg": {}, "fr-go": {} }); run('feesDoReverse("' + pid + '")'); await tick();
  const after = await store.read((x) => x.invoiceTotals(first.id));
  t("UI26 reversing restores the balance; the payment is kept and shown as reversed", after.paidKobo === 0 && /Reversed/.test(ctx.__modal) && /Bank rejected/.test(ctx.__modal) && (await store.read((x) => x.listPayments(first.id))).length === 1);
  run('feesShowReceipt("' + pid + '")'); await tick();
  t("UI27 a reversed receipt is stamped 'NOT VALID'", /REVERSED AND IS NOT VALID/.test(ctx.__modal));

  /* ---------- roles ---------- */
  asUser(ADM); run('feesOpenInvoice("' + first.id + '")'); await tick();
  t("UI28 an Administrator can view the invoice but has NO Record-payment / Reverse buttons", /Fees/.test(ctx.__modal) && !/Record payment/.test(ctx.__modal) && !/onclick="feesOpenReverse/.test(ctx.__modal));
  asUser(ACC); run('feesOpenInvoice("' + first.id + '")'); await tick(); run("feesOpenAdjust()");
  E({ "fa-kind": "SCHOLARSHIP", "fa-amount": "10,000", "fa-reason": "Merit scholarship", "fa-msg": {}, "fa-go": {} }); run("feesDoAdjust()"); await tick();
  t("UI29 the accountant requests a scholarship -> 'Sent for approval'", /approval/i.test(lastToast()) && (await store.read((x) => x.listPendingAdjustments())).length === 1, lastToast());
  asUser(ADM); run("FEES.pending = null; FEES.summary = null; FEES.debtors = null"); run("renderFeesOverview()"); await tick(); html = run("renderFeesOverview()");
  t("UI30 the Administrator's overview lists it under 'Waiting for approval' with Approve / Reject", /Waiting for approval \(1\)/.test(html) && /Approve/.test(html) && /Reject/.test(html) && /Merit scholarship/.test(html));
  const adjId = (await store.read((x) => x.listPendingAdjustments()))[0].adjustment.id;
  run('feesDecide("' + adjId + '", true)'); await tick();
  t("UI31 approving reduces the balance on the invoice", (await store.read((x) => x.invoiceTotals(first.id))).adjustmentsKobo === 1000000 && /Approved/.test(lastToast()));
  t("UI32 overview figures come from real records: billed, collected, outstanding", /Total billed/.test(html) && /\u20A6510,000\.00/.test(html));

  asUser(PRO); run('FEES.tab = "invoices"');
  html = run("renderFeesView()");
  t("UI33 the Proprietor sees only Overview and Reports tabs (an Invoices tab request falls back to Overview)", /Overview/.test(html) && /Reports/.test(html) && !/>Invoices</.test(html) && !/Fee Setup/.test(html));
  const rcpt = await run("feesGet('receipt', {id:'" + pid + "'})");
  t("UI34 and the server refuses the Proprietor individual receipts anyway", rcpt.ok === false && rcpt._httpStatus === 403);

  /* ---------- reports ---------- */
  asUser(SUP); run('FEES.tab = "reports"; FEES.repForm = { type:"methods", groupBy:"day", from:"2026-12-01", to:"2026-12-31", classArmId:"" }; FEES.report = null; feesRunReport()'); await tick();
  const rep = run("FEES.report");
  t("UI35 report: payment methods for the date range (reversed money excluded)", rep && rep.ok && rep._type === "methods" && rep.totalKobo === 0 && rep.reversedKobo === 2500000, JSON.stringify(rep));
  run('FEES.repForm.type = "class"; FEES.report = null; feesRunReport()'); await tick();
  const tb = run("feesReportTable(FEES.report)");
  t("UI36 report: class summary table + totals line (billed = 6 x 85,000 less the 10,000 approved scholarship)", tb.head[0] === "Class" && tb.rows.length === 1 && /Billed/.test(tb.foot) && /\u20A6500,000\.00/.test(tb.foot) && /\u20A6500,000\.00/.test(tb.rows[0][2]), JSON.stringify(tb));
  html = run("renderFeesReports()");
  t("UI37 report screen has Print and Download CSV", /Print/.test(html) && /Download CSV/.test(html));

  /* ---------- context change & failures ---------- */
  run("FEES.invoices = {total:0, invoices:[]}; state.currentTermId = state.terms.filter(function(x){return x.id!==state.currentTermId})[0].id; feesSyncCtx();");
  t("UI38 changing the session/term clears cached fee data so stale numbers are never shown", run("FEES.invoices") === null && run("FEES.summary") === null);
  asUser(null); CUR = null; const r401 = await run("feesGet('summary', {})");
  t("UI39 if the session has expired the screen gets a clean 'not signed in' result, not a crash", r401.ok === false && r401._httpStatus === 401);
  run("state.currentUser = { id:'tc', role:'TEACHER', name:'T' }");
  let threw = false; ctx.__toasts.length = 0; try { run("renderFeesView()"); } catch (e) { threw = e.message === "PERMISSION_DENIED"; }
  t("UI40 a teacher cannot open the Fees screen at all (denied, with a clear message)", threw && /do not have access/.test(lastToast()), lastToast());

  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error("HARNESS ERROR", e); process.exit(2); });
