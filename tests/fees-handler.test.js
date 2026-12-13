/* Slice 3 - the /fees HTTP endpoint (auth, routing, CSRF origin check, error mapping). Mocked auth + in-memory store. */
const path = require("path"), Module = require("module");
const R = path.join(__dirname, "..");
const runSuite = require("./helpers/fees-suite");
const { createMemoryStore } = require("./helpers/fees-memory-store");
const USERS = { tAC: { id: "ac", role: "ACCOUNTANT", name: "Bursar Ade" }, tSA: { id: "sa", role: "SUPER_ADMIN", name: "Boss" }, tTC: { id: "tc", role: "TEACHER", name: "Teacher" }, tPR: { id: "pr", role: "PROPRIETOR", name: "Owner" } };
let store = createMemoryStore(runSuite.refs(), {}); let dbDown = false, boom = false;
{ const o = Module._load; Module._load = function (rq, ...a) {
  if (rq === "./_auth") return { getAuthedUserLight: async (e) => { const m = /ladybird_session=(\w+)/.exec((e.headers || {}).cookie || ""); const u = m && USERS[m[1]]; return u ? { userId: u.id, user: Object.assign({}, u) } : null; } };
  if (rq === "./_fees-store-pg") return { createPgStore: () => ({ read: (fn) => { if (dbDown) { const e = new Error("relation does not exist"); e.code = "42P01"; throw e; } if (boom) throw new Error("password=hunter2 host=db.internal"); return store.read(fn); }, tx: (fn) => { if (dbDown) { const e = new Error("x"); e.code = "42P01"; throw e; } if (boom) throw new Error("password=hunter2 host=db.internal"); return store.tx(fn); } }) };
  if (rq === "./_db" || rq === "@neondatabase/serverless" || rq === "bcryptjs") return { query: async () => ({ rows: [] }), Pool: class {} };
  return o.call(this, rq, ...a); }; }
const { handler, _internals } = require(R + "/netlify/functions/fees.js");
let pass = 0, fail = 0; const t = (n, c, x) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c || !x ? "" : "  -> " + String(x).slice(0, 250))); };

const HOST = "school.example.com";
const get = (tok, qs) => handler({ httpMethod: "GET", headers: { cookie: tok ? "ladybird_session=" + tok : "", host: HOST }, queryStringParameters: qs });
const post = (tok, body, hdr) => handler({ httpMethod: "POST", headers: Object.assign({ cookie: tok ? "ladybird_session=" + tok : "", host: HOST, origin: "https://" + HOST }, hdr || {}), body: typeof body === "string" ? body : JSON.stringify(body) });
const j = (r) => JSON.parse(r.body);

(async () => {
  let r = await get(null, { action: "categories" });
  t("H1 signed-out requests are refused (401), for reads and writes", r.statusCode === 401 && (await post(null, { action: "category-save", name: "X" })).statusCode === 401);
  r = await post("tTC", { action: "category-save", name: "Hack" });
  t("H2 a teacher is refused (403) with a clear message", r.statusCode === 403 && j(r).ok === false && /not allowed/i.test(j(r).error));
  r = await post("tAC", { action: "category-save", name: "School Fees" });
  t("H3 an accountant can create a category over HTTP (200, ok:true)", r.statusCode === 200 && j(r).ok && j(r).category.name === "School Fees");
  t("H4 the response is never cacheable", r.headers["Cache-Control"] === "no-store");
  r = await post("tAC", { action: "category-save", name: "school fees" });
  t("H5 a duplicate is a clean 409 with a code, not a crash", r.statusCode === 409 && j(r).code === "DUP_NAME");
  t("H6 unknown action -> 400; invalid JSON -> 400; non-object JSON -> 400; PUT -> 405", (await post("tAC", { action: "format-disk" })).statusCode === 400 && (await post("tAC", "{not json")).statusCode === 400 && (await post("tAC", "[1,2]")).statusCode === 400 && (await handler({ httpMethod: "PUT", headers: { cookie: "ladybird_session=tAC", host: HOST } })).statusCode === 405 && (await get("tAC", { action: "nope" })).statusCode === 400);

  // ---- CSRF / origin
  r = await post("tAC", { action: "category-save", name: "Uniform" }, { origin: "https://evil.example.net" });
  t("H7 a money-changing POST from another website is refused (403) and does nothing", r.statusCode === 403 && !(await store.read((x) => x.listCategories())).some((c) => c.name === "Uniform"));
  r = await post("tAC", { action: "category-save", name: "Uniform" }, { origin: "not a url" });
  t("H8 a malformed Origin header is refused", r.statusCode === 403);
  r = await handler({ httpMethod: "POST", headers: { cookie: "ladybird_session=tAC", host: HOST }, body: JSON.stringify({ action: "category-save", name: "Books" }) });
  t("H9 a request with no Origin header (some same-site browsers) is accepted - the SameSite cookie still guards it", r.statusCode === 200);
  t("H10 Origin comparison is exact on host (a look-alike host is refused)", _internals.crossSite({ headers: { origin: "https://school.example.com.evil.io", host: HOST } }) === true && _internals.crossSite({ headers: { origin: "https://SCHOOL.example.com", host: HOST } }) === false);

  // ---- a whole money flow, purely over HTTP
  const cat = (await store.read((x) => x.listCategories())).find((c) => c.name === "School Fees");
  r = await post("tAC", { action: "structure-save", categoryId: cat.id, name: "Tuition", amountKobo: 10000000, scope: "ALL", sessionId: "ses1", termId: "t1" });
  t("H11 structure-save", r.statusCode === 200 && j(r).structure.amountKobo === 10000000, r.body);
  r = await post("tAC", { action: "invoices-generate", sessionId: "ses1", termId: "t1" });
  t("H12 invoices-generate reports what it did", j(r).invoicesCreated === 4 && j(r).done === true, r.body);
  const list = j(await get("tAC", { action: "invoices", sessionId: "ses1", termId: "t1", search: "Tunde" }));
  const inv = list.invoices[0];
  t("H13 invoice list (GET) with search", list.ok && list.total === 1 && inv.balanceKobo === 10000000);
  r = await post("tAC", { action: "payment-record", invoiceId: inv.id, amountKobo: 4000000, method: "TRANSFER", reference: "HTTP-1", paidOn: "2026-12-01", opId: "web-op-1" });
  const p1 = j(r);
  t("H14 payment-record returns the receipt number and the new balance", r.statusCode === 200 && /^RCT-/.test(p1.payment.receiptNo) && p1.balanceKobo === 6000000, r.body);
  r = await post("tAC", { action: "payment-record", invoiceId: inv.id, amountKobo: 4000000, method: "TRANSFER", reference: "HTTP-1", paidOn: "2026-12-01", opId: "web-op-1" });
  t("H15 the identical request repeated (network retry) is recognised: same receipt, flagged duplicate, no second payment", j(r).duplicate === true && j(r).payment.id === p1.payment.id);
  r = await post("tAC", { action: "payment-record", invoiceId: inv.id, amountKobo: 99999999, method: "CASH", paidOn: "2026-12-01" });
  t("H16 overpayment -> 422 with the balance in the message", r.statusCode === 422 && /outstanding balance/.test(j(r).error) && j(r).code === "EXCEEDS_BALANCE");
  r = await post("tAC", { action: "payment-record", invoiceId: inv.id, amountKobo: 100, method: "CARD", paidOn: "2026-12-01" });
  t("H17 an online/card method is rejected over HTTP (D5: no online payments)", r.statusCode === 400);
  const rc = j(await get("tAC", { action: "receipt", id: p1.payment.id }));
  t("H18 receipt data over HTTP: reference, balance after, items", rc.ok && rc.payment.reference === "HTTP-1" && rc.balanceAfterKobo === 6000000 && rc.items.length === 1);
  t("H19 invoice detail over HTTP lists payments", j(await get("tAC", { action: "invoice", id: inv.id })).payments.length === 1);
  r = await post("tAC", { action: "payment-reverse", paymentId: p1.payment.id, reason: "Bank rejected the transfer" });
  t("H20 reversal over HTTP restores the balance", r.statusCode === 200 && j(await get("tAC", { action: "invoice", id: inv.id })).invoice.balanceKobo === 10000000);
  const rep = j(await get("tPR", { action: "report", type: "class", sessionId: "ses1", termId: "t1" }));
  t("H21 the Proprietor can read reports over HTTP but cannot see an individual receipt or change anything", rep.ok && rep.rows.length === 2 && (await get("tPR", { action: "receipt", id: p1.payment.id })).statusCode === 403 && (await post("tPR", { action: "payment-record", invoiceId: inv.id, amountKobo: 1, method: "CASH", paidOn: "2026-12-01" })).statusCode === 403);
  t("H22 dashboard summary over HTTP", j(await get("tSA", { action: "summary", sessionId: "ses1", termId: "t1" })).billedKobo === 40000000);

  // ---- failure behaviour
  dbDown = true; r = await get("tAC", { action: "categories" });
  t("H23 if migration 0003 has not been applied: a friendly 503 'not set up', not a crash", r.statusCode === 503 && j(r).code === "NOT_MIGRATED" && /migration/.test(j(r).error)); dbDown = false;
  boom = true; r = await get("tAC", { action: "categories" });
  t("H24 an unexpected error returns a generic 500 and leaks NO internal detail", r.statusCode === 500 && !/hunter2|db\.internal|password/.test(r.body) && j(r).error === "Could not complete the request."); boom = false;

  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error("HARNESS ERROR", e); process.exit(2); });
