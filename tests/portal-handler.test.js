/* Slice 4 - parent sign-in, parent API, staff parent-admin and attendance endpoints over HTTP (mocked auth/throttle, in-memory store). */
const path = require("path"), Module = require("module");
const R = path.join(__dirname, "..");
const suite = require("./helpers/portal-suite");
const { createPortalMemoryStore } = require("./helpers/portal-memory-store");
const STAFF = { tSA: { id: "sa", role: "SUPER_ADMIN", name: "Boss" }, tAD: { id: "ad", role: "ADMIN", name: "Adm" }, tTA: { id: "tA", role: "TEACHER", name: "Form A" }, tTB: { id: "tB", role: "TEACHER", name: "Form B" }, tPN: { id: "pn", role: "PRINCIPAL", name: "Prin" } };
let store = null, boom = false, notMigrated = false; const fails = {};
const clock = () => new Date("2026-12-10T09:00:00Z");
// HTTP attendance handlers use the real service clock; keep the test register inside the teacher correction window.
const ATT_DATE = new Date().toISOString().slice(0, 10);
{ const o = Module._load; Module._load = function (rq, ...a) {
  if (rq === "./_auth") return {
    hashPassword: async (p) => "H:" + p, verifyPassword: async (p, h) => h === "H:" + p, getClientIp: (e) => (e.headers || {})["x-nf-client-connection-ip"] || "9.9.9.9",
    parseCookies: (h) => { const o2 = {}; String((h || {}).cookie || "").split(";").forEach((c) => { const i = c.indexOf("="); if (i > 0) o2[c.slice(0, i).trim()] = decodeURIComponent(c.slice(i + 1).trim()); }); return o2; },
    getAuthedUserLight: async (e) => { const m = /ladybird_session=(\w+)/.exec((e.headers || {}).cookie || ""); const u = m && STAFF[m[1]]; return u ? { userId: u.id, user: Object.assign({}, u) } : null; } };
  if (rq === "./_throttle") return { ensureTable: async () => {}, lockedSeconds: async (k, limit) => ((fails[k] || 0) >= limit ? 600 : 0), recordFailure: async (k) => { fails[k] = (fails[k] || 0) + 1; }, clearKey: async (k) => { delete fails[k]; } };
  if (rq === "./_portal-store-pg") return { createPortalPgStore: () => ({ read: (fn) => { if (notMigrated) { const e = new Error("x"); e.code = "42P01"; throw e; } if (boom) throw new Error("password=hunter2 host=db.internal"); return store.read(fn); }, tx: (fn) => { if (boom) throw new Error("password=hunter2 host=db.internal"); return store.tx(fn); } }) };
  if (rq === "./_reportcard-vm") return { published: async (f, sid) => (sid === "s1" ? [{ sessionId: "ses1", termId: "t1", termName: "First Term" }] : []), reportCardHtml: async (f, sid, s, t) => (sid === "s1" && t === "t1" ? "<div>CARD " + sid + "</div>" : null) };
  if (rq === "./_db" || rq === "@neondatabase/serverless" || rq === "bcryptjs") return { query: async () => ({ rows: [] }), Pool: class {} };
  return o.call(this, rq, ...a); }; }
const H = { auth: require(R + "/netlify/functions/portal-auth.js").handler, api: require(R + "/netlify/functions/portal-api.js").handler, admin: require(R + "/netlify/functions/portal-admin.js").handler, att: require(R + "/netlify/functions/attendance.js").handler };
let pass = 0, fail = 0; const t = (n, c, x) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c || !x ? "" : "  -> " + String(x).slice(0, 250))); };
const HOST = "school.example.com";
const hdr = (cookie, extra) => Object.assign({ cookie: cookie || "", host: HOST, origin: "https://" + HOST, "x-nf-client-connection-ip": "1.2.3.4", "user-agent": "test" }, extra || {});
const get = (h, cookie, qs) => H[h]({ httpMethod: "GET", headers: hdr(cookie), queryStringParameters: qs || {} });
const post = (h, cookie, body, extra) => H[h]({ httpMethod: "POST", headers: hdr(cookie, extra), body: typeof body === "string" ? body : JSON.stringify(body) });
const j = (r) => JSON.parse(r.body);
const cookieOf = (r) => { const c = r.headers["Set-Cookie"]; return c ? c.split(";")[0] : ""; };

(async () => {
  store = createPortalMemoryStore(suite.refs(), { now: clock, fullState: {} });
  // staff creates two parents over HTTP
  let r = await post("admin", "ladybird_session=tAD", { action: "parent-create", name: "Mrs Bello", phone: "08031112222", studentIds: ["s1"], relationship: "Mother" });
  const created = j(r);
  t("H1 staff (Administrator) creates a parent over HTTP; the one-time password is returned once", r.statusCode === 200 && created.ok && created.temporaryPassword.length === 10 && created.account.mustChangePassword === true, r.body);
  r = await post("admin", "ladybird_session=tAD", { action: "parent-create", name: "Mr Ade", phone: "08077778888", studentIds: ["s4"] }); const created2 = j(r);
  t("H2 staff endpoints: signed-out 401; Teacher / Principal 403; invalid JSON 400; unknown action 400; cross-site 403", (await post("admin", "", { action: "parent-create" })).statusCode === 401 && (await post("admin", "ladybird_session=tTA", { action: "parent-create", name: "x", phone: "1", studentIds: ["s1"] })).statusCode === 403 && (await post("admin", "ladybird_session=tPN", { action: "parent-create", name: "x", phone: "1", studentIds: ["s1"] })).statusCode === 403 && (await post("admin", "ladybird_session=tAD", "{nope")).statusCode === 400 && (await post("admin", "ladybird_session=tAD", { action: "x" })).statusCode === 400 && (await post("admin", "ladybird_session=tAD", { action: "parent-create", name: "x", phone: "1", studentIds: ["s1"] }, { origin: "https://evil.example.net" })).statusCode === 403);
  const listed = await get("admin", "ladybird_session=tAD", { action: "parents" });
  t("H3 the parent list never contains password hashes or reset codes", listed.statusCode === 200 && !/passwordHash|H:|codeHash|temporaryPassword/.test(listed.body) && j(listed).parents.length === 2);

  // ---- sign-in
  r = await post("auth", "", { action: "login", identifier: created.username, password: created.temporaryPassword });
  const ck = r.headers["Set-Cookie"]; const pc = cookieOf(r);
  t("H4 parent sign-in sets an HttpOnly, Secure, SameSite session cookie and returns no password", r.statusCode === 200 && /^ladybird_portal=[0-9a-f]{64}/.test(ck) && /HttpOnly/.test(ck) && /Secure/.test(ck) && /SameSite=Lax/.test(ck) && /Expires=/.test(ck) && !/password/i.test(r.body.replace(/mustChangePassword/g, "")));
  t("H5 GET /portal-auth tells a signed-in parent who they are, and a stranger 401", (await get("auth", pc)).statusCode === 200 && j(await get("auth", pc)).account.name === "Mrs Bello" && (await get("auth", "")).statusCode === 401 && (await get("auth", "ladybird_portal=" + "a".repeat(64))).statusCode === 401);
  r = await get("api", pc, { action: "children" });
  t("H6 with a temporary password the API is locked until a new one is chosen (403 MUST_CHANGE_PASSWORD)", r.statusCode === 403 && j(r).code === "MUST_CHANGE_PASSWORD");
  t("H7 changing the password over HTTP: wrong current 401, weak 400, good 200", (await post("auth", pc, { action: "change-password", currentPassword: "nope", newPassword: "A-good-pass-1" })).statusCode === 401 && (await post("auth", pc, { action: "change-password", currentPassword: created.temporaryPassword, newPassword: "short" })).statusCode === 400 && (await post("auth", pc, { action: "change-password", currentPassword: created.temporaryPassword, newPassword: "A-good-pass-1" })).statusCode === 200);
  r = await get("api", pc, { action: "children" });
  t("H8 afterwards the parent sees their child (and only that child)", r.statusCode === 200 && j(r).children.length === 1 && j(r).children[0].name === "Aisha Bello" && j(r).children[0].classLabel === "JSS 1A");
  const ownTimetable = await get("api", pc, { action: "timetable", studentId: "s1" });
  t("H8a a parent can request only their linked child's class timetable", ownTimetable.statusCode === 200 && Array.isArray(j(ownTimetable).slots));
  const otherTimetable = await get("api", pc, { action: "timetable", studentId: "s4" });
  t("H8b a parent cannot request another family's class timetable by guessing a student ID", otherTimetable.statusCode === 404);
  t("H9 a staff cookie does nothing on the parent API (staff and parents are separate worlds)", (await get("api", "ladybird_session=tSA", { action: "children" })).statusCode === 401 && (await get("api", "ladybird_session=tAD", { action: "fees", studentId: "s1" })).statusCode === 401);
  t("H10 and a parent cookie does nothing on staff endpoints", (await get("admin", pc, { action: "parents" })).statusCode === 401 && (await get("att", pc, { action: "register", classArmId: "jss1a", date: ATT_DATE })).statusCode === 401);

  // ---- isolation over HTTP
  const other = await get("api", pc, { action: "fees", studentId: "s4" }), ghost = await get("api", pc, { action: "fees", studentId: "ghost" });
  t("H11 another family's child and a made-up id give the SAME 404 (no way to probe)", other.statusCode === 404 && ghost.statusCode === 404 && other.body === ghost.body);
  t("H12 results, report card, attendance and receipts of someone else's child are all refused", (await get("api", pc, { action: "results", studentId: "s4" })).statusCode === 404 && (await get("api", pc, { action: "report-card", studentId: "s4", sessionId: "ses1", termId: "t1" })).statusCode === 404 && (await get("api", pc, { action: "attendance", studentId: "s4" })).statusCode === 404 && (await get("api", pc, { action: "receipt", id: "ghost" })).statusCode === 404);
  r = await get("api", pc, { action: "report-card", studentId: "s1", sessionId: "ses1", termId: "t1" });
  t("H13 a published report card is delivered; an unpublished term is a 404", r.statusCode === 200 && /CARD s1/.test(j(r).html) && (await get("api", pc, { action: "report-card", studentId: "s1", sessionId: "ses1", termId: "t2" })).statusCode === 404);
  t("H14 unknown action 400; POST mark-read works; cross-site POST refused", (await get("api", pc, { action: "nope" })).statusCode === 400 && (await post("api", pc, { action: "mark-read", ids: [] })).statusCode === 200 && (await post("api", pc, { action: "mark-read", ids: [] }, { origin: "https://evil.example.net" })).statusCode === 403);

  // ---- sign-in protection
  for (let i = 0; i < 8; i++) r = await post("auth", "", { action: "login", identifier: created2.username, password: "wrong-" + i }, { "x-nf-client-connection-ip": "5.5.5.5" });
  const wrongMsg = j(r).error;
  r = await post("auth", "", { action: "login", identifier: created2.username, password: created2.temporaryPassword }, { "x-nf-client-connection-ip": "5.5.5.5" });
  t("H15 after 8 wrong attempts the account+connection is paused (429 with Retry-After) - even the right password waits", r.statusCode === 429 && !!r.headers["Retry-After"] && /wait/.test(j(r).error));
  r = await post("auth", "", { action: "login", identifier: created2.username, password: created2.temporaryPassword }, { "x-nf-client-connection-ip": "6.6.6.6" });
  t("H16 ...but the real owner on another connection can still sign in", r.statusCode === 200);
  r = await post("auth", "", { action: "login", identifier: "nobody", password: "zzzzzzzz" });
  t("H17 an unknown user and a wrong password give the same answer (no account probing)", r.statusCode === 401 && j(r).error === wrongMsg, j(r).error + " vs " + wrongMsg);
  t("H18 sign-in: cross-site refused, invalid JSON 400, GET-only sign-out not possible, PUT 405", (await post("auth", "", { action: "login", identifier: "x", password: "y" }, { origin: "https://evil.example.net" })).statusCode === 403 && (await post("auth", "", "{bad")).statusCode === 400 && (await H.auth({ httpMethod: "PUT", headers: hdr("") })).statusCode === 405);

  // ---- reset by code, over HTTP
  const acc = (await store.read((x) => x.listAccounts("PARENT"))).find((a) => a.username === created.username);
  r = await post("admin", "ladybird_session=tAD", { action: "parent-reset-code", accountId: acc.id }); const code = j(r).code;
  t("H19 staff issue a one-time reset code over HTTP", r.statusCode === 200 && code.length === 8 && (await post("admin", "ladybird_session=tTA", { action: "parent-reset-code", accountId: acc.id })).statusCode === 403);
  t("H20 the parent resets with the code (wrong code 400, right code 200, then the old session is dead)", (await post("auth", "", { action: "reset", identifier: created.username, code: "WRONGCODE", newPassword: "Another-pass-2" })).statusCode === 400 && (await post("auth", "", { action: "reset", identifier: created.username, code: code, newPassword: "Another-pass-2" })).statusCode === 200 && (await get("api", pc, { action: "children" })).statusCode === 401);
  r = await post("auth", "", { action: "login", identifier: created.username, password: "Another-pass-2" }); const pc2 = cookieOf(r);
  r = await post("auth", pc2, { action: "logout" });
  t("H21 sign-out clears the cookie and ends the session", r.statusCode === 200 && /Expires=Thu, 01 Jan 1970/.test(r.headers["Set-Cookie"]) && (await get("api", pc2, { action: "children" })).statusCode === 401);

  // ---- attendance over HTTP
  const reg = await get("att", "ladybird_session=tTA", { action: "register", classArmId: "jss1a", date: ATT_DATE });
  t("H22 attendance: the Form Teacher opens their register", reg.statusCode === 200 && j(reg).students.length === 3 && j(reg).exists === false);
  const marks = j(reg).students.map((s) => ({ studentId: s.id, status: s.id === "s1" ? "A" : "P" }));
  r = await post("att", "ladybird_session=tTA", { action: "save", classArmId: "jss1a", date: ATT_DATE, marks });
  t("H23 ...saves it; the absent child's parent gets an alert", r.statusCode === 200 && j(r).created === true, r.statusCode+" "+r.body);
  const login2 = await post("auth", "", { action: "login", identifier: created.username, password: "Another-pass-2" });
  t("H24 the parent's alert appears (absence of their child only)", (await get("api", cookieOf(login2), { action: "notifications" })).body.indexOf("Aisha Bello was marked absent") > -1);
  t("H25 attendance permissions over HTTP: signed-out 401, other class's teacher 403, cross-site 403, bad action 400", (await get("att", "", { action: "register", classArmId: "jss1a", date: ATT_DATE })).statusCode === 401 && (await get("att", "ladybird_session=tTB", { action: "register", classArmId: "jss1a", date: ATT_DATE })).statusCode === 403 && (await post("att", "ladybird_session=tTA", { action: "save", classArmId: "jss1a", date: ATT_DATE, marks }, { origin: "https://evil.example.net" })).statusCode === 403 && (await post("att", "ladybird_session=tTA", { action: "delete" })).statusCode === 400);
  const termResponse = await get("att", "ladybird_session=tTA", { action: "term-summary", classArmId: "jss1a" }); const summaryResponse = await get("att", "ladybird_session=tTA", { action: "summary", classArmId: "jss1a", from: ATT_DATE, to: ATT_DATE });
  t("H26 term summary + summary endpoints work for the Form Teacher", j(termResponse).totalDays === 1 && j(summaryResponse).registers === 1, termResponse.statusCode+" "+termResponse.body+"; "+summaryResponse.statusCode+" "+summaryResponse.body);

  // ---- failures
  notMigrated = true; r = await get("api", pc2.replace(/.*/, "ladybird_portal=" + "b".repeat(64)), { action: "children" });
  t("H27 if migration 0004 is missing: a friendly 503, not a crash", r.statusCode === 503 && j(r).code === "NOT_MIGRATED" && /migration 0004/.test(j(r).error)); notMigrated = false;
  boom = true; r = await get("att", "ladybird_session=tTA", { action: "register", classArmId: "jss1a", date: ATT_DATE });
  t("H28 an unexpected error is a generic 500 with NO internal detail", r.statusCode === 500 && !/hunter2|db\.internal|password/.test(r.body)); boom = false;
  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error("HARNESS ERROR", e); process.exit(2); });
