/* Slice 4 - the STAFF screens for attendance, parents and announcements (real app.js) talking to the REAL handlers (in-memory database). Fake DOM. */
const fs = require("fs"), vm = require("vm"), path = require("path"), Module = require("module");
const R = path.join(__dirname, "..");
const { createPortalMemoryStore } = require("./helpers/portal-memory-store");
let CUR = null, store = null;
let pass = 0, fail = 0; const t = (n, c, x) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c || !x ? "" : "  -> " + String(x).slice(0, 300))); };

/* ---- the school record, from the app's own fixture ---- */
const mk = () => ({ console, Date, JSON, Promise, Object, Array, Math, Set, String, Number, Error, RegExp, parseInt, parseFloat, isNaN, isFinite, URL, setImmediate,
  document: { getElementById: () => null, querySelectorAll: () => [], addEventListener() {}, createElement: () => ({ style: {} }), body: { appendChild() {} } },
  localStorage: { setItem() {}, getItem() { return null; }, removeItem() {} }, navigator: { onLine: true }, window: { addEventListener() {}, confirm: () => true }, alert() {},
  setTimeout: () => 0, clearTimeout() {}, setInterval() { return 1; }, clearInterval() {}, location: { origin: "https://school.example.com" } });
const net = { calls: [], down: false };
const ctx = mk();
ctx.fetch = async (url, opts) => {
  opts = opts || {}; const u = new URL("http://school.example.com" + url); const q = {}; u.searchParams.forEach((v, k) => { q[k] = v; });
  net.calls.push({ method: opts.method || "GET", name: u.pathname.split("/").pop(), q, body: opts.body ? JSON.parse(opts.body) : null });
  if (net.down) throw new Error("offline");
  const name = u.pathname.split("/").pop(); const h = { attendance: ATT_H, "portal-admin": ADM_H }[name];
  const r = await h({ httpMethod: opts.method || "GET", headers: { cookie: CUR ? "ladybird_session=" + CUR : "", host: "school.example.com", origin: "http://school.example.com" }, queryStringParameters: q, body: opts.body });
  return { ok: r.statusCode < 400, status: r.statusCode, json: async () => JSON.parse(r.body) };
};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(R + "/app.js", "utf8"), ctx); vm.runInContext(fs.readFileSync(R + "/tests/helpers/class-world.js", "utf8"), ctx);
const run = (c) => vm.runInContext(c, ctx);
run('__buildClass("Junior Secondary", 8, {})');
run('state.students[1].name = "<img src=x onerror=alert(1)> Hostile";');
const full = JSON.parse(run("JSON.stringify(state)"));
const formA = full.formTeacherAssignments.filter((a) => a.active)[0];
const armId = formA.classArmId, teacher = full.users.filter((u) => u.id === formA.teacherId)[0];
const plainTeacher = full.users.filter((u) => u.role === "TEACHER" && !full.formTeacherAssignments.some((a) => a.active && a.teacherId === u.id))[0] || { id: "nobody", role: "TEACHER", name: "Plain", username: "plain" };
const admin = full.users.filter((u) => u.role === "ADMIN")[0] || { id: "ad", role: "ADMIN", name: "Admin", username: "ad" };
const principal = full.users.filter((u) => u.role === "PRINCIPAL")[0] || { id: "pn", role: "PRINCIPAL", name: "Prin", username: "pn" };
const refs = { school: full.school, currentSessionId: full.currentSessionId, currentTermId: full.currentTermId, sessions: full.sessions.map((s) => ({ id: s.id, name: s.name })), terms: full.terms.map((x) => ({ id: x.id, name: x.name, sessionId: x.sessionId })),
  classArms: full.classArms.map((c) => ({ id: c.id, name: c.name })), formTeacherAssignments: full.formTeacherAssignments, students: full.students.map((s) => ({ id: s.id, name: s.name, admissionNo: s.admissionNo, classArmId: s.classArmId, status: s.status })) };
store = createPortalMemoryStore(refs, { fullState: full });
const STAFF = {}; [teacher, plainTeacher, admin, principal].forEach((u) => { STAFF[u.id] = { id: u.id, role: u.role, name: u.name, username: u.username }; });

{ const o = Module._load; Module._load = function (rq, ...a) {
  if (rq === "./_auth") return { hashPassword: async (p) => "H:" + p, verifyPassword: async (p, h) => h === "H:" + p, getClientIp: () => "1.1.1.1", parseCookies: () => ({}),
    getAuthedUserLight: async (e) => { const m = /ladybird_session=(\w+)/.exec((e.headers || {}).cookie || ""); const u = m && STAFF[m[1]]; return u ? { userId: u.id, user: Object.assign({}, u) } : null; } };
  if (rq === "./_portal-store-pg") return { createPortalPgStore: () => store };
  if (rq === "./_throttle") return { ensureTable: async () => {}, lockedSeconds: async () => 0, recordFailure: async () => {}, clearKey: async () => {} };
  if (rq === "./_db" || rq === "@neondatabase/serverless" || rq === "bcryptjs") return { query: async () => ({ rows: [] }), Pool: class {} };
  return o.call(this, rq, ...a); }; }
const ATT_H = require(R + "/netlify/functions/attendance.js").handler, ADM_H = require(R + "/netlify/functions/portal-admin.js").handler;

ctx.__els = {}; ctx.__modal = null; ctx.__toasts = []; ctx.__saves = 0;
run('el = function(id){ return __els[id] || null; }; openModal = function(h){ __modal = h; }; closeModal = function(){ __modal = null; }; toast = function(m,k){ __toasts.push([m,k]); }; renderApp = function(){}; scheduleSave = function(){ __saves++; };');
const E = (o) => { ctx.__els = {}; Object.keys(o).forEach((k) => { ctx.__els[k] = typeof o[k] === "object" ? o[k] : { value: o[k] }; }); };
const asUser = (u) => { CUR = u.id; ctx.__u = Object.assign({}, full.users.filter((x) => x.id === u.id)[0] || u); run("state.currentUser = __u"); };
const tick = async (n) => { for (let i = 0; i < (n || 10); i++) await new Promise((r) => setImmediate(r)); };
const lastToast = () => (ctx.__toasts[ctx.__toasts.length - 1] || [])[0] || "";
const posts = (name) => net.calls.filter((c) => c.method === "POST" && c.name === name);
const kids = full.students.filter((s) => s.classArmId === armId && ["Active", "Repeated"].indexOf(s.status) > -1);

(async () => {
  /* ---------------- attendance ---------------- */
  asUser(teacher); run("ATT.classArmId = ''; ATT.reg = null;");
  run("renderAttendanceView()"); await tick();
  let html = run("renderAttendanceView()");
  t("T1 the Form Teacher opens their class register: one row per student, four status buttons each", (html.match(/class="att-row"/g) || []).length === kids.length && (html.match(/class="att-btn /g) || []).length === kids.length * 4 && /Mark everyone present/.test(html));
  t("T2 hostile student names are shown as inert text (XSS-safe)", !/<img src=x onerror/.test(html) && /&lt;img src=x onerror=alert\(1\)&gt;/.test(html));
  t("T3 Save is disabled until EVERY student is marked (and says how many are not)", /disabled>Save register/.test(html) && new RegExp(kids.length + " not marked").test(html));
  run("attAllPresent()"); html = run("renderAttendanceView()");
  t("T4 'Mark everyone present' fills the register; Save becomes available", !/disabled>Save register/.test(html) && /Save register/.test(html) && new RegExp("<b>" + kids.length + "</b> present").test(html));
  const bad = kids[2].id; run("attMark('" + bad + "', 'A')"); run("ATT.notes['" + bad + "'] = 'Sick'");
  run("attSave()"); await tick();
  const saved = posts("attendance")[0];
  t("T5 Save sends every student's mark (and the note) to the server and confirms", lastToast() === "Register saved." && saved.body.marks.length === kids.length && saved.body.marks.find((m) => m.studentId === bad).status === "A" && saved.body.marks.find((m) => m.studentId === bad).note === "Sick");
  const reg = await store.read((x) => x.getRegister(armId, new Date().toISOString().slice(0, 10)));
  t("T6 the register exists in the database for today", !!reg && (await store.read((x) => x.listMarks(reg.id))).length === kids.length);
  run("renderAttendanceView()"); await tick(); html = run("renderAttendanceView()");
  t("T7 reopening shows it as taken (by whom), with the absent student marked", /Register taken/.test(html) && /att-A on/.test(html) && /Correct|correct/.test(html));
  run("attMark('" + bad + "', 'E')"); html = run("renderAttendanceView()");
  t("T8 changing a saved mark asks for a reason", /Reason for the correction/.test(html) && /Save corrections/.test(html));
  const before = posts("attendance").length; E({ "att-reason": { value: "", focus() {} } }); run("ATT.reason = ''; attSave()");
  t("T9 saving a correction WITHOUT a reason is stopped on the device (nothing sent)", /reason/i.test(lastToast()) && posts("attendance").length === before);
  run("ATT.reason = 'Parent phoned: she was ill'; attSave()"); await tick();
  t("T10 with a reason the correction is saved, and logged on the server", lastToast() === "Correction saved." && (await store.read((x) => x.listCorrections(reg.id))).length === 1);
  net.down = true; run("ATT.reg = null; attMark && 0;"); net.down = false;
  run("renderAttendanceView()"); await tick();
  net.down = true; run("attMark('" + kids[0].id + "','L')"); ctx.__toasts.length = 0; run("ATT.reason='reason given here'; attSave()"); await tick(); net.down = false;
  t("T11 on a dead connection the screen says nothing was saved (no silent loss)", /No internet connection - nothing was saved/.test(lastToast()));
  run("ATT.tab = 'summary'; ATT.summary = null; renderAttendanceView()"); await tick(); html = run("renderAttendanceView()");
  t("T12 the summary tab shows days recorded, class rate and one row per student", /1 day recorded/.test(html) && /class attendance/.test(html) && (html.match(/<tr>/g) || []).length >= kids.length + 1);
  run("state.attendance = {}"); ctx.__saves = 0; run("attCopyToReportCards()"); await tick();
  const key = kids[0].id + "::" + full.currentSessionId + "::" + full.currentTermId;
  const rec = JSON.parse(run("JSON.stringify(state.attendance[" + JSON.stringify(key) + "])"));
  t("T13 'Use daily totals for report cards' writes the existing per-term record (totalDays/present/absent/late) and saves", rec.totalDays === 1 && typeof rec.present === "number" && ctx.__saves === 1 && /updated for \d+ students/.test(lastToast()), JSON.stringify(rec));
  run("state.attendance[" + JSON.stringify(key) + "] = { totalDays: 99, present: 1, absent: 1, late: 0, extraField: 'keep' }; attCopyToReportCards()"); await tick();
  t("T14 existing fields in that record are preserved when totals are refreshed", JSON.parse(run("JSON.stringify(state.attendance[" + JSON.stringify(key) + "])")).extraField === "keep");

  asUser(plainTeacher); ctx.__toasts.length = 0; run("ATT.classArmId = ''; ATT.reg = null;");
  html = run("renderAttendanceView()");
  t("T15 a teacher who is NOT a Form Teacher sees no class to take attendance for", /No class assigned/.test(html));
  const direct = await run("attGet('register', { classArmId: '" + armId + "', date: '" + new Date().toISOString().slice(0, 10) + "' })");
  t("T16 ...and the server refuses them even if they ask directly", direct.ok === false && direct._httpStatus === 403);
  asUser(admin); run("ATT.classArmId = ''; ATT.reg = null;"); html = run("renderAttendanceView()");
  t("T17 an Administrator gets a class selector covering every class", /<select class="field-input field-input-sm" onchange="attSetClass/.test(html) && (html.match(/<option value=/g) || []).length >= full.classArms.length);

  /* ---------------- parents ---------------- */
  asUser(teacher); ctx.__toasts.length = 0;
  let threw = false; try { run("renderParentsView(); PAR.tab = 'parents'; renderParList()"); } catch (e) { threw = e.message === "PERMISSION_DENIED"; }
  t("T18 a Form Teacher cannot open the parent-accounts list (only Announcements)", threw && /Announcements/.test(run("(function(){ PAR.tab='x'; return renderParentsView(); })()")) && !/Parent accounts/.test(run("renderParentsView()")));
  asUser(admin); run("PAR.list = null; PAR.search = ''; PAR.tab = 'parents'"); run("renderParList()"); await tick();
  t("T19 the Administrator's parent list starts empty with a clear first step", /No parent accounts yet/.test(run("renderParList()")));
  run("parOpenCreate()");
  t("T20 the create form has the child picker with every active student of the school", ctx.__modal.indexOf("pp-list") > -1 && /Create account/.test(ctx.__modal));
  E({ "pc-name": "Mrs Bello", "pc-phone": "08031112222", "pc-email": "", "pc-rel": "Mother", "pc-msg": {}, "pc-go": {}, "pp-class": "", "pp-q": "", "pp-list": { innerHTML: "" }, "pp-count": {} });
  run("PAR.pick = []; parDoCreate()");
  t("T21 creating without a child is stopped on the device", /at least one child/.test(ctx.__els["pc-msg"].textContent) && posts("portal-admin").length === 0);
  run("PAR.pick = [" + JSON.stringify(kids[0].id) + ", " + JSON.stringify(kids[1].id) + "]; parDoCreate()"); await tick();
  const pwMatch = /<span>Temporary password<\/span><code>([^<]+)<\/code>/.exec(ctx.__modal || "");
  t("T22 the account is created and the temporary password is shown ONCE, in a large box, with the portal address", !!pwMatch && pwMatch[1].length === 10 && /08031112222/.test(ctx.__modal) && /\?portal=parent/.test(ctx.__modal) && /shown only once/.test(ctx.__modal));
  run("PAR.list = null; renderParList()"); await tick(); html = run("renderParList()");
  t("T23 the list now shows the parent, both children, and Active", /Mrs Bello/.test(html) && /Hostile/.test(html) && /status-active/.test(html) && !/<img src=x onerror/.test(html) && !new RegExp(pwMatch[1]).test(html), "the password must never appear in the list");
  const pid = (await store.read((x) => x.listAccounts("PARENT")))[0].id;
  run("parOpen('" + pid + "')");
  t("T24 opening a parent shows children with Remove, a link picker, reset and deactivate", /Remove/.test(ctx.__modal) && /Link another child/.test(ctx.__modal) && /reset code/.test(ctx.__modal) && /Deactivate account/.test(ctx.__modal));
  run("parReset('" + pid + "')"); await tick();
  const code = /<span>Reset code<\/span><code>([^<]+)<\/code>/.exec(ctx.__modal || "");
  t("T25 'get a reset code' shows an 8-character one-time code once, with instructions", !!code && code[1].length === 8 && /works once/.test(ctx.__modal) && /24 hours/.test(ctx.__modal));
  run("parUnlink('" + pid + "', " + JSON.stringify(kids[1].id) + ")"); await tick();
  t("T26 removing a child unlinks them immediately", (await store.read((x) => x.listLinks(pid))).filter((l) => l.active).length === 1 && /no longer see/.test(lastToast()));
  E({ "po-msg": {}, "po-link": {} }); run("PAR.openId = '" + pid + "'; PAR.pick = [" + JSON.stringify(kids[1].id) + "]; parDoLink()"); await tick();
  t("T27 linking a child again works", (await store.read((x) => x.listLinks(pid))).filter((l) => l.active).length === 2 && lastToast() === "Child linked.");
  run("parSetActive('" + pid + "', false)"); await tick();
  t("T28 deactivating an account is confirmed and recorded", /signed out everywhere/.test(lastToast()) && (await store.read((x) => x.getAccount(pid))).active === false);
  asUser(principal); let t2 = false; try { run("PAR.tab='parents'; renderParList()"); } catch (e) { t2 = e.message === "PERMISSION_DENIED"; }
  t("T29 the Principal cannot manage parent accounts (announcements only)", t2);

  /* ---------------- announcements ---------------- */
  asUser(principal); run("PAR.tab = 'announce'"); html = run("renderParAnnounce()");
  t("T30 the Principal can message all parents or one class", /All parents/.test(html) && /Parents of one class/.test(html));
  await store.tx((x) => x.setAccountActive(pid, true));
  E({ "an-aud": "PARENTS", "an-class": { value: armId }, "an-title": "Resumption", "an-body": "School resumes on 8 January.", "an-msg": {}, "an-go": {} }); run("parSendAnnouncement()"); await tick();
  t("T31 sending reports how many parent accounts were alerted", /Sent\. 1 parent account\(s\) were alerted\./.test(lastToast()) && ctx.__els["an-title"].value === "", lastToast());
  asUser(teacher); html = run("renderParAnnounce()");
  t("T32 a Form Teacher may only message their own class (no 'all parents' option)", !/All parents/.test(html) && /Parents of my class/.test(html));
  E({ "an-aud": "CLASS", "an-class": { value: armId }, "an-title": "Trip", "an-body": "Museum visit on Friday.", "an-msg": {}, "an-go": {} }); run("parSendAnnouncement()"); await tick();
  t("T33 ...and can send it to that class", /alerted/.test(lastToast()));
  E({ "an-aud": "PARENTS", "an-class": { value: "" }, "an-title": "x", "an-body": "y", "an-msg": {}, "an-go": {} }); run("parSendAnnouncement()"); await tick();
  t("T34 the server refuses a Form Teacher who forces 'all parents'", /Only the Principal or an Administrator/.test(ctx.__els["an-msg"].textContent));
  E({ "an-aud": "PARENTS", "an-class": { value: "" }, "an-title": "", "an-body": "", "an-msg": {}, "an-go": {} }); run("parSendAnnouncement()");
  t("T35 an empty announcement is stopped on the device", /title and a message/.test(ctx.__els["an-msg"].textContent));
  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error("HARNESS ERROR", e); process.exit(2); });
