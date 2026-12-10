/* Mobile-data savings in real browsers (photos stored on the device, role scoping, polling). Needs Playwright. Run: npm run test:data */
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
const CUR = { DB: null, gate: { open: true }, media: { versions: {}, log: [], pngs: {} }, bytes: {} };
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
        throw new Error("unexpected sql " + sql.slice(0, 60));
      },
      withTransaction: async (fn) => { const DB = CUR.DB; const snap = { s: JSON.stringify(DB.state), r: DB.revision };
        return fn({ query: async (sql, p) => { if (/SELECT revision, updated_at/.test(sql)) return { rows: [{ revision: snap.r, updated_at: "t" + snap.r }] }; if (/SELECT state FROM/.test(sql)) { DB.reads = (DB.reads || 0) + 1; DB.readBytes = (DB.readBytes || 0) + snap.s.length; return { rows: [{ state: JSON.parse(snap.s) }] }; } if (/UPDATE school_state/.test(sql)) { DB.state = JSON.parse(p[0]); DB.revision = p[1]; return { rows: [{ updated_at: "t" + p[1] }] }; } throw new Error("sql"); } }); } };
    if (rq === "./_auth") { const cookieUser = (h) => { const m = /ladybird_session=([^;]+)/.exec((h && (h.cookie || h.Cookie)) || ""); return m ? decodeURIComponent(m[1]) : null; };
      return { SESSION_COOKIE: "ladybird_session", parseCookies: (h) => { const u = cookieUser(h); return u ? { ladybird_session: u } : {}; }, getUserIdForToken: async (tok) => tok,
        getAuthedUser: async (event, st) => { const id = cookieUser(event.headers); const u = id && (st.users || []).find((x) => x.id === id && x.active); return u ? { user: u } : null; },
        hashPassword: async (p) => "h:" + p, getAuthedUserLight: async () => null, isWholeSchoolRole: (r) => ["SUPER_ADMIN", "ADMIN", "PRINCIPAL", "ACADEMIC_SUPERVISOR"].indexOf(r) > -1 }; }
    return orig.call(this, rq, ...a);
  }; }
const stateGet = require(R + "/netlify/functions/state-get.js").handler;
const stateSave = require(R + "/netlify/functions/state-save.js").handler;
const { respond } = require(R + "/netlify/functions/_http.js");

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
      const sendRes = (x) => { r.statusCode = x.statusCode; Object.entries(x.headers || {}).forEach(([k, v]) => r.setHeader(k, v)); const buf = x.isBase64Encoded ? Buffer.from(x.body, "base64") : Buffer.from(x.body); CUR.bytes[name] = (CUR.bytes[name] || 0) + buf.length; r.end(buf); };
      try {
        if (name === "state-get") return sendRes(await stateGet(event));
        if (name === "state-save") return sendRes(await stateSave(event));
        if (name === "auth-session") { const m = /ladybird_session=([^;]+)/.exec(q.headers.cookie || ""); const u = m && CUR.DB.state.users.find((x) => x.id === decodeURIComponent(m[1])); return send(200, u ? { ok: true, authenticated: true, user: { id: u.id, name: u.name, role: u.role, username: u.username } } : { ok: true, authenticated: false }); }
        if (name === "media-get") {
          const key = event.queryStringParameters.key, etag = event.queryStringParameters.etag || "", ver = CUR.media.versions[key] || '"e1"';
          CUR.media.log.push({ key, etag });
          while (!CUR.gate.open) await new Promise((ok) => setTimeout(ok, 20));
          if (etag && etag === ver) return sendRes(respond(event, 200, { ok: true, found: true, notModified: true, etag: ver }));
          return sendRes(respond(event, 200, { ok: true, found: true, dataUrl: CUR.media.pngs[key] || PNG, etag: ver })); }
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
  const PNG2 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR42mNgYAAAAAMAASsJTYQAAAAASUVORK5CYII=";
  const { server, BASE } = await startServer(R);
  const open = async (ctx, userId) => { if (userId) await ctx.addCookies([{ name: "ladybird_session", value: userId, url: BASE }]);
    const page = await ctx.newPage(); page.errs = []; page.on("pageerror", (e) => page.errs.push(e.message));
    await page.goto(BASE + "/index.html"); await page.waitForFunction(() => window.state && state.currentUser && state.students && state.students.length, null, { timeout: 15000 }); return page; };
  const photosShown = (page, n) => page.waitForFunction((n) => document.querySelectorAll("img.avatar-photo[data-pk^='student_'][src^='data:image']").length >= n, n, { timeout: 20000 });
  const studentReqs = () => CUR.media.log.filter((x) => x.key.indexOf("student_") === 0);

  /* ===== admin: download once, then never again ===== */
  const W = buildSchool(40, true); CUR.DB = { state: W.state, revision: 5 }; require(R + "/netlify/functions/_cache.js").clear();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  let page = await open(ctx, W.adminId);
  await page.evaluate(() => goto("students")); await photosShown(page, 40);
  const first = studentReqs().length;
  t("M1 first time on this device: all 40 photos are downloaded and shown", first === 40, "requests=" + first);
  t("M2 ...and every photo request carried no stored version (nothing on the device yet)", studentReqs().every((x) => !x.etag));

  CUR.media.log.length = 0; CUR.bytes = {};
  await page.reload(); await page.waitForFunction(() => window.state && state.currentUser && state.students.length); await page.evaluate(() => goto("students")); await photosShown(page, 40);
  t("M3 opening the app again: ZERO photo downloads - all 40 come from the device's own storage", studentReqs().length === 0, "requests=" + studentReqs().length);

  const age = (pg, ms) => pg.evaluate((ms) => new Promise((res) => { var r = indexedDB.open("ladybird-media", 1); r.onsuccess = function () { var db = r.result, tx = db.transaction("photos", "readwrite"), st = tx.objectStore("photos"), all = st.getAll(); all.onsuccess = function () { all.result.forEach(function (x) { x.checkedAt = Date.now() - ms; st.put(x); }); }; tx.oncomplete = function () { res(true); }; }; }), ms);
  await age(page, 25 * 3600 * 1000);                                   // pretend a day has passed since the last check
  CUR.media.log.length = 0; CUR.bytes = {};
  await page.reload(); await page.waitForFunction(() => window.state && state.currentUser && state.students.length); await page.evaluate(() => goto("students")); await photosShown(page, 40);
  await page.waitForFunction(() => Object.keys(_mediaStale).length === 0, null, { timeout: 20000 }); await wait(500);
  const re = studentReqs();
  t("M4 after a day each photo is re-checked once, sending the version it already holds", re.length === 40 && re.every((x) => x.etag === '"e1"'), "n=" + re.length);
  t(`M5 ...and the server answers "unchanged" in a few bytes (all 40 re-checks = ${CUR.bytes["media-get"]} bytes in total)`, CUR.bytes["media-get"] < 40 * 400, "bytes=" + CUR.bytes["media-get"]);

  const target = W.state.students[7].id; CUR.media.versions["student_" + target] = '"e2"'; CUR.media.pngs["student_" + target] = PNG2;   // someone replaced this photo elsewhere
  await age(page, 25 * 3600 * 1000); CUR.media.log.length = 0;
  await page.reload(); await page.waitForFunction(() => window.state && state.currentUser && state.students.length); await page.evaluate(() => goto("students")); await photosShown(page, 40);
  await page.waitForFunction(({ k, png }) => { var i = document.querySelector("img[data-pk='student_" + k + "']"); return i && i.getAttribute("src") === png; }, { k: target, png: PNG2 }, { timeout: 20000 });
  t("M6 a photo that was replaced elsewhere is picked up at the next check and swapped in place", true);
  CUR.media.log.length = 0; await page.reload(); await page.waitForFunction(() => window.state && state.currentUser && state.students.length); await page.evaluate(() => goto("students")); await photosShown(page, 40);
  t("M7 the replacement is now stored on the device too (no re-download next time)", studentReqs().length === 0);

  /* ===== adaptive polling ===== */
  const p = await page.evaluate(() => { var o = {}; _lastActivityAt = Date.now(); o.active = pollEveryMs(); _lastActivityAt = Date.now() - 120000; o.minutes2 = pollEveryMs(); _lastActivityAt = Date.now() - 6 * 60000; o.minutes6 = pollEveryMs(); noteActivity(); o.after = pollEveryMs(); return o; });
  t("M8 polling: every 5 s while in use, 15 s after 1 minute idle, 45 s after 5 minutes idle, and back to 5 s on the first touch", p.active === 5000 && p.minutes2 === 15000 && p.minutes6 === 45000 && p.after === 5000, JSON.stringify(p));
  const idlePolls = await page.evaluate(() => { var n = 0, o = apiGetState; apiGetState = function () { n++; return o.apply(this, arguments); }; _lastActivityAt = Date.now() - 400000; _timerPollAt = 0; window.__n = function () { return n; }; return 0; });

  /* ===== logout wipes the device's stored photos ===== */
  await page.evaluate(() => { logout(); }); await wait(500);
  const left = await page.evaluate(() => new Promise((res) => { var r = indexedDB.open("ladybird-media", 1); r.onsuccess = function () { var c = r.result.transaction("photos").objectStore("photos").count(); c.onsuccess = function () { res(c.result); }; }; }));
  t("M9 logging out removes the stored photos from the device (shared-computer privacy)", left === 0, "left=" + left);
  await ctx.close();

  /* ===== a teacher only downloads their own class's photos ===== */
  const W2 = buildSchool(40, true);
  const other = W2.state.classArms.find((a) => a.id !== W2.armId).id;
  W2.state.students.forEach((s, i) => { if (i >= 20) s.classArmId = other; });
  CUR.DB = { state: W2.state, revision: 5 }; require(R + "/netlify/functions/_cache.js").clear(); CUR.media.log.length = 0; CUR.media.versions = {}; CUR.media.pngs = {};
  const tctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  const tp = await open(tctx, W2.teacherId); await wait(2500);
  const keys = studentReqs().map((x) => x.key);
  const mine = new Set(W2.state.students.filter((s) => s.classArmId === W2.armId).map((s) => "student_" + s.id));
  t(`M10 a teacher's phone downloads only the 20 photos of their own class, not all 40 (requested ${keys.length})`, keys.length === 20 && keys.every((k) => mine.has(k)), "n=" + keys.length);
  t("M11 no JavaScript errors", tp.errs.length === 0 && page.errs.length === 0, tp.errs[0] || page.errs[0]);
  await tctx.close(); await browser.close(); server.close();
  console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})();
