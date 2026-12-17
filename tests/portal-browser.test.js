/* Slice 4 - the PARENTS' PORTAL in a real (mobile) Chromium, against the REAL handlers (in-memory database) through a local web server.
   Real published report card from the app's own engine. Run: npm run test:portal */
"use strict";
const fs = require("fs"), vm = require("vm"), path = require("path"), http = require("http"), Module = require("module");
const R = path.join(__dirname, "..");
let pw; try { pw = require("playwright"); } catch (e) { try { pw = require("/opt/npm-tools/node_modules/playwright"); } catch (e2) { console.log("SKIP portal-browser: Playwright is not installed."); process.exit(0); } }
let PDFDocument; try { PDFDocument = require("pdf-lib").PDFDocument; } catch (e) { try { PDFDocument = require("/opt/npm-tools/node_modules/pdf-lib").PDFDocument; } catch (e2) { console.log("SKIP portal-browser: pdf-lib is not installed."); process.exit(0); } }
let pass = 0, fail = 0; const t = (n, c, x) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c || !x ? "" : "  -> " + String(x).slice(0, 300))); };

/* ---------- the school record, built with the app's own fixture code ---------- */
const ctx = { console, Date, JSON, Promise, Object, Array, Math, Set, String, Number, Error, RegExp, parseInt, parseFloat, isNaN, isFinite,
  document: { getElementById: () => null, querySelectorAll: () => [], addEventListener() {}, createElement: () => ({ style: {} }), body: { appendChild() {} } },
  localStorage: { setItem() {}, getItem() { return null; }, removeItem() {} }, navigator: { onLine: true }, window: { addEventListener() {}, confirm: () => true }, alert() {},
  setTimeout: () => 0, clearTimeout() {}, setInterval() { return 1; }, clearInterval() {}, fetch: () => Promise.reject(new Error("x")) };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(R + "/app.js", "utf8"), ctx); vm.runInContext(fs.readFileSync(R + "/tests/helpers/class-world.js", "utf8"), ctx);
vm.runInContext('__buildClass("Junior Secondary", 12, {})', ctx);
const full = JSON.parse(vm.runInContext("JSON.stringify(state)", ctx));
const arm = full.classArms.filter((c) => full.students.some((s) => s.classArmId === c.id))[0];
const kids = full.students.filter((s) => s.classArmId === arm.id);
const [k1, k2] = kids, stranger = kids[2];
k2.name = '<img src=x onerror="window.__xss=1"> Hostile';            // a hostile name must stay inert text
full.classApproval = full.classApproval || {}; full.classApproval[[arm.id, full.currentSessionId, full.currentTermId].join("::")] = { status: "PUBLISHED" };
const refs = { school: full.school, currentSessionId: full.currentSessionId, currentTermId: full.currentTermId, sessions: full.sessions.map((s) => ({ id: s.id, name: s.name })), terms: full.terms.map((x) => ({ id: x.id, name: x.name, sessionId: x.sessionId })),
  classArms: full.classArms.map((c) => ({ id: c.id, name: c.name })), formTeacherAssignments: full.formTeacherAssignments || [],
  students: full.students.map((s) => ({ id: s.id, name: s.name, admissionNo: s.admissionNo, classArmId: s.classArmId, status: s.status })) };

/* ---------- real handlers with an in-memory database ---------- */
const { createPortalMemoryStore } = require("./helpers/portal-memory-store");
const store = createPortalMemoryStore(refs, { fullState: full });
const fails = {};
{ const o = Module._load; Module._load = function (rq, ...a) {
  if (rq === "./_auth") return { hashPassword: async (p) => "H:" + p, verifyPassword: async (p, h) => h === "H:" + p, getClientIp: () => "1.1.1.1",
    parseCookies: (h) => { const o2 = {}; String((h || {}).cookie || "").split(";").forEach((c) => { const i = c.indexOf("="); if (i > 0) o2[c.slice(0, i).trim()] = decodeURIComponent(c.slice(i + 1).trim()); }); return o2; }, getAuthedUserLight: async () => null };
  if (rq === "./_throttle") return { ensureTable: async () => {}, lockedSeconds: async () => 0, recordFailure: async () => {}, clearKey: async () => {} };
  if (rq === "./_portal-store-pg") return { createPortalPgStore: () => store };
  if (rq === "./_db" || rq === "@neondatabase/serverless" || rq === "bcryptjs") return { query: async () => ({ rows: [] }), Pool: class {} };
  return o.call(this, rq, ...a); }; }
const H = { "portal-auth": require(R + "/netlify/functions/portal-auth.js").handler, "portal-api": require(R + "/netlify/functions/portal-api.js").handler };
const { createPortalService } = require(R + "/netlify/functions/_portal-service.js");
const { createFeesService } = require(R + "/netlify/functions/_fees-service.js");
const { createAttendanceService } = require(R + "/netlify/functions/_attendance-service.js");
const svc = createPortalService(store, { hash: async (p) => "H:" + p, compare: async (p, h) => h === "H:" + p, published: require(R + "/netlify/functions/_reportcard-vm.js").published, reportCardHtml: require(R + "/netlify/functions/_reportcard-vm.js").reportCardHtml });
const SA = { id: "sa", role: "SUPER_ADMIN", name: "Boss" }, AC = { id: "ac", role: "ACCOUNTANT", name: "Bursar Ade" };

const MIME = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x");
  if (u.pathname.startsWith("/.netlify/functions/")) {
    const name = u.pathname.split("/").pop(); const h = H[name]; if (!h) { res.statusCode = 404; return res.end("{}"); }
    let body = ""; req.on("data", (c) => (body += c)); req.on("end", async () => {
      const q = {}; u.searchParams.forEach((v, k) => { q[k] = v; });
      const r = await h({ httpMethod: req.method, headers: req.headers, queryStringParameters: q, body });
      res.statusCode = r.statusCode; Object.keys(r.headers || {}).forEach((k) => res.setHeader(k, r.headers[k])); res.end(r.body);
    }); return;
  }
  const f = path.join(R, u.pathname === "/" ? "index.html" : u.pathname.replace(/\.\./g, ""));
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end("not found"); }
  res.setHeader("Content-Type", MIME[path.extname(f)] || "application/octet-stream"); res.end(fs.readFileSync(f));
});

(async () => {
  await new Promise((r) => server.listen(0, "localhost", r)); const base = "http://localhost:" + server.address().port;
  // ---- data: a parent of two children, a stranger's child, fees, attendance
  const parent = await svc.createParent(SA, { name: "Mrs Bello", phone: "08031112222", studentIds: [k1.id, k2.id], relationship: "Mother" });
  const other = await svc.createParent(SA, { name: "Mr Stranger", phone: "08099990000", studentIds: [stranger.id] });
  const fees = createFeesService(store);
  const cat = await fees.saveCategory(AC, { name: "School Fees" });
  await fees.saveStructure(AC, { categoryId: cat.id, name: "Tuition", amountKobo: 8500000, scope: "ALL", sessionId: full.currentSessionId, termId: full.currentTermId });
  await fees.generateInvoices(AC, { sessionId: full.currentSessionId, termId: full.currentTermId });
  const inv = (await fees.listInvoices(AC, { studentId: k1.id })).invoices[0];
  const pay = await fees.recordPayment(AC, { invoiceId: inv.id, amountKobo: 2500000, method: "TRANSFER", reference: "GTB-77", paidOn: new Date().toISOString().slice(0, 10) });
  const att = createAttendanceService(store);
  const today = new Date().toISOString().slice(0, 10);
  await att.saveRegister(SA, { classArmId: arm.id, date: today, marks: kids.filter((s) => ["Active", "Repeated"].indexOf(s.status) > -1).map((s) => ({ studentId: s.id, status: s.id === k1.id ? "A" : "P" })) });
  await svc.postAnnouncement(SA, { title: "Resumption date", body: "School resumes on 8 January.", audience: "PARENTS" });

  const browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
  const ctxB = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctxB.newPage(); const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.goto(base + "/portal.html"); await page.waitForSelector("#l-go");
  const text = () => page.evaluate(() => document.body.innerText);
  const noSideScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

  t("B1 the sign-in page shows the school's own name and motto (before anyone is signed in)", /Ladybird/i.test(await text()) && (await page.title()).indexOf("Parents") > -1);
  await page.fill("#l-id", "08031112222"); await page.fill("#l-pw", "wrong-password"); await page.click("#l-go"); await page.waitForFunction(() => document.getElementById("l-err").textContent.length > 0);
  t("B2 a wrong password shows a plain message and stays on the sign-in page", /Wrong username or password/.test(await page.textContent("#l-err")));
  await page.fill("#l-pw", parent.temporaryPassword); await page.click("#l-go"); await page.waitForSelector("#c-go");
  t("B3 the temporary password forces a new one before anything else is shown (no data visible)", /Choose a new password/.test(await text()) && !/Results|Fees/.test(await text()));
  await page.fill("#c-old", parent.temporaryPassword); await page.fill("#c-new", "short"); await page.click("#c-go"); await page.waitForFunction(() => document.getElementById("c-err").textContent.length > 0);
  t("B4 a weak new password is refused with a clear reason", /at least 8/.test(await page.textContent("#c-err")));
  await page.fill("#c-new", "My-Strong-Pass-1"); await page.click("#c-go"); await page.waitForSelector(".p-tabs");
  t("B5 after choosing a new password the portal opens, showing the school name and both children", /Mrs Bello/.test(await text()) && (await page.$$(".p-kid")).length === 2);
  t("B6 phone layout: no sideways scrolling on the home screen", await noSideScroll());
  const contrast = await page.evaluate(() => { const lum = (c) => { const m = c.match(/\d+(\.\d+)?/g).map(Number).slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
    const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const bar = getComputedStyle(document.querySelector(".p-top")).backgroundColor, out = {};
    [".p-top h1", ".p-top small", ".p-top button", ".p-card h2", ".p-btn", ".p-tabs button.on"].forEach((sel) => { const el = document.querySelector(sel); if (!el) return; const cs = getComputedStyle(el); const bg = (sel.indexOf(".p-top") === 0 && sel !== ".p-top button") ? bar : (cs.backgroundColor === "rgba(0, 0, 0, 0)" ? getComputedStyle(el.parentElement).backgroundColor : cs.backgroundColor); out[sel] = Math.round(ratio(cs.color, bg.indexOf("rgba(0, 0, 0, 0)") === 0 ? "rgb(255,255,255)" : bg) * 10) / 10; });
    return out; });
  t("B6b readable text: the header and key controls have WCAG-AA contrast (>= 4.5:1)", Object.keys(contrast).length >= 4 && Object.keys(contrast).every((k) => contrast[k] >= 4.5), JSON.stringify(contrast));

  await page.waitForSelector("[data-rc]");
  t("B7 Results: the published term appears with average and position (a real number from the engine)", /Average/.test(await text()) && /Position/.test(await text()) && (await page.$$("[data-rc]")).length === 1);
  await page.screenshot({ path: "/tmp/portal-results.png" });
  await page.evaluate(() => { window.__printed = 0; window.print = () => { window.__printed++; }; });
  await page.click("[data-rc]"); await page.waitForSelector("#p-viewer-body .report-card");
  const cardText = await page.textContent("#p-viewer-body");
  t("B8 the report card opens for the child and contains that child's own data only", cardText.indexOf(k1.admissionNo) > -1 && cardText.indexOf(k2.admissionNo) === -1 && cardText.indexOf(stranger.admissionNo) === -1);
  await page.click("#p-print"); await page.waitForFunction(() => window.__printed > 0);
  await page.emulateMedia({ media: "print" }); const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true }); await page.emulateMedia({ media: "screen" });
  const sizes = (await PDFDocument.load(pdf)).getPages().map((p) => p.getSize());
  t("B9 printing the report card from the portal gives exactly ONE A4 page (same fitting as the staff app)", sizes.length === 1 && Math.abs(sizes[0].width - 595) < 2 && Math.abs(sizes[0].height - 842) < 2, JSON.stringify(sizes));
  await page.click("#p-close");

  await page.click('[data-tab="fees"]'); await page.waitForSelector("[data-rcpt]");
  t("B10 Fees: invoice, items, balance and the payment with its receipt number", /Tuition/.test(await text()) && /\u20A685,000\.00/.test(await text()) && /\u20A660,000\.00/.test(await text()) && /RCT-/.test(await text()) && /Bank transfer/.test(await text()));
  t("B11 Fees: the parent has no way to pay, edit or delete anything (no such buttons exist)", !/Record payment|Reverse|Delete|Void/i.test(await page.innerHTML("#portal")));
  await page.click("[data-rcpt]"); await page.waitForSelector("#p-viewer-body .receipt-sheet");
  const rc = await page.textContent("#p-viewer-body");
  t("B12 the receipt shows student, reference, amount in words and balance after payment", /GTB-77/.test(rc) && /Twenty-Five Thousand Naira Only/.test(rc) && /\u20A660,000\.00/.test(rc) && rc.indexOf(k1.name.split(" ")[0]) > -1);
  await page.click("#p-print"); await page.waitForFunction(() => window.__printed > 1);
  await page.emulateMedia({ media: "print" }); const pdf2 = await page.pdf({ preferCSSPageSize: true, printBackground: true }); await page.emulateMedia({ media: "screen" });
  t("B13 the receipt prints as ONE A4 page", (await PDFDocument.load(pdf2)).getPageCount() === 1);
  await page.screenshot({ path: "/tmp/portal-receipt.png" }); await page.click("#p-close");

  await page.click('[data-tab="attendance"]'); await page.waitForSelector(".p-stats");
  const attendanceDebug = await page.evaluate(async function (studentId) { const response = await fetch("/.netlify/functions/portal-api?action=attendance&studentId=" + encodeURIComponent(studentId)); return { status: response.status, body: await response.json() }; }, k1.id);
  console.log("B14 attendance debug", JSON.stringify({ response: attendanceDebug, absentDayMarkers: (await page.$(".p-day.A")).length, pageText: await text() }));
  t("B14 Attendance: rate and counts for this child (today absent)", /Absent/.test(await text()) && /Present/.test(await text()) && (await page.$(".p-day.A")).length === 1);
  await page.click('[data-tab="timetable"]'); await page.waitForFunction(() => document.body.innerText.includes("No published timetable yet"));
  t("B14a the parent portal includes a class timetable tab with a safe empty state before publication", /No published timetable yet/.test(await text()));
  await page.click('[data-tab="notices"]'); await page.waitForSelector(".p-card h2");
  t("B15 Notices: the absence alert and the school announcement are shown", /was marked absent/.test(await text()) && /Resumption date/.test(await text()) && /resumes on 8 January/.test(await text()));
  await page.waitForTimeout(400);
  t("B16 reading the alerts clears the unread badge", (await page.$$(".p-badge")).length === 0);
  await page.screenshot({ path: "/tmp/portal-notices.png" });

  await page.click(".p-kid:nth-child(2)"); await page.click('[data-tab="results"]'); await page.waitForSelector(".p-card");
  t("B17 switching to the second child (sibling) works; the child's name is shown as TEXT, never run as code", (await page.evaluate(() => window.__xss)) === undefined && /Hostile/.test(await text()));
  for (const tab of ["fees", "attendance", "timetable", "notices"]) { await page.click('[data-tab="' + tab + '"]'); await page.waitForTimeout(250); }
  t("B18 still no script ran from the hostile name on any tab, and no sideways scroll", (await page.evaluate(() => window.__xss)) === undefined && await noSideScroll());

  // isolation from inside the signed-in browser session
  const probe = await page.evaluate(async (ids) => { const out = {}; for (const [k, url] of Object.entries(ids)) { const r = await fetch(url, { credentials: "same-origin" }); out[k] = r.status; } return out; },
    { other: "/.netlify/functions/portal-api?action=fees&studentId=" + stranger.id, ghost: "/.netlify/functions/portal-api?action=fees&studentId=nobody", rc: "/.netlify/functions/portal-api?action=report-card&studentId=" + stranger.id + "&sessionId=" + full.currentSessionId + "&termId=" + full.currentTermId, rec: "/.netlify/functions/portal-api?action=receipt&id=nope", timetable: "/.netlify/functions/portal-api?action=timetable&studentId=" + stranger.id });
  t("B19 from inside a signed-in parent's browser, another family's child / report card / receipt are all 404", probe.other === 404 && probe.ghost === 404 && probe.rc === 404 && probe.rec === 404 && probe.timetable === 404, JSON.stringify(probe));
  const cookies = await ctxB.cookies(); const pc = cookies.find((c) => c.name === "ladybird_portal");
  t("B20 the session cookie is HttpOnly (page scripts cannot read it) and SameSite", !!pc && pc.httpOnly === true && pc.sameSite === "Lax" && (await page.evaluate(() => document.cookie)).indexOf("ladybird_portal") === -1);

  await page.click("#p-out"); await page.waitForSelector("#l-go");
  const after = await page.evaluate(async () => (await fetch("/.netlify/functions/portal-api?action=children", { credentials: "same-origin" })).status);
  t("B21 signing out ends the session for real (the API now answers 401)", after === 401 && /Sign in/.test(await text()));

  // forgot password
  const { code } = await svc.issueResetCode(SA, { accountId: parent.account.id });
  await page.click("#l-forgot"); await page.fill("#r-id", "08031112222"); await page.fill("#r-code", code); await page.fill("#r-pw", "Brand-New-Pass-9"); await page.click("#r-go");
  await page.waitForFunction(() => /Password changed/.test(document.body.innerText));
  await page.fill("#l-id", "08031112222"); await page.fill("#l-pw", "Brand-New-Pass-9"); await page.click("#l-go"); await page.waitForSelector(".p-tabs");
  t("B22 forgot-password with a staff-issued one-time code: new password works, parent is signed in", /Mrs Bello/.test(await text()));

  // staff's second parent cannot see the first parent's data (separate browser)
  const page2 = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage(); await page2.goto(base + "/portal.html"); await page2.waitForSelector("#l-go");
  await page2.fill("#l-id", "08099990000"); await page2.fill("#l-pw", other.temporaryPassword); await page2.click("#l-go"); await page2.waitForSelector("#c-go");
  await page2.fill("#c-old", other.temporaryPassword); await page2.fill("#c-new", "Another-Pass-77"); await page2.click("#c-go"); await page2.waitForSelector(".p-tabs");
  const own = await page2.evaluate(() => document.body.innerText);
  t("B23 a second family sees only their own child and none of the first family's data", own.indexOf(stranger.name.split(" ")[0]) > -1 && own.indexOf("Mrs Bello") === -1 && own.indexOf(k1.name) === -1 && own.indexOf("GTB-77") === -1);
  t("B24 no JavaScript errors occurred in the browser", errs.length === 0, errs.join(" | "));
  await browser.close(); server.close();
  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error("HARNESS ERROR", e); try { server.close(); } catch (x) {} process.exit(2); });
