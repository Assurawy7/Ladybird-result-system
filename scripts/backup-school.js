#!/usr/bin/env node
/* ==========================================================================
   scripts/backup-school.js

   Create a private, checksummed PostgreSQL custom-format backup for the
   single school database in DATABASE_URL. Requires pg_dump (PostgreSQL
   client tools). This script never prints the connection URL or password.

   Usage:
     node --env-file=.env.local scripts/backup-school.js
     BACKUP_DIR=/secure/path node --env-file=.env.local scripts/backup-school.js

   This is an explicit operator-run command. It does not run automatically,
   deploy, migrate, restore, or upload data to a third party.
   ========================================================================== */
"use strict";
const fs=require("fs");
const path=require("path");
const crypto=require("crypto");
const {createReadStream}=require("fs");
const {spawnSync}=require("child_process");

function parseDatabaseUrl(value){
  const u=new URL(String(value||""));
  if(!["postgres:","postgresql:"].includes(u.protocol)) throw new Error("DATABASE_URL must be a PostgreSQL URL.");
  const db=decodeURIComponent(u.pathname.replace(/^\//,""));
  if(!u.hostname || !db) throw new Error("DATABASE_URL must include a host and database name.");
  const q=u.searchParams;
  const env={
    PGHOST:u.hostname,
    PGPORT:u.port||"5432",
    PGDATABASE:db,
    PGUSER:decodeURIComponent(u.username),
    PGPASSWORD:decodeURIComponent(u.password),
    PGSSLMODE:q.get("sslmode")||"require",
    PGCONNECT_TIMEOUT:"15"
  };
  return {host:u.hostname,database:db,env};
}
function safeFilePart(value){ return String(value||"school").replace(/[^A-Za-z0-9_-]/g,"_").slice(0,60)||"school"; }
function sha256File(file){
  // Stream large school backups instead of loading the entire dump into RAM.
  return new Promise((resolve,reject)=>{
    const h=crypto.createHash("sha256");
    const stream=createReadStream(file);
    stream.on("error",reject);
    stream.on("data",chunk=>h.update(chunk));
    stream.on("end",()=>resolve(h.digest("hex")));
  });
}
async function backupSchool(opts){
  opts=opts||{};
  const env=opts.env||process.env;
  const parsed=parseDatabaseUrl(env.DATABASE_URL);
  const dir=path.resolve(opts.dir||env.BACKUP_DIR||path.join(process.cwd(),".private-backups"));
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  try{fs.chmodSync(dir,0o700);}catch(e){}
  const stamp=new Date(opts.now||Date.now()).toISOString().replace(/[:.]/g,"-");
  const file=path.join(dir,"ladybird-"+safeFilePart(parsed.database)+"-"+stamp+".dump");
  const run=opts.run||spawnSync;
  const args=["--no-owner","--no-privileges","--format=custom","--file",file,"--dbname="+parsed.database];
  const result=run(opts.pgDump||"pg_dump",args,{env:Object.assign({},process.env,parsed.env),encoding:"utf8",maxBuffer:16*1024*1024});
  if(result.error || result.status!==0){
    try{if(fs.existsSync(file))fs.unlinkSync(file);}catch(e){}
    throw new Error("pg_dump failed. Confirm PostgreSQL client tools and database connectivity; credentials are not displayed.");
  }
  if(!fs.existsSync(file)||fs.statSync(file).size<100) throw new Error("Backup output is missing or unexpectedly small.");
  try{fs.chmodSync(file,0o600);}catch(e){}
  const manifest={
    format:"ladybird-postgresql-custom",
    createdAt:new Date(opts.now||Date.now()).toISOString(),
    databaseHost:parsed.host,
    databaseName:parsed.database,
    file:path.basename(file),
    sizeBytes:fs.statSync(file).size,
    sha256:await sha256File(file)
  };
  const manifestPath=file+".manifest.json";
  fs.writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+"\n",{mode:0o600});
  try{fs.chmodSync(manifestPath,0o600);}catch(e){}
  return {file,manifestPath,manifest};
}
async function verifyBackup(file,opts){
  opts=opts||{};
  const manifestPath=file+".manifest.json";
  if(!fs.existsSync(file)||!fs.existsSync(manifestPath)) throw new Error("Backup or its manifest is missing.");
  const manifest=JSON.parse(fs.readFileSync(manifestPath,"utf8"));
  const actual=await sha256File(file);
  if(actual!==manifest.sha256) throw new Error("Backup checksum mismatch.");
  const run=opts.run||spawnSync;
  const result=run(opts.pgRestore||"pg_restore",["--list",file],{encoding:"utf8",maxBuffer:16*1024*1024});
  if(result.error||result.status!==0||!String(result.stdout||"").trim()) throw new Error("pg_restore could not read the backup archive.");
  return {ok:true,sha256:actual,sizeBytes:fs.statSync(file).size,databaseName:manifest.databaseName};
}
if(require.main===module){
  (async()=>{try{
    const result=await backupSchool();
    const checked=await verifyBackup(result.file);
    console.log("Backup created and archive-verified.");
    console.log("File: "+result.file);
    console.log("Size: "+checked.sizeBytes+" bytes");
    console.log("SHA-256: "+checked.sha256);
    console.log("Manifest: "+result.manifestPath);
    console.log("Note: archive verification is not a substitute for an isolated restore drill.");
  }catch(e){console.error(e.message);process.exit(1);}})();
}
module.exports={parseDatabaseUrl,safeFilePart,sha256File,backupSchool,verifyBackup};
