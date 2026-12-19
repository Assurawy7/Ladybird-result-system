/* Two real browsers + the REAL state-save/state-get code (in-memory database).
   Reproduces "someone else's update erased mine" with the OLD app, then shows the
   fixed app keeps everyone's work. Also measures the photo-loading screen flicker.
   Needs: npm i -D playwright   (skips if absent).  Run: npm run test:sync
   OLD_ROOT=/path/to/old/project node tests/concurrency-browser.test.js  -> also runs the old-app comparison */
const fs = require("fs"), vm = require("vm"), path = require("path"), http = require("http"), Module = require("module");
const R = path.join(__dirname, "..");
const OLD_ROOT = process.env.OLD_ROOT || "";
let pw; try { pw = require("playwright"); } catch (e) { try { pw = require("/opt/npm-tools/node_modules/playwright"); } catch (e2) { console.log("SKIP: Playwright not installed."); process.exit(0); } }
let pass = 0, fail = 0; const t = (n, c, x) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c || !x ? "" : "  -> " + x)); };
const clone = (v) => JSON.parse(JSON.stringify(v));
const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

/* ---- the real server code, with an in-memory database and cookie = user id ---- */
const CUR = { DB: null, gate: { open: true } };
{ const orig = Module._load;
  Module._load = function (rq, ...a) {
    if (rq === "@neondatabase/serverless") return { Pool: class {}, neonConfig: {} };
    if (rq === "ws") return function () {};
    if (rq === "bcryptjs") return { hash: async (p) => "h:" + p, compare: async () => true };
    if (rq === "./_db") return {
      query: async (sql) => {
        const DB = CUR.DB;
        if (/SELECT revision, updated_at FROM school_state/.test(sql)) return { rows: [{ revision: DB.revision, updated_at: "t" + DB.revision }] };
        if (/SELECT state, revision, updated_at FROM school_state/.test(sql)) { DB.reads = (DB.reads || 0) + 1; DB.readBytes = (DB.readBytes || 0) + JSON.stringify(DB.state).length; return { rows: [{ state: JSON.parse(JSON.stringify(DB.state)), revision: DB.revision, updated_at: "t" + DB.revision }] }; }
        if (/jsonb_array_elements/.test(sql)) return { rows: [{}] };
        if (/information_schema\.columns/.test(sql)) return { rows: [{ column_name: "request_hash" }, { column_name: "response" }] };   // this fake school is fully migrated (migration 0008 applied)
        throw new Error("unexpected sql " + sql.slice(0, 60));
      },
      withTransaction: async (fn) => { const DB = CUR.DB; const snap = { s: JSON.stringify(DB.state), r: DB.revision };
        return fn({ query: async (sql, p) => { if (/to_regclass\('public\.invoices'\)/.test(sql)) return { rows: [{ t: null }] };   /* slice 3 guard: this fake school has no fees tables */ if (/SELECT session_id, term_id FROM term_archives/.test(sql)) return { rows: [] }; if (/SELECT user_id, request_hash, response FROM sync_ops_applied/.test(sql)) return { rows: [] }; if (/INSERT INTO sync_ops_applied/.test(sql)) return { rows: [] }; if (/SELECT revision, updated_at/.test(sql)) return { rows: [{ revision: snap.r, updated_at: "t" + snap.r }] }; if (/SELECT state FROM/.test(sql)) { DB.reads = (DB.reads || 0) + 1; DB.readBytes = (DB.readBytes || 0) + snap.s.length; return { rows: [{ state: JSON.parse(snap.s) }] }; } if (/UPDATE school_state/.test(sql)) { DB.state = JSON.parse(p[0]); DB.revision = p[1]; return { rows: [{ updated_at: "t" + p[1] }] }; } throw new Error("sql"); } }); } };
    if (rq === "./_auth") { const cookieUser = (h) => { const m = /ladybird_session=([^;]+)/.exec((h && (h.cookie || h.Cookie)) || ""); return m ? decodeURIComponent(m[1]) : null; };
      return { SESSION_COOKIE: "ladybird_session", parseCookies: (h) => { const u = cookieUser(h); return u ? { ladybird_session: u } : {}; }, getUserIdForToken: async (tok) => tok,
        getAuthedUser: async (event, st) => { const id = cookieUser(event.headers); const u = id && (st.users || []).find((x) => x.id === id && x.active); return u ? { user: u } : null; },
        hashPassword: async (p) => "h:" + p, getAuthedUserLight: async () => null, isWholeSchoolRole: (r) => ["SUPER_ADMIN", "ADMIN", "PRINCIPAL", "ACADEMIC_SUPERVISOR"].indexOf(r) > -1 }; }
    return orig.call(this, rq, ...a);
  }; }
const stateGet = require(R + "/netlify/functions/state-get.js").handler;
const stateSave = require(R + "/netlify/functions/state-save.js").handler;

/* ---- build a realistic school (real engine) ---- */
function buildSchool(n, photos) {
  const ctx = { console, Date, JSON, Promise, Object, Array, Math, Set, String, Number, document: { getElementById: () => null, querySelectorAll: () => [], addEventListener() {}, createElement: () => ({ style: {} }), body: { appendChild() {} } },
    localStorage: { setItem() {}, getItem() { return null; }, removeItem() {} }, navigator: { onLine: true }, window: { addEventListener() {}, confirm: () => true }, alert() {}, setTimeout: () => 0, clearTimeout() {}, setInterval() { return 1; }, clearInterval() {}, fetch: () => Promise.reject(new Error("x")) };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(R + "/app.js", "utf8"), ctx); vm.runInContext(fs.readFileSync(R + "/tests/helpers/class-world.js", "utf8"), ctx);
  return JSON.parse(vm.runInContext(`(function(){ var w = __buildClass("Junior Secondary", ${n}, {});
    var t = state.users.filter(function(u){return u.username==="teacherc";})[0]; t.active = true;
    state.teacherAssignments = ["cw0"].map(function(sid){ return { id: uid("ta"), teacherId: t.id, subjectId: sid, classArmId: w.armId, sessionId: state.currentSessionId, termId: state.currentTermId, active: true }; });
    state.formTeacherAssignments = [{ id: uid("fta"), teacherId: t.id, classArmId: w.armId, active: true }];
    ${photos ? 'state.students.forEach(function(s){ s.photo = "@media"; });' : ""}
    var s = JSON.parse(JSON.stringify(state)); delete s.currentUser; delete s.view; delete s.viewParams;
    s.users.forEach(function(u){ u.active = true; });
    return JSON.stringify({ state: s, armId: w.armId, sessionId: w.sessionId, termId: w.termId, teacherId: t.id, adminId: state.users.filter(function(u){return u.role==="ADMIN";})[0].id }); })()`, ctx));
}

/* ---- serve a project folder + the real functions ---- */
function startServer(root) {
  const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
  const server = http.createServer(async (q, r) => {
    const url = new URL(q.url, "http://x");
    if (url.pathname.startsWith("/.netlify/functions/")) {
      const name = url.pathname.split("/").pop(); const chunks = []; for await (const c of q) chunks.push(c);
      const event = { httpMethod: q.method, headers: q.headers, queryStringParameters: Object.fromEntries(url.searchParams), body: Buffer.concat(chunks).toString() };
      const send = (code, obj) => { r.statusCode = code; r.setHeader("Content-Type", "application/json"); r.end(typeof obj === "string" ? obj : JSON.stringify(obj)); };
      const sendRes = (x) => { r.statusCode = x.statusCode; Object.entries(x.headers || {}).forEach(([k, v]) => r.setHeader(k, v)); r.end(x.isBase64Encoded ? Buffer.from(x.body, "base64") : x.body); };   // honours gzip like Netlify does
      try {
        if (name === "state-get") return sendRes(await stateGet(event));
        if (name === "state-save") return sendRes(await stateSave(event));
        if (name === "auth-session") { const m = /ladybird_session=([^;]+)/.exec(q.headers.cookie || ""); const u = m && CUR.DB.state.users.find((x) => x.id === decodeURIComponent(m[1])); return send(200, u ? { ok: true, authenticated: true, user: { id: u.id, name: u.name, role: u.role, username: u.username } } : { ok: true, authenticated: false }); }
        if (name === "media-get") { while (!CUR.gate.open) await new Promise((ok) => setTimeout(ok, 20)); await new Promise((ok) => setTimeout(ok, 25)); return send(200, { ok: true, found: true, dataUrl: PNG }); }
        if (name === "media-save" || name === "media-delete") return send(200, { ok: true });
      } catch (e) { return send(500, { ok: false, error: String(e.message) }); }
      return send(404, { ok: false });
    }
    const f = path.join(root, url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname));
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; return r.end(""); }
    r.setHeader("Content-Type", mime[path.extname(f)] || "text/plain"); r.end(fs.readFileSync(f));
  });
  return new Promise((ok) => server.listen(0, "127.0.0.1", () => ok({ server, BASE: "http://127.0.0.1:" + server.address().port })));
}

(async () => {
  const browser = await pw.chromium.launch({ args: ["--no-sandbox"] });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const openUser = async (BASE, userId) => { const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } }); await ctx.addCookies([{ name: "ladybird_session", value: userId, url: BASE }]);
    const page = await ctx.newPage(); page.errs = []; page.on("pageerror", (e) => page.errs.push(e.message));
    await page.goto(BASE + "/index.html"); await page.waitForFunction(() => window.state && state.currentUser && state.students && state.students.length, null, { timeout: 15000 }); return page; };
  const saved = (page) => page.waitForFunction(() => !saveTimer && !_saveInFlight && !_pendingSave, null, { timeout: 15000 });

  async function scenarios(label, root, isNew) {
    const { server, BASE } = await startServer(root);
    const W = buildSchool(30, false); CUR.DB = { state: W.state, revision: 5 }; require(R + "/netlify/functions/_cache.js").clear(); CUR.gate.open = true;
    const A = await openUser(BASE, W.teacherId), B = await openUser(BASE, W.adminId);
    await B.evaluate(() => { stopLiveSync(); window.pollOnce = function () {}; });         // admin's screen goes stale (tab in background / typing pause)
    const k = (sid) => sid + "::" + W.sessionId + "::" + W.termId;
    const sid0 = W.state.students[0].id, sid1 = W.state.students[1].id, sid2 = W.state.students[2].id;

    // S1: teacher changes a score on screen; admin's stale screen then saves something unrelated
    await A.evaluate(() => goto("score-entry")); await A.waitForSelector(".score-input");
    await A.locator(".score-input").first().fill("9"); await A.locator(".score-input").first().dispatchEvent("change"); await A.waitForFunction(() => saveTimer || _saveInFlight || document.getElementById("save-indicator") && /saved/i.test(document.getElementById("save-indicator").textContent)); await saved(A); await wait(300);
    const initial = {}; W.state.scores.forEach((r) => { initial[r.id] = JSON.stringify(r.components); });
    const changed = () => CUR.DB.state.scores.filter((r) => initial[r.id] !== JSON.stringify(r.components));   // records the teacher changed
    let theId = null;
    const scoreOf = () => { if (!theId) { const c = changed(); if (c.length) theId = c[0].id; } const r = CUR.DB.state.scores.find((x) => x.id === theId); return r && Object.values(r.components); };
    const teacherSaved = (scoreOf() || []).indexOf(9) > -1;
    await B.evaluate(() => { state.school.motto = "Motto set by the admin"; scheduleSave(); }); await saved(B);
    t(`[${label}] the teacher's score reached the database first`, teacherSaved);
    t(`[${label}] S1 admin's stale save keeps the teacher's newer score`, (scoreOf() || []).indexOf(9) > -1);
    t(`[${label}] S1 ...and the admin's own change is saved too`, CUR.DB.state.school.motto === "Motto set by the admin");

    // S2: same student's comment record: Form Teacher writes theirs, stale Principal-side admin writes the other field
    await A.evaluate(({ key }) => { state.studentComments[key] = Object.assign({}, state.studentComments[key] || {}, { formTeacherComment: "Written by the form teacher" }); scheduleSave(); }, { key: k(sid1) }); await saved(A);
    await B.evaluate(({ key }) => { state.studentComments[key] = Object.assign({}, state.studentComments[key] || {}, { principalComment: "Written by the principal" }); scheduleSave(); }, { key: k(sid1) }); await saved(B);
    const cm = CUR.DB.state.studentComments[k(sid1)] || {};
    t(`[${label}] S2 both people's comments on the same student survive`, cm.formTeacherComment === "Written by the form teacher" && cm.principalComment === "Written by the principal", JSON.stringify(cm));

    // S3: teacher saves a comment; stale admin deletes a different student
    await A.evaluate(({ key }) => { state.studentComments[key] = { formTeacherComment: "Another one" }; scheduleSave(); }, { key: k(sid2) }); await saved(A);
    await B.evaluate(({ sid }) => { state.students = state.students.filter((s) => s.id !== sid); scheduleSave(); }, { sid: W.state.students[10].id }); await saved(B);
    t(`[${label}] S3 the admin's deletion sticks (deleted student does not come back)`, !CUR.DB.state.students.some((s) => s.id === W.state.students[10].id));
    t(`[${label}] S3 ...and the teacher's comment written meanwhile is still there`, (CUR.DB.state.studentComments[k(sid2)] || {}).formTeacherComment === "Another one");
    const errs = A.errs.length + B.errs.length;
    await A.context().close(); await B.context().close(); server.close();
    return errs;
  }

  /* ---------- the OLD app: reproduce the reported bug ---------- */
  if (OLD_ROOT) {
    const before = { pass, fail }; pass = 0; fail = 0;
    const origT = t; const log = [];
    const errs = await scenarios("OLD app", OLD_ROOT, false);
    const oldResults = { pass, fail }; pass = before.pass; fail = before.fail;
    console.log(`\n(OLD app: ${oldResults.fail} of ${oldResults.pass + oldResults.fail} protections FAILED - this is the bug you reported being reproduced)\n`);
    pass += oldResults.fail >= 2 ? 1 : 0; fail += oldResults.fail >= 2 ? 0 : 1;
    console.log(oldResults.fail >= 2 ? "PASS the old app really does lose people's work in these scenarios" : "FAIL could not reproduce the old bug");
  }

  /* ---------- the FIXED app ---------- */
  await scenarios("FIXED app", R, true);

  /* ---------- photo loading: no full-screen redraws ---------- */
  async function photoRun(label, root) {
    const { server, BASE } = await startServer(root);
    const W = buildSchool(40, true); CUR.DB = { state: W.state, revision: 5 }; require(R + "/netlify/functions/_cache.js").clear(); CUR.gate.open = false;
    const P = await openUser(BASE, W.adminId);
    await P.evaluate(() => goto("students")); await P.waitForSelector(".data-table tbody tr");
    await P.evaluate(() => { window.__renders = 0; var o = renderApp; renderApp = function () { window.__renders++; return o.apply(this, arguments); }; document.querySelector(".data-table").setAttribute("data-probe", "1"); window.__tbody = document.querySelector(".data-table tbody"); });
    CUR.gate.open = true;
    await P.waitForFunction(() => document.querySelectorAll("img.avatar-photo").length >= 40 || (window.__renders > 0 && Object.keys(_mediaUnloaded).length === 0 && document.querySelectorAll("img.avatar-photo").length > 0), null, { timeout: 20000 });
    await wait(600);
    const r = await P.evaluate(() => ({ renders: window.__renders, imgs: document.querySelectorAll("img.avatar-photo[src^='data:image']").length, initials: document.querySelectorAll("div.avatar-fallback").length, sameTable: document.body.contains(window.__tbody), probe: !!document.querySelector("[data-probe]") }));
    await P.context().close(); server.close(); return r;
  }
  if (OLD_ROOT) { const o = await photoRun("OLD", OLD_ROOT); console.log(`\n(OLD app while 40 photos load: ${o.renders} full-screen redraws, table rebuilt: ${!o.sameTable})`); t("the old app redraws the whole screen while photos load (the flicker you saw)", o.renders >= 1 && !o.sameTable); }
  const n = await photoRun("FIXED", R);
  t("[FIXED] all 40 photos appear", n.imgs === 40 && n.initials === 0, JSON.stringify(n));
  t("[FIXED] zero full-screen redraws while photos load", n.renders === 0, "renders=" + n.renders);
  t("[FIXED] the table on screen is the same element throughout (nothing flickered or rebuilt)", n.sameTable && n.probe);

  await browser.close();
  console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})();
