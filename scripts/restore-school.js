#!/usr/bin/env node
/* Isolated PostgreSQL restore drill. This is deliberately opt-in and never
   runs as part of CI. It refuses source/same-database and non-disposable
   targets, verifies the backup checksum/archive, and requires an empty target.
   Usage: CONFIRM_ISOLATED_RESTORE=YES RESTORE_TARGET_DATABASE_URL=... node --env-file=.env.local scripts/restore-school.js backup.dump
*/
"use strict";
const fs=require("fs");
const {spawnSync}=require("child_process");
const {parseDatabaseUrl,verifyBackup}=require("./backup-school");

async function restoreSchool(opts){
  opts=opts||{};
  const env=opts.env||process.env;
  const file=opts.file||env.BACKUP_FILE;
  if(!file||!fs.existsSync(file)) throw new Error("Provide an existing BACKUP_FILE.");
  if(env.CONFIRM_ISOLATED_RESTORE!=="YES") throw new Error("Refusing restore: set CONFIRM_ISOLATED_RESTORE=YES only for an approved isolated drill.");
  const target=parseDatabaseUrl(env.RESTORE_TARGET_DATABASE_URL);
  const manifest=JSON.parse(fs.readFileSync(file+".manifest.json","utf8"));
  const targetPort=target.env.PGPORT;
  const sameDatabaseName=target.database.toLowerCase()===String(manifest.databaseName).toLowerCase();
  const sameSourceIdentity=target.host.toLowerCase()===String(manifest.databaseHost).toLowerCase();
  // Host aliases and DNS changes can disguise the source server. Require a
  // distinct target database name even when another hostname is supplied.
  if(sameDatabaseName || (sameSourceIdentity && sameDatabaseName)){
    throw new Error("Refusing restore: target database name matches the source database.");
  }
  if(!/(restore|disposable|drill|test)/i.test(target.database)){
    throw new Error("Refusing restore: target database name must clearly identify an isolated restore/test database.");
  }
  const run=opts.run||spawnSync;
  const checked=await verifyBackup(file,{run,pgRestore:opts.pgRestore});
  const psql=run(opts.psql||"psql",["--no-psqlrc","--tuples-only","--no-align","--command","SELECT count(*) FROM pg_tables WHERE schemaname = 'public'","--dbname="+target.database],{env:Object.assign({},process.env,target.env),encoding:"utf8",maxBuffer:1024*1024});
  if(psql.error||psql.status!==0) throw new Error("Could not verify that the restore target is accessible; nothing was restored.");
  const tableCount=Number(String(psql.stdout||"").trim());
  if(!Number.isInteger(tableCount)||tableCount!==0) throw new Error("Refusing restore: target database is not empty.");
  const restored=run(opts.pgRestore||"pg_restore",["--exit-on-error","--single-transaction","--no-owner","--no-privileges","--dbname="+target.database,file],{env:Object.assign({},process.env,target.env),encoding:"utf8",maxBuffer:16*1024*1024});
  if(restored.error||restored.status!==0) throw new Error("Restore failed. The single transaction was rolled back; inspect PostgreSQL logs without exposing credentials.");
  return {ok:true,targetHost:target.host,targetDatabase:target.database,sourceDatabase:manifest.databaseName,backupSha256:checked.sha256};
}
if(require.main===module){
  (async()=>{try{
    const result=await restoreSchool({file:process.argv[2]});
    console.log("Isolated restore drill completed.");
    console.log("Target: "+result.targetHost+"/"+result.targetDatabase);
    console.log("Backup SHA-256: "+result.backupSha256);
    console.log("Next: run application health checks and compare expected school records.");
  }catch(e){console.error(e.message);process.exit(1);}})();
}
module.exports={restoreSchool};
