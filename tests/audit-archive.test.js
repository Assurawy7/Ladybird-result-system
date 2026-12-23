/* The audit log stays at 500 entries in the record; older ones are moved, never lost. Real state-save handler. */
const path = require("path"), Module = require("module");
const R = path.join(__dirname, "..");
let pass = 0, fail = 0; const t = (n, c) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n); };
const entry = (i) => ({ id: "log" + i, time: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString(), action: "a" + i });
const DB = { table: false, failInsert: false, archive: new Map(), state: null, saved: null, log: [] };
const query = async (sql, p) => {
  DB.log.push(sql);
  if (/to_regclass\('public\.audit_log_archive'\)/.test(sql)) return { rows: [{ audit_ready: DB.table }] };
  if (/INSERT INTO audit_log_archive/.test(sql)) {
    if (DB.failInsert) throw new Error("disk full");
    p[0].forEach((k, i) => { if (!DB.archive.has(k)) DB.archive.set(k, JSON.parse(p[2][i])); });
    return { rows: [] };
  }
  if (/SELECT revision/.test(sql)) return { rows: [{ revision: 3, updated_at: new Date(0) }] };
  if (/^SELECT state FROM school_state/.test(sql)) return { rows: [{ state: JSON.parse(JSON.stringify(DB.state)) }] };
  if (/^\s*UPDATE school_state/.test(sql)) { DB.saved = JSON.parse(p[0]); return { rows: [{ updated_at: new Date(1) }] }; }
  return { rows: [] };
};
const orig = Module._load;
Module._load = function (rq, ...a) {
  if (rq === "@neondatabase/serverless") return { Pool: class {}, neonConfig: {} };
  if (rq === "./_db") return { query, withTransaction: async (fn) => fn({ query }) };
  if (rq === "./_auth") return { SESSION_COOKIE: "uid", parseCookies: () => ({ uid: "a" }), getUserIdForToken: async () => "a", getAuthedUser: async () => ({ user: DB.state.users[0] }) };
  return orig.call(this, rq, ...a);
};
const save = require(R + "/netlify/functions/state-save.js").handler;
const archive = require(R + "/netlify/functions/_audit-archive.js");
const users = [{ id: "a", active: true, role: "SUPER_ADMIN" }];
// stored as the server merge leaves it: oldest first
const server = () => ({ users, students: [{ id: "st1" }], auditLog: Array.from({ length: 1300 }, (_, i) => entry(i)) });
const run = async (payload) => {
  require(R + "/netlify/functions/_cache.js").clear(); archive._resetForTests(); DB.saved = null; DB.log = [];
  const res = await save({ httpMethod: "POST", headers: { cookie: "uid=a" }, body: JSON.stringify({ state: payload || DB.state, baseRevision: 3 }) });
  if (!DB.saved) console.log("  save response", res.statusCode, String(res.body).slice(0, 200));
  return DB.saved;
};
(async () => {
  DB.state = server();
  let s = await run();
  t("A1 without migration 0021 nothing is removed", s.auditLog.length === 1300 && DB.archive.size === 0);
  t("A2 newest entry is first (the audit screen shows the top of the list)", s.auditLog[0].id === "log1299");
  DB.table = true; DB.failInsert = true;
  s = await run();
  t("A3 if copying fails nothing is removed and the save still succeeds", s.auditLog.length === 1300 && DB.log.some((q) => /^ROLLBACK TO SAVEPOINT audit_archive/.test(q)));
  DB.failInsert = false;
  s = await run();
  t("A4 the record keeps the newest 500", s.auditLog.length === 500 && s.auditLog[0].id === "log1299" && s.auditLog[499].id === "log800");
  const all = new Set([...s.auditLog, ...DB.archive.values()].map((e) => e.id));
  t("A5 every entry is still stored, in the record or the archive", all.size === 1300 && DB.archive.size === 800);
  t("A6 other data is untouched", s.students.length === 1);
  DB.state = s;
  const stale = Object.assign({}, server(), { auditLog: server().auditLog.concat(entry(2000)) });
  s = await run(stale);
  t("A7 a phone re-sending the old full log adds only the new entry and no duplicates", s.auditLog.length === 500 && s.auditLog[0].id === "log2000" && DB.archive.size === 801);
  console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
