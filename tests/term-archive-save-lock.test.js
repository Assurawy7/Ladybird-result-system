/* state-save must honour the CURRENT archive tables: a restored term keeps its rows, an archived one stays locked. */
const path = require("path"), Module = require("module");
const R = path.join(__dirname, "..");
let pass = 0, fail = 0; const t = (n, c) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n); };
const DB = {};
const reset = (o) => Object.assign(DB, { saved: null, newTables: true, snapshots: [], restores: [], legacy: [], legacyRestores: [],
  state: { users: [{ id: "a", active: true, role: "SUPER_ADMIN" }], scores: [{ id: "x", sessionId: "s1", termId: "t1", total: 50 }], teacherAssignments: [] } }, o);
const query = async (sql, p) => {
  if (/to_regclass\('public\.term_archive_snapshots'\)/.test(sql)) return { rows: [{ ready: DB.newTables }] };
  if (/FROM term_archive_snapshots a/.test(sql)) return { rows: DB.snapshots.filter((s) => !DB.restores.includes(s.id)) };
  if (/FROM term_archives WHERE/.test(sql)) return { rows: DB.legacy };
  if (/FROM term_archive_restores/.test(sql)) return { rows: DB.legacyRestores.map((id) => ({ archive_id: id })) };
  if (/SELECT revision/.test(sql)) return { rows: [{ revision: 3, updated_at: new Date(0) }] };
  if (/^SELECT state FROM school_state/.test(sql)) return { rows: [{ state: JSON.parse(JSON.stringify(DB.state)) }] };
  if (/^\s*UPDATE school_state/.test(sql)) { DB.saved = JSON.parse(p.find((v) => typeof v === "string" && v.startsWith("{"))); return { rows: [{ updated_at: new Date(1) }] }; }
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
const run = async (o) => {
  reset(o); require(R + "/netlify/functions/_cache.js").clear();
  const res = await save({ httpMethod: "POST", headers: { cookie: "uid=a" }, body: JSON.stringify({ state: DB.state, baseRevision: 3 }) });
  if (!DB.saved) console.log("  save response", res.statusCode, String(res.body).slice(0, 200));
  return DB.saved;
};
const snap = [{ id: "A1", session_id: "s1", term_id: "t1" }];
(async () => {
  let s = await run({ snapshots: snap, restores: ["A1"], legacy: snap });
  t("L1 a term restored through the current tables keeps its scores on the next save", !!s && s.scores.length === 1);
  s = await run({ snapshots: snap });
  t("L2 a term archived after 0018 is locked even though the old table has no row", !!s && s.scores.length === 0);
  s = await run({ newTables: false, legacy: snap });
  t("L3 before 0018 the old tables still lock an archived term", !!s && s.scores.length === 0);
  s = await run({ newTables: false, legacy: snap, legacyRestores: ["A1"] });
  t("L4 before 0018 a restored term keeps its scores", !!s && s.scores.length === 1);
  console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
