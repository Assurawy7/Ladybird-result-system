/* Neon transfer: the gzip copy of the school record (migration 0020, optional) and the tiny signed-out read.
   Uses the REAL _state-store / state-get code with an in-memory fake database that counts bytes read. */
const path = require("path"), zlib = require("zlib"), Module = require("module");
const R = path.join(__dirname, "..");
let pass = 0, fail = 0; const t = (n, c, x) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c || !x ? "" : "  -> " + x)); };

const DB = { state: null, revision: 5, stamp: 1, hasGz: false, gz: null, failGzWrite: false, bytes: { full: 0, gz: 0, tiny: 0 }, fullReads: 0 };
const TS = () => new Date(Date.UTC(2026, 0, 1, 0, 0, DB.stamp));
const fakeQuery = async (sql, p) => {
  if (/SELECT revision, updated_at FROM school_state/.test(sql)) return { rows: [{ revision: DB.revision, updated_at: TS() }] };
  if (/information_schema\.columns/.test(sql)) return { rows: DB.hasGz ? ["id", "revision", "updated_at", "gz"].map((c) => ({ column_name: c })) : [] };
  if (/FROM school_state_gz/.test(sql)) { if (!DB.hasGz) throw new Error("no table"); if (!DB.gz) return { rows: [] }; DB.bytes.gz += DB.gz.gz.length; return { rows: [DB.gz] }; }
  if (/INSERT INTO school_state_gz/.test(sql)) {
    if (DB.failGzWrite) throw new Error("disk full");
    if (!DB.gz || DB.gz.revision < p[0]) DB.gz = { revision: p[0], updated_at: p[1], gz: p[2] };
    return { rows: [] }; }
  if (/SELECT state, revision, updated_at FROM school_state/.test(sql) || /^SELECT state FROM school_state/.test(sql)) {
    const j = JSON.stringify(DB.state); DB.bytes.full += j.length; DB.fullReads++; return { rows: [{ state: JSON.parse(j), revision: DB.revision, updated_at: TS() }] }; }
  if (/state->'school'->>'name'/.test(sql)) { DB.bytes.tiny += 80; return { rows: [{ empty: false, name: DB.state.school.name, motto: DB.state.school.motto, demo: false }] }; }
  if (/jsonb_array_elements/.test(sql)) return { rows: [{}] };
  throw new Error("unexpected sql " + sql.slice(0, 60));
};
{ const orig = Module._load;
  Module._load = function (rq, ...a) {
    if (rq === "@neondatabase/serverless") return { Pool: class {}, neonConfig: {} };
    if (rq === "./_db") return { query: fakeQuery, withTransaction: async (fn) => fn({ query: fakeQuery }) };
    if (rq === "./_auth") return { SESSION_COOKIE: "uid", parseCookies: (h) => { const m = /uid=([^;]+)/.exec((h && h.cookie) || ""); return m ? { uid: m[1] } : {}; }, getUserIdForToken: async (x) => x,
      getAuthedUser: async (e, st) => { const m = /uid=([^;]+)/.exec((e.headers && e.headers.cookie) || ""); const u = m && (st.users || []).find((x) => x.id === m[1]); return u ? { user: u } : null; } };
    if (rq === "./_scope") return { stateForClient: (s) => s };
    return orig.call(this, rq, ...a);
  }; }
const cache = require(R + "/netlify/functions/_cache.js");
const store = require(R + "/netlify/functions/_state-store.js");
const stateGet = require(R + "/netlify/functions/state-get.js").handler;
const zdecode = (res) => JSON.parse(res.isBase64Encoded ? zlib.gunzipSync(Buffer.from(res.body, "base64")).toString() : res.body);
const ev = (uid, since) => ({ httpMethod: "GET", headers: { cookie: uid ? "uid=" + uid : "", "accept-encoding": "gzip" }, queryStringParameters: { since: String(since) } });

DB.state = { school: { name: "Test School", motto: "Aim high" }, users: [{ id: "u1", active: true, role: "ADMIN" }],
  scores: Array.from({ length: 12000 }, (_, i) => ({ id: "s" + i, studentId: "st" + (i % 400), subjectId: "sub" + (i % 12), ca1: i % 20, exam: i % 60 })) };
const FULL = JSON.stringify(DB.state).length;

(async () => {
  const cold = () => cache.clear();   // a different / freshly started function instance
  const db = { query: fakeQuery };

  // ---- WITHOUT migration 0020: exactly the old behaviour ----
  store._resetForTests(); cold();
  let r = await store.readFullState(db, DB.revision, TS(), "test");
  t("S1 no gz table: full read, correct record", r.source === "full" && r.state.scores.length === 12000);
  t("S2 no gz table: a second read on the same instance is served from memory", (await store.readFullState(db, DB.revision, TS(), "test")).source === "memory");

  // ---- WITH migration 0020 ----
  DB.hasGz = true; store._resetForTests(); cold();
  r = await store.readFullState(db, DB.revision, TS(), "test");
  t("S3 gz table exists but is empty: falls back to the full read and fills the copy", r.source === "full" && DB.gz && DB.gz.revision === 5);
  const fullBefore = DB.bytes.full;
  cold(); r = await store.readFullState(db, DB.revision, TS(), "test");
  t("S4 a cold instance now reads the gzip copy, not the full record", r.source === "gz" && DB.bytes.full === fullBefore && r.state.scores.length === 12000);
  t("S5 the gzip copy is much smaller than the record", DB.gz.gz.length < FULL / 8, DB.gz.gz.length + " vs " + FULL);

  // stale copy (a script / old code path bumped the revision without refreshing the copy)
  DB.revision = 6; DB.stamp++; DB.state.school.motto = "Changed by a script"; cold();
  r = await store.readFullState(db, DB.revision, TS(), "test");
  t("S6 a stale copy (older revision) is NEVER served; the real record is read", r.source === "full" && r.state.school.motto === "Changed by a script");
  cold(); r = await store.readFullState(db, DB.revision, TS(), "test");
  t("S7 ...and the copy is refreshed so the next cold instance is cheap again", r.source === "gz" && r.state.school.motto === "Changed by a script");

  // same revision number but restored database (different updated_at)
  DB.stamp += 10; cold();
  r = await store.readFullState(db, DB.revision, TS(), "test");
  t("S8 same revision but different updated_at (restore) is not mistaken for the copy", r.source === "full");

  // a failing copy write never breaks a read
  DB.failGzWrite = true; DB.revision = 7; DB.stamp++; cold();
  r = await store.readFullState(db, DB.revision, TS(), "test");
  t("S9 a failed copy write does not fail the read", r.source === "full" && r.state.scores.length === 12000);
  DB.failGzWrite = false;

  // savepoint wrapper used inside the save transaction
  const log = []; const tx = { query: async (sql, p) => { log.push(sql.split(" ")[0] + " " + (sql.split(" ")[1] || "")); if (/INSERT INTO school_state_gz/.test(sql)) throw new Error("boom"); return { rows: [] }; } };
  const ok = await store.writeCopyInTransaction(tx, 8, TS(), "{}");
  t("S10 a failing copy write inside the save transaction rolls back to its savepoint and reports false", ok === false && log.some((l) => /^ROLLBACK TO/.test(l)));

  // ---- state-get: signed-out first load reads only a few bytes ----
  DB.revision = 9; DB.stamp++; cold(); const f0 = DB.bytes.full + DB.bytes.gz;
  const pub = zdecode(await stateGet(ev("", -1)));
  t("S11 signed-out login screen gets name + motto without reading the record", pub.authenticated === false && pub.state.school.name === "Test School" && DB.bytes.full + DB.bytes.gz === f0);
  const authed = zdecode(await stateGet(ev("u1", -1)));
  t("S12 a signed-in user still gets the full record", authed.changed === true && authed.state.scores.length === 12000);
  const same = zdecode(await stateGet(ev("u1", 9)));
  t("S13 unchanged poll is still tiny", same.changed === false && same.revision === 9);

  console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
