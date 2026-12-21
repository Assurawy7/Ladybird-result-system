"use strict";
const assert = require("assert");
const path = require("path");
const root = path.join(__dirname, "../netlify/functions");

function mock(file, exports) {
  const id = require.resolve(path.join(root, file));
  require.cache[id] = { id, filename: id, loaded: true, exports };
}
let rows = [];
let queryCalls = 0;
let state = { students: [{ id: "s1", name: "A" }], scores: [{ id: "r1", mark: 8 }], users: [] };
let currentRevision = 3;
let feedRows = [];
let ready = true;
let featureEnabled = true;

mock("_db.js", { query: async (sql) => {
  queryCalls++;
  if (sql.includes("SELECT revision, updated_at")) return { rows: [{ revision: currentRevision, updated_at: "2026-01-01T00:00:00Z" }] };
  if (sql.includes("SELECT 1 FROM school_state")) return { rows: [{ "?column?": 1 }] };
  if (sql.includes("SELECT state, revision, updated_at")) return { rows: [{ state, revision: currentRevision, updated_at: "2026-01-01T00:00:00Z" }] };
  if (sql.includes("FROM school_state_changes")) return { rows: feedRows };
  throw new Error("Unexpected query: " + sql);
} });
mock("_auth.js", {
  getAuthedUser: async () => ({ userId: "u1", user: { id: "u1", role: "ADMIN" } }),
  getUserIdForToken: async () => "u1",
  parseCookies: () => ({ ladybird_session: "valid" }),
  SESSION_COOKIE: "ladybird_session"
});
mock("_scope.js", { stateForClient: s => s });
mock("_http.js", { respond: (_event, status, body) => ({ statusCode: status, body: JSON.stringify(body) }) });
mock("_cache.js", { getState: () => null, setState: () => {} });
mock("_change-feed-schema.js", {
  enabled: () => featureEnabled,
  changeFeedReady: async () => ready,
  requiresSnapshot: keys => keys.some(k => ["users", "teacherAssignments", "formTeacherAssignments", "sections", "classArms", "departments", "subjects", "sessions", "terms", "assessmentSchemes", "gradingSchemes", "school"].includes(k)),
  buildProjectedPatch: (s, keys) => ({ v: 1, o: Object.fromEntries(keys.map(k => [k, { "=": s[k] ?? null }])) })
});
const handler = require(path.join(root, "state-changes.js")).handler;
const event = since => ({ httpMethod: "GET", headers: {}, queryStringParameters: { since: String(since) } });
async function call(since) {
  const r = await handler(event(since));
  return { status: r.statusCode, body: JSON.parse(r.body) };
}
(async () => {
  let passed = 0;
  const test = async (name, fn) => { await fn(); passed++; console.log("PASS " + name); };
  try {
    await test("disabled feature is not exposed", async () => {
      featureEnabled = false;
      const r = await call(2);
      assert.strictEqual(r.status, 404);
      featureEnabled = true;
    });
    await test("invalid cursor requests a safe snapshot", async () => {
      const r = await call(-1);
      assert.strictEqual(r.body.mode, "snapshot-required");
      assert.strictEqual(r.body.reason, "invalid-cursor");
    });
    await test("current cursor returns unchanged", async () => {
      queryCalls = 0;
      const r = await call(3);
      assert.strictEqual(r.body.mode, "unchanged");
      assert.strictEqual(r.body.revision, 3);
      assert.strictEqual(queryCalls, 2, "unchanged polling should read revision and active session only");
    });
    await test("contiguous revisions return a projected patch", async () => {
      feedRows = [{ revision: 2, changed_keys: ["scores"] }, { revision: 3, changed_keys: ["attendance"] }];
      const r = await call(1);
      assert.strictEqual(r.body.mode, "patch");
      assert.deepStrictEqual(r.body.patch, { v: 1, o: { attendance: { "=": null }, scores: { "=": [{ id: "r1", mark: 8 }] } } });
    });
    await test("permission changes require a full snapshot", async () => {
      feedRows = [{ revision: 2, changed_keys: ["teacherAssignments"] }, { revision: 3, changed_keys: ["scores"] }];
      const r = await call(1);
      assert.strictEqual(r.body.mode, "snapshot-required");
      assert.strictEqual(r.body.reason, "visibility-or-structure-change");
    });
    await test("missing cursor history requires a full snapshot", async () => {
      feedRows = [{ revision: 3, changed_keys: ["scores"] }];
      const r = await call(1);
      assert.strictEqual(r.body.mode, "snapshot-required");
      assert.strictEqual(r.body.reason, "cursor-gap-or-retention");
    });
    await test("future cursor requires a full snapshot", async () => {
      const r = await call(4);
      assert.strictEqual(r.body.reason, "future-cursor");
    });
    console.log("State changes endpoint tests: " + passed + " passed, 0 failed.");
  } catch (e) {
    console.error("FAIL", e.stack || e);
    process.exitCode = 1;
  }
})();
