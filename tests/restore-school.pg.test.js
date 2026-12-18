"use strict";
/* Real pg_dump -> checksum -> pg_restore acceptance against disposable PostgreSQL only.
   Required TEST_DATABASE_URL must point to a disposable local PostgreSQL service DB. */
const assert=require("assert");
const os=require("os");
const fs=require("fs");
const path=require("path");
const {spawnSync}=require("child_process");
const {parseDatabaseUrl,backupSchool}=require("../scripts/backup-school");
const {restoreSchool}=require("../scripts/restore-school");
const baseUrl=process.env.TEST_DATABASE_URL;
if(!baseUrl) throw new Error("TEST_DATABASE_URL is required; refusing to guess a database.");
const base=parseDatabaseUrl(baseUrl);
const sourceName="ladybird_source_restore_test";
const targetName="ladybird_restore_drill_test";
const sourceUrl=new URL(baseUrl);sourceUrl.pathname="/"+sourceName;
const targetUrl=new URL(baseUrl);targetUrl.pathname="/"+targetName;
const run=(cmd,args,options)=>{const opts=Object.assign({encoding:"utf8",maxBuffer:16*1024*1024},options||{});opts.env=Object.assign({},process.env,opts.env||base.env);const r=spawnSync(cmd,args,opts);if(r.error||r.status!==0)throw new Error(cmd+" failed: "+String(r.stderr||r.error||"").slice(0,500));return r.stdout||"";};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"ladybird-real-restore-"));
(async()=>{
let sourceCreated=false,targetCreated=false;
try{
 run("createdb",[sourceName],{env:base.env});sourceCreated=true;
 run("createdb",[targetName],{env:base.env});targetCreated=true;
 const source=parseDatabaseUrl(sourceUrl.toString());
 run("psql",["--no-psqlrc","--set","ON_ERROR_STOP=1","--dbname="+sourceName,"--command","CREATE TABLE restore_probe(id integer PRIMARY KEY, note text NOT NULL); INSERT INTO restore_probe VALUES (1,'backup verified'),(2,'restore verified');"],source.env);
 const backup=await backupSchool({env:{DATABASE_URL:sourceUrl.toString()},dir});
 const restored=await restoreSchool({file:backup.file,env:{CONFIRM_ISOLATED_RESTORE:"YES",RESTORE_TARGET_DATABASE_URL:targetUrl.toString()}});
 assert.strictEqual(restored.ok,true);
 const target=parseDatabaseUrl(targetUrl.toString());
 const count=run("psql",["--no-psqlrc","--tuples-only","--no-align","--dbname="+targetName,"--command","SELECT count(*) FROM restore_probe"],target.env).trim();
 const note=run("psql",["--no-psqlrc","--tuples-only","--no-align","--dbname="+targetName,"--command","SELECT string_agg(note, ',' ORDER BY id) FROM restore_probe"],target.env).trim();
 assert.strictEqual(count,"2");
 assert.strictEqual(note,"backup verified,restore verified");
 console.log("Real PostgreSQL backup/restore drill: passed (2 rows verified in isolated target).");
}finally{
 if(targetCreated)try{run("dropdb",[targetName],{env:base.env});}catch(e){console.error("Could not drop disposable target DB.");}
 if(sourceCreated)try{run("dropdb",[sourceName],{env:base.env});}catch(e){console.error("Could not drop disposable source DB.");}
 fs.rmSync(dir,{recursive:true,force:true});
}
})().catch(e=>{console.error(e.stack||e);process.exit(1);});
