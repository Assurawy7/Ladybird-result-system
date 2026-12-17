"use strict";
const assert=require("assert");
const fs=require("fs");
const vm=require("vm");
const path=require("path");
const source=fs.readFileSync(path.join(__dirname,"../service-worker.template.js"),"utf8");
function workerWithChecks(checks){
 const handlers={}, deleted=[];
 let calls=0, skipped=0, claimed=0, opened=0, puts=0;
 const self={addEventListener:(name,fn)=>{handlers[name]=fn;},skipWaiting:async()=>{skipped++;},clients:{claim:async()=>{claimed++;}}};
 const caches={
  open:async()=>{opened++;return {put:async()=>{puts++;}};},
  keys:async()=>["old-school-cache","ladybird-school-__CACHE_VERSION__"],
  delete:async name=>{deleted.push(name);return true;}
 };
 const context={self,caches,Request:function(url,options){this.url=url;this.options=options;},fetch:async()=>({ok:true,clone(){return this;}})};
 vm.runInNewContext(source,context);
 context.ladybirdWorkerHasPendingSync=async()=>!!checks[calls++];
 return {handlers,context,deleted,get skipped(){return skipped;},get claimed(){return claimed;},get opened(){return opened;},get puts(){return puts;},get calls(){return calls;}};
}
(async()=>{
 let pass=0;const test=(name,fn)=>Promise.resolve().then(fn).then(()=>{pass++;console.log("PASS "+name);});
 await test("pending work present at install prevents cache replacement",async()=>{
  const w=workerWithChecks([true]);let p;
  w.handlers.install({waitUntil:x=>{p=x;}});
  await assert.rejects(p,/update deferred/);
  assert.strictEqual(w.skipped,0);assert.strictEqual(w.opened,0);
 });
 await test("work queued during asset caching aborts installation and removes only the new cache",async()=>{
  const w=workerWithChecks([false,true]);let p;
  w.handlers.install({waitUntil:x=>{p=x;}});
  await assert.rejects(p,/update deferred/);
  assert.strictEqual(w.calls,2);assert.strictEqual(w.skipped,0);
  assert.deepStrictEqual(w.deleted,[w.context.CACHE_NAME]);
  assert.strictEqual(w.puts,6);
 });
 await test("work queued after install but before activation preserves the previous worker",async()=>{
  const w=workerWithChecks([false,false,true]);let install,activate;
  w.handlers.install({waitUntil:x=>{install=x;}});
  await install;
  assert.strictEqual(w.skipped,1);
  w.handlers.activate({waitUntil:x=>{activate=x;}});
  await assert.rejects(activate,/activation deferred/);
  assert.deepStrictEqual(w.deleted,[w.context.CACHE_NAME]);
  assert.strictEqual(w.claimed,0);
 });
 await test("clean activation removes old caches and claims clients",async()=>{
  const w=workerWithChecks([false,false,false]);let install,activate;
  w.handlers.install({waitUntil:x=>{install=x;}});
  await install;
  w.handlers.activate({waitUntil:x=>{activate=x;}});
  await activate;
  assert.strictEqual(w.claimed,1);
  assert.deepStrictEqual(w.deleted,["old-school-cache"]);
 });
 console.log("service-worker offline queue race tests: "+pass+" passed, 0 failed.");
})().catch(e=>{console.error(e.stack||e);process.exit(1);});
