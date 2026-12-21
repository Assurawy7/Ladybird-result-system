/* Network/Neon transfer: building blocks + a traffic simulation with the REAL state-get / state-save code
   and an in-memory database that counts every byte read out of "Neon". */
const fs = require("fs"), vm = require("vm"), path = require("path"), zlib = require("zlib"), Module = require("module");
const R = path.join(__dirname, "..");
let pass = 0, fail = 0; const t = (n, c, x) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c || !x ? "" : "  -> " + x)); };
const kb = (n) => (n / 1024).toFixed(0) + " KB", mb = (n) => (n / 1048576).toFixed(1) + " MB";

/* ---- module mocks (database + auth + object storage) ---- */
const DB = { state: null, revision: 1, stamp: 1, readBytes: 0, reads: 0 };
const TS = () => "s" + DB.stamp;   // like updated_at: changes with every write (and on a restore)
const R2 = { etags: { k1: '"e1"' }, calls: [] };
{ const orig = Module._load;
  Module._load = function (rq, ...a) {
    if (rq === "@neondatabase/serverless") return { Pool: class {}, neonConfig: {} };
    if (rq === "ws") return function () {};
    if (rq === "bcryptjs") return { hash: async (p) => "h:" + p, compare: async () => true };
    if (rq === "./_db") return {
      query: async (sql) => {
        if (/SELECT revision, updated_at FROM school_state/.test(sql)) return { rows: [{ revision: DB.revision, updated_at: TS() }] };
        if (/SELECT state, revision, updated_at FROM school_state/.test(sql)) { const j = JSON.stringify(DB.state); DB.readBytes += j.length; DB.reads++; return { rows: [{ state: JSON.parse(j), revision: DB.revision, updated_at: TS() }] }; }
        if (/jsonb_array_elements/.test(sql)) return { rows: [{}] };
        if (/state = '\{\}'::jsonb/.test(sql)) return { rows: [{ empty: false }] };
        throw new Error("sql " + sql.slice(0, 50)); },
      withTransaction: async (fn) => { const snap = { j: JSON.stringify(DB.state), r: DB.revision };
        return fn({ query: async (sql, p) => {
          if (/SELECT revision, updated_at/.test(sql)) return { rows: [{ revision: snap.r, updated_at: TS() }] };
          if (/SELECT state FROM/.test(sql)) { DB.readBytes += snap.j.length; DB.reads++; return { rows: [{ state: JSON.parse(snap.j) }] }; }
          if (/FROM term_archives/.test(sql)) return { rows: [] }; // no archived terms in this traffic simulation
          if (/FROM term_archive_restores/.test(sql)) return { rows: [] }; // no restored archives in this traffic simulation
          if (/UPDATE school_state/.test(sql)) { DB.state = JSON.parse(p[0]); DB.revision = p[1]; DB.stamp++; return { rows: [{ updated_at: TS() }] }; }
          throw new Error("sql"); } }); } };
    if (rq === "./_auth") { const who = (h) => { const m = /uid=([^;]+)/.exec((h && h.cookie) || ""); return m ? m[1] : null; };
      return { SESSION_COOKIE: "uid", parseCookies: (h) => (who(h) ? { uid: who(h) } : {}), getUserIdForToken: async (x) => x,
        getAuthedUser: async (e, st) => { const u = (st.users || []).find((x) => x.id === who(e.headers)); return u ? { user: u } : null; },
        hashPassword: async (p) => "h:" + p, isWholeSchoolRole: (r) => ["SUPER_ADMIN", "ADMIN", "PRINCIPAL", "ACADEMIC_SUPERVISOR"].indexOf(r) > -1, getAuthedUserLight: async (e) => { const id = who(e.headers); return id ? { userId: id, user: { id, role: "ADMIN", active: true } } : null; } }; }
    if (rq === "./_r2") return { getMedia: async (key, inm) => { R2.calls.push({ key, inm }); const et = R2.etags[key]; if (!et) return { found: false }; if (inm && inm === et) return { found: true, notModified: true, etag: et }; return { found: true, dataUrl: "data:image/jpeg;base64," + Buffer.alloc(30000, 7).toString("base64"), etag: et }; }, putMedia: async () => ({ etag: '"new"' }), deleteMedia: async () => {}, listKeys: async () => [] };
    return orig.call(this, rq, ...a);
  }; }
const cache = require(R + "/netlify/functions/_cache.js");
const { respond } = require(R + "/netlify/functions/_http.js");
const stateGet = require(R + "/netlify/functions/state-get.js").handler, stateSave = require(R + "/netlify/functions/state-save.js").handler;
const mediaGet = (() => { try { return require(R + "/netlify/functions/media-get.js").handler; } catch (e) { return null; } })();
const bodyOf = (res) => res.isBase64Encoded ? zlib.gunzipSync(Buffer.from(res.body, "base64")).toString() : res.body;
const wireBytes = (res) => res.isBase64Encoded ? Buffer.from(res.body, "base64").length : Buffer.byteLength(res.body);

/* ---- a realistic 300-student school from the real engine ---- */
const ctx = { console, Date, JSON, Promise, Object, Array, Math, Set, String, Number, document: { getElementById: () => null, querySelectorAll: () => [], addEventListener() {}, createElement: () => ({ style: {} }), body: { appendChild() {} } },
  localStorage: { setItem() {}, getItem() { return null; }, removeItem() {} }, navigator: { onLine: true }, window: { addEventListener() {}, confirm: () => true }, alert() {}, setTimeout: () => 0, clearTimeout() {}, setInterval() { return 1; }, clearInterval() {}, fetch: () => Promise.reject(new Error("x")) };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(R + "/app.js", "utf8"), ctx); vm.runInContext(fs.readFileSync(R + "/tests/helpers/class-world.js", "utf8"), ctx);
const school = JSON.parse(vm.runInContext(`(function(){ __buildClass("Junior Secondary", 400, {}); var s = JSON.parse(JSON.stringify(state)); delete s.currentUser; delete s.view; delete s.viewParams; s.users.forEach(function(u){u.active=true;}); return JSON.stringify(s); })()`, ctx));
const SIZE = JSON.stringify(school).length;
const teachers = school.users.filter((u) => u.role === "TEACHER").slice(0, 3).map((u) => u.id);
const admin = school.users.find((u) => u.role === "ADMIN").id;
const ev = (uid, extra) => Object.assign({ httpMethod: "GET", headers: { cookie: "uid=" + uid, "accept-encoding": "gzip, deflate" }, queryStringParameters: {} }, extra || {});

(async () => {
  /* ---------- building blocks ---------- */
  const small = respond(ev("x"), 200, { ok: true });
  t("T1 small replies are not compressed (no pointless overhead)", !small.isBase64Encoded && small.headers["Content-Type"] === "application/json" && JSON.parse(small.body).ok === true);
  const big = respond(ev("x"), 200, { ok: true, state: school });
  t(`T2 the school record is gzip-compressed for browsers that accept it (${kb(SIZE)} -> ${kb(wireBytes(big))})`, big.isBase64Encoded && big.headers["Content-Encoding"] === "gzip" && wireBytes(big) < SIZE / 8);
  t("T3 ...and it decompresses to exactly the same data", JSON.stringify(JSON.parse(bodyOf(big)).state) === JSON.stringify(school));
  const plain = respond({ headers: {} }, 200, { ok: true, state: school });
  t("T4 a client that does not accept gzip still gets plain JSON", !plain.isBase64Encoded && JSON.parse(plain.body).state.students.length === 400);

  cache.clear(); cache.setState(7, "t7", { a: 1 });
  t("T5 the cache returns a copy for the same revision + timestamp", JSON.stringify(cache.getState(7, "t7")) === '{"a":1}');
  t("T6 ...but never for a different revision, nor the SAME revision number with a different timestamp (e.g. a restored database)", cache.getState(8, "t7") === null && cache.getState(7, "t-restored") === null);
  const c1 = cache.getState(7, "t7"); c1.a = 99;
  t("T7 changing what you got never changes the cached copy", cache.getState(7, "t7").a === 1);

  /* ---------- real handlers, counting Neon reads ---------- */
  DB.state = JSON.parse(JSON.stringify(school)); DB.revision = 10; DB.readBytes = 0; DB.reads = 0; cache.clear();
  let r = await stateGet(ev(teachers[0], { queryStringParameters: { since: "-1" } }));
  t("T8 first load returns the whole record (compressed)", JSON.parse(bodyOf(r)).changed === true && r.isBase64Encoded && DB.reads === 1);
  for (let i = 0; i < 20; i++) await stateGet(ev(teachers[i % 3], { queryStringParameters: { since: "-1" } }));
  t(`T9 20 more phones loading the same revision read Neon ZERO more times (was 20 x ${kb(SIZE)})`, DB.reads === 1, "reads=" + DB.reads);
  const sv = await stateSave(ev(admin, { httpMethod: "POST", body: JSON.stringify({ baseRevision: 10, patch: { v: 1, o: { school: { o: { motto: { "=": "Changed" } } } } } }) }));
  const sj = JSON.parse(bodyOf(sv));
  t("T10 a save reads the record from Neon zero times when this instance already holds that revision", sj.ok && DB.reads === 1, "reads=" + DB.reads);
  const after = await stateGet(ev(teachers[1], { queryStringParameters: { since: "10" } }));
  t("T11 after a save, the next phone gets the NEW record straight from memory (still no extra Neon read)", JSON.parse(bodyOf(after)).state.school.motto === "Changed" && DB.reads === 1);
  DB.state.school.motto = "Restored from backup"; DB.revision = 11; DB.stamp++; DB.readBytes = 0; DB.reads = 0;   // same revision number as before, different contents, new timestamp (a database restore)
  const sv2 = await stateSave(ev(admin, { httpMethod: "POST", body: JSON.stringify({ baseRevision: 11, patch: { v: 1, o: { school: { o: { name: { "=": "N" } } } } } }) }));
  t("T12 if the database is changed behind the app's back the stale copy is NOT used (the next save re-reads it)", DB.reads === 1 && DB.state.school.name === "N" && DB.state.school.motto === "Restored from backup", "reads=" + DB.reads + " motto=" + DB.state.school.motto);

  /* ---------- photos: unchanged picture = a few bytes ---------- */
  if (mediaGet) {
    const m1 = await mediaGet(ev(admin, { queryStringParameters: { key: "k1" } }));
    const mj = JSON.parse(bodyOf(m1));
    t("T13 a photo is sent with its version (etag)", mj.found && mj.dataUrl && mj.etag === '"e1"');
    const m2 = await mediaGet(ev(admin, { queryStringParameters: { key: "k1", etag: '"e1"' } }));
    const m2j = JSON.parse(bodyOf(m2));
    t(`T14 asking again with the version already held returns "not modified" (${wireBytes(m1)} bytes -> ${wireBytes(m2)} bytes)`, m2j.notModified === true && !m2j.dataUrl && wireBytes(m2) < 200);
    R2.etags.k1 = '"e2"';
    const m3 = JSON.parse(bodyOf(await mediaGet(ev(admin, { queryStringParameters: { key: "k1", etag: '"e1"' } }))));
    t("T15 a replaced photo (new version) is sent again", m3.dataUrl && m3.etag === '"e2"');
  }

  /* ---------- the simulation: 10 minutes, 10 teachers entering scores, 1 admin; all phones poll ---------- */
  async function simulate(label, mode) {
    DB.state = JSON.parse(JSON.stringify(school)); DB.revision = 100; DB.readBytes = 0; DB.reads = 0; cache.clear();
    const gz = mode === "new";
    const hdr = (uid) => { const e = ev(uid); if (!gz) delete e.headers["accept-encoding"]; return e; };
    const clients = Array.from({ length: 11 }, (_, i) => ({ uid: i < 10 ? teachers[i % 3] : admin, rev: 100, down: 0 }));
    let up = 0, saves = 0;
    for (let sec = 0; sec < 600; sec += 5) {                          // every 5 seconds
      for (let i = 0; i < 10; i++) {                                    // each teacher saves one change (a score box)
        if ((sec / 5 + i) % 2) continue;
        if (mode === "old") cache.clear();
        const body = JSON.stringify({ baseRevision: clients[i].rev, patch: { v: 1, o: { school: { o: { motto: { "=": "m" + sec + "-" + i } } } } } });
        up += body.length; saves++;
        const e = hdr(clients[i].uid); e.httpMethod = "POST"; e.body = body;
        const res = await stateSave(e); const j = JSON.parse(bodyOf(res)); clients[i].down += wireBytes(res);
        if (j.ok) clients[i].rev = j.merged ? j.revision : j.revision;
      }
      for (const c of clients) {                                        // every phone polls
        if (mode === "old") cache.clear();
        const e = hdr(c.uid); e.queryStringParameters = { since: String(c.rev) };
        const res = await stateGet(e); c.down += wireBytes(res);
        const j = JSON.parse(bodyOf(res)); if (j.ok && j.changed) c.rev = j.revision;
      }
    }
    const down = clients.reduce((a, c) => a + c.down, 0);
    console.log(`   ${label.padEnd(8)} saves=${saves}  Neon read=${mb(DB.readBytes)} (${DB.reads} reads)  sent to phones=${mb(down)}  (${mb(down / 11)} per phone in 10 minutes)`);
    return { neon: DB.readBytes, wire: down };
  }
  console.log(`\n   Simulation: 400-student school (${kb(SIZE)}), 10 teacher devices + 1 admin device, all polling every 5 s, 10 minutes:`);
  const oldR = await simulate("BEFORE", "old"), newR = await simulate("AFTER", "new");
  t(`S1 Neon data read drops by 95%+ (${mb(oldR.neon)} -> ${mb(newR.neon)})`, newR.neon < oldR.neon * 0.05);
  t(`S2 data sent to phones drops by 90%+ (${mb(oldR.wire)} -> ${mb(newR.wire)})`, newR.wire < oldR.wire * 0.10);

  console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})();
