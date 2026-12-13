/* Slice 3 - school fees: the full rule-suite against the in-memory store (fast, always runs).
   The IDENTICAL suite runs against real PostgreSQL via tests/db/fees.pg.test.js (needs TEST_DATABASE_URL). */
const { createFeesService } = require("../netlify/functions/_fees-service");
const { createMemoryStore } = require("./helpers/fees-memory-store");
const runSuite = require("./helpers/fees-suite");
const NOW = runSuite.NOW;
const makeEnv = async () => {
  const store = createMemoryStore(runSuite.refs(), { now: () => NOW });
  return { store, svc: createFeesService(store, { now: () => NOW }) };
};
runSuite("in-memory store", makeEnv, { hasRawSql: false })().then((r) => process.exit(r.fail ? 1 : 0));
