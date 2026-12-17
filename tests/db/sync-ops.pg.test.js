/* Slice 5 PostgreSQL migration contract test.
   Runs ONLY against the disposable PostgreSQL service declared in CI.
   It refuses remote hosts, non-test database names, and any configured app DATABASE_URL.
   It never connects to Neon or a school deployment.
*/
"use strict";
const { Pool } = require("pg");
const fs = require("fs");
const path = require("path");
const url = process.env.TEST_DATABASE_URL || "";
function refuse(message) { console.error("REFUSING TO RUN: " + message); process.exit(2); }
if (!url) refuse("TEST_DATABASE_URL is required.");
if (process.env.DATABASE_URL) refuse("DATABASE_URL must be unset; this test must not use an application database.");
let parsed;
try { parsed = new URL(url); } catch (_) { refuse("TEST_DATABASE_URL is not a valid URL."); }
if (!["localhost", "127.0.0.1", "::1"].includes(parsed.hostname)) refuse("Only a local disposable PostgreSQL service is allowed.");
if (decodeURIComponent(parsed.pathname.replace(/^\//, "")) !== "ladybird_sync_test") refuse("Database name must be exactly ladybird_sync_test.");
if (parsed.protocol !== "postgres:" && parsed.protocol !== "postgresql:") refuse("Expected a PostgreSQL URL.");
const pool = new Pool({ connectionString: url, max: 2 });
let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log("PASS " + name); }
  catch (e) { failed++; console.error("FAIL " + name + ": " + (e.stack || e.message)); }
}
(async () => {
  try {
    const migration = fs.readFileSync(path.join(__dirname, "../../db/migrations/0008_sync_operation_idempotency.sql"), "utf8");
    await pool.query(migration);
    const exists = await pool.query("SELECT to_regclass('public.sync_ops_applied') AS table_name");
    if (!exists.rows[0].table_name) throw new Error("Migration did not create sync_ops_applied.");
    await pool.query("TRUNCATE sync_ops_applied");
    await test("migration creates the idempotency ledger with required columns", async () => {
      const cols = await pool.query("SELECT column_name, is_nullable FROM information_schema.columns WHERE table_schema='public' AND table_name='sync_ops_applied'");
      const byName = Object.fromEntries(cols.rows.map(x => [x.column_name, x]));
      for (const name of ["op_id","user_id","request_hash","response","created_at"]) if (!byName[name]) throw new Error("Missing column " + name);
      if (byName.op_id.is_nullable !== "NO") throw new Error("op_id must be NOT NULL");
    });
    await test("stored operation response and replay identity are preserved", async () => {
      const response = { ok:true, revision:7, merged:false };
      await pool.query("INSERT INTO sync_ops_applied(op_id,user_id,request_hash,response) VALUES($1,$2,$3,$4::jsonb)", ["sync-op-00000001","teacher-1","hash-a",JSON.stringify(response)]);
      const got = await pool.query("SELECT user_id,request_hash,response FROM sync_ops_applied WHERE op_id=$1", ["sync-op-00000001"]);
      if (got.rowCount !== 1 || got.rows[0].user_id !== "teacher-1" || got.rows[0].request_hash !== "hash-a" || Number(got.rows[0].response.revision) !== 7) throw new Error("Stored replay record did not match.");
    });
    await test("the primary key rejects a duplicate operation ID", async () => {
      let rejected = false;
      try { await pool.query("INSERT INTO sync_ops_applied(op_id,user_id,request_hash,response) VALUES($1,$2,$3,$4::jsonb)", ["sync-op-00000001","teacher-1","hash-a",'{"ok":true}']); }
      catch (e) { rejected = e.code === "23505"; }
      if (!rejected) throw new Error("Duplicate operation ID was not rejected.");
    });
    await test("stored user and request hash allow mismatched replay detection", async () => {
      const got = await pool.query("SELECT user_id,request_hash FROM sync_ops_applied WHERE op_id=$1", ["sync-op-00000001"]);
      const sameRequest = got.rows[0].user_id === "teacher-1" && got.rows[0].request_hash === "hash-a";
      const differentUser = got.rows[0].user_id !== "teacher-2";
      const differentHash = got.rows[0].request_hash !== "hash-b";
      if (!sameRequest || !differentUser || !differentHash) throw new Error("Stored identity/hash cannot distinguish replay mismatch.");
    });
    await test("ledger write rolls back with other writes in the same transaction", async () => {
      await pool.query("CREATE TEMP TABLE sync_ops_atomicity_probe(id TEXT PRIMARY KEY)");
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query("INSERT INTO sync_ops_atomicity_probe(id) VALUES('same-transaction')");
        await client.query("INSERT INTO sync_ops_applied(op_id,user_id,request_hash,response) VALUES($1,$2,$3,$4::jsonb)", ["sync-op-rollback","teacher-1","hash-r",'{"ok":true}']);
        await client.query("ROLLBACK");
      } finally { client.release(); }
      const marker = await pool.query("SELECT count(*)::int AS n FROM sync_ops_atomicity_probe");
      const ledger = await pool.query("SELECT count(*)::int AS n FROM sync_ops_applied WHERE op_id='sync-op-rollback'");
      if (marker.rows[0].n !== 0 || ledger.rows[0].n !== 0) throw new Error("Rollback left partial writes.");
    });
    await pool.query("TRUNCATE sync_ops_applied");
    console.log("\nPostgreSQL migration contract: " + passed + " passed, " + failed + " failed.");
    process.exitCode = failed ? 1 : 0;
  } catch (e) {
    console.error("HARNESS ERROR:", e.stack || e.message);
    process.exitCode = 2;
  } finally { await pool.end(); }
})().catch(e => { console.error(e); process.exit(2); });
