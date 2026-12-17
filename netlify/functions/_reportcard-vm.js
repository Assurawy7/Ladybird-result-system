/* ==========================================================================
   _reportcard-vm.js   (UPGRADE, slice 4)
   Builds a child's published results and report card ON THE SERVER by running the application's OWN
   engine and report-card code (app.js) in an isolated sandbox. So a parent sees exactly what staff print,
   with identical calculations and ranking - no second implementation to drift out of step.

   Safety rules enforced here:
     - only terms whose class approval is PUBLISHED (or LOCKED) are ever returned; anything else is null
     - the HTML covers the one child only (no classmate rows); the school record is never sent to the parent
     - the sandbox has no network, no file access and no timers; a script timeout guards against hangs
   app.js is read from the deployment (netlify.toml / vercel.json include it with the functions).
   ========================================================================== */
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

let sandbox = null;
const PUBLISHED = (s) => s === "PUBLISHED" || s === "LOCKED";

function appPath() { return process.env.APP_JS_PATH || path.join(__dirname, "..", "..", "app.js"); }

function getSandbox() {
  if (sandbox) return sandbox;
  const code = fs.readFileSync(appPath(), "utf8");
  const sb = {
    console: { log() {}, warn() {}, error() {} }, Date, JSON, Promise, Object, Array, Math, Set, String, Number, Error, RegExp, parseInt, parseFloat, isNaN, isFinite,
    document: { getElementById: () => null, querySelectorAll: () => [], addEventListener() {}, createElement: () => ({ style: {} }), body: { appendChild() {} } },
    localStorage: { setItem() {}, getItem() { return null; }, removeItem() {} }, navigator: { onLine: false }, window: { addEventListener() {}, confirm: () => false }, alert() {},
    setTimeout: () => 0, clearTimeout() {}, setInterval() { return 1; }, clearInterval() {}, fetch: () => Promise.reject(new Error("no network in sandbox")),
  };
  vm.createContext(sb);
  vm.runInContext(code, sb, { timeout: 8000, filename: "app.js" });
  sandbox = sb;
  return sb;
}

function withState(full, fn) {
  const sb = getSandbox();
  sb.__state = JSON.parse(JSON.stringify(full));       // the sandbox gets its own copy
  vm.runInContext("state = __state;", sb, { timeout: 2000 });
  try { return fn(sb); } finally { sb.__state = null; vm.runInContext("state = null;", sb); }
}
const run = (sb, code) => vm.runInContext(code, sb, { timeout: 5000 });

/** The (class, session, term) combinations this child has results in AND that are published. */
function publishedTriples(full, studentId) {
  const seen = {}, out = [];
  (full.scores || []).forEach((r) => {
    if (r.studentId !== studentId) return;
    const k = [r.classArmId, r.sessionId, r.termId].join("::");
    if (seen[k]) return; seen[k] = true;
    const ap = (full.classApproval || {})[k];
    if (ap && PUBLISHED(ap.status)) out.push({ classArmId: r.classArmId, sessionId: r.sessionId, termId: r.termId });
  });
  return out;
}

/** One entry per published term: names, average, position. Never anything unpublished. */
async function published(full, studentId) {
  const triples = publishedTriples(full, studentId);
  if (!triples.length) return [];
  return withState(full, (sb) => triples.map((tr) => {
    sb.__a = tr.classArmId; sb.__s = tr.sessionId; sb.__t = tr.termId; sb.__stu = studentId;
    const info = JSON.parse(run(sb, `(function(){
      var arm = byId(state.classArms, __a), ses = byId(state.sessions, __s), term = byId(state.terms, __t);
      var ov = computeClassOverview(__a, __s, __t);
      var row = ov.students.filter(function(r){ return r.student.id === __stu; })[0] || null;
      var counted = ov.students.filter(function(r){ return r.overall.allComplete; }).length;
      return JSON.stringify({ classLabel: arm ? arm.name : "", sessionName: ses ? ses.name : "", termName: term ? term.name : "",
        average: row && row.overall.allComplete ? row.overall.average : null, position: row && row.position ? row.position : null, outOf: counted, classAverage: ov.classAverage });
    })()`));
    return Object.assign({ classArmId: tr.classArmId, sessionId: tr.sessionId, termId: tr.termId }, info);
  }).sort((a, b) => (b.sessionName + b.termName).localeCompare(a.sessionName + a.termName)));
}

/** The printable report card HTML for a published term, or null if it is not published for this child. */
async function reportCardHtml(full, studentId, sessionId, termId) {
  const tr = publishedTriples(full, studentId).filter((x) => x.sessionId === sessionId && x.termId === termId)[0];
  if (!tr) return null;
  return withState(full, (sb) => {
    sb.__a = tr.classArmId; sb.__s = tr.sessionId; sb.__t = tr.termId; sb.__stu = studentId;
    return run(sb, "generateReportCardHtml(__stu, __a, __s, __t)");
  });
}

module.exports = { published, reportCardHtml, publishedTriples };
