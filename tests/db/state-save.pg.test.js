/* Real state-save handler replay tests against the disposable PostgreSQL CI service.
   All database access is restricted to localhost/ladybird_sync_test. Auth and
   unrelated domain helpers are stubbed; the real handler and PostgreSQL
   transaction/ledger/state writes are exercised.
*/
"use strict";
const { Pool } = require("pg");
const path = require("path");
const url = process.env.TEST_DATABASE_URL || "";
function refuse(message) { console.error("REFUSING TO RUN: " + message); process.exit(2); }
if (!url) refuse("TEST_DATABASE_URL is required.");
if (process.env.DATABASE_URL) refuse("DATABASE_URL must be unset.");
let parsed;
try { parsed = new URL(url); } catch (_) { refuse("Invalid TEST_DATABASE_URL."); }
if (!["localhost","127.0.0.1","::1"].includes(parsed.hostname)) refuse("Only localhost PostgreSQL is allowed.");
if (decodeURIComponent(parsed.pathname.replace(/^\//,"")) !== "ladybird_sync_test") refuse("Database must be ladybird_sync_test.");
if (!["postgres:","postgresql:"].includes(parsed.protocol)) refuse("PostgreSQL URL required.");

const pool = new Pool({connectionString:url,max:3});
const root = path.join(__dirname,"../../netlify/functions");
function mock(file,exports) {
  const id = require.resolve(path.join(root,file));
  require.cache[id] = {id,filename:id,loaded:true,exports};
}
const users = [
  {id:"admin-1",username:"admin",role:"ADMIN",active:true},
  {id:"admin-2",username:"admin2",role:"ADMIN",active:true}
];
mock("_db.js",{withTransaction:async fn=>{
  const client=await pool.connect();
  try { await client.query("BEGIN"); const value=await fn(client); await client.query("COMMIT"); return value; }
  catch(e){ try{await client.query("ROLLBACK");}catch(_){} throw e; }
  finally{client.release();}
}});
mock("_auth.js",{getAuthedUser:async event=>{
  const id=(event.headers&&event.headers.cookie||"").replace(/^user=/,"");
  const user=users.find(u=>u.id===id); return user?{userId:id,user,token:"test"}:null;
}});
mock("_scope.js",{stateForClient:(s)=>s});
mock("_admission.js",{findAdmissionConflicts:()=>[]});
mock("_fees-guard.js",{protectStudentsWithFees:async()=>[],noticeFor:()=>""});
mock("_publish-notify.js",{notifyPublished:async()=>{}});
mock("_state.js",{
  sanitizeStateForClient:s=>s,hashIncomingPasswords:async()=>{},
  preserveExistingPasswordHashes:()=>{},buildAuthorizedState:(auth,_old,incoming)=>incoming
});
mock("_patch.js",{applyPatch:(state,patch)=>Object.assign({},state,patch)});
mock("_http.js",{respond:(_event,status,body)=>({statusCode:status,body:JSON.stringify(body)})});
mock("_cache.js",{getState:()=>null,setState:()=>{}});
const handler=require(path.join(root,"state-save.js")).handler;
function assert(ok,message){if(!ok)throw new Error(message);}
function event(userId,patch,opId,baseRevision=1){return {httpMethod:"POST",headers:{cookie:"user="+userId},body:JSON.stringify({patch,opId,baseRevision})};}
async function invoke(userId,patch,opId,baseRevision){const r=await handler(event(userId,patch,opId,baseRevision));return {status:r.statusCode,body:JSON.parse(r.body)};}
(async()=>{
 let passed=0;
 const test=async(name,fn)=>{await fn();passed++;console.log("PASS "+name);};
 try{
  await pool.query("DROP TABLE IF EXISTS sync_ops_applied CASCADE");
  await pool.query("DROP TABLE IF EXISTS term_archives CASCADE");
  await pool.query("DROP TABLE IF EXISTS school_state CASCADE");
  await pool.query("CREATE TABLE school_state(id integer PRIMARY KEY,state jsonb NOT NULL,revision integer NOT NULL,updated_at timestamptz NOT NULL DEFAULT NOW(),updated_by text)");
  await pool.query("CREATE TABLE term_archives(session_id text,term_id text,status text)");
  await pool.query(fsReadMigration());
  const initial={users,school:{name:"Test school",motto:"before"}};
  await pool.query("INSERT INTO school_state(id,state,revision) VALUES(1,$1::jsonb,1)",[JSON.stringify(initial)]);
  await test("first operation commits state and ledger together",async()=>{
   const r=await invoke("admin-1",{school:{name:"Test school",motto:"after"}},"operation-0001",1);
   assert(r.status===200,"expected 200, got "+r.status);
   const db=await pool.query("SELECT revision,state->'school'->>'motto' AS motto FROM school_state WHERE id=1");
   const ledger=await pool.query("SELECT count(*)::int AS n FROM sync_ops_applied WHERE op_id='operation-0001'");
   assert(db.rows[0].revision===2&&db.rows[0].motto==="after","state write incorrect");
   assert(ledger.rows[0].n===1,"ledger row missing");
  });
  await test("identical operation replay returns original response without second write",async()=>{
   const r=await invoke("admin-1",{school:{name:"Test school",motto:"after"}},"operation-0001",1);
   const db=await pool.query("SELECT revision FROM school_state WHERE id=1");
   assert(r.status===200&&r.body.replayed===true,"replay response missing");
   assert(r.body.revision===2&&db.rows[0].revision===2,"replay incremented revision");
  });
  await test("same operation ID with a different request is rejected with 409",async()=>{
   const r=await invoke("admin-1",{school:{name:"Test school",motto:"tampered"}},"operation-0001",1);
   const db=await pool.query("SELECT revision,state->'school'->>'motto' AS motto FROM school_state WHERE id=1");
   assert(r.status===409,"expected 409, got "+r.status);
   assert(db.rows[0].revision===2&&db.rows[0].motto==="after","mismatched replay changed state");
  });
  await test("same operation ID from another authenticated user is rejected with 409",async()=>{
   const r=await invoke("admin-2",{school:{name:"Test school",motto:"cross-user"}},"operation-0001",1);
   const db=await pool.query("SELECT revision,state->'school'->>'motto' AS motto FROM school_state WHERE id=1");
   assert(r.status===409,"expected 409, got "+r.status);
   assert(db.rows[0].revision===2&&db.rows[0].motto==="after","cross-user replay changed state");
  });
  await test("ledger insert failure rolls back the school-state update",async()=>{
   await pool.query("CREATE OR REPLACE FUNCTION reject_test_sync_op() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.op_id='operation-rollback' THEN RAISE EXCEPTION 'forced ledger failure'; END IF; RETURN NEW; END $$");
   await pool.query("CREATE TRIGGER reject_test_sync_op BEFORE INSERT ON sync_ops_applied FOR EACH ROW EXECUTE FUNCTION reject_test_sync_op()");
   const r=await invoke("admin-1",{school:{name:"Test school",motto:"must-rollback"}},"operation-rollback",2);
   await pool.query("DROP TRIGGER reject_test_sync_op ON sync_ops_applied");
   await pool.query("DROP FUNCTION reject_test_sync_op()");
   const db=await pool.query("SELECT revision,state->'school'->>'motto' AS motto FROM school_state WHERE id=1");
   const ledger=await pool.query("SELECT count(*)::int AS n FROM sync_ops_applied WHERE op_id='operation-rollback'");
   assert(r.status===500,"expected controlled 500 on injected DB failure, got "+r.status);
   assert(db.rows[0].revision===2&&db.rows[0].motto==="after"&&ledger.rows[0].n===0,"partial write survived rollback");
  });
  console.log("\nstate-save PostgreSQL endpoint tests: "+passed+" passed, 0 failed.");
 }catch(e){console.error("FAIL",e.stack||e);process.exitCode=1;}
 finally{
  try{await pool.query("DROP TABLE IF EXISTS sync_ops_applied CASCADE; DROP TABLE IF EXISTS term_archives CASCADE; DROP TABLE IF EXISTS school_state CASCADE;");}catch(e){console.error("cleanup:",e.message);}
  await pool.end();
 }
})();

function fsReadMigration(){
 const fs=require("fs");
 return fs.readFileSync(path.join(__dirname,"../../db/migrations/0008_sync_operation_idempotency.sql"),"utf8");
}
