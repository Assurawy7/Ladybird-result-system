/* Slice 4 - daily attendance + parents' portal: the full rule-suite against the in-memory store (fast, always runs).
   The IDENTICAL suite runs against real PostgreSQL via tests/db/portal.pg.test.js (needs TEST_DATABASE_URL). */
const { createAttendanceService } = require("../netlify/functions/_attendance-service");
const { createPortalService } = require("../netlify/functions/_portal-service");
const { createFeesService } = require("../netlify/functions/_fees-service");
const { createPortalMemoryStore } = require("./helpers/portal-memory-store");
const suite = require("./helpers/portal-suite");

const makeEnv = async () => {
  let cur = new Date(suite.NOW0); const clock = () => cur; const pub = {};
  const store = createPortalMemoryStore(suite.refs(), { now: clock, fullState: {} });
  const deps = { now: clock, hash: async (p) => "H:" + p, compare: async (p, h) => h === "H:" + p,
    published: async (full, sid) => (pub[sid] ? [{ sessionId: "ses1", termId: "t1", sessionName: "2026/2027", termName: "First Term", classLabel: "JSS 1A", average: 71.5, position: 3, outOf: 30 }] : []),
    reportCardHtml: async (full, sid, ses, term) => (pub[sid] && ses === "ses1" && term === "t1" ? "<div>CARD " + sid + "</div>" : null) };
  return { store, att: createAttendanceService(store, { now: clock }), portal: createPortalService(store, deps), fees: createFeesService(store, { now: clock }),
    now: () => cur, setNow: (d) => { cur = d; }, publish: (sid, on) => { pub[sid] = !!on; } };
};
suite("in-memory store", makeEnv, {})().then((r) => process.exit(r.fail ? 1 : 0));
