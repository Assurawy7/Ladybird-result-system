"use strict";
const assert=require("assert");
const fs=require("fs");
const os=require("os");
const path=require("path");
const {parseDatabaseUrl,safeFilePart,backupSchool,verifyBackup}=require("../scripts/backup-school");
const parsed=parseDatabaseUrl("postgresql://school_user:very-secret@db.example.test:5432/ladybird?sslmode=require");
assert.strictEqual(parsed.host,"db.example.test");
assert.strictEqual(parsed.database,"ladybird");
assert.strictEqual(parsed.env.PGPASSWORD,"very-secret");
assert.ok(!JSON.stringify({host:parsed.host,database:parsed.database}).includes("very-secret"));
assert.strictEqual(parsed.env.PGSSLMODE,"require");
assert.strictEqual(safeFilePart("../db/name"),"___db_name");
assert.throws(()=>parseDatabaseUrl("https://example.test/db"),/PostgreSQL URL/);
assert.throws(()=>parseDatabaseUrl("postgresql://db.example.test"),/host and database/);

(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"ladybird-backup-test-"));
 try{
  const calls=[];
  const env={DATABASE_URL:"postgresql://school_user:very-secret@db.example.test:5432/ladybird?sslmode=require"};
  const run=(command,args,options)=>{
    calls.push({command,args,options});
    if(command==="pg_dump"){
      const output=args[args.indexOf("--file")+1];
      fs.writeFileSync(output,Buffer.alloc(256,7));
      return {status:0,stdout:"",stderr:""};
    }
    return {status:0,stdout:"; Archive created at 2026-12-17\\n1; 0 0 TABLE public school_state postgres\\n",stderr:""};
  };
  const result=await backupSchool({env,dir,now:"2026-12-17T00:00:00.000Z",run});
  assert.ok(fs.existsSync(result.file));
  assert.ok(fs.existsSync(result.manifestPath));
  assert.strictEqual(fs.statSync(result.file).mode & 0o777,0o600);
  const manifestText=fs.readFileSync(result.manifestPath,"utf8");
  assert.ok(!manifestText.includes("very-secret"));
  assert.strictEqual(result.manifest.sha256.length,64);
  const verified=await verifyBackup(result.file,{run});
  assert.strictEqual(verified.ok,true);
  assert.strictEqual(calls[0].command,"pg_dump");
  assert.ok(!calls[0].args.join(" ").includes("very-secret"));
  assert.strictEqual(calls[0].options.env.PGPASSWORD,"very-secret");
  fs.appendFileSync(result.file,"tamper");
  await assert.rejects(()=>verifyBackup(result.file,{run}),/checksum mismatch/);
  console.log("Backup safety tests: 17 passed.");
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e.stack||e);process.exit(1);});
