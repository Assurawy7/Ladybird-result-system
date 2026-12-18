/* Disposable localhost-only PostgreSQL tests for append-only design history. */
"use strict";
const {Pool}=require("pg"),fs=require("fs"),path=require("path");
const url=process.env.TEST_DATABASE_URL||"";
function refuse(m){console.error("REFUSING TO RUN: "+m);process.exit(2);}
if(!url)refuse("TEST_DATABASE_URL is required.");
if(process.env.DATABASE_URL)refuse("DATABASE_URL must be unset.");
let u;try{u=new URL(url)}catch(_){refuse("Invalid TEST_DATABASE_URL.");}
if(!["localhost","127.0.0.1","::1"].includes(u.hostname))refuse("Only localhost PostgreSQL is allowed.");
if(decodeURIComponent(u.pathname.slice(1))!=="ladybird_sync_test")refuse("Database must be ladybird_sync_test.");
if(!["postgres:","postgresql:"].includes(u.protocol))refuse("PostgreSQL URL required.");
const pool=new Pool({connectionString:url,max:2});
const migration=fs.readFileSync(path.join(__dirname,"../../db/migrations/0011_design_studio_versions.sql"),"utf8");
function assert(v,m){if(!v)throw new Error(m);}
async function rejects(fn,code){try{await fn()}catch(e){assert(!code||e.code===code,"Expected "+code+", got "+e.code);return;}throw new Error("Expected operation to be rejected.");}
(async()=>{let passed=0;const test=async(n,fn)=>{await fn();passed++;console.log("PASS "+n)};
try{
 await pool.query("DROP TABLE IF EXISTS school_design_publication CASCADE; DROP TABLE IF EXISTS school_design_versions CASCADE;");
 await pool.query(migration);
 await test("migration creates design version and publication tables",async()=>{const r=await pool.query("SELECT to_regclass('school_design_versions') v,to_regclass('school_design_publication') p");assert(r.rows[0].v&&r.rows[0].p,"tables missing")});
 const config={designTokens:{primary:"#123456"},receiptDesign:{density:"compact"},dashboardLayouts:{ADMIN:{summary:false}}};
 await pool.query("INSERT INTO school_design_versions(id,version_number,created_by,label,config) VALUES('sdv_000000000000000000000001',1,'admin','Initial',$1::jsonb)",[JSON.stringify(config)]);
 await pool.query("INSERT INTO school_design_publication(singleton_id,version_id) VALUES(1,'sdv_000000000000000000000001')");
 await test("published pointer references immutable version",async()=>{const r=await pool.query("SELECT v.config->'designTokens'->>'primary' color FROM school_design_publication p JOIN school_design_versions v ON v.id=p.version_id");assert(r.rows[0].color==="#123456","wrong active config")});
 await test("version content cannot be edited",async()=>rejects(()=>pool.query("UPDATE school_design_versions SET label='tampered' WHERE version_number=1"),"55000"));
 await test("version history cannot be deleted",async()=>rejects(()=>pool.query("DELETE FROM school_design_versions WHERE version_number=1"),"55000"));
 await pool.query("INSERT INTO school_design_versions(id,version_number,created_by,label,config) VALUES('sdv_000000000000000000000002',2,'admin','Restored',$1::jsonb)",[JSON.stringify(config)]);
 await pool.query("UPDATE school_design_publication SET version_id='sdv_000000000000000000000002',published_at=NOW() WHERE singleton_id=1");
 await test("restore publishes a new version without changing history",async()=>{const r=await pool.query("SELECT p.version_id,v.version_number FROM school_design_publication p JOIN school_design_versions v ON v.id=p.version_id");assert(Number(r.rows[0].version_number)===2,"restore pointer not updated");const old=await pool.query("SELECT label FROM school_design_versions WHERE version_number=1");assert(old.rows[0].label==="Initial","old version changed")});
 console.log("\ndesign version PostgreSQL tests: "+passed+" passed, 0 failed.");
}catch(e){console.error("FAIL",e.stack||e);process.exitCode=1}
finally{try{await pool.query("DROP TABLE IF EXISTS school_design_publication CASCADE; DROP TABLE IF EXISTS school_design_versions CASCADE;")}catch(e){console.error("cleanup",e.message)}await pool.end()}
})();
