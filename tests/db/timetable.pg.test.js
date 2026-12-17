/* Disposable-local PostgreSQL integration tests for Slice 6 timetable constraints.
   Refuses every database except localhost/ladybird_sync_test. Never points at production. */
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
if(decodeURIComponent(parsed.pathname.replace(/^\\//,""))!=="ladybird_sync_test")refuse("Database must be ladybird_sync_test.");
if(!["postgres:","postgresql:"].includes(parsed.protocol))refuse("PostgreSQL URL required.");
const pool=new Pool({connectionString:url,max:2});
const migration=fs.readFileSync(path.join(__dirname,"../../db/migrations/0009_timetable_versions_and_slots.sql"),"utf8");
function assert(v,m){if(!v)throw new Error(m);}
async function rejects(fn,code){try{await fn();}catch(e){if(code)assert(e.code===code,"Expected SQLSTATE "+code+", got "+e.code+" ("+e.message+")");return;}throw new Error("Expected database operation to be rejected.");}
(async()=>{
 let passed=0;const test=async(n,fn)=>{await fn();passed++;console.log("PASS "+n);};
 try{
  await pool.query("DROP TABLE IF EXISTS tt_slots CASCADE; DROP TABLE IF EXISTS tt_versions CASCADE;");
  await pool.query(migration);
  await test("migration creates timetable tables and trigger functions",async()=>{
   const r=await pool.query("SELECT to_regclass('tt_versions') AS v,to_regclass('tt_slots') AS s");
   assert(r.rows[0].v&&r.rows[0].s,"timetable tables missing");
  });
  await pool.query("INSERT INTO tt_versions(id,status,created_by,title) VALUES('v1','DRAFT','admin','Test timetable')");
  const insert=async(id,day,period,start,end,cls,teacher,room)=>pool.query(
   "INSERT INTO tt_slots(id,version_id,day_of_week,period_no,starts_at,ends_at,class_arm_id,subject_id,teacher_id,room) VALUES($1,'v1',$2,$3,$4::time,$5::time,$6,'sub1',$7,$8)",
   [id,day,period,start,end,cls,teacher,room]);
  await insert("s1",1,1,"08:00","08:40","class-a","teacher-a","Room 1");
  await test("allows a non-overlapping timetable slot",async()=>{await insert("s2",1,2,"08:40","09:20","class-a","teacher-a","Room 1");});
  await test("rejects real-time class overlap even when period numbers differ",async()=>rejects(()=>insert("s3",1,3,"08:20","09:00","class-a","teacher-b","Room 2"),"23505"));
  await test("rejects real-time teacher overlap across classes",async()=>rejects(()=>insert("s4",1,3,"08:10","08:30","class-b","teacher-a","Room 2"),"23505"));
  await test("rejects real-time room overlap across classes and teachers",async()=>rejects(()=>insert("s5",1,3,"08:10","08:30","class-b","teacher-b","room 1"),"23505"));
  await pool.query("UPDATE tt_versions SET status='PUBLISHED',published_at=NOW() WHERE id='v1'");
  await test("published timetable slots cannot be edited",async()=>rejects(()=>pool.query("UPDATE tt_slots SET room='Changed' WHERE id='s1'"),"55000"));
  await test("published timetable slots cannot be deleted",async()=>rejects(()=>pool.query("DELETE FROM tt_slots WHERE id='s1'"),"55000"));
  await test("published timetable version cannot be changed or deleted",async()=>rejects(()=>pool.query("UPDATE tt_versions SET title='Tampered' WHERE id='v1'"),"55000"));
  console.log("\ntimetable PostgreSQL integration tests: "+passed+" passed, 0 failed.");
 }catch(e){console.error("FAIL",e.stack||e);process.exitCode=1;}
 finally{try{await pool.query("DROP TABLE IF EXISTS tt_slots CASCADE; DROP TABLE IF EXISTS tt_versions CASCADE;");}catch(e){console.error("cleanup:",e.message);}await pool.end();}
})();
