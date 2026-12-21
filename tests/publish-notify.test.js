/* Slice 4 - parents are alerted when results are published. Mocked database. */
const path = require("path"), Module = require("module");
const R = path.join(__dirname, "..");
const DB = { state: null, revision: 1, hasTable: true, parents: {}, notifs: [], queries: [] };
{ const o = Module._load; Module._load = function (rq, ...a) {
  if (rq === "@neondatabase/serverless") return { Pool: class {}, neonConfig: {} }; if (rq === "ws") return function () {};
  if (rq === "bcryptjs") return { hash: async (p) => "H:" + p, compare: async () => true, hashSync: (p) => "H:" + p };
  if (rq === "./_auth") return { getAuthedUser: async () => ({ user: { id: "pn", role: "PRINCIPAL", username: "pn", name: "Prin" } }) };
  if (rq === "./_db") return { query: async () => ({ rows: [] }), withTransaction: async (fn) => fn({ query: async (sql, p) => {
      DB.queries.push(sql.slice(0, 40));
      if (/SELECT archive_id FROM term_archive_restores/.test(sql)) return { rows: [] }; // no restored archives in this simulation
      if (/FROM term_archives/.test(sql)) return { rows: [] }; // no archived terms in this publish-notify simulation
      if (/SELECT revision, updated_at FROM school_state/.test(sql)) return { rows: [{ revision: DB.revision, updated_at: "u" + DB.revision }] };
      if (/SELECT state FROM school_state/.test(sql)) return { rows: [{ state: JSON.parse(JSON.stringify(DB.state)) }] };
      if (/to_regclass\('public.portal_notifications'\)/.test(sql)) return { rows: [{ t: DB.hasTable ? "portal_notifications" : null }] };
      if (/INSERT INTO portal_notifications/.test(sql)) { const ids = p[3], out = []; Object.keys(DB.parents).forEach((acc) => { if (DB.parents[acc].some((s) => ids.indexOf(s) > -1) && !DB.notifs.some((n) => n.acc === acc && n.ref === p[2])) { DB.notifs.push({ acc, ref: p[2], title: p[0] }); out.push({ id: acc }); } }); return { rows: out }; }
      if (/UPDATE school_state/.test(sql)) { DB.state = JSON.parse(p[0]); DB.revision = p[1]; return { rows: [{ updated_at: "u" + DB.revision }] }; }
      throw new Error("unmocked SQL " + sql.slice(0, 70)); } }) };
  return o.call(this, rq, ...a); }; }
const PN = require(R + "/netlify/functions/_publish-notify.js"), saveModule = require(R + "/netlify/functions/state-save.js"), save = saveModule.handler;
let pass = 0, fail = 0; const t = (n, c, x) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c || !x ? "" : "  -> " + String(x).slice(0, 250))); };
const world = (status) => ({ school: { name: "L" }, users: [{ id: "pn", username: "pn", role: "PRINCIPAL", active: true, passwordHash: "x" }], sessions: [{ id: "ses1", name: "2026/2027" }], terms: [{ id: "t1", name: "First Term", sessionId: "ses1" }],
  students: [{ id: "s1", name: "A", classArmId: "c1", status: "Active" }, { id: "s2", name: "B", classArmId: "c1", status: "Active" }, { id: "s3", name: "C", classArmId: "c2", status: "Active" }, { id: "s4", name: "D", classArmId: "c1", status: "Inactive" }],
  classApproval: status ? { "c1::ses1::t1": { status } } : {}, scores: [], auditLog: [], notifications: [] });
const post = (w) => save({ httpMethod: "POST", headers: { cookie: "ladybird_session=x" }, body: JSON.stringify({ state: w, baseRevision: DB.revision }) });
(async () => {
  t("AG1 archived-term map keys match exact session and term",
    saveModule._internals.keyBelongsToArchivedTerm("stu1::ses1::term-1", {}, "ses1", "term-1") &&
    !saveModule._internals.keyBelongsToArchivedTerm("stu1::ses1::term-10", {}, "ses1", "term-1") &&
    !saveModule._internals.keyBelongsToArchivedTerm("stu1::ses2::term-1", {}, "ses1", "term-1") &&
    saveModule._internals.keyBelongsToArchivedTerm("stu1_ses1_term-1", {}, "ses1", "term-1"));
  t("N1 a class that was already published is not 'newly' published; a moved-to-published class is", PN.newlyPublished(world("PUBLISHED"), world("PUBLISHED")).length === 0 && PN.newlyPublished(world("APPROVED"), world("PUBLISHED")).join() === "c1::ses1::t1" && PN.newlyPublished(world("APPROVED"), world("LOCKED")).length === 1 && PN.newlyPublished(world(null), world("IN_PROGRESS")).length === 0);
  DB.parents = { pa: ["s1"], pb: ["s3"], pc: ["s1", "s3"], pd: ["s4"] };
  DB.state = world("APPROVED"); DB.revision = 1; DB.queries.length = 0; DB.notifs.length = 0;
  let r = await post(world("APPROVED"));
  t("N2 a save that publishes nothing runs NO notification queries", JSON.parse(r.body).ok && !DB.queries.some((q) => /portal_notifications/.test(q)));
  r = await post(world("PUBLISHED"));
  t("N3 publishing a class alerts exactly the parents with an active child in it (not other classes, not inactive pupils)", JSON.parse(r.body).ok && DB.notifs.map((n) => n.acc).sort().join() === "pa,pc", DB.notifs.map((n) => n.acc).join());
  t("N4 the alert names the term and session", /Results published: First Term 2026\/2027/.test(DB.notifs[0].title));
  DB.state = world("APPROVED"); DB.revision = 5; r = await post(world("PUBLISHED"));
  t("N5 publishing the same class again never alerts anyone twice", DB.notifs.length === 2);
  DB.hasTable = false; DB.notifs.length = 0; DB.state = world("APPROVED"); r = await post(world("PUBLISHED"));
  t("N6 on a school without the portal tables, publishing still works and nothing is attempted", JSON.parse(r.body).ok && DB.notifs.length === 0 && DB.state.classApproval["c1::ses1::t1"].status === "PUBLISHED");
  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error("HARNESS ERROR", e); process.exit(2); });
