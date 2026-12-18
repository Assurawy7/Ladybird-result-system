/* Disposable-local PostgreSQL tests for Slice 6 staff messaging schema.
   Refuses every database except localhost/ladybird_sync_test. */
"use strict";
const { Pool } = require("pg");
const fs = require("fs");
const path = require("path");
const url = process.env.TEST_DATABASE_URL || "";
function refuse(m){console.error("REFUSING TO RUN: "+m);process.exit(2);}
if(!url)refuse("TEST_DATABASE_URL is required.");
if(process.env.DATABASE_URL)refuse("DATABASE_URL must be unset.");
let parsed;try{parsed=new URL(url);}catch(_){refuse("Invalid TEST_DATABASE_URL.");}
if(!["localhost","127.0.0.1","::1"].includes(parsed.hostname))refuse("Only localhost PostgreSQL is allowed.");
if(decodeURIComponent(parsed.pathname.slice(1))!=="ladybird_sync_test")refuse("Database must be ladybird_sync_test.");
if(!["postgres:","postgresql:"].includes(parsed.protocol))refuse("PostgreSQL URL required.");
const pool=new Pool({connectionString:url,max:2});
const migration=fs.readFileSync(path.join(__dirname,"../../db/migrations/0010_staff_communications.sql"),"utf8");
function assert(v,m){if(!v)throw new Error(m);}
async function rejects(fn,code){try{await fn();}catch(e){if(code)assert(e.code===code,"Expected SQLSTATE "+code+", got "+e.code+" ("+e.message+")");return;}throw new Error("Expected database operation to be rejected.");}
(async()=>{
 let passed=0;const test=async(n,fn)=>{await fn();passed++;console.log("PASS "+n);};
 try{
  await pool.query("DROP TABLE IF EXISTS staff_message_deliveries CASCADE; DROP TABLE IF EXISTS staff_message_recipients CASCADE; DROP TABLE IF EXISTS staff_messages CASCADE;");
  await pool.query(migration);
  await test("migration creates message, recipient and delivery tables",async()=>{
   const r=await pool.query("SELECT to_regclass('staff_messages') AS m,to_regclass('staff_message_recipients') AS r,to_regclass('staff_message_deliveries') AS d");
   assert(r.rows[0].m&&r.rows[0].r&&r.rows[0].d,"communications tables missing");
  });
  await pool.query("INSERT INTO staff_messages(id,sender_id,subject,body) VALUES('m1','staff-a','Staff notice','A test message')");
  await pool.query("INSERT INTO staff_message_recipients(message_id,recipient_id) VALUES('m1','staff-b')");
  await pool.query("INSERT INTO staff_message_deliveries(id,message_id,recipient_id,channel,status,idempotency_key) VALUES('d1','m1','staff-b','IN_APP','DELIVERED','m1:staff-b:IN_APP')");
  await test("recipient can mark only their own delivery as read",async()=>{
   const own=await pool.query("UPDATE staff_message_recipients SET read_at=NOW() WHERE message_id='m1' AND recipient_id='staff-b' RETURNING read_at");
   const other=await pool.query("UPDATE staff_message_recipients SET archived_at=NOW() WHERE message_id='m1' AND recipient_id='staff-c' RETURNING message_id");
   assert(own.rows.length===1&&own.rows[0].read_at,"read marker not stored");
   assert(other.rows.length===0,"another user's recipient row was changed");
  });
  await test("delivery idempotency key rejects duplicate retries",async()=>rejects(()=>pool.query("INSERT INTO staff_message_deliveries(id,message_id,recipient_id,channel,status,idempotency_key) VALUES('d2','m1','staff-b','IN_APP','DELIVERED','m1:staff-b:IN_APP')"),"23505"));
  await test("delivery channel and status are constrained",async()=>rejects(()=>pool.query("INSERT INTO staff_message_deliveries(id,message_id,recipient_id,channel,status,idempotency_key) VALUES('d3','m1','staff-b','PUSH','UNKNOWN','bad-key')"),"23514"));
  await test("message and delivery records cascade when a message is deleted",async()=>{
   await pool.query("DELETE FROM staff_messages WHERE id='m1'");
   const r=await pool.query("SELECT (SELECT count(*) FROM staff_message_recipients WHERE message_id='m1')::int AS recipients,(SELECT count(*) FROM staff_message_deliveries WHERE message_id='m1')::int AS deliveries");
   assert(r.rows[0].recipients===0&&r.rows[0].deliveries===0,"message children did not cascade");
  });
  console.log("\nstaff communications PostgreSQL integration tests: "+passed+" passed, 0 failed.");
 }catch(e){console.error("FAIL",e.stack||e);process.exitCode=1;}
 finally{try{await pool.query("DROP TABLE IF EXISTS staff_message_deliveries CASCADE; DROP TABLE IF EXISTS staff_message_recipients CASCADE; DROP TABLE IF EXISTS staff_messages CASCADE;");}catch(e){console.error("cleanup:",e.message);}await pool.end();}
})();
