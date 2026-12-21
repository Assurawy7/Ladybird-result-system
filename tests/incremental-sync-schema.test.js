"use strict";
const assert = require("assert");
const {
  changedRootKeys, requiresSnapshot, buildProjectedPatch,
  changeFeedReady, enabled
} = require("../netlify/functions/_change-feed-schema");

function test(name, fn) { fn(); console.log("PASS " + name); }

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

console.log("Incremental sync schema tests completed.");
