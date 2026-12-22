/* Schema-readiness guard for the offline idempotency ledger (migration 0008).
   Uses a FAKE client that behaves like a real database in both states, so it runs with no
   PostgreSQL. It proves: (1) with 0008 missing, a save that carries an opId still succeeds and
   never touches request_hash/response (the column-does-not-exist failure that would block data entry);
   (2) with 0008 present, the ledger is used exactly as before (replay, mismatch 409);
   (3) the guard only ever reads information_schema. The real-PostgreSQL equivalents remain in
   tests/db/state-save.pg.test.js (CI only - NOT executed here). */
"use strict";
const path = require("path");
const root = path.join(__dirname, "../netlify/functions");
let pass = 0, fail = 0;
const t = (n, c) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n); };
function mock(file, exports) { const id = require.resolve(path.join(root, file)); require.cache[id] = { id, filename: id, loaded: true, exports }; }

const users = [{ id: "admin-1", username: "admin", role: "ADMIN", active: true }, { id: "admin-2", username: "admin2", role: "ADMIN", active: true }];
let db;   // { ledgerSchema: "legacy"|"v8", revision, state, ledger: Map, queries: [] }
function newDb(ledgerSchema) { return { ledgerSchema, revision: 1, state: { school: { name: "S", motto: "m0" }, users }, ledger: new Map(), queries: [] }; }

function fakeClient() {
  return { query: async (sql, p) => {
    db.queries.push(sql);
    if (/^\s*SELECT revision, updated_at FROM school_state/.test(sql)) return { rows: [{ revision: db.revision, updated_at: "t" + db.revision }] };
    if (/^\s*SELECT state FROM school_state/.test(sql)) return { rows: [{ state: db.state }] };
    if (/information_schema\.columns/.test(sql)) {
      const cols = db.ledgerSchema === "v8" ? ["request_hash", "response"] : [];
      return { rows: cols.filter((c) => (p[0] || []).indexOf(c) > -1).map((c) => ({ column_name: c })) };
    }
    if (/FROM sync_ops_applied/.test(sql) || /INSERT INTO sync_ops_applied/.test(sql)) {
      if (db.ledgerSchema !== "v8") { const e = new Error('column "request_hash" of relation "sync_ops_applied" does not exist'); e.code = "42703"; throw e; }
      if (/^\s*SELECT/.test(sql)) { const r = db.ledger.get(p[0]); return { rows: r ? [r] : [] }; }
      db.ledger.set(p[0], { user_id: p[1], request_hash: p[2], response: JSON.parse(p[3]) }); return { rows: [] };
    }
    if (/FROM term_archive_restores/.test(sql)) { const e = new Error("relation term_archive_restores does not exist"); e.code = "42P01"; throw e; }
    if (/FROM term_archives/.test(sql)) return { rows: [] };
    if (/^\s*UPDATE school_state/.test(sql)) { db.state = JSON.parse(p[0]); db.revision = p[1]; return { rows: [{ updated_at: "t" + db.revision }] }; }
    throw new Error("UNEXPECTED SQL in fake client: " + sql.slice(0, 80));
  } };
}
mock("_db.js", { withTransaction: async (fn) => fn(fakeClient()), query: async (sql, p) => fakeClient().query(sql, p) });
mock("_auth.js", { getAuthedUser: async (event) => { const id = (event.headers && event.headers.cookie || "").replace(/^user=/, ""); const u = users.find((x) => x.id === id); return u ? { userId: id, user: u, token: "x" } : null; } });
mock("_scope.js", { stateForClient: (s) => s });
mock("_admission.js", { findAdmissionConflicts: () => [] });
mock("_fees-guard.js", { protectStudentsWithFees: async () => [], noticeFor: () => "" });
mock("_publish-notify.js", { notifyPublished: async () => {} });
mock("_state.js", { sanitizeStateForClient: (s) => s, hashIncomingPasswords: async () => {}, preserveExistingPasswordHashes: () => {}, buildAuthorizedState: (a, o, inc) => inc });
mock("_patch.js", { applyPatch: (s, p) => Object.assign({}, s, p) });
mock("_http.js", { respond: (e, status, body) => ({ statusCode: status, body: JSON.stringify(body) }) });
mock("_cache.js", { getState: () => null, setState: () => {} });
const guard = require(path.join(root, "_sync-schema.js"));
const handler = require(path.join(root, "state-save.js")).handler;
async function save(user, patch, opId, base) {
  const r = await handler({ httpMethod: "POST", headers: { cookie: "user=" + user }, body: JSON.stringify({ patch, opId, baseRevision: base == null ? db.revision : base }) });
  return { status: r.statusCode, body: JSON.parse(r.body) };
}
const touchedLedger = () => db.queries.some((q) => /(FROM|INTO)\s+sync_ops_applied/i.test(q));

(async () => {
  // --- A. database WITHOUT migration 0008 (code shipped before the migration) ---
  guard._resetForTests(); db = newDb("legacy");
  let r = await save("admin-1", { school: { name: "S", motto: "m1" } }, "operation-0001");
  t("A1 save carrying an opId SUCCEEDS when migration 0008 is not applied", r.status === 200 && r.body.ok === true);
  t("A2 the save really committed (revision advanced, data written)", db.revision === 2 && db.state.school.motto === "m1");
  t("A3 the ledger table was never queried (no column-does-not-exist failure possible)", !touchedLedger());
  r = await save("admin-1", { school: { name: "S", motto: "m2" } }, "operation-0002");
  t("A4 a second opId save also succeeds", r.status === 200 && db.revision === 3);
  const schemaChecksA = db.queries.filter((q) => /information_schema/.test(q) && !/school_state_gz/.test(q)).length;
  t("A5 negative readiness result is cached briefly (not re-queried on every save)", schemaChecksA === 1);
  r = await save("admin-1", { school: { name: "S", motto: "legacy" } }, null);
  t("A6 an older client with no opId still works", r.status === 200 && db.state.school.motto === "legacy");
  t("A7 unauthenticated saves are still rejected", (await save("nobody", { x: 1 }, "operation-0003")).status === 401);

  // --- B. database WITH migration 0008: behaviour unchanged ---
  guard._resetForTests(); db = newDb("v8");
  r = await save("admin-1", { school: { name: "S", motto: "b1" } }, "operation-0001");
  t("B1 first op commits and is recorded in the ledger", r.status === 200 && db.ledger.has("operation-0001") && db.revision === 2);
  r = await save("admin-1", { school: { name: "S", motto: "b1" } }, "operation-0001", 1);
  t("B2 identical replay returns the original response without a second write", r.status === 200 && r.body.replayed === true && db.revision === 2);
  r = await save("admin-1", { school: { name: "S", motto: "tampered" } }, "operation-0001", 1);
  t("B3 same opId with a different request is rejected 409, state unchanged", r.status === 409 && db.state.school.motto === "b1");
  r = await save("admin-2", { school: { name: "S", motto: "b1" } }, "operation-0001", 1);
  t("B4 same opId from another user is rejected 409", r.status === 409);
  const checksB = db.queries.filter((q) => /information_schema/.test(q) && !/school_state_gz/.test(q)).length;
  t("B5 once the schema is confirmed ready it is not re-checked", checksB === 1);

  // --- C. the guard itself ---
  guard._resetForTests();
  const reads = []; const c = { query: async (sql) => { reads.push(sql); return { rows: [{ column_name: "request_hash" }] }; } };
  t("C1 only one of the two required columns present => NOT ready", (await guard.idempotencyLedgerReady(c, 1000)) === false);
  t("C2 the guard issues only SELECTs against information_schema", reads.every((q) => /^\s*SELECT/i.test(q) && /information_schema/.test(q)));
  t("C3 a negative result within the cooldown is not re-queried", (await guard.idempotencyLedgerReady(c, 2000)) === false && reads.length === 1);
  const c2 = { query: async () => ({ rows: [{ column_name: "request_hash" }, { column_name: "response" }] }) };
  t("C4 after the cooldown a re-check can flip to ready once migrated", (await guard.idempotencyLedgerReady(c2, 1000 + 60000)) === true);

  // --- D. the probe must never break a save ---
  guard._resetForTests(); db = newDb("v8");
  let boom = 0; const flaky = { query: async () => { boom++; if (boom === 1) throw new Error("permission denied for information_schema"); return { rows: [{ column_name: "request_hash" }, { column_name: "response" }] }; } };
  t("D1 a failing probe means 'not ready' for that request (legacy save), it does not throw", (await guard.idempotencyLedgerReady(flaky, 1000)) === false);
  t("D2 the failure is NOT cached: the next request re-probes and then uses the ledger", (await guard.idempotencyLedgerReady(flaky, 1001)) === true);
  const src = require("fs").readFileSync(path.join(root, "state-save.js"), "utf8");
  t("D3 state-save probes on the pooled connection, never inside the save transaction", /idempotencyLedgerReady\(\{ query: poolQuery \}\)/.test(src) && !/idempotencyLedgerReady\(client\)/.test(src));

  console.log("\n" + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
