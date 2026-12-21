"use strict";
const assert = require("assert");
const {
  changedRootKeys, requiresSnapshot, buildProjectedPatch,
  changeFeedReady, enabled
} = require("../netlify/functions/_change-feed-schema");

const tests = [];
function test(name, fn) { tests.push([name, fn]); }

test("detects only changed root-level state domains", () => {
  const keys = changedRootKeys(
    { students: [{ id: "1", name: "A" }], scores: [], school: { name: "X" } },
    { students: [{ id: "1", name: "B" }], scores: [], school: { name: "X" } }
  );
  assert.deepStrictEqual(keys, ["students"]);
});

test("detects newly added and removed domains", () => {
  assert.deepStrictEqual(changedRootKeys({ a: 1, b: 2 }, { a: 1, c: 3 }), ["b", "c"]);
});

test("permission and structure changes require full snapshot recovery", () => {
  assert.strictEqual(requiresSnapshot(["scores"]), false);
  assert.strictEqual(requiresSnapshot(["teacherAssignments"]), true);
  assert.strictEqual(requiresSnapshot(["users"]), true);
  assert.strictEqual(requiresSnapshot(["classArms"]), true);
});

test("projected patch contains only requested authorised roots", () => {
  const patch = buildProjectedPatch({ students: [{ id: "s1" }], school: { name: "Hidden from patch" } }, ["students"]);
  assert.deepStrictEqual(patch, { v: 1, o: { students: { "=": [{ id: "s1" }] } } });
  assert.strictEqual(Object.prototype.hasOwnProperty.call(patch.o, "school"), false);
});

test("removed projected root is represented as null", () => {
  assert.deepStrictEqual(buildProjectedPatch({}, ["scores"]), { v: 1, o: { scores: { "=": null } } });
});

test("feature flag is disabled by default", () => {
  const previous = process.env.INCREMENTAL_SYNC;
  delete process.env.INCREMENTAL_SYNC;
  assert.strictEqual(enabled(), false);
  if (previous !== undefined) process.env.INCREMENTAL_SYNC = previous;
});

test("schema readiness fails closed when migration is unavailable", async () => {
  const previous = process.env.INCREMENTAL_SYNC;
  delete process.env.INCREMENTAL_SYNC;
  const result = await changeFeedReady({ query: async () => ({ rows: [] }) }, Date.now() + 60000);
  assert.strictEqual(result, false);
  if (previous !== undefined) process.env.INCREMENTAL_SYNC = previous;
});

test("state-save records change metadata in the same transaction after accepted state is written", () => {
  const fs = require("fs");
  const source = fs.readFileSync(require("path").join(__dirname, "../netlify/functions/state-save.js"), "utf8");
  assert(source.includes('if (incrementalSyncEnabled()) changeFeedReadyForSave = await changeFeedReady({ query: poolQuery });'));
  const updateAt = source.indexOf('UPDATE school_state SET state = $1');
  const feedAt = source.indexOf('INSERT INTO school_state_changes (revision, changed_keys)');
  const commitBoundary = source.indexOf('const result = await withTransaction(async (client) =>');
  assert(updateAt > commitBoundary && feedAt > updateAt, "feed insert must follow the state update inside withTransaction");
  assert(source.includes('changedRootKeys(serverState, finalState)'), "feed keys must describe the server-accepted final state");
});

(async () => {
  for (const [name, fn] of tests) { await fn(); console.log("PASS " + name); }
  test("browser sync negotiates incremental changes and falls back to full snapshots", () => {
  const fs = require("fs");
  const source = fs.readFileSync(require("path").join(__dirname, "../source/02-state.js"), "utf8");
  assert(source.includes('apiCall("/state-changes?since=" + encodeURIComponent(since)'));
  assert(source.includes('function applyIncrementalRootPatch(base, patch)'));
  assert(source.includes('if (change.mode === "snapshot-required") return snapshotFallback();'));
  assert(source.includes('if (!patched) return snapshotFallback();'));
  assert(source.includes('apiGetState(-1).then(function(res){ return { response:res, fullSnapshot:true }; })'));
  assert(source.includes('_incrementalSyncDisabledUntil = Date.now() + 60000'));
});

console.log("Incremental sync schema tests completed.");
})().catch(error => { console.error("FAIL", error.stack || error); process.exitCode = 1; });
