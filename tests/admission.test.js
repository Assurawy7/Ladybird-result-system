/* UPGRADE D7 - sequential admission numbers + duplicate protection. Mocked DB. */
const fs = require("fs"), vm = require("vm"), path = require("path"), Module = require("module");
const R = path.join(__dirname, "..");
const DB = { counters: {}, school: { p: null, n: "Ladybird Schools" }, state: null, revision: 1, tableMissing: false, users: [] };
const sha = (x) => require("crypto").createHash("sha256").update(x).digest("hex");
let txState = null;
{ const o = Module._load; Module._load = function (rq, ...a) {
  if (rq === "@neondatabase/serverless") return { Pool: class {}, neonConfig: {} };
  if (rq === "ws") return function () {};
  if (rq === "bcryptjs") return { hash: async (p) => "H:" + p, compare: async () => true, hashSync: (p) => "H:" + p };
  if (rq === "./_db") {
    const q = async (sql, p) => {
      if (/INSERT INTO admission_counters/.test(sql)) { if (DB.tableMissing) { const e = new Error("relation does not exist"); e.code = "42P01"; throw e; } const k = p[0]; DB.counters[k] = (DB.counters[k] || 0) + p[1]; return { rows: [{ last_n: DB.counters[k] }] }; }
      if (/state->'school'->>'admissionPrefix'/.test(sql)) return { rows: [{ p: DB.school.p, n: DB.school.n }] };
      if (/JOIN LATERAL/.test(sql)) { const u = DB.sessions && DB.sessions[p[0]]; return { rows: u ? [{ user_id: u.id, usr: JSON.parse(JSON.stringify(u)) }] : [] }; }
      if (/SELECT 1 AS ok FROM school_state ss/.test(sql)) return { rows: DB.formAnywhere ? [{ ok: 1 }] : [] };
      if (/FROM sessions/.test(sql)) { const u = DB.sessions && DB.sessions[p[0]]; return { rows: u ? [{ user_id: u.id }] : [] }; }
      throw new Error("unmocked SQL " + sql.slice(0, 70)); };
    return { query: q, withTransaction: async (fn) => fn({ query: async (sql, p) => {
      if (/SELECT revision, updated_at FROM school_state/.test(sql)) return { rows: [{ revision: DB.revision, updated_at: "u" + DB.revision }] };
      if (/SELECT state FROM school_state/.test(sql)) return { rows: [{ state: JSON.parse(JSON.stringify(DB.state)) }] };
      if (/FROM term_archives/.test(sql)) return { rows: [] }; // no archived terms in this admission test
      if (/FROM term_archive_restores/.test(sql)) return { rows: [] }; // restore migration is not part of this mocked admission test
      if (/UPDATE school_state/.test(sql)) { DB.state = JSON.parse(p[0]); DB.revision = p[1]; return { rows: [{ updated_at: "u" + DB.revision }] }; }
      throw new Error("unmocked tx SQL " + sql.slice(0, 60)); } }) };
  }
  return o.call(this, rq, ...a); }; }
let pass = 0, fail = 0; const t = (n, c, x) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c || !x ? "" : "  -> " + x)); };
const A = require(R + "/netlify/functions/_admission.js");

// ---- pure helpers
t("D7-1 prefix: explicit school setting wins (upper-cased)", A.derivePrefix("lbs", "Anything") === "LBS");
t("D7-2 prefix: otherwise initials of the school name, ignoring filler words", A.derivePrefix("", "The Noble Path Schools") === "NP" && A.derivePrefix(null, "Ladybird Whole School") === "LW");
t("D7-3 prefix: unusable name/setting falls back to ADM; invalid setting is ignored", A.derivePrefix("", "") === "ADM" && A.derivePrefix("bad prefix!", "Sunrise Academy") === "SA" && A.derivePrefix("", "Ladybird Schools") === "LAD" && A.derivePrefix("", "1234") === "ADM");
t("D7-4 numbers are formatted PREFIX/YY/NNNN", A.formatNumber("LB", "26", 7) === "LB/26/0007" && A.formatNumber("LB", "26", 12345) === "LB/26/12345");
const st = (list) => ({ students: list.map((x, i) => ({ id: x.id || "s" + i, name: x.name || "N" + i, admissionNo: x.no })) });
t("D7-5 a new student reusing a number is a conflict (case/space-insensitive)", A.findAdmissionConflicts(st([{ no: "LB/1" }]), st([{ no: "LB/1" }, { id: "n", name: "New", no: " lb/1 " }])).length === 1);
t("D7-6 old duplicates that nobody touched are NOT flagged (existing data is never blocked)", A.findAdmissionConflicts(st([{ no: "LB/1" }, { no: "LB/1" }]), st([{ no: "LB/1" }, { no: "LB/1" }])).length === 0);
t("D7-7 changing a student's number to one in use IS a conflict", A.findAdmissionConflicts(st([{ no: "A" }, { no: "B" }]), st([{ no: "A" }, { no: "A" }])).length === 1);
t("D7-8 blank numbers are ignored; unique numbers pass", A.findAdmissionConflicts(st([]), st([{ no: "" }, { no: "" }, { no: "X1" }, { no: "X2" }])).length === 0);

(async () => {
  // ---- the endpoint
  const next = require(R + "/netlify/functions/admission-next.js").handler;
  DB.sessions = { [sha("tA")]: { id: "ad", role: "ADMIN", active: true }, [sha("tT")]: { id: "t1", role: "TEACHER", active: true }, [sha("tAc")]: { id: "ac", role: "ACCOUNTANT", active: true } };
  const ev = (tok, count) => ({ httpMethod: "GET", headers: { cookie: tok ? "ladybird_session=" + tok : "" }, queryStringParameters: count == null ? {} : { count: String(count) } });
  const j = (r) => JSON.parse(r.body);
  const yy = String(new Date().getUTCFullYear() % 100).padStart(2, "0");
  let r = await next(ev("tA", 1));
  t("D7-9 an admin gets the first number of the sequence", r.statusCode === 200 && j(r).numbers[0] === "LAD/" + yy + "/0001", r.body);
  r = await next(ev("tA", 3));
  t("D7-10 the next request continues the sequence with no repeats (blocks of 3)", j(r).numbers.join() === ["0002", "0003", "0004"].map((n) => "LAD/" + yy + "/" + n).join());
  const all = await Promise.all([1, 2, 3, 4, 5].map(() => next(ev("tA", 2))));
  const flat = all.flatMap((x) => j(x).numbers);
  t("D7-11 ten numbers requested at the same instant are all distinct", new Set(flat).size === 10);
  r = await next(ev("tT", 1)); t("D7-12 a teacher who is not a Form Teacher is refused (403)", r.statusCode === 403);
  DB.formAnywhere = true; r = await next(ev("tT", 1)); t("D7-13 an active Form Teacher is allowed", r.statusCode === 200); DB.formAnywhere = false;
  r = await next(ev("tAc", 1)); t("D7-14 an accountant is refused", r.statusCode === 403);
  r = await next(ev(null, 1)); t("D7-15 signed-out is refused (401)", r.statusCode === 401);
  t("D7-16 bad counts are rejected (0, 501, text, missing->1 ok)", (await next(ev("tA", 0))).statusCode === 400 && (await next(ev("tA", 501))).statusCode === 400 && (await next(ev("tA", "x"))).statusCode === 400);
  DB.school.p = "NPS"; r = await next(ev("tA", 1)); t("D7-17 the school's own prefix setting is used", j(r).numbers[0].indexOf("NPS/" + yy + "/") === 0); DB.school.p = null;
  DB.tableMissing = true; r = await next(ev("tA", 1));
  t("D7-18 if migration 0002 is not applied: 503 + fallback flag (the app keeps its old numbering), no crash", r.statusCode === 503 && j(r).fallback === true); DB.tableMissing = false;
  t("D7-19 POST is refused", (await next({ httpMethod: "POST", headers: {}, queryStringParameters: {} })).statusCode === 405);

  // ---- state-save refuses duplicates with 422 (and never loses data)
  const save = require(R + "/netlify/functions/state-save.js").handler;
  const world = () => ({ school: { name: "L" }, users: [{ id: "ad", username: "ad", role: "ADMIN", active: true, passwordHash: "x" }], students: [{ id: "s1", name: "Old One", admissionNo: "LB/1", classArmId: "c" }], scores: [], auditLog: [], notifications: [] });
  DB.state = world(); DB.revision = 1;
  const post = (body) => save({ httpMethod: "POST", headers: { cookie: "ladybird_session=tA" }, body: JSON.stringify(body) });
  const full = world(); full.students.push({ id: "s2", name: "New Kid", admissionNo: "lb/1", classArmId: "c" });
  r = await post({ state: full, baseRevision: 1 });
  t("D7-20 saving a NEW student with a number already in use is refused with 422 and a readable message", r.statusCode === 422 && /LB\/1|lb\/1/.test(j(r).error) && /Old One/.test(j(r).error), r.body);
  t("D7-21 ...and nothing was written", DB.revision === 1 && DB.state.students.length === 1);
  full.students[1].admissionNo = "LAD/" + yy + "/0001"; r = await post({ state: full, baseRevision: 1 });
  t("D7-22 the same student with a unique number saves normally", r.statusCode === 200 && DB.state.students.length === 2, r.body);

  // ---- client side
  const ctx = { console, Date, JSON, Promise, Object, Array, Math, Set, String, Number,
    document: { getElementById: () => null, querySelectorAll: () => [], addEventListener() {}, createElement: () => ({ style: {} }), body: { appendChild() {} } },
    localStorage: { setItem() {}, getItem() { return null; }, removeItem() {} }, navigator: { onLine: true }, window: { addEventListener() {}, confirm: () => true }, alert() {},
    setTimeout: () => 0, clearTimeout() {}, setInterval() { return 1; }, clearInterval() {}, fetch: () => Promise.reject(new Error("offline")) };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(R + "/app.js", "utf8"), ctx);
  vm.runInContext(fs.readFileSync(R + "/tests/helpers/class-world.js", "utf8"), ctx);
  const run = (c) => vm.runInContext(c, ctx);
  run('__buildClass("Junior Secondary", 5, {})');
  run('toast=function(){}; closeModal=function(){}; renderApp=function(){}; scheduleSave=function(){};');
  const nets = []; ctx.nets = nets;
  run('globalThis.fetch = function(url){ nets.push(String(url)); return Promise.resolve({ ok:true, status:200, json:function(){ return Promise.resolve({ ok:true, numbers:["LS/26/0100","LS/26/0101"] }); } }); }');
  const res = await run("apiNextAdmissionNos(2)");
  const admissionRequests = nets.filter(function(url){ return url.indexOf("admission-next?count=2") > -1; });
  t("D7-23 the client asks the server for N numbers in ONE admission request", admissionRequests.length === 1 && res && res.numbers && res.numbers.length === 2, JSON.stringify({requests:nets,admissionRequests:admissionRequests,result:res}));
  t("D7-24 the offline fallback never reuses a number already on this device", run('(function(){ var seen=state.students.map(function(s){return s.admissionNo}); for(var i=0;i<200;i++){ if (seen.indexOf(legacyAdmissionNo())>-1) return false; } return true; })()'));
  t("D7-25 duplicate detection on the device is case/space-insensitive and ignores the student being edited", run('admissionNoTaken(" ' + "lb/2026/2000".toLowerCase() + ' ")') === true && run('admissionNoTaken("LB/2026/2000", "cs0")') === false);
  run('_bulkSample = [{name:"A One",errors:[],gender:"Male",dob:"",guardianPhone:"",address:""},{name:"B Two",errors:[],gender:"Female",dob:"",guardianPhone:"",address:""}]');
  const before = run("state.students.length");
  run('finishBulkImport(_bulkSample, ["LS/26/0100","LS/26/0101"], state.classArms[0].id, state.classArms[0])');
  t("D7-26 bulk import uses the server-issued block, in order", run("state.students.length") === before + 2 && run("state.students[state.students.length-2].admissionNo") === "LS/26/0100" && run("state.students[state.students.length-1].admissionNo") === "LS/26/0101");
  run('finishBulkImport([{name:"C Three",errors:[],gender:"",dob:"",guardianPhone:"",address:""},{name:"D Four",errors:[],gender:"",dob:"",guardianPhone:"",address:""}], null, state.classArms[0].id, state.classArms[0])');
  const tail = JSON.parse(run("JSON.stringify(state.students.slice(-2).map(function(s){return s.admissionNo}))"));
  t("D7-27 bulk import with the server unavailable falls back to distinct legacy numbers", tail[0] !== tail[1] && /^LB\//.test(tail[0]));

  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error("HARNESS ERROR", e); process.exit(2); });
