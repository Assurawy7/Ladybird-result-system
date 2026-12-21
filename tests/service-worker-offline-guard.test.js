"use strict";
const assert=require("assert");
const fs=require("fs");
const vm=require("vm");
const path=require("path");
const source=fs.readFileSync(path.join(__dirname,"../service-worker.template.js"),"utf8");
function worker(){
 const handlers={}, deleted=[];
 let skipped=0, claimed=0, opened=0, puts=0;
 const self={addEventListener:(name,fn)=>{handlers[name]=fn;},skipWaiting:async()=>{skipped++;},clients:{claim:async()=>{claimed++;}}};
 const caches={
  open:async()=>{opened++;return {put:async()=>{puts++;}};},
  keys:async()=>["old-school-cache","ladybird-school-__CACHE_VERSION__"],
  delete:async name=>{deleted.push(name);return true;}
 };
 const context={self,caches,indexedDB:{open(){throw new Error("Service worker must not open or mutate IndexedDB during app-shell updates.");}},Request:function(url,options){this.url=url;this.options=options;},fetch:async()=>({ok:true,clone(){return this;}})};
 vm.runInNewContext(source,context);
 return {handlers,context,deleted,get skipped(){return skipped;},get claimed(){return claimed;},get opened(){return opened;},get puts(){return puts;}};
}
(async()=>{
 let pass=0;const test=(name,fn)=>Promise.resolve().then(fn).then(()=>{pass++;console.log("PASS "+name);});
 await test("app shell installs while offline queue has pending and failed records",async()=>{
  const w=worker();let p;
  w.handlers.install({waitUntil:x=>{p=x;}});
  await p;
  assert.strictEqual(w.skipped,1);assert.strictEqual(w.opened,1);assert.strictEqual(w.puts,6);
 });
 await test("activation replaces old cache without opening or changing IndexedDB",async()=>{
  const w=worker();let install,activate;
  w.handlers.install({waitUntil:x=>{install=x;}});await install;
  w.handlers.activate({waitUntil:x=>{activate=x;}});await activate;
  assert.strictEqual(w.claimed,1);
  assert.deepStrictEqual(w.deleted,["old-school-cache"]);
 });
 console.log("service-worker offline queue preservation tests: "+pass+" passed, 0 failed.");
})().catch(e=>{console.error(e.stack||e);process.exit(1);});
